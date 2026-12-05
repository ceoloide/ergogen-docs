---
sidebar_position: 5
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Points

## Overview

A point in this context refers to a 2D point `[x,y]` with a rotation/orientation `r` and some extra metadata added in.
These can be thought of as the middle points of the keycaps in a resulting keyboard layout, with the additional handling of the angle of the keycap, plus, again, some metadata (like names, row/column information, custom variables, etc.).

The basic coordinate system works just like your math workbooks did: X values are positive to the right, negative to the left, while Y values are positive upward, negative downward.
Additionally, rotation represents the direction of the Y axis, and changes to it work counter-clockwise (so +90° turns to the left, while -90° turns to the right).
Throughout this doc, we'll often reference points in the form `[x, y, r°]`.

<div style={{textAlign: 'center'}}>

![Ergogen coordinate system](./assets/coords.png)

</div>

Points are an important part of keyboard creation as they can later be used to position shapes (to form board outlines) and PCB footprints &ndash; optionally by using filters to use only a subset.
But thing would get pretty tedious if we had to lay out each point manually, and downright horrific if any kind of trigonometry came into play!
So Ergogen tries to do as much of the heavy lifting as it can while providing more comfortable declaration alternatives.

<br />

























## Anchors

One of these alternatives is the use of anchors, where we don't *directly* specify a point's `x`/`y`/`r` coordinates, but compute them from an already existing starting point through some translation/rotation/adjustment.
Of course, direct point declarations are also possible when starting from `[0, 0, 0°]` and translating/rotating right to where you want the point to be, but we can do better than that.
Anchors try to be very flexible, and it naturally comes with some complexity &ndash; but remember that they are just another way to declare a point.

Anchors can be parsed from the following data types:

- A ***string*** means it's just a reference to an already existing point with that name, without any further modifications.

- An ***array*** means it's a multipart anchor (or, multi-anchor), each item being an anchor itself, recursively.
  But why would we need multiple anchors for a single point, you might ask.
  Because each sub-anchor becomes the starting point of the next.
  
  :::tip
  Think of this as a kind of treasure hunt where you first have to find a clue to know where the next clue will be.
  Through this *follow-the-dots* functionality, you can get to many interesting, exact locations on your board without having to actually calculate where that is.
  :::

- An ***object*** means it's a full anchor declaration.


### Attributes

In a full, object anchor declaration, the following fields can be used:

