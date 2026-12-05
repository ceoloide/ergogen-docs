---
sidebar_position: 7
---

# Cases

## Overview

TODO -> outline to case illustration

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
If we only want to use an object as a building block for further objects, we can employ the same "start with an underscore" trick we learned at the outlines section to make it "private".

Individual case parts can again be listed as an object instead of an array, if that's more comfortable for inheritance/reuse (just like for outlines).
And speaking of outline similarities, the `[+, -, ~]` plus name shorthand is available again.
First it will try to look up cases, and then outlines by the name given.
Stacking is omitted as it makes no sense here.

## Examples

<details><summary>Simple Extrusion</summary>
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

<details><summary>Unibody Case</summary>
<p>

A simple way to get a printable case is a tray: a solid block, hollowed out from the top, with the switch holes cut through the floor that's left.
Here we build one for a unibody board, where both halves of a split layout sit on a single piece.

The points are a small matrix of three columns and two rows, and `mirror` copies it to the right, so the two index columns end up `3u` (57 mm) apart, center to center.
`_keys` puts an 18 mm square on every key, and `bound: true` closes the 1 mm gaps between neighbors, so each half becomes one shape.
`_bridge` is a `3u` wide, 24 mm tall rectangle centered halfway between the two index home keys (`aggregate.parts` averages the two points), so it reaches into both index columns and ties the halves together.
`board` combines the two into the outline of the whole keyboard.
`_wall` is `board` grown by 3 mm on every side, which becomes the outer edge of the case.
`_holes` puts a 14 mm square, the usual switch cutout, on every key.

The `unibody` case then carves the tray out of these outlines in three parts:

1. `_wall` extruded 8 mm gives a solid block.
2. `board` extruded 6.4 mm, shifted up 1.6 mm and subtracted, hollows the block out down to a 1.6 mm floor and leaves a 3 mm wall all around.
3. `_holes` extruded 1.6 mm and subtracted cuts all twelve switch holes through that floor.

The pocket ends exactly at the top of the block (1.6 + 6.4 = 8), so the tray is open on top.
Ergogen writes the result to `cases/unibody.jscad`.

<Tabs>
<TabItem value="config" label="Config" default>

```yaml
points:
  zones:
    matrix:
      columns:
        pinky:
        ring.key.stagger: 5
        index.key.stagger: 2
      rows:
        bottom:
        home:
  mirror:
    ref: matrix_index_bottom
    distance: 3u
outlines:
  _keys:
    - what: rectangle
      where: true
      size: 18
      bound: true
  _bridge:
    - what: rectangle
      where:
        aggregate.parts: [matrix_index_home, mirror_matrix_index_home]
      size: [3u, 24]
  board:
    - _keys
    - _bridge
  _wall:
    - what: outline
      name: board
      expand: 3
  _holes:
    - what: rectangle
      where: true
      size: 14
cases:
  unibody:
    - what: outline
      name: _wall
      extrude: 8
    - what: outline
      name: board
      extrude: 6.4
      shift: [0, 0, 1.6]
      operation: subtract
    - what: outline
      name: _holes
      extrude: 1.6
      operation: subtract
```

</TabItem>
<TabItem value="visualization" label="Visualization">
<div style={{textAlign: 'center'}}>

![The wall outline extruded into a solid block, the board volume above a 1.6 mm floor hatched for removal, and the finished tray with twelve switch holes through its floor](./assets/cases_unibody.png)

</div>
</TabItem>
</Tabs>

</p>
</details>