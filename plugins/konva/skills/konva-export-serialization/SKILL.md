---
name: konva-export-serialization
description: Export and save Konva drawings. Use when turning a stage, layer, group or shape into a PNG, JPEG, canvas, Blob or image with toDataURL, toBlob, toCanvas or toImage, exporting at high resolution with pixelRatio, cropping an export, or saving and restoring a scene with toJSON, toObject and Node.create.
---

# Konva export and serialization

Every node (stage, layer, group or shape) can be exported. Source: `src/Node.ts` (`_toKonvaCanvas`, `toCanvas`, `toDataURL`, `toImage`, `toBlob`, `toObject`, `toJSON`, `Node.create`).

## Image export

```js
// data URL (synchronous). Default is image/png.
const url = stage.toDataURL();
const jpeg = stage.toDataURL({ mimeType: 'image/jpeg', quality: 0.8 });

// Blob (Promise). Works in Web Workers, where toDataURL is not available.
const blob = await stage.toBlob({ mimeType: 'image/png' });

// HTMLImageElement (Promise)
const img = await stage.toImage();

// raw canvas element
const canvas = layer.toCanvas();
```

Export options (`CanvasConfig` / `ImageConfig`):

| Option                      | Meaning                                                                                            |
| --------------------------- | -------------------------------------------------------------------------------------------------- |
| `x`, `y`, `width`, `height` | crop rectangle in the node's coordinate space. By default the export covers the node's client rect |
| `pixelRatio`                | scale of the output. **Defaults to 1**, not to the device pixel ratio                              |
| `mimeType`                  | `'image/png'` (default) or `'image/jpeg'`, `'image/webp'` where the browser supports it            |
| `quality`                   | 0 to 1 for lossy formats                                                                           |
| `imageSmoothingEnabled`     | set `false` for crisp pixel-art scaling                                                            |
| `callback`                  | optional callback that also receives the result                                                    |

`toDataURL`, `toImage` and `toBlob` also accept `callback`. `toImage` and `toBlob` return promises and reject on failure.

## High-resolution export

```js
const url = stage.toDataURL({ pixelRatio: 3 });
```

The output size is the crop size multiplied by `pixelRatio`. Browsers cap canvas width, height and area, and going past the limit can give a blank image instead of an error, so keep large exports within reasonable bounds or export in tiles.

To export only part of the scene:

```js
const url = stage.toDataURL({
  x: 100,
  y: 50,
  width: 300,
  height: 200,
  pixelRatio: 2,
});
```

To download the result in the browser:

```js
function download(uri, name) {
  const link = document.createElement('a');
  link.download = name;
  link.href = uri;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
download(stage.toDataURL({ pixelRatio: 2 }), 'drawing.png');
```

Export notes:

- Transformer handles and selection rectangles are normal nodes, so hide them (`tr.hide()`, or `tr.nodes([])`) before exporting if they should not appear, then show them again.
- Cross-origin images without CORS headers taint the canvas, and `toDataURL`/`toBlob` then throw a security error. Load such images with `crossOrigin = 'anonymous'`.
- In Node, load a canvas backend first (see the README). In a Web Worker use `toBlob()`.

## JSON serialization

```js
const json = stage.toJSON(); // JSON string
const obj = stage.toObject(); // plain object { attrs, className, children }

// restore
const restored = Konva.Node.create(json, 'container'); // container only needed for a stage
```

- `toObject()` keeps `attrs`, `className` and `children`. Non-plain objects such as image elements, functions and event handlers are **not** serialized, and filters are saved only by their string names.
- After `Node.create`, re-attach images, custom `sceneFunc`/`hitFunc` functions and event listeners yourself.
- The docs recommend `toJSON()`/`Node.create()` only for small apps. For editors and undo/redo, keep your own application state (for example an array of shape configs), save that, and rebuild or update the nodes from it. See https://konvajs.org/docs/data_and_serialization/Best_Practices.html.
