---
sidebar_position: 8
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# PCBs

## Overview

Everything should be ready for a handwire at this point, but if you'd like the design to be more accessible to, and easily replicable by others, you might want to design a PCB as well.
To help you get started, Ergogen can automatically position the necessary footprints and an edge cut (or, other markings) so that all you need to do manually in KiCad is the routing.
(Or, not even that, if you decide to use an auto-router.)

<br />





## Usage

A `pcbs` block in the config looks something like the following:

```yaml
pcbs:
  <pcb_name>:
    outlines:
      - outline: <reference to existing outline> # required
        layer: <which KiCad layer to draw on> # default = Edge.Cuts
      ...
    footprints:
      - where: <filter> # same as for outlines
        asym: source | clone | both # same as for outlines, default = source
        adjust: <anchor> # same as for outlines
        what: <footprint to use> # required
        params: <param object for the footprint>
      ...
    references: <boolean, whether to show component references on the pcb> # default = false
    template: kicad5 | kicad8 | <bundled template name> # default = kicad5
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
The `where`/`asym`/`adjust` keys do the exact same thing they did for [Outlines](./outlines.md#common-attributes), only now the points they produce will be used to place the footprint selected by the `what` key.
Since `where: true` matches the mirrored points too, a single declaration with the default `asym: source` already fills both halves of a split board.

For a list of built-in footprints available, please check the contents of [this folder](https://github.com/ergogen/ergogen/tree/master/src/footprints) &ndash; the basename of each file here is what we can specify under the `what` key.
As for what parameters the chosen footprint can take, please refer to the footprint file's top comment (or the `params` section within the module exports).

Footprint parameters can take simple values like a ***boolean***, ***number***, or ***string***, or groups of values like an ***array*** or ***object***.
Ergogen also supports its own types, such as ***net*** and ***anchor***.
Each parameter's default value in the footprint also sets its type.

- **Nets** have unique string names and internal numbers that tell KiCad which components to connect when you route the PCB.
  Some nets, like `from` and `to` on the built-in switch and diode footprints, have no default, so your config has to set them.
  Ergogen rejects a net name that reads as a number, even in quotes, so `"1"` or the unit `u` gives a `should be of type string` error.

- **Anchors** can be used to pass points to the footprint other than the position it will be placed at.
  Ergogen resolves them starting from the footprint's own point, so an anchor with just a `shift` and no `ref` lands relative to the footprint.

Use [templating](./points.md#keys) to pass key-level attributes to a footprint.
When you place the same footprint at several points, Ergogen fills in the templates from each point's own attributes.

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

Ergogen fills in templates as text, so it uses the parameter's type to decide how to read a text value:

- For a ***string*** or ***net***, Ergogen keeps the text as is.
  A template with an unknown name fills in as empty text.
  For a net, that means "no net", so a typo like `{{form_net}}` leaves the pad unconnected without an error.
- For a ***number***, Ergogen evaluates the text like any other number in the config, so you can use [units](./units.md) and math, like `2u` or `"{{width}} / 2"`.
- For a ***boolean***, Ergogen uses `true` for the text `true` or anything that evaluates to `1`.
  Other text that Ergogen can evaluate becomes `false`, including the text `false`, `0`, and empty text.
- For an ***array***, ***object***, or ***anchor***, Ergogen reads the text as YAML, so `"[{{row}}, 2]"` becomes a list.

Ergogen skips templating and type conversion for a number, boolean, list, or object you write directly, like `10`, `true`, or `[1, 2]`.
It also skips them for text that already reads as a plain number, like `"10"` or `2 * 3`, which then reaches the footprint as text.
On an `mx` switch, that means `reverse: "0"` turns reversing on.
Write `6` rather than `"6"` or `2 * 3`, and `false` rather than `"0"`.

A footprint's `params` can also hold a `mirror` object.
Its values override the normal ones whenever the footprint lands on a [mirrored point](./points.md#mirroring), just like the key-level `mirror` attribute does for points.

Say we're putting a Pro Micro on each half of a split board, face up on the left and face down on the right.
Mirroring places the same footprint on the right but doesn't flip it, so we flip it with its `orientation` parameter.

Our `where` filter matches only the left `controller` point.
We use `asym: both` to place the footprint at its mirrored copy too:

```yaml
points:
  zones.controller: # a single point for the left controller
  mirror: 50 # mirror axis at x = 50
