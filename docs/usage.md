---
sidebar_position: 10
---

import useBaseUrl from '@docusaurus/useBaseUrl';

# Usage

## Web

If you want to try a config without installing Node.js locally, open [`https://ergogen.ceoloide.com/`](https://ergogen.ceoloide.com/). On a fresh session (or anytime you click **+ New** in the top-right header), it opens a start screen where you can start blank, load a local file, pull from a Git repo, or open a built-in example keyboard.

To walk through a complete paste, inspect, and export pass, use the five-column matrix and perimeter config below (extending the layout from [Points](./points.md#layout)) or download <a href={useBaseUrl('/examples/usage_web_matrix.yaml')} download="usage_web_matrix.yaml"><code>usage_web_matrix.yaml</code></a>:

<details><summary>Five-column matrix and perimeter config</summary>
<p>

```yaml
points.zones.matrix:
  # we skew left a bit by default
  anchor.rotate: 5
  columns:
    pinky:
    ring.key:
      # inter-column splay resets subsequent columns to "upright"
      splay: -5
      stagger: 12
      # hinge at the bottom left corner of the key
      origin: [-u/2, -u/2]
    middle.key.stagger: 5
    index.key.stagger: -6
    inner.key.stagger: -2
  rows:
    bottom:
    home:
    top:

outlines:
  perimeter:
    - what: rectangle
      where: true
      size: 18
      bound: true
  plate:
    - what: outline
      name: perimeter
    - what: rectangle
      where: true
      size: 14
      operation: subtract
```

</p>
</details>

1. **Load the config.** Click **Empty Configuration** under **Start Fresh**, select the starter template in the left editor, and paste the YAML above. If you downloaded `usage_web_matrix.yaml`, click **Choose File** under **From Local File** instead (it accepts `.yaml`, `.json`, `.zip`, and `.ekb` files).
2. **Generate outputs.** **Auto-generate** is on by default, so valid edits refresh the right-hand **Outputs** panel on their own. Click **Generate** (`Ctrl+Enter`) below the editor whenever you want to force a run (or after turning **Auto-generate** off in Settings for larger configs).
3. **Inspect points and outlines.** Click a filename in **Outputs** to preview it in the center pane. It starts on `demo.dxf`, showing the 15 keycap squares with the pinky column tilted `5°` and the other four columns upright. Click `perimeter.dxf` to check the single closed outer contour (`97.8 × 74.6` mm), or `plate.dxf` for the same contour with fifteen `14` mm switch cutouts. To check exact numbers, open Settings (the gear icon in the top right), turn on **Debug**, return to the editor, and click `points.yaml` in **Outputs**: `matrix_pinky_bottom` sits at `[0, 0, 5°]` and `matrix_ring_bottom` sits at `[18.746, 12.818, 0°]`.
4. **Download files.** Click the download icon next to `perimeter.dxf` (or any row in **Outputs**) to save that file. To grab `.svg` previews alongside `.dxf` exports, click the archive icon in the top-right header (`Download archive of all generated files`) for a `.zip` containing `config.yaml`, `outputs/demo.svg`, and both `.dxf` and `.svg` files under `outputs/outlines/` (plus `outputs/debug/` when **Debug** is on). The download icon beside **Generate** saves the editor's YAML by itself.

:::note
Tested on [`https://ergogen.ceoloide.com/`](https://ergogen.ceoloide.com/) running `Web UI 0.19.6` with `Ergogen v4.3.0` (`DEV`). Because this deployment tracks the `v4.3.0` development branch, its bundled engine and UI can change over time. Open the left navigation panel (top-left button) to check the active versions, or use the [CLI](#cli) below when you need a pinned checkout.
:::

## CLI

:::info
Ergogen v4.3.0 requires Node.js 24 or newer (`node >=24`).
:::

### Published npm release

If you want the latest upstream release published to npm rather than the `ceoloide/ergogen` `v4.3.0` branch, install the global CLI with:

```shell
npm i -g ergogen
```

That gives you the `ergogen` command anywhere on your machine. Pass it a config file (or bundle) and an optional output folder (if you omit `-o`, Ergogen writes to `./output` in your current working directory):

```shell
ergogen input.yaml -o output_folder
```

For the full set of command line options, run `ergogen --help`.

### Running v4.3.0 from a checkout

To use `ceoloide/ergogen` `v4.3.0` features, preview in-development changes, or contribute code, clone the `v4.3.0` branch, install its lockfile dependencies, and record its path:

```shell
git clone --branch v4.3.0 https://github.com/ceoloide/ergogen.git
cd ergogen
npm ci --allow-git=all
export ENGINE="$PWD"
```

Pass `--allow-git=all` on npm 12 or newer because `package.json` pulls GitHub dependencies (plain `npm ci` also works on earlier npm releases).

From any directory outside the checkout, run `node "$ENGINE/src/cli.js"` instead of the global `ergogen` command (in a new shell, set `ENGINE` to the checkout path or write the path directly). Relative input and output paths still resolve against your current working directory:

```shell
cd ..
node "$ENGINE/src/cli.js" "$ENGINE/test/fixtures/medium.yaml" -o output_folder
```

That smoke test writes an 18 mm square outline to `output_folder/outlines/export.dxf` and an empty board scaffold to `output_folder/pcbs/export.kicad_pcb`. For your own keyboard config, replace `"$ENGINE/test/fixtures/medium.yaml"` with your local `input.yaml` (or bundle path). Add `-d` (`--debug`) when you also want intermediate files like `points/points.yaml`, and run `node "$ENGINE/src/cli.js" --help` to see all available flags.
