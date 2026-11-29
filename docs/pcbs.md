---
sidebar_position: 8
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import useBaseUrl from '@docusaurus/useBaseUrl';

# PCBs

## Overview

Everything should be ready for a handwire at this point, but if you'd like the design to be more accessible to, and easily replicable by others, you might want to design a PCB as well.
To help you get started, Ergogen can automatically position the necessary footprints and an edge cut (or, other markings) so that all you need to do manually in KiCAD is the routing.
(Or, not even that, if you decide to use an auto-router.)

<br />





## Usage

A `pcbs` block in the config looks something like the following:

```yaml
pcbs:
  <pcb_name>:
    outlines:
      - outline: <reference to existing outline> # required
        layer: <which KiCAD layer to draw on> # default = Edge.Cuts
      ...
    footprints:
      - where: <filter> # same as for outlines
        asym: source | clone | both # same as for outlines, default = source
        adjust: <anchor> # same as for outlines
        what: <footprint to use>
        params: <param object for the footprint>
      ...
    references: <boolean, whether to show component references on the pcb> # default = false
    template: <string> # built-in kicad5 (default), kicad8, or a custom template
    params: <anything, pcb-level custom parameters passed to the template>
  ...
```

:::note
The `pcbs.outlines` and the `pcbs.footprints` sections can both contain either arrays or objects, just like with outline or case parts previously.
Use whichever is more convenient.
:::

The most common use for the `pcbs.<pcb_name>.outlines` section is to define an edge cut for the pcb.
Simply reference one of the previously defined outlines through the `outline` setting and you're good to go.
Additionally, the section can also be used to send arbitrary marks to other silk or user defined layers, if its `layer` setting is specified.

