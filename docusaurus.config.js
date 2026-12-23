const {existsSync} = require('node:fs');
const path = require('node:path');
const {themes} = require('prism-react-renderer');
const {version: currentVersion} = require('./package.json');

const docsVersions = {
  current: {label: currentVersion},
};

const ERGOGEN_REPO_LINK =
  /^(https:\/\/github\.com\/ergogen\/ergogen\/(?:tree|blob|raw)\/)(?:develop|HEAD|v\d+\.\d+\.\d+)(?=\/|$)/;

function releaseTag(versionName) {
  const label = docsVersions[versionName]?.label ?? versionName;
  const match = /^v?(\d+\.\d+\.\d+)$/.exec(label);
  if (!match) {
    throw new Error(
      `Docs version "${versionName}" needs a semver label like "4.3.0" (got "${label}").`,
    );
  }
  return `v${match[1]}`;
}

function remarkErgogenRepoLinks() {
  return (tree, file) => {
    const parts = path
      .relative(__dirname, path.resolve(__dirname, file.path))
      .split(path.sep);
    const versionName =
      parts[0] === 'versioned_docs' && parts[1]?.startsWith('version-')
        ? parts[1].slice('version-'.length)
        : 'current';
    const tag = releaseTag(versionName);
    const rewrite = (node) => {
      if (
        (node.type === 'link' || node.type === 'definition') &&
        typeof node.url === 'string'
      ) {
        node.url = node.url.replace(ERGOGEN_REPO_LINK, `$1${tag}`);
      }
      if (Array.isArray(node.children)) {
        for (const child of node.children) {
          rewrite(child);
        }
      }
    };
    rewrite(tree);
  };
}

// With JSDoc @type annotations, IDEs can provide config autocompletion
/** @type {import('@docusaurus/types').Config} */
(module.exports = {
  title: 'Ergogen docs',
  tagline: 'Ergonomic keyboard layout generator',
  url: process.env.SITE_URL ?? 'https://ergogen.github.io',
  baseUrl: process.env.BASE_URL ?? '/',
  onBrokenLinks: 'throw',
  markdown: {
    hooks: {
      onBrokenMarkdownLinks: 'warn',
    },
  },
  favicon: 'img/ergogen.png',
  organizationName: 'ergogen',
  projectName: 'ergogen-docs',

  plugins: [require.resolve('./plugins/empty-indexes')],
  presets: [
    [
      '@docusaurus/preset-classic',
      /** @type {import('@docusaurus/preset-classic').Options} */
      ({
        docs: {
          sidebarPath: require.resolve('./sidebars.js'),
          routeBasePath: '/',
          breadcrumbs: false,
          lastVersion: 'current',
          versions: docsVersions,
          remarkPlugins: [remarkErgogenRepoLinks],
          // Please change this to your repo.
          editUrl: 'https://github.com/ergogen/ergogen-docs/edit/main/',
        },
        blog: existsSync(path.join(__dirname, 'blog')) ? {} : false,
        theme: {
          customCss: require.resolve('./src/css/custom.css'),
        },
      }),
    ],
  ],

  themeConfig:
    /** @type {import('@docusaurus/preset-classic').ThemeConfig} */
    ({
      colorMode: {
        defaultMode: 'dark'
      },
      navbar: {
        title: 'Ergogen docs',
        logo: {
          alt: 'Ergogen docs logo',
          src: 'img/ergogen.png',
        },
        items: [
          {
            type: 'docsVersionDropdown',
            position: 'right',
            dropdownActiveClassDisabled: true,
          },
        ],
      },
      footer: {
        style: 'dark',
        links: [
          {
            title: 'Docs',
            items: [
              {
                label: 'Documentation',
                to: process.env.BASE_URL ?? '/',
              },
            ],
          },
          {
            title: 'Absolem',
            items: [
              {
                label: 'Absolem blogpost',
                to: 'https://zealot.hu/absolem/',
              },
            ],
          },
          {
            title: 'Community',
            items: [
              {
                label: 'Discord',
                to: 'http://discord.ergogen.xyz',
              },
            ],
          }
        ],
        copyright: `Copyright © ${new Date().getFullYear()} Ergogen. Built with Docusaurus.`,
      },
      prism: {
        theme: themes.github,
        darkTheme: themes.dracula,
        defaultLanguage: 'yaml'
      },
    }),
});
