# Ergogen documentation

This repository contains the documentation for [Ergogen](https://github.com/ergogen/ergogen).  
Read the [published documentation](https://docs.ergogen.xyz).

### Contributing

To submit improvements and fixes to the documentation: fork this repository and make your changes in [/docs](./docs).
Preview your changes locally with `yarn start`. GitHub Actions builds the site for each pull request.

### Versions

`docs/` describes the latest released Ergogen version, recorded in `package.json` (`"version"`, such as `"4.3.0"`), and is served at `/`. Older snapshots created with Docusaurus live in `versioned_docs/version-<version>/` and are served at `/<version>/`.

- **Patch release.** Update `docs/` in place and bump `"version"` in `package.json`.
- **Minor or major release.** Run `yarn docusaurus docs:version <old-version>` (for example `4.3.0`, or `4.3` with a matching `label` entry in `docusaurus.config.js`), then update `docs/` and bump `"version"` in `package.json`.

Links in Markdown to `https://github.com/ergogen/ergogen/tree/develop/...` (or `blob`/`raw`) work directly on GitHub and are rewritten at build time to the `v<version>` tag for the docs version that contains them.

Pull request checks verify that every configured version tag exists on `ergogen/ergogen`. A daily workflow (`Check Ergogen release`) checks for newer `ergogen/ergogen` tags and opens an issue when the documentation falls behind.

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
