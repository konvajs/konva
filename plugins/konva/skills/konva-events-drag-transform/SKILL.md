---
name: konva-events-drag-transform
description: Handle interaction in Konva. Use when binding mouse, touch, pointer, click or wheel events on shapes, using event targets and bubbling, making nodes draggable with dragBoundFunc, selecting shapes by clicking or with a selection rectangle, or adding a Konva.Transformer to resize and rotate nodes.
---

# Konva events, drag and drop, and Transformer

Source: `src/Node.ts`, `src/Stage.ts`, `src/DragAndDrop.ts`, `src/shapes/Transformer.ts`. Docs: https://konvajs.org/docs/events/Binding_Events.html, https://konvajs.org/docs/drag_and_drop/Drag_and_Drop.html, https://konvajs.org/docs/select_and_transform/Basic_demo.html.

## Events

Shapes are drawn on a canvas, so DOM listeners on the canvas cannot tell which shape was hit. Bind events on Konva nodes instead:

```js
circle.on('mouseover', () => {
  document.body.style.cursor = 'pointer';
});
circle.on('mouseout', () => {
  document.body.style.cursor = 'default';
});
circle.on('click tap', (e) => {
  console.log(e.target, e.evt);
});
circle.off('mouseover');
```

- Mouse: `mouseover`, `mouseout`, `mouseenter`, `mouseleave`, `mousemove`, `mousedown`, `mouseup`, `wheel`, `click`, `dblclick`, `contextmenu`.
- Touch: `touchstart`, `touchmove`, `touchend`, `touchcancel`, `tap`, `dbltap`.
- Pointer: `pointerdown`, `pointermove`, `pointerup`, `pointercancel`, `pointerover`, `pointerenter`, `pointerout`, `pointerleave`, `pointerclick`, `pointerdblclick`.
- Drag: `dragstart`, `dragmove`, `dragend`. Transform: `transformstart`, `transform`, `transformend`.

Handler details:

- The handler receives a Konva event object: `e.target` (the node that was hit), `e.currentTarget` (the node the handler is bound to), `e.evt` (the native DOM event), `e.type`, `e.pointerId`. Set `e.cancelBubble = true` to stop bubbling.
- Several events can be bound at once with spaces (`'mousedown touchstart'`). Namespaces work too: `node.on('click.myfeature', fn)` and `node.off('.myfeature')`.
- Events bubble from the shape up through groups, the layer and the stage. Delegate to descendants with a selector: `layer.on('click', '.item', function (e) { ... })`. Inside the handler `this` (and `e.currentTarget`) is the matched descendant.
- Pointer position: `stage.getPointerPosition()` returns `{ x, y }` in stage coordinates (or `null`), and `node.getRelativePointerPosition()` returns it in the node's own coordinates, accounting for transforms.
- Hit testing without an event: `stage.getIntersection({ x, y })` returns the top shape at that point, or `null`.
- `listening(false)` makes a node (and its children) ignore pointer events. `hitStrokeWidth` sets how wide a stroke is for hit detection, which helps with thin lines.
- Attribute changes fire `<attr>Change` events, for example `rect.on('xChange', (e) => console.log(e.oldVal, e.newVal))`.
- `fire(type, evt, bubble)` dispatches custom events.

## Drag and drop

```js
const shape = new Konva.Rect({
  x: 10,
  y: 10,
  width: 80,
  height: 80,
  fill: 'red',
  draggable: true,
});
shape.on('dragstart', () => shape.moveToTop());
shape.on('dragend', (e) => console.log(e.target.position()));
```

- A drag starts after the pointer moves `Konva.dragDistance` pixels (default 3). Override it per node with `dragDistance`.
- `dragBoundFunc(pos)` constrains dragging. It receives and must **return the absolute position**:

```js
shape.dragBoundFunc(function (pos) {
  return { x: this.getAbsolutePosition().x, y: pos.y }; // vertical only
});
```

- `startDrag()` and `stopDrag()` control a drag from code, and `isDragging()` reports its state.

## Click selection with a Transformer

```js
const tr = new Konva.Transformer();
layer.add(tr);

stage.on('click tap', (e) => {
  if (e.target === stage) {
    tr.nodes([]); // clicked empty space: deselect
    return;
  }
  if (e.target.hasName('selectable')) {
    tr.nodes([e.target]);
  }
});
```

Add the Transformer to the same layer as the nodes it controls, after them, so its handles draw on top.

## Transformer options

| Option                                                                                                                                 | Meaning                                                                                                                                        |
| -------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `nodes`                                                                                                                                | array of nodes to transform (`tr.nodes([...])`, `tr.nodes()` to read)                                                                          |
| `resizeEnabled`                                                                                                                        | show resize anchors (default `true`)                                                                                                           |
| `rotateEnabled`                                                                                                                        | allow rotation (default `true`)                                                                                                                |
| `enabledAnchors`                                                                                                                       | subset of `'top-left'`, `'top-center'`, `'top-right'`, `'middle-left'`, `'middle-right'`, `'bottom-left'`, `'bottom-center'`, `'bottom-right'` |
| `keepRatio`                                                                                                                            | keep aspect ratio when dragging corner anchors                                                                                                 |
| `flipEnabled`                                                                                                                          | allow flipping when an anchor crosses the opposite side (default `true`)                                                                       |
| `rotationSnaps`, `rotationSnapTolerance`                                                                                               | angles in degrees to snap to, and the tolerance (default 5)                                                                                    |
| `rotateMode`                                                                                                                           | `'handle'` (default), `'corners'` or `'both'`                                                                                                  |
| `centeredScaling`                                                                                                                      | scale around the centre                                                                                                                        |
| `padding`                                                                                                                              | space between the nodes and the border                                                                                                         |
| `boundBoxFunc(oldBox, newBox)`                                                                                                         | return the new box, or `oldBox` to reject the change (for size limits)                                                                         |
| `borderStroke`, `borderStrokeWidth`, `borderDash`, `anchorFill`, `anchorStroke`, `anchorSize`, `anchorCornerRadius`, `anchorStyleFunc` | styling                                                                                                                                        |

```js
const tr = new Konva.Transformer({
  nodes: [rect],
  flipEnabled: false,
  rotationSnaps: [0, 90, 180, 270],
  boundBoxFunc: (oldBox, newBox) =>
    Math.abs(newBox.width) < 10 || Math.abs(newBox.height) < 10
      ? oldBox
      : newBox,
});
```

Notes:

- The Transformer resizes by changing the node's **scale** (`scaleX`, `scaleY`), not its `width` and `height`. To store width and height instead, bake the scale in on `transformend`:

```js
rect.on('transformend', () => {
  rect.width(Math.max(5, rect.width() * rect.scaleX()));
  rect.height(Math.max(5, rect.height() * rect.scaleY()));
  rect.scaleX(1);
  rect.scaleY(1);
});
```

- `attachTo(node)`, `setNode(node)` and `node(node)` are deprecated. Use `nodes([node])`. `detach()` clears the selection.
- Listen for `transformstart`, `transform` and `transformend` on the Transformer or on the transformed nodes.
- The Transformer cannot be a child of a node it transforms. If a selected node changes without setting an attribute, call `tr.forceUpdate()`.
- Snapping to other objects and alignment guides are not built in.

## Selection rectangle (multi-select)

Draw a temporary `Rect` while dragging on empty space, then select nodes whose client rects overlap it with `Konva.Util.haveIntersection(box, node.getClientRect())`, and pass the result to `tr.nodes(selected)`. Compare in the same coordinate space when the stage is scaled or moved.
