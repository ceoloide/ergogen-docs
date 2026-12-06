---
sidebar_position: 9
---

# File formats

## Input

This YAML config places one key in the `matrix` zone:

```yaml
points:
  zones:
    matrix:
```

In JSON, the empty zone is written as `{}`:

```json
{"points": {"zones": {"matrix": {}}}}
```

Here's the JavaScript version (an assignment to `module.exports` won't work):

```js
const zones = {matrix: {}}
return {points: {zones}}
```

The CLI log names the format Ergogen picked, such as `Interpreting format: YAML` (JSON shows up as YAML too) or `Interpreting format: JS`.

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