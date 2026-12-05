---
sidebar_position: 4
---

# Units

In the optional `units` clause, we can define units to use in relative calculations.
The alias `variables` also works the same way.
The four predefined ones are `U`, `u`, `cx`, and `cy`, with these values:

```yaml
units:
  U: 19.05 # 19.05mm MX spacing
  u: 19 # 19mm MX spacing
  cx: 18 # 18mm Choc X spacing
  cy: 17 # 17mm Choc Y spacing
```

But we can add any other (or modify these predefined ones), or even use an existing measure in calculating a new value (for example, `double: 2 u`).
Any string that reads as a math formula is treated like a number (see [Preprocessing](./preprocessing.md)), so this is a great way to add math-level variables to your config.

```yaml
units:
  a: cy - 7
  b: a * 1.5
```

Ergogen works through the units from top to bottom: the predefined ones first, then yours in the order you wrote them.
So a formula can only use names that come before it (put `b` above `a` and Ergogen stops with `Undefined symbol a`).
Overriding a predefined unit keeps it in its original place, so everything computed from it picks up the new value.
If the same name shows up in both `units` and `variables`, the value in `variables` wins.
To check what everything resolved to, run Ergogen with `-d` (debug mode) and open `points/units.yaml` in the output folder.

In fact, there are also a few internal variables that rely on previous units and formulas to provide easily overrideable default values to certain key-level attributes (for further explanation, see the [points section](./points.md)).
They follow the predefined units, so `u: 20` alone also turns `$default_spread` and `$default_padding` into `20`, and `$default_height` and `$default_width` into `19`.
Here they are with their default values:

```yaml
units:
  $default_stagger: 0
  $default_spread: u
  $default_splay: 0
  $default_height: u-1
  $default_width: u-1
  $default_padding: u
  $default_autobind: 10
```