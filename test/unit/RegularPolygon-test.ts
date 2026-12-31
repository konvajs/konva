import { assert } from 'chai';

import {
  addStage,
  Konva,
  cloneAndCompareLayer,
  assertAlmostEqual,
  createCanvasAndContext,
  compareLayerAndCanvas,
  compareLayers,
} from './test-utils.ts';

describe('RegularPolygon', function () {
  // ======================================================
  it('add regular polygon triangle', function () {
    var stage = addStage();

    var layer = new Konva.Layer();

    var poly = new Konva.RegularPolygon({
      x: 200,
      y: 100,
      sides: 3,
      radius: 50,
      fill: 'green',
      stroke: 'blue',
      strokeWidth: 5,
      name: 'foobar',
      center: {
        x: 0,
        y: -50,
      },
    });

    layer.add(poly);
    stage.add(layer);

    assert.equal(poly.getClassName(), 'RegularPolygon');
  });

  // ======================================================
  it('add regular polygon square', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var poly = new Konva.RegularPolygon({
      x: 200,
      y: 100,
      sides: 4,
      radius: 50,
      fill: 'green',
      stroke: 'blue',
      strokeWidth: 5,
      name: 'foobar',
    });

    layer.add(poly);
    stage.add(layer);

    var trace = layer.getContext().getTrace();

    assert.equal(
      trace,
      'clearRect(0,0,578,200);save();transform(1,0,0,1,200,100);beginPath();moveTo(0,-50);lineTo(50,0);lineTo(0,50);lineTo(-50,0);closePath();fillStyle=green;fill();lineWidth=5;strokeStyle=blue;stroke();restore();'
    );
  });

  // ======================================================
  it('add regular polygon pentagon', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var poly = new Konva.RegularPolygon({
      x: 200,
      y: 100,
      sides: 5,
      radius: 50,
      fill: 'green',
      stroke: 'blue',
      strokeWidth: 5,
      name: 'foobar',
    });

    layer.add(poly);
    stage.add(layer);

    var trace = layer.getContext().getTrace();

    assert.equal(
      trace,
      'clearRect(0,0,578,200);save();transform(1,0,0,1,200,100);beginPath();moveTo(0,-50);lineTo(47.553,-15.451);lineTo(29.389,40.451);lineTo(-29.389,40.451);lineTo(-47.553,-15.451);closePath();fillStyle=green;fill();lineWidth=5;strokeStyle=blue;stroke();restore();'
    );
  });

  // ======================================================
  it('add regular polygon octogon', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var poly = new Konva.RegularPolygon({
      x: 200,
      y: 100,
      sides: 8,
      radius: 50,
      fill: 'green',
      stroke: 'blue',
      strokeWidth: 5,
      name: 'foobar',
    });

    layer.add(poly);
    stage.add(layer);

    var trace = layer.getContext().getTrace();

    assert.equal(
      trace,
      'clearRect(0,0,578,200);save();transform(1,0,0,1,200,100);beginPath();moveTo(0,-50);lineTo(35.355,-35.355);lineTo(50,0);lineTo(35.355,35.355);lineTo(0,50);lineTo(-35.355,35.355);lineTo(-50,0);lineTo(-35.355,-35.355);closePath();fillStyle=green;fill();lineWidth=5;strokeStyle=blue;stroke();restore();'
    );
  });

  // ======================================================
  it('attr sync', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var poly = new Konva.RegularPolygon({
      x: 200,
      y: 100,
      sides: 5,
      radius: 50,
      fill: 'green',
      stroke: 'blue',
      strokeWidth: 5,
      name: 'foobar',
    });

    layer.add(poly);
    stage.add(layer);

    assert.equal(poly.getWidth(), 100);
    assert.equal(poly.getHeight(), 100);

    poly.setWidth(120);
    assert.equal(poly.radius(), 60);
    assert.equal(poly.getHeight(), 120);

    poly.setHeight(140);
    assert.equal(poly.radius(), 70);
    assert.equal(poly.getHeight(), 140);
  });

  it('negative radius still reports a positive size', function () {
    var poly = new Konva.RegularPolygon({ sides: 5, radius: -50 });
    assert.equal(poly.getWidth(), 100);
    assert.equal(poly.getHeight(), 100);
  });

  it('polygon cache', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var poly = new Konva.RegularPolygon({
      x: 200,
      y: 100,
      sides: 5,
      radius: 50,
      fill: 'green',
      stroke: 'black',
      strokeWidth: 5,
      name: 'foobar',
    });
    poly.cache();
    layer.add(poly);
    stage.add(layer);

    assert.deepEqual(poly.getSelfRect(), {
      x: -47.55282581475768,
      y: -50,
      height: 90.45084971874738,
      width: 95.10565162951536,
    });

    cloneAndCompareLayer(layer, 100);
  });

  it('triangle - bounding box', function () {
    var stage = addStage();

    var layer = new Konva.Layer();
    stage.add(layer);

    var poly = new Konva.RegularPolygon({
      x: 200,
      y: 100,
      sides: 3,
      radius: 50,
      fill: 'green',
      stroke: 'blue',
      strokeWidth: 5,
      name: 'foobar',
    });

    layer.add(poly);

    var tr = new Konva.Transformer({
      nodes: [poly],
    });
    layer.add(tr);

    layer.draw();

    var box = poly.getClientRect();

    assertAlmostEqual(box.width, 91.60254037844388);
    assertAlmostEqual(box.height, 80.00000000000003);
  });

  // ======================================================
  it('limit corner radius', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    var sides = 5;
    var radius = 50;

    var poly = new Konva.RegularPolygon({
      x: 100,
      y: 100,
      sides: sides,
      radius: radius,
      fill: 'black',
      cornerRadius: 25,
    });
    var resultCircleRadius = radius * Math.cos(Math.PI / sides);

    layer.add(poly);
    stage.add(layer);

    // corner radius creates perfect circle at 1/2 radius
    const { canvas, context } = createCanvasAndContext();
    context.beginPath();
    context.arc(100, 100, resultCircleRadius, 0, Math.PI * 2);
    context.fillStyle = 'black';
    context.fill();
    compareLayerAndCanvas(layer, canvas, 200);
  });

  it('a stroked polygon with the largest corner radius is a plain circle', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    var sides = 6;
    var radius = 45;

    layer.add(
      new Konva.RegularPolygon({
        x: 100,
        y: 100,
        sides: sides,
        radius: radius,
        stroke: 'black',
        strokeWidth: 2,
        cornerRadius: radius / 2,
      })
    );
    stage.add(layer);

    const { canvas, context } = createCanvasAndContext();
    context.beginPath();
    context.arc(100, 100, radius * Math.cos(Math.PI / sides), 0, Math.PI * 2);
    context.strokeStyle = 'black';
    context.lineWidth = 2;
    context.stroke();
    compareLayerAndCanvas(layer, canvas, 200);
  });

  // ======================================================
  it('negative polygon radius with cornerRadius', function () {
    // a negative radius puts every corner on the opposite side of the center,
    // which is the same polygon turned by half a turn; the corners round both
    // below and past the radius / 2 limit
    var stage = addStage();
    var layer = new Konva.Layer();
    var layer2 = new Konva.Layer();
    var attrs = {
      x: 100,
      y: 100,
      sides: 5,
      cornerRadius: [20, 70, 20, 70, 20],
      fill: 'black',
    };
    layer.add(new Konva.RegularPolygon({ ...attrs, radius: -100 }));
    layer2.add(
      new Konva.RegularPolygon({ ...attrs, radius: 100, rotation: 180 })
    );
    stage.add(layer);
    stage.add(layer2);

    compareLayers(layer, layer2, 10);
  });

  it('a square with corner radii is a rounded rect turned by 45 degrees', function () {
    // the square's corners are at the top, right, bottom and left, so they are
    // the rect's top-left, top-right, bottom-right and bottom-left after the
    // turn, and a corner radius c rounds by c * 2 * cos(π / 4) = c * √2
    var stage = addStage();
    var layer = new Konva.Layer();
    var layer2 = new Konva.Layer();
    var radius = 70;
    var side = radius * Math.SQRT2;
    var stroke = { stroke: 'black', strokeWidth: 2 };
    layer.add(
      new Konva.RegularPolygon({
        x: 100,
        y: 100,
        sides: 4,
        radius: radius,
        cornerRadius: [10, 20, 0, 30],
        ...stroke,
      })
    );
    layer2.add(
      new Konva.Rect({
        x: 100,
        y: 100,
        width: side,
        height: side,
        offsetX: side / 2,
        offsetY: side / 2,
        rotation: 45,
        cornerRadius: [10, 20, 0, 30].map((c) => c * Math.SQRT2),
        ...stroke,
      })
    );
    stage.add(layer);
    stage.add(layer2);

    compareLayers(layer, layer2, 10);
  });

  it('negative cornerRadius draws as no rounding', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    var layer2 = new Konva.Layer();
    // the dash pins where the path starts too
    var attrs = {
      x: 100,
      y: 100,
      sides: 5,
      radius: 50,
      fill: 'green',
      stroke: 'black',
      strokeWidth: 4,
      dash: [10, 6],
    };
    layer.add(new Konva.RegularPolygon({ ...attrs, cornerRadius: 0 }));
    layer.add(
      new Konva.RegularPolygon({
        ...attrs,
        x: 250,
        cornerRadius: [0, 10, 0, 10, 0],
      })
    );
    layer2.add(new Konva.RegularPolygon({ ...attrs, cornerRadius: -10 }));
    layer2.add(
      new Konva.RegularPolygon({
        ...attrs,
        x: 250,
        cornerRadius: [-5, 10, -5, 10, -5],
      })
    );
    stage.add(layer);
    stage.add(layer2);

    assert.doesNotThrow(() => layer2.draw());
    compareLayers(layer, layer2, 10);
  });

  it('cornerRadius takes one value per corner without a warning', function () {
    // validators run only in an unminified build
    if (!Konva.isUnminified) {
      return;
    }
    var warnings: string[] = [];
    var oldWarn = Konva.Util.warn;
    Konva.Util.warn = (message: string) => warnings.push(message);
    try {
      var poly = new Konva.RegularPolygon({
        sides: 5,
        radius: 50,
        cornerRadius: [0, 10, 20, 30, 40],
      });
      poly.sides(6).cornerRadius([0, 10, 20, 30, 40, 50]);
      assert.deepEqual(warnings, []);
      // a value that is neither a number nor an array still warns
      poly.cornerRadius('10' as any);
      assert.equal(warnings.length, 1);
    } finally {
      Konva.Util.warn = oldWarn;
    }
  });

  it('a polygon with fewer than three sides draws the same with cornerRadius', function () {
    // a sides slider passes through these values, and a throw in one shape
    // stops the whole layer from drawing
    var stage = addStage();
    var layer = new Konva.Layer();
    var layer2 = new Konva.Layer();
    var attrs = { y: 100, radius: 50, stroke: 'black', strokeWidth: 4 };
    layer.add(new Konva.RegularPolygon({ ...attrs, x: 100, sides: 1 }));
    layer.add(new Konva.RegularPolygon({ ...attrs, x: 200, sides: 2 }));
    layer2.add(
      new Konva.RegularPolygon({ ...attrs, x: 100, sides: 1, cornerRadius: 10 })
    );
    layer2.add(
      new Konva.RegularPolygon({ ...attrs, x: 200, sides: 2, cornerRadius: 10 })
    );
    stage.add(layer);
    stage.add(layer2);

    compareLayers(layer, layer2, 10);
  });

  it('a polygon without sides draws nothing and has an empty rect', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);
    var poly = new Konva.RegularPolygon({
      x: 100,
      y: 100,
      radius: 50,
      fill: 'green',
    } as any);
    layer.add(poly);

    assert.doesNotThrow(() => layer.draw());
    assert.deepEqual(poly.getSelfRect(), { x: 0, y: 0, width: 0, height: 0 });
    assert.deepEqual(layer.getClientRect(), {
      x: 0,
      y: 0,
      width: 0,
      height: 0,
    });
  });
});
