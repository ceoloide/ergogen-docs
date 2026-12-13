// Engine dependency check for docs pull requests.
//
// 1. Every `Companion to <engine PR>` line in the description must name a merged
//    pull request of ceoloide/ergogen or ergogen/ergogen. A PR without one is
//    independent and passes this part.
// 2. Every `_engine.json` the PR adds or changes into a released folder (no
//    `branch`) must name a tag of ergogen/ergogen that resolves to its `commit`.
//
// The PR description is untrusted. It is read from the event file, never from
// the workflow's expressions, and only allowlisted URLs reach the GitHub API.

import {execFileSync} from 'node:child_process';
import {appendFileSync, readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {
  GitHubError,
  REPOSITORY,
  SHA40,
  UPSTREAM,
  createGitHub,
  escapeAnnotation,
  parseRelease,
  resolveTagCommit,
} from './github.mjs';

export const ENGINE_JSON = /^(docs|versioned_docs\/[^/]+)\/_engine\.json$/;
const ENGINE_PR = /^https:\/\/github\.com\/(ceoloide|ergogen)\/(ergogen)\/pull\/([1-9]\d{0,9})\/?$/i;
const EXAMPLE = '`Companion to https://github.com/ergogen/ergogen/pull/<number>` (or `ceoloide/ergogen`)';

// Blank out fenced code blocks, inline code spans, and HTML comments, so an
// example written in code or a template comment doesn't count as a declaration.
export function stripCode(markdown) {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n');
  const kept = [];
  let fence = null;
  for (const line of lines) {
    const match = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (match && match[1][0] === fence[0] && match[1].length >= fence.length && match[2].trim() === '') {
        fence = null;
      }
      kept.push('');
      continue;
    }
    if (match && !(match[1][0] === '`' && match[2].includes('`'))) {
      fence = match[1];
      kept.push('');
      continue;
    }
    kept.push(line);
  }
  return stripInline(kept.join('\n'));
}

// Where the backtick run of `length` that closes a code span opened before
// `from` starts, or -1 when the paragraph (or the text) ends first.
function closingRun(text, from, length) {
  const blankLine = /\n[ \t]*(?:\n|$)/y;
  for (let i = from; i < text.length; ) {
    if (text[i] === '`') {
      let end = i;
      while (text[end] === '`') end++;
      if (end - i === length) return i;
      i = end;
    } else {
      blankLine.lastIndex = i;
      if (text[i] === '\n' && blankLine.test(text)) return -1;
      i++;
    }
  }
  return -1;
}

// One left-to-right pass, so whichever of a code span or a comment opens first
// hides the other: a backtick inside a comment opens no code span, and `<!--`
// inside a code span opens no comment. A backtick run with no closing run in
// its paragraph is plain text, as in CommonMark. A comment without `-->` hides
// the rest of the text.
function stripInline(text) {
  let out = '';
  for (let i = 0; i < text.length; ) {
    if (text.startsWith('<!--', i)) {
      const end = text.indexOf('-->', i + 4);
      out += ' ';
      i = end === -1 ? text.length : end + 3;
    } else if (text[i] === '\\' && text[i + 1] === '`') {
      out += '\\`';
      i += 2;
    } else if (text[i] === '`') {
      let end = i;
      while (text[end] === '`') end++;
      const close = closingRun(text, end, end - i);
      if (close === -1) {
        out += text.slice(i, end);
        i = end;
      } else {
        out += ' ';
        i = close + (end - i);
      }
    } else {
      out += text[i];
      i++;
    }
  }
  return out;
}

// Shorten and defuse untrusted text before it goes into a message.
export function show(text) {
  const clean = String(text).replace(/[\u0000-\u001f\u007f`]/g, '?');
  return clean.length > 100 ? `${clean.slice(0, 100)}...` : clean;
}

function readTarget(rest) {
  // Closing emphasis around the label, as in `**Companion to:** <link>`.
  rest = rest.replace(/^[*_]+:?(?=\s|$)[ \t]*(?:\n[ \t]*)?/, '');
  let match = /^<([^<>\s]*)>/.exec(rest);
  if (match) return match[1];
  match = /^\[[^\]\n]*\]\(\s*<?([^()<>\s]*)>?(?:\s+"[^"\n]*")?\s*\)/.exec(rest);
  if (match) return match[1];
  match = /^\S+/.exec(rest);
  if (!match) return '';
  return match[0].replace(/^[*_]+/, '').replace(/[.,;:!?)\]}'"*_]+$/, '');
}

export function classifyTarget(target) {
  const match = ENGINE_PR.exec(target);
  if (match) {
    const owner = match[1].toLowerCase();
    const number = Number(match[3]);
    return {
      link: {
        repository: `${owner}/ergogen`,
        number,
        url: `https://github.com/${owner}/ergogen/pull/${number}`,
      },
    };
  }
  const shown = `\`Companion to ${show(target)}\``;
  if (target === '') {
    return {error: `A \`Companion to\` line names no pull request. Write it as ${EXAMPLE}.`};
  }
  let url = null;
  try {
    url = new URL(target);
  } catch {
    // Not a URL: falls through to the generic message.
  }
  if (!url || url.protocol !== 'https:' || url.hostname.toLowerCase() !== 'github.com') {
    return {error: `${shown} is not a link to an engine pull request. Write it as ${EXAMPLE}.`};
  }
  const [owner = '', repo = '', kind = ''] = url.pathname.split('/').filter(Boolean);
  const repository = `${owner}/${repo}`.toLowerCase();
  if (repository !== 'ceoloide/ergogen' && repository !== 'ergogen/ergogen') {
    return {
      error: `${shown} points at ${show(`${owner}/${repo}`)}. A docs PR can only be a companion to a pull request of ceoloide/ergogen or ergogen/ergogen.`,
    };
  }
  if (kind === 'issues') {
    return {error: `${shown} points at an issue. Link the engine pull request that fixes it instead: ${EXAMPLE}.`};
  }
  return {error: `${shown} is not a plain engine pull request link. Write it as ${EXAMPLE}.`};
}

