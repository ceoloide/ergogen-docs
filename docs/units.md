---
sidebar_position: 4
---

# Units

In the optional `units` clause, we can define custom units to use in relative calculations across the config.
Ergogen ships with four predefined key-spacing units (`U`, `u`, `cx`, and `cy`):

```yaml
units:
  U: 19.05 # 19.05mm MX spacing
  u: 19 # 19mm MX spacing
  cx: 18 # 18mm Choc X spacing
  cy: 17 # 17mm Choc Y spacing
```

We can override any of these defaults or add our own, including expressions built from units already evaluated (for example, `double: 2 u`).
As noted in [preprocessing](./preprocessing.md), Ergogen evaluates math expressions whenever a field expects a number (such as a unit, coordinate, or dimension) and leaves text fields untouched, so `units` can hold both base dimensions and derived values:

```yaml
units:
  a: cy - 7
  b: a * 1.5
```

Because Ergogen evaluates entries in order, `a` resolves to `10` first and `b` can then reference `a` to resolve to `15`.
Referencing a unit that hasn't been evaluated yet raises an error, so define base values before expressions that depend on them.

The alias `variables` works the same way.
When both blocks are present, Ergogen merges defaults, `units`, and `variables` in that order before evaluating expressions, so a duplicate key in `variables` overrides the one in `units` and any later derived value reflects the override:

```yaml
units:
  a: cy - 7
variables:
  a: cy - 3
  b: a * 1.5
```

Here, `variables` overrides `a` to `14`, so `b` evaluates to `21` instead of `15` (and the same holds even if `b` is declared under `units`, since the merge happens before evaluation).

Ergogen also defines several internal `$default_*` variables that rely on the built-in units to supply easily overrideable defaults for key-level attributes (see the [points section](./points.md) for what each one controls):

```yaml
units:
  $default_stagger: 0
  $default_spread: u
  $default_splay: 0
  $default_height: u - 1
  $default_width: u - 1
  $default_padding: u
  $default_autobind: 10
```

With the default `u: 19`, `$default_spread` and `$default_padding` evaluate to `19`, while `$default_height` and `$default_width` evaluate to `18` in `points/units.yaml`.
Because `U`, `u`, `cx`, and `cy` sit ahead of these internal variables, overriding `u` updates the dependent defaults automatically. You can also point `$default_spread` and `$default_padding` directly at `cx` and `cy` for Choc spacing.
