import { assert } from 'chai';

import {
  addStage,
  Konva,
  cloneAndCompareLayer,
  assertAlmostDeepEqual,
} from './test-utils.ts';

describe('Arrow', function () {
  // ======================================================
  it('add arrow', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var arrow = new Konva.Arrow({
      points: [73, 160, 340, 23],
      stroke: 'blue',
      fill: 'blue',
      strokeWidth: 1,
      draggable: true,
      tension: 0,
    });

    layer.add(arrow);
    stage.add(layer);

    arrow.points([1, 2, 3, 4]);
    assert.equal(arrow.points()[0], 1);

    arrow.points([5, 6, 7, 8]);
    assert.equal(arrow.points()[0], 5);
    arrow.points([73, 160, 340, 23, 50, 100, 80, 50]);
    arrow.tension(0);

    arrow.pointerLength(15);
    assert.equal(arrow.pointerLength(), 15);

    arrow.pointerWidth(15);
    assert.equal(arrow.pointerWidth(), 15);

    assert.equal(arrow.getClassName(), 'Arrow');

    layer.draw();
  });

  it('do not draw dash for head', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var arrow = new Konva.Arrow({
      points: [50, 50, 100, 100],
      stroke: 'red',
      fill: 'blue',
      strokeWidth: 5,
      pointerWidth: 20,
      pointerLength: 20,
      dash: [5, 5],
    });

    layer.add(arrow);
    stage.add(layer);

    var trace = layer.getContext().getTrace();

    // console.log(trace);

    assert.equal(
      trace,
      'clearRect(0,0,578,200);save();transform(1,0,0,1,0,0);beginPath();moveTo(50,50);lineTo(100,100);setLineDash(5,5);lineDashOffset=0;lineWidth=5;strokeStyle=red;stroke();save();beginPath();translate(100,100);rotate(0.785);moveTo(0,0);lineTo(-20,10);lineTo(-20,-10);closePath();restore();setLineDash();fillStyle=blue;fill();lineWidth=5;strokeStyle=red;stroke();restore();'
    );
  });

  it('pointer on both directions', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var arrow = new Konva.Arrow({
      points: [50, 50, 100, 100],
      stroke: 'red',
      strokeWidth: 5,
      pointerWidth: 20,
      pointerLength: 20,
      pointerAtBeginning: true,
      pointerAtEnding: true,
      opacity: 0.5,
    });

    layer.add(arrow);
    stage.add(layer);

    var trace = layer.getContext().getTrace();

    // console.log(trace);

    assert.equal(
      trace,
      'clearRect(0,0,578,200);save();transform(1,0,0,1,0,0);globalAlpha=0.5;beginPath();moveTo(50,50);lineTo(100,100);lineWidth=5;strokeStyle=red;stroke();save();beginPath();translate(100,100);rotate(0.785);moveTo(0,0);lineTo(-20,10);lineTo(-20,-10);closePath();restore();setLineDash();lineWidth=5;strokeStyle=red;stroke();save();beginPath();translate(50,50);rotate(3.927);moveTo(0,0);lineTo(-20,10);lineTo(-20,-10);closePath();restore();setLineDash();lineWidth=5;strokeStyle=red;stroke();restore();'
    );
  });

  it('dash checks', function () {
    var stage = addStage();

    var layer = new Konva.Layer();
    stage.add(layer);

    var width = stage.width();
    var height = stage.height();

    // regular line
    var arrow = new Konva.Arrow({
      x: stage.width() / 4,
      y: stage.height() / 4,
      points: [0, 0, width / 2, height / 2],
      pointerLength: 20,
      pointerWidth: 20,
      fill: 'red',
      stroke: 'red',
      strokeWidth: 4,
      dash: [10, 5],
    });
    layer.add(arrow);

    // arrow with no end (like a simple line)
    var arrowNoEnd = new Konva.Arrow({
      x: stage.width() / 4 + 50,
      y: stage.height() / 4,
      points: [0, 0, width / 2, height / 2],
      pointerLength: 20,
      pointerWidth: 20,
      pointerAtEnding: false,
      fill: 'blue',
      stroke: 'blue',
      strokeWidth: 4,
      dash: [10, 5],
    });
    layer.add(arrowNoEnd);

    var arrowStartButNoEnd = new Konva.Arrow({
      x: stage.width() / 4 + 100,
      y: stage.height() / 4,
      points: [0, 0, width / 2, height / 2],
      pointerLength: 20,
      pointerWidth: 20,
      pointerAtEnding: false,
      pointerAtBeginning: true,
      fill: 'green',
      stroke: 'green',
      strokeWidth: 4,
      dash: [10, 5],
    });
    layer.add(arrowStartButNoEnd);
    layer.draw();

    var trace = layer.getContext().getTrace();

    assert.equal(
      trace,
      'clearRect(0,0,578,200);clearRect(0,0,578,200);save();transform(1,0,0,1,144.5,50);beginPath();moveTo(0,0);lineTo(289,100);setLineDash(10,5);lineDashOffset=0;lineWidth=4;strokeStyle=red;stroke();save();beginPath();translate(289,100);rotate(0.333);moveTo(0,0);lineTo(-20,10);lineTo(-20,-10);closePath();restore();setLineDash();fillStyle=red;fill();lineWidth=4;strokeStyle=red;stroke();restore();save();transform(1,0,0,1,194.5,50);beginPath();moveTo(0,0);lineTo(289,100);setLineDash(10,5);lineDashOffset=0;lineWidth=4;strokeStyle=blue;stroke();restore();save();transform(1,0,0,1,244.5,50);beginPath();moveTo(0,0);lineTo(289,100);setLineDash(10,5);lineDashOffset=0;lineWidth=4;strokeStyle=green;stroke();save();beginPath();translate(0,0);rotate(3.475);moveTo(0,0);lineTo(-20,10);lineTo(-20,-10);closePath();restore();setLineDash();fillStyle=green;fill();lineWidth=4;strokeStyle=green;stroke();restore();'
    );
  });

  it('direction with tension', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var arrow = new Konva.Arrow({
      points: [50, 50, 100, 50, 100, 100],
      stroke: 'red',
      fill: 'red',
      tension: 1,
      pointerAtBeginning: true,
    });

    layer.add(arrow);
    stage.add(layer);

    var trace = layer.getContext().getTrace(false, true);

    assert.equal(
      trace,
      'clearRect(0,0,578,200);save();transform(1,0,0,1,0,0);beginPath();moveTo(50,50);quadraticCurveTo(75,25,100,50);quadraticCurveTo(125,75,100,100);lineWidth=2;strokeStyle=red;stroke();save();beginPath();translate(100,100);rotate(2);moveTo(0,0);lineTo(-10,5);lineTo(-10,-5);closePath();restore();setLineDash();fillStyle=red;fill();lineWidth=2;strokeStyle=red;stroke();save();beginPath();translate(50,50);rotate(2);moveTo(0,0);lineTo(-10,5);lineTo(-10,-5);closePath();restore();setLineDash();fillStyle=red;fill();lineWidth=2;strokeStyle=red;stroke();restore();'
    );
  });

  it('direction with tension 2', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var arrow = new Konva.Arrow({
      points: [
        79.57486136783733, 63.27171903881701, 87.33826247689463,
        80.73937153419593, 124.99075785582254, 82.29205175600738,
        141.68207024029573, 107.52310536044362, 165.74861367837337,
        104.80591497227356,
      ],
      stroke: 'red',
      fill: 'red',
      tension: 1,
      pointerWidth: 10,
      pointerAtBeginning: true,
    });

    layer.add(arrow);
    stage.add(layer);

    var trace = layer.getContext().getTrace(false, true);

    assert.equal(
      trace,
      'clearRect(0,0,578,200);save();transform(1,0,0,1,0,0);beginPath();moveTo(79,63);quadraticCurveTo(72,74,87,80);bezierCurveTo(117,93,94,67,124,82);bezierCurveTo(149,94,119,95,141,107);quadraticCurveTo(159,117,165,104);lineWidth=2;strokeStyle=red;stroke();save();beginPath();translate(165,104);rotate(5);moveTo(0,0);lineTo(-10,5);lineTo(-10,-5);closePath();restore();setLineDash();fillStyle=red;fill();lineWidth=2;strokeStyle=red;stroke();save();beginPath();translate(79,63);rotate(4);moveTo(0,0);lineTo(-10,5);lineTo(-10,-5);closePath();restore();setLineDash();fillStyle=red;fill();lineWidth=2;strokeStyle=red;stroke();restore();'
    );
  });

  it('test cache', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var arrow = new Konva.Arrow({
      points: [50, 50, 150, 50],
      stroke: 'blue',
      fill: 'blue',
      // large stroke width will not work :(
      strokeWidth: 1,
      draggable: true,
      tension: 0,
    });
    layer.add(arrow);

    stage.add(layer);
    arrow.cache();
    layer.draw();

    // a few edge pixels of the arrow head differ after caching
    cloneAndCompareLayer(layer, 128, 50);
  });

  it('getClientRect', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var arrow = new Konva.Arrow({
      points: [50, 50, 150, 50],
      stroke: 'blue',
      fill: 'blue',
      // large stroke width will not work :(
      strokeWidth: 1,
      draggable: true,
      tension: 0,
      pointerLength: 10,
      pointerWidth: 20,
    });
    layer.add(arrow);

    stage.add(layer);

    var rect = arrow.getClientRect({ skipStroke: true });
    layer.add(new Konva.Rect({ ...rect, stroke: 'red' }));

    assert.equal(rect.x, 50);
    assert.equal(rect.y, 40);
    assert.equal(rect.width, 100);
    assert.equal(rect.height, 20);
  });
});

