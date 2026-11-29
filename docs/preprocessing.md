---
sidebar_position: 2
---

# Preprocessing

Ergogen does a separate preprocessor pass on the config before starting to interpret it.
This consists of the following steps:

- **Unnesting**: any object key containing dots (as in, `.`s) will be unnested. This allows the use of the so called "dot notation". For example, `nested.key.definition: value` will turn into `{nested: {key: {definition: value}}}` in the preprocessed config object.


- **Inheritance**: the `$extends` key can be used in any declaration to inherit values from another declaration. Extension happens according to the following rules:
    - if the new value is `undefined`, the old value will be used as a default;
    - if both values are defined (and have the same type), the new one will override the old;
    - if both values have different types, the new value will take precedence;
    - if the new value is `$unset`, the resulting value will be `undefined`, regardless of previous type;
    - for arrays or objects, extension is called for each child element recursively.

  The actual value of the `$extends` key should be the full absolute path of the declaration we wish to inherit from (using the above mentioned, nested "dot notation" if necessary). For example:

    ```yaml
    top:
        parent:
            a: 1
            b: 2
    child:
        $extends: top.parent
        c: 3
    ```

  This declaration will lead to `child` containing all three letter keys: `{a: 1, b: 2, c: 3}`.


- **Parameterization**: allows regex replacements within declarations. Take the following declaration as a starting point:

    ```yaml
    top:
        value: placeholder
        double_value: placeholder * 2
        $params: [placeholder]
        $args: [3]
    ```

  In this case, every occurrence of the value "placeholder" will be replaced with "3", which allows us to define it only once and still use it in multiple places (kind of like a pseudo-variable).


- **Skipping**: the `$skip` key can be used anywhere to skip (or "comment out") an entire declaration. It's especially handy when combining inheritance and parameterization:

    ```yaml
    grandparent:
        a: placeholder1
        b: placeholder2
        $params: [placeholder1, placeholder2]
    parent:
        $extends: grandparent
        $args: [value1]
        $skip: true
    child:
        $extends: parent
        $args: [null, value2]
        $skip: $unset
    ```

  Here, `grandparent` defines two parameters (and drops out automatically because it has no `$args`), while `parent` only supplies the first one. Without `$skip: true`, Ergogen would error at `parent` because its parameter and argument counts don't match. Because `child` inherits `$skip: true` from `parent`, it clears the flag with `$skip: $unset` so it isn't skipped too. Using `$unset` removes `$skip` completely, whereas `$skip: false` leaves the key behind where strict blocks like `points` or `outlines` reject it. In `$args`, `null` keeps the inherited `value1` slot and fills the second slot with `value2`. After preprocessing, `grandparent` and `parent` are absent from `source/canonical.yaml`, and `child` resolves to `{a: value1, b: value2}`.

The preprocessor outputs a plain object (`source/canonical.yaml`) without evaluating math formulas or converting strings into numbers.
Instead, Ergogen evaluates formulas later, only when a field expects a number (such as a unit, coordinate, or dimension), and leaves text fields untouched.
For example, putting the same `3 * 2` formula in a text field and a unit gives different results:

```yaml
meta:
    note: 3 * 2
units:
    gap: 3 * 2
```

In `source/canonical.yaml`, both `meta.note` and `units.gap` stay the string `3 * 2`.
Once Ergogen parses [`units`](./units.md), `gap` evaluates to the number `6` in `points/units.yaml`, while `meta.note` stays literal text.
Numeric fields can also reference any variable defined in [`units`](./units.md).

Otherwise, we can begin with the actual keyboard-related layout...
