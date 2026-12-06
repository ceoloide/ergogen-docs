---
sidebar_position: 9
---

# File formats

## Input

Most configs are YAML, but Ergogen reads JSON and JavaScript too (see the [config overview](./config-overview.md) for how it tells them apart).
Here's the same single-zone config in all three, starting with YAML:

```yaml
points:
  zones:
    matrix:
```

In JSON, the empty zone is written as `{}`:

```json
{"points": {"zones": {"matrix": {}}}}
```

In JavaScript, a `module.exports` assignment won't work, so the code `return`s the config instead:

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