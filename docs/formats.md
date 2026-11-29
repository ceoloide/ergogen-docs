---
sidebar_position: 9
---

import useBaseUrl from '@docusaurus/useBaseUrl';

# File formats

## Input

Ergogen accepts a single config file or a [bundle](#bundles) that packages a config with custom parts. For single-file configs, Ergogen detects the format from the file's contents rather than its filename extension:

- **YAML and JSON**: YAML is the standard format for hand-edited configs because it stays compact and allows comments. Because JSON is valid YAML, Ergogen reads both through its YAML parser (logging `Interpreting format: YAML` for either) and runs the result through the full [preprocessing](./preprocessing.md) pipeline.
- **JavaScript**: When YAML preprocessing isn't enough and you want loops or helper logic to build a layout, pass a `.js` file that computes and `return`s a plain config object. Ergogen falls back to evaluating the file as a JavaScript function body (`Interpreting format: JS`) whenever YAML parsing fails, so return an object directly rather than using `module.exports`. If you prefer another language (such as Python or TypeScript) for procedural layouts, generate standard YAML or JSON from your script and feed that output to Ergogen. Programmatic callers using `ergogen.process()` in JavaScript can also pass a plain config object directly (`OBJ`).
- **Keyboard Layout Editor (KLE) JSON**: If you already sketched a keymap in [Keyboard Layout Editor](http://www.keyboard-layout-editor.com/), download its raw JSON and pass it directly to Ergogen. Ergogen recognizes the KLE row array, converts each key into its own point zone, and turns on [auto-debug](#output) (`Interpreting format: KLE (Auto-debug)`) so you immediately get `points/points.yaml`, `points/demo.svg`, and `source/canonical.yaml`.

Here is a minimal JavaScript config that builds three columns in a loop and returns a regular Ergogen config object:

```js
// config.js
const columns = {}
for (const name of ['pinky', 'ring', 'middle']) {
  columns[name] = {}
}

return {
  points: {
    zones: {
      matrix: {
        columns,
      },
    },
  },
}
```

Running `ergogen config.js -d -o out-js` (or `node "$ENGINE/src/cli.js" config.js -d -o out-js` from a local checkout; see [CLI usage](./usage.md#cli)) logs `Interpreting format: JS` and writes `matrix_pinky` at `[0, 0]`, `matrix_ring` at `[19, 0]`, and `matrix_middle` at `[38, 0]` in `out-js/points/points.yaml`.

For KLE input, pass a raw KLE JSON array such as this six-key layout:

```json
[
  ["0_0", "0_1"],
  ["1_0", "1_1"],
  ["", ""]
]
```

Running `ergogen layout.json -o out-kle` with no flags logs `Interpreting format: KLE (Auto-debug)` and writes six points (`key1_key1col_key1row` through `key6_key6col_key6row`) into `out-kle/points/points.yaml`. Keys sit on a 19 mm (`1 u`) grid with columns at `x: 0` and `x: 19` and top-to-bottom rows stepping downward along `-Y` (`y: 0`, `-19`, and `-38`). Labels in `row_col` form (`"0_0"` through `"1_1"`) set `meta.row_net` (`row_0`, `row_1`) and `meta.column_net` (`col_0`, `col_1`), while unlabeled keys fall back to `row_net: key5` / `key6` and `column_net: GND`.

## Bundles

When your board needs custom [footprints](./pcbs.md#footprints) or [PCB templates](./pcbs.md#templates) that aren't built into Ergogen, package them alongside your config in a **bundle**. A bundle has one config file at its root and optional `footprints/` and `templates/` folders:

```text
mini_bundle/
├── config.yaml        # or config.yml, config.json, or config.js
├── footprints/
│   └── mounting_hole.js
└── templates/
    └── custom_pcb.js  # optional
```

- **Root config (required, exactly one)**: Place `config.yaml`, `config.yml`, `config.json`, or `config.js` at the bundle root. If the root contains no config file or more than one (for example, both `config.yaml` and `config.json`), Ergogen stops with `Error: Ambiguous config in bundle!`.
- **`footprints/` (optional)**: Every `.js` file under `footprints/` is registered as a custom [footprint](./pcbs.md#footprints) using the part of its relative path before the first dot. For example, `footprints/mounting_hole.js` is used as `what: mounting_hole`, and a nested file like `footprints/hardware/m2.js` becomes `what: hardware/m2`.
- **`templates/` (optional)**: Every `.js` file under `templates/` is registered the same way as a custom [PCB template](./pcbs.md#templates) and referenced by `pcbs.<pcb_name>.template` (for example, `templates/custom_pcb.js` becomes `template: custom_pcb`). See [Templates](./pcbs.md#templates) for a full custom template module.

Unlike a root `config.js` (which uses `return`), files in `footprints/` and `templates/` export via `module.exports` and receive a `require()` function that resolves only `'makerjs'` and `'package.json'`. Giving a bundled footprint or template the same name as a built-in one overrides the built-in for that run.

You can pass the same bundle to the CLI in three equivalent forms:

- **Folder**: pass the directory path (`ergogen mini_bundle -o out-folder`). The CLI logs `Analyzing folder...` and packs the folder in memory before unpacking it.
- **`.zip` archive**: pass a zip whose archive root holds `config.*`, `footprints/`, and `templates/` (`ergogen mini_bundle.zip -o out-zip`). The CLI logs `Analyzing bundle...`.
- **`.ekb` archive**: rename the `.zip` file to `.ekb` (Ergogen Keyboard Bundle) and pass it the same way (`ergogen mini_bundle.ekb -o out-ekb`). Ergogen handles `.ekb` identically to `.zip`.

:::caution
When creating a `.zip` or `.ekb` archive, zip the files from inside the bundle folder (`cd mini_bundle && zip -r ../mini_bundle.zip .`) rather than zipping the enclosing folder. If the archive wraps everything in a top-level `mini_bundle/` directory, Ergogen won't find `config.*` at the archive root and will fail with `Ambiguous config in bundle!`.
:::

To try all three bundle forms, create `mini_bundle/` with these two files or download the ready-made <a href={useBaseUrl('/examples/formats_bundle.zip')} download="formats_bundle.zip"><code>formats_bundle.zip</code></a>:

```yaml
# mini_bundle/config.yaml
points:
  zones:
    matrix:
      columns:
        left:
        right:
outlines:
  board:
    - what: rectangle
      where: true
      size: [20, 20]
      bound: true
pcbs:
  demo:
    outlines:
      edge:
        outline: board
    footprints:
      hole:
        what: mounting_hole
        where: matrix_left
        params:
          diameter: 3.2
```

```js
// mini_bundle/footprints/mounting_hole.js
module.exports = {
  params: {
    designator: 'H',
    diameter: 2.2,
  },
  body: p => `
    (module mounting_hole (layer F.Cu)
      ${p.at}
      (fp_text reference "${p.ref}" (at 0 -2.5) (layer F.SilkS) ${p.ref_hide}
        (effects (font (size 1 1) (thickness 0.15)))
      )
      (fp_text value "" (at 0 0) (layer F.SilkS) hide
        (effects (font (size 1 1) (thickness 0.15)))
      )
      (pad "" np_thru_hole circle (at 0 0) (size ${p.diameter} ${p.diameter}) (drill ${p.diameter}) (layers *.Cu *.Mask))
    )
  `,
}
```

Package the folder into `.zip` and `.ekb` copies, then run Ergogen on each form:

```shell
(cd mini_bundle && zip -r ../mini_bundle.zip .)
cp mini_bundle.zip mini_bundle.ekb

ergogen mini_bundle -o out-folder
ergogen mini_bundle.zip -o out-zip
ergogen mini_bundle.ekb -o out-ekb
```

All three runs produce byte-identical `pcbs/demo.kicad_pcb` files containing the custom `mounting_hole` footprint (`H1`, 3.2 mm non-plated drill) at `matrix_left` (`(at 0 0 0)`) inside the 39 × 20 mm `Edge.Cuts` border. Drop a second root config (such as an empty `config.json`) into `mini_bundle/` and rerun to see Ergogen reject it with `Error: Ambiguous config in bundle!`.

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
