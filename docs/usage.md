---
sidebar_position: 10
---

# Usage

## Web

TODO

## CLI

### For end users

:::info
Requires node v14.4.0+ with npm v6.14.5+ to be installed.
:::

If command line is more your thing, you can install the latest ergogen release by issuing:

```shell
npm i -g ergogen
```

After this, you will be able to use the `ergogen` command, for example by specifying an input config and an output folder like so:

```shell
ergogen input.yaml -o output_folder
```

Ergogen reports each stage as it works through the config, then writes the results to the output folder.
A run on a small config, with the output folder cleaned first, looks like this:

```shell
ergogen first.yaml -o out --clean
```

The command prints:

```
Ergogen v4.3.0 CLI

Interpreting format: YAML
Preprocessing input...
Calculating variables...
Parsing points...
Generating outlines...
Modeling cases...
Scaffolding PCBs...
Cleaning output folder...
Writing output to disk...
Done.
```

The input doesn't have to be a single YAML file.
Ergogen takes any of these:

- a config file in YAML, JSON, or JavaScript (`.yaml`, `.yml`, `.json`, or `.js`), recognized by its content rather than its extension;
- a `.zip` or `.ekb` bundle; or
- a folder laid out like a bundle.

For what each of these looks like, see the [input](./formats.md#input) and [bundles](./formats.md#bundles) sections of the file formats page.

Here's the full set of command line options, which `ergogen --help` lists too:

- **`-o`**, **`--output`**: Ergogen writes to `output` in the folder you run the command from.
  Give a different folder here to send the results elsewhere.
- **`-d`**, **`--debug`**: A normal run writes the outlines, cases, and PCBs.
  In debug mode, Ergogen also writes the files it works from, like the preprocessed config and a drawing of the points, and includes "private" items whose names start with `_`.
  The first line of the log then reads `Ergogen v4.3.0 CLI (Debug Mode)`.
- **`--clean`**: Files left over from an earlier run normally stay in the output folder.
  With `--clean`, Ergogen empties the folder before writing, but keeps the folder itself.
  It only cleans once the config has gone through, so a failed run leaves the old output alone.
- **`--svg`**, **`--generate-svg`**: Outlines are written as DXF files by default.
  This option adds an SVG next to each DXF (debug mode does this anyway).
- **`--help`** lists these options.
- **`--version`** prints the version number.

For which files land in the output folder in each mode, see the [output section](./formats.md#output).

When a run goes through, `ergogen` exits with `0`.
Otherwise the exit code says where it stopped, which comes in handy when you call Ergogen from a script:

- `1` means no config was given.
- `2` means the config is missing or can't be read (a broken bundle lands here too).
- `3` means something went wrong while processing the config.
  The error is printed right above.

### For development

If you want to sneak a peek of the features being developed on the cutting edge, or would like to contribute stuff, you can clone the repo locally by:

```shell
git clone https://github.com/ergogen/ergogen.git
cd ergogen
npm install
```

To use this local copy, you would call `node src/cli.js` instead of the global `ergogen` command.
So the above example would change to:

```shell
node src/cli.js input.yaml -o output_folder
```