Then comes the meat of the pcb declaration: placing footprints.
The `where`/`asym`/`adjust` keys work the same way they do for [Outlines](./outlines.md#common-attributes), only now the points they produce place the footprint selected by `what`.
Just like in outlines, `asym` defaults to `source`, so filtering by a single source name (or an anchor pointing at it) only places that half unless you set `asym: both` or `asym: clone`.
Broad filters (like `where: true`, a regex such as `/key/`, or a shared tag) can still hit both halves under the default `asym: source`, because mirrored points already live in the points table under `mirror_<name>` with copied tags.
To see the built-in footprints, check [this folder](https://github.com/ceoloide/ergogen/tree/568d7ae684ca914f8d200dd773b7fc26373a546e/src/footprints). Each file's basename is the name we pass to `what`.
As for what parameters the chosen footprint can take, please refer to the footprint file's top comment (or the `params` section within the module exports).

Footprint parameters can be simple values like booleans/numbers/strings, aggregate values like arrays/objects, or custom Ergogen-specific values like "net" or "anchor".

- **Nets** are identified by a unique string name, but they are also indexed internally so that KiCAD knows what should connect where. Every component designated to the same net should be connected together once the PCB is routed.

- **Anchors** can be used to pass points to the footprint other than the position it will be placed at.

It's important to uniformly note, though, that parameter parsing supports templating, as discussed under [Points](./points.md#keys). This means that key-level attributes can be passed along as footprint parameters, so when placing a footprint at multiple points, each footprint instance will have its appropriate parameter value overridden by the current point.

:::info
For example: assuming custom `from_net` and `to_net` attributes have been filled out in the points section, all keys on the keyboard can be placed by a single footprint declaration through templating, like so:

```yaml
pcbs.<pcb_name>.footprints:
  - where: true # everywhere
    what: mx # Cherry MX type switches
    params:
      from: "{{from_net}}" # double curly braces means templating...
      to: "{{to_net}}" # so, reading from the point's key-level attributes
```
:::

After both outlines and footprints are placed, only some fine-tuning is left for Ergogen to do:

- Globally show or hide all footprint references on the final PCB according to the `references` key.

- Fill the PCB metadata:
  - the name according to the `<pcb_name>` given in the config,
  - the version and author according to the top level `meta.version` and `meta.author` (see [Metadata](./metadata.md)).

- Paste the calculated outlines and footprints into the correct PCB template (specified via `pcbs.<pcb_name>.template`).

This config compares the default `asym: source` and `references: false` against `asym: both` and `references: true` on a mirrored point at nonzero Y:

```yaml
points:
  zones:
    key:
      anchor:
        shift: [10, 20]
        rotate: 15
  mirror:
    ref: key
    distance: 40
pcbs:
  source_hidden:
    footprints:
      - what: diode
        where: key
        params:
          from: ROW
          to: COL
  both_shown:
    references: true
    footprints:
      - what: diode
        where: key
        asym: both
        params:
          from: ROW
          to: COL
```

Ergogen puts `key` at `[10, 20, 15°]` and `mirror_key` at `[50, 20, -15°]`.
In `source_hidden`, `where: key` only matches `key` under the default `asym: source`, so Ergogen places a single diode (`D1`) at `(at 10 -20 15)` with `hide` on its `fp_text reference` line.
In `both_shown`, `asym: both` places `D1` at `(at 10 -20 15)` and `D2` at `(at 50 -20 -15)`, and `references: true` drops `hide` so both silkscreen labels show.
Every `at` clause negates Y because KiCAD's Y axis points downward while Ergogen's points upward, so an Ergogen point `[x, y, r]` lands in KiCAD as `(at x -y r)`.

The result is an **un-routed** KiCAD PCB, meaning that while everything knows what it **should** connect to, nothing's actually connected yet.
It's because the logistics (or, more like, the "topology") of potentially intersecting traces is not exactly trivial for a machine to automatically figure out.
From this point on, we can either trust an auto-router program to try and figure it out anyway (which is entirely possible for a simple keyboard project, even if not trivial), or we can route the connections manually (which is not nearly as hard as these disclaimers make it sound, by the way).

:::tip
Keyboards tend to incorporate lots of keys, while microcontrollers tend to lack that many general purpose I/O pins.
The most common solution is matrix wiring, which you can learn about [**here**](http://blog.komar.be/how-to-make-a-keyboard-the-matrix/) or [**here**](https://www.dairequinlan.com/2020/12/the-keyboard-part-2-the-matrix/).
Additionally, [**here**](https://wiki.ai03.com/books/pcb-design/page/pcb-guide-part-1---preparations)'s a very good introductory KiCAD tutorial covering most bases.
:::

<br />







## Examples

<details><summary>Simple Keys + MCU</summary>
<p>

Append this `pcbs` block to the five-column perimeter config under **Boolean operations** in [Outlines](./outlines.md#examples-2), or download the complete standalone example, <a href={useBaseUrl('/examples/pcbs_simple_keys_mcu.yaml')} download="pcbs_simple_keys_mcu.yaml"><code>pcbs_simple_keys_mcu.yaml</code></a>.

Using `perimeter` instead of `plate` keeps `Edge.Cuts` a single closed loop with no switch cutouts. Two `mx` switches sit at `matrix_ring_home` (`S1`) and `matrix_middle_home` (`S2`), sharing `ROW_HOME` on pad 1 (`from`) while keeping separate column nets (`COL_RING` and `COL_MIDDLE`) on pad 2 (`to`). Shifting `promicro` (`MCU1`) by `[u/2, 0]` from `matrix_index_home` and rotating `-90°` centers it between the index and inner columns so the controller and its USB overhang stay inside the edge, and assigning the same net names to `P21` (pad 5), `P20` (pad 6), and `P19` (pad 7) links them to the switches.

Open `pcbs/board.kicad_pcb` in KiCad to check `S1`, `S2`, and `MCU1` on silkscreen (enabled by `references: true`), highlight each net across its matching pads, and confirm the board is unrouted (showing ratsnest airwires for the three matrix nets plus `MCU1`'s three default `GND` pads). Check the **Visualization** tab for the board layout.

<Tabs>
<TabItem value="config" label="Config" default>

```yaml
pcbs:
  board:
    references: true
    outlines:
      edge:
        outline: perimeter
    footprints:
      ring_home:
        what: mx
        where: matrix_ring_home
        params:
          from: ROW_HOME
          to: COL_RING
      middle_home:
        what: mx
        where: matrix_middle_home
        params:
          from: ROW_HOME
          to: COL_MIDDLE
      mcu:
        what: promicro
        where: matrix_index_home
        adjust:
          shift: [u/2, 0]
          rotate: -90
        params:
          P21: ROW_HOME
          P20: COL_MIDDLE
          P19: COL_RING
```

</TabItem>
<TabItem value="visualization" label="Visualization">
<div style={{textAlign: 'center'}}>

![Unrouted KiCad board using the matrix perimeter on Edge.Cuts with MX switches S1 and S2 wired to Pro Micro MCU1 pins P21, P20, and P19](./assets/pcbs_simple_keys_mcu.png)

</div>
</TabItem>
</Tabs>

</p>
</details>

<br />










## Footprints

Ergogen ships built-in footprints for common parts (documented in [this folder](https://github.com/ceoloide/ergogen/tree/568d7ae684ca914f8d200dd773b7fc26373a546e/src/footprints)), though designers often need custom ones too.
And while they don't have to modify the Ergogen codebase to achieve this (see [bundles](./formats.md#bundles)), they do need to provide an "Ergogen-ized" version of the raw KiCAD footprint file.
<!-- Note auto-parse option here once it's available -->

Each Ergogen-ized footprint is a `.js` file that looks something like the following:

```js
module.exports = {
  params: {
    designator: '_', // the only semi-required param, for naming components on the PCB
    // and now any other param names, with default values supplied
    // note that the default value also tells Ergogen the param's type
    bool_param: true,
    string_param: 'default',
    number_param: 42,
    array_param: ['a', 'b', 'c'], // regular array
    object_param: {a: 1, b: 2, c: 3}, // regular object
    // expanded definitions, so we know these are not just regular objects
    net_param: {type: 'net', value: 'GND'},
    anchor_param: {type: 'anchor', value: 'existing_point_name'}
  },
  body: parsed_params => {
    // any procedural code returning "filled out" KiCAD footprint
    return `
      (module something (layer something)
        ${parsed_params.at}
        // bla bla bla
        ${parsed_params.any_other_param}
        // bla bla bla
      )
    `
  }
}
```

So the main export is an object containing A) a `params` sub-object declaring what can be / should be supplied to this footprint as a parameter (as well as default values for these, hinging at the type of the param), and then a `body` function that gets the parsed (and potentially, user-overridden) parameters and spits out a KiCAD module that can be inserted into a template as a raw string.

Of the `params`, only the `designator` is shared among all footprint types, as the footprint needs to be called *something* on the generated PCB. By default, it's just an underscore (`_`). This then acts as a prefix that gets a number suffix to make the name for each footprint of this kind unique. All other parameters are optional and footprint-specific, which users can override in their configs.

The heavy lifting is done by the `body` function, that converts the footprint's template to an actual footprint string (after some optional procedural calculations, loops, parameter-based conditional branching, etc.). It's where the position and rotation of the footprint are inserted into its `at` clause (so it'll end up where we want it on the PCB), and where the reference name and any other custom parameters are "filled out" (for example, which pad or through-hole should connect to which net).

Boolean, string, number, array and object parameters can be used intuitively (since they're already JavaScript datatypes), but a note on Ergogen-specific nets and anchors:

- `net` type parameters return net-objects that have the following fields:
  - `name` - the name of the net
  - `index` - the numeric index of the net (sometimes KiCAD needs this info, too)
  - `str` - a string representation, containing both name and index, defined as `(net ${index} "${name}")` (and this is also the default string representation of the whole object, if printed directly).

- `anchor` type parameters resolve to a point with `x`/`y`/`r` fields plus its `meta` object, with `y` negated (`-y`) for KiCAD's downward-positive Y axis (so an anchor shifted to `[10, 10]` arrives as `x: 10`, `y: -10`).

:::tip
If you're creating a custom Ergogen footprint, your best bet is looking at how an existing footprint incorporates the actual KiCAD footprint text and wraps it with its own minimal "infrastructure". From there, you can just A) make the positioning parametric, B) decouple a few parameters you want the users to be able to specify in their configs, and C) swap out the occurrences of those values in the footprint text for references to the corresponding parameter values.
:::




### Footprint API

As you saw in the previous section, the `body` function of a footprint gets a `parsed_params` object from which it can use the pre-parsed, footprint-specific, and potentially overridden parameter values declared in its `params` section, plus a few other values/functions Ergogen uniformly provides for all footprints:

- `ref`: the computed reference name of the component, built from the footprint's `designator` plus a running index suffix (for example, `D4` for the fourth diode when `designator` is `D`).

- `ref_hide`: a KiCAD visibility string derived from `pcbs.<pcb_name>.references`, ready to drop straight into an `(fp_text reference ...)` clause. It's `'hide'` when `references` is `false` (the default) and `''` (an empty string) when `references` is `true`.

- `x`/`y`/`r`/`rot`/`xy`/`at` (and `point`): positioning values for the footprint's placement point `[point.x, point.y, point.r]`. Because KiCAD's Y axis points downward while Ergogen's points upward, Ergogen negates `y` here (and on `anchor` parameters too):
  - `x`/`y`/`r` are plain numbers equal to `point.x`, `-point.y`, and `point.r` (`rot` is a deprecated synonym for `r`, while `point` keeps the unflipped Ergogen point),
  - `xy` is the string `${x} ${y}` (i.e., `${point.x} ${-point.y}`), and
  - `at` is the full KiCAD positioning clause `(at ${x} ${y} ${r})` (i.e., `(at ${point.x} ${-point.y} ${point.r})`).

- `isxy`, `iaxy`, `esxy`, `eaxy`: these functions help with positioning sub-elements inside and outside the main `module`/`footprint` context. See the next section for details.

- `local_net`: this function helps define nets that are local to each footprint instance - implemented as nets whose names are prefixed by the `ref`erence of the footprint they're local to. For example, the call `local_net('trace')` within the a diode footprint with designator `D` leads to (a properly indexed) `D1_trace` net object in the first instance, `D2_trace` in the second, etc. (so that you don't have to worry about ambiguous references when using a footprint multiple times).




### Footprint Coordinates


Footprint coordinate behavior has to be divided along the internal/external, and the symmetric/asymmetric axes. In this context, internal means coordinates within a KiCAD `module`/`footprint`, which are already going to be affected by the module's overall position and rotation, while external means coordinates outside of modules (for example, traces, segments, zones that accompany the main module in the same shared footprint file). Symmetric means that we want a clockwise rotation or a right-pointing trace to be counter-clockwise and left-pointing, respectively, when applied to a mirrored point, while asymmetric means that we don't want this special treatment. This leads to a nice 2x2 matrix:

- Internal Symmetric: use the `isxy` function (read **I**nternal **S**ymmetric **XY**-position), which just takes the input x and y values, inverts the x if the source is a mirrored point, and that's it.

- Internal Asymmetric: use the `iaxy` function (read **I**nternal **A**symmetric **XY**-position) to ignore whether a point is mirrored or not, so rightward shifts will be rightward, even on mirrored points (leading to an asymmetric end result, hence the name of this category).

  :::note
  This case doesn't need any functions, strictly speaking, as hardcoding the x and y values directly into the KiCAD string (within a module!) would behave like this by default anyway.
  `iaxy` is available mostly to complete the pattern and to prevent the author's OCD from flaring up.
  :::

- External Symmetric: use the `esxy` function (read **E**xternal **S**ymmetric **XY**-position), which applies the same shift and rotation context to the values as a module environment would first, so that the same relative input XY values can lead to the same location both inside and outside modules. The "S" in the same means that we want "Symmetry" through special mirroring treatment, thereby negating the horizontal shifts appropriately when dealing with mirrored points.

- External Asymmetric: use the `eaxy` function, which applies the same constant context as the External Symmetric case, only it does so (you guessed it) asymmetrically.

All four of these are used in the form `[i/e][s/a]xy(x, y)` - so, a function call with the desired `x` and `y` values supplied as parameters, returning an object with the following fields:

- `x`/`y` for the properly calculated coordinate values for the given use-case, and
- `str` containing both `x` and `y` in string form, similarly to how the footprint's global position was supplied via `parsed_params.xy`, defined as `${x} ${y}` (and this is also the default string representation of the whole object, if printed directly).

<br />






## Templates

Ergogen ships two built-in PCB templates in [this folder](https://github.com/ceoloide/ergogen/tree/568d7ae684ca914f8d200dd773b7fc26373a546e/src/templates) to wrap converted outlines and footprints into a complete `.kicad_pcb` file:

- **`kicad5`** (default): used whenever you omit `template`. It emits a KiCad 5 header (`version 20171130`), `(page A3)`, and a `Default` `net_class` block listing every net.
- **`kicad8`**: enabled with `template: kicad8`. It writes a KiCad 8 header (`version 20240108`, `(generator "ergogen")`, and `(paper "A3")`), quotes names in the `layers` table, uses `(stroke (width 0.15) (type default))` and three-point `gr_arc` segments on outlines, and drops the legacy `net_class` block.

Set `template: kicad8` on a PCB entry to target KiCad 8:

```yaml
points:
  zones:
    key:
outlines:
  board:
    - what: rectangle
      where: true
      size: [24, 24]
      fillet: 1
pcbs:
  main:
    template: kicad8
    outlines:
      edge:
        outline: board
    footprints:
      switch:
        what: mx
        params:
          from: ROW
          to: COL
```

Ergogen writes `pcbs/main.kicad_pcb` with `(version 20240108)`, nets `0` (`""`), `1` (`"ROW"`), and `2` (`"COL"`), the `S1` switch footprint, and four `gr_line` plus four three-point `gr_arc` segments on `Edge.Cuts` around the filleted 24 × 24 mm border.

When you want custom board headers, layer setups, or another output format altogether, add a `.js` file under a bundle's `templates/` folder (see [bundles](./formats.md#bundles)). A template module can `require('makerjs')` and `require('package.json')` (for Ergogen's version), and exports two functions: `convert_outline` and `body`.

Ergogen runs `convert_outline(model, layer)` once for each entry in `pcbs.<pcb_name>.outlines`, passing that outline's MakerJS `model` and target `layer` (defaulting to `'Edge.Cuts'`). Return the graphics text for that layer, flipping Y to `-y` for KiCad's downward-positive Y axis.

Next, Ergogen calls `body(parts)` to assemble the file. The `parts` object contains:

- `name`: the `<pcb_name>` from your config.
- `version`: `meta.version` from the [`meta` block](./metadata.md), defaulting to `'v1.0.0'`.
- `author`: `meta.author` from the [`meta` block](./metadata.md), defaulting to `'Unknown'`.
- `nets`: an array of net objects starting with net `0` (`""`), followed by each unique net referenced by footprints. Each entry has `name`, `index`, and `str` (formatted as `(net ${index} "${name}")`, which `toString()` also returns so `parts.nets.join('\n')` works directly).
- `footprints`: an array of footprint strings returned by each footprint's `body` (see [Footprints](#footprints)).
- `outlines`: an object mapping each outline entry name (or `'0'`, `'1'`, and so on for array entries) to the text returned by `convert_outline`.
- `custom`: whatever value you pass under `pcbs.<pcb_name>.params`, or `undefined` when omitted.

Place `config.yaml` and `templates/mini_pcb.js` in a folder such as `mini_board/` for a minimal KiCad 8 template that handles straight outline segments and reads `parts.nets` and `parts.custom`:

```yaml
# mini_board/config.yaml
points:
  zones:
    key:
outlines:
  board:
    - what: rectangle
      where: true
      size: [20, 20]
pcbs:
  demo:
    template: mini_pcb
    params:
      note: prototype
    outlines:
      edge:
        outline: board
    footprints:
      diode:
        what: diode
        where: key
        params:
          from: ROW
          to: COL
```

```js
// mini_board/templates/mini_pcb.js
const m = require('makerjs')

module.exports = {
  // Straight-line converter only; built-in templates also convert arcs and circles.
  convert_outline: (model, layer) => {
    const lines = []
    const xy = (pt, offset) => {
      const [x, y] = m.point.add(pt, offset)
      return `${x} ${-y}`
    }
    m.model.walk(model, {
      onPath: ({ pathContext: p, offset }) => {
        if (p.type !== 'line') return
        lines.push(`  (gr_line (start ${xy(p.origin, offset)}) (end ${xy(p.end, offset)}) (layer "${layer}") (stroke (width 0.15) (type default)))`)
      }
    })
    return lines.join('\n')
  },
  body: parts => {
    const nets = parts.nets.map(net => `  ${net.str}`).join('\n')
    const named = parts.nets.filter(net => net.index > 0).map(net => net.name).join(', ')
    const edges = Object.values(parts.outlines).join('\n')
    const note = (parts.custom && parts.custom.note) || ''
    return `(kicad_pcb
  (version 20240108)
  (generator "ergogen")
  (general (thickness 1.6))
  (paper "A4")
  (title_block
    (title "${parts.name}")
    (rev "${parts.version}")
    (company "${parts.author}")
    (comment 1 "${note}")
    (comment 2 "Nets: ${named}")
  )
  (layers
    (0 "F.Cu" signal)
    (31 "B.Cu" signal)
    (34 "B.Paste" user)
    (35 "F.Paste" user)
    (36 "B.SilkS" user "B.Silkscreen")
    (37 "F.SilkS" user "F.Silkscreen")
    (38 "B.Mask" user)
    (39 "F.Mask" user)
    (44 "Edge.Cuts" user)
  )
${nets}
${parts.footprints.join('\n')}
${edges}
)
`
  }
}
```

Run Ergogen on the folder with `ergogen mini_board -o output` (or `node "$ENGINE/src/cli.js" mini_board -o output` from a local checkout). Opening `output/pcbs/demo.kicad_pcb` in KiCad shows diode `D1` centered inside the 20 × 20 mm `Edge.Cuts` square, pads assigned to nets `ROW` and `COL`, and title block comments `(comment 1 "prototype")` and `(comment 2 "Nets: ROW, COL")`.

:::tip
Starting from the [built-in PCB templates](https://github.com/ceoloide/ergogen/tree/568d7ae684ca914f8d200dd773b7fc26373a546e/src/templates) saves boilerplate when writing your own. They include full `convert_outline` handlers for MakerJS lines, arcs, and circles along with standard KiCad layer and plot settings.
:::
