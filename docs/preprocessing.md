---
sidebar_position: 2
---

# Preprocessing

Ergogen does a separate preprocessor pass on the config before starting to interpret it.
This consists of four steps, run in order, each working on the result of the one before:

1. **Unnesting**: any object key containing dots (as in, `.`s) will be unnested. This allows the use of the so called "dot notation". For example, `nested.key.definition: value` will turn into `{nested: {key: {definition: value}}}` in the preprocessed config object.


2. **Inheritance**: the `$extends` key can be used in any declaration to inherit values from another declaration. Extension happens according to the following rules:
    - if the new value is missing or `null`, the old value is kept (an empty YAML value like `key:` is `null`, so it doesn't erase anything);
    - if the new value is `$unset`, the key is removed, whatever the old value was;
    - if the two values have different types, the new value replaces the old one;
    - if both values are objects, they are merged key by key, recursively;
    - if both values are arrays, they are merged index by index, recursively, so a `null` element keeps the old element in its slot;
    - and if both values are plain values of the same type (two numbers, say), the new one wins.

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

   The array rule is the one that tends to catch people out, since a shorter list only replaces the first few elements and nothing gets appended:

    ```yaml
    parent:
        list: [a, b, c]
    child:
        $extends: parent
        list: [x]
    ```

   Here, `child.list` ends up as `[x, b, c]`, not `[x]` or `[a, b, c, x]`.


3. **Parameterization**: allows regex replacements within declarations. Take the following declaration as a starting point:

    ```yaml
    top:
        value: placeholder
        double_value: placeholder * 2
        $params: [placeholder]
        $args: [3]
    ```

   In this case, every occurrence of the value "placeholder" will be replaced with "3", which allows us to define it only once and still use it in multiple places (kind of like a pseudo-variable).
   Since inheritance has already run by then, `$params` and `$args` can also come from a parent declaration.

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
        $args: [,value2]
    ```

   Here, the grandparent defines two different parameters, but only the child knows both arguments that should be substituted. This would lead to an error at the parent's level, because it has two parameters, and only one argument. But, assuming that this is just an intermediary abstract declaration and we wouldn't want to use it anyway, we can just declare `$skip: true`.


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