pcbs.main.footprints:
  mcu:
    what: promicro
    where: controller
    asym: both
    params:
      orientation: up # face up on the left
      mirror:
        orientation: down # flipped face down on the right
```

Ergogen merges `mirror` onto the rest of `params` with the same rules as [inheritance](./preprocessing.md#inheritance), so you only need to list what changes.

After both outlines and footprints are placed, only some fine-tuning is left for Ergogen to do:

- Globally show or hide all footprint references on the final PCB according to the `references` key.

- Fill the PCB metadata:
  - the name according to the `<pcb_name>` given in the config,
  - the version and author according to the top level `meta.version` and `meta.author` (see [Metadata](./metadata.md)).

- Paste the calculated outlines and footprints into the correct PCB template (specified via `pcbs.<pcb_name>.template`).

The result is an **un-routed** KiCad PCB, meaning that while everything knows what it **should** connect to, nothing's actually connected yet.
It's because the logistics (or, more like, the "topology") of potentially intersecting traces is not exactly trivial for a machine to automatically figure out.
From this point on, we can either trust an auto-router program to try and figure it out anyway (which is entirely possible for a simple keyboard project, even if not trivial), or we can route the connections manually (which is not nearly as hard as these disclaimers make it sound, by the way).

:::tip
Keyboards tend to incorporate lots of keys, while microcontrollers tend to lack that many general purpose I/O pins.
The most common solution is matrix wiring, which you can learn about [**here**](http://blog.komar.be/how-to-make-a-keyboard-the-matrix/) or [**here**](https://www.dairequinlan.com/2020/12/the-keyboard-part-2-the-matrix/).
Additionally, [**here**](https://wiki.ai03.com/books/pcb-design/page/pcb-guide-part-1---preparations)'s a very good introductory KiCad tutorial covering most bases.
:::

<br />







## Examples

<details>
<summary>Simple Keys + MCU</summary>

Here we put a switch and a diode at every key of a small mirrored board, plus a ProMicro between the two halves.
Each half has three columns and two rows, and the `board` outline (the key rectangles plus a bridge) becomes the edge cut.
The bridge and the controller both sit at the average of the two index home keys, right on the mirror line.
Without rotation, the ProMicro's USB port would face the left index key, and the plug would hit that key.
So `adjust` turns the controller 90° clockwise (`rotate: -90`) to point the port up at the top edge, and the bridge is 36 mm tall to fit it.

The switch and diode nets come from templating.
`{{colrow}}` is different at every key, so each switch and its diode share a net of their own, like `pinky_home`.
`{{col.name}}` and `{{row}}` repeat along a column or a row, so they form the matrix: every pinky switch connects to `pinky`, and every home-row diode to `home`.
The diodes use the same points as the switches, so `adjust` shifts each one 4.7 mm down, below the switch's two pins.

On the mirrored half, `colrow` gets a `mirror_` prefix, so those pairs get nets of their own too (`mirror_pinky_home`).
`{{col.name}}` and `{{row}}` stay the same, though, and the matrix needs a different column and row pair at every key.
So the switches set `to` again under `mirror`, which Ergogen uses on mirrored points, to give the right half its own column nets, like `mirror_pinky`.
Both halves share the `bottom` and `home` row nets.
The footprints themselves aren't flipped, which is why the pins sit in the same spot on both halves.

The `promicro` footprint takes one net parameter per pin, so the controller's `params` put the six column nets and the two row nets on eight of its pins.

Here's the full config, with the placed footprints in the Visualization tab:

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
      size: [3u, 36]
  board:
    - _keys
    - _bridge
pcbs:
  main:
    outlines:
      edge:
        outline: board
    footprints:
      keys:
        what: mx
        where: /matrix_/
        params:
          from: "{{colrow}}"
          to: "{{col.name}}"
          mirror:
            to: "mirror_{{col.name}}"
      diodes:
        what: diode
        where: /matrix_/
        adjust:
          shift: [0, -4.7]
        params:
          from: "{{colrow}}"
          to: "{{row}}"
      mcu:
        what: promicro
        where:
          aggregate.parts: [matrix_index_home, mirror_matrix_index_home]
        adjust:
          rotate: -90
        params:
          P21: pinky
          P20: ring
          P19: index
          P18: mirror_index
          P15: mirror_ring
          P14: mirror_pinky
          P16: bottom
          P10: home
```

