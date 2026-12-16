---
name: konva-scene-graph
description: Build a Konva canvas with the scene graph. Use when creating a Stage, Layers, Groups and shapes (Rect, Circle, Line, Text, Image and others), setting positions, styles, offsets and clipping, finding nodes by id, name or type, caching nodes or applying filters, or animating with Tween, node.to() or Animation.
---

# Konva scene graph

Konva is a 2D canvas framework. Its scene graph is **Stage → Layer → Group / Shape**. The stage may only contain layers (`Layer` or `FastLayer`), and a layer may only contain groups and shapes. Everything else throws (`You may only add layers to the stage.`, `You may only add groups and shapes to a layer.`).

Source: `src/Stage.ts`, `src/Layer.ts`, `src/Group.ts`, `src/Node.ts`, `src/Container.ts`, `src/Shape.ts`, `src/shapes/`. Docs: https://konvajs.org/docs/ and API reference https://konvajs.org/api/Konva.html.

## Install and import

```bash
npm install konva
```

```js
import Konva from 'konva';
```

From a CDN: `<script src="https://unpkg.com/konva@10/konva.min.js"></script>`. For a minimal bundle, import `konva/lib/Core` (Stage, Layer, FastLayer, Group, Shape, drag and drop, animation) and then each shape you need, for example `import { Rect } from 'konva/lib/shapes/Rect';`.

## Minimal stage

```js
const stage = new Konva.Stage({
  container: 'container',
  width: 600,
  height: 400,
});
const layer = new Konva.Layer();
stage.add(layer);

const rect = new Konva.Rect({
  x: 50,
  y: 50,
  width: 120,
  height: 80,
  fill: '#00a8e8',
  stroke: 'black',
  strokeWidth: 2,
  cornerRadius: 6,
});
layer.add(rect);
```

- `container` is a div element or the **id** of a div.
- Attributes are set through the config object or through getters/setters: `rect.x()`, `rect.x(10)`, `rect.setAttrs({...})`, `rect.getAttrs()`.
- Layers redraw automatically when attributes change. `layer.batchDraw()` schedules a redraw on the next frame, and `layer.draw()` or `stage.draw()` draws immediately.

## Shapes

| Class            | Key attributes                                                                                                       |
| ---------------- | -------------------------------------------------------------------------------------------------------------------- |
| `Rect`           | `width`, `height`, `cornerRadius` (number or array)                                                                  |
| `Circle`         | `radius`                                                                                                             |
| `Ellipse`        | `radiusX`, `radiusY` (or `radius: { x, y }`)                                                                         |
| `Line`           | `points` (`[x1, y1, x2, y2, ...]`), `closed`, `tension`, `bezier`                                                    |
| `Arrow`          | line attributes plus `pointerLength`, `pointerWidth`, `pointerAtBeginning`, `pointerAtEnding`                        |
| `Path`           | `data` (SVG path string)                                                                                             |
| `Text`           | `text`, `fontSize`, `fontFamily`, `fontStyle`, `align`, `verticalAlign`, `padding`, `lineHeight`, `wrap`, `ellipsis` |
| `TextPath`       | `text`, `data`                                                                                                       |
| `Image`          | `image` (image element, canvas or `ImageBitmap`), `crop`                                                             |
| `RegularPolygon` | `sides`, `radius`                                                                                                    |
| `Star`           | `numPoints`, `innerRadius`, `outerRadius`                                                                            |
| `Ring`           | `innerRadius`, `outerRadius`                                                                                         |
| `Arc`            | `innerRadius`, `outerRadius`, `angle`, `clockwise`                                                                   |
| `Wedge`          | `radius`, `angle`, `clockwise`                                                                                       |
| `Label` + `Tag`  | `Label` holds a `Tag` and a `Text`                                                                                   |
| `Sprite`         | `image`, `animations`, `animation`, `frameIndex`, `frameRate`                                                        |

Common shape styling: `fill`, `stroke`, `strokeWidth` (default 2), `dash`, `lineCap`, `lineJoin`, shadow attributes (`shadowColor`, `shadowBlur`, `shadowOpacity`, `shadowOffsetX/Y`), gradients (`fillLinearGradientStartPoint`, `fillLinearGradientEndPoint`, `fillLinearGradientColorStops`, radial equivalents) and pattern fills (`fillPatternImage`, ...). A shape with no fill and no stroke is invisible and not hit-testable in the filled area.

