// Offline stand-in for `fetch` in the script tests. Routes are keyed by
// "METHOD /path?query". A route is a response, a list of responses served in
// order, or a function of the request. Unknown routes fail like a network error.

export const sha = (seed) => seed.repeat(40).slice(0, 40);

export function mockFetch(routes) {
  const calls = [];
  const unexpected = [];
  async function fetch(url, init = {}) {
    const parsed = new URL(url);
    const key = `${init.method ?? 'GET'} ${parsed.pathname}${parsed.search}`;
    const auth = Boolean(init.headers?.authorization);
    const body = init.body ? JSON.parse(init.body) : undefined;
    calls.push({key, auth, body});
    let route = routes[key];
    if (typeof route === 'function') route = route({auth, body});
    if (Array.isArray(route)) route = route.shift();
    if (!route) {
      unexpected.push(key);
      throw new TypeError(`no route for ${key}`);
    }
    if (route.networkError) throw new TypeError('fetch failed');
    const {status = 200, json, text, headers = {}} = route;
    const payload = text ?? (json === undefined ? '' : JSON.stringify(json));
    return new Response(payload, {status, headers});
  }
  return {fetch, calls, unexpected};
}

// Routes for a tag that is lightweight (no `chain`) or annotated through the
// tag objects in `chain`, ending at `commit`.
export function tagRoutes(repository, tag, commit, chain = []) {
  const routes = {};
  const first = chain.length ? {type: 'tag', sha: chain[0]} : {type: 'commit', sha: commit};
  routes[`GET /repos/${repository}/git/ref/tags/${tag}`] = {json: {ref: `refs/tags/${tag}`, object: first}};
  chain.forEach((tagSha, i) => {
    const object = i + 1 < chain.length ? {type: 'tag', sha: chain[i + 1]} : {type: 'commit', sha: commit};
    routes[`GET /repos/${repository}/git/tags/${tagSha}`] = {json: {sha: tagSha, object}};
  });
  return routes;
}

export function commitRoute(repository, ref, commit, tree) {
  return {[`GET /repos/${repository}/commits/${ref}`]: {json: {sha: commit, commit: {tree: {sha: tree}}}}};
}
