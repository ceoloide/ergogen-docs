---
sidebar_position: 10
---

# Usage

## Web

TODO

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