## Node attributes and transforms

Every node has `x`, `y`, `width`, `height`, `rotation` (degrees), `scaleX`, `scaleY` (or `scale: { x, y }`), `skewX`, `skewY`, `offsetX`, `offsetY`, `opacity`, `visible`, `listening`, `draggable`, `dragBoundFunc`, `id`, `name`.

- `offsetX/offsetY` move the origin used for rotation and scaling. Set the offset to half the size to rotate a rect around its centre.
- `position()`, `move({ x, y })`, `rotate(deg)`, `getAbsolutePosition()`, `setAbsolutePosition(pos)`, `getAbsoluteTransform()`, `getClientRect({ skipTransform, skipShadow, skipStroke, relativeTo })`.
- Z-order: `moveToTop()`, `moveUp()`, `moveDown()`, `moveToBottom()`, `zIndex(n)`, `getZIndex()`.
- Tree: `add(...children)`, `remove()`, `destroy()`, `removeChildren()`, `destroyChildren()`, `getChildren()`, `moveTo(container)`, `clone(attrs)`, `getParent()`, `getLayer()`, `getStage()`.
- Containers can clip: `clip: { x, y, width, height }` (or `clipX`, `clipY`, `clipWidth`, `clipHeight`) or `clipFunc(ctx)`.

## Selectors

`find(selector)` returns an array of descendants, `findOne(selector)` returns the first match or `undefined`.

```js
stage.findOne('#rect1'); // by id
layer.find('.handle'); // by name (name can hold several space-separated names)
layer.find('Rect'); // by class name
layer.find('Shape'); // by node type
layer.find('#a, .b'); // comma-separated selectors
layer.find((node) => node.getAbsoluteOpacity() < 1); // predicate function
```

## Caching and filters

Filters only work on a cached node, so call `cache()` first:

```js
image.cache();
image.filters([Konva.Filters.Blur]);
image.blurRadius(10);
```

`Konva.Filters` includes `Blur`, `Brighten`, `Brightness`, `Contrast`, `Emboss`, `Enhance`, `Grayscale`, `HSL`, `HSV`, `Invert`, `Kaleidoscope`, `Mask`, `Noise`, `Pixelate`, `Posterize`, `RGB`, `RGBA`, `Sepia` and others (see `src/filters/`). Call `cache()` again after changing the node, and `clearCache()` to drop the cache. Caching also speeds up complex nodes that rarely change.

## Animation

- `node.to({ x: 50, duration: 0.5, easing: Konva.Easings.EaseInOut, onFinish })` creates a tween, plays it and destroys it when it finishes.
- `new Konva.Tween({ node, duration, easing, yoyo, onUpdate, onFinish, onReset, ...targetAttrs })` with `play()`, `pause()`, `reverse()`, `reset()`, `seek(seconds)`, `finish()`, `destroy()`. `duration` is in **seconds** (default 0.3). The node must already be in a layer. Easings live on `Konva.Easings` (`Linear`, `EaseIn`, `EaseOut`, `EaseInOut`, `StrongEaseInOut`, `BackEaseOut`, `ElasticEaseOut`, `BounceEaseOut`, ...).
- `new Konva.Animation((frame) => { ... }, layer)` calls the function every frame with `frame.time`, `frame.timeDiff`, `frame.lastTime` and `frame.frameRate`. Return `false` to skip the redraw. Control it with `start()` and `stop()`.

## Node.js and workers

In Node, install a backend (`canvas`, `skia-canvas` or `@napi-rs/canvas`) and import it, for example `import 'konva/canvas-backend';`. Omit `container`. In a Web Worker, Konva draws on `OffscreenCanvas`; export with `toBlob()`, because `toDataURL()` is not available there.

## Pitfalls

- Adding a shape directly to the stage throws. Add it to a layer.
- `rotation` is in degrees, not radians.
- Filters have no effect until the node is cached.
- Layers are separate canvases. Use a few of them (static background, moving content, UI), not one per shape.
