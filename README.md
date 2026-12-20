<p align="center">
  <img src="https://konvajs.org/img/icon.png" alt="Konva logo" height="60" />
</p>

<h1 align="center">Konva</h1>

<p align="center"><strong>Build interactive graphics, editors, and diagrams for the web.</strong></p>

[![npm downloads](https://img.shields.io/npm/dw/konva.svg)](https://www.npmjs.com/package/konva)
[![npm version](https://badge.fury.io/js/konva.svg)](https://badge.fury.io/js/konva)
[![Financial Contributors on Open Collective](https://opencollective.com/konva/all/badge.svg?label=financial+contributors)](https://opencollective.com/konva)
[![Build Status](https://github.com/konvajs/konva/actions/workflows/test-browser.yml/badge.svg)](https://github.com/konvajs/konva/actions/workflows/test-browser.yml)
[![Build Status](https://github.com/konvajs/konva/actions/workflows/test-node.yml/badge.svg)](https://github.com/konvajs/konva/actions/workflows/test-node.yml)
[![CDNJS version](https://img.shields.io/cdnjs/v/konva.svg)](https://cdnjs.com/libraries/konva)

Konva is an open-source 2D canvas framework for interactive graphics. Its scene graph gives each shape its own events, drag behavior, transforms, animation, cache, and export controls.

Use Konva for design editors, whiteboards, diagrams, annotations, maps, and other visual tools. Konva is MIT licensed and does not require a license key.

This repository began as a GitHub fork of [ericdrowell/KineticJS](https://github.com/ericdrowell/KineticJS).

- **Visit:** The [Home Page](https://konvajs.org/) and follow on [Twitter](https://twitter.com/lavrton)
- **Discover:** [Tutorials](https://konvajs.org/docs/index.html), [API Documentation](https://konvajs.org/api/Konva.html)
- **Try it:** [Canvas Editor](https://konvajs.org/docs/sandbox/Canvas_Editor.html), [Free Drawing](https://konvajs.org/docs/sandbox/Free_Drawing.html), [Image Crop](https://konvajs.org/docs/sandbox/Canvas_Crop_Image.html), [Window Frame Designer](https://konvajs.org/docs/sandbox/Window_Frame_Designer.html), and [more demos](https://konvajs.org/docs/sandbox.html)
- **Used by:** [Polotno](https://polotno.com/?utm_source=konvajs) (design editor SDK) and many others — see the full showcase on the [home page](https://konvajs.org/)
- **Help:** [StackOverflow](https://stackoverflow.com/questions/tagged/konvajs), [Discord Chat](https://discord.gg/8FqZwVT)
- **Support the project:** [Star Konva on GitHub](https://github.com/konvajs/konva)

[![A Konva Transformer around a selected image](https://konvajs.org/assets/demos/image-resize-min.png)](https://konvajs.org/docs/select_and_transform/Basic_demo.html)

## Framework integrations

| Framework | Package                                                      | Documentation                                                |
| --------- | ------------------------------------------------------------ | ------------------------------------------------------------ |
| React     | [`react-konva`](https://www.npmjs.com/package/react-konva)   | [React guide](https://konvajs.org/docs/react/index.html)     |
| Vue       | [`vue-konva`](https://www.npmjs.com/package/vue-konva)       | [Vue guide](https://konvajs.org/docs/vue/index.html)         |
| Svelte    | [`svelte-konva`](https://www.npmjs.com/package/svelte-konva) | [Svelte guide](https://konvajs.org/docs/svelte/index.html)   |
| Angular   | [`ng2-konva`](https://www.npmjs.com/package/ng2-konva)       | [Angular guide](https://konvajs.org/docs/angular/index.html) |

# Quick Look

```javascript
import Konva from 'konva';

const container = document.createElement('div');
document.body.appendChild(container);

const stage = new Konva.Stage({ container, width: 600, height: 400 });
const layer = new Konva.Layer();
const box = new Konva.Rect({
  x: 50,
  y: 50,
  width: 120,
  height: 80,
  fill: '#00a8e8',
  draggable: true,
});

layer.add(box);
stage.add(layer);
```

> **Building a full design editor?** [Polotno](https://polotno.com/?utm_source=konvajs&utm_medium=readme&utm_content=konva) is a commercial design editor SDK built on Konva by the Konva maintainers. It ships templates, text editing, and export, so you integrate an editor instead of building one: `npm install polotno`.

# Browsers support

Konva works in modern mobile and desktop browsers that support ES2018.

# Debugging

The Chrome inspector simply shows the canvas element. To see the Konva objects and their details, install the konva-dev extension at https://github.com/konvajs/konva-devtool.

# Loading and installing Konva

Konva supports UMD loading. So you can use all possible variants to load the framework into your project:

### Load Konva via classical `<script>` tag from CDN:

```html
<script src="https://unpkg.com/konva@10/konva.min.js"></script>
```

### Install with npm:

```bash
npm install konva
```

```javascript
// The modern way (e.g. an ES6-style import for webpack, parcel)
import Konva from 'konva';
```

#### Typescript usage

Add DOM definitions into your `tsconfig.json`:

```
{
  "compilerOptions": {
    "lib": [
        "es6",
        "dom"
    ]
  }
}
```

### 3 Minimal bundle

```javascript
import Konva from 'konva/lib/Core';
// Now you have a Konva object with Stage, Layer, FastLayer, Group, Shape and some additional utils function.
// Also core currently already have support for drag&drop and animations.
// BUT there are no shapes (rect, circle, etc), no filters.

// but you can simply add anything you need:
import { Rect } from 'konva/lib/shapes/Rect';
// importing a shape will automatically inject it into Konva object

var rect1 = new Rect();
// or:
var shape = new Konva.Rect();

// for filters you can use this:
import { Blur } from 'konva/lib/filters/Blur';
```

#### Experimental HTML shape

In browsers with [HTML-in-Canvas](https://developer.chrome.com/docs/web-platform/html-in-canvas), import the shape explicitly to register it on either the default Konva import or Core.

```js
import Konva from 'konva';
import 'konva/lib/shapes/Html';

const element = document.createElement('button');
element.textContent = 'Save';
const button = new Konva.Html({ element, interactive: true });
layer.add(button);
```

The default bundle omits this shape. Use `interactive: true` for native input and `await button.ready()` before exporting from a visible stage.

### 4 NodeJS env

In order to run `konva` in nodejs environment you also need to install `canvas`, `skia-canvas` or `@napi-rs/canvas` package manually for rendering backend.

```bash
npm install konva canvas # or skia-canvas, or @napi-rs/canvas
```

Use the same scene graph API for server-side rendering and omit the stage's `container` attribute. DOM events require a browser, and canvas feature support depends on the selected backend.

```js
import Konva from 'konva';
import 'konva/canvas-backend'; // or 'konva/skia-backend', or 'konva/napi-backend'

const stage = new Konva.Stage({
  width: 500,
  height: 500,
});
// Add shapes and export the stage with the usual Konva drawing API.
```

A backend module also sets the global `DOMMatrix` and `Path2D`. To leave globals alone, or to use another canvas library, pass it to `Konva.setCanvasBackend()`. `Konva.getCanvasBackend()` returns the name of the active one, or `null` before one is set:

```js
import { Canvas, Image, Path2D } from '@napi-rs/canvas';

Konva.setCanvasBackend({
  name: 'my-canvas',
  createCanvas: () => new Canvas(300, 150),
  createImage: () => new Image(), // optional, to load images
  createPath2D: (path) => new Path2D(path), // optional, for Konva.Util.createPath2D()
});
```

Create stages and nodes again after the call: ones created before keep the canvases, gradients and patterns of the old library.

### 5 Web Worker

Konva draws on `OffscreenCanvas` in a Web Worker without setup. Export with `toBlob()`, since `toDataURL()` is not available there, and pass images as `ImageBitmap`. DOM events do not reach a worker; forward them from the page.

# Backers

Konva is maintained by the team behind [Polotno](https://polotno.com/?utm_source=konvajs&utm_medium=readme&utm_content=konva-backers), a commercial design editor SDK built on Konva, which sponsors ongoing development.

![https://simpleshow.com](https://avatars.githubusercontent.com/u/99720652?s=200&v=4 'https://simpleshow.com')
![https://www.notably.ai/](https://avatars.githubusercontent.com/u/80046841?s=200&v=4 'https://www.notably.ai/')

- [myposter GmbH](https://www.myposter.de/)
- [queue.gg](https://queue.gg/)

# Change log

See [CHANGELOG.md](https://github.com/konvajs/konva/blob/master/CHANGELOG.md).

## Building the Konva Framework

To make a full build run `npm run build`. The command will compile all typescript files, combine then into one bundle and run minifier.

## Testing

Konva uses Mocha for testing.

- If you need run test only one time run `npm run test`.
- While developing it is easy to use `npm start`. Just run it and go to [http://localhost:1234/unit-tests.html](http://localhost:1234/unit-tests.html). The watcher will rebuild the bundle on any change.
- With the same server running, open the [HTML shape demos](http://localhost:1234/html.html) in a supported browser.

Konva is covered with hundreds of tests and well over a thousand assertions.
For each feature or bug fix, write a failing test first, implement the behavior, then verify that the test passes (test-driven development).

# Pull Requests

For changes to Konva's behavior, **link to the affected product, company, or project** and explain what happened there. You can also link to the original user report. For private work, describe the product and your role.

A test or demo alone doesn't establish user impact. We may close PRs without that context before reviewing the code.

For new shapes or APIs, please discuss the use case in an issue first. Before submitting, make sure `npm run test` passes.

## Contributors

### Financial Contributors

Become a financial contributor and help us sustain our community. [[Contribute](https://opencollective.com/konva/contribute)]

#### Individuals

<a href="https://opencollective.com/konva"><img src="https://opencollective.com/konva/individuals.svg?width=890"></a>

#### Organizations

Support this project with your organization. Your logo will show up here with a link to your website. [[Contribute](https://opencollective.com/konva/contribute)]

<a href="https://opencollective.com/konva/organization/0/website"><img src="https://opencollective.com/konva/organization/0/avatar.svg"></a>
<a href="https://opencollective.com/konva/organization/1/website"><img src="https://opencollective.com/konva/organization/1/avatar.svg"></a>
<a href="https://opencollective.com/konva/organization/2/website"><img src="https://opencollective.com/konva/organization/2/avatar.svg"></a>
<a href="https://opencollective.com/konva/organization/3/website"><img src="https://opencollective.com/konva/organization/3/avatar.svg"></a>
<a href="https://opencollective.com/konva/organization/4/website"><img src="https://opencollective.com/konva/organization/4/avatar.svg"></a>
<a href="https://opencollective.com/konva/organization/5/website"><img src="https://opencollective.com/konva/organization/5/avatar.svg"></a>
<a href="https://opencollective.com/konva/organization/6/website"><img src="https://opencollective.com/konva/organization/6/avatar.svg"></a>
<a href="https://opencollective.com/konva/organization/7/website"><img src="https://opencollective.com/konva/organization/7/avatar.svg"></a>
<a href="https://opencollective.com/konva/organization/8/website"><img src="https://opencollective.com/konva/organization/8/avatar.svg"></a>
<a href="https://opencollective.com/konva/organization/9/website"><img src="https://opencollective.com/konva/organization/9/avatar.svg"></a>
