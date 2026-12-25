import { assert } from 'chai';
import type { Transformer } from '../../src/shapes/Transformer.ts';
import type { Rect } from '../../src/shapes/Rect.ts';
import type { Shape } from '../../src/Shape.ts';
import type { Stage } from '../../src/Stage.ts';

import {
  addStage,
  isNode,
  Konva,
  simulateMouseDown as sd,
  simulateMouseMove as sm,
  simulateMouseUp as su,
  assertAlmostEqual,
  countCalls,
  simulateTouchStart,
  simulateTouchEnd,
  nextFrame,
} from './test-utils.ts';

function simulateMouseDown(
  tr: Transformer,
  pos: { x: number; y: number; button?: number }
) {
  sd(tr.getStage()!, pos);
}

function simulateMouseMove(
  tr: Transformer,
  pos: {
    target?: Shape | null;
    x: number;
    y: number;
    button?: number;
    altKey?: boolean;
    shiftKey?: boolean;
  }
) {
  const stage = tr.getStage()!;
  const top = stage?.content?.getBoundingClientRect().top ?? 0;
  tr._handleMouseMove({
    ...pos,
    clientX: pos.x,
    clientY: pos.y + top,
  });
  sm(stage, pos);
}

function simulateMouseUp(tr: Transformer, pos = { x: 0, y: 0 }) {
  const stage = tr.getStage()!;
  const top = stage.content?.getBoundingClientRect().top ?? 0;
  tr._handleMouseUp({
    clientX: pos.x,
    clientY: pos.y + top,
  });
  su(stage, pos || { x: 1, y: 1 });
}

// a native-like touch event for the window listeners of a transformer
function touchEvent(
  stage: Stage,
  type: string,
  touches: { id: number; x: number; y: number }[],
  changed = touches
) {
  const top = isNode ? 0 : stage.content.getBoundingClientRect().top;
  const list = (arr) =>
    arr.map((t) => ({ identifier: t.id, clientX: t.x, clientY: t.y + top }));
  return { type, touches: list(touches), changedTouches: list(changed) };
}

// prevents flipping: rejects any box that crossed zero size
const rejectNegativeBox = (oldBox: any, newBox: any) =>
  newBox.width < 0 || newBox.height < 0 ? oldBox : newBox;

