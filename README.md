# Ergogen documentation

This repository contains the documentation for [Ergogen](https://github.com/ergogen/ergogen).  
Read the [published documentation](https://docs.ergogen.xyz).

### Contributing

To submit improvements and fixes to the documentation: fork this repository and make your changes in [/docs](./docs).
Preview your changes locally with `yarn start`. GitHub Actions builds the site for each pull request.

### Versions

Each docs folder has an `_engine.json` that names the Ergogen `repository`, `release`, and latest checked `commit`. While `docs/` tracks an unreleased build, `docs/_engine.json` also sets `branch`. The navbar shows `version`, the release number without the leading `v`.

- **Snapshot a finished line.** Run `yarn docusaurus docs:version 4.3` to copy `docs/` to `versioned_docs/version-4.3/`. In the same pull request, point `docs/_engine.json` at the next release and add its `branch`. The snapshot stays at `/`, and `docs/` moves to `/next/` with an unreleased banner.
- **Publish the next release.** Set `repository`, `release`, and `commit` in `docs/_engine.json` to the release tag and remove `branch`. The site shows `docs/` at `/` again, and older snapshots move to `/<line>/`.
- **Patch releases.** Edit `docs/` or `versioned_docs/version-<line>/` in place, then update `release` and `commit` in its `_engine.json`.

Markdown pages can reference their folder's `_engine.json` with `{{engine.<field>}}` tokens, which Docusaurus replaces before parsing: `repository`, `release` (`v4.3.0`), `version` (`4.3.0`), `major` (`4`), `minor` (`4.3`), `nextMajor` (`5.0.0`), `nextMinor` (`4.4.0`), `nextPatch` (`4.3.1`), `commit`, `ref` (`release` on a released folder, `commit` when `branch` is set), and `branch` (when set).

### Engine changes

An engine change that builders will notice gets a companion pull request here. The engine pull request links to it, and its description names the engine change on a line of its own:

```
Companion to https://github.com/ergogen/ergogen/pull/<number>
```

Use the full link to a pull request of `ergogen/ergogen` or `ceoloide/ergogen`. A docs change that covers several engine changes gets one line for each. A pull request without a `Companion to` line is independent, like a typo fix. A `Companion to` line inside code, like the one above, doesn't count. Inside a sentence, "companion to" counts only when a link or a reference like `#194` follows it, so "a companion to the outlines page" leaves a pull request independent.

![The checks in each repository](./docs/assets/workflow_architecture.png)

The `Engine dependency` check runs on each docs pull request and passes once every linked engine pull request has merged. It fails while one is still open, when one was closed without merging, and when a `Companion to` line names anything else, such as an issue. After the engine change merges, edit the description or re-run the check.

The same check guards releases on every docs pull request, independent or not. When a pull request removes `branch` from an `_engine.json`, adds one without `branch`, or changes `repository`, `release`, or `commit` in one without `branch`, the check looks up the `release` tag on `ergogen/ergogen`. It fails unless the tag exists and points at `commit`, so a folder goes live as a release only once that release is tagged.

A patch release goes through both repositories like this:

![Patch release flow](./docs/assets/workflow_patch.png)

A minor or major release always gets a companion of its own, even when each feature already has its docs:

![Minor and major release flow](./docs/assets/workflow_minor_major.png)

The engine's `Docs impact` check decides which engine pull requests need a companion:

![Docs impact decisions](./docs/assets/workflow_docs_impact.png)

### Docs drift

The `Docs drift` workflow runs every day, on each push to `main`, and on demand from the Actions tab. It compares each `_engine.json` with the engine repositories:

- A folder without `branch` is behind when `ergogen/ergogen` has a newer patch tag on its line, or when its `release` tag now points at another commit. For a moved tag, it says whether the files changed or the same files were only rebased.
- A folder with `branch` is behind when the branch has commits after `commit`, when the branch no longer exists, or when its `release` is already tagged on `ergogen/ergogen` and the folder is ready to publish.
- A release line tagged on `ergogen/ergogen` that is newer than every folder has no docs yet.

It lists what it finds in one open issue labeled `docs-drift`, edits the issue only when the list changes, and closes it on the first run that finds nothing. It never edits or closes another issue that carries the label. When a GitHub request fails, the run stops and leaves the issue as it was.

### Deployment

On pushes to `main`, GitHub Actions builds the site for the configured Pages URL, publishes the files to `gh-pages`, and requests a Pages build.

### Local Development

```
$ yarn
$ yarn start
```

This command starts a local development server and opens up a browser window. Most changes are reflected live without having to restart the server. It needs Node.js 20 or newer.

`yarn build` builds the site for the root of a domain. To build it for a project site such as `https://<owner>.github.io/ergogen-docs/`, set `BASE_URL=/ergogen-docs/` and `SITE_URL=https://<owner>.github.io`.

This website is built using [Docusaurus 3](https://docusaurus.io/), a modern static website generator.
