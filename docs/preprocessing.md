---
sidebar_position: 2
---

# Preprocessing

Ergogen does a separate preprocessor pass on the config before starting to interpret it.
This consists of four steps, run in order, each working on the result of the one before:

1. **Unnesting**: any object key containing dots (as in, `.`s) will be unnested. This allows the use of the so called "dot notation". For example, `nested.key.definition: value` will turn into `{nested: {key: {definition: value}}}` in the preprocessed config object.


2. **Inheritance**: the `$extends` key can be used in any declaration to inherit values from another declaration.
   Extension happens according to the following rules, checked in this order:
    1. If the new value is missing or `null`, the old value is kept (an empty YAML value like `key:` is `null`, so it doesn't erase anything).
    2. If the new value is `$unset`, the key is removed, whatever the old value was.
    3. If the two values have different types, the new value replaces the old one.
    4. If both values are objects, Ergogen applies these same rules to each key.
    5. If both values are arrays, Ergogen applies these same rules to each index, so a `null` element keeps the old element in its slot.
    6. If both values are plain values of the same type (two numbers, say), the new one wins.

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
   `top.parent` stays in the config, too.
   If you only use a parent as a template, give it `$skip: true`.
   Its children inherit `$skip` like any other key, so set `$skip: false` on the ones you want to keep.

   Suppose a child sets a shorter list than its parent:

    ```yaml
    parent:
        list: [a, b, c]
    child:
        $extends: parent
        list: [x]
    ```

   `child.list` ends up as `[x, b, c]`.
   Ergogen never appends items when merging arrays.

   `$extends` can take a list of targets, so we can layer thumb-key settings over a set of key defaults.
   Ergogen applies the targets from left to right, with later targets overriding earlier ones.
   It applies the child's own values last:

    ```yaml
    key_defaults: {padding: 19, spread: 19}
    thumb_defaults: {spread: 18, stagger: 3}
    inner_thumb:
        $extends: [key_defaults, thumb_defaults]
        stagger: 5
    ```

   `inner_thumb` ends up with `{padding: 19, spread: 18, stagger: 5}`.

   You can use `$extends` at any depth, even inside a parent declaration.
   Ergogen resolves the parent's nested `$extends` first, so `derived` inherits the finished `shape`:

    ```yaml
    shared:
        shape:
            corner: 1
            pad: 2
    base:
        margin: 4
        shape:
            $extends: shared.shape
            pad: 3
    derived:
        $extends: base
        margin: 5
    ```

   This gives `derived` the value `{margin: 5, shape: {corner: 1, pad: 3}}`.

   Use an index in the target path to inherit from a list item.
   For example, `$extends: some.list.0` picks the first item in `some.list`.
   If a declaration contains only `$extends`, Ergogen copies the target as-is, even if it's a plain value or a list.


3. **Parameterization**: allows regex replacements within declarations. Take the following declaration as a starting point:

    ```yaml
    top:
        value: placeholder
        double_value: placeholder * 2
        $params: [placeholder]
        $args: [3]
    ```

   In this case, every occurrence of "placeholder" will be replaced with "3", which allows us to define it only once and still use it in multiple places (kind of like a pseudo-variable).
   So `top` ends up as `{value: '3', double_value: 3 * 2}`.
   The argument goes in as text, so `value` is now the string `'3'`, but both values still work as numbers wherever Ergogen expects one.
   Since inheritance has already run by then, `$params` and `$args` can also come from a parent declaration.

   Under the hood, Ergogen turns the whole declaration into JSON text and treats each `$params` entry as a regular expression, replacing every match.
   So a parameter also matches inside keys and longer words: a `size` parameter would turn a `size_key` key into `10_key`.
   Characters like `.`, `*`, or `$` keep their regex meaning, too, so a parameter named `$width` never matches anything.
   Distinctive names such as `placeholder` or `__width__` stay out of trouble.

   A few cases don't go the usual way:

    - `$params` without `$args` marks an unused template, and Ergogen drops the whole declaration.
    - `$args` without `$params` stops Ergogen with `Trying to parameterize through "<declaration>.$args", but the corresponding "$params" field is missing!`.
    - `$params` and `$args` of different lengths stop it with `The number of "$params" and "$args" don't match for "<declaration>"!`.
    - If the text after replacement is no longer valid JSON (say, an argument containing a `"`), Ergogen stops with `Replacements didn't lead to a valid JSON object at "<declaration>"!`.

   Skipping also happens during this step: you can use `$skip` anywhere to, well, skip (or "comment out") an entire declaration.
   This comes in handy when a parent supplies some of the arguments and its child supplies the rest:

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
        $skip: false
    ```

   Here, the grandparent defines two different parameters, but only the child knows both arguments that should be substituted. This would lead to an error at the parent's level, because it has two parameters, and only one argument. But, assuming that this is just an intermediary abstract declaration and we wouldn't want to use it anyway, we can just declare `$skip: true`.

   Ergogen inherits arrays slot by slot, and `null` never overrides an inherited value.
   So `child` keeps the parent's `value1` in the first slot and fills the second with `value2`.
   The child inherits `$skip` too, so we set it back to `false` to keep `child` in the result.
   Ergogen drops `grandparent` as an unused template because it declares `$params` without `$args`.
   The result contains only `child`, with `a: value1`, `b: value2`, and `$skip: false`.


4. **Concatenation**: use `$concat(...)` to join quoted text and values from other fields into one string.
   Refer to those fields by their full paths in "dot notation".
   Ergogen uses the field values as they stand after inheritance and parameterization.
   For example, we can build a board title from a string, a number, and a boolean:

    ```yaml
    meta:
        name: tiny
        version: 2
        hotswap: true
        title: $concat(meta.name, ' v', meta.version, ', hotswap ', meta.hotswap)
    ```

   Ergogen turns the number and the boolean into text, so `meta.title` ends up as `tiny v2, hotswap true`.

The result of the preprocessor is *almost* just a plain JSON object.
The only semantic difference is how numbers are handled. For example, the value `3 * 2` would lead to a string type in JSON, but since it's a mathematical formula, it can also be interpreted as a number.
Ergogen tries this interpretation for every string value, and if it succeeds, it calculates the results and converts them to JSON numbers.
This syntax also works with variables, which we can use to define units (see below).

Otherwise, we can begin with the actual keyboard-related layout...