describe('Transformer', function () {
  it('updates when selfRectFunc is set or removed', function () {
    const stage = addStage();
    const layer = new Konva.Layer();
    stage.add(layer);
    const shape = new Konva.Shape({
      width: 20,
      height: 20,
      sceneFunc() {},
    });
    const tr = new Konva.Transformer({ nodes: [shape] });
    layer.add(shape, tr);
    assert.equal(tr.width(), 20);
    shape.selfRectFunc(() => ({ x: 0, y: 0, width: 70, height: 20 }));
    assert.equal(tr.width(), 70);
    shape.selfRectFunc(undefined);
    assert.equal(tr.width(), 20);
  });

  it('re-measures a selfRectFunc shape when another selected node changes', function () {
    const stage = addStage();
    const layer = new Konva.Layer();
    stage.add(layer);
    let size = 50;
    const custom = new Konva.Shape({
      x: 10,
      y: 10,
      sceneFunc() {},
      selfRectFunc: () => ({ x: 0, y: 0, width: size, height: size }),
    });
    const other = new Konva.Rect({ x: 200, y: 10, width: 20, height: 20 });
    const tr = new Konva.Transformer({ nodes: [custom, other] });
    layer.add(custom, other, tr);
    assert.equal(tr.height(), 50);
    size = 80;
    other.x(201);
    assert.equal(tr.height(), 80);
  });

  // ======================================================
  it('init transformer on simple rectangle', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 100,
      y: 60,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr);

    layer.draw();
    assert.equal(tr.getClassName(), 'Transformer');

    assert.equal(tr.x(), rect.x());
    assert.equal(tr.y(), rect.y());
    assert.equal(tr.width(), rect.width());
    assert.equal(tr.height(), rect.height());

    // manual check of correct position of node
    var handler = tr.findOne('.bottom-right')!;
    var pos = handler.getAbsolutePosition();
    assert.equal(pos.x, rect.x() + rect.width());
    assert.equal(pos.y, rect.y() + rect.height());
  });

  it('mutating default enabledAnchors does not leak into another transformer', function () {
    var tr = new Konva.Transformer();
    tr.enabledAnchors().push('bogus');

    var other = new Konva.Transformer();
    assert.equal(other.enabledAnchors().indexOf('bogus'), -1);
    assert.equal(other.findOne('.bogus'), undefined);
  });

  it('can attach transformer into several nodes', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect1 = new Konva.Rect({
      x: 10,
      y: 10,
      draggable: true,
      width: 100,
      height: 50,
      fill: 'yellow',
    });
    layer.add(rect1);

    var rect2 = new Konva.Rect({
      x: 110,
      y: 60,
      draggable: true,
      width: 100,
      height: 50,
      fill: 'red',
    });

    layer.add(rect2);

    var tr = new Konva.Transformer({
      nodes: [rect1, rect2],
    });
    layer.add(tr);

    layer.draw();
    assert.equal(tr.x(), rect1.x());
    assert.equal(tr.y(), rect1.y());
    assert.equal(tr.width(), rect1.width() + rect2.width());
    assert.equal(tr.height(), rect1.height() + rect2.height());
    assert.equal(tr.rotation(), 0);
  });

  it('try set/get node', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 100,
      y: 60,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var circle = new Konva.Circle({
      x: 10,
      y: 60,
      radius: 100,
      fill: 'red',
    });
    layer.add(circle);

    var tr = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr);

    layer.draw();
    assert.equal(tr.nodes()[0], rect);

    tr.nodes([circle]);
    assert.equal(tr.nodes()[0], circle);
    layer.draw();
  });

  it('try to fit simple rectangle', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 100,
      y: 60,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer();
    layer.add(tr);
    tr.nodes([rect]);

    layer.draw();

    tr._fitNodesInto({
      x: 120,
      y: 60,
      width: 50,
      height: 50,
      rotation: Konva.getAngle(45),
    });

    assert.equal(tr.x(), rect.x());
    assert.equal(Math.round(tr.y()), rect.y());
    assert.equal(tr.width(), 50);
    assert.equal(tr.height(), 50);
    assert.equal(tr.rotation(), rect.rotation());
  });

  it('try to fit simple rotated rectangle', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 50,
      y: 50,
      draggable: true,
      width: 100,
      height: 150,
      fill: 'yellow',
      rotation: 45,
    });
    layer.add(rect);

    var tr = new Konva.Transformer();
    layer.add(tr);
    tr.nodes([rect]);

    layer.draw();

    tr._fitNodesInto({
      x: 50,
      y: 50,
      width: 100,
      height: 150,
      rotation: Konva.getAngle(45),
    });

    assertAlmostEqual(rect.x(), 50);
    assertAlmostEqual(rect.y(), 50);
    assertAlmostEqual(tr.width(), 100);
    assertAlmostEqual(tr.height(), 150);
    assertAlmostEqual(tr.rotation(), rect.rotation());
  });

  it('transformer should follow rotation on single node', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 100,
      y: 60,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr);

    layer.draw();

    rect.rotation(45);
    layer.draw();

    assert.equal(tr.rotation(), 45);
  });

  it('try to fit simple rotated rectangle in group', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var group = new Konva.Group({
      rotation: 45,
      x: 50,
      y: 50,
    });
    layer.add(group);

    var rect = new Konva.Rect({
      draggable: true,
      width: 100,
      height: 150,
      fill: 'yellow',
    });
    group.add(rect);

    var tr = new Konva.Transformer();
    layer.add(tr);
    tr.nodes([rect]);

    layer.draw();

    tr._fitNodesInto({
      x: 50,
      y: 50,
      width: 100,
      height: 150,
      rotation: 0,
    });

    assertAlmostEqual(rect.x(), 0);
    assertAlmostEqual(rect.y(), 0);
    assertAlmostEqual(tr.width(), 100);
    assertAlmostEqual(tr.height(), 150);
    assertAlmostEqual(rect.rotation(), -45);
  });

  it('transformer should follow rotation on single node inside group', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var group = new Konva.Group({
      rotation: 45,
    });
    layer.add(group);

    var rect = new Konva.Rect({
      x: 100,
      y: 60,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    group.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
    });
    group.add(tr);

    layer.draw();

    rect.rotation(45);
    layer.draw();

    assertAlmostEqual(tr.rotation(), 90);
  });

  it('try to fit simple rotated rectangle - 2', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 50,
      y: 50,
      draggable: true,
      width: 100,
      height: 200,
      fill: 'yellow',
      rotation: 45,
    });
    layer.add(rect);

    var tr = new Konva.Transformer();
    layer.add(tr);
    tr.nodes([rect]);

    layer.draw();

    tr._fitNodesInto({
      x: 40,
      y: 40,
      width: 100,
      height: 100,
      rotation: 0,
    });

    assertAlmostEqual(rect.x(), 40);
    assertAlmostEqual(rect.y(), 40);
    assertAlmostEqual(rect.width(), 100);
    assertAlmostEqual(rect.height(), 200);
    assertAlmostEqual(rect.scaleY(), 0.5);
    assertAlmostEqual(rect.rotation(), 0);
  });

  it('rotate around center', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 50,
      y: 50,
      draggable: true,
      width: 100,
      height: 200,
      fill: 'yellow',
      rotation: 45,
    });
    layer.add(rect);

    var tr = new Konva.Transformer();
    layer.add(tr);
    tr.nodes([rect]);

    layer.draw();

    tr._fitNodesInto({
      x: 40,
      y: 40,
      width: 100,
      height: 100,
      rotation: 0,
    });

    assertAlmostEqual(rect.x(), 40);
    assertAlmostEqual(rect.y(), 40);
    assertAlmostEqual(rect.width(), 100);
    assertAlmostEqual(rect.height(), 200);
    assertAlmostEqual(rect.scaleY(), 0.5);
    assertAlmostEqual(rect.rotation(), 0);
  });

  it('change transform of parent', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 50,
      y: 50,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr);

    layer.draw();

    assert.equal(tr.x(), 50, 'first x');

    stage.scaleX(2);
    stage.scaleY(2);

    // check attrs
    assert.equal(tr.x(), 100, 'second x');
    assert.equal(tr.width(), 200);
    // check visual
    var pos = tr.findOne('.top-right')!.getAbsolutePosition();
    assert.equal(pos.x, 300);

    stage.draw();
  });

  it('rotated inside scaled (in one direction) parent', function () {
    var stage = addStage();
    stage.scaleX(2);
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 50,
      y: 50,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr);

    layer.draw();
    tr._fitNodesInto({
      x: 100,
      y: 0,
      width: 50,
      height: 50,
      rotation: Konva.getAngle(45),
    });

    assert.equal(rect.x(), 50);
    assert.equal(rect.skewX(), 0.75);
    assert.equal(rect.skewY(), 0);
  });

  it('try to fit rectangle with skew', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 100,
      y: 60,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
      skewX: 0.5,
      scaleX: 2,
    });
    layer.add(rect);

    var tr = new Konva.Transformer();
    layer.add(tr);
    tr.nodes([rect]);

    layer.draw();

    tr._fitNodesInto({
      x: 120,
      y: 60,
      width: 50,
      height: 50,
      rotation: Konva.getAngle(45),
    });

    assert.equal(tr.x(), rect.x());
    assert.equal(Math.round(tr.y()), rect.y());
    assert.equal(tr.width(), 50);
    assert.equal(tr.height(), 50);
    assert.equal(tr.rotation(), rect.rotation());
    assertAlmostEqual(rect.skewX(), 0.2);
  });

  it('try to resize in draggable stage', function () {
    var stage = addStage();
    stage.draggable(true);
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 50,
      y: 50,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr);
    layer.draw();

    var dragstart = 0;
    var dragmove = 0;
    var dragend = 0;
    stage.on('dragstart', function () {
      dragstart += 1;
    });
    stage.on('dragmove', function () {
      dragmove += 1;
    });
    stage.on('dragend', function () {
      dragend += 1;
    });

    simulateMouseDown(tr, {
      x: 50,
      y: 50,
    });
    simulateMouseMove(tr, {
      x: 60,
      y: 60,
    });
    assert.equal(stage.isDragging(), false);
    assert.equal(dragstart, 0);
    simulateMouseUp(tr, { x: 60, y: 60 });
    assert.equal(dragmove, 0);
    assert.equal(dragend, 0);

    simulateMouseDown(tr, {
      x: 40,
      y: 40,
    });
    sm(stage, {
      x: 45,
      y: 45,
    });
    sm(stage, {
      x: 50,
      y: 50,
    });
    assert.equal(stage.isDragging(), true);
    assert.equal(stage.x(), 10);
    assert.equal(stage.y(), 10);
    su(stage, {
      x: 45,
      y: 45,
    });
  });

  it('try to fit simple rectangle into negative scale', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 0,
      y: 0,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer();
    layer.add(tr);
    tr.nodes([rect]);

    layer.draw();

    var box = {
      x: 100,
      y: 0,
      width: -100,
      height: 100,
      rotation: 0,
    };

    tr._fitNodesInto(box);

    assertAlmostEqual(rect.x(), 100);
    assertAlmostEqual(rect.y(), 0);
    assertAlmostEqual(rect.width(), 100);
    assertAlmostEqual(rect.scaleX(), 1);
    assertAlmostEqual(rect.height(), 100);
    assertAlmostEqual(rect.scaleY(), -1);
    assertAlmostEqual(rect.rotation(), -180);

    layer.draw();
  });
  it('try to fit rectangle with ignoreStroke = false', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 20,
      y: 20,
      width: 100,
      height: 100,
      fill: 'green',
      stroke: 'rgba(0,0,0,0.5)',
      strokeWidth: 40,
      name: 'myCircle',
      draggable: true,
      strokeScaleEnabled: false,
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      ignoreStroke: true,
    });
    layer.add(tr);
    tr.nodes([rect]);

    layer.draw();

    tr._fitNodesInto({
      x: 20,
      y: 20,
      width: 200,
      height: 200,
      rotation: 0,
    });

    assertAlmostEqual(rect.x(), 20);
    assertAlmostEqual(rect.y(), 20);
    assertAlmostEqual(rect.width(), 100);
    assertAlmostEqual(rect.height(), 100);
    assertAlmostEqual(rect.scaleX(), 2);
  });

  it('listen shape changes', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      draggable: true,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer();
    layer.add(tr);
    tr.nodes([rect]);

    layer.draw();
    assert.equal(tr.getClassName(), 'Transformer');

    rect.setAttrs({
      x: 50,
      y: 50,
      width: 100,
      height: 100,
    });
    layer.draw();
    assert.equal(tr.x(), rect.x());
    assert.equal(tr.y(), rect.y());
    assert.equal(tr.width(), rect.width());
    assert.equal(tr.height(), rect.height());
    assert.equal(tr.findOne('.back')?.width(), rect.width());
  });

  it('add transformer for transformed rect', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 150,
      y: 60,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
      rotation: 90,
      scaleY: 1.5,
    });
    layer.add(rect);

    var tr = new Konva.Transformer();
    layer.add(tr);
    tr.nodes([rect]);

    layer.draw();
    assert.equal(tr.getClassName(), 'Transformer');

    layer.draw();

    assert.equal(tr.x(), rect.x());
    assert.equal(tr.y(), rect.y());
    assert.equal(tr.width(), rect.width() * rect.scaleX());
    assert.equal(tr.height(), rect.height() * rect.scaleY());
    assert.equal(tr.rotation(), rect.rotation());
  });

  it('try to fit a transformed rect', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 150,
      y: 60,
      draggable: true,
      width: 150,
      height: 100,
      fill: 'yellow',
      rotation: 90,
      scaleY: 1.5,
    });
    layer.add(rect);

    var tr = new Konva.Transformer();
    layer.add(tr);
    tr.nodes([rect]);

    layer.draw();

    tr._fitNodesInto({
      x: 100,
      y: 70,
      width: 100,
      height: 100,
      rotation: 0,
    });

    assertAlmostEqual(rect.x(), 100);
    assertAlmostEqual(rect.y(), 70);
    assertAlmostEqual(rect.width() * rect.scaleX(), 100);
    assertAlmostEqual(rect.height() * rect.scaleY(), 100);
    assertAlmostEqual(rect.rotation(), rect.rotation());
  });

  it('add transformer for transformed rect with offset', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 100,
      y: 100,
      draggable: true,
      width: 100,
      height: 100,
      scaleX: 2,
      scaleY: 2,
      fill: 'yellow',
      offsetX: 50,
      offsetY: 50,
    });
    layer.add(rect);

    var tr = new Konva.Transformer();
    layer.add(tr);
    tr.nodes([rect]);

    layer.draw();
    assert.equal(tr.getClassName(), 'Transformer');

    assert.equal(tr.x(), 0);
    assert.equal(tr.y(), 0);
    assert.equal(tr.width(), rect.width() * rect.scaleX());
    assert.equal(tr.height(), rect.height() * rect.scaleY());
    assert.equal(tr.rotation(), rect.rotation());
  });

  it('fit rect with offset', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 50,
      y: 50,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
      offsetX: 50,
      offsetY: 50,
    });
    layer.add(rect);

    var tr = new Konva.Transformer();
    layer.add(tr);
    tr.nodes([rect]);

    tr._fitNodesInto({
      x: 0,
      y: 0,
      width: 200,
      height: 100,
      rotation: 0,
    });
    layer.draw();

    assertAlmostEqual(rect.x(), 100);
    assertAlmostEqual(rect.y(), 50);
    assertAlmostEqual(rect.width() * rect.scaleX(), 200);
    assertAlmostEqual(rect.height() * rect.scaleY(), 100);
    assertAlmostEqual(rect.rotation(), rect.rotation());

    assertAlmostEqual(tr.x(), 0);
    assertAlmostEqual(tr.y(), 0);
    assertAlmostEqual(tr.width(), 200);
    assertAlmostEqual(tr.height(), 100);
    assertAlmostEqual(rect.rotation(), rect.rotation());
  });

  it('add transformer for circle', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var circle = new Konva.Circle({
      x: 40,
      y: 40,
      draggable: true,
      radius: 40,
      fill: 'yellow',
    });
    layer.add(circle);

    var tr = new Konva.Transformer();
    layer.add(tr);
    tr.nodes([circle]);

    layer.draw();
    assert.equal(tr.getClassName(), 'Transformer');

    assert.equal(tr.x(), 0);
    assert.equal(tr.y(), 0);
    assert.equal(tr.width(), circle.width() * circle.scaleX());
    assert.equal(tr.height(), circle.height() * circle.scaleY());
    assert.equal(tr.rotation(), circle.rotation());
  });

  it('fit a circle', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var circle = new Konva.Circle({
      x: 40,
      y: 40,
      draggable: true,
      radius: 40,
      fill: 'yellow',
    });
    layer.add(circle);

    var tr = new Konva.Transformer();
    layer.add(tr);
    tr.nodes([circle]);

    tr._fitNodesInto({
      x: 40,
      y: 40,
      width: 160,
      height: 80,
      rotation: 0,
    });
    layer.draw();

    assert.equal(circle.x(), 120);
    assert.equal(circle.y(), 80);
    assert.equal(circle.width() * circle.scaleX(), 160);
    assert.equal(circle.height() * circle.scaleY(), 80);

    assert.equal(tr.x(), 40);
    assert.equal(tr.y(), 40);
    assert.equal(tr.width(), 160);
    assert.equal(tr.height(), 80);
  });

  it('fit a rotated circle', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var circle = new Konva.Circle({
      x: 40,
      y: 40,
      draggable: true,
      radius: 40,
      fill: 'yellow',
    });
    layer.add(circle);

    var tr = new Konva.Transformer();
    layer.add(tr);
    tr.nodes([circle]);

    tr._fitNodesInto({
      x: 80,
      y: 0,
      width: 80,
      height: 80,
      rotation: Konva.getAngle(90),
    });
    layer.draw();

    assertAlmostEqual(circle.x(), 40);
    assertAlmostEqual(circle.y(), 40);
    assertAlmostEqual(circle.width() * circle.scaleX(), 80);
    assertAlmostEqual(circle.height() * circle.scaleY(), 80);
    assertAlmostEqual(circle.rotation(), 90);

    assertAlmostEqual(tr.x(), 80);
    assertAlmostEqual(tr.y(), 0);
    assertAlmostEqual(tr.width(), 80);
    assertAlmostEqual(tr.height(), 80);
  });

  it('add transformer for transformed circle', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var circle = new Konva.Circle({
      x: 100,
      y: 100,
      draggable: true,
      radius: 40,
      fill: 'yellow',
      scaleX: 1.5,
    });
    layer.add(circle);

    var tr = new Konva.Transformer();
    layer.add(tr);
    tr.nodes([circle]);

    layer.draw();
    assert.equal(tr.getClassName(), 'Transformer');

    assert.equal(tr.x(), 40);
    assert.equal(tr.y(), 60);
    assert.equal(tr.width(), 120);
    assert.equal(tr.height(), 80);
    assert.equal(tr.rotation(), 0);
  });

  it('add transformer for rotated circle', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var circle = new Konva.Circle({
      x: 100,
      y: 100,
      draggable: true,
      radius: 40,
      fill: 'yellow',
      scaleX: 1.5,
      rotation: 90,
    });
    layer.add(circle);

    var tr = new Konva.Transformer();
    layer.add(tr);
    tr.nodes([circle]);

    layer.draw();

    assert.equal(tr.x(), 140);
    assert.equal(tr.y(), 40);
    assert.equal(tr.width(), 120);
    assert.equal(tr.height(), 80);
    assert.equal(tr.rotation(), circle.rotation());
  });

  it('add transformer to group', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var group = new Konva.Group({
      x: 50,
      y: 50,
      draggable: true,
    });
    layer.add(group);

    var shape1 = new Konva.Rect({
      radius: 100,
      fill: 'red',
      x: 0,
      y: 0,
      width: 100,
      height: 100,
    });

    group.add(shape1);

    var shape2 = new Konva.Rect({
      radius: 100,
      fill: 'yellow',
      x: 50,
      y: 50,
      width: 100,
      height: 100,
    });
    group.add(shape2);

    var tr = new Konva.Transformer();
    layer.add(tr);
    tr.nodes([group]);

    layer.draw();

    assert.equal(tr.x(), group.x());
    assert.equal(tr.y(), group.y());
    assert.equal(tr.width(), 150);
    assert.equal(tr.height(), 150);
    assert.equal(tr.rotation(), 0);
  });

  it('rotated fit group', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var group = new Konva.Group({
      x: 100,
      y: 100,
      draggable: true,
    });
    layer.add(group);

    var shape1 = new Konva.Rect({
      fill: 'red',
      x: -50,
      y: -50,
      width: 50,
      height: 50,
    });

    group.add(shape1);

    var shape2 = new Konva.Rect({
      fill: 'yellow',
      x: 0,
      y: 0,
      width: 50,
      height: 50,
    });
    group.add(shape2);

    var tr = new Konva.Transformer();
    layer.add(tr);
    tr.nodes([group]);

    tr._fitNodesInto({
      x: 100,
      y: 0,
      width: 100,
      height: 100,
      rotation: Konva.getAngle(90),
    });
    layer.draw();

    var rect = group.getClientRect();

    assertAlmostEqual(group.x(), 50);
    assertAlmostEqual(group.y(), 50);
    assertAlmostEqual(rect.width, 100);
    assertAlmostEqual(rect.height, 100);
    assertAlmostEqual(group.rotation(), 90);

    assertAlmostEqual(tr.x(), 100);
    assertAlmostEqual(tr.y(), 0);
    assertAlmostEqual(tr.width(), 100);
    assertAlmostEqual(tr.height(), 100);
  });

  it('add transformer to another group', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var group = new Konva.Group({
      x: 100,
      y: 100,
      draggable: true,
    });
    layer.add(group);

    var shape1 = new Konva.Rect({
      fill: 'red',
      x: -50,
      y: -50,
      width: 50,
      height: 50,
    });

    group.add(shape1);

    var shape2 = new Konva.Rect({
      fill: 'yellow',
      x: 0,
      y: 0,
      width: 50,
      height: 50,
    });
    group.add(shape2);

    var tr = new Konva.Transformer();
    layer.add(tr);
    tr.nodes([group]);

    layer.draw();

    assert.equal(tr.x(), 50);
    assert.equal(tr.y(), 50);
    assert.equal(tr.width(), 100);
    assert.equal(tr.height(), 100);
    assert.equal(tr.rotation(), 0);
  });

  it('follows size changes of group children', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);
    var group = new Konva.Group({ x: 10, y: 10 });
    var rect = new Konva.Rect({ width: 100, height: 100, fill: 'red' });
    group.add(rect);
    layer.add(group);
    var tr = new Konva.Transformer({ nodes: [group] });
    layer.add(tr);
    layer.draw();

    rect.width(200);
    assert.equal(tr.width(), 200);
    layer.draw();
    assert.equal(tr.findOne('.bottom-right')!.x(), 200);

    var child = new Konva.Rect({ y: 100, width: 50, height: 50 });
    group.add(child);
    assert.equal(tr.height(), 150);
    child.remove();
    assert.equal(tr.height(), 100);
    layer.draw();
    assert.equal(tr.findOne('.bottom-right')!.y(), 100);

    var count = (Konva.Node as any)._subtreeObserverCount;
    tr.nodes([]);
    assert.equal(group._subtreeObservers!.size, 0);
    assert.equal((Konva.Node as any)._subtreeObserverCount, count - 1);
  });

  it('measures a group once for a burst of child changes', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);
    var group = new Konva.Group();
    var rects: Rect[] = [];
    for (var i = 0; i < 10; i++) {
      rects.push(new Konva.Rect({ x: i * 10, width: 10, height: 10 }));
    }
    group.add(...rects);
    layer.add(group);
    var tr = new Konva.Transformer({ nodes: [group] });
    layer.add(tr);
    layer.draw();

    var measures = countCalls(tr, '__getNodeRect', () => {
      rects.forEach((rect) => rect.height(20));
      layer.draw();
    });
    assert.equal(measures, 1);
    assert.equal(tr.findOne('.bottom-right')!.y(), 20);

    // the group's own change is not reported a second time as a child change
    measures = countCalls(tr, '__getNodeRect', () => {
      group.x(5);
      layer.draw();
    });
    assert.equal(measures, 1);
    tr.destroy();
  });

  it('scales a group from its current size when children change between transform steps', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);
    var group = new Konva.Group();
    var rect = new Konva.Rect({ width: 100, height: 100, fill: 'red' });
    group.add(rect);
    layer.add(group);
    var tr = new Konva.Transformer({ nodes: [group], rotateEnabled: false });
    layer.add(tr);
    layer.draw();

    // the app resets the scale at once but resizes the child later, as a
    // deferred state update does
    var pendingScale = 1;
    group.on('transform', () => {
      pendingScale = group.scaleX();
      group.scaleX(1);
    });
    simulateMouseDown(tr, { x: 100, y: 50 });
    for (const x of [120, 140, 160]) {
      simulateMouseMove(tr, { x, y: 50 });
      rect.width(rect.width() * pendingScale);
      assertAlmostEqual(rect.width(), x);
    }
    simulateMouseUp(tr, { x: 160, y: 50 });
    tr.destroy();
  });

  it('fit group', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var group = new Konva.Group({
      x: 100,
      y: 100,
      draggable: true,
    });
    layer.add(group);

    var shape1 = new Konva.Rect({
      fill: 'red',
      x: -50,
      y: -50,
      width: 50,
      height: 50,
    });

    group.add(shape1);

    var shape2 = new Konva.Rect({
      fill: 'yellow',
      x: 0,
      y: 0,
      width: 50,
      height: 50,
    });
    group.add(shape2);

    var tr = new Konva.Transformer();
    layer.add(tr);
    tr.nodes([group]);

    tr._fitNodesInto({
      x: 0,
      y: 0,
      width: 200,
      height: 100,
      rotation: 0,
    });
    layer.draw();

    var rect = group.getClientRect();

    assertAlmostEqual(group.x(), 100);
    assertAlmostEqual(group.y(), 50);
    assertAlmostEqual(rect.width, 200);
    assertAlmostEqual(rect.height, 100);

    assertAlmostEqual(tr.x(), 0);
    assertAlmostEqual(tr.y(), 0);
    assertAlmostEqual(tr.width(), 200);
    assertAlmostEqual(tr.height(), 100);
  });

  it('toJSON should not save attached node and children', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 100,
      y: 60,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer();
    layer.add(tr);
    tr.nodes([rect]);

    layer.draw();

    var json = tr.toJSON();
    var object = JSON.parse(json);

    assert.equal(object.attrs.node, undefined);
    assert.equal(object.children, undefined);
  });

  it('make sure we can work without inner node', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var tr = new Konva.Transformer();
    layer.add(tr);
    layer.draw();

    // just check not throw
    assert.equal(1, 1);
  });

  it('reset attrs on node set', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 100,
      y: 60,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer();
    layer.add(tr);
    layer.draw();

    assert.equal(tr.getWidth(), 0);

    tr.nodes([rect]);
    assert.equal(tr.getWidth(), 100);
  });

  it('can destroy without attached node', function () {
    var tr = new Konva.Transformer();
    tr.destroy();
    // just check not throw
    assert.equal(1, 1);
  });

  it('can destroy with attached node while resize', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 100,
      y: 60,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr);

    layer.draw();

    simulateMouseDown(tr, {
      x: 100,
      y: 60,
    });

    assert.equal(tr.isTransforming(), true);

    tr.destroy();

    assert.equal(tr.isTransforming(), false);

    assert.equal(tr.getNode(), undefined);

    su(stage, {
      x: 100,
      y: 60,
    });
  });

  it('can add padding', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 30,
      y: 30,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
      padding: 20,
    });
    layer.add(tr);
    layer.draw();

    simulateMouseDown(tr, {
      x: 10,
      y: 80,
    });

    simulateMouseMove(tr, {
      x: 60,
      y: 80,
    });

    simulateMouseUp(tr, {
      x: 200,
      y: 150,
    });

    assertAlmostEqual(rect.x(), 80);
    assertAlmostEqual(rect.y(), 30);
    assertAlmostEqual(rect.width(), 100);
    assertAlmostEqual(rect.scaleX(), 0.5);
    assertAlmostEqual(rect.height(), 100);
    assertAlmostEqual(rect.scaleY(), 1);
  });

  it('keep ratio should allow negative scaling', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 150,
      y: 10,
      draggable: true,
      width: 50,
      height: 50,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr);
    layer.draw();

    var anchor = tr.findOne('.top-right')!;
    var pos = anchor.getAbsolutePosition();

    simulateMouseDown(tr, {
      x: pos.x,
      y: pos.y,
    });
    simulateMouseMove(tr, {
      x: pos.x - 100,
      y: pos.y + 100,
    });
    simulateMouseUp(tr, {
      x: pos.x - 100,
      y: pos.y + 100,
    });

    assertAlmostEqual(rect.scaleX(), 1);
    assertAlmostEqual(rect.scaleY(), 1);
    assertAlmostEqual(rect.rotation(), -180);
  });

  it('slightly move for cache check (top-left anchor)', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 20,
      y: 20,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr);

    layer.draw();

    var anchor = tr.findOne('.top-left')!;
    assertAlmostEqual(anchor.getAbsolutePosition().x, 20);

    simulateMouseDown(tr, {
      x: 20,
      y: 20,
    });

    simulateMouseMove(tr, {
      x: 20,
      y: 20,
    });

    simulateMouseUp(tr);
    layer.draw();

    assertAlmostEqual(rect.x(), 20);
    assertAlmostEqual(rect.y(), 20);
  });

  it('rotation snaps', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 50,
      y: 50,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
      rotationSnaps: [0, 90, 180, 270],
      rotationSnapTolerance: 45,
    });
    layer.add(tr);

    layer.draw();

    simulateMouseDown(tr, {
      x: 100,
      y: 0,
    });

    // move to almost 45 deg
    simulateMouseMove(tr, {
      x: 199,
      y: 0,
    });
    assert.equal(rect.rotation(), 0);

    // move to more than 45 deg
    simulateMouseMove(tr, {
      x: 200,
      y: 2,
    });
    assert.equal(rect.rotation(), 90);

    simulateMouseMove(tr, {
      x: 200,
      y: 199,
    });
    assert.equal(rect.rotation(), 90);

    simulateMouseMove(tr, {
      x: 199,
      y: 200,
    });
    assert.equal(rect.rotation(), 180);

    simulateMouseMove(tr, {
      x: 1,
      y: 200,
    });
    assert.equal(rect.rotation(), 180);

    simulateMouseMove(tr, {
      x: 0,
      y: 199,
    });
    assertAlmostEqual(rect.rotation(), -90);

    simulateMouseMove(tr, {
      x: 0,
      y: 50,
    });
    assertAlmostEqual(rect.rotation(), -90);
    simulateMouseMove(tr, {
      x: 0,
      y: 45,
    });
    assertAlmostEqual(rect.rotation(), -90);

    simulateMouseMove(tr, {
      x: 0,
      y: 1,
    });
    assertAlmostEqual(rect.rotation(), -90);

    simulateMouseMove(tr, {
      x: 1,
      y: 0,
    });
    assert.equal(rect.rotation(), 0);

    simulateMouseUp(tr);
  });

  it('switch scaling with padding - x', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 10,
      y: 10,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
      padding: 10,
    });
    layer.add(tr);

    layer.draw();

    simulateMouseDown(tr, {
      x: 0,
      y: 60,
    });

    simulateMouseMove(tr, {
      x: 125,
      y: 60,
    });

    assertAlmostEqual(rect.x(), 115);
    assertAlmostEqual(rect.y(), 10);
    assertAlmostEqual(rect.width(), 100);
    assertAlmostEqual(rect.scaleX(), 0.05);
    assertAlmostEqual(rect.scaleY(), -1);
    assertAlmostEqual(rect.height(), 100);
    assertAlmostEqual(rect.rotation(), -180);

    simulateMouseMove(tr, {
      x: 125,
      y: 60,
    });

    assertAlmostEqual(rect.x(), 115);
    assertAlmostEqual(rect.y(), 10);
    assertAlmostEqual(rect.width(), 100);
    assertAlmostEqual(rect.scaleX(), 0.05);
    assertAlmostEqual(rect.height(), 100);
    assertAlmostEqual(rect.scaleY(), -1);

    // switch again
    simulateMouseMove(tr, {
      x: 90,
      y: 60,
    });

    assertAlmostEqual(rect.x(), 100);
    assertAlmostEqual(rect.y(), 10);
    assertAlmostEqual(rect.width(), 100);
    assertAlmostEqual(rect.scaleY(), 1);
    assertAlmostEqual(rect.scaleX(), 0.1);
    assertAlmostEqual(rect.height(), 100);

    simulateMouseUp(tr);
  });

  it('switch scaling with padding - y', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 10,
      y: 10,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
      padding: 10,
    });
    layer.add(tr);

    layer.draw();

    simulateMouseDown(tr, {
      x: 60,
      y: 0,
    });

    simulateMouseMove(tr, {
      x: 60,
      y: 125,
    });

    assertAlmostEqual(rect.x(), 10);
    assertAlmostEqual(rect.y(), 115);
    assertAlmostEqual(rect.width(), 100);
    assertAlmostEqual(rect.scaleY(), -0.05);
    assertAlmostEqual(rect.height(), 100);
    assertAlmostEqual(rect.rotation(), 0);

    simulateMouseMove(tr, {
      x: 60,
      y: 125,
    });

    assertAlmostEqual(rect.x(), 10);
    assertAlmostEqual(rect.y(), 115);
    assertAlmostEqual(rect.width(), 100);
    assertAlmostEqual(rect.scaleY(), -0.05);
    assertAlmostEqual(rect.height(), 100);
    assertAlmostEqual(rect.rotation(), 0);

    // switch again
    simulateMouseMove(tr, {
      x: 60,
      y: 90,
    });

    assertAlmostEqual(rect.x(), 10);
    assertAlmostEqual(rect.y(), 100);
    assertAlmostEqual(rect.width(), 100);
    assertAlmostEqual(rect.scaleX(), 1);
    assertAlmostEqual(rect.scaleY(), 0.1);
    assertAlmostEqual(rect.height(), 100);
    assertAlmostEqual(rect.rotation(), 0);

    simulateMouseUp(tr);
  });

  // https://github.com/konvajs/konva/issues/1878
  // dragging a corner anchor across the box with keepRatio + padding made the
  // active anchor flip back and forth on every move, shaking the shape
  it('no oscillation when corner anchor with keepRatio crosses the box with padding', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 100,
      y: 100,
      width: 200,
      height: 40,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
      padding: 5,
    });
    layer.add(tr);
    layer.draw();

    // grab the bottom-right anchor (visual center is padding away from the
    // corner) and drag straight up across the top edge in small steps
    simulateMouseDown(tr, { x: 305, y: 145 });

    var prevAnchor = tr.getActiveAnchor();
    var anchorFlips = 0;
    for (var y = 143; y >= 55; y -= 2) {
      simulateMouseMove(tr, { x: 305, y: y });
      if (tr.getActiveAnchor() !== prevAnchor) {
        anchorFlips += 1;
      }
      prevAnchor = tr.getActiveAnchor();
    }
    simulateMouseUp(tr, { x: 305, y: 55 });

    // crossing the top edge flips bottom-right -> top-right exactly once
    assert.equal(anchorFlips, 1, 'anchor should flip exactly once');

    // the box ends mirrored above its top edge
    assertAlmostEqual(rect.x(), 100);
    assertAlmostEqual(rect.y(), 100);
    assertAlmostEqual(rect.scaleX(), 1.0107594250783);
    assertAlmostEqual(rect.scaleY(), -1.0107594250783);
    assertAlmostEqual(rect.rotation(), 0);
  });

  // https://github.com/konvajs/konva/issues/1967
  // the anchor rename on a flip used to be committed before boundBoxFunc
  // could veto the flip, so after the veto the transformer kept resizing
  // from the opposite anchor
  it('boundBoxFunc rejecting a flip keeps the active anchor stable', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 100,
      y: 100,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
      keepRatio: false,
      boundBoxFunc: rejectNegativeBox,
    });
    layer.add(tr);
    layer.draw();

    // grab the top-left anchor and drag it right, past the right edge
    // (collect anchors and assert after mouseup — throwing mid-gesture would
    // leak global transforming state into the next test)
    simulateMouseDown(tr, { x: 100, y: 100 });
    var seenAnchors: Array<string | null> = [];
    for (var x = 110; x <= 260; x += 10) {
      simulateMouseMove(tr, { x: x, y: 100 });
      seenAnchors.push(tr.getActiveAnchor());
    }
    simulateMouseUp(tr, { x: 260, y: 100 });

    seenAnchors.forEach((anchor) => {
      assert.equal(anchor, 'top-left', 'rejected flip must not rename anchor');
    });

    // the box clamps at the veto point instead of growing from the other side
    assertAlmostEqual(rect.x(), 190);
    assertAlmostEqual(rect.y(), 100);
    assertAlmostEqual(rect.scaleX(), 0.1);
    assertAlmostEqual(rect.scaleY(), 1);
  });

  it('flip still renames the anchor when boundBoxFunc keeps it', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 100,
      y: 100,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
      keepRatio: false,
      boundBoxFunc: (oldBox, newBox) => newBox,
    });
    layer.add(tr);
    layer.draw();

    simulateMouseDown(tr, { x: 100, y: 100 });
    simulateMouseMove(tr, { x: 260, y: 100 });

    assert.equal(tr.getActiveAnchor(), 'top-right');
    simulateMouseUp(tr, { x: 260, y: 100 });

    // the box flipped across the right edge as usual
    assertAlmostEqual(rect.x(), 260);
    assertAlmostEqual(rect.y(), 100);
    assertAlmostEqual(rect.scaleX(), 0.6);
    assertAlmostEqual(rect.scaleY(), -1);
    assertAlmostEqual(rect.rotation(), -180);
  });

  // padding makes the staged grab-offset shift non-zero, so this covers the
  // offset half of the staged flip state (the padding-0 tests only cover the
  // anchor rename)
  it('rejected flip with padding keeps the grab offset intact', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 100,
      y: 100,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
      keepRatio: false,
      padding: 10,
      boundBoxFunc: rejectNegativeBox,
    });
    layer.add(tr);
    layer.draw();

    // top-left anchor visual center is padding away from the corner
    simulateMouseDown(tr, { x: 90, y: 90 });
    var seenAnchors: Array<string | null> = [];
    for (var x = 100; x <= 250; x += 10) {
      simulateMouseMove(tr, { x: x, y: 90 });
      seenAnchors.push(tr.getActiveAnchor());
    }
    simulateMouseUp(tr, { x: 250, y: 90 });

    seenAnchors.forEach((anchor) => {
      assert.equal(anchor, 'top-left', 'rejected flip must not rename anchor');
    });

    assertAlmostEqual(rect.x(), 190);
    assertAlmostEqual(rect.y(), 100);
    assertAlmostEqual(rect.scaleX(), 0.1);
    assertAlmostEqual(rect.scaleY(), 1);
  });

  it('rejected flip with keepRatio keeps the corner anchor stable', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 100,
      y: 100,
      width: 200,
      height: 40,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
      boundBoxFunc: rejectNegativeBox,
    });
    layer.add(tr);
    layer.draw();

    // grab the bottom-right anchor and drag it up, past the top edge
    simulateMouseDown(tr, { x: 300, y: 140 });
    var seenAnchors: Array<string | null> = [];
    for (var y = 130; y >= 60; y -= 10) {
      simulateMouseMove(tr, { x: 300, y: y });
      seenAnchors.push(tr.getActiveAnchor());
    }
    simulateMouseUp(tr, { x: 300, y: 60 });

    seenAnchors.forEach((anchor) => {
      assert.equal(
        anchor,
        'bottom-right',
        'rejected flip must not rename anchor'
      );
    });

    // the box holds the last accepted proportional size
    assertAlmostEqual(rect.x(), 100);
    assertAlmostEqual(rect.y(), 100);
    assertAlmostEqual(rect.scaleX(), 0.9805806756909199);
    assertAlmostEqual(rect.scaleY(), 0.9805806756909199);
    assertAlmostEqual(rect.rotation(), 0);
  });

  it('switch horizontal scaling with (top-left anchor)', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 0,
      y: 0,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr);

    layer.draw();

    simulateMouseDown(tr, {
      x: 0,
      y: 0,
    });

    simulateMouseMove(tr, {
      x: 150,
      y: 50,
    });
    layer.draw();

    assertAlmostEqual(rect.x(), 150);
    assertAlmostEqual(rect.y(), 50);
    assertAlmostEqual(rect.width(), 100);
    assertAlmostEqual(rect.scaleX(), 0.5);
    assertAlmostEqual(rect.scaleY(), -0.5);
    assertAlmostEqual(rect.height(), 100);
    assertAlmostEqual(rect.rotation(), -180);

    simulateMouseMove(tr, {
      x: 98,
      y: 2.859375,
    });
    simulateMouseMove(tr, {
      x: 98,
      y: 2.859375,
    });
    simulateMouseMove(tr, {
      x: 98,
      y: 2.859375,
    });
    simulateMouseMove(tr, {
      x: 100,
      y: 2.859375,
    });
    layer.draw();
    simulateMouseMove(tr, {
      x: 101,
      y: 2.859375,
    });
    layer.draw();
    simulateMouseMove(tr, {
      x: 101,
      y: 2.859375,
    });
    layer.draw();
    simulateMouseMove(tr, {
      x: 101,
      y: 2.859375,
    });
    layer.draw();
    simulateMouseMove(tr, {
      x: 102,
      y: 2.859375,
    });
    layer.draw();
    // switch again
    simulateMouseMove(tr, {
      x: 0,
      y: 0,
    });

    assertAlmostEqual(rect.x(), 0);
    assertAlmostEqual(rect.y(), 0);
    assertAlmostEqual(rect.width(), 100);
    assertAlmostEqual(rect.scaleY(), 1);
    assertAlmostEqual(rect.scaleX(), 1);
    assertAlmostEqual(rect.height(), 100);

    simulateMouseUp(tr);
  });

  it('switch vertical scaling with (top-left anchor)', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 0,
      y: 0,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr);

    layer.draw();

    simulateMouseDown(tr, {
      x: 0,
      y: 0,
    });

    simulateMouseMove(tr, {
      x: 0,
      y: 200,
    });
    layer.draw();

    assertAlmostEqual(rect.x(), 0);
    assertAlmostEqual(rect.y(), 200);
    assertAlmostEqual(rect.width(), 100);
    assertAlmostEqual(rect.scaleX(), 1);
    assertAlmostEqual(rect.height(), 100);
    assertAlmostEqual(rect.rotation(), 0);

    simulateMouseMove(tr, {
      x: 0,
      y: 0,
    });
    layer.draw();
    simulateMouseUp(tr);

    assertAlmostEqual(rect.x(), 0);
    assertAlmostEqual(rect.y(), 0);
    assertAlmostEqual(rect.width(), 100);
    assertAlmostEqual(rect.scaleX(), 1);
    assertAlmostEqual(rect.height(), 100);
    assertAlmostEqual(rect.rotation(), 0);
    assertAlmostEqual(rect.scaleY(), 1);
  });

  it('switch scaling with padding for rotated - x', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 110,
      y: 10,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
      rotation: 90,
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
      padding: 10,
    });
    layer.add(tr);

    layer.draw();

    simulateMouseDown(tr, {
      x: 60,
      y: 0,
    });

    simulateMouseMove(tr, {
      x: 60,
      y: 125,
    });

    assertAlmostEqual(rect.x(), 110);
    assertAlmostEqual(rect.y(), 115);
    assertAlmostEqual(rect.width(), 100);
    assertAlmostEqual(rect.scaleX(), 0.05);
    assertAlmostEqual(rect.scaleY(), -1);
    assertAlmostEqual(rect.height(), 100);
    assertAlmostEqual(rect.rotation(), -90);

    simulateMouseMove(tr, {
      x: 60,
      y: 125,
    });

    assertAlmostEqual(rect.x(), 110);
    assertAlmostEqual(rect.y(), 115);
    assertAlmostEqual(rect.width(), 100);
    assertAlmostEqual(rect.scaleX(), 0.05);
    assertAlmostEqual(rect.height(), 100);
    assertAlmostEqual(rect.scaleY(), -1);

    layer.draw();

    // switch again
    simulateMouseMove(tr, {
      x: 60,
      y: 90,
    });

    assertAlmostEqual(rect.x(), 110);
    assertAlmostEqual(rect.y(), 100);
    assertAlmostEqual(rect.width(), 100);
    assertAlmostEqual(rect.scaleX(), 0.1);
    assertAlmostEqual(rect.scaleY(), 1);

    assertAlmostEqual(rect.height(), 100);

    simulateMouseUp(tr);
  });

  it('switch scaling with padding for rotated - y', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 110,
      y: 10,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
      rotation: 90,
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
      padding: 10,
    });
    layer.add(tr);

    layer.draw();

    simulateMouseDown(tr, {
      x: 0,
      y: 60,
    });

    simulateMouseMove(tr, {
      x: 125,
      y: 60,
    });

    assertAlmostEqual(rect.x(), 110);
    assertAlmostEqual(rect.y(), 10);
    assertAlmostEqual(rect.width(), 100);
    assertAlmostEqual(rect.scaleX(), 1);
    assertAlmostEqual(rect.scaleY(), -0.05);
    assertAlmostEqual(rect.height(), 100);
    assertAlmostEqual(rect.rotation(), 90);

    simulateMouseMove(tr, {
      x: 125,
      y: 60,
    });

    assertAlmostEqual(rect.x(), 110);
    assertAlmostEqual(rect.y(), 10);
    assertAlmostEqual(rect.width(), 100);
    assertAlmostEqual(rect.scaleX(), 1);
    assertAlmostEqual(rect.scaleY(), -0.05);
    assertAlmostEqual(rect.height(), 100);
    assertAlmostEqual(rect.rotation(), 90);

    // switch again
    simulateMouseMove(tr, {
      x: 90,
      y: 60,
    });

    assertAlmostEqual(rect.x(), 110);
    assertAlmostEqual(rect.y() - 120 < 0.001, true);
    assertAlmostEqual(rect.width(), 100);
    assertAlmostEqual(rect.scaleX(), 1);
    assertAlmostEqual(rect.scaleY(), 0.1);
    assertAlmostEqual(rect.height(), 100);

    simulateMouseUp(tr);
  });

  it('transformer should automatically track attr changes of a node', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 100,
      y: 60,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr);

    layer.draw();

    assert.equal(tr.x(), 100);
    assert.equal(tr.y(), 60);
    assert.equal(tr.width(), 100);
    assert.equal(rect.height(), 100);
    assert.equal(rect.rotation(), 0);

    rect.x(0);
    assert.equal(tr.x(), 0);

    rect.y(0);
    assert.equal(tr.y(), 0);

    rect.width(50);
    assert.equal(tr.width(), 50);

    rect.height(50);
    assert.equal(tr.height(), 50);

    rect.scaleX(2);
    assert.equal(tr.width(), 100);

    rect.scaleY(2);
    assert.equal(tr.height(), 100);

    // manual check position
    var back = tr.findOne('.back')!;
    assert.equal(back.getAbsolutePosition().x, 0);

    layer.batchDraw();
  });

  it('on detach should remove all listeners', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 100,
      y: 60,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr);

    layer.draw();

    tr.detach();

    rect.width(200);
    assert.equal(tr.width(), 0);
    layer.draw();

    var called = false;
    // clear cache is called on each update
    // make sure we don't call it
    tr._clearCache = function () {
      called = true;
    };
    rect.width(50);
    assert.equal(called, false, 'don not call clear cache');
  });

  it('check transformer with drag&drop', function () {
    var stage = addStage();

    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 0,
      y: 0,
      width: 100,
      height: 100,
      fill: 'green',
      draggable: true,
    });

    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr);

    layer.draw();

    simulateMouseDown(tr, {
      x: 20,
      y: 20,
    });

    sm(stage, {
      x: 30,
      y: 30,
    });

    su(stage, {
      x: 30,
      y: 30,
    });

    assert.equal(rect.x(), 10);
    assert.equal(rect.y(), 10);

    assert.equal(tr.x(), 10);
    assert.equal(tr.y(), 10);
  });

  it('check transformer with drag&drop and scaled shape', function () {
    var stage = addStage();

    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 0,
      y: 0,
      width: 100,
      height: 100,
      fill: 'green',
      draggable: true,
      scaleX: 2,
    });

    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr);

    layer.draw();

    simulateMouseDown(tr, {
      x: 20,
      y: 20,
    });

    sm(stage, {
      x: 30,
      y: 30,
    });

    layer.draw();

    assert.equal(rect.x(), 10);
    assert.equal(rect.y(), 10);

    assert.equal(tr.x(), 10);
    assert.equal(tr.y(), 10);

    assert.equal(tr.width(), 200);

    su(stage, {
      x: 30,
      y: 30,
    });
  });

  it('try rotate scaled rect', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 50,
      y: 150,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
      scaleY: -1,
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr);
    layer.draw();

    var rotater = tr.findOne('.rotater')!;
    var pos = rotater.getAbsolutePosition();

    simulateMouseDown(tr, {
      x: pos.x,
      y: pos.y,
    });
    simulateMouseMove(tr, {
      x: pos.x + 100,
      y: pos.y + 100,
    });
    simulateMouseUp(tr, {
      x: pos.x + 100,
      y: pos.y + 100,
    });

    assert.equal(rect.rotation(), 90);
  });

  it('check correct cursor on scaled shape', function () {
    if (isNode) {
      return;
    }
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 50,
      y: 100,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
      scaleY: -1,
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr);
    layer.draw();

    sm(stage, {
      x: 50,
      y: 1,
    });
    assert.equal(stage.content.style.cursor, 'nwse-resize');
  });

  it('check correct cursor off on Transformer destroy', function () {
    if (isNode) {
      return;
    }
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 0,
      y: 0,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr);
    layer.draw();

    sm(stage, {
      x: 100,
      y: 100,
    });
    simulateMouseDown(tr, {
      x: 100,
      y: 100,
    });

    assert.equal(stage.content.style.cursor, 'nwse-resize');

    var target = stage.getIntersection({
      x: 100,
      y: 100,
    });
    simulateMouseMove(tr, {
      x: 120,
      y: 100,
    });

    // here is duplicate, because transformer is listening window events
    simulateMouseUp(tr, {
      x: 120,
      y: 100,
    });
    su(stage, {
      x: 120,
      y: 100,
    });

    tr.destroy();
    sm(stage, {
      x: 140,
      y: 100,
    });
    assert.equal(stage.content.style.cursor, '');
  });

  it('check correct cursor on scaled parent', function () {
    if (isNode) {
      return;
    }
    var stage = addStage();
    var layer = new Konva.Layer({
      y: 100,
      scaleY: -1,
    });
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 50,
      y: 0,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr);
    layer.draw();

    sm(stage, {
      x: 50,
      y: 1,
    });
    assert.equal(stage.content.style.cursor, 'nwse-resize');
  });

  it('check default cursor transformer', function () {
    if (isNode) {
      return;
    }
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 50,
      y: 50,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr);
    layer.draw();

    sm(stage, {
      x: 100,
      y: 0,
    });
    assert.equal(stage.content.style.cursor, 'crosshair');
  });

  it('using custom cursor on configured transformer should show custom cursor instead of crosshair', function () {
    if (isNode) {
      return;
    }
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 50,
      y: 50,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
      rotateAnchorCursor: 'grab',
    });
    layer.add(tr);
    layer.draw();

    sm(stage, {
      x: 100,
      y: 0,
    });
    assert.equal(stage.content.style.cursor, 'grab');
  });

  it('changing parent transform should recalculate transformer attrs', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 0,
      y: 0,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr);
    layer.draw();

    layer.scaleX(2);

    layer.draw();

    assert.equal(tr.width(), 200);
  });

  it('check fit and correct cursor on rotated parent', function () {
    if (isNode) {
      return;
    }
    var stage = addStage();
    var layer = new Konva.Layer({
      x: 100,
      y: -50,
      rotation: 90,
    });
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 50,
      y: 0,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr);
    layer.draw();

    var box = {
      x: 100,
      y: 0,
      width: 100,
      height: 100,
      rotation: Konva.getAngle(90),
    };
    tr._fitNodesInto(box);

    assert.equal(Math.round(tr.x()), Math.round(box.x));
    assert.equal(Math.round(tr.y()), Math.round(box.y));
    assert.equal(Math.round(tr.width()), Math.round(box.width));
    assert.equal(Math.round(tr.height()), Math.round(box.height));

    sm(stage, {
      x: 50,
      y: 1,
    });
    assert.equal(stage.content.style.cursor, 'ns-resize');
  });

  it('check drag with transformer', function () {
    var stage = addStage();
    stage.draggable(true);
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 0,
      y: 0,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr);
    layer.draw();

    simulateMouseDown(tr, {
      x: 50,
      y: 50,
    });

    sm(stage, {
      x: 55,
      y: 50,
    });
    sm(stage, {
      x: 60,
      y: 50,
    });

    su(stage, {
      x: 60,
      y: 50,
    });

    assert.equal(rect.x(), 10);
    assert.equal(rect.y(), 0);
  });

  it('stopTransform method', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 50,
      y: 50,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr);
    layer.draw();

    simulateMouseDown(tr, {
      x: 50,
      y: 50,
    });

    simulateMouseMove(tr, {
      x: 60,
      y: 60,
    });

    assert.equal(tr.isTransforming(), true);
    assert.equal(rect.x(), 60);

    var transformend = 0;
    rect.on('transformend', function () {
      transformend += 1;
    });

    tr.stopTransform();

    assert.equal(transformend, 1);

    assert.equal(tr.isTransforming(), false);
    assert.equal(rect.x(), 60);

    // here is duplicate, because transformer is listening window events
    su(stage, {
      x: 100,
      y: 100,
    });
  });

  it('transform events check', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 50,
      y: 50,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr);
    layer.draw();

    var callCount = 0;
    rect.on('transformstart', function (e) {
      callCount += 1;
      assert.equal(e.target, rect);
      assert.equal(tr.getActiveAnchor(), 'top-left');
      assert.equal(typeof e.evt.clientX === 'number', true);
    });

    rect.on('transform', function (e) {
      callCount += 1;
      assert.equal(e.target, rect);
      assert.equal(tr.getActiveAnchor(), 'top-left');
    });

    rect.on('transformend', function (e) {
      callCount += 1;
      assert.equal(e.target, rect);
      assert.equal(tr.getActiveAnchor(), 'top-left');
    });

    tr.on('transformstart', function (e) {
      callCount += 1;
      assert.equal(e.target, rect);
    });

    tr.on('transform', function (e) {
      callCount += 1;
      assert.equal(e.target, rect);
    });

    tr.on('transformend', function (e) {
      callCount += 1;
      assert.equal(e.target, rect);
    });

    simulateMouseDown(tr, {
      x: 50,
      y: 50,
    });

    simulateMouseMove(tr, {
      x: 60,
      y: 60,
    });

    simulateMouseUp(tr, {
      x: 60,
      y: 60,
    });

    assert.equal(callCount, 6);
    assert.equal(tr.getActiveAnchor(), null);
  });

  it('on force update should clear transform', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var group = new Konva.Group({
      x: 50,
      y: 50,
    });
    layer.add(group);

    var tr = new Konva.Transformer();
    layer.add(tr);
    tr.nodes([group]);

    layer.draw();

    assert.equal(tr._cache.transform.m[4], 50);

    var rect = new Konva.Rect({
      x: 50,
      y: 50,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    group.add(rect);

    tr.forceUpdate();
    layer.draw();

    assert.equal(tr._cache.transform.m[4], 100);

    // tr._fitNodesInto({
    //   x: 100,
    //   y: 70,
    //   width: 100,
    //   height: 100
    // });

    // assert.equal(rect.x(), 100);
    // assert.equal(rect.y(), 70);
    // assert.equal(rect.width() * rect.scaleX(), 100);
    // assert.equal(rect.height() * rect.scaleY(), 100);
    // assert.equal(rect.rotation(), rect.rotation());
  });

  it('test cache reset on attach', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 20,
      y: 20,
      draggable: true,
      width: 150,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer();
    layer.add(tr);

    // make draw to set all caches
    layer.draw();
    // then attach
    tr.nodes([rect]);

    layer.draw();

    var shape = layer.getIntersection({
      x: 20,
      y: 20,
    });
    assert.equal(shape?.name(), 'top-left _anchor');
  });

  it('check rotator size on scaled transformer', function () {
    var stage = addStage();
    var layer = new Konva.Layer({
      scaleX: 10,
      scaleY: 10,
    });
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 5,
      y: 16,
      draggable: true,
      width: 10,
      height: 10,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr);
    layer.draw();

    var rotater = tr.findOne('.rotater')!;
    var pos = rotater.getAbsolutePosition();

    // pos.x === (x * scaleX - (height))
    assert.equal(pos.x, 100);

    // pos.y === (y * scaleY - (height * scaleY / 2))
    assert.equal(pos.y, 110);
  });

  var tests = [
    {
      name: 'top-left',
      startPos: {
        x: 0,
        y: 0,
      },
      endPos: {
        x: 25,
        y: 25,
      },
      expectedWidth: 50,
      expectedHeight: 50,
    },
    {
      name: 'top-center',
      startPos: {
        x: 50,
        y: 0,
      },
      endPos: {
        x: 50,
        y: 25,
      },
      expectedWidth: 100,
      expectedHeight: 50,
    },
    {
      name: 'top-right',
      startPos: {
        x: 100,
        y: 0,
      },
      endPos: {
        x: 75,
        y: 25,
      },
      expectedWidth: 50,
      expectedHeight: 50,
    },
    {
      name: 'middle-left',
      startPos: {
        x: 0,
        y: 50,
      },
      endPos: {
        x: 25,
        y: 50,
      },
      expectedWidth: 50,
      expectedHeight: 100,
    },
    {
      name: 'middle-right',
      startPos: {
        x: 100,
        y: 50,
      },
      endPos: {
        x: 75,
        y: 50,
      },
      expectedWidth: 50,
      expectedHeight: 100,
    },
    {
      name: 'bottom-left',
      startPos: {
        x: 0,
        y: 100,
      },
      endPos: {
        x: 25,
        y: 75,
      },
      expectedWidth: 50,
      expectedHeight: 50,
    },
    {
      name: 'bottom-center',
      startPos: {
        x: 50,
        y: 100,
      },
      endPos: {
        x: 50,
        y: 75,
      },
      expectedWidth: 100,
      expectedHeight: 50,
    },
    {
      name: 'bottom-right',
      startPos: {
        x: 100,
        y: 100,
      },
      endPos: {
        x: 75,
        y: 75,
      },
      expectedWidth: 50,
      expectedHeight: 50,
    },
    // {
    //   name: 'top-left-reverse',
    //   startPos: {
    //     x: 0,
    //     y: 0
    //   },
    //   endPos: {
    //     x: 100,
    //     y: 100
    //   },
    //   expectedWidth: 100,
    //   expectedHeight: 100
    // }
  ];

  it('if alt is pressed should transform around center', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      draggable: true,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr);

    tests.forEach(function (test) {
      rect.setAttrs({
        x: 0,
        y: 0,
        width: 100,
        height: 100,
        scaleX: 1,
        scaleY: 1,
      });
      tr.update();

      layer.draw();

      simulateMouseDown(tr, test.startPos);

      var target = stage.getIntersection(test.startPos);
      simulateMouseMove(tr, {
        target: target,
        x: test.endPos.x,
        y: test.endPos.y,
        altKey: true,
      });

      // here is duplicate, because transformer is listening window events
      simulateMouseUp(tr, {
        x: test.endPos.x,
        y: test.endPos.y,
      });
      su(stage, {
        x: test.endPos.x,
        y: test.endPos.y,
      });
      layer.draw();

      assertAlmostEqual(rect.width() * rect.scaleX(), test.expectedWidth);
      assertAlmostEqual(rect.height() * rect.scaleY(), test.expectedHeight);
    });
  });

  it('centered scaling - no keep ratio', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      draggable: true,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
      centeredScaling: true,
      keepRatio: false,
    });
    layer.add(tr);

    tests.forEach(function (test) {
      rect.setAttrs({
        x: 0,
        y: 0,
        width: 100,
        height: 100,
        scaleX: 1,
        scaleY: 1,
      });
      tr.update();

      layer.draw();

      simulateMouseDown(tr, test.startPos);

      var target = stage.getIntersection(test.startPos);
      simulateMouseMove(tr, {
        target: target,
        x: test.endPos.x,
        y: test.endPos.y,
      });

      // here is duplicate, because transformer is listening window events
      simulateMouseUp(tr, {
        x: test.endPos.x,
        y: test.endPos.y,
      });
      su(stage, {
        x: test.endPos.x,
        y: test.endPos.y,
      });
      layer.draw();

      assertAlmostEqual(rect.width() * rect.scaleX(), test.expectedWidth);
      assertAlmostEqual(rect.height() * rect.scaleY(), test.expectedHeight);
    });
  });

  it('centered scaling', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      draggable: true,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
      centeredScaling: true,
    });
    layer.add(tr);

    tests.forEach(function (test) {
      rect.setAttrs({
        x: 0,
        y: 0,
        width: 100,
        height: 100,
        scaleX: 1,
        scaleY: 1,
      });
      tr.update();

      layer.draw();

      simulateMouseDown(tr, test.startPos);

      var target = stage.getIntersection(test.startPos);
      simulateMouseMove(tr, {
        target: target,
        x: test.endPos.x,
        y: test.endPos.y,
      });

      // here is duplicate, because transformer is listening window events
      simulateMouseUp(tr, {
        x: test.endPos.x,
        y: test.endPos.y,
      });
      su(stage, {
        x: test.endPos.x,
        y: test.endPos.y,
      });
      layer.draw();

      assertAlmostEqual(rect.width() * rect.scaleX(), test.expectedWidth);
      assertAlmostEqual(rect.height() * rect.scaleY(), test.expectedHeight);
    });
  });

  it('centered scaling on flip + keep ratio', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      draggable: true,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
      centeredScaling: true,
      keepRatio: true,
    });
    layer.add(tr);

    // try to move mouse from edge corners into different directions
    var tl = { x: 0, y: 0 };
    var trr = { x: 200, y: 0 };
    var bl = { x: 0, y: 100 };
    var br = { x: 200, y: 100 };

    var tests = [
      [tl, trr],
      [tl, bl],
      [tl, br],
      [trr, tl],
      [trr, bl],
      [trr, br],

      [bl, tl],
      [bl, trr],
      [bl, br],

      [br, tl],
      [br, trr],
      [br, bl],
    ];
    tests.forEach((test) => {
      var start = test[0];
      var end = test[1];
      rect.setAttrs({
        x: 0,
        y: 0,
        width: 200,
        height: 100,
        scaleX: 1,
        scaleY: 1,
        rotation: 0,
      });
      layer.draw();

      // move from start to end
      simulateMouseDown(tr, start);
      simulateMouseMove(tr, end);
      var box = rect.getClientRect();
      assertAlmostEqual(box.x, 0);
      assertAlmostEqual(box.y, 0);
      assertAlmostEqual(box.width, 200);
      assertAlmostEqual(box.height, 100);

      // make extra move on end
      simulateMouseMove(tr, end);
      var box = rect.getClientRect();
      assertAlmostEqual(box.x, 0);
      assertAlmostEqual(box.y, 0);
      assertAlmostEqual(box.width, 200);
      assertAlmostEqual(box.height, 100);

      // move back
      simulateMouseMove(tr, start);
      simulateMouseUp(tr);
      assertAlmostEqual(box.x, 0);
      assertAlmostEqual(box.y, 0);
      assertAlmostEqual(box.width, 200);
      assertAlmostEqual(box.height, 100);
    });
  });

  it('transform scaled (in one direction) node', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      draggable: true,
      x: 150,
      y: 50,
      width: 100,
      height: 100,
      scaleX: -1,
      fillLinearGradientStartPoint: { x: 0, y: 0 },
      fillLinearGradientEndPoint: { x: 100, y: 100 },
      fillLinearGradientColorStops: [0, 'red', 0.8, 'yellow'],
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr);

    layer.draw();

    simulateMouseDown(tr, {
      x: 150,
      y: 150,
    });

    var target = stage.getIntersection({
      x: 150,
      y: 150,
    });
    simulateMouseMove(tr, {
      x: 100,
      y: 100,
    });

    // here is duplicate, because transformer is listening window events
    simulateMouseUp(tr, {
      x: 100,
      y: 100,
    });
    su(stage, {
      x: 100,
      y: 100,
    });
    layer.draw();

    assert.equal(rect.width() * rect.scaleX() - 50 < 1, true, ' width check');
    assert.equal(rect.height() * rect.scaleY() + 50 < 1, true, ' height check');
  });

  it('transformer should ignore shadow', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 50,
      y: 50,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
      shadowBlur: 10,
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr);
    layer.draw();

    assert.equal(tr.x(), 50);
    assert.equal(tr.y(), 50);

    assert.equal(tr.width(), 100);
    assert.equal(tr.height(), 100);

    tr._fitNodesInto({
      x: 50,
      y: 50,
      width: 100,
      height: 100,
      rotation: 0,
    });

    assert.equal(rect.x(), 50);
    assert.equal(rect.y(), 50);

    assert.equal(rect.width(), 100);
    assert.equal(rect.height(), 100);
  });

  it('Transformer follows non-scaling stroke bounds and ignoreStroke', function () {
    const stage = addStage(),
      layer = new Konva.Layer();
    stage.add(layer);
    const rect = new Konva.Rect({
      x: 50,
      y: 50,
      width: 10,
      height: 10,
      scaleX: 10,
      scaleY: 10,
      stroke: 'red',
      strokeWidth: 10,
      strokeScaleEnabled: false,
    });
    layer.add(rect);
    const tr = new Konva.Transformer({ nodes: [rect] });
    layer.add(tr);
    assert.deepEqual(tr.position(), { x: 45, y: 45 });
    assert.deepEqual(tr.size(), { width: 110, height: 110 });
    tr.ignoreStroke(true);
    assert.deepEqual(tr.position(), { x: 50, y: 50 });
    assert.deepEqual(tr.size(), { width: 100, height: 100 });
    tr.ignoreStroke(false);
    rect.scale({ x: 5, y: 5 });
    assert.deepEqual(tr.size(), { width: 60, height: 60 });
  });

  it('attrs change - arc', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var shape = new Konva.Arc({
      x: stage.width() / 2,
      y: stage.height() / 2,
      innerRadius: 40,
      outerRadius: 70,
      angle: 60,
      fill: 'yellow',
      stroke: 'black',
      strokeWidth: 4,
    });
    layer.add(shape);

    var tr = new Konva.Transformer({
      nodes: [shape],
    });
    layer.add(tr);

    layer.draw();

    shape.outerRadius(100);

    layer.draw();
    var rect = Konva.Util._assign({}, tr._getNodeRect());
    delete rect.rotation;
    assert.deepEqual(shape.getClientRect(), rect);
    layer.draw();
  });

  it('attrs change - line', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var shape = new Konva.Arrow({
      x: stage.width() / 4,
      y: stage.height() / 4,
      points: [0, 0, stage.width() / 2, stage.height() / 2],
      pointerLength: 20,
      pointerWidth: 20,
      fill: 'black',
      stroke: 'black',
      strokeWidth: 4,
      draggable: true,
    });
    layer.add(shape);

    var tr = new Konva.Transformer({
      nodes: [shape],
    });
    layer.add(tr);

    layer.draw();

    shape.points([10, 10, 100, 10]);
    var rect = Konva.Util._assign({}, tr._getNodeRect());
    delete rect.rotation;
    layer.draw();
    assert.deepEqual(shape.getClientRect(), rect);

    shape.strokeWidth(10);
    var rect = Konva.Util._assign({}, tr._getNodeRect());
    delete rect.rotation;
    layer.draw();
    assert.deepEqual(shape.getClientRect(), rect);
  });

  it('attrs change - circle', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var shape = new Konva.Circle({
      x: stage.width() / 2,
      y: stage.height() / 2,
      radius: 40,
      fill: 'yellow',
      stroke: 'black',
      strokeWidth: 4,
    });
    layer.add(shape);

    var tr = new Konva.Transformer({
      nodes: [shape],
    });
    layer.add(tr);

    shape.radius(100);
    layer.draw();
    var rect = Konva.Util._assign({}, tr._getNodeRect());
    delete rect.rotation;
    assert.deepEqual(shape.getClientRect(), rect);
  });

  it('attrs change - ellipse', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var shape = new Konva.Ellipse({
      x: stage.width() / 2,
      y: stage.height() / 2,
      radiusX: 100,
      radiusY: 50,
      fill: 'yellow',
      stroke: 'black',
      strokeWidth: 4,
    });
    layer.add(shape);

    var tr = new Konva.Transformer({
      nodes: [shape],
    });
    layer.add(tr);

    shape.radiusX(120);

    layer.draw();
    var rect = Konva.Util._assign({}, tr._getNodeRect());
    delete rect.rotation;
    assert.deepEqual(shape.getClientRect(), rect);

    shape.radiusY(100);
    var rect = Konva.Util._assign({}, tr._getNodeRect());
    delete rect.rotation;
    assert.deepEqual(shape.getClientRect(), rect);

    layer.draw();
  });

  it('attrs change - rect', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var shape = new Konva.Rect({
      x: stage.width() / 2,
      y: stage.height() / 2,
      width: 100,
      height: 100,
      fill: 'yellow',
      stroke: 'black',
      strokeWidth: 4,
    });
    layer.add(shape);

    var tr = new Konva.Transformer({
      nodes: [shape],
    });
    layer.add(tr);

    shape.width(120);

    layer.draw();
    var rect = Konva.Util._assign({}, tr._getNodeRect());
    delete rect.rotation;
    assert.deepEqual(shape.getClientRect(), rect);

    shape.height(110);
    var rect = Konva.Util._assign({}, tr._getNodeRect());
    delete rect.rotation;
    assert.deepEqual(shape.getClientRect(), rect);

    layer.draw();
  });

  it('attrs change - path', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var shape = new Konva.Path({
      x: 50,
      y: 40,
      data: 'M12.582,9.551C3.251,16.237,0.921,29.021,7.08,38.564l-2.36,1.689l4.893,2.262l4.893,2.262l-0.568-5.36l-0.567-5.359l-2.365,1.694c-4.657-7.375-2.83-17.185,4.352-22.33c7.451-5.338,17.817-3.625,23.156,3.824c5.337,7.449,3.625,17.813-3.821,23.152l2.857,3.988c9.617-6.893,11.827-20.277,4.935-29.896C35.591,4.87,22.204,2.658,12.582,9.551z',
      fill: 'green',
    });
    layer.add(shape);

    var tr = new Konva.Transformer({
      nodes: [shape],
    });
    layer.add(tr);

    shape.data('M200,100h100v50z');
    layer.draw();

    var rect = Konva.Util._assign({}, tr._getNodeRect());
    delete rect.rotation;
    assert.deepEqual(shape.getClientRect(), rect);
  });

  it('attrs change - regular polygon', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var shape = new Konva.RegularPolygon({
      x: 100,
      y: 150,
      sides: 6,
      radius: 70,
      fill: 'red',
      stroke: 'black',
      strokeWidth: 4,
    });
    layer.add(shape);

    var tr = new Konva.Transformer({
      nodes: [shape],
    });
    layer.add(tr);

    shape.radius(100);
    layer.draw();

    var rect = Konva.Util._assign({}, tr._getNodeRect());
    delete rect.rotation;
    assert.deepEqual(shape.getClientRect(), rect);
  });

  it('attrs change - ring', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var shape = new Konva.Ring({
      x: stage.width() / 2,
      y: stage.height() / 2,
      innerRadius: 40,
      outerRadius: 70,
      fill: 'yellow',
      stroke: 'black',
      strokeWidth: 4,
    });
    layer.add(shape);

    var tr = new Konva.Transformer({
      nodes: [shape],
    });
    layer.add(tr);

    shape.outerRadius(100);

    layer.draw();
    var rect = Konva.Util._assign({}, tr._getNodeRect());
    delete rect.rotation;
    assert.deepEqual(shape.getClientRect(), rect);

    shape.innerRadius(200);
    var rect = Konva.Util._assign({}, tr._getNodeRect());
    delete rect.rotation;
    assert.deepEqual(shape.getClientRect(), rect);

    layer.draw();
  });

  it('attrs change - star', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var shape = new Konva.Star({
      x: stage.width() / 2,
      y: stage.height() / 2,
      numPoints: 6,
      innerRadius: 40,
      outerRadius: 70,
      fill: 'yellow',
      stroke: 'black',
      strokeWidth: 4,
    });
    layer.add(shape);

    var tr = new Konva.Transformer({
      nodes: [shape],
    });
    layer.add(tr);

    shape.outerRadius(100);

    layer.draw();
    var rect = Konva.Util._assign({}, tr._getNodeRect());
    delete rect.rotation;
    assert.deepEqual(shape.getClientRect(), rect);

    shape.innerRadius(200);
    var rect = Konva.Util._assign({}, tr._getNodeRect());
    delete rect.rotation;
    assert.deepEqual(shape.getClientRect(), rect);

    layer.draw();
  });

  it('attrs change - wedge', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var shape = new Konva.Wedge({
      x: stage.width() / 2,
      y: stage.height() / 2,
      radius: 70,
      angle: 60,
      fill: 'red',
      stroke: 'black',
      strokeWidth: 4,
    });
    layer.add(shape);

    var tr = new Konva.Transformer({
      nodes: [shape],
    });
    layer.add(tr);

    shape.radius(100);
    layer.draw();
    var rect = Konva.Util._assign({}, tr._getNodeRect());
    delete rect.rotation;
    assert.deepEqual(shape.getClientRect(), rect);
  });

  it('attrs change - text', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var shape = new Konva.Text({
      x: stage.width() / 2,
      y: 15,
      text: 'Simple Text',
      fontSize: 60,
      fontFamily: 'Arial',
      fill: 'green',
    });
    layer.add(shape);

    var tr = new Konva.Transformer({
      nodes: [shape],
    });
    layer.add(tr);

    shape.text('Simple');
    layer.draw();
    var rect = Konva.Util._assign({}, tr._getNodeRect());
    delete rect.rotation;
    assert.deepEqual(shape.getClientRect(), rect, 'change text');

    shape.fontSize(30);
    layer.draw();
    var rect = Konva.Util._assign({}, tr._getNodeRect());
    delete rect.rotation;
    assert.deepEqual(shape.getClientRect(), rect, 'change font size');

    shape.padding(10);
    layer.draw();
    var rect = Konva.Util._assign({}, tr._getNodeRect());
    delete rect.rotation;
    assert.deepEqual(shape.getClientRect(), rect, 'change padding');

    shape.lineHeight(2);
    layer.draw();
    var rect = Konva.Util._assign({}, tr._getNodeRect());
    delete rect.rotation;
    assert.deepEqual(shape.getClientRect(), rect, 'change line height');

    shape.width(30);
    layer.draw();
    var rect = Konva.Util._assign({}, tr._getNodeRect());
    delete rect.rotation;
    (assert.deepEqual(shape.getClientRect(), rect), 'change width');

    shape.height(30);
    layer.draw();
    var rect = Konva.Util._assign({}, tr._getNodeRect());
    delete rect.rotation;
    assert.deepEqual(shape.getClientRect(), rect, 'change height');
  });

  it('attrs change - text path', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var shape = new Konva.TextPath({
      x: 0,
      y: 50,
      fill: '#333',
      fontSize: 16,
      fontFamily: 'Arial',
      text: "All the world's a stage, and all the men and women merely players.",
      data: 'M10,10 C0,0 10,150 100,100 S300,150 400,50',
    });
    layer.add(shape);

    var tr = new Konva.Transformer({
      nodes: [shape],
    });
    layer.add(tr);

    shape.text('Simple');
    layer.draw();
    var rect = Konva.Util._assign({}, tr._getNodeRect());
    delete rect.rotation;
    assert.deepEqual(shape.getClientRect(), rect, 'change text');

    shape.fontSize(30);
    layer.draw();
    var rect = Konva.Util._assign({}, tr._getNodeRect());
    delete rect.rotation;
    assert.deepEqual(shape.getClientRect(), rect, 'change font size');

    shape.data('M10,10 C0,0 10,150 100,100 S300,150 400,50');
    layer.draw();
    var rect = Konva.Util._assign({}, tr._getNodeRect());
    delete rect.rotation;
    (assert.deepEqual(shape.getClientRect(), rect), 'change data');
  });

  it('attrs change - image', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    // Create a small canvas to use as an image
    var canvas1 = Konva.Util.createCanvasElement();
    canvas1.width = 100;
    canvas1.height = 100;

    var shape = new Konva.Image({
      x: 50,
      y: 50,
      image: canvas1,
    });
    layer.add(shape);

    var tr = new Konva.Transformer({
      nodes: [shape],
    });
    layer.add(tr);

    // Check initial size
    var rect = Konva.Util._assign({}, tr._getNodeRect());
    delete rect.rotation;
    assert.deepEqual(shape.getClientRect(), rect, 'initial image');
    assert.equal(tr.width(), 100, 'initial width');
    assert.equal(tr.height(), 100, 'initial height');

    // Change to a larger image
    var canvas2 = Konva.Util.createCanvasElement();
    canvas2.width = 200;
    canvas2.height = 150;
    shape.image(canvas2);

    var rect = Konva.Util._assign({}, tr._getNodeRect());
    delete rect.rotation;
    assert.deepEqual(shape.getClientRect(), rect, 'change image size');
    assert.equal(tr.width(), 200, 'new width');
    assert.equal(tr.height(), 150, 'new height');
  });

  it('make sure transformer events are not cloned', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect1 = new Konva.Rect({
      x: stage.width() / 5,
      y: stage.height() / 5,
      width: 50,
      height: 50,
      fill: 'green',
      draggable: true,
    });

    layer.add(rect1);

    var tr1 = new Konva.Transformer({
      nodes: [rect1],
    });
    layer.add(tr1);

    var rect2 = rect1.clone({
      fill: 'red',
      x: stage.width() / 3,
      y: stage.height() / 3,
    });
    layer.add(rect2);

    tr1.destroy();

    var tr2 = new Konva.Transformer({
      nodes: [rect2],
    });
    layer.add(tr2);

    // should not throw error
    rect2.width(100);

    assertAlmostEqual(tr2.width(), 100);

    stage.draw();
  });

  it('try to move anchor on scaled with css stage', function () {
    if (isNode) {
      return;
    }
    var stage = addStage();
    stage.container().style.transform = 'scale(0.5)';
    stage.container().style.transformOrigin = 'top left';

    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 0,
      y: 0,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
      keepRatio: false,
    });
    layer.add(tr);
    layer.draw();

    sm(stage, {
      x: 50,
      y: 50,
    });
    simulateMouseDown(tr, {
      x: 50,
      y: 50,
    });

    var target = stage.getIntersection({
      x: 50,
      y: 50,
    });
    simulateMouseMove(tr, {
      x: 100,
      y: 50,
    });

    // here is duplicate, because transformer is listening window events
    simulateMouseUp(tr, {
      x: 100,
      y: 50,
    });
    su(stage, {
      x: 100,
      y: 50,
    });

    assertAlmostEqual(rect.width() * rect.scaleX(), 200);
  });

  it('rotate several nodes', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect1 = new Konva.Rect({
      x: 50,
      y: 50,
      draggable: true,
      width: 50,
      height: 50,
      fill: 'yellow',
    });
    layer.add(rect1);

    var rect2 = new Konva.Rect({
      x: 100,
      y: 100,
      draggable: true,
      width: 50,
      height: 50,
      fill: 'red',
    });

    layer.add(rect2);

    var tr = new Konva.Transformer({
      nodes: [rect1, rect2],
    });
    layer.add(tr);
    layer.draw();

    tr._fitNodesInto({
      x: 100,
      y: 0,
      width: 100,
      height: 100,
      rotation: Konva.getAngle(90),
    });

    layer.draw();

    assertAlmostEqual(rect1.x(), 100);
    assertAlmostEqual(rect1.y(), 0);
    assertAlmostEqual(rect1.width() + rect2.width(), 100);
    assertAlmostEqual(rect1.height() + rect2.width(), 100);
    assertAlmostEqual(rect1.rotation(), 90);

    assertAlmostEqual(rect2.x(), 50);
    assertAlmostEqual(rect2.y(), 50);
    assertAlmostEqual(rect2.width() + rect2.width(), 100);
    assertAlmostEqual(rect2.height() + rect2.width(), 100);
    assertAlmostEqual(tr.rotation(), 90);

    tr._fitNodesInto({
      x: 100,
      y: 100,
      width: 100,
      height: 100,
      rotation: Konva.getAngle(180),
    });

    assertAlmostEqual(tr.x(), rect1.x());
    assertAlmostEqual(tr.y(), rect1.y());
    assertAlmostEqual(tr.width(), rect1.width() + rect2.width());
    assertAlmostEqual(tr.height(), rect1.height() + rect2.width());
    assertAlmostEqual(tr.rotation(), 180);
  });

  it('events on several nodes', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect1 = new Konva.Rect({
      x: 100,
      y: 60,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect1);
    var rect2 = new Konva.Rect({
      x: 100,
      y: 60,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect2);

    var transformstart = 0;
    var transform = 0;
    var transformend = 0;

    rect1.on('transformstart', function () {
      transformstart += 1;
    });
    rect1.on('transform', function () {
      transform += 1;
    });
    rect1.on('transformend', function () {
      transformend += 1;
    });

    rect2.on('transformstart', function () {
      transformstart += 1;
    });
    rect2.on('transform', function () {
      transform += 1;
    });
    rect2.on('transformend', function () {
      transformend += 1;
    });

    var tr = new Konva.Transformer({
      nodes: [rect1, rect2],
    });
    layer.add(tr);

    layer.draw();

    simulateMouseDown(tr, {
      x: 100,
      y: 60,
    });

    simulateMouseMove(tr, {
      x: 105,
      y: 60,
    });

    simulateMouseUp(tr, {
      x: 105,
      y: 60,
    });

    assert.equal(transformstart, 2);
    assert.equal(transform, 2);
    assert.equal(transformend, 2);
  });

  it('transform several rotated nodes', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect1 = new Konva.Rect({
      x: 50,
      y: 50,
      draggable: true,
      width: 50,
      height: 50,
      fill: 'blue',
      rotation: 45,
    });
    layer.add(rect1);

    var rect2 = new Konva.Rect({
      x: 100,
      y: 100,
      draggable: true,
      width: 50,
      height: 50,
      fill: 'red',
      rotation: 120,
    });

    layer.add(rect2);

    var tr = new Konva.Transformer({
      nodes: [rect1, rect2],
    });
    layer.add(tr);
    layer.draw();

    tr._fitNodesInto({
      x: 100,
      y: 0,
      width: 100,
      height: 100,
      rotation: Konva.getAngle(90),
    });

    layer.draw();

    assertAlmostEqual(rect1.x(), 100);
    assertAlmostEqual(rect1.y(), 41.421356237309496);
    assertAlmostEqual(rect1.width() + rect2.width(), 100);
    assertAlmostEqual(rect1.height() + rect2.width(), 100);
    assertAlmostEqual(rect1.rotation(), 132.45339125826706);

    assertAlmostEqual(rect2.x(), 46.41016151377549);
    assertAlmostEqual(rect2.y(), 100);
    assertAlmostEqual(rect2.width() + rect2.width(), 100);
    assertAlmostEqual(rect2.height() + rect2.width(), 100);
    assertAlmostEqual(tr.rotation(), 90);

    tr._fitNodesInto({
      x: 100,
      y: 100,
      width: 100,
      height: 100,
      rotation: Konva.getAngle(180),
    });

    assertAlmostEqual(tr.x(), 100);
    assertAlmostEqual(tr.y(), 100);
  });

  it('drag several nodes', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect1 = new Konva.Rect({
      x: 50,
      y: 50,
      draggable: true,
      width: 50,
      height: 50,
      fill: 'yellow',
    });
    layer.add(rect1);

    var rect2 = new Konva.Rect({
      x: 100,
      y: 100,
      draggable: true,
      width: 50,
      height: 50,
      fill: 'red',
    });

    layer.add(rect2);

    var dragstart = 0;
    var dragmove = 0;
    var dragend = 0;

    rect2.on('dragstart', () => {
      dragstart += 1;
    });
    rect2.on('dragmove', () => {
      dragmove += 1;
    });
    rect2.on('dragend', () => {
      dragend += 1;
    });

    var tr = new Konva.Transformer({
      nodes: [rect1, rect2],
    });

    // make sure drag also triggers on the transformer.
    tr.on('dragstart', (e) => {
      assert.equal(!!e.evt, true);
      dragstart += 1;
    });
    tr.on('dragmove', () => {
      dragmove += 1;
    });
    tr.on('dragend', () => {
      dragend += 1;
    });

    // also drag should bubble to stage
    // two times for two rects
    stage.on('dragstart', (e) => {
      assert.equal(!!e.evt, true);
      dragstart += 1;
    });

    layer.add(tr);
    layer.draw();

    simulateMouseDown(tr, {
      x: 75,
      y: 75,
    });
    sm(stage, {
      x: 80,
      y: 80,
    });

    sm(stage, {
      x: 85,
      y: 85,
    });

    su(stage, {
      x: 80,
      y: 80,
    });

    // proxy drag to other nodes
    assert.equal(rect2.x(), 110);
    assert.equal(rect2.y(), 110);
    assert.equal(dragstart, 4, 'dragstart');
    assert.equal(dragmove, 3, 'dragmove');
    assert.equal(dragend, 2, 'dragend');
  });

  it('reattach from several and drag one', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect1 = new Konva.Rect({
      x: 50,
      y: 50,
      draggable: true,
      width: 50,
      height: 50,
      fill: 'yellow',
    });
    layer.add(rect1);

    var rect2 = new Konva.Rect({
      x: 100,
      y: 100,
      draggable: true,
      width: 50,
      height: 50,
      fill: 'red',
    });

    layer.add(rect2);

    var tr = new Konva.Transformer({
      nodes: [rect1, rect2],
    });
    layer.add(tr);
    layer.draw();

    tr.nodes([rect1]);

    // now drag just the first
    simulateMouseDown(tr, {
      x: 125,
      y: 125,
    });
    sm(stage, {
      x: 130,
      y: 130,
    });

    su(stage, {
      x: 130,
      y: 130,
    });

    // no changes on the second
    assert.equal(rect1.x(), 50);
    assert.equal(rect1.y(), 50);
  });

  it('transformer should not hide shapes', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect1 = new Konva.Rect({
      x: 50,
      y: 50,
      draggable: true,
      width: 50,
      height: 50,
      fill: 'yellow',
    });
    layer.add(rect1);

    var click = 0;

    rect1.on('click', () => {
      click += 1;
    });

    var tr = new Konva.Transformer({
      nodes: [rect1],
    });
    layer.add(tr);
    layer.draw();

    simulateMouseDown(tr, {
      x: 75,
      y: 75,
    });
    sm(stage, {
      x: 75,
      y: 75,
    });

    su(stage, {
      x: 75,
      y: 75,
    });

    // proxy drag to other nodes
    assert.equal(click, 1);
  });

  it('drag several nodes by transformer back', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect1 = new Konva.Rect({
      x: 50,
      y: 50,
      draggable: true,
      width: 50,
      height: 50,
      fill: 'yellow',
    });
    layer.add(rect1);

    var rect2 = new Konva.Rect({
      x: 100,
      y: 100,
      draggable: true,
      width: 50,
      height: 50,
      fill: 'red',
    });

    layer.add(rect2);

    var dragstart = 0;
    var dragmove = 0;
    var dragend = 0;

    rect1.on('dragstart', () => {
      dragstart += 1;
    });
    rect1.on('dragmove', () => {
      dragmove += 1;
    });
    rect1.on('dragend', () => {
      dragend += 1;
    });
    rect2.on('dragstart', () => {
      dragstart += 1;
    });
    rect2.on('dragmove', () => {
      dragmove += 1;
    });
    rect2.on('dragend', () => {
      dragend += 1;
    });

    var tr = new Konva.Transformer({
      nodes: [rect1, rect2],
      shouldOverdrawWholeArea: true,
    });

    tr.on('dragstart', () => {
      dragstart += 1;
    });
    tr.on('dragmove', () => {
      dragmove += 1;
    });
    tr.on('dragend', () => {
      dragend += 1;
    });
    layer.add(tr);
    layer.draw();

    simulateMouseDown(tr, {
      x: 110,
      y: 90,
    });

    // move mouse twice
    // because first move will jus trigger start dragging
    sm(stage, {
      x: 120,
      y: 90,
    });
    sm(stage, {
      x: 120,
      y: 90,
    });

    su(stage, {
      x: 120,
      y: 90,
    });

    // proxy drag to other nodes
    assert.equal(rect1.x(), 60);
    assert.equal(rect1.y(), 50);
    assert.equal(rect2.x(), 110);
    assert.equal(rect2.y(), 100);
    assert.equal(dragstart, 3, 'dragstart');
    assert.equal(dragmove, 3, 'dragmove');
    assert.equal(dragend, 3, 'dragend');
  });

  it('reattach to several nodes', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect1 = new Konva.Rect({
      x: 50,
      y: 50,
      draggable: true,
      width: 50,
      height: 50,
      fill: 'yellow',
    });
    layer.add(rect1);

    var rect2 = new Konva.Rect({
      x: 100,
      y: 100,
      draggable: true,
      width: 50,
      height: 50,
      fill: 'red',
    });

    layer.add(rect2);

    var tr = new Konva.Transformer({
      nodes: [rect1, rect2],
    });
    layer.add(tr);
    layer.draw();

    tr._fitNodesInto({
      x: 100,
      y: 0,
      width: 100,
      height: 100,
      rotation: Konva.getAngle(90),
    });

    assertAlmostEqual(tr.x(), rect1.x());
    assertAlmostEqual(tr.y(), rect1.y());
    assertAlmostEqual(tr.width(), rect1.width() + rect2.width());
    assertAlmostEqual(tr.height(), rect1.height() + rect2.width());
    assertAlmostEqual(tr.rotation(), 90);
    layer.draw();

    tr.nodes([rect1, rect2]);

    assertAlmostEqual(tr.x(), 0);
    assertAlmostEqual(tr.y(), 0);
    assertAlmostEqual(tr.width(), rect1.width() + rect2.width());
    assertAlmostEqual(tr.height(), rect1.height() + rect2.width());
    assertAlmostEqual(tr.rotation(), 0);
  });

  it('rotate several nodes inside different parents', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect1 = new Konva.Rect({
      x: 0,
      y: 0,
      draggable: true,
      width: 50,
      height: 50,
      fill: 'yellow',
    });
    layer.add(rect1);

    var group = new Konva.Group({
      x: 50,
      scaleX: 2,
    });

    layer.add(group);

    var rect2 = new Konva.Rect({
      x: 0,
      y: 50,
      draggable: true,
      width: 25,
      height: 50,
      fill: 'red',
    });
    group.add(rect2);

    var tr = new Konva.Transformer({
      nodes: [rect1, rect2],
    });
    layer.add(tr);
    layer.draw();

    assert.equal(tr.x(), 0);
    assert.equal(tr.y(), 0);
    assert.equal(tr.width(), 100);
    assert.equal(tr.height(), 100);
    assert.equal(tr.rotation(), 0);

    // fit into the same area
    const box = {
      x: 0,
      y: 0,
      width: 100,
      height: 100,
      rotation: 0,
    };

    tr._fitNodesInto(box);

    var newBox = tr._getNodeRect();

    assertAlmostEqual(box.x, newBox.x);
    assertAlmostEqual(box.y, newBox.y);
    assertAlmostEqual(box.width, newBox.width);
    assertAlmostEqual(box.height, newBox.height);
    assertAlmostEqual(box.rotation, newBox.rotation);

    assertAlmostEqual(rect1.x(), 0);
    assertAlmostEqual(rect1.y(), 0);
    assertAlmostEqual(rect1.width(), 50);
    assertAlmostEqual(rect1.height(), 50);
    assertAlmostEqual(rect1.rotation(), 0);

    assertAlmostEqual(rect2.x(), 0);
    assertAlmostEqual(rect2.y(), 50);
    assertAlmostEqual(rect2.width(), 25);
    assertAlmostEqual(rect2.height(), 50);
    assertAlmostEqual(rect2.rotation(), 0);
  });

  it('can attach transformer into several nodes and fit into negative scale', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect1 = new Konva.Rect({
      x: 0,
      y: 0,
      draggable: true,
      width: 50,
      height: 50,
      fill: 'yellow',
    });
    layer.add(rect1);

    var rect2 = new Konva.Rect({
      x: 50,
      y: 50,
      draggable: true,
      width: 50,
      height: 50,
      fill: 'red',
    });

    layer.add(rect2);

    var tr = new Konva.Transformer({
      nodes: [rect1, rect2],
    });
    layer.add(tr);

    tr._fitNodesInto({
      x: 100,
      y: 0,
      width: 0,
      height: 100,
      rotation: 0,
    });

    tr._fitNodesInto({
      x: 100,
      y: 0,
      width: -100,
      height: 100,
      rotation: 0,
    });

    layer.draw();
    assertAlmostEqual(Math.round(tr.x()), 0);
    assertAlmostEqual(Math.round(tr.y()), 0);
    assertAlmostEqual(tr.width(), rect1.width() + rect2.width());
    assertAlmostEqual(tr.height(), rect1.height() + rect2.height());
    assertAlmostEqual(tr.rotation(), 0);
  });

  it('boundBoxFox should work in absolute coordinates', function () {
    var stage = addStage();
    var layer = new Konva.Layer({
      x: 10,
      y: 10,
      scaleX: 2,
      scaleY: 2,
    });
    stage.add(layer);

    var rect1 = new Konva.Rect({
      x: 0,
      y: 0,
      draggable: true,
      width: 50,
      height: 50,
      fill: 'yellow',
    });
    layer.add(rect1);

    var rect2 = new Konva.Rect({
      x: 50,
      y: 50,
      draggable: true,
      width: 50,
      height: 50,
      fill: 'red',
    });

    layer.add(rect2);

    var callCount = 0;
    var tr = new Konva.Transformer({
      nodes: [rect1, rect2],
      boundBoxFunc: function (oldBox, newBox) {
        callCount += 1;
        assert.deepEqual(oldBox, {
          x: 10,
          y: 10,
          width: 200,
          height: 200,
          rotation: 0,
        });
        assert.deepEqual(newBox, {
          x: 10,
          y: 10,
          width: 300,
          height: 200,
          rotation: 0,
        });
        return newBox;
      },
    });
    layer.add(tr);

    tr._fitNodesInto({
      x: 10,
      y: 10,
      width: 300,
      height: 200,
      rotation: 0,
    });
    assert.equal(callCount, 1);
  });

  it('check transform cache', function () {
    var stage = addStage({ scaleX: 0.5, scaleY: 0.5 });
    var layer = new Konva.Layer();
    stage.add(layer);

    var textNode = new Konva.Text({
      text: 'Some text here',
      x: 300,
      y: 100,
      fontSize: 20,
      draggable: true,
      width: 200,
    });

    var tr = new Konva.Transformer({
      nodes: [textNode],
      enabledAnchors: [
        'top-left',
        'top-right',
        'bottom-left',
        'bottom-right',
        'middle-left',
        'middle-right',
      ],
      boundBoxFunc: function (oldBox, newBox) {
        if (newBox.width < 5 || newBox.height < 5 || newBox.width > 1000) {
          return oldBox;
        }
        return newBox;
      },
    });

    layer.add(tr);
    layer.add(textNode);

    assert.equal(textNode.getClientRect().width, 100);
  });

  // ======================================================
  it('init transformer on simple rectangle', function () {
    var stage = addStage();
    stage.rotation(45);

    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 100,
      y: 60,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
      rotation: 45,
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      useSingleNodeRotation: false,
      nodes: [rect],
    });
    layer.add(tr);

    layer.draw();
    assert.equal(tr.getClassName(), 'Transformer');

    assert.equal(tr.rotation(), 0);
  });

  it('use several transformers on a single node', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 100,
      y: 60,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr1 = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr1);

    var tr2 = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr2);

    // detach tr1
    tr1.nodes([]);

    // update rect
    rect.setAttrs({ x: 0, y: 0, width: 50, height: 50 });

    // it should update second transformer
    assert.equal(tr2.x(), rect.x());
    assert.equal(tr2.y(), rect.y());
    assert.equal(tr2.width(), rect.width());
    assert.equal(tr2.height(), rect.height());
  });
  it('detached transformer should not affect client rect', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 100,
      y: 60,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [],
    });
    layer.add(tr);

    const layerClientRect = layer.getClientRect();
    const rectClientRect = rect.getClientRect();

    // the client rect should not be affected by the transformer
    assert.deepEqual(layerClientRect, rectClientRect);
  });
  it('attached transformer should affect client rect', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 100,
      y: 60,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr);

    const layerClientRect = layer.getClientRect();
    const rectClientRect = rect.getClientRect();
    const trClientRect = tr.getClientRect();

    // the client rect should be affecte by the transformer
    assert.notDeepEqual(layerClientRect, rectClientRect);
    assert.deepEqual(layerClientRect, trClientRect);
  });

  it('cloning of transformer should double create child elements', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 100,
      y: 60,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr);

    const clone = tr.clone();
    assert.equal(clone.getChildren().length, tr.getChildren().length);
    assert.equal(clone.nodes().length, 0);
  });

  it('should filter parent of the transformer', function () {
    const stage = addStage();

    const layer = new Konva.Layer();
    stage.add(layer);

    const tr = new Konva.Transformer();
    layer.add(tr);

    const oldError = console.error;
    let called = false;
    console.error = function () {
      called = true;
    };
    tr.nodes([layer]);
    assert.equal(tr.nodes().length, 0);
    console.error = oldError;
    assert.equal(called, true);
  });

  it('anchorStyleFunc', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 100,
      y: 60,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr);
    // manual check of correct position of node
    var handler = tr.findOne<Rect>('.bottom-right')!;
    assert.equal(handler.fill(), 'white');

    tr.anchorStyleFunc((anchor) => {
      if (anchor.hasName('bottom-right')) {
        anchor.fill('red');
      }
    });
    assert.equal(handler.fill(), 'red');
    tr.anchorStyleFunc(null);
    assert.equal(handler.fill(), 'white');
  });

  it('flip rectangle', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      draggable: true,
      x: 150,
      y: 50,
      width: 100,
      height: 100,
      fillLinearGradientStartPoint: { x: -50, y: -50 },
      fillLinearGradientEndPoint: { x: 50, y: 50 },
      fillLinearGradientColorStops: [0, 'red', 1, 'yellow'],
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
      flipEnabled: false,
    });
    layer.add(tr);

    layer.draw();

    simulateMouseDown(tr, {
      x: 150,
      y: 50,
    });
    simulateMouseMove(tr, {
      x: 250,
      y: 50,
    });
    simulateMouseMove(tr, {
      x: 350,
      y: 50,
    });

    simulateMouseUp(tr, {
      x: 350,
      y: 50,
    });

    layer.draw();

    assertAlmostEqual(rect.x(), 250);
    assertAlmostEqual(rect.y(), 50);
    assertAlmostEqual(rect.scaleX(), 1);
    assertAlmostEqual(rect.scaleY(), 1);
  });

  it('should be able to prevent rotation in transform event', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 55,
      y: 55,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr);
    layer.draw();

    tr.on('transform', function (e) {
      tr.rotation(0);
    });

    simulateMouseDown(tr, {
      x: 100,
      y: 2,
    });
    simulateMouseMove(tr, {
      x: 110,
      y: 2,
    });
    assert.equal(tr.rotation(), 0);
    simulateMouseUp(tr, { x: 110, y: 2 });
  });

  it('skip render on hit graph while transforming', function (done) {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 55,
      y: 55,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr);
    layer.draw();

    simulateMouseDown(tr, {
      x: 100,
      y: 2,
    });
    simulateMouseMove(tr, {
      x: 110,
      y: 2,
    });
    let shape = layer.getIntersection({
      x: 100,
      y: 100,
    });
    assert.equal(shape, null);
    simulateMouseUp(tr, { x: 110, y: 2 });
    layer.draw();
    shape = layer.getIntersection({
      x: 100,
      y: 100,
    });
    assert.equal(shape, rect);
    // reset position
    rect.setAttrs({
      x: 50,
      y: 50,
      draggable: true,
      width: 100,
      height: 100,
    });

    tr.nodes([rect]);
    layer.draw();
    // now check if graph is visible back when we moved a bit
    simulateMouseDown(tr, {
      x: 100,
      y: 2,
    });
    simulateMouseMove(tr, {
      x: 110,
      y: 2,
    });
    setTimeout(() => {
      shape = layer.getIntersection({
        x: 100,
        y: 100,
      });
      assert.equal(shape, null);
      simulateMouseUp(tr, { x: 110, y: 2 });
      setTimeout(() => {
        shape = layer.getIntersection({
          x: 100,
          y: 100,
        });
        assert.equal(shape, rect);
        done();
      }, 100);
    }, 100);
  });

  it('enable hit graph back on transformer destroy', function (done) {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 55,
      y: 55,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr);
    layer.draw();

    // now check if graph is visible back when we moved a bit
    simulateMouseDown(tr, {
      x: 100,
      y: 2,
    });
    simulateMouseMove(tr, {
      x: 110,
      y: 2,
    });
    setTimeout(() => {
      tr.destroy();
      setTimeout(() => {
        var shape = layer.getIntersection({
          x: 100,
          y: 100,
        });
        assert.equal(shape, rect);
        done();
      }, 100);
    }, 100);
  });

  it('should properly clean up subscriptions on detach/destroy', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 100,
      y: 60,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);
    // draw to attach all listeners
    layer.draw();

    // Count initial number of event listeners
    var initialListeners = Object.keys(rect.eventListeners).length;

    // Create and attach first transformer
    var tr1 = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr1);

    // Destroy first transformer
    tr1.destroy();

    // Create and attach second transformer
    var tr2 = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr2);

    // Destroy second transformer
    tr2.destroy();

    // Check that we have same number of listeners as initially
    assert.equal(
      Object.keys(rect.eventListeners).length,
      initialListeners,
      'Event listeners should be cleaned up properly'
    );
  });

  it('should handle transformation when node is not on stage (case for node destroy)', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    // Create a rect but don't add it to stage yet
    var rect = new Konva.Rect({
      x: 50,
      y: 50,
      width: 100,
      height: 100,
      fill: 'yellow',
    });

    var tr = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr);

    // Should not throw error when drawing with node not on stage
    layer.draw();

    // Transformer should have zero size when node is not on stage

    // Try to move an anchor to trigger transformation - should throw error
    simulateMouseDown(tr, {
      x: 50,
      y: 50,
    });
    simulateMouseMove(tr, {
      x: 60,
      y: 60,
    });
    simulateMouseUp(tr, {
      x: 60,
      y: 60,
    });
  });

  it('should not be draggable via back area when all attached nodes are non-draggable', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 50,
      y: 50,
      draggable: false,
      width: 50,
      height: 50,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
      shouldOverdrawWholeArea: true,
    });
    layer.add(tr);
    layer.draw();

    var back = tr.findOne('.back');
    assert.notEqual(back, null, 'Back shape should exist');
    assert.equal(
      back!.draggable(),
      false,
      'Back should not be draggable when node is not draggable'
    );

    // Try to drag via back area - should not move
    var initialX = rect.x();
    var initialY = rect.y();

    simulateMouseDown(tr, {
      x: 75, // center of the rect/back area
      y: 75,
    });
    sm(stage, {
      x: 85,
      y: 85,
    });
    su(stage, {
      x: 85,
      y: 85,
    });

    assert.equal(
      rect.x(),
      initialX,
      'Rect should not move when dragging back area of non-draggable node'
    );
    assert.equal(
      rect.y(),
      initialY,
      'Rect should not move when dragging back area of non-draggable node'
    );
  });

  it('should be draggable via back area when at least one attached node is draggable', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect1 = new Konva.Rect({
      x: 50,
      y: 50,
      draggable: false,
      width: 50,
      height: 50,
      fill: 'yellow',
    });
    layer.add(rect1);

    var rect2 = new Konva.Rect({
      x: 100,
      y: 100,
      draggable: true,
      width: 50,
      height: 50,
      fill: 'red',
    });
    layer.add(rect2);

    var tr = new Konva.Transformer({
      nodes: [rect1, rect2],
      shouldOverdrawWholeArea: true,
    });
    layer.add(tr);
    layer.draw();

    var back = tr.findOne('.back');
    assert.notEqual(back, null, 'Back shape should exist');
    assert.equal(
      back!.draggable(),
      true,
      'Back should be draggable when at least one node is draggable'
    );
  });

  it('should update back draggable when node draggable property changes', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 50,
      y: 50,
      draggable: true,
      width: 50,
      height: 50,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
      shouldOverdrawWholeArea: true,
    });
    layer.add(tr);
    layer.draw();

    var back = tr.findOne('.back');
    assert.notEqual(back, null, 'Back shape should exist');
    assert.equal(back!.draggable(), true, 'Back should initially be draggable');

    // Change node to non-draggable
    rect.draggable(false);
    assert.equal(
      back!.draggable(),
      false,
      'Back should become non-draggable when node becomes non-draggable'
    );

    // Change back to draggable
    rect.draggable(true);
    assert.equal(
      back!.draggable(),
      true,
      'Back should become draggable when node becomes draggable'
    );
  });

  it('should handle mixed draggable states correctly', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect1 = new Konva.Rect({
      x: 50,
      y: 50,
      draggable: true,
      width: 50,
      height: 50,
      fill: 'yellow',
    });
    layer.add(rect1);

    var rect2 = new Konva.Rect({
      x: 100,
      y: 100,
      draggable: false,
      width: 50,
      height: 50,
      fill: 'red',
    });
    layer.add(rect2);

    var tr = new Konva.Transformer({
      nodes: [rect1, rect2],
      shouldOverdrawWholeArea: true,
    });
    layer.add(tr);
    layer.draw();

    var back = tr.findOne('.back');
    assert.notEqual(back, null, 'Back shape should exist');
    assert.equal(
      back!.draggable(),
      true,
      'Back should be draggable when at least one node is draggable'
    );

    // Make both non-draggable
    rect1.draggable(false);
    assert.equal(
      back!.draggable(),
      false,
      'Back should be non-draggable when all nodes are non-draggable'
    );

    // Make one draggable again
    rect2.draggable(true);
    assert.equal(
      back!.draggable(),
      true,
      'Back should be draggable when at least one node is draggable'
    );
  });

  // ======================================================
  // rotateAnchorAngle tests
  // ======================================================

  it('rotateAnchorAngle positions rotater correctly at different angles', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 50,
      y: 50,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr);
    layer.draw();

    var rotater = tr.findOne('.rotater')!;
    var offset = tr.rotateAnchorOffset();

    // 0 degrees (default): top-center
    assertAlmostEqual(rotater.x(), 50);
    assertAlmostEqual(rotater.y(), -offset);

    // 90 degrees: middle-right
    tr.rotateAnchorAngle(90);
    assertAlmostEqual(rotater.x(), 100 + offset);
    assertAlmostEqual(rotater.y(), 50);

    // 180 degrees: bottom-center
    tr.rotateAnchorAngle(180);
    assertAlmostEqual(rotater.x(), 50);
    assertAlmostEqual(rotater.y(), 100 + offset);

    // -90 degrees: middle-left
    tr.rotateAnchorAngle(-90);
    assertAlmostEqual(rotater.x(), -offset);
    assertAlmostEqual(rotater.y(), 50);
  });

  it('drag rotation works with rotateAnchorAngle at 90 (right side)', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    // Position rect so rotater at right side stays within stage bounds (578x200)
    var rect = new Konva.Rect({
      x: 50,
      y: 50,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
      rotateAnchorAngle: 90,
    });
    layer.add(tr);
    layer.draw();

    var rotater = tr.findOne('.rotater')!;
    var pos = rotater.getAbsolutePosition();

    simulateMouseDown(tr, { x: pos.x, y: pos.y });
    simulateMouseMove(tr, { x: pos.x - 100, y: pos.y + 100 });
    simulateMouseUp(tr, { x: pos.x - 100, y: pos.y + 100 });

    assert.equal(rect.rotation(), 90);
  });

  it('drag rotation works with rotateAnchorAngle at -90 (left side)', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    // Position rect so rotater at left side stays within stage bounds
    var rect = new Konva.Rect({
      x: 150,
      y: 50,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
      rotateAnchorAngle: -90,
    });
    layer.add(tr);
    layer.draw();

    var rotater = tr.findOne('.rotater')!;
    var pos = rotater.getAbsolutePosition();

    simulateMouseDown(tr, { x: pos.x, y: pos.y });
    simulateMouseMove(tr, { x: pos.x + 100, y: pos.y - 100 });
    simulateMouseUp(tr, { x: pos.x + 100, y: pos.y - 100 });

    assertAlmostEqual(rect.rotation(), 90);
  });

  it('drag rotation works with rotateAnchorAngle at 180 (bottom)', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    // Position rect so rotater at bottom stays within stage bounds (height=200)
    var rect = new Konva.Rect({
      x: 50,
      y: 10,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
      rotateAnchorAngle: 180,
    });
    layer.add(tr);
    layer.draw();

    var rotater = tr.findOne('.rotater')!;
    var pos = rotater.getAbsolutePosition();

    simulateMouseDown(tr, { x: pos.x, y: pos.y });
    simulateMouseMove(tr, { x: pos.x - 100, y: pos.y - 100 });
    simulateMouseUp(tr, { x: pos.x - 100, y: pos.y - 100 });

    assertAlmostEqual(rect.rotation(), 90);
  });

  it('drag rotation works with rotateAnchorAngle when angleDeg is false', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 50,
      y: 50,
      draggable: true,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
      rotateAnchorAngle: 90,
    });
    layer.add(tr);
    layer.draw();

    var rotater = tr.findOne('.rotater')!;
    var pos = rotater.getAbsolutePosition();

    Konva.angleDeg = false;
    try {
      simulateMouseDown(tr, { x: pos.x, y: pos.y });
      simulateMouseMove(tr, { x: pos.x - 100, y: pos.y + 100 });
      simulateMouseUp(tr, { x: pos.x - 100, y: pos.y + 100 });
    } finally {
      Konva.angleDeg = true;
    }

    assertAlmostEqual(rect.rotation(), Math.PI / 2);
  });

  it('should not allow adding external nodes as children of Transformer', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var rect = new Konva.Rect({
      x: 50,
      y: 50,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);

    var tr = new Konva.Transformer({
      nodes: [rect],
    });
    layer.add(tr);
    layer.draw();

    // Internal anchors should exist (were added during construction)
    assert.ok(tr.findOne('.top-left'));
    assert.ok(tr.findOne('.back'));

    // Adding external node to transformer should be blocked
    var rect2 = new Konva.Rect({ width: 50, height: 50 });
    tr.add(rect2);

    // rect2 should NOT become a child of the transformer
    assert.notEqual(rect2.getParent(), tr);
  });

  it('update() does not look the anchors up by selector', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);
    var rect = new Konva.Rect({ x: 50, y: 50, width: 100, height: 100 });
    layer.add(rect);
    var tr = new Konva.Transformer({ nodes: [rect] });
    layer.add(tr);

    var finds = countCalls(tr, 'find', () => {
      var findOnes = countCalls(tr, 'findOne', () => tr.update());
      assert.equal(findOnes, 0);
    });
    assert.equal(finds, 0);
    assert.deepEqual(tr.position(), { x: 50, y: 50 });
  });

  it('padding change refreshes the transformer', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);
    var rect = new Konva.Rect({ x: 50, y: 50, width: 100, height: 100 });
    layer.add(rect);
    var tr = new Konva.Transformer({ nodes: [rect], anchorSize: 10 });
    layer.add(tr);

    var anchor = tr.findOne<Rect>('.top-left')!;
    assert.equal(anchor.offsetX(), 5);
    tr.padding(10);
    assert.equal(anchor.offsetX(), 15);
  });

  for (const flatLine of [false, true]) {
    it(`resizing a ${flatLine ? 'horizontal line' : 'zero-width rectangle'} leaves its degenerate geometry unchanged`, function () {
      const stage = addStage();
      const layer = new Konva.Layer();
      stage.add(layer);
      const shape = flatLine
        ? new Konva.Line({
            x: 50,
            y: 50,
            points: [0, 0, 200, 0],
            stroke: 'black',
            strokeWidth: 4,
          })
        : new Konva.Rect({ x: 50, y: 50, width: 0, height: 100, fill: 'red' });
      const tr = new Konva.Transformer({
        nodes: [shape],
        ignoreStroke: true,
        enabledAnchors: ['middle-left', 'middle-right'],
      });
      layer.add(shape, tr);
      layer.draw();
      const before = shape.toObject();
      const anchor = tr.findOne('.middle-right')!.getAbsolutePosition();
      simulateMouseDown(tr, anchor);
      simulateMouseMove(tr, { x: anchor.x + 40, y: anchor.y });
      simulateMouseUp(tr, { x: anchor.x + 40, y: anchor.y });
      assert.deepEqual(shape.toObject(), before);
      assert.isTrue(Object.values(tr.getClientRect()).every(Number.isFinite));
    });
  }

  it('follows a node change made between two pointer moves', async function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);
    var rect = new Konva.Rect({ x: 0, y: 0, width: 160, height: 100 });
    layer.add(rect);
    var tr = new Konva.Transformer({ nodes: [rect] });
    layer.add(tr);
    layer.draw();

    // React users apply the transform through state: the scale is reset right
    // away, the new width lands on the next tick
    rect.on('transform', () => {
      var width = rect.width() * rect.scaleX();
      rect.scaleX(1);
      queueMicrotask(() => rect.width(width));
    });

    simulateMouseDown(tr, { x: 160, y: 50 });
    simulateMouseMove(tr, { x: 200, y: 50 });
    await Promise.resolve();
    assert.equal(rect.width(), 200);
    assert.equal(tr.width(), 200, 'outline follows the deferred width');
    var anchor = tr.findOne<Rect>('.middle-right')!;
    assert.equal(anchor.getAbsolutePosition().x, 200, 'anchor moved');

    // the next move resizes from the new width, not from the stale one
    simulateMouseMove(tr, { x: 240, y: 50 });
    await Promise.resolve();
    assertAlmostEqual(rect.width(), 240);
    simulateMouseUp(tr, { x: 240, y: 50 });
    assert.equal(tr.width(), 240);
    assert.equal(anchor.getAbsolutePosition().x, 240);
  });

  it('touchstart grabs an anchor with a finger missing from touches', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);
    var rect = new Konva.Rect({
      x: 50,
      y: 50,
      width: 100,
      height: 100,
      fill: 'red',
    });
    layer.add(rect);
    var tr = new Konva.Transformer({ nodes: [rect] });
    layer.add(tr);
    layer.draw();

    // the new finger is reported only in changedTouches
    var grabbing = { x: 150, y: 150, id: 1 };
    simulateTouchStart(stage, [], [grabbing]);
    assert.equal(tr.isTransforming(), true);

    grabbing = { x: 170, y: 170, id: 1 };
    tr._handleMouseMove(touchEvent(stage, 'touchmove', [grabbing]));
    assert.closeTo(rect.width() * rect.scaleX(), 120, 0.001);
    assert.closeTo(rect.height() * rect.scaleY(), 120, 0.001);

    tr._handleMouseUp(touchEvent(stage, 'touchend', [], [grabbing]));
    assert.equal(tr.isTransforming(), false);
    simulateTouchEnd(stage, [], [grabbing]);
  });

  it('an anchor press without a stage pointer does not start a transform', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);
    var rect = new Konva.Rect({
      x: 50,
      y: 50,
      width: 100,
      height: 100,
      fill: 'red',
    });
    layer.add(rect);
    var tr = new Konva.Transformer({ nodes: [rect] });
    layer.add(tr);
    layer.draw();

    var transformstart = 0;
    rect.on('transformstart', () => transformstart++);

    // fired by the app before the stage has seen any pointer
    tr.findOne('.bottom-right')!.fire('mousedown', {
      evt: { button: 0 } as MouseEvent,
    });
    assert.equal(tr.isTransforming(), false);
    assert.equal(transformstart, 0);

    // the anchor still works for the next real press
    simulateMouseDown(tr, { x: 150, y: 150 });
    assert.equal(tr.isTransforming(), true);
    simulateMouseUp(tr, { x: 150, y: 150 });
    assert.equal(tr.isTransforming(), false);
  });

  it('transform follows the finger that grabbed the anchor', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);
    var rect = new Konva.Rect({
      x: 50,
      y: 50,
      width: 100,
      height: 100,
      fill: 'red',
    });
    layer.add(rect);
    var tr = new Konva.Transformer({ nodes: [rect] });
    layer.add(tr);
    layer.draw();

    var transformend = 0;
    rect.on('transformend', () => transformend++);
    var resting = { x: 10, y: 10, id: 0 };
    var grabbing = { x: 150, y: 150, id: 1 };

    // first finger rests on the stage, second grabs the bottom-right anchor
    simulateTouchStart(stage, [resting]);
    simulateTouchStart(stage, [resting, grabbing], [grabbing]);
    assert.equal(tr.isTransforming(), true);

    // the resting finger moves: the shape must not change
    resting = { x: 30, y: 30, id: 0 };
    tr._handleMouseMove(
      touchEvent(stage, 'touchmove', [resting, grabbing], [resting])
    );
    assert.equal(rect.width() * rect.scaleX(), 100);
    assert.equal(rect.height() * rect.scaleY(), 100);

    // the grabbing finger moves: the shape resizes
    grabbing = { x: 170, y: 170, id: 1 };
    tr._handleMouseMove(
      touchEvent(stage, 'touchmove', [resting, grabbing], [grabbing])
    );
    assert.closeTo(rect.width() * rect.scaleX(), 120, 0.001);
    assert.closeTo(rect.height() * rect.scaleY(), 120, 0.001);

    // lifting the resting finger does not end the transform
    tr._handleMouseUp(touchEvent(stage, 'touchend', [grabbing], [resting]));
    assert.equal(tr.isTransforming(), true);
    assert.equal(transformend, 0);

    tr._handleMouseUp(touchEvent(stage, 'touchend', [], [grabbing]));
    assert.equal(tr.isTransforming(), false);
    assert.equal(transformend, 1);
    simulateTouchEnd(stage, [], [grabbing]);
    simulateTouchEnd(stage, [], [resting]);

    // both fingers land in one touchstart: the one on the anchor grabs it
    layer.draw();
    simulateTouchStart(stage, [resting, grabbing]);
    assert.equal(tr.isTransforming(), true);
    grabbing = { x: 190, y: 190, id: 1 };
    tr._handleMouseMove(
      touchEvent(stage, 'touchmove', [resting, grabbing], [grabbing])
    );
    assert.closeTo(rect.width() * rect.scaleX(), 140, 0.001);
    tr._handleMouseUp(touchEvent(stage, 'touchend', [resting], [grabbing]));
    assert.equal(tr.isTransforming(), false);
    simulateTouchEnd(stage, [], [grabbing]);
    simulateTouchEnd(stage, [], [resting]);
  });

  it('a destroyed node is dropped from the transformer', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);
    var rect1 = new Konva.Rect({ x: 50, y: 50, width: 100, height: 100 });
    var rect2 = new Konva.Rect({ x: 200, y: 50, width: 100, height: 100 });
    layer.add(rect1, rect2);
    var tr = new Konva.Transformer({ nodes: [rect1, rect2] });
    layer.add(tr);
    layer.draw();

    rect1.destroy();
    assert.deepEqual(tr.nodes(), [rect2]);
    assert.deepEqual(
      { x: tr.x(), y: tr.y(), width: tr.width(), height: tr.height() },
      { x: 200, y: 50, width: 100, height: 100 }
    );

    rect2.destroy();
    assert.deepEqual(tr.nodes(), []);
    assert.equal(tr.getClientRect().width, 0);
    assert.doesNotThrow(() => layer.draw());
  });

  it('getClientRect() honours its config', function () {
    var stage = addStage();
    var layer = new Konva.Layer({ x: 100 });
    stage.add(layer);
    var rect = new Konva.Rect({ x: 50, y: 50, width: 100, height: 100 });
    layer.add(rect);
    var tr = new Konva.Transformer({ nodes: [rect] });
    layer.add(tr);
    layer.draw();

    var absolute = tr.getClientRect();
    var relative = tr.getClientRect({ relativeTo: layer });
    assert.equal(relative.x, absolute.x - 100);
    assert.equal(relative.width, absolute.width);
    // the layer rect is built from the rects of its children relative to it
    assert.equal(layer.getClientRect().x, absolute.x);
    // the anchors follow the transformer, not the layer
    var anchor = tr._anchors['top-left'];
    assert.deepEqual(anchor.getAbsoluteTransform(layer).getTranslation(), {
      x: 45,
      y: 45,
    });
  });

  it('a transform suppresses the hit graph only on the layers it touches', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    var other = new Konva.Layer();
    stage.add(layer, other);
    var rect = new Konva.Rect({
      x: 50,
      y: 50,
      width: 100,
      height: 100,
      fill: 'yellow',
    });
    layer.add(rect);
    var tr = new Konva.Transformer({ nodes: [rect] });
    layer.add(tr);
    var circle = new Konva.Circle({ x: 400, y: 100, radius: 50, fill: 'red' });
    other.add(circle);
    stage.draw();

    // grab the bottom-right anchor
    sd(stage, { x: 150, y: 150 });
    assert.equal(tr.isTransforming(), true);
    other.draw();
    assert.equal(other.getIntersection({ x: 400, y: 100 }), circle);
    sm(stage, { x: 160, y: 160 });
    simulateMouseUp(tr, { x: 160, y: 160 });
    assert.equal(tr.isTransforming(), false);
    assert.equal(other.getIntersection({ x: 400, y: 100 }), circle);
  });

  it('deprecated aliases return what the new method returns', function () {
    var tr = new Konva.Transformer();
    var errors = countCalls(Konva.Util, 'error', () => {
      assert.equal((tr as any).lineEnabled(false), tr);
      assert.equal((tr as any).lineEnabled(), false);
      assert.equal((tr as any).getLineEnabled(), false);
    });
    assert.equal(errors, 3);
    assert.equal(tr.borderEnabled(), false);
  });
});

