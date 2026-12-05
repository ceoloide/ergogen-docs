---
sidebar_position: 9
---

# File formats

## Input

Ergogen reads the config as plain text, and most configs (including every example in these docs) are written in YAML.
A config with a single zone looks like this:

```yaml
points:
  zones:
    matrix:
```

JSON works too, since any JSON document is also valid YAML.
The same config in JSON looks like this:

```json
{"points": {"zones": {"matrix": {}}}}
```

If the text isn't valid YAML, Ergogen tries to run it as JavaScript instead.
The code is treated as the body of a function, so it has to `return` the config object (a `module.exports` assignment won't work):

```js
const zones = {matrix: {}}
return {points: {zones}}
```

Ergogen tells these apart by the content of the file, not by its extension, so a YAML config saved as `config.txt` reads just fine.
The CLI prints its guess as `Interpreting format: YAML` (JSON counts as YAML here) or `Interpreting format: JS`.

If none of this works out, Ergogen stops right away with one of these errors:

- `Input is not valid YAML, JSON, or JS Code!` means the text is neither YAML nor JavaScript that returns an object.
- `Input doesn't resolve into an object!` means the text parsed, but into something other than a set of keys, such as a YAML list, a lone value, or an empty file.
- `Input appears to be empty!` means the config is an object with no keys, such as `{}`.

Need loops or functions to build your layout?
Ergogen doesn't care where the YAML or JSON came from, so you can write a script in any language that prints the config and hand Ergogen the result.

- bundles
    - zip/ekb
    - custom footprint

## Output

- points
    - raw input
    - canonical yaml
    - demo visualization
- outlines
    - dxf, svg
- cases
    - jscad (for now)
- pcbs
    - kicad_pcb
        - unrouted
        - no schema, project...