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

If your board needs a custom footprint, PCB template, or outline, pass `ergogen` a bundle instead of a config file, either as a folder or as a `.zip` or `.ekb` archive:

```shell
ergogen my-board -o output_folder
ergogen my-board.zip -o output_folder
```

Inside, a bundle looks something like the following:

```text
my-board/
├── config.yaml          # or config.yml, config.json, config.js (just one)
├── footprints/          # optional, *.js
│   └── my/switch.js     # used as what: my/switch
├── templates/           # optional, *.js
│   └── my_template.js   # used as template: my_template
└── outlines/            # optional, *.svg and *.js
    └── brand/logo.svg   # used as what: brand/logo
```

Ergogen reads the bundled config just like a standalone config file.
When you make an archive, zip the contents of `my-board` so the config sits at the top of the bundle.

The name you use in your config comes from the path inside `footprints/`, `templates/`, or `outlines/`.
For outlines, drop the file extension.
For footprints and templates, stop at the first dot, so `footprints/my/switch.v2.js` goes in the config as `my/switch`.
If a bundled file and a built-in one have the same name in the config, Ergogen uses the bundled file.
For example, with `footprints/mx.js` in the bundle, Ergogen uses that footprint wherever the config says `what: mx`.

See how to write [footprints](./pcbs.md#footprints), [PCB templates](./pcbs.md#templates), and [outline files](./outlines.md).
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