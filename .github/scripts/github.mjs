// Small GitHub REST client shared by the Engine dependency and Docs drift checks.
// It uses only Node built-ins and takes `fetch` as a parameter so tests run offline.

export const API_URL = 'https://api.github.com';
export const UPSTREAM = 'ergogen/ergogen';
export const SHA40 = /^[0-9a-f]{40}$/i;
export const REPOSITORY = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
export const RELEASE = /^v(\d+)\.(\d+)\.(\d+)$/;
export const MAX_TAG_DEPTH = 5;
export const MAX_PAGES = 50;

export class GitHubError extends Error {
  constructor(message, {status = null, path = null} = {}) {
    super(message);
    this.name = 'GitHubError';
    this.status = status;
    this.path = path;
  }
}

export function isRateLimited(status, headers, data) {
  if (status === 429) return true;
  if (status !== 403) return false;
  if (headers.get('x-ratelimit-remaining') === '0') return true;
  if (headers.get('retry-after')) return true;
  return /rate limit/i.test(typeof data?.message === 'string' ? data.message : '');
}

export function parseLinkHeader(value) {
  const links = {};
  if (!value) return links;
  for (const match of value.matchAll(/<([^>]+)>\s*;\s*rel="([^"]+)"/g)) {
    for (const rel of match[2].split(/\s+/)) links[rel] = match[1];
  }
  return links;
}

function describe(status, data) {
  const message = typeof data?.message === 'string' ? `: ${data.message}` : '';
  return `HTTP ${status}${message}`;
}

export function createGitHub({fetch = globalThis.fetch, token = '', apiUrl = API_URL} = {}) {
  const base = apiUrl.replace(/\/+$/, '');

  async function send(method, path, {body, auth}) {
    let url;
    if (path.startsWith(`${base}/`)) url = path;
    else if (path.startsWith('/')) url = `${base}${path}`;
    else throw new GitHubError(`Refusing to request ${path} outside ${base}.`, {path});
    const headers = {
      accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28',
      'user-agent': 'ergogen-docs-checks',
    };
    if (auth && token) headers.authorization = `Bearer ${token}`;
    if (body !== undefined) headers['content-type'] = 'application/json';
    let response;
    let text;
    try {
      response = await fetch(url, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      text = await response.text();
    } catch (error) {
      throw new GitHubError(`${method} ${path} failed: ${error.message}`, {path});
    }
    const ok = response.status >= 200 && response.status < 300;
    let data = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        if (ok) {
          throw new GitHubError(`${method} ${path} returned malformed JSON.`, {
            status: response.status,
            path,
          });
        }
      }
    }
    return {status: response.status, ok, headers: response.headers, data};
  }

  function check(method, path, response, allow) {
    if (response.ok || allow.includes(response.status)) return response;
    const limited = isRateLimited(response.status, response.headers, response.data);
    const reason = limited ? 'rate limit reached' : describe(response.status, response.data);
    throw new GitHubError(`${method} ${path} failed: ${reason}.`, {
      status: response.status,
      path,
    });
  }

  // Authenticated request against the workflow's own repository.
  async function request(method, path, {body, allow = []} = {}) {
    const response = await send(method, path, {body, auth: true});
    return check(method, path, response, allow);
  }

  // Read of public data, possibly in another repository. GITHUB_TOKEN is scoped to
  // the workflow's repository, so a 401 or 403 that isn't a rate limit is retried
  // once without the token. Any other failure is returned to the caller as an error.
  async function read(path, {allow = []} = {}) {
    let response = await send('GET', path, {auth: true});
    if (
      token &&
      (response.status === 401 || response.status === 403) &&
      !isRateLimited(response.status, response.headers, response.data)
    ) {
      response = await send('GET', path, {auth: false});
    }
    return check('GET', path, response, allow);
  }

  async function paginate(path, {own = false} = {}) {
    const items = [];
    let next = path;
    for (let page = 0; next; page++) {
      if (page >= MAX_PAGES) {
        throw new GitHubError(`GET ${path} has more than ${MAX_PAGES} pages; pagination did not finish.`, {path});
      }
      const response = own ? await request('GET', next) : await read(next);
      if (!Array.isArray(response.data)) {
        throw new GitHubError(`GET ${next} did not return a list.`, {path: next});
      }
      items.push(...response.data);
      const link = parseLinkHeader(response.headers.get('link'));
      if (link.next && !link.next.startsWith(`${base}/`)) {
        throw new GitHubError(`GET ${next} pointed its next page outside ${base}.`, {path: next});
      }
      next = link.next;
    }
    return items;
  }

  return {request, read, paginate};
}

