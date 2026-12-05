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
