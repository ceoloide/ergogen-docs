---
sidebar_position: 3
---

# Metadata

The `meta` top level key can contain arbitrary metadata documenting the keyboard in question.
The only fields Ergogen interprets and uses from it are:

- **`engine`**: Here you state which Ergogen version the config is written for, as a [semver](https://semver.org/) number in the usual `[major].[minor].[patch]` form (for example, `4.3.0`).
  Ergogen checks for *compatibility*, not exact equality, so an `engine` value of `4.3.0` means "at least `4.3.0`, up to (and excluding) `5.0.0`".
  Your config might well work on an older or newer engine too, but Ergogen stops with an error until you update the config (or just its `engine` field) to match the version you're running.

  Ergogen is a bit lenient with the spelling: a leading `v` is fine, as in `v4.3.0`.
  It ignores a `-` and everything after it, so `4.3.0-beta` counts as `4.3.0`.
  Missing parts are filled with zeros, so `"4.3"` becomes `4.3.0` and `"4"` becomes `4.0.0`.
  If Ergogen can't read the value at all, it stops with `Invalid semver "<value>" at config.meta.engine!`.
  If the version you're running falls outside the range, it stops with `Current ergogen version (4.3.0) doesn't satisfy config's engine requirement (<value>)!`.

  :::caution
  Quote the shorter forms.
  YAML reads unquoted `engine: 4.3` and `engine: 5` as numbers, so Ergogen stops with `TypeError: str.split is not a function`, which doesn't point at `meta.engine` at all.
  A full `4.3.0` is safe without quotes, because it isn't a valid number.
  :::

- **`version`**: Not to be confused with `engine`, `version` is just a piece of string metadata Ergogen embeds in the KiCAD PCBs it generates.

- **`author`**: Same as `version`, only for the author field of the KiCAD PCB metadata.

Otherwise, feel free to dump anything here from e-mail addresses and GitHub links to your Nan's favorite pie recipe. Ergogen won't complain - only it won't use those fields either.