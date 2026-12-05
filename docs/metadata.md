---
sidebar_position: 3
---

# Metadata

The `meta` top level key can contain arbitrary metadata documenting the keyboard in question.
The only fields Ergogen interprets and uses from it are:

- **`engine`**: Set `engine` to the Ergogen version you wrote the config for, using [semver](https://semver.org/) in the usual `[major].[minor].[patch]` form (for example, `4.3.0`).
  Ergogen checks for *compatibility*, not exact equality, so an `engine` value of `4.3.0` means "at least `4.3.0`, up to (and excluding) `5.0.0`".

  Ergogen is a bit lenient with the spelling: a leading `v` is fine, as in `v4.3.0`.
  It ignores a `-` and everything after it, so `4.3.0-beta` counts as `4.3.0`.
  Ergogen also fills missing parts with zeros, so `"4.3"` becomes `4.3.0` and `"4"` becomes `4.0.0`.

  If Ergogen can't read the value at all, it stops with `Invalid semver "<value>" at config.meta.engine!`.
  If the version you're running falls outside the range, Ergogen stops with `Current ergogen version (4.3.0) doesn't satisfy config's engine requirement (<value>)!`.
  Even if your config would work on that version, you'll need to update the config or its `engine` field before you can run it.

  :::caution
  Quote the shorter forms.
  YAML reads unquoted `engine: 4.3` and `engine: 5` as numbers, so Ergogen stops with `TypeError: str.split is not a function`, an error that doesn't name `meta.engine`.
  A full `4.3.0` is safe without quotes, because it isn't a valid number.
  :::

- **`version`**: Not to be confused with `engine`, `version` is just a piece of string metadata Ergogen embeds in the KiCAD PCBs it generates.

- **`author`**: Same as `version`, only for the author field of the KiCAD PCB metadata.

Otherwise, feel free to dump anything here from e-mail addresses and GitHub links to your Nan's favorite pie recipe. Ergogen won't complain - only it won't use those fields either.