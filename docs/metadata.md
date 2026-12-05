---
sidebar_position: 3
---

# Metadata

The `meta` top level key can contain arbitrary metadata documenting the keyboard in question.
The only fields Ergogen interprets and uses from it are:

- **`engine`**: A [semver](https://semver.org/) declaration in the usual form `[major].[minor].[patch]` (so, e.g., `3.1.4`), stating which Ergogen version the config is supposed to work with. The semver check is then performed for *compatibility*, not exact equality, so and `engine` value of `3.1.4` means "at least `3.1.4`, up to (and excluding) `4.0.0`". It is possible that you config would work even on an older or newer engine, but Ergogen will give you an error until you update either your config proper or the `engine` field to match the current environment.

- **`version`**: Not to be confused with `engine`, `version` is just a piece of string metadata Ergogen embeds in the KiCAD PCBs it generates.
  It becomes the revision (`rev`) in the title block of each PCB, and defaults to `v1.0.0` if you leave it out.

- **`author`**: Same as `version`, only it fills the title block's `company` field and defaults to `Unknown`.
  The `title` next to them is the PCB's name (its key under `pcbs`).
  The `kicad8` template also adds the date of the run, and records the Ergogen version that wrote the file as `generator_version`.

Otherwise, feel free to dump anything here from e-mail addresses and GitHub links to your Nan's favorite pie recipe.
Ergogen won't complain, but it won't use those fields either.
A `meta` block with all three, plus one extra field, looks something like the following:

```yaml
meta:
  engine: 4.3.0
  version: 0.2
  author: Jane Doe
  url: https://example.com/my-board   # ignored by Ergogen
```
