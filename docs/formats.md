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

Ergogen reads the config at the top of the bundle just like a standalone config file.
When you zip a bundle, zip the files inside `my-board` rather than the folder itself, so the config stays at the top.

Ergogen names each file in `footprints/`, `templates/`, or `outlines/` after its path inside that folder, minus the extension, so sub-folders become part of the name.
For footprints and templates, Ergogen cuts the name at the first dot, so a file called `switch.v2.js` ends up as just `switch`.
If a bundled file shares a name with a built-in one, Ergogen uses the bundled file.
For example, with `footprints/mx.js` in the bundle, Ergogen uses that footprint wherever the config says `what: mx`.

Footprints and templates are JavaScript modules, written as described in the [PCBs section](./pcbs.md).
Outlines are either SVG files or JavaScript modules that export a function (see the [outlines section](./outlines.md)).
In bundled JavaScript, Ergogen lets you use `require()` to load only `makerjs` and the engine's own `package.json` (to read its version).

When the bundle is a folder, Ergogen follows symbolic links to other folders, which is handy for sharing one footprint library between several boards.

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