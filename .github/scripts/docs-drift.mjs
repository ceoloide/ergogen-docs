// Docs drift monitor.
//
// Compares each docs folder's `_engine.json` with the engine upstream and keeps
// one open issue, labeled `docs-drift`, that lists what the docs haven't caught
// up with. Any failed or incomplete GitHub answer stops the run before the issue
// is touched, so a clean report always comes from a complete set of checks.

import {appendFileSync, existsSync, readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {
  GitHubError,
  REPOSITORY,
  UPSTREAM,
  commitInfo,
  createGitHub,
  encodeRef,
  escapeAnnotation,
  parseRelease,
  resolveTagCommit,
  sameSha,
} from './github.mjs';

export const LABEL = 'docs-drift';
export const TITLE = 'Docs drift: engine changes the docs have not caught up with';
export const MARKER = '<!-- docs-drift -->';
export const MAX_LISTED_COMMITS = 20;
const BRANCH = /^(?!.*\.\.)(?!\/)[A-Za-z0-9._/-]+(?<!\/)$/;

export function validateEngine(path, value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${path} is not a JSON object.`);
  }
  const {repository, release, commit, branch} = value;
  if (typeof repository !== 'string' || !REPOSITORY.test(repository)) {
    throw new Error(`${path} needs "repository" like "ergogen/ergogen".`);
  }
  if (!parseRelease(release)) throw new Error(`${path} needs "release" like "v4.3.0".`);
  if (typeof commit !== 'string' || !/^[0-9a-f]{7,40}$/i.test(commit)) {
    throw new Error(`${path} needs a git "commit" hash.`);
  }
  if (branch !== undefined && (typeof branch !== 'string' || !BRANCH.test(branch))) {
    throw new Error(`${path} has a malformed "branch".`);
  }
  return {repository, release, commit: commit.toLowerCase(), ...(branch !== undefined && {branch})};
}

export function readFolders(root) {
  const read = (folder) => {
    const path = `${folder}/_engine.json`;
    let value;
    try {
      value = JSON.parse(readFileSync(join(root, path), 'utf8'));
    } catch (error) {
      throw new Error(`Could not read ${path}: ${error.message}`);
    }
    return {path: folder, engine: validateEngine(path, value)};
  };
  const folders = [read('docs')];
  const versioned = join(root, 'versioned_docs');
  if (existsSync(versioned)) {
    const names = readdirSync(versioned, {withFileTypes: true})
      .filter((entry) => entry.isDirectory() && existsSync(join(versioned, entry.name, '_engine.json')))
      .map((entry) => entry.name)
      .sort();
    for (const name of names) folders.push(read(`versioned_docs/${name}`));
  }
  return folders;
}

const compareVersions = (a, b) => a.major - b.major || a.minor - b.minor || a.patch - b.patch;
const lineOf = (v) => `v${v.major}.${v.minor}`;
const short = (sha) => sha.slice(0, 7);
const commitLink = (repository, sha) => `[\`${short(sha)}\`](https://github.com/${repository}/commit/${sha})`;
const tagLink = (name) => `[${name}](https://github.com/${UPSTREAM}/tree/${name})`;

// A commit subject from upstream, inside a code span so it can't mention people
// or link issues from this repository's tracker.
export function codeSpan(text) {
  const clean = String(text).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/`/g, "'").trim();
  const clipped = clean.length > 120 ? `${clean.slice(0, 120)}...` : clean;
  return `\`${clipped || '(no subject)'}\``;
}

export async function listReleaseTags(gh, repository = UPSTREAM) {
  const tags = await gh.paginate(`/repos/${repository}/tags?per_page=100`);
  const releases = [];
  for (const tag of tags) {
    const release = parseRelease(tag?.name);
    if (release) releases.push(release);
  }
  return releases.sort(compareVersions);
}

async function treesMatch(gh, a, b) {
  const [left, right] = await Promise.all([commitInfo(gh, a.repository, a.ref), commitInfo(gh, b.repository, b.ref)]);
  return {same: left.tree === right.tree, left, right};
}

export async function checkReleasedFolder(gh, folder, tags) {
  const {engine} = folder;
  const own = parseRelease(engine.release);
  const items = [];
  const newer = tags.filter((t) => t.major === own.major && t.minor === own.minor && t.patch > own.patch);
  if (newer.length) {
    items.push([
      `Newer patch release on the ${lineOf(own)} line: ${newer.map((t) => tagLink(t.name)).join(', ')}. ` +
        'Check the pages against it, then set `release` and `commit` to the newest tag.',
    ]);
  }
  if (!tags.some((t) => t.name === engine.release)) {
    items.push([`${engine.release} is not tagged on ${UPSTREAM}.`]);
    return items;
  }
  const tag = await resolveTagCommit(gh, UPSTREAM, engine.release);
  if (!tag.found) throw new GitHubError(`Tag ${engine.release} disappeared from ${UPSTREAM} during the run.`);
  if (sameSha(tag.sha, engine.commit)) return items;
  const trees = await treesMatch(
    gh,
    {repository: engine.repository, ref: engine.commit},
    {repository: UPSTREAM, ref: tag.sha},
  );
  if (trees.same) {
    items.push([
      `${engine.release} now resolves to ${commitLink(UPSTREAM, tag.sha)}, a rebase of the checked commit ` +
        `${commitLink(engine.repository, trees.left.sha)} with an identical tree. Set \`commit\` to the tagged commit.`,
    ]);
  } else {
    items.push([
      `${engine.release} resolves to ${commitLink(UPSTREAM, tag.sha)}, whose tree differs from the checked commit ` +
        `${commitLink(engine.repository, trees.left.sha)}. Check the pages against the difference, then set \`commit\` to the tagged commit.`,
    ]);
  }
  return items;
}

function listCommits(repository, commits, total) {
  const lines = commits.slice(0, MAX_LISTED_COMMITS).map((c) => {
    const subject = typeof c?.commit?.message === 'string' ? c.commit.message.split('\n')[0] : '';
    return `  - ${commitLink(repository, String(c?.sha ?? '').toLowerCase())} ${codeSpan(subject)}`;
  });
  const more = total - lines.length;
  if (more > 0) lines.push(`  - and ${more} more`);
  return lines;
}

// Whether a branch exists. A 404, a 422, or a list of refs that only start with
// the branch's name means it is gone; any other failure stops the run.
async function branchExists(gh, repository, branch) {
  const path = `/repos/${repository}/git/ref/heads/${encodeRef(branch)}`;
  const response = await gh.read(path, {allow: [404, 422]});
  if (response.status === 404 || response.status === 422) return false;
  const name = `refs/heads/${branch}`;
  if (Array.isArray(response.data)) return response.data.some((entry) => entry?.ref === name);
  if (response.data?.ref === name) return true;
  throw new GitHubError(`GET ${path} returned an unexpected ref.`, {path});
}

export async function checkBranchFolder(gh, folder, tags) {
  const {engine} = folder;
  const {repository, branch, commit} = engine;
  const items = [];
  const tagged = tags.some((t) => t.name === engine.release);
  const compareUrl = `https://github.com/${repository}/compare/${commit}...${encodeRef(branch)}`;
  const compare = await gh.read(`/repos/${repository}/compare/${commit}...${encodeRef(branch)}`, {allow: [404, 422]});
  const missing = compare.status === 404 || compare.status === 422;
  if (missing && !(await branchExists(gh, repository, branch))) {
    items.push([
      `\`${branch}\` no longer exists on ${repository}.` +
        (tagged
          ? ''
          : ` ${engine.release} is not tagged on ${UPSTREAM} yet, so point \`branch\` at the branch that carries it.`),
    ]);
  } else if (missing) {
    // The checked commit is no longer in the branch's history (or never was).
    const trees = await treesMatch(gh, {repository, ref: commit}, {repository, ref: branch});
    items.push([
      trees.same
        ? `The checked commit ${commitLink(repository, trees.left.sha)} is not in the history of \`${branch}\`, but the branch head ` +
          `${commitLink(repository, trees.right.sha)} has an identical tree (a rebase). Set \`commit\` to the branch head.`
        : `The checked commit ${commitLink(repository, trees.left.sha)} is not in the history of \`${branch}\`, and the branch head ` +
          `${commitLink(repository, trees.right.sha)} has a different tree. Check the pages against \`${branch}\`, then set \`commit\` to its head.`,
    ]);
  } else {
    const {status, ahead_by: ahead, behind_by: behind, commits} = compare.data ?? {};
    if (
      typeof status !== 'string' ||
      !Number.isInteger(ahead) ||
      !Number.isInteger(behind) ||
      !Array.isArray(commits)
    ) {
      throw new GitHubError(`The comparison of ${commit}...${branch} on ${repository} is malformed.`);
    }
    if (status === 'ahead' || (status === 'identical' && ahead > 0)) {
      items.push([
        `${ahead} unchecked commit${ahead === 1 ? '' : 's'} on \`${branch}\` after ${commitLink(repository, commit)} ` +
          `([compare](${compareUrl})). Check the pages against them, then advance \`commit\`.`,
        ...listCommits(repository, commits, ahead),
      ]);
    } else if (status === 'diverged' || status === 'behind') {
      const trees = await treesMatch(gh, {repository, ref: commit}, {repository, ref: branch});
      if (trees.same) {
        items.push([
          `\`${branch}\` was rebased: its head ${commitLink(repository, trees.right.sha)} has the same tree as the checked commit ` +
            `${commitLink(repository, trees.left.sha)}. Set \`commit\` to the branch head.`,
        ]);
      } else {
        items.push([
          `\`${branch}\` ${status === 'diverged' ? 'has diverged from' : 'is behind'} the checked commit ${commitLink(repository, trees.left.sha)} ` +
            `(${ahead} ahead, ${behind} behind, [compare](${compareUrl})), and its head ${commitLink(repository, trees.right.sha)} ` +
            'has a different tree. Check the pages against the branch, then set `commit` to its head.',
          ...listCommits(repository, commits, ahead),
        ]);
      }
    } else if (status !== 'identical') {
      throw new GitHubError(`The comparison of ${commit}...${branch} on ${repository} has unknown status ${status}.`);
    }
  }
  if (tagged) {
    const tag = await resolveTagCommit(gh, UPSTREAM, engine.release);
    if (!tag.found) throw new GitHubError(`Tag ${engine.release} disappeared from ${UPSTREAM} during the run.`);
    const published = `${tagLink(engine.release)} is published on ${UPSTREAM} at ${commitLink(UPSTREAM, tag.sha)}`;
    const promote = 'Promote the folder: set `commit` to the tagged commit and remove `branch`.';
    if (sameSha(tag.sha, commit)) {
      items.push([`${published}, the checked commit. Remove \`branch\` to publish the folder.`]);
    } else {
      const trees = await treesMatch(gh, {repository, ref: commit}, {repository: UPSTREAM, ref: tag.sha});
      items.push([
        trees.same
          ? `${published}, with the same tree as the checked commit. ${promote}`
          : `${published}, whose tree differs from the checked commit ${commitLink(repository, trees.left.sha)}. ` +
            `Check the pages against the difference first. ${promote}`,
      ]);
    }
  }
  return items;
}

// Release lines tagged upstream above every line a docs folder tracks.
export function newerLines(folders, tags) {
  const tracked = folders.map((f) => parseRelease(f.engine.release));
  const highest = tracked.reduce((a, b) => (compareVersions({...a, patch: 0}, {...b, patch: 0}) >= 0 ? a : b));
  const lines = new Map();
  for (const tag of tags) {
    if (tag.major > highest.major || (tag.major === highest.major && tag.minor > highest.minor)) {
      lines.set(lineOf(tag), tag); // tags are sorted, so the newest of a line wins
    }
  }
  return [...lines.entries()].map(([line, newest]) => [
    `The ${line} line is tagged on ${UPSTREAM} (newest ${tagLink(newest.name)}), and no docs folder tracks it.`,
  ]);
}

export async function collectDrift({gh, folders}) {
  const tags = await listReleaseTags(gh, UPSTREAM);
  const sections = [];
  for (const folder of folders) {
    const items = folder.engine.branch
      ? await checkBranchFolder(gh, folder, tags)
      : await checkReleasedFolder(gh, folder, tags);
    const state = folder.engine.branch
      ? `${folder.engine.release}, tracking \`${folder.engine.repository}:${folder.engine.branch}\``
      : `${folder.engine.release}, released`;
    sections.push({title: `\`${folder.path}/\` (${state})`, items});
  }
  sections.push({title: 'New release lines', items: newerLines(folders, tags)});
  return {sections, drift: sections.some((s) => s.items.length > 0)};
}

export function renderIssueBody(report) {
  const parts = [
    MARKER,
    'These docs folders name an engine state that upstream has moved past. ' +
      "Check each folder's pages against the change and update its `_engine.json`. " +
      'This issue closes on the first run that finds nothing.',
  ];
  for (const section of report.sections) {
    if (!section.items.length) continue;
    parts.push(`### ${section.title}`);
    parts.push(section.items.map(([first, ...rest]) => [`- ${first}`, ...rest].join('\n')).join('\n'));
  }
  return `${parts.join('\n\n')}\n`;
}

const normalize = (text) => String(text ?? '').replace(/\r\n?/g, '\n').trim();

async function ensureLabel(gh, repository) {
  const found = await gh.request('GET', `/repos/${repository}/labels/${LABEL}`, {allow: [404]});
  if (found.status !== 404) return;
  // 422 means another run created the label in the meantime.
  await gh.request('POST', `/repos/${repository}/labels`, {
    body: {name: LABEL, color: 'd4c5f9', description: 'Docs folders behind the engine upstream'},
    allow: [422],
  });
}

// Pin or unpin an issue. Best effort: a failure is a warning, since a pinned
// issue is a convenience and GITHUB_TOKEN may not be allowed to pin.
async function setPinned(gh, nodeId, pinned, failure, warn) {
  const mutation = pinned ? 'pinIssue' : 'unpinIssue';
  try {
    const response = await gh.request('POST', '/graphql', {
      body: {
        query: `mutation($id: ID!) { ${mutation}(input: {issueId: $id}) { issue { number } } }`,
        variables: {id: nodeId},
      },
    });
    if (response.data?.errors?.length) throw new Error(response.data.errors[0]?.message ?? 'GraphQL error');
  } catch (error) {
    warn(`${failure}: ${error.message}`);
  }
}

// Only issues that carry MARKER are the tracking issue: an issue someone else
// filed with the same label is never edited or closed.
export async function syncIssue({gh, repository, report, warn = () => {}}) {
  const open = (await gh.paginate(`/repos/${repository}/issues?state=open&labels=${LABEL}&per_page=100`, {own: true}))
    .filter((issue) => !issue.pull_request && String(issue.body ?? '').includes(MARKER))
    .sort((a, b) => a.number - b.number);
  if (!report.drift) {
    for (const issue of open) {
      await gh.request('POST', `/repos/${repository}/issues/${issue.number}/comments`, {
        body: {body: 'Every docs folder matches the engine upstream again. Closing.'},
      });
      await gh.request('PATCH', `/repos/${repository}/issues/${issue.number}`, {
        body: {state: 'closed', state_reason: 'completed'},
      });
      if (typeof issue.node_id === 'string') {
        await setPinned(gh, issue.node_id, false, `Closed #${issue.number}, but could not unpin it`, warn);
      }
    }
    return {action: open.length ? 'closed' : 'none', numbers: open.map((i) => i.number)};
  }
  const body = renderIssueBody(report);
  if (!open.length) {
    await ensureLabel(gh, repository);
    const created = await gh.request('POST', `/repos/${repository}/issues`, {
      body: {title: TITLE, body, labels: [LABEL]},
    });
    if (typeof created.data?.node_id === 'string') {
      await setPinned(gh, created.data.node_id, true, 'Created the tracking issue, but could not pin it', warn);
    }
    return {action: 'created', numbers: [created.data?.number]};
  }
  const [issue] = open;
  if (normalize(issue.body) === normalize(body) && issue.title === TITLE) {
    return {action: 'unchanged', numbers: [issue.number]};
  }
  await gh.request('PATCH', `/repos/${repository}/issues/${issue.number}`, {body: {title: TITLE, body}});
  return {action: 'updated', numbers: [issue.number]};
}

export async function main({env = process.env, fetch = globalThis.fetch, root = process.cwd(), log = console.log} = {}) {
  try {
    const repository = env.GITHUB_REPOSITORY ?? '';
    if (!REPOSITORY.test(repository)) throw new Error('GITHUB_REPOSITORY is missing or malformed.');
    const gh = createGitHub({fetch, token: env.GITHUB_TOKEN ?? ''});
    const folders = readFolders(root);
    const report = await collectDrift({gh, folders});
    const warn = (message) => log(`::warning title=Docs drift::${escapeAnnotation(message)}`);
    const result = await syncIssue({gh, repository, report, warn});
    const verdict = report.drift
      ? `Docs drift found; tracking issue ${result.action} (#${result.numbers.join(', #')}).`
      : `No docs drift${result.action === 'closed' ? `; closed #${result.numbers.join(', #')}` : ''}.`;
    log(verdict);
    if (env.GITHUB_STEP_SUMMARY) {
      appendFileSync(env.GITHUB_STEP_SUMMARY, `### ${verdict}\n\n${report.drift ? renderIssueBody(report) : ''}`);
    }
    return 0;
  } catch (error) {
    log(`::error title=Docs drift::Stopped without touching the tracking issue: ${escapeAnnotation(error.message)}`);
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await main();
}
