const {existsSync, readFileSync} = require('node:fs');
const path = require('node:path');
const {themes} = require('prism-react-renderer');

const RELEASE = /^v((\d+)\.(\d+)\.(\d+))$/;

// Each docs folder names the Ergogen release it describes in its `_engine.json`.
function readEngine(folder) {
  const {release} = JSON.parse(
    readFileSync(path.join(__dirname, folder, '_engine.json'), 'utf8'),
  );
  const match = typeof release === 'string' && RELEASE.exec(release);
  if (!match) {
    throw new Error(`${folder}/_engine.json needs "release" like "v4.3.0".`);
  }
  const [, version, major, minor, patch] = match;
  return {
    release,
    version,
    major,
    minor: `${major}.${minor}`,
    nextMajor: `${Number(major) + 1}.0.0`,
    nextMinor: `${major}.${Number(minor) + 1}.0`,
    nextPatch: `${major}.${minor}.${Number(patch) + 1}`,
  };
}

const versionsFile = path.join(__dirname, 'versions.json');
const snapshots = existsSync(versionsFile)
  ? JSON.parse(readFileSync(versionsFile, 'utf8'))
  : [];

const current = readEngine('docs');
if (snapshots.includes(current.minor)) {
  throw new Error(`docs/_engine.json names ${current.release}, but ${current.minor} is already snapshotted.`);
}
const engines = new Map([['docs', current]]);
const versions = {current: {label: current.version}};
for (const name of snapshots) {
  const folder = `versioned_docs/version-${name}`;
  const engine = readEngine(folder);
  if (engine.minor !== name) {
    throw new Error(`${folder}/_engine.json names ${engine.release}, outside line ${name}.`);
  }
  engines.set(folder, engine);
  versions[name] = {label: engine.version};
}

function engineForFile(filePath) {
  const [root, version] = path
    .relative(__dirname, path.resolve(__dirname, filePath))
    .split(path.sep);
  return engines.get(root === 'versioned_docs' ? `${root}/${version}` : root);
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
    preprocessor({filePath, fileContent}) {
      const engine = engineForFile(filePath);
      if (!engine) {
        return fileContent;
      }
      return fileContent.replace(/\{\{engine\.([^}]*)\}\}/g, (match, key) => {
        if (!Object.prototype.hasOwnProperty.call(engine, key)) {
          throw new Error(`Unknown engine token "${match}" in ${filePath}.`);
        }
        return engine[key];
      });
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