export function encodeRef(ref) {
  return ref.split('/').map(encodeURIComponent).join('/');
}

// Resolve a tag to the commit it names, following annotated tags (and tags of tags).
// Returns {found: false} only when GitHub answers 404 for the tag ref itself, or
// lists refs that merely start with the tag's name (`v4.4.0-rc1` for `v4.4.0`).
export async function resolveTagCommit(gh, repository, tag) {
  const path = `/repos/${repository}/git/ref/tags/${encodeRef(tag)}`;
  const response = await gh.read(path, {allow: [404]});
  if (response.status === 404) return {found: false};
  let ref = response.data;
  if (Array.isArray(ref)) {
    ref = ref.find((entry) => entry?.ref === `refs/tags/${tag}`);
    if (!ref) return {found: false};
  }
  if (!ref || ref.ref !== `refs/tags/${tag}` || !ref.object) {
    throw new GitHubError(`GET ${path} returned an unexpected ref.`, {path});
  }
  let object = ref.object;
  for (let depth = 0; ; depth++) {
    if (!object || typeof object.sha !== 'string' || !SHA40.test(object.sha)) {
      throw new GitHubError(`Tag ${tag} on ${repository} has a malformed object.`, {path});
    }
    if (object.type === 'commit') {
      return {found: true, sha: object.sha.toLowerCase(), annotated: depth > 0};
    }
    if (object.type !== 'tag') {
      throw new GitHubError(`Tag ${tag} on ${repository} points at a ${object.type}, not a commit.`, {path});
    }
    if (depth >= MAX_TAG_DEPTH) {
      throw new GitHubError(`Tag ${tag} on ${repository} nests more than ${MAX_TAG_DEPTH} tag objects.`, {path});
    }
    const tagObject = await gh.read(`/repos/${repository}/git/tags/${object.sha}`);
    object = tagObject.data?.object;
  }
}

// Full SHA and tree SHA of a commit, branch, or tag name.
export async function commitInfo(gh, repository, ref) {
  const path = `/repos/${repository}/commits/${encodeRef(ref)}`;
  const response = await gh.read(path);
  const sha = response.data?.sha;
  const tree = response.data?.commit?.tree?.sha;
  if (typeof sha !== 'string' || !SHA40.test(sha) || typeof tree !== 'string' || !SHA40.test(tree)) {
    throw new GitHubError(`GET ${path} returned a malformed commit.`, {path});
  }
  return {sha: sha.toLowerCase(), tree: tree.toLowerCase()};
}

export function sameSha(a, b) {
  const x = a.toLowerCase();
  const y = b.toLowerCase();
  if (x === y) return true;
  const [short, long] = x.length <= y.length ? [x, y] : [y, x];
  return short.length >= 7 && long.startsWith(short);
}

export function parseRelease(tag) {
  const match = typeof tag === 'string' && RELEASE.exec(tag);
  if (!match) return null;
  return {name: tag, major: Number(match[1]), minor: Number(match[2]), patch: Number(match[3])};
}

// Text for a GitHub Actions annotation: keeps untrusted text on one line, so it
// can't start a workflow command of its own.
export function escapeAnnotation(text) {
  return String(text).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
}
