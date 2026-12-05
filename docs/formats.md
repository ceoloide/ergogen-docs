---
sidebar_position: 9
---

# File formats

## Input

This YAML config places one key in the `matrix` zone:

```yaml
points:
  zones:
    matrix:
```

The same config in JSON uses `{}` for the empty `matrix` entry:

```json
{"points": {"zones": {"matrix": {}}}}
```

And here it is in JavaScript:

```js
const zones = {matrix: {}}
return {points: {zones}}
```

An assignment to `module.exports` won't work.

The CLI prints `Interpreting format: YAML` for YAML and JSON configs, and `Interpreting format: JS` for JavaScript configs.

### Bundles

Once a board needs a footprint Ergogen doesn't ship, a custom PCB template, or your own logo as an outline, one config file isn't enough.
A bundle keeps the config and those extra files together, and Ergogen takes it in place of the config file.
It can be a plain folder, or the same files zipped up as a `.zip` or `.ekb` file:

```shell
ergogen my-board -o output_folder
ergogen my-board.zip -o output_folder
```

Inside, a bundle looks something like the following:

```text
my-board/
├── config.yaml          # exactly one of config.yaml / .yml / .json / .js
├── footprints/          # optional, *.js
│   └── my/switch.js     # used as what: my/switch
├── templates/           # optional, *.js
│   └── my_template.js   # used as template: my_template
└── outlines/            # optional, *.svg and *.js
    └── brand/logo.svg   # used as what: brand/logo
```

The config sits at the top of the bundle and is read just like a standalone config file.
If Ergogen finds no `config` file there, or more than one, it stops with `Ambiguous config in bundle!`.
(A zip that holds the `my-board` folder itself, instead of its contents, gives the same error.)

Every other file gets its name from its path below `footprints/`, `templates/`, or `outlines/`, without the extension, so sub-folders become part of the name.
For footprints and templates, Ergogen cuts the name at the first dot, so a file called `switch.v2.js` ends up as just `switch`.
A bundled file with the same name as a built-in one replaces it, so a `footprints/mx.js` takes over every `what: mx` in the config.

Footprints and templates are JavaScript modules, written as described in the [PCBs section](./pcbs.md).
Outlines are either SVG files or JavaScript modules that export a function (see the [outlines section](./outlines.md)).
Each outline name can only be used once, so a `logo.svg` next to a `logo.js` stops with `Duplicate outline "brand/logo" in bundle!`.
Bundled JavaScript can `require('makerjs')`, plus Ergogen's own `package.json` to read its version, but nothing else.
Any other module stops with `Unknown dependency "<module>" among the requirements of injection "<name>"!`.

When the bundle is a folder, Ergogen follows symbolic links to other folders, which is handy for sharing one footprint library between several boards.
A link that loops back into its own parent stops with `Symlink cycle detected at "<folder>"!`.

For a complete example, take a look at the [test bundle](https://github.com/ergogen/ergogen/tree/v4.3.0/test/fixtures/bundle) in the Ergogen repo.

## Output

- points
    - raw input
    - canonical yaml
    - demo visualization
- outlines
    - dxf, svg
- cases
    - jscad (for now)
- pcbs
    - kicad_pcb
        - unrouted
        - no schema, project...