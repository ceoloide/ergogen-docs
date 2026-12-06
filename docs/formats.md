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

- bundles
    - zip/ekb
    - custom footprint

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

All 2D output is in millimeters.

Two flags add more files.
Use `--svg` for a quick look at your outlines in a browser.
(The flag arrived in v4.2.0; before that, SVGs only came with debug mode.)
Debug mode (`-d` or `--debug`) lets you check where your keys landed and what changed during preprocessing.
Here's which files each mode writes:

| File | Default | `--svg` | `--debug` |
| --- | --- | --- | --- |
| `outlines/<name>.dxf` | yes | yes | yes |
| `outlines/<name>.svg` | no | yes | yes |
| `outlines/<name>.yaml` (MakerJS model) | no | no | yes |
| `cases/<name>.jscad` | yes | yes | yes |
| `pcbs/<name>.kicad_pcb` | yes | yes | yes |
| `source/raw.txt`, `source/canonical.yaml` (config before and after preprocessing) | no | no | yes |
| `points/units.yaml`, `points/points.yaml` | no | no | yes |
| `points/demo.dxf`, `demo.svg`, `demo.yaml` (points drawing) | no | no | yes |
| "Private" outlines, cases, and PCBs (names starting with `_`) | no | no | yes |

:::note
If a normal run would write no files, Ergogen prints `Output would be empty, rerunning in debug mode...` and tries again in debug mode.
That way, if our config only has `points` so far, we can still see where the keys landed.
Ergogen also always runs in debug mode when you give it a Keyboard Layout Editor (KLE) layout, because the conversion produces only points.
:::
