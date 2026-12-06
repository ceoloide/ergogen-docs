# Ergogen documentation

This repository contains the documentation for [Ergogen](https://github.com/ergogen/ergogen).  
The latest version is deployed [here](https://docs.ergogen.xyz/).

### Contributing

To submit improvements and fixes to the documentation: fork this repository and make your changes in [/docs](./docs).
You can preview your changes using a local setup or by submitting a PR to get a deployment preview built for you.

### Deployment

PRs that are merged into the `main` branch will automatically be deployed to https://docs.ergogen.xyz/ using GitHub actions.

### Local Development

```
$ yarn
$ yarn start
```

This command starts a local development server and opens up a browser window. Most changes are reflected live without having to restart the server. It needs Node.js 20 or newer.

`yarn build` builds the site for the root of a domain. To build it for a project site such as `https://<owner>.github.io/ergogen-docs/`, set `BASE_URL=/ergogen-docs/` and `SITE_URL=https://<owner>.github.io`.

This website is built using [Docusaurus 3](https://docusaurus.io/), a modern static website generator.