describe('Arrow bounds', function () {
  it('vertical and short arrows include their complete heads', function () {
    const arrow = new Konva.Arrow({
      points: [0, 0, 0, 100],
      pointerLength: 20,
      pointerWidth: 20,
    });
    try {
      assertAlmostDeepEqual(arrow.getSelfRect(), {
        x: -10,
        y: 0,
        width: 20,
        height: 100,
      });
      arrow.points([0, 0, 5, 0]);
      assertAlmostDeepEqual(arrow.getSelfRect(), {
        x: -15,
        y: -10,
        width: 20,
        height: 20,
      });
      arrow.pointerAtEnding(false);
      assertAlmostDeepEqual(arrow.getSelfRect(), {
        x: 0,
        y: 0,
        width: 5,
        height: 0,
      });
    } finally {
      arrow.destroy();
    }
  });

  it('caching a vertical arrow preserves the head', function () {
    const stage = addStage(),
      layer = new Konva.Layer();
    stage.add(layer);
    const arrow = new Konva.Arrow({
      x: 60,
      y: 30,
      points: [0, 0, 0, 100],
      pointerWidth: 40,
      pointerLength: 30,
      fill: 'red',
      stroke: 'red',
    });
    layer.add(arrow);
    layer.draw();
    arrow.cache();
    layer.draw();
    for (const x of [45, 75]) {
      assert.deepEqual(
        Array.from(layer.getContext().getImageData(x, 105, 1, 1).data),
        [255, 0, 0, 255]
      );
    }
  });

  it('repeated endpoints keep the head on the real line direction', function () {
    const arrow = new Konva.Arrow({
      points: [0, 0, 0, 100, 0, 100],
      pointerLength: 20,
      pointerWidth: 20,
    });
    try {
      assert.equal(arrow._getPointerAngle(false), Math.PI / 2);
      assertAlmostDeepEqual(arrow.getSelfRect(), {
        x: -10,
        y: 0,
        width: 20,
        height: 100,
      });
      arrow.tension(1);
      assert.equal(arrow._getPointerAngle(false), Math.PI / 2);
      arrow.points([0, 0, 0, 0, 0, 100]).pointerAtBeginning(true);
      assert.equal(arrow._getPointerAngle(true), (Math.PI * 3) / 2);
      arrow.tension(0);
      assert.equal(arrow._getPointerAngle(true), (Math.PI * 3) / 2);
    } finally {
      arrow.destroy();
    }
  });

  it('reversing a tension curve keeps the head aligned with the same endpoint', function () {
    const arrow = new Konva.Arrow({
      points: [0, 0, 100, 100, 200, 0],
      tension: 1,
      pointerLength: 12,
      pointerAtBeginning: true,
      pointerAtEnding: false,
    });
    try {
      const beginning = arrow._getPointerAngle(true);
      const bounds = arrow.getSelfRect();
      arrow.points([200, 0, 100, 100, 0, 0]);
      arrow.pointerAtBeginning(false).pointerAtEnding(true);
      assert.equal(beginning, arrow._getPointerAngle(false));
      assertAlmostDeepEqual(bounds, arrow.getSelfRect());
    } finally {
      arrow.destroy();
    }
  });

  it('a short first quadratic segment keeps the head on its outgoing direction', function () {
    const arrow = new Konva.Arrow({
      points: [101, 100, 100, 100, 0, 0],
      tension: 0.5,
      pointerAtBeginning: true,
      pointerAtEnding: false,
      pointerLength: 30,
      fill: 'red',
    });
    const stage = addStage(),
      layer = new Konva.Layer();
    stage.add(layer);
    layer.add(arrow);
    layer.draw();
    assert.deepEqual(
      Array.from(layer.getContext().getImageData(80, 100, 1, 1).data),
      [255, 0, 0, 255]
    );
  });

  it('a short final quadratic segment keeps the head on its incoming direction', function () {
    const arrow = new Konva.Arrow({
      points: [0, 0, 100, 100, 101, 100],
      tension: 0.5,
      pointerLength: 30,
      fill: 'red',
    });
    const stage = addStage(),
      layer = new Konva.Layer();
    stage.add(layer);
    layer.add(arrow);
    layer.draw();
    // The final segment approaches (101, 100) from (100, 100): its head faces right.
    assert.deepEqual(
      Array.from(layer.getContext().getImageData(80, 100, 1, 1).data),
      [255, 0, 0, 255]
    );
    assert.equal(layer.getContext().getImageData(110, 110, 1, 1).data[3], 0);
  });
});