// Text before `Companion to` that still leaves it at the start of its line:
// indentation, blockquote and list markers, and opening emphasis.
const LINE_START = /^[ \t]*(?:(?:>|[-*+]|\d{1,9}[.)])[ \t]*)*[*_]{0,3}$/;
// A target that is meant as a link or a reference, so a `companion to` inside
// a sentence still gets checked when it names one.
const REFERENCE = /^(?:[a-z][a-z0-9+.-]*:\/\/|www\.|#\d+$|[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+#\d+$)/i;

// A `Companion to` at the start of a line is always a declaration. One inside
// a sentence counts only when it names a link or a reference, so prose like
// "a companion to the outlines guide" stays independent.
export function parseCompanions(body) {
  const text = stripCode(typeof body === 'string' ? body : '');
  const links = new Map();
  const errors = [];
  for (const match of text.matchAll(/(?<![a-z0-9])companion\s+to(?![a-z0-9]):?[ \t]*(?:\n[ \t]*)?/gi)) {
    const target = readTarget(text.slice(match.index + match[0].length));
    const lineStart = text.lastIndexOf('\n', match.index - 1) + 1;
    if (!LINE_START.test(text.slice(lineStart, match.index)) && !REFERENCE.test(target)) continue;
    const result = classifyTarget(target);
    if (result.error) {
      if (!errors.includes(result.error)) errors.push(result.error);
    } else {
      links.set(result.link.url, result.link);
    }
  }
  return {links: [...links.values()], errors};
}

export async function checkCompanion(gh, link) {
  const name = `${link.repository}#${link.number}`;
  let response;
  try {
    response = await gh.read(`/repos/${link.repository}/pulls/${link.number}`, {allow: [404]});
  } catch (error) {
    if (!(error instanceof GitHubError)) throw error;
    return {error: `Could not read ${name} (${error.message}) Re-run this check once GitHub answers.`};
  }
  if (response.status === 404) {
    return {error: `${name} does not exist. Fix the \`Companion to\` link in the description.`};
  }
  const {merged, state} = response.data ?? {};
  if (merged === true) return {note: `${name} is merged.`};
  if (typeof merged !== 'boolean' || typeof state !== 'string') {
    return {error: `GitHub returned an unexpected answer for ${name}. Re-run this check.`};
  }
  if (state === 'open') {
    return {
      error: `${name} is still open. Merge the engine change first, then re-run this check or edit the description.`,
    };
  }
  if (state === 'closed') {
    return {
      error: `${name} was closed without merging. Link the pull request that replaced it, or remove the \`Companion to\` line if this docs change stands on its own.`,
    };
  }
  return {error: `${name} is in an unexpected state. Re-run this check.`};
}

export function parseJson(text) {
  try {
    const value = JSON.parse(text);
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {error: 'is not a JSON object'};
    return {value};
  } catch (error) {
    return {error: `is not valid JSON (${error.message})`};
  }
}

// Changes that put a folder into a released state the upstream tag has to back.
export function releasedChanges(changes) {
  const verify = [];
  const errors = [];
  for (const change of changes) {
    if (change.head.error) {
      errors.push(`${change.path} ${change.head.error}.`);
      continue;
    }
    const head = change.head.value;
    if (head.branch !== undefined) {
      if (typeof head.branch !== 'string' || head.branch.trim() === '') {
        errors.push(`${change.path} has a malformed \`branch\`. Name the engine branch, or remove \`branch\` once the release is tagged.`);
      }
      continue;
    }
    const base = change.base?.value ?? null;
    const lower = (value) => (typeof value === 'string' ? value.toLowerCase() : value);
    const promoted =
      !base ||
      base.branch !== undefined ||
      lower(base.repository) !== lower(head.repository) ||
      base.release !== head.release ||
      lower(base.commit) !== lower(head.commit);
    if (promoted) verify.push({path: change.path, engine: head});
  }
  return {verify, errors};
}

export async function verifyReleasedFolder(gh, {path, engine}) {
  const {repository, release, commit} = engine;
  if (typeof repository !== 'string' || repository.toLowerCase() !== UPSTREAM) {
    return {error: `${path} is a released folder, so its \`repository\` must be ${UPSTREAM}.`};
  }
  if (!parseRelease(release)) {
    return {error: `${path} needs a \`release\` like \`v4.3.0\`.`};
  }
  if (typeof commit !== 'string' || !SHA40.test(commit)) {
    return {error: `${path} is a released folder, so its \`commit\` must be the full 40-character SHA of ${release}.`};
  }
  let tag;
  try {
    tag = await resolveTagCommit(gh, UPSTREAM, release);
  } catch (error) {
    if (!(error instanceof GitHubError)) throw error;
    return {error: `Could not verify ${release} on ${UPSTREAM} for ${path} (${error.message}) Re-run this check once GitHub answers.`};
  }
  if (!tag.found) {
    return {
      error: `${path} names ${release}, which is not tagged on ${UPSTREAM} yet. Keep \`branch\` until the release is tagged.`,
    };
  }
  if (tag.sha !== commit.toLowerCase()) {
    return {
      error: `${path} sets \`commit\` to ${commit}, but ${release} on ${UPSTREAM} resolves to ${tag.sha}. Set \`commit\` to the tagged commit.`,
    };
  }
  return {note: `${path}: ${release} on ${UPSTREAM} resolves to ${tag.sha}.`};
}

export async function evaluate({body, changes, gh}) {
  const errors = [];
  const notes = [];
  const companions = parseCompanions(body);
  errors.push(...companions.errors);
  if (companions.links.length === 0 && companions.errors.length === 0) {
    notes.push('No `Companion to` link: this docs PR is independent of engine changes.');
  }
  for (const link of companions.links) {
    const result = await checkCompanion(gh, link);
    if (result.error) errors.push(result.error);
    else notes.push(result.note);
  }
  const released = releasedChanges(changes);
  errors.push(...released.errors);
  for (const folder of released.verify) {
    const result = await verifyReleasedFolder(gh, folder);
    if (result.error) errors.push(result.error);
    else notes.push(result.note);
  }
  return {errors, notes};
}

// List the `_engine.json` files the PR adds or changes, with their contents at
// the merge base and at the PR head.
export function readChanges({git, baseSha, headSha}) {
  const mergeBase = git(['merge-base', baseSha, headSha]).trim();
  const output = git([
    'diff', '--name-status', '--no-renames', '-z', mergeBase, headSha,
    '--', 'docs/_engine.json', 'versioned_docs/*/_engine.json',
  ]);
  const fields = output.split('\0').filter(Boolean);
  const changes = [];
  for (let i = 0; i + 1 < fields.length; i += 2) {
    const status = fields[i][0];
    const path = fields[i + 1];
    if (!ENGINE_JSON.test(path) || !['A', 'M', 'T'].includes(status)) continue;
    changes.push({
      path,
      status,
      base: status === 'A' ? null : parseJson(git(['show', `${mergeBase}:${path}`])),
      head: parseJson(git(['show', `${headSha}:${path}`])),
    });
  }
  return changes;
}

function gitRunner(args) {
  return execFileSync('git', args, {encoding: 'utf8', maxBuffer: 16 * 1024 * 1024});
}

export async function main({env = process.env, fetch = globalThis.fetch, git = gitRunner, log = console.log} = {}) {
  const summary = [];
  let result;
  try {
    const event = JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, 'utf8'));
    const pr = event.pull_request;
    const baseSha = pr?.base?.sha;
    const headSha = pr?.head?.sha;
    if (!SHA40.test(baseSha ?? '') || !SHA40.test(headSha ?? '')) {
      throw new Error('The event has no pull request base and head commits.');
    }
    if (env.GITHUB_REPOSITORY && !REPOSITORY.test(env.GITHUB_REPOSITORY)) {
      throw new Error('GITHUB_REPOSITORY is malformed.');
    }
    const changes = readChanges({git, baseSha, headSha});
    const gh = createGitHub({fetch, token: env.GITHUB_TOKEN ?? ''});
    result = await evaluate({body: pr.body, changes, gh});
  } catch (error) {
    result = {errors: [`The check could not run: ${error.message}`], notes: []};
  }
  for (const note of result.notes) {
    log(note);
    summary.push(`- ${note}`);
  }
  for (const error of result.errors) {
    log(`::error title=Engine dependency::${escapeAnnotation(error)}`);
    summary.push(`- :x: ${error}`);
  }
  const verdict = result.errors.length ? 'Engine dependency failed.' : 'Engine dependency passed.';
  log(verdict);
  if (env.GITHUB_STEP_SUMMARY) {
    appendFileSync(env.GITHUB_STEP_SUMMARY, `### ${verdict}\n\n${summary.join('\n')}\n`);
  }
  return result.errors.length ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await main();
}
