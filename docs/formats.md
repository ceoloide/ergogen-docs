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

- **DXF and SVG**: MakerJS exports both, in millimeters and with positive Y pointing up, just like in Ergogen.
  The DXF keeps Ergogen's own coordinates, so a key at `[0, 19]` sits at the same spot in a CAD tool, while the SVG is shifted to fit its own frame.
- **`points.yaml`**: Ergogen lists every point by name and includes its `x`, `y`, rotation `r`, and full `meta`.
  It's the place to check why a key landed where it did.
- **JSCAD**: each case is an OpenJSCAD v1-style script with a `main()` function that builds the case, not a ready-to-print mesh.
- **KiCAD PCB**: the board comes unrouted, with footprints placed, nets assigned, and outlines drawn, but no tracks.
  There's no schematic and no project file either, just the `.kicad_pcb`.
  It's in KiCAD 5 format by default, or KiCAD 8 with `template: kicad8` (see the [PCBs section](./pcbs.md)).
