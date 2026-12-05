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

Ergogen writes its results into the output folder (`output` unless you pass `-o`), with a sub-folder for each kind of result.
A normal run of a config with a `board` outline, a `plate` case, and a `main` PCB gives us:

```text
output/
├── outlines/
│   └── board.dxf
├── cases/
│   └── plate.jscad
└── pcbs/
    └── main.kicad_pcb
```

Two flags add more files.
`--svg` writes an SVG next to each outline's DXF, which is handy for a quick look in the browser.
(The flag arrived in v4.2.0; before that, SVGs only came with debug mode.)
Debug mode (`-d` or `--debug`) writes everything Ergogen has along the way: the config before and after preprocessing, the units and points, a demo drawing of the points, and each outline as a MakerJS model.
It also keeps the "private" outlines, cases, and PCBs whose names start with `_`, which a normal run leaves out.
Here's which files each mode writes:

| File | Default | `--svg` | `--debug` |
| --- | --- | --- | --- |
| `outlines/<name>.dxf` | yes | yes | yes |
| `outlines/<name>.svg` | no | yes | yes |
| `outlines/<name>.yaml` (MakerJS model) | no | no | yes |
| `cases/<name>.jscad` | yes | yes | yes |
| `pcbs/<name>.kicad_pcb` | yes | yes | yes |
| `source/raw.txt`, `source/canonical.yaml` | no | no | yes |
| `points/units.yaml`, `points/points.yaml` | no | no | yes |
| `points/demo.dxf`, `demo.svg`, `demo.yaml` | no | no | yes |
| items whose name starts with `_` | no | no | yes |

If a normal run would write nothing at all, for example because the config only has `points` so far, Ergogen reruns itself in debug mode (and says `Output would be empty, rerunning in debug mode...`), so we still get the points to look at.
A Keyboard Layout Editor (KLE) layout given as input always runs in debug mode, since it converts into points and nothing else.

All 2D output, from the outlines to the points demo, is in millimetres.