describe('Transformer', function () {
  function setup(config = {}) {
    const stage = addStage();
    const layer = new Konva.Layer();
    stage.add(layer);
    const rect = new Konva.Rect({
      x: 60,
      y: 60,
      width: 100,
      height: 80,
      fill: 'red',
    });
    layer.add(rect);
    const tr = new Konva.Transformer({ nodes: [rect], ...config });
    layer.add(tr);
    layer.draw();
    return { stage, layer, rect, tr };
  }

  it('callbacks redraw changes on other layers', async function () {
    const { stage, rect, tr } = setup();
    const guides = new Konva.Layer();
    stage.add(guides);
    const guide = new Konva.Rect({ width: 10, height: 10, fill: 'blue' });
    guides.add(guide);
    const previous = Konva.autoDrawEnabled;
    Konva.autoDrawEnabled = true;
    const changeGuide = () => {
      guide.x(30);
    };
    tr.boundBoxFunc((oldBox, newBox) => {
      changeGuide();
      return newBox;
    });
    rect.on('scaleXChange transform', changeGuide);
    try {
      await nextFrame();
      simulateMouseDown(tr, { x: 160, y: 140 });
      simulateMouseMove(tr, { x: 180, y: 156 });
      simulateMouseUp(tr);
      await nextFrame();
      assert.deepEqual(
        Array.from(guides.getContext().getImageData(35, 5, 1, 1).data),
        [0, 0, 255, 255]
      );
    } finally {
      Konva.autoDrawEnabled = previous;
    }
  });

  it('a duplicate selection applies the transform once', function () {
    const { rect, tr } = setup();
    tr.nodes([rect, rect]);
    simulateMouseDown(tr, { x: 160, y: 140 });
    simulateMouseMove(tr, { x: 260, y: 220 });
    simulateMouseUp(tr);
    assertAlmostEqual(rect.scaleX(), 2);
    assertAlmostEqual(rect.scaleY(), 2);
    assert.deepEqual(tr.nodes(), [rect]);
  });

  it('rejecting a Transformer ancestor keeps other valid selections', function () {
    const { layer, rect, tr } = setup();
    tr.nodes([layer, rect]);
    assert.deepEqual(tr.nodes(), [rect]);
  });

  it('a selected ancestor covers its selected descendants', function () {
    const { layer, rect, tr } = setup();
    const group = new Konva.Group();
    layer.add(group);
    group.add(rect);
    tr.nodes([rect, group]);
    simulateMouseDown(tr, { x: 160, y: 140 });
    simulateMouseMove(tr, { x: 260, y: 220 });
    simulateMouseUp(tr);
    assert.deepEqual(rect.scale(), { x: 1, y: 1 });
    assertAlmostEqual(group.scaleX(), 2);
    assertAlmostEqual(group.scaleY(), 2);
  });

  it('rotation anchor padding points outward at every cardinal angle', function () {
    const { tr } = setup({ padding: 10, rotateAnchorOffset: 30 });
    for (const [angle, x, y] of [
      [0, 50, -40],
      [90, 140, 40],
      [180, 50, 120],
      [-90, -40, 40],
    ]) {
      tr.rotateAnchorAngle(angle);
      const anchor = tr.findOne('.rotater')!;
      assertAlmostEqual(anchor.x(), x);
      assertAlmostEqual(anchor.y(), y);
    }
  });

  it('rotation picks the nearest snap rather than the last snap', function () {
    const { tr, rect } = setup({
      rotationSnaps: [0, 15],
      rotationSnapTolerance: 10,
    });
    const anchor = tr.findOne('.rotater')!;
    const start = anchor.getAbsolutePosition();
    const angle = Math.PI / 30;
    simulateMouseDown(tr, start);
    simulateMouseMove(tr, {
      x: 110 + 90 * Math.sin(angle),
      y: 100 - 90 * Math.cos(angle),
    });
    simulateMouseUp(tr);
    assertAlmostEqual(rect.rotation(), 0);
  });

  it('rotateMode switches between the rotate anchor and corner zones', function () {
    const { stage, tr } = setup();
    const rotater = tr.findOne('.rotater')!;
    const zone = tr.findOne('.rotater-top-right')!;
    assert.equal(tr.rotateMode(), 'handle');
    assert.equal(rotater.visible(), true);
    assert.equal(zone.visible(), false);

    tr.rotateMode('corners');
    stage.draw();
    assert.equal(rotater.visible(), false);
    assert.equal(zone.visible(), true);
    // just outside the top-right corner (160, 60)
    assert.strictEqual(stage.getIntersection({ x: 170, y: 50 }), zone);
    // the resize anchor keeps the corner itself
    assert.strictEqual(
      stage.getIntersection({ x: 162, y: 58 }),
      tr.findOne('.top-right')
    );

    tr.rotateMode('both');
    assert.equal(rotater.visible(), true);
    assert.equal(zone.visible(), true);

    tr.rotateEnabled(false);
    assert.equal(rotater.visible(), false);
    assert.equal(zone.visible(), false);
  });

  it('corner zone rotates the box by the angle the pointer turns', function () {
    const { rect, tr } = setup({ rotateMode: 'corners' });
    // the center is (110, 100), the grabbed point is not on the box diagonal
    simulateMouseDown(tr, { x: 170, y: 50 });
    // the same point turned by 90 degrees around the center
    simulateMouseMove(tr, { x: 160, y: 160 });
    simulateMouseUp(tr);
    assertAlmostEqual(rect.rotation(), 90);
    // rotated around the center
    const box = rect.getClientRect();
    assertAlmostEqual(box.x + box.width / 2, 110);
    assertAlmostEqual(box.y + box.height / 2, 100);
  });

  it('rotation follows the box when the stage pans during the drag', function () {
    const { stage, rect, tr } = setup();
    const start = tr.findOne('.rotater')!.getAbsolutePosition();
    const r = 100 - start.y;
    simulateMouseDown(tr, start);
    stage.y(50);
    // a quarter turn around the moved center (110, 150)
    simulateMouseMove(tr, { x: 110 + r, y: 150 });
    simulateMouseUp(tr);
    assertAlmostEqual(rect.rotation(), 90);
  });

  it('rotation anchor grabbed off its center does not jump', function () {
    const { rect, tr } = setup();
    const pos = tr.findOne('.rotater')!.getAbsolutePosition();
    simulateMouseDown(tr, { x: pos.x + 4, y: pos.y });
    simulateMouseMove(tr, { x: pos.x + 4, y: pos.y + 1 });
    simulateMouseUp(tr);
    assert.isBelow(Math.abs(rect.rotation()), 1);
  });

  it('Shift snaps the rotation to 15 degree steps', function () {
    // rotate the anchor by 20 degrees around the center (110, 100)
    const rotate20 = (shiftKey: boolean, shiftBehavior = 'default') => {
      const { rect, tr } = setup({ rotationSnaps: [0, 90], shiftBehavior });
      const start = tr.findOne('.rotater')!.getAbsolutePosition();
      const angle = Konva.Util.degToRad(20);
      const r = 100 - start.y;
      simulateMouseDown(tr, start);
      simulateMouseMove(tr, {
        x: 110 + r * Math.sin(angle),
        y: 100 - r * Math.cos(angle),
        shiftKey,
      });
      simulateMouseUp(tr);
      return rect.rotation();
    };
    assertAlmostEqual(rotate20(true), 15);
    assertAlmostEqual(rotate20(false), 20);
    assertAlmostEqual(rotate20(true, 'none'), 20);
  });

  it('rotate line stays when anchorStyleFunc hides the rotate anchor', function () {
    const { layer } = setup({
      anchorStyleFunc: (anchor) => {
        if (anchor.hasName('rotater')) anchor.visible(false);
      },
    });
    layer.getContext().clearTrace();
    layer.draw();
    assert.include(layer.getContext().getTrace(), 'lineTo(');
  });

  it('rotation keeps a cursor set during the transform', function () {
    if (isNode) return;
    for (const [rotateMode, anchorName] of [
      ['handle', '.rotater'],
      ['corners', '.rotater-top-right'],
    ]) {
      const { stage, tr } = setup({ rotateMode });
      tr.on('transform', () => (stage.content.style.cursor = 'grabbing'));
      const pos = tr.findOne(anchorName)!.getAbsolutePosition();
      simulateMouseDown(tr, pos);
      simulateMouseMove(tr, { x: pos.x + 20, y: pos.y + 5 });
      simulateMouseMove(tr, { x: pos.x + 40, y: pos.y + 10 });
      const cursor = stage.content.style.cursor;
      simulateMouseUp(tr);
      assert.equal(cursor, 'grabbing', rotateMode);
    }
  });

  it('anchorStyleFunc does not style the rotate zones', function () {
    const styled: string[] = [];
    setup({
      rotateMode: 'corners',
      anchorStyleFunc: (anchor) => styled.push(anchor.name()),
    });
    assert.isAbove(styled.length, 0);
    assert.equal(
      styled.some((name) => name.includes('_rotate-zone')),
      false
    );
  });

  it('ignored mouse buttons do not start a transform', function () {
    const { tr, rect } = setup();
    const previous = Konva.dragButtons;
    Konva.dragButtons = [0];
    let started = 0;
    rect.on('transformstart', () => started++);
    try {
      simulateMouseDown(tr, { x: 160, y: 140, button: 2 });
      simulateMouseUp(tr);
      assert.equal(started, 0);
    } finally {
      Konva.dragButtons = previous;
    }
  });

  it('whole-area hit testing works with the border disabled', function () {
    const { stage, rect, tr } = setup({
      borderEnabled: false,
      shouldOverdrawWholeArea: true,
    });
    rect.fill(undefined);
    stage.draw();
    assert.strictEqual(
      stage.getIntersection({ x: 110, y: 100 }),
      tr.findOne('.back')
    );
  });

  it('detach redraws the old anchors away', async function () {
    const { stage, tr } = setup();
    await nextFrame();
    const position = { x: 57, y: 57 };
    assert.strictEqual(
      stage.getIntersection(position),
      tr.findOne('.top-left')
    );
    tr.detach();
    await nextFrame();
    assert.isNull(stage.getIntersection(position));
  });

  it('anchor hover events keep the active transform cursor', function () {
    if (isNode) return;
    const { stage, tr } = setup();
    const anchor = tr.findOne('.bottom-right')!;
    anchor.fire('mouseenter');
    const cursor = stage.content.style.cursor;
    simulateMouseDown(tr, anchor.getAbsolutePosition());
    anchor.fire('mouseout');
    tr.findOne('.rotater')!.fire('mouseenter');
    const activeCursor = stage.content.style.cursor;
    simulateMouseUp(tr);
    assert.equal(activeCursor, cursor);
  });
  it('Transformer updates when stroke scaling or stroke visibility changes', function () {
    const { rect, tr } = setup();
    rect.setAttrs({ stroke: 'blue', strokeWidth: 10, scaleX: 2, scaleY: 2 });
    assert.deepEqual(tr.size(), { width: 220, height: 180 });
    rect.strokeScaleEnabled(false);
    assert.deepEqual(tr.size(), { width: 210, height: 170 });
    rect.strokeEnabled(false);
    assert.deepEqual(tr.size(), { width: 200, height: 160 });
    rect.strokeEnabled(true);
    rect.stroke(undefined);
    assert.deepEqual(tr.size(), { width: 200, height: 160 });
    rect.strokeLinearGradientColorStops([0, 'red', 1, 'blue']);
    assert.deepEqual(tr.size(), { width: 210, height: 170 });
  });
  it('Transformer includes non-scaling strokes on collapsed nodes and groups', function () {
    const { rect, tr, stage } = setup({ useSingleNodeRotation: false });
    rect.setAttrs({
      stroke: 'blue',
      strokeWidth: 10,
      strokeScaleEnabled: false,
      scaleX: 0,
      scaleY: 2,
    });
    assert.deepEqual(tr.size(), { width: 10, height: 170 });
    const group = new Konva.Group({ scaleX: 0, scaleY: 2 });
    stage.getLayers()[0].add(group);
    rect.moveTo(group);
    rect.scale({ x: 1, y: 1 });
    tr.nodes([group]);
    assert.deepEqual(tr.size(), { width: 10, height: 170 });
  });

  it('manual Transformer rotation survives update()', function () {
    const { stage, tr } = setup({ useSingleNodeRotation: false });
    const diagonal = (100 + 80) / Math.sqrt(2);
    tr.rotation(45);
    tr.update();
    assert.equal(tr.rotation(), 45);
    assertAlmostEqual(tr.width(), diagonal);
    assertAlmostEqual(tr.height(), diagonal);

    const rect2 = new Konva.Rect({ x: 60, y: 60, width: 100, height: 80 });
    stage.getLayers()[0].add(rect2);
    tr.nodes([tr.nodes()[0], rect2]);
    tr.rotation(45);
    tr.update();
    assert.equal(tr.rotation(), 45);
    assertAlmostEqual(tr.width(), diagonal);
    assertAlmostEqual(tr.height(), diagonal);
  });

  it('Transformer follows stroke bounds when a shape or ancestor cache changes', function () {
    const { rect, tr, stage } = setup();
    rect.setAttrs({
      width: 20,
      height: 20,
      stroke: 'blue',
      strokeWidth: 10,
      strokeScaleEnabled: false,
      scaleX: 2,
      scaleY: 2,
    });
    assert.deepEqual(tr.size(), { width: 50, height: 50 });
    rect.cache();
    assert.deepEqual(tr.size(), { width: 60, height: 60 });
    rect.clearCache();
    assert.deepEqual(tr.size(), { width: 50, height: 50 });

    const group = new Konva.Group({ scaleX: 2, scaleY: 2 });
    stage.getLayers()[0].add(group);
    rect.moveTo(group);
    assert.deepEqual(tr.size(), { width: 90, height: 90 });
    group.cache();
    assert.deepEqual(tr.size(), { width: 100, height: 100 });
    group.clearCache();
    assert.deepEqual(tr.size(), { width: 90, height: 90 });
  });

  it('destroy while transforming fires transformend on the nodes', async function () {
    const stage = addStage();
    const shapeLayer = new Konva.Layer();
    const trLayer = new Konva.Layer();
    stage.add(shapeLayer, trLayer);

    const rect = new Konva.Rect({
      x: 60,
      y: 60,
      width: 100,
      height: 80,
      fill: 'red',
    });
    shapeLayer.add(rect);

    const tr = new Konva.Transformer({ nodes: [rect] });
    trLayer.add(tr);
    stage.draw();

    const events: string[] = [];
    tr.on('transformend', (e) => events.push(`tr:${e.target === rect}`));
    rect.on('transformend', () => events.push('rect'));

    const anchor = tr.findOne('.bottom-right')!;
    anchor.fire('mouseenter');
    simulateMouseDown(tr, anchor.getAbsolutePosition());
    anchor.fire('mouseout');
    simulateMouseMove(tr, { x: 260, y: 220 });
    await nextFrame();

    tr.destroy();
    await nextFrame();

    assert.equal(Konva.Transformer.isTransforming(), false);
    assert.deepEqual(events, ['tr:true', 'rect']);
    if (!isNode) {
      assert.equal(stage.content.style.cursor, '');
    }
    // the hit graph of the shape's layer is redrawn at the resized bounds
    assert.strictEqual(shapeLayer.getIntersection({ x: 220, y: 180 }), rect);
  });
});