- **`ref`** is the starting point from where the anchor will perform its additional modifications.
  This field is parsed as an anchor itself, recursively.
  So in its easiest form, it can be a string to designate an existing starting point by name (more on names [later](#keys)), but it can also be a full nested anchor if so desired.

- **`aggregate`** is an alternative to `ref` when you want to combine multiple locations into one starting point for further adjustment.
  They're mutually exclusive, so an anchor can use either `ref` or `aggregate`, not both.
  The `aggregate` field is always an object with:

  - `parts`: an array of sub-anchors to combine, and
  - `method`: how Ergogen combines them, either `average` (the default, so you can omit `method` when averaging) or `intersect`.

  `average` takes the mean of `x`, `y`, and `r` across all `parts` (returning `[0, 0, 0°]` if `parts` is empty).

  `intersect` takes **exactly two** `parts`, handy for finding where two angled columns or board edges meet without doing the trig by hand.
  For each part, Ergogen projects a line along that point's rotated local Y axis (the direction it faces, extended 1000 units forward and backward) and places the new point where the two lines cross.
  Unlike `average`, `intersect` always sets the heading to `0°` (you can still `orient` or `rotate` the anchor afterward).
  For example, `o` at `[0, 0, 0°]` faces up along `x = 0` and `five` at `[5, 5, 90°]` faces left along `y = 5`, so `crossing` lands at `[0, 5, 0°]`:

  ```yaml
  points:
    zones:
      o:
      five:
        anchor:
          shift: [5, 5]
          rotate: 90
      crossing:
        anchor:
          aggregate:
            method: intersect
            parts: [o, five]
  ```

  If the two local Y axes are parallel (including overlapping axes on the same line) or don't cross within that 1000-unit reach, Ergogen stops with an error instead of guessing.
  Replacing `five` with an unrotated `five_o` at `[5, 0, 0°]` leaves both axes pointing straight up, so Ergogen fails with `The points under "points.zones.crossing.anchor.aggregate.parts" do not intersect!`:

  ```yaml
  points:
    zones:
      o:
      five_o:
        anchor:
          shift: [5, 0]
      crossing:
        anchor:
          aggregate:
            method: intersect
            parts: [o, five_o]
  ```

- **`orient`** is a kind of pre-rotation, meaning it happens before any shifting is done.
  The value can be:

  - a ***number***, in which case that number is simply added to the current rotation of the in-progress point calculation; or
  - a ***sub-anchor***, in which case the point "turns towards" the point we reference (meaning its rotations will be exactly set to hit that point if a line was projected from it).

  <br/>

  :::note
  Orienting only affects the `r` value of the point we're calculating.
  :::

- **`shift`** is for shifting (or, more formally, translating) the point on the XY plane.
  The value can be:

  - a ***array of exactly two numbers***, specifying the `x` and `y` shift, respectively, or
  - a single ***number***, which would get parsed as `[number, number]`.

  <br/>

  :::caution
  It's important that shifting happens according to the current rotation of the point.
  By default, a 0° rotation is "looking up", so that positive `x` shifts move it to the right, negative `x` shifts to the left, positive `y` shifts up, negative `y` shifts down.
  But if r=90° (so the point is "looking left", as, remember, rotation works counter-clockwise), then a positive `x` shift would move it upward.
  :::

- **`rotate`** is a kind of *post*-rotation after shifting, as opposed to how `orient` was the *pre*-rotation.
  Otherwise, it works the exact same way.

- **`affect`** can specify an override to what fields we want to affect during the current anchor calculation.
  The value can be:

  - a ***string*** containing a subset of the characters `x`, `y`, or `r` only; or
  - an ***array*** containing a subset of the one letter strings `"x"`, `"y"`, or `"r"` only.

  <br/>

  :::tip
  Let's say you have a point rotated 45° and want to shift is "visually right". You could either reset its rotation via `orient`, then shift, then reset the rotation with `rotate`; or, you could do the shift and then declare that this whole anchor only `affect`s `"x"`. The *amount* of shifting wouldn't be the same, but the important thing is that you could constrain the movement to the X axis this way.

  Or let's say you want to copy the rotation of another, already existing point into your current anchor calculation. You can do so using a multi-anchor (see above), `ref`erencing the existing point in the second part, and then declare `affect: "r"` to prevent it from overwriting anything else, thereby setting just the rotation.
  :::

- **`resist`** states that we do **not** want the special treatment usually afforded to mirrored points.
  We'll get to [mirroring](#mirroring) in a second, but from an anchor perspective, all we need to know is that shifting and orienting/rotating are all mirrored for mirrored points, to keep things symmetric.
  So if we specify a shift of `[1, 1]` on a mirrored point, what actually gets applied is `[-1, 1]`, and rotations are clockwise (read, **counter**-counter-clockwise) in those cases, too.
  But if we don't want this behavior, (say, because PCB footprints go on the same, upward facing side of the board, no matter the half) we can `resist` the special treatment.





### Examples

<details><summary>Basic</summary>
<p>

To get the gist of what's happening, take a look at the following anchor config and its visualization.
It first orients itself 45°, then it shift "one to the right", but since its orientation is now 45°, "right" means "up and to the right" along the diagonal line.
Once it gets there (at [&radic;2/2, &radic;2/2], on the unit circle), it finally rotates another 135°, which (when added to its existing rotation) results is 180°, so it's looking "down".

<Tabs>
<TabItem value="config" label="Config" default>

```yaml
anchor:
  orient: 45
  shift: [1, 0]
  rotate: 135
```

</TabItem>
<TabItem value="visualization" label="Visualization">
<div style={{textAlign: 'center'}}>

![Basic anchor example](./assets/anchor_basic.png)

</div>
</TabItem>
</Tabs>

</p>
</details>

<details><summary>Follow-the-dots</summary>
<p>

We can now turn towards multi-anchors, which are just regular anchors in an array.
Arrays in YAML are denoted by using the dash (`-`) notation and an extra level of indent.
The first item is the same as above, meaning we're starting from the same situation as the basic example.
Only now, the result of the basic example won't be the end, only the starting point of a second anchor component.

Shifting with a positive `x` coordinate usually means "visually right", but remember that our starting point (resulting from the first sub-anchor) faces down, so positive `x` values here mean "visually left", landing at `[-0.293, 0.707]`.

On top of this, passing a sub-anchor to `rotate` (or `orient`) instead of a number tells Ergogen to calculate the angle needed to turn towards that target point.
Because a target sub-anchor inside a multi-anchor step starts from that step's starting point (here `[0.707, 0.707, 180°]`) rather than `[0, 0, 0°]`, we point `rotate` at an explicit `origin` zone at `[0, 0, 0°]` to aim back at the center.
That reaches the diagonal heading using plain round numbers, with no manual trig or &pi;.
For the record, the final result is a point at `[-0.293, 0.707, -157.5°]`.

<Tabs>
<TabItem value="config" label="Config" default>

```yaml
anchor:
  - orient: 45
    shift: [1, 0]
    rotate: 135
  - shift: [1, 0]
    rotate: origin
```

</TabItem>
<TabItem value="visualization" label="Visualization">
<div style={{textAlign: 'center'}}>

![Follow-the-dots anchor example](./assets/anchor_follow.png)

</div>
</TabItem>
</Tabs>

</p>
</details>

<details><summary>Averaging</summary>
<p>

Here we can see how to aggregate two existing points.
`left` is at `[-1, 0, -90°]`, marked green, while `right` is at `[1, 0, 90°]`, marked blue.
Aggregating without a `method` defaults to `average`, so what we get as our aggregated point is the good 'ol `[0, 0, 0°]` that we would have started with anyway.
Note that the rotation also got averaged, not just the `x`/`y` coordinates.

From here on out, it's the same as if we `ref`erenced a single existing starting point, or left it empty for the default `[0, 0, 0°]`.
Here, `shift: [1, 0]` moves one unit to the right (landing directly on `right` at `[1, 0]`) and `rotate: 180` flips it to face down, ending at `[1, 0, 180°]`.

<Tabs>
<TabItem value="config" label="Config" default>

```yaml
anchor:
  aggregate.parts:
    - left
    - right
  shift: [1, 0]
  rotate: 180
```

</TabItem>
<TabItem value="visualization" label="Visualization">
<div style={{textAlign: 'center'}}>

![Anchor averaging example](./assets/anchor_average.png)

</div>
</TabItem>
</Tabs>

</p>
</details>

<details><summary>Affecting</summary>
<p>

Let's say we have an existing point at `[-1, 0, 45°]`, fittingly named `existing`, and we want a new point "facing the other way".
It would be easy to add 180° to its rotation, if we knew it &ndash; but as we saw in previous examples, some coordinate values are not exactly round numbers and using them would be easier through calculation.
Fortunately, we don't have to recalculate it, either.
We can just `ref`erence the existing point, and then pick-and-choose what we want to reuse from it using `affect`.

So we get a multi-anchor going by first shifting our point to where we want it to be on the x/y plane, then adding a second part that `ref`s the existing point and make some further adjustments.
Normally, specifying a `ref` would overwrite all progress we've made so far, but `affect` to the rescue.

<Tabs>
<TabItem value="config" label="Config" default>

```yaml
anchor:
  - shift: [0, 1]
  - ref: existing
    rotate: 180
    affect: r
```

</TabItem>
<TabItem value="visualization" label="Visualization">
<div style={{textAlign: 'center'}}>

![Anchor affect example](./assets/anchor_affect.png)

</div>
</TabItem>
</Tabs>

</p>
</details>

<details><summary>Resisting</summary>
<p>

We start from the same setup as the Averaging example, except the existing points are mirror images of each other: `left` at `[-1, 0, -90°]` (green) and its mirrored twin `mirror_left` at `[1, 0, 90°]` (blue).
Read more on [mirroring](#mirroring) later.

So, if we do an ordinary right shift and a counter-clockwise (positive) rotation on a "normal" point, we get the normal result.
Remember, though, that since `left` faces towards the middle, a "rightward" shift from its perspective moves visually down, and `+45°` turns it counter-clockwise to `[-1, -1, -45°]` (see **1** in the Config and Visualization tabs).

When we run the same `shift: [1, 0]` and `rotate: 45` on the mirrored point `mirror_left`, Ergogen flips both the local X shift and the rotation direction to keep the mirror image symmetric with its source, landing at `[1, -1, 45°]` (see **2**).

If we don't want that mirroring behavior, adding `resist: true` tells Ergogen to apply the literal rightward shift (visually up from `mirror_left`'s `90°` heading) and counter-clockwise rotation instead, landing at `[1, 1, 135°]` (see **3**).

<Tabs>
<TabItem value="config" label="Config" default>

```yaml
# 1, default non-mirrored case
anchor_1:
  ref: left
  shift: [1, 0]
  rotate: 45

# 2, default mirrored case
anchor_2:
  ref: mirror_left
  shift: [1, 0]
  rotate: 45

# 3, mirrored case with resistance
anchor_3:
  ref: mirror_left
  shift: [1, 0]
  rotate: 45
  resist: true
```

</TabItem>
<TabItem value="visualization" label="Visualization">
<div style={{textAlign: 'center'}}>

![Anchor resist example](./assets/anchor_resist.png)

</div>
</TabItem>
</Tabs>

</p>
</details>

<br />






























## Zones

Anchors are a great way to dial in the exact position of a single point, but they would be cumbersome for whole keyboards.
So while you'll be using anchors all the time in sub-fields of your config, the main approach to define batches of points is through the use of `zones`.

### Basics

I'm probably not revealing a big secret if I confess that "Ergogen" is just a contraction of "Ergonomic Generator".
And what makes it "Ergo" is its opinionated, explicit focus on the column-stagger.
This means that instead of the more common rows-then-columns order, Ergogen lays out zones columns first, left-to-right by default.
A collection of columns comprises a zone, and we can have as many zones as we'd like &ndash; for example, to differentiate the keywell and the thumb fan/cluster.
Columns can be staggered and splayed relative to each other, while zones can be anchored to each other so that everything is right where you want it.
Within columns, the rows are built from bottom to top by default.

A full zone declaration looks something like this (in the context of the whole config):

```yaml
points:
  zones:
    <zone_name>: # A unique key for each zone
      anchor: # Optional anchor to position the zone, default = [0, 0, 0°]
      columns: 
        <column_name>: # A unique key for each column within the zone
          rows:
            <row_name>: <defs> # Key-level attributes set here apply to this key alone
            ...
          key: <defs> # Key-level attributes set here apply to the whole column
        ...
      rows:
        <row_name>: <defs> # Key-level attributes set here apply to the whole row
        ...
      key: <defs> # Key-level attributes set here apply to the whole zone
    ...
  key: <defs> # Key-level attributes set here apply to ALL zones
```

### Inheritance

As you can see, there are quite a few places where these so-called key-level attributes can be defined.
How are poor keys to know which to pay attention to, and which to ignore?
Enter inheritance, where (somewhat similarly to the usual programming concept of inheritance) we go from generic to specific, override what we must, and just reuse the rest.

The inheritance order goes:

1. Built-in, hardcoded defaults
2. Global `points.key` overrides
3. Zone-wide `points.zones.<zone_name>.key` overrides
4. Column-wide `points.zones.<zone_name>.columns.<column_name>.key` overrides
5. Row-wide `points.zones.<zone_name>.rows.<row_name>` overrides
6. Key-specific `points.zones.<zone_name>.columns.<column_name>.rows.<row_name>` overrides

All this complexity is only there to minimize the need for repetition.
We can freely choose the best place for any key-level attribute where it can apply to all its victims while being declared only once.
These sources "extend" each other in this order so by the time we reach a specific key, every level had an opportunity to modify something.

:::caution
As you might notice, levels 2-3-4 have a `.key` suffix while levels 5-6 do *not*!
This is because parent levels for the former three (`points`, `points.zones.<zone_name>` and `points.zones.<zone_name>.columns.<column_name>`, respectively) can have other content as well, while the latter two are exclusively for key-level attributes anyway.
:::

:::note
The higher the number before an override, the higher chance it has to override anything that came before it.
So values declared at the 6th, key-specific level are sacred and inviolable, while everything the user configures can override the lowly hardcoded defaults at level 1.
:::

For example, let's suppose that a key-related attribute is already defined at the column-level (at `points.zones.<zone_name>.columns.<column_name>.key`, so level 4).
When we later encounter a key-level extension for this key (at `points.zones.<zone_name>.columns.<column_name>.rows.<row_name>`, so level 6) that specifies a few things but not this exact key, its value will stay the same instead of disappearing.

:::note
When we **want** it to disappear, UN-specifying values is also possible with the `$unset` directive, because this key-level inheritance relies on the same implementation we've discussed in the [`preprocessing`](./preprocessing.md) section.

A common use-case for this is when you'd want to remove an additional pinky key.
You can still declare zone-wide bottom/home/top rows to apply to the ring/middle/index/inner columns, but for the pinky, you simply override as `pinky.rows.top: $unset` to be left with only two pinky keys.
:::

When multiple levels define the same attribute and there is a "collision", simple values (like booleans, numbers, or strings) replace the old ones, while composites (arrays or objects) apply this same extension mechanism recursively, element-wise.
So when `key = 1` is extended by `key = 2`, the result is `key = 2`.
But if `key = {a: 1}` is extended by `key = {b: 2}`, the result is `key = {a: 1, b: 2}`.
Lastly, if `key = {a: 1}` is extended by `key = {a: $unset, b: 2}`, the result is `key = {b: 2}`.





### Keys

Keys can contain any metadata as attributes (which may become useful later down the line), but only a handful has meaning when laying out positions.
These are the following:

- **`stagger`**:
  `stagger` shifts a column's starting point vertically relative to the previous column, cumulatively across the zone (so it applies even on the first column if you set it there).
  Ergogen reads `stagger` (along with `spread`, `splay`, and `origin`) from the incoming column's **first key**, usually set in that column's `key` block or on its first row.
  Its default value is `0` (also overrideable with the `$default_stagger` internal variable).

- **`spread`**:
  `spread` sets the horizontal step from the previous column to the incoming column, read from the incoming column's first key before that column's layout begins.
  Because Ergogen skips `spread` on a zone's first column, changing `spread` on the second column widens the gap before it while the first column stays put.
  Its default value is `u` (also overrideable with the `$default_spread` internal variable).

- **`splay`** / **`origin`**:
  `splay` applies a cumulative rotation to the incoming column's starting point (and every column after it), also read from the incoming column's first key.
  Its default value is `0` (also overrideable with the `$default_splay` internal variable), pivoting around **`origin`** (default `[0, 0]`, the center where that column's first key sits before splay).

- **`padding`**:
  Once a point within a column is determined, `padding` represents the vertical gap between it and the next row.
  Its default value is `u` (also overrideable with the `$default_padding` internal variable).

- **`orient`** / **`shift`** / **`rotate`**:
  The names might be familiar from the anchor section.
  And indeed, they do behave very similarly &ndash; only they are interpreted **cumulatively** within a column.
  The current key `orients` (default = `0`), `shifts` (default = `[0, 0]`), and rotates (default = `0`), and in doing so, not only positions itself, but provides the starting point for the *next* row within the column (to which the above `padding` can be applied).

- **`adjust`**:
  This field is also used to adjust individual points &ndash; but, as opposed to the above trio, it's parsed as an actual anchor, and it applies **independently**, affecting only the current key and not the cumulative column layout.

- **`bind`**:
  Represents the amount of directional "reach" each key has when it tries to bind with its neighbors to form a contiguous shape.
  For a more in-depth explanation, check the [outlines section](./outlines.md).
  The value can be a number (uniform reach in every direction), an array of two numbers (horizontal/vertical reach), or an array of four numbers (top, right, bottom, and left reach, respectively &ndash; similarly to how CSS would assign things).
  The default is no bind (represented by `-1`, to differentiate from `0` length reaches).

- **`autobind`**:
  Enables automatically assigned binding in relevant direction to combine traditional keywells.
  For a more in-depth explanation, check the [outlines section](./outlines.md).
  Its default value is `10` (also overrideable with the `$default_autobind` internal variable).

- **`skip`**:
  This field signals that the current point is just a "helper" and should not be included in the output.
  This can happen when a _real_ point is more easily calculable through a "stepping stone", but then we don't actually want the stepping stone to be a key itself.
  The default is, of course, `false`.

- **`asym`**:
  Determines which side of the keyboard the key should belong to (see [Mirroring](#mirroring)).
  Its default value is `both`.

- **`mirror`**:
  Provides a way to override any key-level attributes for mirrored keys (see [Mirroring](#mirroring)).
  Empty by default.

- **`colrow`**:
  Built-in convenience variable to store a concatenated name of the column and the row, uniquely identifying a key **within a zone**.
  Its value is `{{col.name}}_{{row}}`, built through templating (see below).

- **`name`**:
  The name of the key that identifies it uniquely not just within its zone, but **globally**.
  Its default value is `{{zone.name}}_{{colrow}}`, built through templating (see below).

  :::note
  Single key zones are common helpers for defining and naming interesting points on the board.
  To spare you from having to reference these as `zonename_default_default` (each `default` being the default column or row name, respectively, when nothing is specified), `default` suffices are always trimmed.
  So for single key zones, the name of the key is equivalent to the name of the zone.
  :::

- **`width`** / **`height`**:
  `width` and `height` set the keycap dimensions at each key position (both default to `u - 1`, or `18`, overrideable with `$default_width` and `$default_height`).
  Ergogen uses these dimensions both for the debug `demo` visualization and when building an extended `hull` outline (`what: hull`, where `extend` defaults to `true`), wrapping each referenced key's rotated `width` × `height` rectangle rather than just its center.
  Setting `extend: false` on a `hull` wraps only the key centers instead, ignoring `width`, `height`, and key rotation.
  Other outline shapes like rectangles and circles still use their own explicit dimensions (see the [outlines section](./outlines.md)).

  For example, widening an angled `2u` thumb key grows an extended hull around three keys, while a center-only hull stays fixed:

  ```yaml
  points:
    zones:
      bottom:
      top:
        anchor:
          shift: [0, 20]
      thumb:
        anchor:
          shift: [30, 0]
          rotate: -30
        key:
          width: 2u
  outlines:
    around_keys:
      - what: hull
        points: [bottom, top, thumb]
    around_centers:
      - what: hull
        extend: false
        points: [bottom, top, thumb]
  ```

  With `thumb` at the default `18` × `18` size, `around_keys` spans `x: [-9, 42.294]` and `y: [-12.294, 29]`.
  Widening `thumb` to `2u` (`38`) pushes its rotated corners outward so `around_keys` grows in both axes to `x: [-9, 50.954]` and `y: [-17.294, 29]`, while `around_centers` stays locked to the three centers at `x: [0, 30]` and `y: [0, 20]`.

Other than these, any extra field can be specified, containing any value.
These can become useful later when we want to pass key-specific information to PCB footprints (for example, which nets the current key should belong to).

Basic **templating** is supported to make reusing existing key-level attributes easier.
Anything within double curly braces (`{{` and `}}`) inside a string is interpreted as a reference to, and is replaced by the key-level attribute of the same name.
This is how `{{col.name}}_{{row}}` automatically expands to something like `pinky_home` in the case of `colrow`, or how `{{zone.name}}_{{colrow}}` expands to something like `keywell_pinky_home` in the case of `name`.

For example, a simple one-point config (**1**) produces the full point entry written to `points/points.yaml` under `-d` (shown as JSON in **2**), and specifying custom key-level attributes (**3**) carries straight through into the metadata as well (**4**):

<Tabs>
<TabItem value="config1" label="Simple Config (1)" default>

```yaml
points.zones.matrix:
```

</TabItem>
<TabItem value="metadata2" label="Simple Metadata (2)">

```json
{
  "matrix": {
    "x": 0,
    "y": 0,
    "r": 0,
    "meta": {
      "stagger": 0,
      "spread": 19,
      "splay": 0,
      "origin": [0, 0],
      "orient": 0,
      "shift": [0, 0],
      "rotate": 0,
      "adjust": {},
      "width": 18,
      "height": 18,
      "padding": 19,
      "autobind": 10,
      "skip": false,
      "asym": "both",
      "colrow": "default_default",
      "name": "matrix",
      "zone": {
        "columns": {
          "default": {
            "rows": {},
            "key": {},
            "name": "default"
          }
        },
        "name": "matrix"
      },
      "col": {
        "rows": {},
        "key": {},
        "name": "default"
      },
      "row": "default",
      "bind": [0, 0, 0, 0]
    }
  }
}
```

</TabItem>
<TabItem value="config3" label="Custom Config (3)">

```yaml
points.zones.matrix.key:
  foo: bar
  answer: 42
```

</TabItem>
<TabItem value="metadata4" label="Custom Metadata (4)">

```json
{
  "matrix": {
    "x": 0,
    "y": 0,
    "r": 0,
    "meta": {
      "stagger": 0,
      "spread": 19,
      "splay": 0,
      "origin": [0, 0],
      "orient": 0,
      "shift": [0, 0],
      "rotate": 0,
      "adjust": {},
      "width": 18,
      "height": 18,
      "padding": 19,
      "autobind": 10,
      "skip": false,
      "asym": "both",
      "colrow": "default_default",
      "name": "matrix",
      // highlight-start
      "foo": "bar",
      "answer": 42,
      // highlight-end
      "zone": {
        // highlight-start
        "key": {
          "foo": "bar",
          "answer": 42
        },
        // highlight-end
        "columns": {
          "default": {
            "rows": {},
            "key": {},
            "name": "default"
          }
        },
        "name": "matrix"
      },
      "col": {
        "rows": {},
        "key": {},
        "name": "default"
      },
      "row": "default",
      "bind": [0, 0, 0, 0]
    }
  }
}
```

</TabItem>
</Tabs>


### Layout

Based on the above settings, let's see how Ergogen actually lays out the `matrix` zone of this example config:

<Tabs>
<TabItem value="config" label="Config" default>

```yaml
points.zones.matrix:
  # we skew left a bit by default
  anchor.rotate: 5
  columns:
    pinky:
    ring.key:
      # inter-column splay resets subsequent columns to "upright"
      splay: -5
      stagger: 12
      # hinge at the bottom left corner of the key
      origin: [-u/2, -u/2]
    middle.key.stagger: 5
    index.key.stagger: -6
    inner.key.stagger: -2
  rows:
    bottom:
    home:
    top:
```

</TabItem>
<TabItem value="1" label="1">
<div style={{textAlign: 'center'}}>

![Zone layout - step 1](./assets/layout_1.png)

</div>

**Step 1**: We determine the starting point of the zone based on its `anchor` attribute.
In this case, only a 5° rotation was specified, so our initial mark is at `[0, 0, 5°]`.
This blue point is going to be our running "column anchor", where each column will start building from.
Since `spread` doesn't apply to the first column of any zone, and there's no `stagger` or `splay` given, we can start iterating over the zone's columns.

</TabItem>
<TabItem value="2" label="2">
<div style={{textAlign: 'center'}}>

![Zone layout - step 2](./assets/layout_2.png)

</div>

**Step 2**: To start actually laying out the first ("pinky") column, we copy the current column anchor to a running "row anchor" (marked red).
Note that this is where key-level `orient`/`shift`/`rotate` would take effect, if any were specified.

</TabItem>
<TabItem value="3" label="3">
<div style={{textAlign: 'center'}}>

![Zone layout - step 3](./assets/layout_3.png)

</div>

**Step 3**: When a row anchor is finalized, a key is laid out there &ndash; shown here by 18mm by 18mm squares, representing regular keycaps.
It's worth emphasizing that the keys we're generating here are always defined as the *middle points* of these visualization squares.
They're *not* the squares themselves, as we don't always necessarily want to put rectangles at these locations.

</TabItem>
<TabItem value="4" label="4">
<div style={{textAlign: 'center'}}>

![Zone layout - step 4](./assets/layout_4.png)

</div>

**Step 4**: Now that the first key of the column is fixed, we add `padding` to figure out where the next row should go.

</TabItem><TabItem value="5" label="5">
<div style={{textAlign: 'center'}}>

![Zone layout - step 5](./assets/layout_5.png)

</div>

**Step 5**: And we keep doing this until we run out of rows in the current column &ndash; cumulatively, always adding `padding` (and potential `orient`/`shift`/`rotate` modifiers) to get to the next location.

</TabItem>
<TabItem value="6" label="6">
<div style={{textAlign: 'center'}}>

![Zone layout - step 6](./assets/layout_6.png)

</div>

**Step 6**: Once the current column is done, we move to the next column using the first key of `ring`: its `spread` (default `1u` = `19`) steps horizontally and its `stagger` (`12`) steps vertically along the column's current angle.
Note that the column anchor is still "skewed" at the original 5° rotation.

</TabItem>
<TabItem value="7" label="7">
<div style={{textAlign: 'center'}}>

![Zone layout - step 7](./assets/layout_7.png)

</div>

**Step 7**: After `spread` and `stagger`, Ergogen applies the incoming column's `splay` (`-5°`) cumulatively around its `origin` (`[-u/2, -u/2]`, the bottom-left corner of the `1u` key footprint).
By default, `origin` is `[0, 0]`, so `splay` rotates the column anchor in place without changing its x/y position.
Hinging at the bottom-left corner instead keeps that corner from swinging into the pinky column during the clockwise turn, nudging the ring anchor slightly right and down to `[18.746, 12.818, 0°]` and bringing this column (and the ones after it) back to an upright `0°` heading.

</TabItem>
<TabItem value="8" label="8">
<div style={{textAlign: 'center'}}>

![Zone layout - step 8](./assets/layout_8.png)

</div>

**Step 8**: From this new column anchor, we can repeat the same in-column process we saw before: copy it to a running row anchor, and create the column's relevant rows one by one, leaving `padding` in between stops.

</TabItem>
<TabItem value="9" label="9">
<div style={{textAlign: 'center'}}>

![Zone layout - step 9](./assets/layout_9.png)

</div>

**Step 9**: And now steps 6-7-8, again.
We create the new column anchor by `spread`ing/`stagger`ing/`splay`ing the old one, and lay out the next column, row by row.

</TabItem>
<TabItem value="10" label="10">
<div style={{textAlign: 'center'}}>

![Zone layout - step 10](./assets/layout_10.png)

</div>

**Step 10**: Same old, same old, only now the `stagger` value is negative.

</TabItem>
<TabItem value="11" label="11">
<div style={{textAlign: 'center'}}>

![Zone layout - step 11](./assets/layout_11.png)

</div>

**Step 11**: Once more for the `inner` column (`stagger: -2`), and we're done with this zone. That gives 15 keys in all, from `matrix_pinky_bottom` (`[0, 0, 5°]`) across the upright `ring`, `middle`, `index`, and `inner` columns (`[75.746, 9.818, 0°]` at `matrix_inner_bottom`).

</TabItem>
</Tabs>

Once `matrix` is in place, we can anchor a `thumbfan` zone directly to `matrix_inner_bottom` (`[75.746, 9.818, 0°]`).
Append `points.zones.thumbfan` right below the `matrix` block above to add three thumb keys (`thumbfan_near`, `thumbfan_home`, and `thumbfan_far`) on an arc with a `65` mm radius around a shared pivot.
Because `thumbfan` omits `rows`, each column gets one `default` row and Ergogen trims `_default` from the key names.

<Tabs>
<TabItem value="config" label="Config" default>

```yaml
points.zones.thumbfan:
  # place the first thumb key relative to matrix_inner_bottom
  anchor:
    ref: matrix_inner_bottom
    shift: [-7, -20]
  key:
    # hold the column anchor still so splayed columns share one pivot
    spread: 0
    origin: [0, -65]
  columns:
    near:
    home.key.splay: -20
    far.key.splay: -20
```

</TabItem>
<TabItem value="1" label="1">
<div style={{textAlign: 'center'}}>

![Thumbfan layout step 1: zone anchor shifted from matrix_inner_bottom](./assets/thumbfan_1.png)

</div>

**Step 1**: Ergogen resolves `anchor` from `matrix_inner_bottom` (`[75.746, 9.818, 0°]`, marked green) and shifts `[-7, -20]` in its upright frame, landing the zone's blue column anchor at `[68.746, -10.182, 0°]`.

</TabItem>
<TabItem value="2" label="2">
<div style={{textAlign: 'center'}}>

![Thumbfan layout step 2: first thumb key thumbfan_near and shared pivot origin](./assets/thumbfan_2.png)

</div>

**Step 2**: The first column (`near`) has no `splay`, so Ergogen places `thumbfan_near` upright at `[68.746, -10.182, 0°]`. With `spread: 0` inherited across the zone, the unrotated column anchor stays here for the next columns, which puts their `origin: [0, -65]` pivot directly below at `[68.746, -75.182]` (green ring).

</TabItem>
<TabItem value="3" label="3">
<div style={{textAlign: 'center'}}>

![Thumbfan layout step 3: second column thumbfan_home splayed minus 20 degrees around the shared pivot](./assets/thumbfan_3.png)

</div>

**Step 3**: Moving to `home`, `spread: 0` leaves the unrotated column anchor at `[68.746, -10.182]`, and `splay: -20` swings it `20°` clockwise around `[68.746, -75.182]`. That places `thumbfan_home` at `[90.977, -14.102, -20°]`, still `65` mm from the pivot and `22.574` mm from `thumbfan_near`.

</TabItem>
<TabItem value="4" label="4">
<div style={{textAlign: 'center'}}>

![Thumbfan layout step 4: third column thumbfan_far with cumulative minus 40 degree splay around the same pivot](./assets/thumbfan_4.png)

</div>

**Step 4**: For `far`, `spread: 0` again starts from `[68.746, -10.182]`, so its `origin: [0, -65]` lands on the exact same pivot `[68.746, -75.182]` even after `home`'s rotation is applied. Applying `splay: -20` cumulatively turns `far` another `20°` clockwise to `[110.527, -25.389, -40°]`, completing an `18`-key layout (15 matrix keys plus `thumbfan_near` at `0°`, `thumbfan_home` at `-20°`, and `thumbfan_far` at `-40°`).

</TabItem>
</Tabs>

### Examples

<details><summary>Choc spacing</summary>
<p>

Ergogen defaults to `19` mm square MX spacing (`u`), while Kailh Choc switches sit closer together at `18` mm across and `17` mm up.
Instead of typing those dimensions everywhere, we can reuse the built-in [`cx` and `cy`](./units.md) units in a zone's `key` block so every column and row in `matrix` inherits them:

```yaml
points:
  zones:
    matrix:
      key:
        spread: cx
        padding: cy
      columns:
        pinky:
        ring:
        middle:
      rows:
        bottom:
        home:
        top:
```

Running this upright variant puts `matrix_pinky_bottom` at `[0, 0, 0°]`, `matrix_ring_bottom` `18` mm across at `[18, 0, 0°]`, and `matrix_pinky_home` `17` mm up at `[0, 17, 0°]` (continuing to `matrix_middle_top` at `[36, 34, 0°]`).
To apply Choc pitch across every zone at once, move `spread` and `padding` up to `points.key` or override `$default_spread: cx` and `$default_padding: cy` under [`units`](./units.md).
`width` and `height` still default to `u - 1` (`18` mm), so override those too (or `$default_width` and `$default_height` under `units`) if you want debug `demo` previews or extended `hull` outlines to match Choc keycap sizes.

</p>
</details>

<details><summary>Row overrides</summary>
<p>

Columns inherit the zone's `rows` block by default, and any column can customize its own `rows` to drop an inherited row with `$unset` or append an extra one.
Because `rows.<row_name>` is already a key-level block (no `.key` wrapper), `$unset` goes right on the row entry, as on `pinky` below:

```yaml
points:
  zones:
    matrix:
      columns:
        pinky.rows.top: $unset
        ring:
        middle.rows.num:
      rows:
        bottom:
        home:
        top:
```

In `points/points.yaml`, `matrix_pinky_top` is absent (leaving `matrix_pinky_bottom` at `[0, 0, 0°]` and `matrix_pinky_home` at `[0, 19, 0°]`), while `matrix_ring_top` stays present at `[19, 38, 0°]`.
`middle` keeps all three inherited rows and appends `matrix_middle_num` above `top` at `[38, 57, 0°]`.
Write `$unset` rather than leaving the row empty or `null`, since empty row entries stay active and inherit zone defaults (the same way `middle.rows.num:` adds a new row).
If you unset the first row (`bottom`) instead of `top`, Ergogen starts the column at `home`, so add a vertical `shift` on `home` (or `stagger` if it's the last column) to keep it aligned with neighboring home keys.

</p>
</details>

<details><summary>Column arcs</summary>
<p>

To arrange columns along a true circular arc rather than hinging each column around its own corner, set `spread: 0` and a zone-level `origin: [0, -radius]`, then apply the same `splay` to each subsequent column.
Because `spread: 0` keeps every column's unrotated anchor at the first key's center, each column's `origin` maps to the exact same world pivot, so every key stays `radius` mm from that point with equal center-to-center chord spacing.

The complete `matrix` + `thumbfan` config below reuses the finished walkthrough from [Layout](#layout).
Running it puts `thumbfan_near` at `[68.746, -10.182, 0°]`, `thumbfan_home` at `[90.977, -14.102, -20°]`, and `thumbfan_far` at `[110.527, -25.389, -40°]`, all `65` mm from the shared pivot at `[68.746, -75.182]` (`22.574` mm between neighboring centers).
Setting both `splay` values to `0` gives all three thumb keys the same `0°` heading and collapses them onto `[68.746, -10.182, 0°]`, confirming that the spacing comes purely from pivoting `splay` around `origin`.

<Tabs>
<TabItem value="config" label="Config" default>

```yaml
points:
  zones:
    matrix:
      # we skew left a bit by default
      anchor.rotate: 5
      columns:
        pinky:
        ring.key:
          # inter-column splay resets subsequent columns to "upright"
          splay: -5
          stagger: 12
          # hinge at the bottom left corner of the key
          origin: [-u/2, -u/2]
        middle.key.stagger: 5
        index.key.stagger: -6
        inner.key.stagger: -2
      rows:
        bottom:
        home:
        top:
    thumbfan:
      anchor:
        ref: matrix_inner_bottom
        shift: [-7, -20]
      key:
        spread: 0
        origin: [0, -65]
      columns:
        near:
        home.key.splay: -20
        far.key.splay: -20
```

</TabItem>
<TabItem value="visualization" label="Visualization">
<div style={{textAlign: 'center'}}>

![Column arc thumbfan showing three thumb keys spaced along a 65 mm radius around one shared pivot](./assets/thumbfan_4.png)

</div>
</TabItem>
</Tabs>

</p>
</details>

<br />





























## Adjustments

Once we're done with zone-specific definitions, we can adjust the individual zones as a whole, or even all the zones collectively.
The corresponding config sections look something like this:

```yaml
points:
  zones:
    zone_name:
      rotate: <number> # zone-level rotation
      mirror: <axis> # zone-level mirror
  rotate: <number> # global rotation
  mirror: <axis> # global mirror
```



### Rotation

In this context, `rotate` can apply an angle to all relevant points, most often used to simulate the inter-half angle of one-piece boards.
If specified at the zone level, it applies to the points of that zone only &ndash; if specified globally, it applies to all points.

The origin of the rotation is always assumed to be `[0, 0]`.
This doesn't matter for global rotations, but should be considered for zone-level ones.



### Mirroring

At this stage, all "original" points are declared and positioned.
And since the default direction in Ergogen is left-to-right, this usually means the left side of the board.
But there's usually two sides to a board, so to save us the work of replicating everything on the right, Ergogen offers a way to mirror "source" points automatically along an axis.

If the `mirror` field is a number, it will be used as the x coordinate of the axis to mirror along.
Otherwise, it's going to be treated as an anchor with an additional `distance` field, where the anchor defines an arbitrary reference point and `distance` defines how far away it should be from its eventual mirror image.

As with rotation, mirroring can be applied to individual zones, or all of them simultaneously at the end, depending on which of the above two `mirror` declarations we use.

:::caution
The `mirror` field can have different meanings depending on its location in the config.
As we just saw, `points.mirror` and `points.zones.<zone_name>.mirror` are for declaring what points should be mirrored to the other side and along what axis.
These are not to be confused with the key-level `mirror` attribute (appearing at any of the 6 levels we've discussed for [inheritance](#inheritance)), which provides a way to override any other key-level attribute for mirrored versions of points.
:::

Now if our design is symmetric, we're done.
Otherwise, we need to use the `asym` key-level attribute to indicate which side any given point should appear on.
If it's set as `source`, mirroring will simply skip this key, as it should only be present on the source side, as it was declared.
If the `asym` field is set as `clone`, mirroring will "move" the point instead of copying it, because it should only appear on the mirrored side.
The default value of `both` assumes symmetry &ndash; so the given point should appear on both sides of the board.

:::tip
The `source`/`clone` pair was chosen to replace the old `left`/`right` as the canonical options for the `asym` field so as not to make any hardcoded assumptions about the spatial relationships between original and mirrored positions.
But as aliases, `origin`/`image`, `base`/`derived`, `primary`/`seconday` and even the old `left`/`right` pairs are also supported, so feel free to use whichever makes most sense to you.
:::

And this concludes point definitions.
This should be generic enough to describe any ergo layout, yet hopefully easy enough so that you'll appreciate not having to work in raw CAD.






### Examples

<details><summary>Zone-level adjustment</summary>
<p>

Setting `rotate` on one zone turns only that zone's keys around `[0, 0]`, leaving any other zones in place.
In a unibody split, we can tilt a compact `matrix` clockwise by `15°` while keeping an upright `encoder` to its left:

```yaml
points:
  zones:
    matrix:
      rotate: -15
      columns:
        pinky:
        ring:
      rows:
        bottom:
        home:
    encoder:
      anchor.shift: [-25, 0]
```

Before `rotate: -15` runs, `matrix_pinky_bottom` sits at `[0, 0, 0°]` and `matrix_ring_bottom` sits at `[19, 0, 0°]` (with `matrix_pinky_home` at `[0, 19, 0°]` and `matrix_ring_home` at `[19, 19, 0°]`).
Because zone-level `rotate` always pivots around `[0, 0]`, `matrix_pinky_bottom` keeps its center at `[0, 0]` and only turns its heading to `[0, 0, -15°]`.
Every off-origin key in `matrix` swings around `[0, 0]` and turns by `-15°`, moving `matrix_ring_bottom` to `[18.353, -4.918, -15°]`, `matrix_pinky_home` to `[4.918, 18.353, -15°]`, and `matrix_ring_home` to `[23.27, 13.435, -15°]`.
Because `rotate` is scoped to `matrix`, `encoder` stays untouched at `[-25, 0, 0°]`.
Zone-level `mirror` works the same way: it mirrors only that zone's points right away and marks them as already mirrored so a later global `points.mirror` skips them.

</p>
</details>

<details><summary>Post-adjustment zones</summary>
<p>

Ergogen applies a zone's own `rotate` and `mirror` as soon as that zone finishes, before evaluating any zones declared after it.
That means a later zone referencing an earlier rotated zone sees its rotated positions and headings.
Here `thumb` copies `matrix_ring_bottom`'s `[x, y]` position with `affect: [x, y]` (keeping its heading upright at `0°`) and shifts straight down `19` mm:

```yaml
points:
  zones:
    matrix:
      rotate: -15
      columns:
        pinky:
        ring:
      rows:
        bottom:
        home:
    thumb:
      anchor:
        ref: matrix_ring_bottom
        affect: [x, y]
      key:
        shift: [0, -19]
```

`matrix` lays out `matrix_ring_bottom` at `[19, 0, 0°]` and immediately rotates it around `[0, 0]` to `[18.353, -4.918, -15°]`.
When `thumb` runs next, it reads that rotated center `[18.353, -4.918]`, drops the `-15°` heading, and shifts `19` mm straight down to land upright at `[18.353, -23.918, 0°]`.

Move `rotate: -15` up to `points.rotate` instead, and Ergogen waits until every zone is placed before rotating all points together:

```yaml
points:
  rotate: -15
  zones:
    matrix:
      columns:
        pinky:
        ring:
      rows:
        bottom:
        home:
    thumb:
      anchor:
        ref: matrix_ring_bottom
        affect: [x, y]
      key:
        shift: [0, -19]
```

Before global rotation runs, `matrix_ring_bottom` is at `[19, 0, 0°]` and `thumb` lands straight beneath it at `[19, -19, 0°]`.
Global `points.rotate: -15` then rotates both zones around `[0, 0]`: `matrix_ring_bottom` still ends up at `[18.353, -4.918, -15°]`, while `thumb` swings to `[13.435, -23.27, -15°]`, changing both its center and its heading.
The same ordering applies to zone-level `mirror`: mirroring `matrix` at the zone level lets a later zone reference `mirror_` points (for example, averaging a left key and its mirrored twin to place a centered controller), whereas global `points.mirror` hasn't created those clones yet when later zones resolve their anchors.

</p>
</details>

<details><summary>Asymmetry</summary>
<p>

Most split halves share the bulk of their keys while differing on a few outer modifiers or labels.
We can mix `asym: source` (left only), `asym: clone` (mirrored side only), and the default `asym: both` (paired on both sides) in the same zone, and use a key-level `mirror` block to override metadata on a mirrored key:

```yaml
points:
  mirror:
    ref: matrix_ring_bottom
    distance: 2u
  zones:
    matrix:
      columns:
        pinky:
          rows:
            bottom.asym: source
            home.asym: clone
        ring:
          rows:
            home:
              label: Tab
              mirror.label: Bksp
      rows:
        bottom:
        home:
```

`matrix_ring_bottom` sits at `x = 19`, so `distance: 2u` (`38` mm) places the mirror axis halfway across the gap at `x = 38`.
Running this config produces six points in `points/points.yaml`, all facing `0°`:

- `matrix_pinky_bottom` at `[0, 0, 0°]` (`asym: source` skips mirroring, so no `mirror_matrix_pinky_bottom` is created).
- `mirror_matrix_pinky_home` at `[76, 19, 0°]` (`asym: clone` creates the clone and marks the original `matrix_pinky_home` with `skip: true`, so only the mirrored key remains).
- `matrix_ring_bottom` at `[19, 0, 0°]` and `mirror_matrix_ring_bottom` at `[57, 0, 0°]` (default `asym: both` keeps the pair).
- `matrix_ring_home` at `[19, 19, 0°]` with `meta.label: Tab`, and `mirror_matrix_ring_home` at `[57, 19, 0°]` where the key-level `mirror.label` override changes `meta.label` to `Bksp`.

Ergogen always keeps its own `mirror_` prefix on `meta.name` and `meta.colrow` (and sets `meta.mirrored: true`), while any other key-level metadata field (like `label` here, or a PCB `column_net`) picks up the override on the clone without changing the source.

</p>
</details>
