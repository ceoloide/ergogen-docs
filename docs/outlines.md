---
sidebar_position: 6
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Outlines

## Overview

<div style={{textAlign: 'center'}}>

![Points bound into a solid perimeter and cut into a switch plate](./assets/outlines_overview.png)

</div>

Once the raw points are available, we often want to turn them into solid, continuous outlines.
We do this by selecting an arbitrary subset of points and placing shapes there to form a part, and then use boolean operations (i.e., addition, subtraction, or intersection) to combine parts into a final outline to export.
We'll get back to how an individual part looks soon &ndash; but first, we need to get familiar with binding and filtering.

## Binding

While the points are enough to place properly positioned and rotated shapes (most commonly, rectangles, representing the keys of the board), these usually won't combine into a contiguous shape since there won't be any overlap.
So the first part of outline generation is thinking about "binding", where we can make the individual switch holes reach out towards (or, _bind_ to) each other.
Think of this as a kind of "neighbor declaration", telling Ergogen which directions to grow towards (and by how much) to reach the next-door point.

Of course, overlap could be achieved by placing larger shapes at each of the points, causing them to overlap by default, but since everything is placed by its center point, these larger shapes would result in larger outside margins as well.
With bind, we can declare the selective directions in which to grow the shapes placed, so that their final combination can become contiguous, yet with as little (or as much) margin as we might want.

### Explicit

The fully customizable way to add binding to points is through the key-level attribute `bind`:

```yaml
bind: num | [num_x, num_y] | [num_t, num_r, num_b, num_l] # defer to autobind by default
```

Because `bind` is a key-level attribute, we declare it inside `points` and it follows the same zone, column, and row inheritance as any other key setting.
All three forms expand to four sides in `[top, right, bottom, left]` order:

