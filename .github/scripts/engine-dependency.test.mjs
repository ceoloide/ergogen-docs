import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {describe, test} from 'node:test';
import {
  checkCompanion,
  evaluate,
  main,
  parseCompanions,
  readChanges,
  releasedChanges,
  stripCode,
  verifyReleasedFolder,
} from './engine-dependency.mjs';
import {createGitHub, resolveTagCommit} from './github.mjs';
import {mockFetch, sha, tagRoutes} from './mock-github.mjs';

const pr = (repository, number, data) => ({[`GET /repos/${repository}/pulls/${number}`]: {json: data}});
const MERGED = {state: 'closed', merged: true};
const OPEN = {state: 'open', merged: false};
const CLOSED = {state: 'closed', merged: false};
const gh = (routes, token = 'token') => {
  const mock = mockFetch(routes);
  return {gh: createGitHub({fetch: mock.fetch, token}), ...mock};
};
const released = (release, commit, extra = {}) => ({
  value: {repository: 'ergogen/ergogen', release, commit, ...extra},
});
const change = (path, base, head, status = base ? 'M' : 'A') => ({path, status, base, head});

describe('parseCompanions', () => {
  test('finds no declaration in an independent PR', () => {
    assert.deepEqual(parseCompanions('Fix a typo in the outlines page.'), {links: [], errors: []});
    assert.deepEqual(parseCompanions(null), {links: [], errors: []});
  });

  test('reads every declaration, deduplicates, and drops trailing punctuation', () => {
    const body = [
      'Waits for the engine change to merge.',
      '',
      'Companion to https://github.com/ceoloide/ergogen/pull/194.',
      'Also companion to https://github.com/ergogen/ergogen/pull/12, and',
      '(Companion to https://github.com/ergogen/ergogen/pull/12)',
      'Companion to: <https://github.com/Ergogen/Ergogen/pull/13/>',
      'Companion to [the engine PR](https://github.com/ceoloide/ergogen/pull/7)!',
      'Companion to **https://github.com/ceoloide/ergogen/pull/8**',
    ].join('\n');
    const {links, errors} = parseCompanions(body);
    assert.deepEqual(errors, []);
    assert.deepEqual(
      links.map((l) => l.url),
      [
        'https://github.com/ceoloide/ergogen/pull/194',
        'https://github.com/ergogen/ergogen/pull/12',
        'https://github.com/ergogen/ergogen/pull/13',
        'https://github.com/ceoloide/ergogen/pull/7',
        'https://github.com/ceoloide/ergogen/pull/8',
      ],
    );
    assert.deepEqual(links[0], {
      repository: 'ceoloide/ergogen',
      number: 194,
      url: 'https://github.com/ceoloide/ergogen/pull/194',
    });
  });

  test('ignores declarations in fenced blocks, inline code, and HTML comments', () => {
    const body = [
      'Docs for the new syntax.',
      '```md',
      'Companion to https://github.com/ergogen/ergogen/issues/1',
      '```',
      '~~~~',
      'Companion to https://example.com',
      '```',
      'still inside the tilde fence: Companion to nothing',
      '~~~~',
      'Write `Companion to https://github.com/other/repo/pull/1` in the engine PR.',
      'Or ``Companion to `nested` ticks``.',
      '<!-- Companion to https://github.com/ergogen/ergogen/pull/<number> -->',
    ].join('\n');
    assert.deepEqual(parseCompanions(body), {links: [], errors: []});
  });

  test('an unclosed fence hides the rest of the description', () => {
    assert.deepEqual(stripCode('a\n```\nCompanion to x').includes('Companion'), false);
  });

  test('an inline backtick run inside a fence opener is not a fence', () => {
    const {errors} = parseCompanions('```Companion to `x``` and\nCompanion to nowhere');
    assert.equal(errors.length, 1);
    assert.match(errors[0], /`Companion to nowhere`/);
  });

  test('an unmatched backtick stays in its paragraph', () => {
    const body = 'Fixed typo in `foo\n\nCompanion to https://github.com/ergogen/ergogen/pull/999\n\nAlso fixed `bar';
    assert.deepEqual(parseCompanions(body).links.map((l) => l.number), [999]);
    const wrapped = 'A `span that\nwraps` once.\nCompanion to https://github.com/ergogen/ergogen/pull/5';
    assert.deepEqual(parseCompanions(wrapped).links.map((l) => l.number), [5]);
    assert.deepEqual(parseCompanions('An escaped \\` tick.\nCompanion to https://github.com/ergogen/ergogen/pull/6 `x`').links.map((l) => l.number), [6]);
  });

  test('a backtick inside an HTML comment opens no code span', () => {
    const body = "<!-- Don't use ` here -->\nCompanion to https://github.com/ergogen/ergogen/pull/999\n`code`";
    assert.deepEqual(parseCompanions(body), {
      links: [{repository: 'ergogen/ergogen', number: 999, url: 'https://github.com/ergogen/ergogen/pull/999'}],
      errors: [],
    });
    assert.deepEqual(parseCompanions('Write `<!--` to open a comment.\nCompanion to https://github.com/ergogen/ergogen/pull/7').links.length, 1);
  });

  test('reads line-start declarations behind list, quote, and emphasis markers', () => {
    const body = [
      '- Companion to https://github.com/ergogen/ergogen/pull/1',
      '  * Companion to https://github.com/ergogen/ergogen/pull/2',
      '+ Companion to https://github.com/ergogen/ergogen/pull/3',
      '1. Companion to https://github.com/ergogen/ergogen/pull/4',
      '> Companion to https://github.com/ergogen/ergogen/pull/5',
      '**Companion to:** https://github.com/ergogen/ergogen/pull/6',
      '_Companion to_ https://github.com/ergogen/ergogen/pull/7',
    ].join('\n');
    const {links, errors} = parseCompanions(body);
    assert.deepEqual(errors, []);
    assert.deepEqual(links.map((l) => l.number), [1, 2, 3, 4, 5, 6, 7]);
  });

  test('leaves "companion to" in ordinary prose alone', () => {
    for (const body of [
      'This page is a companion to the outlines guide.',
      'PR 2 of the workflow, a companion to the engine check.',
      'The cases page is a companion to [the outlines page](outlines.md).',
    ]) {
      assert.deepEqual(parseCompanions(body), {links: [], errors: []}, body);
    }
  });

  test('still checks a line-start declaration that names no link', () => {
    for (const body of ['Companion to the outlines guide.', '- Companion to the engine change', '> **Companion to** nothing']) {
      const {errors} = parseCompanions(body);
      assert.equal(errors.length, 1, body);
      assert.match(errors[0], /is not a link to an engine pull request/, body);
    }
  });

  test('still checks a link or reference inside a sentence', () => {
    for (const [body, error] of [
      ['This is a companion to https://github.com/ergogen/ergogen/issues/4.', /points at an issue/],
      ['This is a companion to <https://example.com/pull/1>.', /is not a link to an engine pull request/],
      ['This is a companion to [the PR](https://github.com/ceoloide/ergogen-docs/pull/3).', /can only be a companion to/],
      ['This is a companion to #194.', /is not a link to an engine pull request/],
      ['This is a companion to ergogen/ergogen#194.', /is not a link to an engine pull request/],
      ['This is a companion to http://github.com/ergogen/ergogen/pull/1.', /is not a link to an engine pull request/],
    ]) {
      const {links, errors} = parseCompanions(body);
      assert.deepEqual(links, [], body);
      assert.equal(errors.length, 1, body);
      assert.match(errors[0], error, body);
    }
    const valid = parseCompanions('This is a companion to https://github.com/ergogen/ergogen/pull/9.');
    assert.deepEqual(valid.links.map((l) => l.number), [9]);
  });

  test('rejects issue links', () => {
    const {links, errors} = parseCompanions('Companion to https://github.com/ergogen/ergogen/issues/184.');
    assert.deepEqual(links, []);
    assert.equal(errors.length, 1);
    assert.match(errors[0], /points at an issue/);
  });

  test('rejects pull requests of other repositories', () => {
    for (const url of [
      'https://github.com/ceoloide/ergogen-docs/pull/12',
      'https://github.com/someone/ergogen/pull/12',
      'https://github.com/ergogen/ergogen-gui/pull/3',
    ]) {
      const {links, errors} = parseCompanions(`Companion to ${url}`);
      assert.deepEqual(links, [], url);
      assert.match(errors[0], /can only be a companion to a pull request of ceoloide\/ergogen or ergogen\/ergogen/, url);
    }
  });

  test('rejects malformed and non-GitHub references', () => {
    for (const target of [
      '#194',
      'ergogen/ergogen#194',
      'http://github.com/ergogen/ergogen/pull/1',
      'https://gitlab.com/ergogen/ergogen/pull/1',
      'https://github.com.evil.example/ergogen/ergogen/pull/1',
      'the engine change',
    ]) {
      const {links, errors} = parseCompanions(`Companion to ${target}`);
      assert.deepEqual(links, [], target);
      assert.match(errors[0], /is not a link to an engine pull request/, target);
    }
  });

  test('rejects links that are not a plain pull request', () => {
    for (const target of [
      'https://github.com/ergogen/ergogen/pull/0',
      'https://github.com/ergogen/ergogen/pull/12/files',
      'https://github.com/ergogen/ergogen/pull/12#issuecomment-1',
      'https://github.com/ergogen/ergogen/pull/12?x=1',
      'https://github.com/ergogen/ergogen/commit/abc',
    ]) {
      const {links, errors} = parseCompanions(`Companion to ${target}`);
      assert.deepEqual(links, [], target);
      assert.match(errors[0], /is not a plain engine pull request link/, target);
    }
  });

  test('reports a declaration with no target', () => {
    const {errors} = parseCompanions('Companion to');
    assert.match(errors[0], /names no pull request/);
  });

  test('keeps a valid link when another declaration is invalid', () => {
    const {links, errors} = parseCompanions(
      'Companion to https://github.com/ergogen/ergogen/pull/1\nCompanion to https://github.com/ergogen/ergogen/issues/2',
    );
    assert.equal(links.length, 1);
    assert.equal(errors.length, 1);
  });

  test('defuses untrusted characters in messages', () => {
    const long = 'x'.repeat(300);
    const {errors} = parseCompanions(`Companion to \`a\`::error::${long}\u0007`);
    // The first code span is blanked, so the target is what follows it.
    assert.equal(errors.length, 1);
    assert.ok(errors[0].length < 400);
    assert.doesNotMatch(errors[0], /\u0007/);
    const ticks = parseCompanions('Companion to https://x.example/`y`');
    assert.doesNotMatch(ticks.errors[0].replace(/`Companion to [^`]*`/, ''), /y`/);
  });
});