</TabItem>
<TabItem value="visualization" label="Visualization">
<div style={{textAlign: 'center'}}>

![Un-routed PCB for a mirrored board: an edge cut around both halves, a switch with a diode below its pins at every key, a ProMicro between the halves with its USB port facing up, and one enlarged pinky home key with its pinky_home, pinky, and home nets](./assets/pcbs_simple.png)

</div>

The gray dashed guides point to the enlarged pinky home key.
Inside the inset, the dashed lines show what will connect when we route the board.
`pinky_home` joins the switch and diode, while `pinky` and `home` continue to the rest of the matrix.

</TabItem>
</Tabs>

</details>

<br />










## Footprints

Ergogen provides a set of default, built-in footprints for the most common use-cases (again, found and documented in [this folder](https://github.com/ergogen/ergogen/tree/master/src/footprints)), designers might want to (or need to) extend this set with custom footprints.
And while they don't have to modify the Ergogen codebase to achieve this (see [bundles](./formats.md#bundles)), they do need to provide an "Ergogen-ized" version of the raw KiCad footprint file.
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
    required_net: undefined, // no default, so the config has to supply this net
    // Ergogen reads an object with just type and value as an explicit parameter definition
    // use this form for any anchor and for a net with a default
    net_param: {type: 'net', value: 'GND'},
    anchor_param: {type: 'anchor', value: 'existing_point_name'} // the body gets it with y flipped for KiCad
  },
  body: parsed_params => {
    // any procedural code returning "filled out" KiCad footprint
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

So the main export is an object containing A) a `params` sub-object declaring what can be / should be supplied to this footprint as a parameter (as well as default values for these, hinging at the type of the param), and then a `body` function that gets the parsed (and potentially, user-overridden) parameters and spits out a KiCad module that can be inserted into a template as a raw string.

Of the `params`, only the `designator` is shared among all footprint types, as the footprint needs to be called *something* on the generated PCB. By default, it's just an underscore (`_`). This then acts as a prefix that gets a number suffix to make the name for each footprint of this kind unique. All other parameters are optional and footprint-specific, which users can override in their configs.

The heavy lifting is done by the `body` function, that converts the footprint's template to an actual footprint string (after some optional procedural calculations, loops, parameter-based conditional branching, etc.). It's where the position and rotation of the footprint are inserted into its `at` clause (so it'll end up where we want it on the PCB), and where the reference name and any other custom parameters are "filled out" (for example, which pad or through-hole should connect to which net).

Boolean, string, number, array and object parameters can be used intuitively (since they're already JavaScript datatypes), but a note on Ergogen-specific nets and anchors:

- `net` type parameters return net-objects that have the following fields:
  - `name` - the name of the net
  - `index` - the numeric index of the net (sometimes KiCad needs this info, too)
  - `str` - a string representation, containing both name and index, defined as `(net ${index} "${name}")` (and this is also the default string representation of the whole object, if printed directly).

- `anchor` type parameters get points that have the expected `x`/`y`/`r` fields, plus the corresponding metadata of the point under the `meta` key.

:::tip
If you're creating a custom Ergogen footprint, your best bet is looking at how an existing footprint incorporates the actual KiCad footprint text and wraps it with its own minimal "infrastructure". From there, you can just A) make the positioning parametric, B) decouple a few parameters you want the users to be able to specify in their configs, and C) swap out the occurrences of those values in the footprint text for references to the corresponding parameter values.
:::




### Footprint API

As you saw in the previous section, the `body` function of a footprint gets a `parsed_params` object from which it can use the pre-parsed, footprint-specific, and potentially overridden parameter values declared in its `params` section, plus a few other values/functions Ergogen uniformly provides for all footprints:

- `ref`: The component's reference name combines the footprint's designator with a running number, so the fourth diode is `D4` if its designator is `D`.

- `ref_hide`: This lets the `pcbs.<pcb_name>.references` setting show or hide each component's reference name, like `D1`, on the silkscreen.
  KiCad prints that name from the footprint's `fp_text reference` line, so put `ref_hide` in that line, right after the layer:

  ```js
  (fp_text reference "${parsed_params.ref}" (at 0 0) (layer F.SilkS) ${parsed_params.ref_hide} (effects (font (size 1.27 1.27) (thickness 0.15))))
  ```

  With `references: false` (the default), Ergogen fills in `hide`, so the line ends up with `(layer F.SilkS) hide` and KiCad hides `D1`.
  With `references: true`, Ergogen fills in nothing, and `D1` shows.

- `x`/`y`/`r`/`rot`/`xy`/`at`: values to help position the footprint where it needs to go.
  - `x`/`y`/`r` give the current point's position and rotation as plain numbers (`rot` is a deprecated synonym for `r`), with the sign of `y` already flipped for KiCad's downward Y axis,
  - `xy` is a string representation of `x` and `y` together, defined as `${x} ${y}`, and
  - `at` is the full `at` positioning clause expected by KiCad containing all three coordinates, defined as `(at ${x} ${y} ${r})`.

- `point`: This is the full point Ergogen uses to place the footprint after any `adjust`, with its `x`, `y`, `r`, and `meta`.
  You can read the point's name from `meta.name` or check whether it's mirrored with `meta.mirrored`.
  Ergogen's Y axis points up, so `point.y` has the opposite sign from the flipped `y` above.

- `isxy`, `iaxy`, `esxy`, `eaxy`: these functions help with positioning sub-elements inside and outside the main `module`/`footprint` context. See the next section for details.

- `local_net`: This function defines nets local to each footprint instance by prefixing each net name with that instance's `ref`.
  For example, in a diode footprint with designator `D`, `local_net('trace')` returns an indexed net object named `D1_trace` for the first instance, `D2_trace` for the second, and so on.
  That keeps net references unambiguous when you reuse the footprint.




### Footprint Coordinates


Footprint coordinate behavior has to be divided along the internal/external, and the symmetric/asymmetric axes. In this context, internal means coordinates within a KiCad `module`/`footprint`, which are already going to be affected by the module's overall position and rotation, while external means coordinates outside of modules (for example, traces, segments, zones that accompany the main module in the same shared footprint file). Symmetric means that we want a clockwise rotation or a right-pointing trace to be counter-clockwise and left-pointing, respectively, when applied to a mirrored point, while asymmetric means that we don't want this special treatment. This leads to a nice 2x2 matrix:

- Internal Symmetric: use the `isxy` function (read **I**nternal **S**ymmetric **XY**-position), which just takes the input x and y values, inverts the x if the source is a mirrored point, and that's it.

- Internal Asymmetric: use the `iaxy` function (read **I**nternal **A**symmetric **XY**-position) to ignore whether a point is mirrored or not, so rightward shifts will be rightward, even on mirrored points (leading to an asymmetric end result, hence the name of this category).

  :::note
  This case doesn't need any functions, strictly speaking, as hardcoding the x and y values directly into the KiCad string (within a module!) would behave like this by default anyway.
  `iaxy` is available mostly to complete the pattern and to prevent the author's OCD from flaring up.
  :::

- External Symmetric: use the `esxy` function (read **E**xternal **S**ymmetric **XY**-position), which applies the same shift and rotation context to the values as a module environment would first, so that the same relative input XY values can lead to the same location both inside and outside modules. The "S" in the same means that we want "Symmetry" through special mirroring treatment, thereby negating the horizontal shifts appropriately when dealing with mirrored points.

- External Asymmetric: use the `eaxy` function, which applies the same constant context as the External Symmetric case, only it does so (you guessed it) asymmetrically.

All four of these are used in the form `[i/e][s/a]xy(x, y)` - so, a function call with the desired `x` and `y` values supplied as parameters, returning an object with the following fields:

- `x`/`y` for the properly calculated coordinate values for the given use-case, and
- `str` containing both `x` and `y` in string form, similarly to how the footprint's global position was supplied via `parsed_params.xy`, defined as `${x} ${y}` (and this is also the default string representation of the whole object, if printed directly).

<br />






## Templates

Besides footprints, Ergogen also provides a set of default, built-in templates for different KiCad versions (found in [this folder](https://github.com/ergogen/ergogen/tree/master/src/templates)). But, again, designers might want a custom template. And, again, they don't have to modify the Ergogen codebase to achieve this (see [bundles](./formats.md#bundles)), only supply a `.js` file that looks something like the following:

```js
module.exports = {
  // convert MakerJS shapes into KiCad shapes
  convert_outline: (model, layer) => {
    // ...
  },
  // create the final KiCad PCB from the precomputed parts
  body: parts => {
    // ...
  }
}
```

This stuff is really technical, but if you're this deep, you probably (need to) know that Ergogen relies on MakerJS for its 2D geometry. It's the template's job to convert these shapes to a format that KiCad can understand for the Edge.Cuts (or any other silkscreen markings). It's also the template's job to take these converted shapes, along with the already prepared footprints, nets and other metadata, and combine them into a single text representation that is KiCad's `.kicad_pcb` file. Or something else, if you're targeting another format...

`convert_outline` gets the shape in MakerJS format as `model` plus the `layer` onto which this shape needs to print, and returns a text representation of the shape in the PCB's language.
Ergogen's outlines are made of MakerJS `line`, `arc`, and `circle` paths (fillets and other curves arrive as arcs), so those are the three path types it has to handle.

`body` creates the final PCB using the `parts` object that contains the following:

- `name`: Ergogen takes the PCB name from the config.
- `version`: Ergogen takes the PCB version from the [`meta` block](./metadata.md) (`v1.0.0` by default).
- `author`: Ergogen takes the PCB author from the [`meta` block](./metadata.md) (`Unknown` by default).
- `nets`: This array holds every net on the PCB, using the same net objects that footprints get for their `net` parameters.
  The empty net `""` comes first at index `0`.
  Use `parts.nets.join('\n')` to get one `(net ...)` line per net.
- `footprints`: This array holds every precomputed footprint in its final text form (see [Footprints](#footprints) above).
- `outlines`: This object holds every precomputed shape from `convert_outline`, formatted as `{name: text, ...}`.
- `custom`: This field holds any other parameters you set in `pcbs.<pcb_name>.params`.

A bundled template with the name of a built-in one replaces it, so a `templates/kicad5.js` in your bundle also applies to PCBs that don't set `template` (since `kicad5` is the default).

Bundled templates and footprints can use `require('makerjs')`.
If you call `require` with a path ending in `package.json`, Ergogen returns its own `package.json` (that's how the built-in `kicad8` template reads Ergogen's version).
Ergogen throws an error for any other package.
For example, `require('fs')` in `templates/my_pcb.js` fails with `Unknown dependency "fs" among the requirements of injection "my_pcb"!`.

:::tip
As with footprints, your best bet is looking at [existing PCB templates](https://github.com/ergogen/ergogen/tree/master/src/templates) when creating your own. There you will see how a conversion from MakerJS happens, and how the final PCB is laid out (both of which you can then modify according to the new format you're targeting).
:::