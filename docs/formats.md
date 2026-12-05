---
sidebar_position: 9
---

# File formats

## Input

- config
    - json, yaml
    - js code that produces object
    - reminder: any language code that produces json/yaml
        - if procedural features are needed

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
