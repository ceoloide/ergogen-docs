---
sidebar_position: 7
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Cases

## Overview

<div style={{textAlign: 'center'}}>

![An outline extruded into a block, a second extruded part shifted up inside it, and the subtraction that leaves a tray](./assets/cases_overview.png)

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
          extrude: <number> # default = 1, in mm
          shift: [<x>, <y>, <z>] # default = [0, 0, 0], in mm
          rotate: [<ax>, <ay>, <az>] # default = [0, 0, 0], in degrees
          operation: add | subtract | intersect # default = add
        - what: case
          name: <case_ref>
          # no extrude here
          shift: # same as above
          rotate: # same as above
          operation: # same as above
        - ...
    ...
```

When the `what` is `outline`, `name` specifies which outline to import onto the xy plane, while `extrude` specifies how much it should be extruded along the z axis.
An `extrude` of `0` isn't a valid height.
To leave a part out, mark it [`$skip: true`](./preprocessing.md#parameterization) instead.

When the `what` is `case`, `name` specifies which case to reuse.
Ergogen builds cases from top to bottom, so that case has to appear earlier in the config.
It's already a 3D object, so there's nothing to extrude.

Once we have our base 3D object, Ergogen first `rotate`s it, then `shift`s it, and finally combines it with what we have so far according to `operation`.
The rotation is relative: the part turns around the center of its own bounding box in x and y, at z = 0.
So `rotate: [0, 0, 90]` spins a part in place instead of swinging it around the origin.
Both `rotate` and `shift` accept [units and formulas](./units.md), so `shift: [1u, 0, 2]` slides a wall one `u` (19 mm by default) along x and lifts it 2 mm.
Ergogen ignores the first part's `operation`, since there's nothing to combine it with yet.
That part simply becomes the starting solid.

If we only want to use an object as a building block for further objects, we can employ the same "start with an underscore" trick we learned at the outlines section to make it "private".

Individual case parts can again be listed as an object instead of an array, if that's more comfortable for inheritance/reuse (just like for outlines).
And speaking of outline similarities, the `[+, -, ~]` plus name shorthand is available again.
First it will try to look up cases, and then outlines by the name given.
Stacking is omitted as it makes no sense here.

## Examples

<details>
<summary>Simple Extrusion</summary>

The simplest case takes one outline and gives it some thickness.
Our `board` outline puts an 18 mm square on each key of a small column-staggered matrix, and `bound: true` bridges the 1 mm gaps between them, so we get one flat shape.
The `plate` case extrudes `board` 1.6 mm up from the xy plane.
Since `what: outline` is the default, `name` and `extrude` are enough for this part.
Ergogen writes the result to `cases/plate.jscad`.

<Tabs>
<TabItem value="config" label="Config" default>

```yaml
points.zones.matrix:
  columns:
    pinky:
    ring.key.stagger: 5
    index.key.stagger: 2
  rows:
    bottom:
    home:
outlines:
  board:
    - what: rectangle
      where: true
      size: 18
      bound: true
cases:
  plate:
    - name: board
      extrude: 1.6
```

</TabItem>
<TabItem value="visualization" label="Visualization">
<div style={{textAlign: 'center'}}>

![The board outline drawn flat, then the same shape extruded into a 1.6 mm slab](./assets/cases_extrusion.png)

</div>
</TabItem>
</Tabs>

</details>

<details>
<summary>Unibody Case</summary>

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

</details>