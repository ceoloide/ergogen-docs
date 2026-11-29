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

This tray follows the five-column matrix and leaves room for the PCB. The `_cavity` outline joins the 18 mm key tiles. Expanding its perimeter by 3 mm gives the outer wall outline, `_shell`.

Extrude `_shell` to 6 mm for the body. For the cutter, extrude `_cavity` to 4 mm and raise it by 2 mm. Subtracting the cutter leaves a 2 mm floor under the cavity. Open `cases/unibody.jscad` in a JSCAD v1-compatible viewer. The **Visualization** tab shows the section at `Y = 28` mm. Add `-d` when running Ergogen to export the private body and cutter separately.

The outline and cutter are both named `_cavity`. The shorthand `"-_cavity"` looks for a previously defined case first, so it subtracts the raised cutter. To choose the outline explicitly, use an object with `what: outline`, `name: _cavity`, and the desired `extrude` height.

If you tilt the tray, Ergogen rotates the part about the center of its XY bounds at `Z = 0`. For this tray the pivot is `[35.85, 27.54, 0]` mm. Ergogen then applies `shift` along the world axes, so a shift along Z still lifts a tilted tray vertically.

<Tabs>
<TabItem value="config" label="Config" default>

```yaml
points.zones.matrix:
  anchor.rotate: 5
  columns:
    pinky:
    ring.key:
      splay: -5
      stagger: 12
      origin: [-u/2, -u/2]
    middle.key.stagger: 5
    index.key.stagger: -6
    inner.key.stagger: -2
  rows:
    bottom:
    home:
    top:

outlines:
  _cavity:
    - what: rectangle
      where: true
      size: 18
      bound: true
  _shell:
    - what: outline
      name: _cavity
      expand: 3

cases:
  _body:
    - name: _shell
      extrude: 6
  _cavity:
    - name: _cavity # outline _cavity, raised 2 mm
      extrude: 4
      shift: [0, 0, 2]
  unibody:
    - _body
    - "-_cavity" # matches case _cavity before outline _cavity
```

</TabItem>
<TabItem value="visualization" label="Visualization">
<div style={{textAlign: 'center'}}>

![Plan view, 3D isometric solid, and Y = 28 mm cross-section of the unibody case showing the 6 mm body, 4 mm raised cavity cut, 2 mm solid floor, 3 mm outer walls, and XY bounds-center pivot](./assets/cases_unibody.png)

</div>
</TabItem>
</Tabs>

</p>
</details>