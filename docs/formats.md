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

Ergogen writes the results from a standalone config or a bundle to the output folder (`output` unless you pass `-o`), with a sub-folder for each kind of result.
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

All 2D output is in millimeters.

Use `--svg` for a quick look at your outlines in a browser.
Debug mode (`-d` or `--debug`) lets you check where your keys landed and what changed during [preprocessing](./preprocessing.md).
Here's which files each mode writes:

| File | Default | `--svg` | `--debug` |
| --- | --- | --- | --- |
| `outlines/<name>.dxf` | ✅ | ✅ | ✅ |
| `outlines/<name>.svg` | ❌ | ✅ | ✅ |
| `outlines/<name>.yaml` (MakerJS model) | ❌ | ❌ | ✅ |
| `cases/<name>.jscad` | ✅ | ✅ | ✅ |
| `pcbs/<name>.kicad_pcb` | ✅ | ✅ | ✅ |
| `source/raw.txt`, `source/canonical.yaml` | ❌ | ❌ | ✅ |
| `points/units.yaml`, `points/points.yaml` | ❌ | ❌ | ✅ |
| `points/demo.dxf`, `points/demo.svg`, `points/demo.yaml` (points drawing) | ❌ | ❌ | ✅ |
| "Private" outlines, cases, and PCBs (names starting with `_`) | ❌ | ❌ | ✅ |

:::note
If a normal run would write no files, Ergogen prints a message and tries again in debug mode, without immediately failing.
:::

Ergogen writes these files so you can check key positions, open outlines in CAD, build cases, and route PCBs:

- **DXF and SVG**: MakerJS exports both, in millimeters and with positive Y pointing up, just like in Ergogen.
  The DXF keeps Ergogen's own coordinates, so a key at `[0, 19]` sits at the same spot in a CAD tool, while the SVG is shifted to fit its own frame.
- **`points.yaml`**: Ergogen lists every point by name and includes its `x`, `y`, rotation `r`, and full `meta`.
  It's the place to check why a key landed where it did.
- **JSCAD**: each case is an OpenJSCAD v1-style script with a `main()` function that builds the case, not a ready-to-print mesh.
- **KiCAD PCB**: the board comes unrouted, with footprints placed, nets assigned, and outlines drawn, but no tracks.
  There's no schematic and no project file either, just the `.kicad_pcb`.
  It's in KiCAD 5 format by default, or KiCAD 8 with `template: kicad8` (see the [PCBs section](./pcbs.md)).