describe('checkCompanion', () => {
  const link = {repository: 'ceoloide/ergogen', number: 5};

  test('passes a merged PR', async () => {
    const {gh: client} = gh(pr('ceoloide/ergogen', 5, MERGED));
    assert.deepEqual(await checkCompanion(client, link), {note: 'ceoloide/ergogen#5 is merged.'});
  });

  test('fails an open PR and a PR closed without merging with distinct messages', async () => {
    const open = await checkCompanion(gh(pr('ceoloide/ergogen', 5, OPEN)).gh, link);
    assert.match(open.error, /is still open\. Merge the engine change first/);
    const closed = await checkCompanion(gh(pr('ceoloide/ergogen', 5, CLOSED)).gh, link);
    assert.match(closed.error, /was closed without merging/);
  });

  test('fails a missing PR and a malformed answer', async () => {
    const missing = await checkCompanion(gh({'GET /repos/ceoloide/ergogen/pulls/5': {status: 404, json: {}}}).gh, link);
    assert.match(missing.error, /does not exist/);
    const odd = await checkCompanion(gh(pr('ceoloide/ergogen', 5, {state: 'open'})).gh, link);
    assert.match(odd.error, /unexpected answer/);
    const weird = await checkCompanion(gh(pr('ceoloide/ergogen', 5, {state: 'draft', merged: false})).gh, link);
    assert.match(weird.error, /unexpected state/);
  });

  test('retries a cross-repo 403 once without the token', async () => {
    const mock = gh({
      'GET /repos/ceoloide/ergogen/pulls/5': ({auth}) =>
        auth ? {status: 403, json: {message: 'Resource not accessible by integration'}} : {json: MERGED},
    });
    assert.deepEqual(await checkCompanion(mock.gh, link), {note: 'ceoloide/ergogen#5 is merged.'});
    assert.deepEqual(mock.calls.map((c) => c.auth), [true, false]);
  });

  test('fails closed when the unauthenticated retry fails too', async () => {
    const mock = gh({'GET /repos/ceoloide/ergogen/pulls/5': {status: 401, json: {message: 'Bad credentials'}}});
    const result = await checkCompanion(mock.gh, link);
    assert.match(result.error, /Could not read ceoloide\/ergogen#5 .*HTTP 401/);
    assert.equal(mock.calls.length, 2);
  });

  test('does not retry a rate limit', async () => {
    const mock = gh({
      'GET /repos/ceoloide/ergogen/pulls/5': {
        status: 403,
        json: {message: 'API rate limit exceeded'},
        headers: {'x-ratelimit-remaining': '0'},
      },
    });
    const result = await checkCompanion(mock.gh, link);
    assert.match(result.error, /rate limit reached/);
    assert.equal(mock.calls.length, 1);
  });

  test('fails closed on server errors, malformed JSON, and network errors', async () => {
    for (const route of [{status: 502, text: 'bad gateway'}, {text: '{not json'}, {networkError: true}]) {
      const result = await checkCompanion(gh({'GET /repos/ceoloide/ergogen/pulls/5': route}).gh, link);
      assert.match(result.error, /Could not read ceoloide\/ergogen#5/);
    }
  });
});

describe('resolveTagCommit', () => {
  test('resolves lightweight, annotated, and nested tags', async () => {
    const commit = sha('a');
    const light = await resolveTagCommit(gh(tagRoutes('ergogen/ergogen', 'v4.3.1', commit)).gh, 'ergogen/ergogen', 'v4.3.1');
    assert.deepEqual(light, {found: true, sha: commit, annotated: false});
    const nested = await resolveTagCommit(
      gh(tagRoutes('ergogen/ergogen', 'v4.3.1', commit.toUpperCase(), [sha('b'), sha('c')])).gh,
      'ergogen/ergogen',
      'v4.3.1',
    );
    assert.deepEqual(nested, {found: true, sha: commit, annotated: true});
  });

  test('reports a missing tag as not found', async () => {
    const result = await resolveTagCommit(
      gh({'GET /repos/ergogen/ergogen/git/ref/tags/v9.9.9': {status: 404, json: {}}}).gh,
      'ergogen/ergogen',
      'v9.9.9',
    );
    assert.deepEqual(result, {found: false});
  });

  test('fails closed on unexpected objects, deep nesting, and missing tag objects', async () => {
    const tree = {'GET /repos/ergogen/ergogen/git/ref/tags/v1.0.0': {json: {ref: 'refs/tags/v1.0.0', object: {type: 'tree', sha: sha('d')}}}};
    await assert.rejects(resolveTagCommit(gh(tree).gh, 'ergogen/ergogen', 'v1.0.0'), /points at a tree/);
    const chain = ['1', '2', '3', '4', '5', '6'].map(sha);
    await assert.rejects(
      resolveTagCommit(gh(tagRoutes('ergogen/ergogen', 'v1.0.0', sha('a'), chain)).gh, 'ergogen/ergogen', 'v1.0.0'),
      /nests more than 5/,
    );
    const broken = tagRoutes('ergogen/ergogen', 'v1.0.0', sha('a'), [sha('b')]);
    broken[`GET /repos/ergogen/ergogen/git/tags/${sha('b')}`] = {status: 404, json: {}};
    await assert.rejects(resolveTagCommit(gh(broken).gh, 'ergogen/ergogen', 'v1.0.0'), /HTTP 404/);
    const other = {'GET /repos/ergogen/ergogen/git/ref/tags/v1.0.0': {json: {ref: 'refs/tags/v1.0.0x', object: {type: 'commit', sha: sha('a')}}}};
    await assert.rejects(resolveTagCommit(gh(other).gh, 'ergogen/ergogen', 'v1.0.0'), /unexpected ref/);
  });

  test('reads a list of prefix matches as not found, unless it holds the tag itself', async () => {
    const prefix = {'GET /repos/ergogen/ergogen/git/ref/tags/v4.4.0': {json: [{ref: 'refs/tags/v4.4.0-rc1', object: {type: 'commit', sha: sha('b')}}]}};
    assert.deepEqual(await resolveTagCommit(gh(prefix).gh, 'ergogen/ergogen', 'v4.4.0'), {found: false});
    const exact = {
      'GET /repos/ergogen/ergogen/git/ref/tags/v4.4.0': {
        json: [
          {ref: 'refs/tags/v4.4.0', object: {type: 'commit', sha: sha('a')}},
          {ref: 'refs/tags/v4.4.0-rc1', object: {type: 'commit', sha: sha('b')}},
        ],
      },
    };
    assert.deepEqual(await resolveTagCommit(gh(exact).gh, 'ergogen/ergogen', 'v4.4.0'), {found: true, sha: sha('a'), annotated: false});
  });
});

describe('releasedChanges', () => {
  test('selects folders that become or stay released with a new release or commit', () => {
    const branchBase = {value: {repository: 'ceoloide/ergogen', release: 'v4.4.0', commit: sha('1'), branch: 'v4.4.0'}};
    const {verify, errors} = releasedChanges([
      change('docs/_engine.json', branchBase, released('v4.4.0', sha('2'))),
      change('versioned_docs/version-4.3/_engine.json', released('v4.3.0', sha('3')), released('v4.3.1', sha('4'))),
      change('versioned_docs/version-4.2/_engine.json', released('v4.2.0', sha('5')), released('v4.2.0', sha('6'))),
      change('versioned_docs/version-4.1/_engine.json', null, released('v4.1.0', sha('7'))),
    ]);
    assert.deepEqual(errors, []);
    assert.deepEqual(verify.map((v) => v.path), [
      'docs/_engine.json',
      'versioned_docs/version-4.3/_engine.json',
      'versioned_docs/version-4.2/_engine.json',
      'versioned_docs/version-4.1/_engine.json',
    ]);
  });

  test('skips branch folders and released folders whose release and commit stay put', () => {
    const {verify} = releasedChanges([
      change(
        'docs/_engine.json',
        {value: {repository: 'ceoloide/ergogen', release: 'v4.4.0', commit: sha('1'), branch: 'v4.4.0'}},
        {value: {repository: 'ceoloide/ergogen', release: 'v4.4.0', commit: sha('2'), branch: 'v4.4.0'}},
      ),
      change('versioned_docs/version-4.3/_engine.json', released('v4.3.0', sha('a')), released('v4.3.0', sha('A'))),
    ]);
    assert.deepEqual(verify, []);
  });

  test('verifies a released folder whose repository alone changed', () => {
    const {verify} = releasedChanges([
      change(
        'versioned_docs/version-4.3/_engine.json',
        {value: {repository: 'ceoloide/ergogen', release: 'v4.3.0', commit: sha('a')}},
        released('v4.3.0', sha('a')),
      ),
      change('versioned_docs/version-4.2/_engine.json', released('v4.2.0', sha('b')), {
        value: {repository: 'Ergogen/Ergogen', release: 'v4.2.0', commit: sha('b')},
      }),
    ]);
    assert.deepEqual(verify.map((v) => v.path), ['versioned_docs/version-4.3/_engine.json']);
  });

  test('reports a malformed branch instead of treating it as a branch folder', () => {
    for (const branch of [true, 1, '', '   ', null]) {
      const {verify, errors} = releasedChanges([change('docs/_engine.json', null, released('v4.4.0', sha('a'), {branch}))]);
      assert.deepEqual(verify, [], String(branch));
      assert.equal(errors.length, 1, String(branch));
      assert.match(errors[0], /^docs\/_engine\.json has a malformed `branch`/, String(branch));
    }
  });

  test('reports an unreadable head file', () => {
    const {errors} = releasedChanges([change('docs/_engine.json', null, {error: 'is not valid JSON (x)'})]);
    assert.deepEqual(errors, ['docs/_engine.json is not valid JSON (x).']);
  });
});

describe('verifyReleasedFolder', () => {
  const folder = (engine) => ({path: 'docs/_engine.json', engine});

  test('checks the repository, release, and full commit before calling GitHub', async () => {
    const {gh: client, calls} = gh({});
    assert.match(
      (await verifyReleasedFolder(client, folder({repository: 'ceoloide/ergogen', release: 'v4.3.1', commit: sha('a')}))).error,
      /must be ergogen\/ergogen/,
    );
    assert.match(
      (await verifyReleasedFolder(client, folder({repository: 'ergogen/ergogen', release: '4.3.1', commit: sha('a')}))).error,
      /needs a `release`/,
    );
    assert.match(
      (await verifyReleasedFolder(client, folder({repository: 'ergogen/ergogen', release: 'v4.3.1', commit: 'abc1234'}))).error,
      /full 40-character SHA/,
    );
    assert.equal(calls.length, 0);
  });

  test('passes a matching lightweight or annotated tag, case-insensitively', async () => {
    const engine = {repository: 'ergogen/ergogen', release: 'v4.3.1', commit: sha('A')};
    const light = await verifyReleasedFolder(gh(tagRoutes('ergogen/ergogen', 'v4.3.1', sha('a'))).gh, folder(engine));
    assert.match(light.note, /resolves to a{40}/);
    const annotated = await verifyReleasedFolder(
      gh(tagRoutes('ergogen/ergogen', 'v4.3.1', sha('a'), [sha('b')])).gh,
      folder(engine),
    );
    assert.ok(annotated.note);
  });

  test('fails a mismatched, missing, or unreadable tag', async () => {
    const engine = {repository: 'ergogen/ergogen', release: 'v4.3.1', commit: sha('a')};
    const mismatch = await verifyReleasedFolder(gh(tagRoutes('ergogen/ergogen', 'v4.3.1', sha('c'), [sha('b')])).gh, folder(engine));
    assert.match(mismatch.error, /resolves to c{40}\. Set `commit` to the tagged commit/);
    const missing = await verifyReleasedFolder(
      gh({'GET /repos/ergogen/ergogen/git/ref/tags/v4.3.1': {status: 404, json: {}}}).gh,
      folder(engine),
    );
    assert.match(missing.error, /not tagged on ergogen\/ergogen yet\. Keep `branch`/);
    const prefixOnly = await verifyReleasedFolder(
      gh({'GET /repos/ergogen/ergogen/git/ref/tags/v4.3.1': {json: [{ref: 'refs/tags/v4.3.1-rc1', object: {type: 'commit', sha: sha('a')}}]}}).gh,
      folder(engine),
    );
    assert.match(prefixOnly.error, /is not tagged on ergogen\/ergogen yet/);
    const down = await verifyReleasedFolder(
      gh({'GET /repos/ergogen/ergogen/git/ref/tags/v4.3.1': {status: 500, json: {}}}).gh,
      folder(engine),
    );
    assert.match(down.error, /Could not verify v4\.3\.1/);
  });
});

describe('evaluate', () => {
  test('passes an independent PR that changes no _engine.json', async () => {
    const {gh: client, calls} = gh({});
    const result = await evaluate({body: 'Reword the units page.', changes: [], gh: client});
    assert.deepEqual(result.errors, []);
    assert.match(result.notes[0], /independent/);
    assert.equal(calls.length, 0);
  });

  test('verifies the tag of an independent PR that publishes a patch release', async () => {
    const changes = [change('docs/_engine.json', released('v4.3.0', sha('1')), released('v4.3.1', sha('2')))];
    const good = await evaluate({body: '', changes, gh: gh(tagRoutes('ergogen/ergogen', 'v4.3.1', sha('2'), [sha('9')])).gh});
    assert.deepEqual(good.errors, []);
    const bad = await evaluate({body: '', changes, gh: gh(tagRoutes('ergogen/ergogen', 'v4.3.1', sha('3'))).gh});
    assert.equal(bad.errors.length, 1);
  });

  test('passes when every linked engine PR is merged', async () => {
    const body = 'Companion to https://github.com/ceoloide/ergogen/pull/1\nCompanion to https://github.com/ergogen/ergogen/pull/2';
    const result = await evaluate({
      body,
      changes: [],
      gh: gh({...pr('ceoloide/ergogen', 1, MERGED), ...pr('ergogen/ergogen', 2, MERGED)}).gh,
    });
    assert.deepEqual(result.errors, []);
    assert.equal(result.notes.length, 2);
  });

  test('reports every blocking link in one run', async () => {
    const body = [
      'Companion to https://github.com/ceoloide/ergogen/pull/1',
      'Companion to https://github.com/ceoloide/ergogen/pull/2',
      'Companion to https://github.com/ergogen/ergogen/pull/3',
      'Companion to https://github.com/ergogen/ergogen/issues/4',
    ].join('\n');
    const result = await evaluate({
      body,
      changes: [change('docs/_engine.json', null, released('v4.3.1', sha('2')))],
      gh: gh({
        ...pr('ceoloide/ergogen', 1, MERGED),
        ...pr('ceoloide/ergogen', 2, OPEN),
        ...pr('ergogen/ergogen', 3, CLOSED),
        'GET /repos/ergogen/ergogen/git/ref/tags/v4.3.1': {status: 404, json: {}},
      }).gh,
    });
    assert.equal(result.errors.length, 4);
    assert.match(result.errors.join('\n'), /issue/);
    assert.match(result.errors.join('\n'), /#2 is still open/);
    assert.match(result.errors.join('\n'), /#3 was closed without merging/);
    assert.match(result.errors.join('\n'), /not tagged/);
  });

  test('never treats an invalid declaration as an independent PR', async () => {
    const result = await evaluate({body: 'Companion to #194', changes: [], gh: gh({}).gh});
    assert.equal(result.errors.length, 1);
    assert.equal(result.notes.length, 0);
  });
});

describe('readChanges', () => {
  test('reads added and modified _engine.json files at the merge base and head', () => {
    const files = {
      [`mb:docs/_engine.json`]: '{"repository":"ergogen/ergogen","release":"v4.3.0","commit":"1"}',
      [`${sha('f')}:docs/_engine.json`]: '{"repository":"ergogen/ergogen","release":"v4.3.1","commit":"2"}',
      [`${sha('f')}:versioned_docs/version-4.2/_engine.json`]: '{oops',
    };
    const commands = [];
    const git = (args) => {
      commands.push(args);
      if (args[0] === 'merge-base') return 'mb\n';
      if (args[0] === 'diff') {
        return [
          'M', 'docs/_engine.json',
          'A', 'versioned_docs/version-4.2/_engine.json',
          'D', 'versioned_docs/version-4.1/_engine.json',
          'M', 'versioned_docs/a/b/_engine.json',
          '',
        ].join('\0');
      }
      return files[args[1]];
    };
    const changes = readChanges({git, baseSha: sha('b'), headSha: sha('f')});
    assert.deepEqual(commands[0], ['merge-base', sha('b'), sha('f')]);
    assert.equal(changes.length, 2);
    assert.equal(changes[0].base.value.release, 'v4.3.0');
    assert.equal(changes[0].head.value.release, 'v4.3.1');
    assert.equal(changes[1].base, null);
    assert.match(changes[1].head.error, /not valid JSON/);
  });
});

describe('main', () => {
  function setup(body) {
    const dir = mkdtempSync(join(tmpdir(), 'engine-dependency-'));
    const eventPath = join(dir, 'event.json');
    const summary = join(dir, 'summary.md');
    writeFileSync(eventPath, JSON.stringify({pull_request: {body, base: {sha: sha('b')}, head: {sha: sha('f')}}}));
    writeFileSync(summary, '');
    const lines = [];
    const git = (args) => (args[0] === 'merge-base' ? 'mb\n' : '');
    const env = {GITHUB_EVENT_PATH: eventPath, GITHUB_STEP_SUMMARY: summary, GITHUB_TOKEN: 't', GITHUB_REPOSITORY: 'ceoloide/ergogen-docs'};
    return {env, git, lines, log: (line) => lines.push(line), summary};
  }

  test('passes an independent PR', async () => {
    const s = setup('No engine change here.');
    assert.equal(await main({env: s.env, git: s.git, log: s.log, fetch: mockFetch({}).fetch}), 0);
    assert.match(readFileSync(s.summary, 'utf8'), /passed/);
  });

  test('keeps untrusted text on the annotation line', async () => {
    const s = setup('Companion to https://evil.example/%0A::warning::x\n::error::injected');
    assert.equal(await main({env: s.env, git: s.git, log: s.log, fetch: mockFetch({}).fetch}), 1);
    const annotations = s.lines.filter((l) => l.startsWith('::'));
    assert.equal(annotations.length, 1);
    assert.match(annotations[0], /^::error title=Engine dependency::/);
    assert.match(annotations[0], /%250A/);
  });

  test('fails when the event or git history is unusable', async () => {
    const s = setup('');
    const broken = () => {
      throw new Error('fatal: bad object');
    };
    assert.equal(await main({env: s.env, git: broken, log: s.log, fetch: mockFetch({}).fetch}), 1);
    assert.match(s.lines.join('\n'), /could not run: fatal: bad object/);
    writeFileSync(s.env.GITHUB_EVENT_PATH, JSON.stringify({pull_request: {base: {}, head: {}}}));
    assert.equal(await main({env: s.env, git: s.git, log: s.log, fetch: mockFetch({}).fetch}), 1);
  });
});
