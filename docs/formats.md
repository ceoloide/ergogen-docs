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

Ergogen writes generated files into the output folder (`./output` by default, or whatever path you pass to `-o` / `--output`; see [CLI usage](./usage.md#cli)).
In a normal run, Ergogen exports only **public** build artifacts, meaning items whose names don't start with `_`, and leaves out SVG previews and intermediate debug files:

- **`outlines/<name>.dxf`**: 2D DXF drawings for each public outline. Ergogen writes DXF only by default; SVGs are opt-in.
- **`cases/<name>.jscad`**: OpenJSCAD scripts for each public case.
- **`pcbs/<name>.kicad_pcb`**: unrouted KiCad PCB files for each public PCB (without a KiCad schematic or project file).

To get SVG previews alongside your outline DXFs without turning on full debug output, pass `--svg` (alias `--generate-svg`, or `{ svg: true }` in the JS API).
That adds `outlines/<name>.svg` for each public outline while keeping private `_`-prefixed items and intermediate files out of the output folder.

Passing `-d` (alias `--debug`, or `{ debug: true }` in the JS API) enables **debug mode**, which writes intermediate files, exports `_`-prefixed private outlines, cases, and PCBs, and adds `.svg` and Maker.js `.yaml` files for every 2D export:

- **`source/raw.txt`** and **`source/canonical.yaml`**: the raw input text and the preprocessed config after unnesting, inheritance, parameterization, and `$skip` resolution (see [preprocessing](./preprocessing.md)).
- **`points/units.yaml`** and **`points/points.yaml`**: all evaluated [units](./units.md) (including `$default_*`) and calculated [points](./points.md) with their coordinates, rotations, and metadata.
- **`points/demo.dxf`**, **`points/demo.svg`**, and **`points/demo.yaml`**: the 2D keycap visualization built from each key's `width` and `height`.
- **`outlines/<name>.dxf`**, **`outlines/<name>.svg`**, and **`outlines/<name>.yaml`**: every outline (including `_`-prefixed private helpers) in DXF, SVG, and Maker.js YAML form.
- **`cases/<name>.jscad`** and **`pcbs/<name>.kicad_pcb`**: also include any `_`-prefixed private cases and PCBs.

To see the three modes side by side, take a two-key switch plate where a public `plate` outline subtracts a private `_cutouts` outline:

```yaml
points:
  zones:
    matrix:
      columns:
        left:
        right:
outlines:
  _cutouts:
    - what: rectangle
      where: true
      size: 14
  plate:
    - what: rectangle
      where: true
      size: 20
      bound: true
    - -_cutouts
```

Running this config into separate output folders produces different file sets depending on the flags:

- **Default** (`ergogen plate.yaml -o out-default`) writes only the public DXF:

  ```text
  outlines/plate.dxf
  ```

- **With `--svg`** (`ergogen plate.yaml --svg -o out-svg`) adds the public SVG while still skipping `_cutouts` and debug files:

  ```text
  outlines/plate.dxf
  outlines/plate.svg
  ```

- **With `-d`** (`ergogen plate.yaml -d -o out-debug`) exports the private `_cutouts` outline, Maker.js YAML dumps, SVGs, and all intermediate source and point files:

  ```text
  outlines/_cutouts.dxf
  outlines/_cutouts.svg
  outlines/_cutouts.yaml
  outlines/plate.dxf
  outlines/plate.svg
  outlines/plate.yaml
  points/demo.dxf
  points/demo.svg
  points/demo.yaml
  points/points.yaml
  points/units.yaml
  source/canonical.yaml
  source/raw.txt
  ```

Even without `-d`, Ergogen automatically turns on debug mode (**auto-debug**) in two cases:

- **Empty public output**: if a config has no public `outlines`, `cases`, or `pcbs` (for example, a points-only layout while sketching key positions, or a config where every outline, case, and PCB starts with `_`), Ergogen logs `Output would be empty, rerunning in debug mode...` and reruns with debug enabled.
  In the plate config above, removing the `outlines` block and running with no flags still writes `source/raw.txt`, `source/canonical.yaml`, `points/units.yaml`, `points/points.yaml`, and `points/demo.{dxf,svg,yaml}`. Keeping only `_cutouts` adds `outlines/_cutouts.{dxf,svg,yaml}`.
- **KLE input**: if Ergogen recognizes a Keyboard Layout Editor (KLE) JSON file, it enables debug mode upfront (`Interpreting format: KLE (Auto-debug)`) because KLE conversion produces only `points`. You get the same `source/*` and `points/*` files, including `points/points.yaml` and `points/demo.{dxf,svg,yaml}`, without passing `-d`.
