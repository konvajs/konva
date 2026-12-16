---
name: react-konva
description: Use Konva from React with react-konva. Use when rendering Stage, Layer and shape components in JSX, handling events and drag and drop through props, keeping canvas state in React state, reaching the underlying Konva node through a ref, attaching a Transformer, exporting the stage as an image, or drawing custom shapes and images.
---

# react-konva

`react-konva` provides declarative React bindings for Konva. Konva shapes become React components with the same attributes as props. Docs: https://konvajs.org/docs/react/index.html.

## Install

The react-konva major version must match the React major version:

```bash
npm install react-konva konva      # React 19
npm install react-konva@18 konva   # React 18
```

react-konva works in the browser only and is not supported in React Native.

## Basic canvas

```jsx
import { useState } from 'react';
import { Stage, Layer, Rect, Circle, Text } from 'react-konva';

const App = () => {
  const [rectPosition, setRectPosition] = useState({ x: 20, y: 50 });
  return (
    <Stage width={window.innerWidth} height={window.innerHeight}>
      <Layer>
        <Text text="Try to drag shapes" fontSize={15} />
        <Rect
          x={rectPosition.x}
          y={rectPosition.y}
          width={100}
          height={100}
          fill="red"
          shadowBlur={10}
          draggable
          onDragEnd={(e) => setRectPosition(e.target.position())}
        />
        <Circle x={200} y={100} radius={50} fill="green" draggable />
      </Layer>
    </Stage>
  );
};
```

- `Stage` creates its own container, so it takes no `container` prop. It still needs `width` and `height`.
- Keep the same hierarchy as Konva: `Stage` → `Layer` → shapes or groups.
- Props map to Konva attributes. Changing a prop updates the node.

## Events

Any Konva event is available as an `onEventName` prop: `onMouseDown` for `mousedown`, `onClick`, `onTap`, `onDragStart`, `onDragMove`, `onDragEnd`, `onTransformEnd`, and so on. The handler receives the Konva event object, so `e.target` is the Konva node and `e.evt` is the native event.

```jsx
<Circle onClick={(e) => console.log(e.target)} onMouseEnter={() => {}} />
```

react-konva lowercases the part after `on`, so both `onMouseOver` and `onMouseover` work. The TypeScript types use camel case (`onMouseOver`, `onDblClick`).

## State

Treat the canvas as a view of React state. Keep shape data in state, render shapes from it, and write changes back from `onDragEnd` or `onTransformEnd`. Render lists with `map` and a stable `key`. This also makes undo/redo straightforward: store snapshots of the state array.

## Refs to Konva nodes

Use a ref when you need the Konva API directly, for example for export or animations:

```jsx
const shapeRef = useRef(null);
useEffect(() => {
  console.log(shapeRef.current); // the Konva.Circle instance
}, []);
<Circle ref={shapeRef} radius={50} fill="red" />;
```

## Transformer

There is no purely declarative Transformer. Render a `<Transformer>` and attach nodes through its ref:

```jsx
const shapeRef = useRef();
const trRef = useRef();

useEffect(() => {
  if (isSelected) {
    trRef.current.nodes([shapeRef.current]);
  }
}, [isSelected]);

<Rect
  ref={shapeRef}
  {...shapeProps}
  draggable
  onClick={onSelect}
  onTap={onSelect}
  onTransformEnd={() => {
    const node = shapeRef.current;
    const scaleX = node.scaleX();
    const scaleY = node.scaleY();
    node.scaleX(1);
    node.scaleY(1);
    onChange({
      ...shapeProps,
      x: node.x(),
      y: node.y(),
      width: Math.max(5, node.width() * scaleX),
      height: Math.max(5, node.height() * scaleY),
    });
  }}
/>;
{
  isSelected && (
    <Transformer
      ref={trRef}
      flipEnabled={false}
      boundBoxFunc={(oldBox, newBox) =>
        Math.abs(newBox.width) < 5 || Math.abs(newBox.height) < 5
          ? oldBox
          : newBox
      }
    />
  );
}
```

The Transformer changes the node's scale, not its width and height, so bake the scale into the size on `transformend` as above. Deselect when the empty stage is clicked: `e.target === e.target.getStage()` in a Stage `onMouseDown`/`onTouchStart` handler.

## Export

```jsx
const stageRef = useRef(null);
const handleExport = () => {
  const uri = stageRef.current.toDataURL({ pixelRatio: 2 });
};
<Stage width={width} height={height} ref={stageRef}>
  ...
</Stage>;
```

`toDataURL()`, `toBlob()` and `toImage()` work as in plain Konva. `pixelRatio` defaults to 1, and very large exports can hit browser canvas limits and come out blank.

## Images and custom shapes

- Load images with the `use-image` hook: `const [image] = useImage(src, 'anonymous'); return <Image image={image} {...rest} />;`.
- Custom drawing uses `<Shape sceneFunc={(context, shape) => { ...; context.fillStrokeShape(shape); }} />`. Call `context.fillStrokeShape(shape)` so fill, stroke and shadows are applied.

## Pitfalls

- Do not mix imperative Konva changes with React props for the same attribute unless you write the result back to state, or the next render will overwrite it.
- Filters need a cached node: call `ref.current.cache()` in an effect.
