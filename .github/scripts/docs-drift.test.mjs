import assert from 'node:assert/strict';
import {mkdirSync, mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {describe, test} from 'node:test';
import {
  LABEL,
  MARKER,
  TITLE,
  checkBranchFolder,
  checkReleasedFolder,
  codeSpan,
  collectDrift,
  listReleaseTags,
  main,
  newerLines,
  readFolders,
  renderIssueBody,
  syncIssue,
  validateEngine,
} from './docs-drift.mjs';
import {createGitHub, parseRelease} from './github.mjs';
import {commitRoute, mockFetch, sha, tagRoutes} from './mock-github.mjs';

const UP = 'ergogen/ergogen';
const FORK = 'ceoloide/ergogen';
const REPO = 'ceoloide/ergogen-docs';
const client = (routes) => {
  const mock = mockFetch(routes);
  return {gh: createGitHub({fetch: mock.fetch, token: 't'}), ...mock};
};
const tags = (...names) => names.map(parseRelease);
const tagsRoute = (...names) => ({
  [`GET /repos/${UP}/tags?per_page=100`]: {json: names.map((name) => ({name, commit: {sha: sha('0')}}))},
});
const releasedFolder = (release, commit, path = 'docs') => ({
  path,
  engine: {repository: UP, release, commit},
});
const branchFolder = (release, commit, branch = release) => ({
  path: 'docs',
  engine: {repository: FORK, release, commit, branch},
});
const compareRoute = (base, head, data, repository = FORK) => ({
  [`GET /repos/${repository}/compare/${base}...${head}`]: data,
});
const branchRoute = (branch, data, repository = FORK) => ({
  [`GET /repos/${repository}/git/ref/heads/${branch}`]: data,
});
const branchExists = (branch) => branchRoute(branch, {json: {ref: `refs/heads/${branch}`, object: {type: 'commit', sha: sha('b')}}});
const commits = (count) =>
  Array.from({length: count}, (_, i) => ({
    sha: sha(String(i % 10)),
    commit: {message: `Change ${i} for @someone in #12\n\nBody`},
  }));
const text = (items) => items.map((i) => i.join('\n')).join('\n');

describe('readFolders', () => {
  const write = (root, folder, value) => {
    mkdirSync(join(root, folder), {recursive: true});
    writeFileSync(join(root, folder, '_engine.json'), JSON.stringify(value));
  };

  test('reads docs/ alone when there is no versioned_docs/', () => {
    const root = mkdtempSync(join(tmpdir(), 'drift-'));
    write(root, 'docs', {repository: UP, release: 'v4.3.0', commit: sha('A')});
    assert.deepEqual(readFolders(root), [{path: 'docs', engine: {repository: UP, release: 'v4.3.0', commit: sha('a')}}]);
  });

  test('reads every versioned folder with an _engine.json, in order', () => {
    const root = mkdtempSync(join(tmpdir(), 'drift-'));
    write(root, 'docs', {repository: FORK, release: 'v4.4.0', commit: sha('1'), branch: 'v4.4.0'});
    write(root, 'versioned_docs/version-4.3', {repository: UP, release: 'v4.3.1', commit: sha('2')});
    write(root, 'versioned_docs/version-4.2', {repository: UP, release: 'v4.2.0', commit: sha('3')});
    mkdirSync(join(root, 'versioned_docs/empty'));
    assert.deepEqual(
      readFolders(root).map((f) => f.path),
      ['docs', 'versioned_docs/version-4.2', 'versioned_docs/version-4.3'],
    );
  });

  test('stops on a missing or invalid _engine.json', () => {
    const root = mkdtempSync(join(tmpdir(), 'drift-'));
    assert.throws(() => readFolders(root), /Could not read docs\/_engine.json/);
    write(root, 'docs', {repository: UP, release: '4.3.0', commit: sha('1')});
    assert.throws(() => readFolders(root), /needs "release"/);
  });

  test('validates every field', () => {
    assert.throws(() => validateEngine('x', []), /not a JSON object/);
    assert.throws(() => validateEngine('x', {repository: 'nope', release: 'v1.0.0', commit: sha('1')}), /repository/);
    assert.throws(() => validateEngine('x', {repository: UP, release: 'v1.0.0', commit: 'xyz'}), /commit/);
    assert.throws(
      () => validateEngine('x', {repository: UP, release: 'v1.0.0', commit: sha('1'), branch: '../main'}),
      /branch/,
    );
  });
});

describe('listReleaseTags', () => {
  test('follows every next page and keeps only release tags, sorted', async () => {
    const {gh} = client({
      [`GET /repos/${UP}/tags?per_page=100`]: {
        json: [{name: 'v4.3.0'}, {name: 'latest'}, {name: 'v4.10.0'}],
        headers: {link: `<https://api.github.com/repos/${UP}/tags?per_page=100&page=2>; rel="next", <https://api.github.com/repos/${UP}/tags?per_page=100&page=3>; rel="last"`},
      },
      [`GET /repos/${UP}/tags?per_page=100&page=2`]: {
        json: [{name: 'v4.3.1'}, {name: 'v4.2.0-rc1'}],
        headers: {link: `<https://api.github.com/repos/${UP}/tags?per_page=100&page=3>; rel="next"`},
      },
      [`GET /repos/${UP}/tags?per_page=100&page=3`]: {json: [{name: 'v3.9.9'}]},
    });
    const result = await listReleaseTags(gh);
    assert.deepEqual(result.map((t) => t.name), ['v3.9.9', 'v4.3.0', 'v4.3.1', 'v4.10.0']);
  });

  test('fails closed on a failed page, a page outside the API, or a non-list page', async () => {
    const first = (link) => ({
      [`GET /repos/${UP}/tags?per_page=100`]: {json: [{name: 'v4.3.0'}], headers: {link: `<${link}>; rel="next"`}},
    });
    const failed = client({
      ...first(`https://api.github.com/repos/${UP}/tags?page=2`),
      [`GET /repos/${UP}/tags?page=2`]: {status: 502, text: 'oops'},
    });
    await assert.rejects(listReleaseTags(failed.gh), /HTTP 502/);
    await assert.rejects(listReleaseTags(client(first('https://evil.example/tags')).gh), /outside/);
    await assert.rejects(listReleaseTags(client({[`GET /repos/${UP}/tags?per_page=100`]: {json: {}}}).gh), /did not return a list/);
  });

  test('gives up on endless pagination', async () => {
    let page = 0;
    const {gh} = client(
      new Proxy({}, {
        get: () => () => ({json: [], headers: {link: `<https://api.github.com/repos/${UP}/tags?page=${++page}>; rel="next"`}}),
      }),
    );
    await assert.rejects(listReleaseTags(gh), /pagination did not finish/);
  });

  test('falls back to an unauthenticated read on a scoped 403, but not on a rate limit', async () => {
    const scoped = client({
      [`GET /repos/${UP}/tags?per_page=100`]: ({auth}) => (auth ? {status: 403, json: {message: 'Forbidden'}} : {json: [{name: 'v4.3.0'}]}),
    });
    assert.equal((await listReleaseTags(scoped.gh)).length, 1);
    const limited = client({[`GET /repos/${UP}/tags?per_page=100`]: {status: 403, json: {}, headers: {'retry-after': '60'}}});
    await assert.rejects(listReleaseTags(limited.gh), /rate limit/);
    assert.equal(limited.calls.length, 1);
  });
});

describe('released folders', () => {
  test('reports nothing when the folder is caught up', async () => {
    const {gh} = client(tagRoutes(UP, 'v4.3.0', sha('a'), [sha('b')]));
    assert.deepEqual(await checkReleasedFolder(gh, releasedFolder('v4.3.0', sha('a')), tags('v4.2.0', 'v4.3.0')), []);
  });

  test('reports newer patch tags on the same line', async () => {
    const {gh} = client(tagRoutes(UP, 'v4.3.0', sha('a')));
    const items = await checkReleasedFolder(gh, releasedFolder('v4.3.0', sha('a')), tags('v4.3.0', 'v4.3.1', 'v4.3.2', 'v4.4.0'));
    assert.equal(items.length, 1);
    assert.match(text(items), /Newer patch release on the v4\.3 line: \[v4\.3\.1\].*\[v4\.3\.2\]/);
    assert.doesNotMatch(text(items), /v4\.4\.0/);
  });

  test('reports a rebased tag with an identical tree', async () => {
    const {gh} = client({
      ...tagRoutes(UP, 'v4.3.0', sha('c'), [sha('b')]),
      ...commitRoute(UP, sha('a'), sha('a'), sha('e')),
      ...commitRoute(UP, sha('c'), sha('c'), sha('e')),
    });
    const items = await checkReleasedFolder(gh, releasedFolder('v4.3.0', sha('a')), tags('v4.3.0'));
    assert.match(text(items), /a rebase of the checked commit .* with an identical tree/);
  });

  test('reports a tag whose tree differs', async () => {
    const {gh} = client({
      ...tagRoutes(UP, 'v4.3.0', sha('c')),
      ...commitRoute(UP, sha('a'), sha('a'), sha('e')),
      ...commitRoute(UP, sha('c'), sha('c'), sha('f')),
    });
    const items = await checkReleasedFolder(gh, releasedFolder('v4.3.0', sha('a')), tags('v4.3.0'));
    assert.match(text(items), /whose tree differs from the checked commit/);
  });

  test('reports a release that is not tagged upstream', async () => {
    const {gh, calls} = client({});
    const items = await checkReleasedFolder(gh, releasedFolder('v4.3.0', sha('a')), tags('v4.2.0'));
    assert.match(text(items), /v4\.3\.0 is not tagged on ergogen\/ergogen/);
    assert.equal(calls.length, 0);
  });

  test('fails closed when the tag or a commit cannot be read', async () => {
    const gone = client({[`GET /repos/${UP}/git/ref/tags/v4.3.0`]: {status: 404, json: {}}});
    await assert.rejects(checkReleasedFolder(gone.gh, releasedFolder('v4.3.0', sha('a')), tags('v4.3.0')), /disappeared/);
    const missing = client({...tagRoutes(UP, 'v4.3.0', sha('c')), ...commitRoute(UP, sha('c'), sha('c'), sha('e'))});
    await assert.rejects(checkReleasedFolder(missing.gh, releasedFolder('v4.3.0', sha('a')), tags('v4.3.0')), /no route|failed/);
  });
});

describe('newer release lines', () => {
  test('reports lines above every tracked folder, once each', () => {
    const folders = [releasedFolder('v4.3.1', sha('a')), releasedFolder('v4.2.0', sha('b'), 'versioned_docs/version-4.2')];
    const items = newerLines(folders, tags('v4.2.0', 'v4.3.0', 'v4.3.2', 'v4.4.0', 'v4.4.1', 'v5.0.0'));
    assert.equal(items.length, 2);
    assert.match(items[0][0], /The v4\.4 line .*\(newest \[v4\.4\.1\]/);
    assert.match(items[1][0], /The v5\.0 line/);
  });

  test('counts a branch folder as tracking its line', () => {
    const folders = [branchFolder('v4.4.0', sha('a')), releasedFolder('v4.3.1', sha('b'), 'versioned_docs/version-4.3')];
    assert.deepEqual(newerLines(folders, tags('v4.3.1', 'v4.4.0')), []);
  });

  test('reports nothing when no newer line exists', () => {
    assert.deepEqual(newerLines([releasedFolder('v4.3.0', sha('a'))], tags('v4.3.0', 'v4.3.1')), []);
  });
});

describe('branch folders', () => {
  const folder = branchFolder('v4.4.0', sha('a'));

  test('reports nothing when the branch matches the checked commit', async () => {
    const {gh} = client(compareRoute(sha('a'), 'v4.4.0', {json: {status: 'identical', ahead_by: 0, behind_by: 0, commits: []}}));
    assert.deepEqual(await checkBranchFolder(gh, folder, tags('v4.3.1')), []);
  });

  test('lists unchecked commits, capped, with subjects in code spans', async () => {
    const {gh} = client(compareRoute(sha('a'), 'v4.4.0', {json: {status: 'ahead', ahead_by: 25, behind_by: 0, commits: commits(25)}}));
    const items = await checkBranchFolder(gh, folder, tags('v4.3.1'));
    assert.equal(items.length, 1);
    const [first, ...rest] = items[0];
    assert.match(first, /^25 unchecked commits on `v4\.4\.0` after .*\[compare\]\(https:\/\/github\.com\/ceoloide\/ergogen\/compare\//);
    assert.equal(rest.length, 21);
    assert.match(rest[0], /^ {2}- \[`0000000`\]\(https:\/\/github\.com\/ceoloide\/ergogen\/commit\/0{40}\) `Change 0 for @someone in #12`$/);
    assert.equal(rest[20], '  - and 5 more');
  });

  test('says "commit" for a single unchecked commit', async () => {
    const {gh} = client(compareRoute(sha('a'), 'v4.4.0', {json: {status: 'ahead', ahead_by: 1, behind_by: 0, commits: commits(1)}}));
    assert.match((await checkBranchFolder(gh, folder, []))[0][0], /^1 unchecked commit on/);
  });

  test('reports a rebased branch with an identical tree', async () => {
    const {gh} = client({
      ...compareRoute(sha('a'), 'v4.4.0', {json: {status: 'diverged', ahead_by: 3, behind_by: 3, commits: commits(3)}}),
      ...commitRoute(FORK, sha('a'), sha('a'), sha('e')),
      ...commitRoute(FORK, 'v4.4.0', sha('b'), sha('e')),
    });
    const items = await checkBranchFolder(gh, folder, []);
    assert.equal(items.length, 1);
    assert.match(items[0][0], /was rebased: its head .*b{40}.* has the same tree as the checked commit/);
    assert.equal(items[0].length, 1);
  });

  test('reports a diverged branch whose tree differs, with its commits', async () => {
    const {gh} = client({
      ...compareRoute(sha('a'), 'v4.4.0', {json: {status: 'diverged', ahead_by: 2, behind_by: 1, commits: commits(2)}}),
      ...commitRoute(FORK, sha('a'), sha('a'), sha('e')),
      ...commitRoute(FORK, 'v4.4.0', sha('b'), sha('f')),
    });
    const items = await checkBranchFolder(gh, folder, []);
    assert.match(items[0][0], /has diverged from the checked commit .*\(2 ahead, 1 behind/);
    assert.equal(items[0].length, 3);
  });

  test('reports a branch that fell behind the checked commit', async () => {
    const {gh} = client({
      ...compareRoute(sha('a'), 'v4.4.0', {json: {status: 'behind', ahead_by: 0, behind_by: 2, commits: []}}),
      ...commitRoute(FORK, sha('a'), sha('a'), sha('e')),
      ...commitRoute(FORK, 'v4.4.0', sha('b'), sha('f')),
    });
    assert.match((await checkBranchFolder(gh, folder, []))[0][0], /`v4\.4\.0` is behind the checked commit .*\(0 ahead, 2 behind/);
  });

  test('compares trees when the checked commit was rebased away', async () => {
    const same = client({
      ...compareRoute(sha('a'), 'v4.4.0', {status: 404, json: {message: 'Not Found'}}),
      ...branchExists('v4.4.0'),
      ...commitRoute(FORK, sha('a'), sha('a'), sha('e')),
      ...commitRoute(FORK, 'v4.4.0', sha('b'), sha('e')),
    });
    assert.match((await checkBranchFolder(same.gh, folder, []))[0][0], /is not in the history of `v4\.4\.0`, but .* identical tree/);
    const differs = client({
      ...compareRoute(sha('a'), 'v4.4.0', {status: 404, json: {message: 'Not Found'}}),
      ...branchExists('v4.4.0'),
      ...commitRoute(FORK, sha('a'), sha('a'), sha('e')),
      ...commitRoute(FORK, 'v4.4.0', sha('b'), sha('f')),
    });
    assert.match((await checkBranchFolder(differs.gh, folder, []))[0][0], /has a different tree/);
    const gone = client({
      ...compareRoute(sha('a'), 'v4.4.0', {status: 404, json: {message: 'Not Found'}}),
      ...branchExists('v4.4.0'),
      [`GET /repos/${FORK}/commits/${sha('a')}`]: {status: 422, json: {message: 'No commit found'}},
      ...commitRoute(FORK, 'v4.4.0', sha('b'), sha('f')),
    });
    await assert.rejects(checkBranchFolder(gone.gh, folder, []), /HTTP 422/);
  });

  test('reports a deleted branch whose release is not tagged yet', async () => {
    for (const [compare, ref] of [
      [{status: 404, json: {message: 'Not Found'}}, {status: 404, json: {message: 'Not Found'}}],
      [{status: 422, json: {message: 'Unprocessable'}}, {status: 422, json: {message: 'Unprocessable'}}],
      [{status: 404, json: {message: 'Not Found'}}, {json: [{ref: 'refs/heads/v4.4.0-wip', object: {type: 'commit', sha: sha('c')}}]}],
    ]) {
      const mock = client({...compareRoute(sha('a'), 'v4.4.0', compare), ...branchRoute('v4.4.0', ref)});
      const items = await checkBranchFolder(mock.gh, folder, tags('v4.3.1'));
      assert.equal(items.length, 1);
      assert.match(items[0][0], /^`v4\.4\.0` no longer exists on ceoloide\/ergogen\. v4\.4\.0 is not tagged on ergogen\/ergogen yet/);
      assert.deepEqual(mock.unexpected, []);
    }
  });

  test('reports a deleted branch and the release it was staging once tagged', async () => {
    const mock = client({
      ...compareRoute(sha('a'), 'v4.4.0', {status: 404, json: {message: 'Not Found'}}),
      ...branchRoute('v4.4.0', {status: 404, json: {message: 'Not Found'}}),
      ...tagRoutes(UP, 'v4.4.0', sha('a'), [sha('9')]),
    });
    const items = await checkBranchFolder(mock.gh, folder, tags('v4.4.0'));
    assert.equal(items.length, 2);
    assert.equal(items[0][0], '`v4.4.0` no longer exists on ceoloide/ergogen.');
    assert.match(items[1][0], /is published on ergogen\/ergogen .*, the checked commit\. Remove `branch`/);
    assert.deepEqual(mock.unexpected, []);
  });

  test('fails closed when the branch lookup fails', async () => {
    const down = client({
      ...compareRoute(sha('a'), 'v4.4.0', {status: 404, json: {message: 'Not Found'}}),
      ...branchRoute('v4.4.0', {status: 503, json: {}}),
    });
    await assert.rejects(checkBranchFolder(down.gh, folder, tags('v4.4.0')), /HTTP 503/);
    const limited = client({
      ...compareRoute(sha('a'), 'v4.4.0', {status: 404, json: {message: 'Not Found'}}),
      ...branchRoute('v4.4.0', {status: 429, json: {}}),
    });
    await assert.rejects(checkBranchFolder(limited.gh, folder, []), /rate limit/);
    const odd = client({
      ...compareRoute(sha('a'), 'v4.4.0', {status: 404, json: {message: 'Not Found'}}),
      ...branchRoute('v4.4.0', {json: {ref: 'refs/heads/other'}}),
    });
    await assert.rejects(checkBranchFolder(odd.gh, folder, []), /unexpected ref/);
  });

  test('encodes the branch in the compare request', async () => {
    const mock = client(
      compareRoute(sha('a'), 'release/v4.4%2Bdocs', {json: {status: 'identical', ahead_by: 0, behind_by: 0, commits: []}}),
    );
    assert.deepEqual(await checkBranchFolder(mock.gh, branchFolder('v4.4.0', sha('a'), 'release/v4.4+docs'), []), []);
    assert.deepEqual(mock.unexpected, []);
  });

  test('reports the target tag once it is published upstream', async () => {
    const identical = {json: {status: 'identical', ahead_by: 0, behind_by: 0, commits: []}};
    const atCommit = client({...compareRoute(sha('a'), 'v4.4.0', identical), ...tagRoutes(UP, 'v4.4.0', sha('a'), [sha('9')])});
    assert.match((await checkBranchFolder(atCommit.gh, folder, tags('v4.4.0')))[0][0], /is published on ergogen\/ergogen .*, the checked commit\. Remove `branch`/);
    const sameTree = client({
      ...compareRoute(sha('a'), 'v4.4.0', identical),
      ...tagRoutes(UP, 'v4.4.0', sha('c')),
      ...commitRoute(FORK, sha('a'), sha('a'), sha('e')),
      ...commitRoute(UP, sha('c'), sha('c'), sha('e')),
    });
    assert.match((await checkBranchFolder(sameTree.gh, folder, tags('v4.4.0')))[0][0], /with the same tree as the checked commit\. Promote/);
    const otherTree = client({
      ...compareRoute(sha('a'), 'v4.4.0', identical),
      ...tagRoutes(UP, 'v4.4.0', sha('c')),
      ...commitRoute(FORK, sha('a'), sha('a'), sha('e')),
      ...commitRoute(UP, sha('c'), sha('c'), sha('f')),
    });
    assert.match((await checkBranchFolder(otherTree.gh, folder, tags('v4.4.0')))[0][0], /whose tree differs .* Check the pages/);
  });

  test('fails closed on a malformed or unknown comparison', async () => {
    const malformed = client(compareRoute(sha('a'), 'v4.4.0', {json: {status: 'ahead'}}));
    await assert.rejects(checkBranchFolder(malformed.gh, folder, []), /malformed/);
    const unknown = client(compareRoute(sha('a'), 'v4.4.0', {json: {status: 'sideways', ahead_by: 0, behind_by: 0, commits: []}}));
    await assert.rejects(checkBranchFolder(unknown.gh, folder, []), /unknown status/);
    const down = client(compareRoute(sha('a'), 'v4.4.0', {status: 500, json: {}}));
    await assert.rejects(checkBranchFolder(down.gh, folder, []), /HTTP 500/);
  });
});

describe('rendering', () => {
  test('keeps subjects from mentioning people or linking issues', () => {
    assert.equal(codeSpan('Fix `x` for @a\nmore'), "`Fix 'x' for @a more`");
    assert.equal(codeSpan(''), '`(no subject)`');
    assert.ok(codeSpan('y'.repeat(500)).length < 130);
  });

  test('renders only sections with items, deterministically', () => {
    const report = {
      sections: [
        {title: '`docs/` (v4.3.0, released)', items: [['first', '  - sub']]},
        {title: 'New release lines', items: []},
      ],
      drift: true,
    };
    const body = renderIssueBody(report);
    assert.equal(body, renderIssueBody(report));
    assert.ok(body.startsWith(MARKER));
    assert.match(body, /### `docs\/` \(v4\.3\.0, released\)\n\n- first\n {2}- sub\n$/);
    assert.doesNotMatch(body, /New release lines/);
  });
});

describe('collectDrift', () => {
  test('reports no drift when every folder is caught up', async () => {
    const {gh} = client({
      ...tagsRoute('v4.3.0', 'v4.2.0'),
      ...tagRoutes(UP, 'v4.3.0', sha('a')),
    });
    const report = await collectDrift({gh, folders: [releasedFolder('v4.3.0', sha('a'))]});
    assert.equal(report.drift, false);
    assert.match(report.sections[0].title, /`docs\/` \(v4\.3\.0, released\)/);
  });

  test('combines branch, released, and new-line findings', async () => {
    const {gh} = client({
      ...tagsRoute('v4.3.0', 'v4.3.1', 'v4.5.0'),
      ...compareRoute(sha('a'), 'v4.4.0', {json: {status: 'ahead', ahead_by: 1, behind_by: 0, commits: commits(1)}}),
      ...tagRoutes(UP, 'v4.3.0', sha('b')),
    });
    const report = await collectDrift({
      gh,
      folders: [branchFolder('v4.4.0', sha('a')), releasedFolder('v4.3.0', sha('b'), 'versioned_docs/version-4.3')],
    });
    assert.equal(report.drift, true);
    assert.deepEqual(report.sections.map((s) => s.items.length), [1, 1, 1]);
    assert.match(report.sections[0].title, /tracking `ceoloide\/ergogen:v4\.4\.0`/);
  });
});

describe('syncIssue', () => {
  const drift = {sections: [{title: 'x', items: [['item']]}], drift: true};
  const clean = {sections: [{title: 'x', items: []}], drift: false};
  const list = (issues) => ({[`GET /repos/${REPO}/issues?state=open&labels=${LABEL}&per_page=100`]: {json: issues}});

  test('creates the label and the issue, then pins it', async () => {
    const mock = client({
      ...list([]),
      [`GET /repos/${REPO}/labels/${LABEL}`]: {status: 404, json: {}},
      [`POST /repos/${REPO}/labels`]: {status: 201, json: {}},
      [`POST /repos/${REPO}/issues`]: {status: 201, json: {number: 7, node_id: 'I_1'}},
      'POST /graphql': {json: {data: {pinIssue: {issue: {number: 7}}}}},
    });
    assert.deepEqual(await syncIssue({gh: mock.gh, repository: REPO, report: drift}), {action: 'created', numbers: [7]});
    const created = mock.calls.find((c) => c.key === `POST /repos/${REPO}/issues`).body;
    assert.deepEqual(created, {title: TITLE, body: renderIssueBody(drift), labels: [LABEL]});
    assert.equal(mock.calls.find((c) => c.key === `POST /repos/${REPO}/labels`).body.name, LABEL);
    assert.deepEqual(mock.unexpected, []);
  });

  test('tolerates a label created by a concurrent run and a failed pin', async () => {
    const warnings = [];
    const mock = client({
      ...list([]),
      [`GET /repos/${REPO}/labels/${LABEL}`]: {status: 404, json: {}},
      [`POST /repos/${REPO}/labels`]: {status: 422, json: {message: 'already_exists'}},
      [`POST /repos/${REPO}/issues`]: {status: 201, json: {number: 8, node_id: 'I_2'}},
      'POST /graphql': {json: {errors: [{message: 'Resource not accessible by integration'}]}},
    });
    const result = await syncIssue({gh: mock.gh, repository: REPO, report: drift, warn: (w) => warnings.push(w)});
    assert.equal(result.action, 'created');
    assert.match(warnings[0], /could not pin it: Resource not accessible/);
  });

  test('skips the label request when the label exists', async () => {
    const mock = client({
      ...list([]),
      [`GET /repos/${REPO}/labels/${LABEL}`]: {json: {name: LABEL}},
      [`POST /repos/${REPO}/issues`]: {status: 201, json: {number: 9}},
    });
    await syncIssue({gh: mock.gh, repository: REPO, report: drift});
    assert.deepEqual(mock.unexpected, []);
  });

  test('updates the oldest open issue only when its body changed', async () => {
    const body = renderIssueBody(drift);
    const same = client(list([{number: 4, title: TITLE, body: body.replace(/\n/g, '\r\n')}, {number: 2, title: TITLE, body}]));
    assert.deepEqual(await syncIssue({gh: same.gh, repository: REPO, report: drift}), {action: 'unchanged', numbers: [2]});
    assert.equal(same.calls.length, 1);
    const changed = client({
      ...list([{number: 5, title: TITLE, body: `${MARKER}\nold`}, {number: 3, pull_request: {}, title: TITLE, body: MARKER}]),
      [`PATCH /repos/${REPO}/issues/5`]: {json: {number: 5}},
    });
    assert.deepEqual(await syncIssue({gh: changed.gh, repository: REPO, report: drift}), {action: 'updated', numbers: [5]});
    assert.deepEqual(changed.calls.at(-1).body, {title: TITLE, body});
  });

  test('comments on and closes open issues when caught up', async () => {
    const mock = client({
      ...list([{number: 6, title: TITLE, body: `${MARKER}\nx`}]),
      [`POST /repos/${REPO}/issues/6/comments`]: {status: 201, json: {}},
      [`PATCH /repos/${REPO}/issues/6`]: {json: {}},
    });
    assert.deepEqual(await syncIssue({gh: mock.gh, repository: REPO, report: clean}), {action: 'closed', numbers: [6]});
    assert.deepEqual(mock.calls.at(-1).body, {state: 'closed', state_reason: 'completed'});
    assert.ok(mock.calls.at(-2).body.body.length > 0);
  });

  test('unpins a closed tracking issue', async () => {
    const warnings = [];
    const mock = client({
      ...list([{number: 6, node_id: 'I_6', title: TITLE, body: MARKER}]),
      [`POST /repos/${REPO}/issues/6/comments`]: {status: 201, json: {}},
      [`PATCH /repos/${REPO}/issues/6`]: {json: {}},
      'POST /graphql': {json: {data: {unpinIssue: {issue: {number: 6}}}}},
    });
    await syncIssue({gh: mock.gh, repository: REPO, report: clean, warn: (w) => warnings.push(w)});
    const unpin = mock.calls.at(-1);
    assert.equal(unpin.key, 'POST /graphql');
    assert.match(unpin.body.query, /unpinIssue\(input: \{issueId: \$id\}\)/);
    assert.deepEqual(unpin.body.variables, {id: 'I_6'});
    assert.equal(mock.calls.at(-2).key, `PATCH /repos/${REPO}/issues/6`);
    assert.deepEqual(warnings, []);
  });

  test('still closes the issue when unpinning fails', async () => {
    for (const route of [
      {json: {errors: [{message: 'Resource not accessible by integration'}]}},
      {status: 502, json: {message: 'Bad Gateway'}},
    ]) {
      const warnings = [];
      const mock = client({
        ...list([{number: 6, node_id: 'I_6', title: TITLE, body: MARKER}]),
        [`POST /repos/${REPO}/issues/6/comments`]: {status: 201, json: {}},
        [`PATCH /repos/${REPO}/issues/6`]: {json: {}},
        'POST /graphql': route,
      });
      const result = await syncIssue({gh: mock.gh, repository: REPO, report: clean, warn: (w) => warnings.push(w)});
      assert.deepEqual(result, {action: 'closed', numbers: [6]});
      assert.equal(warnings.length, 1);
      assert.match(warnings[0], /^Closed #6, but could not unpin it: /);
    }
  });

  test('leaves other issues with the label alone', async () => {
    const unrelated = {number: 1, title: 'Drift in the KiCad page', body: 'Filed by hand.'};
    const created = client({
      ...list([unrelated]),
      [`GET /repos/${REPO}/labels/${LABEL}`]: {json: {name: LABEL}},
      [`POST /repos/${REPO}/issues`]: {status: 201, json: {number: 9}},
    });
    assert.deepEqual(await syncIssue({gh: created.gh, repository: REPO, report: drift}), {action: 'created', numbers: [9]});
    assert.deepEqual(created.unexpected, []);
    assert.ok(!created.calls.some((c) => c.key.includes('/issues/1')));

    const updated = client({
      ...list([unrelated, {number: 4, title: TITLE, body: `${MARKER}\nold`}]),
      [`PATCH /repos/${REPO}/issues/4`]: {json: {number: 4}},
    });
    assert.deepEqual(await syncIssue({gh: updated.gh, repository: REPO, report: drift}), {action: 'updated', numbers: [4]});
    assert.deepEqual(updated.unexpected, []);

    const closed = client({
      ...list([unrelated, {number: 4, title: TITLE, body: MARKER}]),
      [`POST /repos/${REPO}/issues/4/comments`]: {status: 201, json: {}},
      [`PATCH /repos/${REPO}/issues/4`]: {json: {}},
    });
    assert.deepEqual(await syncIssue({gh: closed.gh, repository: REPO, report: clean}), {action: 'closed', numbers: [4]});
    assert.deepEqual(closed.unexpected, []);
    assert.ok(!closed.calls.some((c) => c.key.includes('/issues/1')));

    const alone = client(list([unrelated]));
    assert.deepEqual(await syncIssue({gh: alone.gh, repository: REPO, report: clean}), {action: 'none', numbers: []});
    assert.equal(alone.calls.length, 1);
  });

  test('does nothing when caught up with no open issue', async () => {
    const mock = client(list([]));
    assert.deepEqual(await syncIssue({gh: mock.gh, repository: REPO, report: clean}), {action: 'none', numbers: []});
    assert.equal(mock.calls.length, 1);
  });
});

describe('main', () => {
  function setup() {
    const root = mkdtempSync(join(tmpdir(), 'drift-main-'));
    mkdirSync(join(root, 'docs'));
    writeFileSync(join(root, 'docs/_engine.json'), JSON.stringify({repository: UP, release: 'v4.3.0', commit: sha('a')}));
    const summary = join(root, 'summary.md');
    writeFileSync(summary, '');
    const lines = [];
    return {
      root,
      summary,
      lines,
      log: (line) => lines.push(line),
      env: {GITHUB_REPOSITORY: REPO, GITHUB_TOKEN: 't', GITHUB_STEP_SUMMARY: summary},
    };
  }
  const issueCalls = (calls) => calls.filter((c) => c.key.includes(`/repos/${REPO}/`) && c.key !== `GET /repos/${REPO}/issues?state=open&labels=${LABEL}&per_page=100`);

  test('closes the tracking issue on a clean run', async () => {
    const s = setup();
    const mock = mockFetch({
      ...tagsRoute('v4.3.0'),
      ...tagRoutes(UP, 'v4.3.0', sha('a')),
      [`GET /repos/${REPO}/issues?state=open&labels=${LABEL}&per_page=100`]: {json: [{number: 3, title: TITLE, body: MARKER}]},
      [`POST /repos/${REPO}/issues/3/comments`]: {status: 201, json: {}},
      [`PATCH /repos/${REPO}/issues/3`]: {json: {}},
    });
    assert.equal(await main({env: s.env, fetch: mock.fetch, root: s.root, log: s.log}), 0);
    assert.match(s.lines.at(-1), /No docs drift; closed #3\./);
  });

  test('creates the tracking issue when drift is found', async () => {
    const s = setup();
    const mock = mockFetch({
      ...tagsRoute('v4.3.0', 'v4.3.1'),
      ...tagRoutes(UP, 'v4.3.0', sha('a')),
      [`GET /repos/${REPO}/issues?state=open&labels=${LABEL}&per_page=100`]: {json: []},
      [`GET /repos/${REPO}/labels/${LABEL}`]: {json: {}},
      [`POST /repos/${REPO}/issues`]: {status: 201, json: {number: 11}},
    });
    assert.equal(await main({env: s.env, fetch: mock.fetch, root: s.root, log: s.log}), 0);
    assert.match(s.lines.at(-1), /tracking issue created \(#11\)/);
    assert.match(readFileSync(s.summary, 'utf8'), /Newer patch release/);
  });

  for (const [name, routes] of [
    ['a server error', {[`GET /repos/${UP}/tags?per_page=100`]: {status: 500, json: {}}}],
    ['a rate limit', {[`GET /repos/${UP}/tags?per_page=100`]: {status: 429, json: {}}}],
    ['a network error', {[`GET /repos/${UP}/tags?per_page=100`]: {networkError: true}}],
    ['malformed JSON', {[`GET /repos/${UP}/tags?per_page=100`]: {text: '<html>'}}],
    [
      'incomplete pagination',
      {
        [`GET /repos/${UP}/tags?per_page=100`]: {json: [{name: 'v4.3.0'}], headers: {link: `<https://api.github.com/repos/${UP}/tags?page=2>; rel="next"`}},
        [`GET /repos/${UP}/tags?page=2`]: {status: 502, text: ''},
      },
    ],
    [
      'a failed tag lookup',
      {...tagsRoute('v4.3.0'), [`GET /repos/${UP}/git/ref/tags/v4.3.0`]: {status: 503, json: {}}},
    ],
  ]) {
    test(`fails closed on ${name} without touching the issue`, async () => {
      const s = setup();
      const mock = mockFetch(routes);
      assert.equal(await main({env: s.env, fetch: mock.fetch, root: s.root, log: s.log}), 1);
      assert.deepEqual(issueCalls(mock.calls), []);
      assert.ok(!mock.calls.some((c) => c.key.includes('/issues')));
      assert.match(s.lines.at(-1), /^::error title=Docs drift::Stopped without touching the tracking issue/);
    });
  }

  test('fails on a malformed repository name', async () => {
    const s = setup();
    s.env.GITHUB_REPOSITORY = 'nope';
    assert.equal(await main({env: s.env, fetch: mockFetch({}).fetch, root: s.root, log: s.log}), 1);
  });
});
