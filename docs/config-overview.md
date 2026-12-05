---
sidebar_position: 1
---

# Config overview

The heart of Ergogen is a single YAML config file.
If you prefer JSON, feel free to use it instead: any JSON document is also valid YAML, so Ergogen reads it the same way.
You can even write the config in JavaScript.
When the input isn't valid YAML, Ergogen runs it as the body of a function, so your code has to `return` the config object.
A JSON export from the [Keyboard Layout Editor](http://www.keyboard-layout-editor.com/) (KLE) works too.
Ergogen recognizes it, converts its keys into points, and switches on debug mode, since at that stage you're usually only after the points.
Ergogen tells these formats apart by what's in the file, not by its extension.
On the command line, you can also hand over a bundle instead of a single file: a `.zip` or `.ekb` archive, or a folder, holding the config along with custom footprints, templates, or outlines.
For the details, check the [file formats section](./formats.md).

Whatever the format, the data you give Ergogen can contain the following keys:

```yaml
meta: <metadata> # optional
units: <units config...> # optional
points: <points config...> # required
outlines: <outline config...> #optional
cases: <case config...> #optional
pcbs: <pcb config...> #optional
```

### [`meta`](./metadata.md)
Provides a place to declare metadata about the board, the author, the required Ergogen version, etc.

### [`units`](./units.md)
Allows users to set additional units (read, variables) which can be used in the rest of the config.

### [`points`](./points.md)
Describes the core of the layout: the positions of the keys.

### [`outlines`](./outlines.md)
Uses the specified `points` to generate plate, case, and PCB outlines.  

### [`cases`](./cases.md)
Details how the case outlines are to be 3D-ized to form a 3D-printable object.  

### [`pcbs`](./pcbs.md)
Used to configure KiCAD PCB templates.


<hr/>

In the following sections we'll have an in-depth look into each of these.
There's also a completely separate [preprocessing](./preprocessing.md) step to help reduce unnecessary repetition.
Of course, if the declarative nature of the config is still not terse enough (despite the preprocessor, the built-in YAML references, and the Ergogen-based inheritance detailed later), there's nothing stopping you from writing code that generates the config.
It brings the game to yet another abstraction level higher, so that you can use branching, loops, and parametric functions to compose a "drier" keyboard definition.