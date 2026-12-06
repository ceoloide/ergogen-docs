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

- points
    - raw input
    - canonical yaml
    - demo visualization

Ergogen writes these files so you can check key positions, open outlines in CAD, build cases, and route PCBs:

- **DXF and SVG**: MakerJS exports both in millimeters, with positive Y pointing up [just like in Ergogen](./points.md).
  A key at `[0, 19]` keeps those coordinates when you open the DXF in CAD, while the SVG shifts the outline to fit its frame.
- **`points.yaml`**: Ergogen lists every point by name and includes its `x`, `y`, rotation `r`, and full `meta`.
  It's the place to check why a key landed where it did.
- **JSCAD**: each case is an OpenJSCAD v1-style script with a `main()` function that builds the case, not a ready-to-print mesh.
- **KiCAD PCB**: Ergogen places the footprints, assigns the nets, and draws the outlines, leaving the board unrouted.
  There's no schematic and no project file either, just the `.kicad_pcb`.
  It's in KiCAD 5 format by default, or KiCAD 8 with `template: kicad8` (see the [PCBs section](./pcbs.md)).
