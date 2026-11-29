---
sidebar_position: 7
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import useBaseUrl from '@docusaurus/useBaseUrl';

# Cases

## Overview

<div style={{textAlign: 'center'}}>

![2D plate outline on the XY plane extruded 3 mm along +Z into a 3D base solid with 15 through-openings](./assets/cases_overview.png)

</div>

Cases add a pretty basic and minimal 3D aspect to the generation process.
In this phase, we take different outlines (defined in the previous section, even the "private" ones), extrude and position them in space, and combine them into one 3D-printable object.
That's it.
Declarations might look something like the following:

```yaml
cases:
    case_name:
        - what: outline # default option
          name: <outline ref>
          extrude: num # default = 1
          shift: [x, y, z] # default = [0, 0, 0]
          rotate: [ax, ay, az] # default = [0, 0, 0]
          operation: add | subtract | intersect # default = add
        - what: case
          name: <case_ref>
          # extrude makes no sense here...
          shift: # same as above
          rotate: # same as above
          operation: # same as above
        - ...
    ...
```

:::note
Individual case parts can be both arrays or objects, just like with outline parts previously.
Use whichever is more convenient.
:::

When the `what` is `outline`, `name` specifies which outline to import onto the xy plane, while `extrude` specifies how much it should be extruded along the z axis.
When the `what` is `case`, `name` specifies which previously defined case to use.
After having established our base 3D object, it is (relatively!) `rotate`d, `shift`ed, and combined with what we have so far according to `operation`.
If we only want to use a case as a building block for further cases, we can start its name with an underscore (e.g., `_my_case`), just like in [outlines](./outlines.md#syntactic-sugar), to omit it from normal output. Ergogen still exports `_`-prefixed cases in debug mode (`-d` / `--debug`, or [auto-debug](./formats.md#output) when no public outputs exist).

Individual case parts can again be listed as an object instead of an array, if that's more comfortable for inheritance/reuse (just like for outlines).
And speaking of outline similarities, the `[+, -, ~]` plus name shorthand is available again.
First it will try to look up cases, and then outlines by the name given.
Stacking is omitted as it makes no sense here.

## Examples

<details><summary>Simple Extrusion</summary>
<p>

Append this block to the five-column plate config under **Boolean operations** in [Outlines](./outlines.md#examples-2), or download the complete example, <a href={useBaseUrl('/examples/cases_simple_extrusion.yaml')} download="cases_simple_extrusion.yaml"><code>cases_simple_extrusion.yaml</code></a>.

Open the generated `cases/base.jscad` in a JSCAD v1-compatible viewer. The bottom face lies on the XY plane at `Z = 0`, and the top face is 3 mm above it. The fifteen 14 mm switch openings pass through both faces. The three pinky openings retain their 5° rotation.

The **Visualization** tab shows the flat plate beside the solid and a cross-section through the inner column.

<Tabs>
<TabItem value="config" label="Config" default>

```yaml
cases:
  base:
    - what: outline
      name: plate
      extrude: 3
```

</TabItem>
<TabItem value="visualization" label="Visualization">
<div style={{textAlign: 'center'}}>

![2D plate outline on the original Z = 0 XY plane compared with the 3 mm extruded base solid and an enlarged inner-column cross-section showing through-openings](./assets/cases_simple_extrusion.png)

</div>
</TabItem>
</Tabs>

</p>
</details>

<details><summary>Unibody Case</summary>
<p>

<Tabs>
<TabItem value="config" label="Config" default>

```yaml

```

</TabItem>
<TabItem value="visualization" label="Visualization">
<div style={{textAlign: 'center'}}>

<!-- ![name](./assets/file.png) -->

</div>
</TabItem>
</Tabs>

</p>
</details>