- A single number `num` grows all four sides equally (`[num, num, num, num]`).
- A two-value array `[num_x, num_y]` is **horizontal-first**: `num_x` applies to right and left, and `num_y` applies to top and bottom (`[num_y, num_x, num_y, num_x]`). This matches Ergogen's `[x, y]` convention, which is the opposite of CSS two-value shorthand (where vertical comes first).
- A four-value array `[num_t, num_r, num_b, num_l]` follows clockwise top, right, bottom, left order like CSS. (Three-value arrays aren't accepted.)

On mirrored points, Ergogen automatically swaps left and right bind values so both halves stay symmetric.

Two `14` mm tiles on `19` mm centers leave a `5` mm gap. Swap the bind values to see which direction grows:

```yaml
points:
  zones:
    horiz:
      key.bind: [6, 0]
      columns:
        left:
        right:
    vert:
      anchor.shift: [0, 40]
      key.bind: [0, 6]
      columns:
        left:
        right:
outlines:
  horizontal_bind:
    - what: rectangle
      where: /^horiz_/
      size: 14
      bound: true
  vertical_bind:
    - what: rectangle
      where: /^vert_/
      size: 14
      bound: true
```

In `horizontal_bind`, `bind: [6, 0]` expands to `[0, 6, 0, 6]`: both tiles grow `6` mm left and right, closing the `5` mm horizontal gap into one `45 × 14` mm loop (`x: [-13, 32]`, `y: [-7, 7]`) while leaving the height untouched.
In `vertical_bind`, `bind: [0, 6]` expands to `[6, 0, 6, 0]`: both tiles grow `6` mm up and down (`y: [27, 53]`) while the `5` mm horizontal gap stays open, leaving two separate `14 × 26` mm loops.

:::tip
Don't recall seeing `bind` in the [Keys](./points.md#keys) section, where supposedly all key-level attributes were listed?
That's because those were only the ones with meaning to the layout system.
Apart from those, *anything* can be declared as a key-level attribute, and some might gain meaning in later stages, like `bind` did just now.
:::

### Automatic

To spare us from writing `bind` arrays on every column and row, Ergogen offers an `autobind` key-level attribute as well.
Its value is a single number (`10` by default, from `$default_autobind`).
Within each zone (and separately within mirrored halves), Ergogen inspects each column's vertical span and its neighboring columns: a key binds up or down toward other keys in its own column, and left or right toward an adjacent column whenever its `y` coordinate lies inside that neighbor column's `[min, max]` vertical range.
Exterior edges that don't face another key in the same zone stay `0`.

In most layouts, we only need to turn binding on for the outline part (`bound: true`, see [below](#common-attributes)), or raise `autobind` once if `10` mm isn't enough to cross a wide gap.
Setting `autobind: 0` turns automatic binding off for those points, and any explicit `bind` overrides autobind whenever we need manual control (such as bridging across separate zones).

### Examples

<details><summary>Explicit bind</summary>
<p>

Suppose we have two neighboring keys at `pair_left` (`[0, 0]`) and `pair_right` (`[19, 0]`), spaced by the default `u = 19` mm.
With `size: 14`, the two squares sit `5` mm apart (`x: [-7, 7]` and `x: [12, 26]`).
We can compare three ways to handle that gap in one config:

- `unbound` leaves `bound` off and exports two separate `14 × 14` mm loops spanning `33 × 14` mm overall (`x: [-7, 26]`, `y: [-7, 7]`).
- `bound` enables `bound: true` with a one-sided inward `bind: [0, 6, 0, 0]` on `pair_left` (`top: 0`, `right: 6`, `bottom: 0`, `left: 0`) and `bind: 0` on `pair_right`. Only `pair_left`'s right side extends `6` mm inward to `x = 13` (overlapping `pair_right` by `1` mm), closing the `5` mm gap into one `33 × 14` mm loop while keeping the opposite outer edge fixed at `x = -7` (and the top, bottom, and right outer edges unchanged too).
- `oversized` closes the same gap without binding by enlarging both squares to `size: 20` (`x: [-10, 10]` and `x: [9, 29]`, matching the `1` mm overlap). That produces one loop, but pushes every outer edge out by `3` mm to `39 × 20` mm (`x: [-10, 29]`, `y: [-10, 10]`).

Check the Visualization tab to see the green `x = -7` reference line across all three panels: `bound` holds the outer margin steady while `oversized` grows outward to `x = -10`.

<Tabs>
<TabItem value="config" label="Config" default>

```yaml
points:
  zones:
    pair:
      columns:
        left.key.bind: [0, 6, 0, 0] # [top, right, bottom, left]
        right.key.bind: 0
outlines:
  unbound:
    - what: rectangle
      where: true
      size: 14
  bound:
    - what: rectangle
      where: true
      size: 14
      bound: true
  oversized:
    - what: rectangle
      where: true
      size: 20
```

</TabItem>
<TabItem value="visualization" label="Visualization">
<div style={{textAlign: 'center'}}>

![Comparison of unbound tiles, one-sided inward explicit bind labeled top/right/bottom/left, and oversized tiles](./assets/outlines_bind_explicit.png)

</div>
</TabItem>
</Tabs>

</p>
</details>

<details><summary>Autobind</summary>
<p>

Running the same `14` mm tiles without any manual `bind` declarations shows how Ergogen picks inward directions automatically, and when we need to bump `autobind`:

- `pair_auto` uses the same two columns at `[0, 0]` and `[19, 0]` as the explicit example above. Default `autobind: 10` computes `[0, 10, 0, 0]` on `pair_left` and `[0, 0, 0, 10]` on `pair_right`, closing the `5` mm gap into the exact same `33 × 14` mm exterior bounds (`x: [-7, 26]`, `y: [-7, 7]`) with zero manual `bind` lines.
- `staggered_auto` adds a second row and lifts the right column by `stagger: 6` (`left` spans `y: [0, 19]`, `right` spans `y: [6, 25]`). Ergogen binds `left_bottom` up only (`[10, 0, 0, 0]`, since `y = 0` is below the right column), `left_top` right and down (`[0, 10, 10, 0]`), `right_bottom` up and left (`[10, 0, 0, 10]`), and `right_top` down only (`[0, 0, 10, 0]`). All four tiles merge into one stepped `33 × 39` mm loop (`x: [53, 86]`, `y: [-7, 32]`) whose outer corners stay flush.
- `wide_default` and `wide_bridged` widen the spacing to `spread: 36` (a `22` mm gap between `14` mm tiles). With default `autobind: 10`, each side reaches `10` mm inward (`x: [-7, 17]` and `x: [19, 43]`), leaving a `2` mm split (`2` loops). Raising `autobind: 12` gives `24` mm of total reach across the gap, closing `wide_bridged` into one `50 × 14` mm loop (`x: [-7, 43]`, `y: [68, 82]`) with the same outer edges.

<Tabs>
<TabItem value="config" label="Config" default>

```yaml
points:
  zones:
    pair:
      columns:
        left:
        right:
    staggered:
      anchor.shift: [60, 0]
      columns:
        left:
        right.key.stagger: 6
      rows:
        bottom:
        top:
    wide_default:
      anchor.shift: [0, 50]
      key.spread: 36
      columns:
        left:
        right:
    wide_bridged:
      anchor.shift: [0, 75]
      key:
        spread: 36
        autobind: 12
      columns:
        left:
        right:
outlines:
  pair_auto:
    - what: rectangle
      where: /^pair_/
      size: 14
      bound: true
  staggered_auto:
    - what: rectangle
      where: /^staggered_/
      size: 14
      bound: true
  wide_default:
    - what: rectangle
      where: /^wide_default_/
      size: 14
      bound: true
  wide_bridged:
    - what: rectangle
      where: /^wide_bridged_/
      size: 14
      bound: true
```

</TabItem>
<TabItem value="visualization" label="Visualization">
<div style={{textAlign: 'center'}}>

![Autobind on a two-key pair, a staggered 2x2 grid keeping outer corners flush, and a wide 36 mm spread bridged by raising autobind to 12](./assets/outlines_bind_autobind.png)

</div>
</TabItem>
</Tabs>

</p>
</details>

## Filtering

Filtering is how Ergogen decides which points to use when placing the shape we're currently placing.
After all, the points section might contain lots of zones, multiple *kinds* of points, helpers for mounting holes or one-off PCB footprints, etc.
So being able to easily select a subset of these points can come in handy.

### Basics

First up, let's see what a filter means depending on what datatype we use when declaring it:

- **`undefined`**: if left empty, a filter produces the default `[0, 0, 0°]` origin point.

- **boolean**: if the filter is `true`, all points are used; if it's `false`, no points are used.

- **string**: represents a single/simple filter &ndash; the workings of which we'll discuss in a second.

- **object**, or **array that contains an object** somewhere: will be parsed as an [anchor](./points.md#anchors), returning the single resulting point.

  :::note
  Although there can be valid anchor declarations that are neither objects, nor arrays containing an object at any depth, these are not supported where filters are expected because Ergogen would have no way to decide what it's looking at.
  Remember, however, that every anchor **can** be represented in full object form &ndash; any other representation is just a shorthand for convenience.
  :::

- **array containing no objects** at any depth: complex filter, see [Advanced usage](#advanced-usage).

So the undefined and boolean cases are easy, objects just redirect to anchors, and arrays are more advanced.
What about strings, then?

At their simplest, strings just compare the given value against the name of each key and check for straight equality.
Since names are unique, this makes it easy to single out a point, but nothing more. How do we get "real" subsets?

Enter the `tags` key-level attribute.
It can be either an array (containing string tags, or "labels" that should apply to the given point), or an object (in which case the keys from its key/value pairs count).
Arrays are probably more readable, while objects might be more easily extendable via inheritance or preprocessing.
Use whichever form makes sense.

:::tip
`tags` is yet another key-level attribute that gains meaning during outlining only, like `bind` did above.
:::

By default, string filters consider not only the name of each key but their tags, too.
And combining their basic exact matching behavior with a non-unique field leads to easy subset selection. Yay!

But wait, there's more!
If the string is surrounded by `/`s (slashes), it's interpreted as a regex, and exact matching changes to pattern matching.
So we might not even *need* tags for, say, differentiating zones because we know that key names by default are formatted as `zone_column_row` so we can just say something like `/^matrix_.*/` to filter any key whose name starts with the substring `matrix_`.
The usual regex flags are also supported if specified after the trailing slash, so feel free to use case-insensitive, multiline, or even unicode expressions should the need arise.

Finally, if it would be easier to select what we **don't** want instead of what we **do** want, filters support negation if prefixed by a `-` (minus).
So while saying `matrix_pinky_home` select only that one key, `-matrix_pinky_home` selects everything *except* that key.
This also works with both tags and regexes, of course, so `-alpha` selects everything that isn't tagged with `alpha` (assuming the existence of an alpha tag), and `-/pinky/` selects keys where the "pinky" substring *isn't* found anywhere within the name or any of its tags.



### Advanced usage

Every single filter actually consists of three components:

1. **which** key-level attributes to check against,
2. **how** to check against them, and
3. **what** value to check against them.

So far, we've only used the third component, as the **which** part was always the default `name` and `tags`, while the **how** part was interpreted as the special "similarity" operator, handling both exact matches and regexes.
But what if we want to check against some other key-level attribute; or check in a different way?

Enter full form filters.
In the background, writing `something` gets translated as `meta.name,meta.tags ~ something`, where `meta` is each key's metadata containing all key-level attributes (see [Keys](./points.md#keys)) and `~` is the similarity operator.
So if we want to check against something else (say, we declared our own `foobar` field among the other key-level attributes), then we can simply say `meta.foobar ~ something`.
As for operators, only similarity (`~`) is implemented for now, but others (such as mathematical relations) will be added in the future.

For even more advanced usage, we can combine simple filters with AND/OR logical relations into complex filters using arrays.
Odd levels of array nesting represent OR, while even levels represent AND.
So, for example, writing `[something, other]` would mean that all points are returned where either `something` **OR** `other` matches the name/tags, while `[[something, other]]` would only return points where both `something` **AND** `other` matches (note the double arrays in the latter case).

### Examples

All five examples below share one six-key layout: a 2 × 2 `matrix` zone using object-form `tags` (so row overrides inherit `alpha: true` cleanly) and a two-key `thumb` zone using array-form `tags`, plus a custom `switch` metadata field (`mx` vs. `choc`).
To test any example below, copy this `points` block once, append the example's `outlines` block, and run Ergogen with `-d`. Each outline places a circle of radius `2` mm on every matched key so you can verify the circle centers against `points/points.yaml`.

```yaml
points:
  zones:
    matrix:
      key:
        tags:
          alpha: true
        switch: mx
      columns:
        pinky:
          rows.bottom.tags.mod: true
        index:
          rows.home.tags.homing: true
      rows:
        bottom:
        home:
    thumb:
      anchor.shift: [19, -22]
      key:
        tags: [thumb]
        switch: choc
      columns:
        inner:
        outer:
          key.tags: [thumb, mod]
```

Running this layout produces six keys in `points/points.yaml`:

| Point | Center | `tags` | `switch` |
| --- | --- | --- | --- |
| `matrix_pinky_bottom` | `[0, 0]` | `{ alpha: true, mod: true }` | `mx` |
| `matrix_pinky_home` | `[0, 19]` | `{ alpha: true }` | `mx` |
| `matrix_index_bottom` | `[19, 0]` | `{ alpha: true }` | `mx` |
| `matrix_index_home` | `[19, 19]` | `{ alpha: true, homing: true }` | `mx` |
| `thumb_inner` | `[19, -22]` | `[thumb]` | `choc` |
| `thumb_outer` | `[38, -22]` | `[thumb, mod]` | `choc` |

<details><summary>Tags</summary>
<p>

Append these outlines to the shared `points` block to select subsets by exact tag name.
Ergogen checks object tag keys (`matrix`) and array tag entries (`thumb`) the same way, so one tag filter can span both zones:

```yaml
outlines:
  alpha_keys:
    - what: circle
      where: alpha
      radius: 2
  thumb_keys:
    - what: circle
      where: thumb
      radius: 2
  mod_keys:
    - what: circle
      where: mod
      radius: 2
```

- `alpha` (`alpha_keys`): `matrix_pinky_bottom`, `matrix_pinky_home`, `matrix_index_bottom`, `matrix_index_home`
- `thumb` (`thumb_keys`): `thumb_inner`, `thumb_outer`
- `mod` (`mod_keys`): `matrix_pinky_bottom`, `thumb_outer` (matches the object key `mod: true` on `matrix` and the array entry `mod` on `thumb`)

</p>
</details>

<details><summary>Regexes</summary>
<p>

Use `/pattern/flags` in `where` to match patterns across both `meta.name` and `meta.tags`.
Adding this `outlines` block to the shared `points` layout tests a zone prefix, a case-insensitive suffix, and a tag alternation:

```yaml
outlines:
  matrix_keys:
    - what: circle
      where: /^matrix_/
      radius: 2
  home_row:
    - what: circle
      where: /_HOME$/i
      radius: 2
  special_tags:
    - what: circle
      where: /mod|homing/
      radius: 2
```

- `/^matrix_/` (`matrix_keys`): `matrix_pinky_bottom`, `matrix_pinky_home`, `matrix_index_bottom`, `matrix_index_home`
- `/_HOME$/i` (`home_row`): `matrix_pinky_home`, `matrix_index_home` (case-insensitive `/i` flag)
- `/mod|homing/` (`special_tags`): `matrix_pinky_bottom`, `matrix_index_home`, `thumb_outer`

</p>
</details>

<details><summary>Negation</summary>
<p>

Prefix an exact name, tag, or regex with `-` to exclude matches.
With these outlines appended to the shared `points` block, Ergogen keeps a point only when none of its searched fields (`meta.name` or `meta.tags`) match:

```yaml
outlines:
  except_bottom_pinky:
    - what: circle
      where: -matrix_pinky_bottom
      radius: 2
  non_mods:
    - what: circle
      where: -mod
      radius: 2
  non_pinky:
    - what: circle
      where: -/pinky/
      radius: 2
```

- `-matrix_pinky_bottom` (`except_bottom_pinky`): `matrix_pinky_home`, `matrix_index_bottom`, `matrix_index_home`, `thumb_inner`, `thumb_outer`
- `-mod` (`non_mods`): `matrix_pinky_home`, `matrix_index_bottom`, `matrix_index_home`, `thumb_inner`
- `-/pinky/` (`non_pinky`): `matrix_index_bottom`, `matrix_index_home`, `thumb_inner`, `thumb_outer`

</p>
</details>

<details><summary>Full filters</summary>
<p>

Write `<fields> ~ <value>` to target explicit `meta.*` attributes instead of the default `meta.name,meta.tags`.
Pairing this `outlines` block with the shared `points` layout queries our custom `meta.switch` field, restricts a regex to `meta.tags`, and searches two comma-separated fields at once (with no spaces around the comma):

```yaml
outlines:
  choc_switches:
    - what: circle
      where: meta.switch ~ choc
      radius: 2
  mx_switches:
    - what: circle
      where: meta.switch ~ -choc
      radius: 2
  homing_tag_only:
    - what: circle
      where: meta.tags ~ /hom/
      radius: 2
  choc_or_homing:
    - what: circle
      where: meta.switch,meta.tags ~ /choc|homing/
      radius: 2
```

- `meta.switch ~ choc` (`choc_switches`): `thumb_inner`, `thumb_outer` (queries the custom `switch` field)
- `meta.switch ~ -choc` (`mx_switches`): `matrix_pinky_bottom`, `matrix_pinky_home`, `matrix_index_bottom`, `matrix_index_home` (negation goes right after `~`)
- `meta.tags ~ /hom/` (`homing_tag_only`): `matrix_index_home` (skips `matrix_pinky_home`, whose name contains `hom` but whose `tags` do not)
- `meta.switch,meta.tags ~ /choc|homing/` (`choc_or_homing`): `matrix_index_home`, `thumb_inner`, `thumb_outer`

</p>
</details>

<details><summary>Combination</summary>
<p>

Nest filter strings in arrays to combine conditions: odd levels (starting at the top level) act as OR, and even levels act as AND.
Append these outlines to the shared `points` block to compare OR against AND on `alpha` and `mod`, then nest an OR inside an AND:

```yaml
outlines:
  alpha_or_mod:
    - what: circle
      where: [alpha, mod]
      radius: 2
  alpha_and_mod:
    - what: circle
      where: [[alpha, mod]]
      radius: 2
  alpha_special:
    - what: circle
      where: [[[homing, mod], alpha]]
      radius: 2
```

- `[alpha, mod]` (`alpha_or_mod`, OR): `matrix_pinky_bottom`, `matrix_pinky_home`, `matrix_index_bottom`, `matrix_index_home`, `thumb_outer` (includes keys matching only `alpha` or only `mod`)
- `[[alpha, mod]]` (`alpha_and_mod`, AND): `matrix_pinky_bottom` (keeps only the key matching both `alpha` and `mod`)
- `[[[homing, mod], alpha]]` (`alpha_special`, `(homing OR mod) AND alpha`): `matrix_pinky_bottom`, `matrix_index_home` (drops `thumb_outer`, which has `mod` but not `alpha`)

</p>
</details>

## Parts

With this, we can finally move on to the outlines themselves.
The relevant section in the config will look something like this:

<Tabs>
<TabItem value="array" label="Array notation" default>

```yaml
outlines:
  <outline_name>:
    - <part>
    - <part>
    - ...
  ...
```

</TabItem>
<TabItem value="object" label="Object notation">

```yaml
outlines:
  <outline_name>:
    part1: <part>
    part2: <part>
    ...
  ...
```

</TabItem>
</Tabs>

:::note
Listing parts within an outline can be an object as well as an array (see "Object notation" tab).
Objects might be beneficial if part names are important for config readability (or when YAML or built-in inheritance is used), while arrays are a bit more terse.
Use whichever form makes more sense.
:::

Operations are performed in order, and the resulting shape is exported as an output.
Additionally, it is going to be available for further outline declarations to use (through the `outline` type, see below) under the name specified (`<outline_name>`, in this case).

Now let's see how those `<part>`s are made.



### Common attributes

Each part has the following common attributes:

- **`what`**: declares *what* shape we want to place &ndash; see [Shapes](#shapes).

- **`where`**: declares *where* we want to place those shapes &ndash; this is where we can use the previously discussed filters.

- **`operation`**: indicates how we want the current part to combine with the cumulative result of previous parts.
Options include:

  - **`add`**: produces an union &ndash; this is the default operation.
  - **`subtract`**: subtracts this part from the in-progress result.
  - **`intersect`**: computes the intersection of this part and the in-progress result.
  - **`stack`**: just draws the current part "on top of" the in-progress result (possibly crossing lines instead of calculating unions).

    :::tip
    `stack` can be used as a computationally "cheaper" `subtract` in some cases, but it's mostly for being able to visualize individual parts in the context of other parts and getting a sense of what happens (i.e., debugging).
    :::

- **`bound`**: boolean value, representing whether we want to activate binding on the shapes or not.
If `false`, the shapes are placed as-is.
If `true`, the corresponding binding rectangles are added to each relevant side of each shape and the results union'ed.

- **`asym`**: the field is a companion to the `where` filter and represents how filtering should treat mirrored points.
  The same values are available that we've discussed in the [Mirroring](./points.md#mirroring) section &ndash; the canonical choices are `source`/`clone`/`both`.

  - The default `source` only returns the points matched by the filter.

  - `clone` returns only the mirrored versions of the points that would be matched by the filter.

  - `both` returns both the regular matches and their mirror images.

    :::caution
    If the filter translates to an anchor, this check is ***strict*** &ndash; meaning that Ergogen will error out if the mirror image doesn't exist.
    On the other hand, the mirror check is permissive for regular filters, including them if they exist and ignoring the cases where they don't.
    :::

- **`adjust`**: a relative anchor by which to adjust the position of each shape &ndash; similarly to the key-level `adjust` attribute.

  :::tip
  This field makes it possible to place shapes not only **at** certain filtered points, but also **below** or **next to** those points.
  :::

- **`scale`**: scales the accumulated outline around `[0, 0]` by this multiplier (default `1`, no scaling).

- **`expand`**: offsets the accumulated outline outward in millimeters, or shrinks it when negative (default `0`).
  Unlike `scale`, offsetting traces a parallel external or internal path rather than resizing coordinates around the origin (see the [Maker.JS docs](https://maker.js.org/docs/advanced-drawing/#Expanding%20paths)).

- **`joints`**: sets how `expand` treats corners:

  - `0` or `round` (default) rounds corners (**zero** joints);
  - `1` or `pointy` keeps sharp corners (**one** joint); and
  - `2` or `beveled` bevels corners (**two** joints).

- **`fillet`**: rounds corners on the accumulated outline using this radius (default `0`).
  Any corner whose neighboring line segments are shorter than the radius is skipped.

  :::tip
  Once a corner is filleted, it won't be filleted again, so you can apply `fillet` with progressively smaller radii in later steps to catch tighter corners.
  :::

For each part, Ergogen places the shape at every matched `where` point (applying `adjust` and `bound`) and combines those shapes with the previous geometry using `operation`.
Only then does it apply `scale`, `expand`, and `fillet` (in that order) to the entire accumulated outline, not just the current part.

Here is what happens when `scale: 2` sits on the second of two 10 mm squares centered at `x = 0` and `x = 20`:

```yaml
points:
  zones:
    left: {}
    right:
      anchor:
        shift: [20, 0]
outlines:
  scaled_pair:
    - what: rectangle
      where: left
      size: 10
    - what: rectangle
      where: right
      size: 10
      scale: 2
```

Because `scale: 2` runs after both squares are combined, it doubles the entire outline around `[0, 0]`: both `left` and `right` become 20 mm wide, and `right` moves from `x = 20` to `x = 40` (centers 40 mm apart).
To scale, expand, or fillet a single part on its own, build it as a separate outline first and reuse it with `what: outline`.





### Shapes

Shapes can have their own, shape-specific attributes on top of the ones already discussed above.
Additionally, each shape can introduce shape-specific units to the evaluation context to further avoid repetition.

:::tip
Say we'd want to express that a rectangle of size `10` should be adjusted half of its width to the right.
We could write `adjust.shift: [5, 0]`, of course, but then if the size changes, the shift needs to change as well.
Instead, we could write `adjust.shift: [.5 sx, 0]`, referencing the size's x value (i.e., its width).
:::

With this, let's see a list of what actual shapes we can place, what extra attributes they have, and what extra units they introduce:

- **`rectangle`**: A basic rectangle primitive.

  - **`size`**: Either a number or an array in the form `[num_x, num_y]`, representing the width/height of the rectangle(s) to place. If it's a single number `num`, it's interpreted as `[num, num]` (i.e., a square). Mandatory. Introduces `sx` and `sy` as units for width and height, respectively.

  - **`bevel`**: Optional beveling for the rectangles, default is `0`.
  
  - **`corner`**: Optional corner radius for the rectangles, default is `0`.

    :::caution
    `size` represents the final size of the resulting rectangle, so any `bevel` or `corner` values are subtracted from it appropriately to make room for the bevels/radii.
    This can lead to an error if the size is too small (or the `bevel`/`corner` values are too large).
    :::

    :::tip
    Corners and bevels can be used simultaneously.
    Corner radii are applied after beveling, leading to rounded bevels.
    :::

- **`circle`**: A basic circle primitive.

  - **`radius`**: The radius of the circle to place. Mandatory. Introduces `r` as a unit.

- **`polygon`**: A custom polygon, closed automatically from the last point back to the first.

  - **`points`**: Mandatory array of anchors representing the vertices of the polygon.
    Each item is a regular anchor, except that omitting `ref` continues from the previous vertex instead of restarting at the origin.
    The first vertex starts from `[0, 0, 0°]` by default, and Ergogen positions the finished polygon at each matched `where` point afterward:

    ```yaml
    points:
      zones:
        matrix: {}
    outlines:
      triangle:
        - what: polygon
          points:
            - shift: [0, 20]
            - shift: [20, -40]
            - shift: [-40, 0]
    ```

    Here, the chained shifts visit `[0, 20]`, `[20, -20]`, and `[-20, -20]`, and Ergogen closes the third edge from `[-20, -20]` back to `[0, 20]`.
  
- **`outline`**: Allows reuse of an already existing outline as a primitive for further outlines.

  - **`name`**: The name to identify the outline to place. Mandatory.

  - **`origin`**: An optional anchor to specify which point in the existing outline to consider as the origin (i.e., the location of the outline by which it's placed at the requested points during outlining).

    :::tip
    `origin` is functionally identical to the globally available `adjust`, only it applies before placing each outline at the target points while `adjust` applies afterwards.
    Both options are available for flexibility, feel free to use either (or both in conjunction, if appropriate).
    :::










### Syntactic sugar

At this point, we're done with actual outline functionality, but there are some extra shorthands and conveniences worth mentioning.

The first kind are `string shorthands`, where a part within an outline is given by a single string instead of a whole object.
This is a streamlined way to refer to already existing outlines and combine them further.
The format of this string should start with a symbol from `[+, -, ~, ^]`, followed by a name, and is equivalent to adding/subtracting/intersecting/stacking an outline of that name, respectively.
More specifically, `~something` is equivalent to:

```yaml
what: outline
name: something
operation: intersect
```

Because `where` is omitted, Ergogen places the reused outline at `[0, 0, 0°]`, right where it already sits.
Don't write literal `where: undefined` in YAML. YAML reads `undefined` as the plain string `"undefined"`, so Ergogen runs it as a string filter (matching any point whose `tags` are unset) instead of placing the outline at the origin.

Here, both `shorthand` and `expanded` intersect a shifted square with an origin-centered `square` while an untagged `marker` point sits at `[20, 0]`:

```yaml
points:
  zones:
    marker:
      anchor:
        shift: [20, 0]
outlines:
  square:
    - what: rectangle
      size: 20
  shorthand:
    - what: rectangle
      size: 20
      adjust:
        shift: [10, 0]
    - ~square
  expanded:
    - what: rectangle
      size: 20
      adjust:
        shift: [10, 0]
    - what: outline
      name: square
      operation: intersect
```

Both `shorthand` and `expanded` produce the same 10 × 20 mm overlap (`x` from `0` to `10`, `y` from `-10` to `10`), unaffected by `marker`.
(If we added a literal `where: undefined` when placing `square`, that string filter would match the untagged `marker` point and move `square` to `[20, 0]`.)

If the symbol prefix is missing, addition is assumed &ndash; so simply naming outlines as parts works, too.

Another minor shorthand is declaring the `expand` and `joints` fields all at once using just the `expand` field, and specifying its value as the number for the expansion, followed by either `)`, `>`, or `]` (representing `round`, `pointy`, and `beveled` joints, respectively).
So an `expand` value of `3]` would translate to:

```yaml
expand: 3
joints: beveled
```

Finally, "private" outlines: if we only want to use an outline as a building block for further outlines, we can start its name with an underscore (e.g., `_my_name`) to omit it from normal output.
Ergogen still exports `_`-prefixed outlines in debug mode (`-d` / `--debug`, or when [auto-debug](./formats.md#output) kicks in because there are no public outputs), so we can inspect helper shapes whenever we need to.










### Examples

<details><summary>Shapes</summary>
<p>

These four examples start at `[0, 0, 0°]`. The `origin` zone supplies the required `points` block.

- `keycap` combines `bevel: 2` and `corner: 1` on a `24` by `16` mm `rectangle`. Both trims stay inside the requested `size`, so the finished outline still spans `x: [-12, 12]` and `y: [-8, 8]`.
- `peg` places a `circle` of radius `6` and shifts it right by `[r, 0]` using its own shape unit, putting its left edge at `x = 0` and its center at `[6, 0]`.
- `tab` traces a closed `polygon` from four chained anchor shifts through `[-10, -8]`, `[10, -8]`, `[6, 8]`, and `[-6, 8]`.
- `shifted_keycap` reuses `keycap` via `what: outline` with `origin.shift: [-12, 0]`, moving the midpoint of its left edge onto `[0, 0]` so the shape spans `x: [0, 24]`.

Look for the green `[0, 0]` marker in the Visualization tab to compare how each shape sits around the origin.

<Tabs>
<TabItem value="config" label="Config" default>

```yaml
points:
  zones:
    origin: {}
outlines:
  keycap:
    - what: rectangle
      size: [24, 16]
      bevel: 2
      corner: 1
  peg:
    - what: circle
      radius: 6
      adjust:
        shift: [r, 0]
  tab:
    - what: polygon
      points:
        - shift: [-10, -8]
        - shift: [20, 0]
        - shift: [-4, 16]
        - shift: [-12, 0]
  shifted_keycap:
    - what: outline
      name: keycap
      origin:
        shift: [-12, 0]
```

</TabItem>
<TabItem value="visualization" label="Visualization">
<div style={{textAlign: 'center'}}>

![Four shape primitives: beveled rounded rectangle, offset circle, trapezoid polygon, and reused outline with shifted origin](./assets/outlines_shapes.png)

</div>
</TabItem>
</Tabs>

</p>
</details>

<details><summary>Boolean operations</summary>
<p>

Taking the exact five-column `matrix` zone from [Layout](./points.md#layout), we can turn its 15 key centers into two reusable outlines.
First, `perimeter` places `18` mm squares at every point with `bound: true`, using default autobind to bridge the column gaps into a single closed exterior loop (`97.8 × 74.6` mm).
Next, `plate` reuses `perimeter` (using `what: outline`, or `- perimeter` in shorthand) and subtracts `14` mm switch openings at every point, producing 16 closed loops: the same outer contour plus 15 square holes centered on the keys, with all three pinky cuts rotated `5°` and the other twelve upright.

Keeping `perimeter` and `plate` under separate names lets later stages reuse the same config directly: [Cases](./cases.md) can extrude `plate`, while [PCBs](./pcbs.md) can feed the solid `perimeter` straight to `Edge.Cuts` without switch cutouts.
In the Visualization tab, both panels share the same key centers so you can check how each opening lines up with its point.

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

outlines:
  perimeter:
    - what: rectangle
      where: true
      size: 18
      bound: true
  plate:
    - what: outline
      name: perimeter
    - what: rectangle
      where: true
      size: 14
      operation: subtract
```

</TabItem>
<TabItem value="visualization" label="Visualization">
<div style={{textAlign: 'center'}}>

![Bound matrix perimeter and switch plate with fifteen 14 mm cutouts aligned to the same key centers](./assets/outlines_plate.png)

</div>
</TabItem>
</Tabs>

To see all four operations side by side, especially `add` (union) versus `stack`, we can combine two overlapping helper outlines: a `20` mm `_square` centered at `[0, 0]` and a `_circle` of radius `9` shifted to `[10, 0]`.
Because `_square` and `_circle` start with `_`, Ergogen omits them from normal exports and writes only the four combined outlines (`union`, `difference`, `overlap`, and `stacked`).
In the Visualization tab, `add` merges the overlapping boundary into one continuous loop (`union`), whereas `stack` draws both complete paths right across each other (`stacked`, two loops crossing at `[10, 9]` and `[10, -9]`), which is handy when you want to inspect parts without boolean merging.
(Using string shorthands, `+_circle`, `-_circle`, `~_circle`, and `^_circle` produce the exact same four results.)

<Tabs>
<TabItem value="config" label="Config" default>

```yaml
points:
  zones:
    origin: {}
outlines:
  _square:
    - what: rectangle
      size: 20
  _circle:
    - what: circle
      radius: 9
      adjust:
        shift: [10, 0]
  union:
    - what: outline
      name: _square
    - what: outline
      name: _circle
      operation: add
  difference:
    - what: outline
      name: _square
    - what: outline
      name: _circle
      operation: subtract
  overlap:
    - what: outline
      name: _square
    - what: outline
      name: _circle
      operation: intersect
  stacked:
    - what: outline
      name: _square
    - what: outline
      name: _circle
      operation: stack
```

</TabItem>
<TabItem value="visualization" label="Visualization">
<div style={{textAlign: 'center'}}>

![Comparison of add, subtract, intersect, and stack on an overlapping square and circle](./assets/outlines_boolean_ops.png)

</div>
</TabItem>
</Tabs>

</p>
</details>


<details><summary>Asymmetry</summary>
<p>

To see `asym` pick between halves on a split layout, we start with one rotated source point `pad` at `[0, 0, 20°]` and mirror it across `x = 20` (`distance: 40`), placing `mirror_pad` at `[40, 0, -20°]`.
We then place an asymmetric `12 × 12` mm notched `polygon` (with a `6` mm chamfer across its top-right corner, from `[6, 0]` to `[0, 6]`) using the exact point name `where: pad` across all three `asym` modes:

- `source_only` uses the default `asym: source` and places one polygon on `pad` (`[0, 0, 20°]`), tilted `20°` counterclockwise with its chamfer on the top-right (`x: [-7.690, 7.690]`, `y: [-7.690, 5.638]`).
- `clone_only` sets `asym: clone`, switching to `mirror_pad` (`[40, 0, -20°]`, tilted `20°` clockwise). Because Ergogen evaluates polygon vertices as anchors carrying the target point's mirror state, the local-X shifts flip automatically, putting the chamfer on the clone's inward top-left corner (`x: [32.310, 47.690]`, `y: [-7.690, 5.638]`).
- `both_halves` sets `asym: both` and places both loops symmetrically across `x = 20`.

Naming the source point in `where: pad` is what lets `asym` separate the halves here. A broad filter such as `where: true` already matches `mirror_pad` on its own, so `asym: source` would still include both points. (Note also that `what: polygon` mirrors its vertex shifts on clones, whereas reusing a prebuilt asymmetric shape through `what: outline` copies the finished outline without flipping its geometry.)

<Tabs>
<TabItem value="config" label="Config" default>

```yaml
points:
  zones:
    pad:
      anchor.rotate: 20
  mirror:
    ref: pad
    distance: 40
outlines:
  source_only:
    - what: polygon
      where: pad
      points:
        - shift: [-6, -6]
        - shift: [12, 0]
        - shift: [0, 6]
        - shift: [-6, 6]
        - shift: [-6, 0]
  clone_only:
    - what: polygon
      where: pad
      asym: clone
      points:
        - shift: [-6, -6]
        - shift: [12, 0]
        - shift: [0, 6]
        - shift: [-6, 6]
        - shift: [-6, 0]
  both_halves:
    - what: polygon
      where: pad
      asym: both
      points:
        - shift: [-6, -6]
        - shift: [12, 0]
        - shift: [0, 6]
        - shift: [-6, 6]
        - shift: [-6, 0]
```

</TabItem>
<TabItem value="visualization" label="Visualization">
<div style={{textAlign: 'center'}}>

![Asymmetric notched polygon placed on pad and mirror_pad across asym source, clone, and both](./assets/outlines_asymmetry.png)

</div>
</TabItem>
</Tabs>

</p>
</details>

<details><summary>Adjustments</summary>
<p>

When `adjust` is set on a part, Ergogen selects the matching `where` points first and then runs the `adjust` anchor independently on each matched point before placing the shape.
Here we place the same notched `polygon` on two mirrored source pairs across `x = 25` (`distance: 50`): an `upright` pair at `y = 0` (`0°` / `0°`) and a `tilted` pair at `y = 30` (`30°` / `-30°`).
`base` places the polygon directly at the four selected points, while `shifted` adds `adjust.shift: [10, 0]`:

| Point | Selected `[x, y, r]` | Displacement (`[Δx, Δy]`) | Final `[x, y, r]` |
| --- | --- | --- | --- |
| `upright` | `[0, 0, 0°]` | `[+10, 0]` | `[10, 0, 0°]` |
| `mirror_upright` | `[50, 0, 0°]` | `[-10, 0]` | `[40, 0, 0°]` |
| `tilted` | `[0, 30, 30°]` | `[+8.660, +5]` | `[8.660, 35, 30°]` |
| `mirror_tilted` | `[50, 30, -30°]` | `[-8.660, +5]` | `[41.340, 35, -30°]` |

Because `adjust` shifts in each point's own local frame (and flips local X on mirrored clones), positive `shift: [10, 0]` moves both halves inward in opposite world-X directions while keeping every heading unchanged.
On `tilted`, local `+X` tilts `30°` counterclockwise from horizontal, moving the shape `[+8.660, +5]` to `[8.660, 35, 30°]`.
On `mirror_tilted`, Ergogen negates local X to `[-10, 0]` before rotating by `-30°`, moving the clone `[-8.660, +5]` to `[41.340, 35, -30°]` so both halves lift by the same `+5` mm and stay symmetric across `x = 25`.

Because `adjust` is a full [anchor](./points.md#anchors), it also accepts `orient`, `rotate`, shape units such as `sx` or `r`, and `resist: true` to keep the sign of a local X shift or numeric rotation on a mirrored point. The point's heading still determines the direction of the shift.
In the Visualization tab, blue markers show the selected `where` points (with dashed `base` outlines) and red rings with black ticks show the shifted final placements and unchanged headings.

<Tabs>
<TabItem value="config" label="Config" default>

```yaml
points:
  zones:
    upright: {}
    tilted:
      anchor:
        shift: [0, 30]
        rotate: 30
  mirror:
    ref: upright
    distance: 50
outlines:
  base:
    - what: polygon
      where: [upright, tilted]
      asym: both
      points:
        - shift: [-6, -6]
        - shift: [12, 0]
        - shift: [0, 6]
        - shift: [-6, 6]
        - shift: [-6, 0]
  shifted:
    - what: polygon
      where: [upright, tilted]
      asym: both
      adjust:
        shift: [10, 0]
      points:
        - shift: [-6, -6]
        - shift: [12, 0]
        - shift: [0, 6]
        - shift: [-6, 6]
        - shift: [-6, 0]
```

</TabItem>
<TabItem value="visualization" label="Visualization">
<div style={{textAlign: 'center'}}>

![Selected versus shifted asymmetric polygons on upright and 30 degree rotated mirrored pairs showing opposite local-X displacements and headings](./assets/outlines_adjustments.png)

</div>
</TabItem>
</Tabs>

</p>
</details>
