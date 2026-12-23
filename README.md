# Ergogen documentation

This repository contains the documentation for [Ergogen](https://github.com/ergogen/ergogen).  
Read the [published documentation](https://docs.ergogen.xyz).

### Contributing

To submit improvements and fixes to the documentation: fork this repository and make your changes in [/docs](./docs).
Preview your changes locally with `yarn start`. GitHub Actions builds the site for each pull request.

### Versions

[/docs](./docs) describes the Ergogen release in [engine/package.json](./engine/package.json) and is served at the root of the site. Older releases live in `versioned_docs/` and are served under their version, such as `/4.3.0/`.

Links to files in the engine repository, such as `https://github.com/ergogen/ergogen/tree/develop/src/footprints`, can name any branch or tag. The build replaces it with the release the page describes.

When Ergogen publishes a release to npm, Dependabot opens a pull request that updates `engine/package.json`. On that branch:

1. For a minor or major release, run `yarn docusaurus docs:version <old version>` to keep a copy of the current docs. The build fails without it.
1. Update [/docs](./docs) for the new release.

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
