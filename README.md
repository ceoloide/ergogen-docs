# Ergogen documentation

This repository contains the documentation for [Ergogen](https://github.com/ergogen/ergogen).  
Read the [published documentation](https://docs.ergogen.xyz).

### Contributing

To submit improvements and fixes to the documentation: fork this repository and make your changes in [/docs](./docs).
Preview your changes locally with `yarn start`. GitHub Actions builds the site for each pull request.

### Versions

Each docs folder describes one released Ergogen version. Its `_engine.json` names the tag in a single field, such as `{"release": "v4.3.0"}`. `docs/` is the latest release and is served at `/`. Older lines live in `versioned_docs/version-<line>/` and are served at `/<line>/`.

- **Patch release.** Edit the line's folder in place and update `release` in its `_engine.json`.
- **Minor or major release.** On a branch from `main`, first run `yarn docusaurus docs:version <old line>`, for example `4.3`, to copy `docs/` to `versioned_docs/version-<old line>/`. Then update `docs/` and `docs/_engine.json` for the new release, all in one pull request.
- **Unreleased changes.** Keep their docs on a branch or in a draft pull request until Ergogen tags the release.

Pull request builds check that the `release` of every active `_engine.json` is a tag of `ergogen/ergogen`, so a pull request fails until its release is tagged.

Markdown pages can use these tokens, which Docusaurus replaces with values from their folder's `_engine.json`:

| Token | Example |
| --- | --- |
| `{{engine.release}}` | `v4.3.0` |
| `{{engine.version}}` | `4.3.0` |
| `{{engine.major}}` | `4` |
| `{{engine.minor}}` | `4.3` |
| `{{engine.nextMajor}}` | `5.0.0` |
| `{{engine.nextMinor}}` | `4.4.0` |
| `{{engine.nextPatch}}` | `4.3.1` |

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
