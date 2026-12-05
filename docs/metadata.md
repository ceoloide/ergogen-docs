---
sidebar_position: 3
---

# Metadata

The `meta` top level key can contain arbitrary metadata documenting the keyboard in question.
The only fields Ergogen interprets and uses from it are:

- **`engine`**: A [semver](https://semver.org/) declaration in the usual form `[major].[minor].[patch]` (for example, `4.3.0`), stating which Ergogen version the config is supposed to work with.
  The semver check is then performed for *compatibility*, not exact equality, so an `engine` value of `4.3.0` means "at least `4.3.0`, up to (and excluding) `5.0.0`".
  It is possible that your config would work even on an older or newer engine, but Ergogen will give you an error until you update either your config proper or the `engine` field to match the current environment.

  Ergogen is a bit lenient with the spelling.
  A leading `v` is fine (`v4.3.0`), anything after a `-` is ignored (`4.3.0-beta` counts as `4.3.0`), and missing parts are filled with zeros (`"4.3"` becomes `4.3.0`, `"4"` becomes `4.0.0`).
  If Ergogen can't read the value at all, it stops with `Invalid semver "<value>" at config.meta.engine!`.
  If it can, but the version you're running doesn't satisfy it, the error names both: `Current ergogen version (4.3.0) doesn't satisfy config's engine requirement (<value>)!`.

  :::caution
  Quote the shorter forms.
  YAML reads an unquoted `engine: 4.3` or `engine: 5` as a number, and the run stops with `TypeError: str.split is not a function` instead of a readable error.
  A full `4.3.0` is safe without quotes, because it isn't a valid number.
  :::

- **`version`**: Not to be confused with `engine`, `version` is just a piece of string metadata Ergogen embeds in the KiCAD PCBs it generates.

- **`author`**: Same as `version`, only for the author field of the KiCAD PCB metadata.

Otherwise, feel free to dump anything here from e-mail addresses and GitHub links to your Nan's favorite pie recipe. Ergogen won't complain - only it won't use those fields either.