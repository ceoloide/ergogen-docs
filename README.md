# Ergogen documentation

This repository contains the documentation for [Ergogen](https://github.com/ergogen/ergogen).  
Read the [published documentation](https://docs.ergogen.xyz).

### Contributing

To submit improvements and fixes to the documentation: fork this repository and make your changes in [/docs](./docs).
Preview your changes locally with `yarn start`. GitHub Actions builds the site for each pull request.

### Ergogen versions

`docs/` stays at the site root. Its version is `ergogenVersion` in `package.json`. Link to engine files and folders with ordinary Markdown links to [develop](https://github.com/ergogen/ergogen/tree/develop/src). The site replaces the ref in Ergogen `blob` and `tree` links with the tag for the selected docs version.

Before editing `docs/` for a new release, including a patch, save the previous docs. For example, to archive 4.3.0, run `yarn docusaurus docs:version 4.3.0`. Docusaurus adds the snapshot at `/4.3.0/` and lists it in the version menu. Update `ergogenVersion` to the new release without the leading `v`, update `docs/`, and commit both changes with `versions.json`, `versioned_docs/`, and `versioned_sidebars/`.

GitHub Actions checks that each version has a stable Ergogen tag and that a release change keeps the previous version. A daily check fails when the newest stable tag differs from `ergogenVersion` so maintainers can review the new release and update the docs.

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
