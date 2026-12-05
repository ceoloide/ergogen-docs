---
sidebar_position: 4
---

# Units

In the optional `units` clause, we can define units to use in relative calculations.
The alias `variables` also works the same way.
The four predefined ones are `U`, `u`, `cx`, and `cy`.

```yaml
U: 19.05 # 19.05mm MX spacing
u: 19 # 19mm MX spacing
cx: 18 # 18mm Choc X spacing
cy: 17 # 17mm Choc Y spacing
```

But we can add any other (or modify these predefined ones), or even use an existing measure in calculating a new value (for example, `double: 2 u`).
Recall how each string that can be interpreted as a math formula will be treated like a number, so this is a great way to add math-level variables to your config.

```yaml
units:
  a: cy - 7
  b: a * 1.5
```

In fact, there are also a few internal variables that rely on previous units and formulas to provide easily overrideable default values to certain key-level attributes (for further explanation, see the [points section](./points.md)):

```yaml
$default_stagger: 0,
$default_spread: 'u',
$default_splay: 0,
$default_height: 'u-1',
$default_width: 'u-1',
$default_padding: 'u',
$default_autobind: 10
```

## Functions

Formulas can also solve triangles for us, which helps when a part of the keyboard is easier to describe by its lengths than by its angles.
Take a thumb fan on a fixed radius: we know how far apart the keys should sit and how far away the pivot is, but the `splay` between neighboring keys takes a bit of trigonometry.
Ergogen has two triangle solvers for this, and they work in any formula, whether that's a unit, an anchor, or an outline field.
Angles are in degrees, both going in and coming out.

- **`triangle_sss(opposite_side, side, other_side)`** takes the three sides of a triangle and returns the angle opposite the first one.
  For example, `triangle_sss(3, 4, 5)` gives about `36.87`.
- **`triangle_asa(opposite_angle, side, other_angle)`** takes two angles and the `side` between them, and returns the length of the side opposite the first angle.
  So `triangle_asa(30, 10, 60)` gives `5`.

<div style={{textAlign: 'center'}}>

![In the triangle_sss panel, a red arc marks the angle opposite the edge labeled opposite_side. In the triangle_asa panel, the red edge lies opposite the angle labeled opposite_angle. The black edge labeled side joins the two input angles.](./assets/units_triangles.png)

</div>

The thumb fan's pivot and two neighboring key centers form an isosceles triangle.
The key pitch is opposite the angle at the pivot, so we can use `triangle_sss` with the pitch and two radii to find the `splay`:

```yaml
units:
  pitch: 21
  radius: 80
  # splay between thumb keys 21 mm apart on an 80 mm radius
  step: triangle_sss(pitch, radius, radius)
points:
  zones:
    thumb:
      key:
        # pivot each key around a point one radius below it
        spread: 0
        origin: [0, -radius]
      columns:
        inner: {}
        home.key.splay: -step
        outer.key.splay: -step
```

`step` comes out at about `15.08`, and each thumb key center lands exactly one `pitch` from the next.
The upstream [`solvers.yaml`](https://github.com/ergogen/ergogen/blob/v4.3.0/test/outlines/solvers.yaml) test config uses the same functions for a gusset with three known sides and a V notch with `75°` base angles, next to this thumb fan.

Both functions take exactly three positive, finite numbers.
If the arguments break those rules or can't form a triangle, Ergogen stops with one of these errors:

- `Function "triangle_sss" expects 3 arguments, got 2!` if the count is off, as in `triangle_sss(3, 4)`,
- `Argument "opposite_side" of "triangle_sss" must be a positive finite number!` for a zero, negative, or infinite argument, as in `triangle_sss(0, 4, 5)` (the message names the argument at fault),
- `Sides in "triangle_sss" must form a numerically resolvable non-degenerate triangle!` if one side is at least as long as the other two together, as in `triangle_sss(1, 2, 3)`, or
- `Angles in "triangle_asa" must form a numerically resolvable triangle with a sum below 180 degrees!` if the two angles add up to `180°` or more, as in `triangle_asa(90, 10, 90)`.

:::caution
Inside a YAML flow array (`[...]`), commas separate the items, so quote any formula that has commas of its own: `shift: ["triangle_asa(75, 30, 75)", 0]`.
Without the quotes, YAML splits the call into four items, and Ergogen complains that `shift` should be an array of length `2`.
:::
