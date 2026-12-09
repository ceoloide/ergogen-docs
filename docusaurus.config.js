const {existsSync, readFileSync} = require('node:fs');
const path = require('node:path');
const {themes} = require('prism-react-renderer');

function readEngineVersion(folder) {
  const {release, branch} = JSON.parse(
    readFileSync(path.join(__dirname, folder, '_engine.json'), 'utf8'),
  );
  const match = /^v((\d+\.\d+)\.\d+)$/.exec(release);
  if (!match) {
    throw new Error(`${folder}/_engine.json needs "release" like "v4.3.0".`);
  }
  return {label: match[1], line: match[2], unreleased: Boolean(branch)};
}

const current = readEngineVersion('docs');
const versionsFile = path.join(__dirname, 'versions.json');
const snapshots = existsSync(versionsFile)
  ? JSON.parse(readFileSync(versionsFile, 'utf8'))
  : [];

if (snapshots.includes(current.line)) {
  throw new Error(
    `docs/_engine.json still names v${current.label}, which is already snapshotted.`,
  );
}
if (current.unreleased && snapshots.length === 0) {
  throw new Error(
    'docs/_engine.json sets "branch" without a released snapshot in versions.json.',
  );
}

const versions = {
  current: {label: current.label, ...(current.unreleased && {noIndex: true})},
};
for (const name of snapshots) {
  const snapshot = readEngineVersion(`versioned_docs/version-${name}`);
  if (snapshot.line !== name) {
    throw new Error(
      `versioned_docs/version-${name}/_engine.json names v${snapshot.label}, outside line ${name}.`,
    );
  }
  versions[name] = {label: snapshot.label};
}

const lastVersion = current.unreleased ? snapshots[0] : 'current';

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
          lastVersion,
          versions,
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
            ...(current.unreleased && {
              versions: {
                current: {label: `${current.label} (unreleased)`},
                ...Object.fromEntries(snapshots.map(name => [name, {}])),
              },
            }),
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
