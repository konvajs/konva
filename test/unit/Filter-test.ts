import { assert } from 'chai';
import {
  addStage,
  Konva,
  cloneAndCompareLayer,
  loadImage,
  compareLayers,
  assertAlmostDeepEqual,
} from '../unit/test-utils';

describe('Filter', function () {
  it('pixelRaio check', function () {
    Konva.pixelRatio = 2;
    var stage = addStage();
    var layer = new Konva.Layer();

    var circle = new Konva.Circle({
      x: stage.width() / 2,
      y: stage.height() / 2,
      fill: 'red',
      stroke: 'green',
      radius: 15,
    });

    layer.add(circle);
    stage.add(layer);
    circle.cache();
    circle.filters([Konva.Filters.Blur]);
    circle.blurRadius(0);
    layer.draw();

    cloneAndCompareLayer(layer, 150);
    Konva.pixelRatio = 1;
  });

  // CDF of the standard normal distribution (Abramowitz and Stegun 7.1.26)
  function normalCDF(x: number) {
    const t = 1 / (1 + (0.3275911 * Math.abs(x)) / Math.SQRT2);
    const erf =
      1 -
      t *
        (0.254829592 +
          t *
            (-0.284496736 +
              t * (1.421413741 + t * (-1.453152027 + t * 1.061405429)))) *
        Math.exp((-x * x) / 2);
    return x >= 0 ? (1 + erf) / 2 : (1 - erf) / 2;
  }

  // Largest alpha difference from a Gaussian of deviation sigma, across the
  // left edge of a blurred black rect. The cache leaves `pad` around the rect,
  // the checked row is the middle one.
  function gaussianEdgeError(filters, sigma: number, pad: number) {
    const size = 6 * sigma;
    const rect = new Konva.Rect({
      x: pad,
      y: pad,
      width: size,
      height: size,
      fill: 'black',
      filters,
    });
    try {
      const box = { width: size + 2 * pad, height: size + 2 * pad };
      rect.cache({ x: -pad, y: -pad, ...box, pixelRatio: 1 });
      const width = pad + 3 * sigma;
      const row = rect
        .toCanvas({ x: 0, y: 0, ...box, pixelRatio: 1 })
        .getContext('2d')!
        .getImageData(0, pad + 3 * sigma, width, 1).data;
      let error = 0;
      for (let x = 0; x < width; x++) {
        const expected = normalCDF((x + 0.5 - pad) / sigma);
        error = Math.max(error, Math.abs(row[x * 4 + 3] / 255 - expected));
      }
      return error;
    } finally {
      rect.destroy();
    }
  }

  // A function filter in the chain forces the fallback for the CSS strings,
  // even where the 2D context has a native `filter`.
  for (const [name, rest] of [
    ['alone', []],
    ['in the fallback', [function () {}]],
  ] as const) {
    // skia-canvas (3.0.8 to 4.0.0) blurs drawImage() with half the deviation
    // of ctx.filter, and the native path draws the cache with drawImage().
    const nativeSkia = () =>
      !rest.length && Konva.getCanvasBackend() === 'skia-canvas';

    it(`CSS blur(σ) is a Gaussian of deviation σ ${name}`, function () {
      if (nativeSkia()) this.skip();
      // 100px is past the 180 radius limit of Konva.Filters.Blur
      for (const sigma of [2, 8, 100]) {
        const error = gaussianEdgeError(
          [`blur(${sigma}px)`, ...rest],
          sigma,
          3 * sigma
        );
        assert.isBelow(error, 0.045, `blur(${sigma}px)`);
      }
    });

    it(`CSS blur fades a tightly cached node at its edges ${name}`, function () {
      if (nativeSkia()) this.skip();
      assert.isBelow(gaussianEdgeError([`blur(8px)`, ...rest], 8, 0), 0.045);
    });
  }

  // Brightness filter comparison
  it('native CSS brightness vs Konva brightness comparison', function (done) {
    loadImage('darth-vader.jpg', (imageObj) => {
      const oldPixelRatio = Konva.pixelRatio;
      Konva.pixelRatio = 1;
      var stage = addStage();

      var layer1 = new Konva.Layer();
      var layer2 = new Konva.Layer();

      // Native CSS filter image
      var imageCSS = new Konva.Image({
        image: imageObj,
        draggable: true,
      });

      // Konva function filter image
      var imageKonva = new Konva.Image({
        image: imageObj,
        draggable: true,
      });

      layer1.add(imageCSS);
      layer2.add(imageKonva);
      stage.add(layer1);
      stage.add(layer2);

      // Apply CSS filter (1.3 = 30% brighter)
      imageCSS.cache();
      imageCSS.filters(['brightness(150%)']);

      // Apply equivalent Konva filter (CSS 1.5 = Konva 1.5 multiplier)
      imageKonva.cache();
      imageKonva.filters([Konva.Filters.Brightness]);
      imageKonva.brightness(1.5);

      stage.draw();

      Konva.pixelRatio = oldPixelRatio;
      // Compare the results
      compareLayers(layer1, layer2);

      done();
    });
  });

  it('Contrast clips RGB at both ends and preserves alpha', function () {
    const context = Konva.Util.createCanvasElement().getContext('2d')!;
    const image = context.createImageData(1, 1, {
      pixelFormat: 'rgba-float16',
    });
    image.data.set([16, 240, 240, 1]);
    const node = new Konva.Group({ contrast: 100 });
    Konva.Filters.Contrast.call(node, image);
    assert.deepEqual(Array.from(image.data), [0, 255, 255, 1]);
  });

  // Contrast filter comparison
  it('native CSS contrast vs Konva contrast comparison', function (done) {
    loadImage('darth-vader.jpg', (imageObj) => {
      const oldPixelRatio = Konva.pixelRatio;
      Konva.pixelRatio = 1;
      var stage = addStage();

      var layer1 = new Konva.Layer();
      var layer2 = new Konva.Layer();

      // Native CSS filter image
      var imageCSS = new Konva.Image({
        image: imageObj,
        draggable: true,
      });

      // Konva function filter image
      var imageKonva = new Konva.Image({
        image: imageObj,
        draggable: true,
      });

      layer1.add(imageCSS);
      layer2.add(imageKonva);
      stage.add(layer1);
      stage.add(layer2);

      // Apply CSS filter (1.2 = 20% more contrast)
      imageCSS.cache();
      imageCSS.filters(['contrast(1.2)']);

      // Apply equivalent Konva filter (CSS 1.2 should now match with square root conversion)
      imageKonva.cache();
      imageKonva.filters([Konva.Filters.Contrast]);
      // Manual calculation: 100 * (√1.2 - 1) ≈ 100 * (1.095 - 1) = 9.54
      imageKonva.contrast(100 * (Math.sqrt(1.2) - 1));

      stage.draw();

      Konva.pixelRatio = oldPixelRatio;
      // Compare the results
      compareLayers(layer1, layer2);

      done();
    });
  });

  // Grayscale filter comparison
  it('native CSS grayscale vs Konva grayscale comparison', function (done) {
    loadImage('darth-vader.jpg', (imageObj) => {
      const oldPixelRatio = Konva.pixelRatio;
      Konva.pixelRatio = 1;
      var stage = addStage();

      var layer1 = new Konva.Layer();
      var layer2 = new Konva.Layer();

      // Native CSS filter image
      var imageCSS = new Konva.Image({
        image: imageObj,
        draggable: true,
      });

      // Konva function filter image
      var imageKonva = new Konva.Image({
        image: imageObj,
        draggable: true,
      });

      layer1.add(imageCSS);
      layer2.add(imageKonva);
      stage.add(layer1);
      stage.add(layer2);

      // Apply CSS filter
      imageCSS.cache();
      imageCSS.filters(['grayscale(1)']);

      // Apply equivalent Konva filter
      imageKonva.cache();
      imageKonva.filters([Konva.Filters.Grayscale]);

      stage.draw();

      Konva.pixelRatio = oldPixelRatio;
      // Compare the results
      compareLayers(layer1, layer2, 10);

      done();
    });
  });

  // Sepia filter comparison
  it('native CSS sepia vs Konva sepia comparison', function (done) {
    loadImage('darth-vader.jpg', (imageObj) => {
      const oldPixelRatio = Konva.pixelRatio;
      Konva.pixelRatio = 1;
      var stage = addStage();

      var layer1 = new Konva.Layer();
      var layer2 = new Konva.Layer();

      // Native CSS filter image
      var imageCSS = new Konva.Image({
        image: imageObj,
        draggable: true,
      });

      // Konva function filter image
      var imageKonva = new Konva.Image({
        image: imageObj,
        draggable: true,
      });

      layer1.add(imageCSS);
      layer2.add(imageKonva);
      stage.add(layer1);
      stage.add(layer2);

      // Apply CSS filter
      imageCSS.cache();
      imageCSS.filters(['sepia(1)']);

      // Apply equivalent Konva filter
      imageKonva.cache();
      imageKonva.filters([Konva.Filters.Sepia]);

      stage.draw();

      Konva.pixelRatio = oldPixelRatio;
      // Compare the results
      compareLayers(layer1, layer2);

      done();
    });
  });

  // Invert filter comparison
  it('native CSS invert vs Konva invert comparison', function (done) {
    loadImage('darth-vader.jpg', (imageObj) => {
      const oldPixelRatio = Konva.pixelRatio;
      Konva.pixelRatio = 1;
      var stage = addStage();

      var layer1 = new Konva.Layer();
      var layer2 = new Konva.Layer();

      // Native CSS filter image
      var imageCSS = new Konva.Image({
        image: imageObj,
        draggable: true,
      });

      // Konva function filter image
      var imageKonva = new Konva.Image({
        image: imageObj,
        draggable: true,
      });

      layer1.add(imageCSS);
      layer2.add(imageKonva);
      stage.add(layer1);
      stage.add(layer2);

      // Apply CSS filter
      imageCSS.cache();
      imageCSS.filters(['invert(1)']);

      // Apply equivalent Konva filter
      imageKonva.cache();
      imageKonva.filters([Konva.Filters.Invert]);

      stage.draw();

      Konva.pixelRatio = oldPixelRatio;
      // Compare the results
      compareLayers(layer1, layer2);

      done();
    });
  });

  // Multiple filters comparison (mixed CSS and function)
  it('multiple mixed filters comparison', function (done) {
    loadImage('darth-vader.jpg', (imageObj) => {
      const oldPixelRatio = Konva.pixelRatio;
      Konva.pixelRatio = 1;
      var stage = addStage();

      var layer1 = new Konva.Layer();
      var layer2 = new Konva.Layer();

      // Mixed CSS filters image
      var imageCSS = new Konva.Image({
        image: imageObj,
        draggable: true,
      });

      // Equivalent Konva function filters image
      var imageKonva = new Konva.Image({
        image: imageObj,
        draggable: true,
      });

      layer1.add(imageCSS);
      layer2.add(imageKonva);
      stage.add(layer1);
      stage.add(layer2);

      // Apply multiple CSS filters
      imageCSS.cache();
      imageCSS.filters([
        'blur(10px)',
        'brightness(1.2)',
        'contrast(1.1)',
        'sepia(1)',
      ]);

      // Apply equivalent Konva filters
      imageKonva.cache();
      imageKonva.filters([
        Konva.Filters.Blur,
        Konva.Filters.Brightness,
        Konva.Filters.Contrast,
        Konva.Filters.Sepia,
      ]);
      imageKonva.blurRadius(20); // CSS blur(10px) is a blur radius of 20
      imageKonva.brightness(1.2); // CSS 1.2 = Konva 1.2 multiplier
      imageKonva.contrast(100 * (Math.sqrt(1.1) - 1)); // CSS 1.1 = Konva 110 percentage

      stage.draw();

      Konva.pixelRatio = oldPixelRatio;
      // Compare the results
      compareLayers(layer1, layer2, 150, 200);

      done();
    });
  });

  it('a filter chain uploads the image data once', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    var rect = new Konva.Rect({
      x: 10,
      y: 10,
      width: 50,
      height: 50,
      fill: 'red',
    });
    layer.add(rect);
    rect.cache();
    rect.filters([
      Konva.Filters.Invert,
      Konva.Filters.Grayscale,
      Konva.Filters.Brighten,
    ]);
    stage.add(layer);

    const trace = rect._getCanvasCache().filter.getContext().getTrace(true);
    assert.equal(trace.split('putImageData()').length - 1, 1);
  });

  function uniformImageData(rgba: number[]) {
    const context = Konva.Util.createCanvasElement().getContext('2d')!;
    const imageData = context.createImageData(20, 20);
    for (let i = 0; i < imageData.data.length; i += 4) {
      imageData.data.set(rgba, i);
    }
    return imageData;
  }
  function centerPixel(imageData) {
    const i = (10 * imageData.width + 10) * 4;
    return Array.from(imageData.data.slice(i, i + 4));
  }

  it('Blur keeps the colour of semi-transparent pixels', function () {
    const imageData = uniformImageData([200, 100, 50, 128]);

    Konva.Filters.Blur.call({ blurRadius: () => 5 }, imageData);

    assertAlmostDeepEqual(centerPixel(imageData), [200, 100, 50, 128], 3);
  });

  it('Blur keeps a 1 pixel tall image', function () {
    const context = Konva.Util.createCanvasElement().getContext('2d')!;
    const imageData = context.createImageData(5, 1);
    for (let i = 0; i < imageData.data.length; i += 4) {
      imageData.data.set([200, 100, 50, 255], i);
    }

    Konva.Filters.Blur.call({ blurRadius: () => 2 }, imageData);

    assertAlmostDeepEqual(
      Array.from(imageData.data.slice(8, 12)),
      [200, 100, 50, 255],
      3
    );
  });

  it('Blur with a huge radius does not blank the image', function () {
    const imageData = uniformImageData([255, 0, 0, 255]);

    Konva.Filters.Blur.call({ blurRadius: () => 200 }, imageData);

    assertAlmostDeepEqual(centerPixel(imageData), [255, 0, 0, 255], 3);
  });

  it('red, green and blue clamp, round and invalidate the filter', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);
    var rect = new Konva.Rect({ width: 10, height: 10, fill: 'red' });
    layer.add(rect);
    rect.cache();
    rect.filters([Konva.Filters.RGBA]);
    layer.draw();
    assert.equal(rect._filterUpToDate, true);

    rect.red(300);
    assert.equal(rect.red(), 255);
    assert.equal(rect._filterUpToDate, false);
    layer.draw();
    rect.green(-5);
    assert.equal(rect.green(), 0);
    assert.equal(rect._filterUpToDate, false);
    layer.draw();
    rect.blue(10.6);
    assert.equal(rect.blue(), 11);
    assert.equal(rect._filterUpToDate, false);
  });

  it('RGBA blends the configured color with the source pixels', function () {
    for (const { fill, tint, expected } of [
      {
        fill: '#2a6511',
        tint: [242, 193, 168, 0.33],
        expected: [108, 131, 67, 255],
      },
      {
        fill: '#e4d526',
        tint: [175, 98, 37, 0.79],
        expected: [186, 122, 37, 255],
      },
    ]) {
      const rect = new Konva.Rect({
        width: 1,
        height: 1,
        fill,
        red: tint[0],
        green: tint[1],
        blue: tint[2],
        alpha: tint[3],
        filters: [Konva.Filters.RGBA],
      });
      try {
        rect.cache({ pixelRatio: 1 });
        assert.deepEqual(
          Array.from(
            rect.toCanvas().getContext('2d')!.getImageData(0, 0, 1, 1).data
          ),
          expected
        );
      } finally {
        rect.destroy();
      }
    }
  });

  it('HSL and HSV hue wraps around below -360 and above 360', function () {
    for (const [filter, expected] of [
      [Konva.Filters.HSL, [195, 88, 173, 255]],
      [Konva.Filters.HSV, [137, 47, 118, 255]],
    ] as const) {
      const rect = new Konva.Rect({
        width: 4,
        height: 4,
        fill: '#8040c0',
        saturation: 0.2,
        luminance: 0.25,
        value: -0.25,
        filters: [filter],
      });
      try {
        rect.cache();
        for (const hue of [-400, -40, 320, 680]) {
          rect.hue(hue);
          const data = rect
            .toCanvas()
            .getContext('2d')!
            .getImageData(1, 1, 1, 1);
          assert.deepEqual(Array.from(data.data), expected);
        }
      } finally {
        rect.destroy();
      }
    }
  });
});

describe('Filter', function () {
  for (const [name, filters] of [
    ['Blur', [Konva.Filters.Blur]],
    ['CSS blur', ['blur(8px)']],
    ['mixed CSS blur', ['blur(16px)', function () {}]],
  ] as const) {
    it(`${name} keeps its visual radius across cache pixel ratios`, function () {
      const rect = new Konva.Rect({
        x: 30,
        y: 10,
        width: 40,
        height: 60,
        fill: 'red',
        blurRadius: 8,
        filters: [...filters],
      });
      try {
        const profiles = [1, 2, 3].map((pixelRatio) => {
          rect.cache({ x: -30, y: -10, width: 100, height: 80, pixelRatio });
          const context = rect
            .toCanvas({ x: 0, y: 0, width: 100, height: 80, pixelRatio: 1 })
            .getContext('2d')!;
          return [18, 22, 26, 30, 34, 38].map(
            (x) => context.getImageData(x, 40, 1, 1).data[3]
          );
        });
        for (const profile of profiles.slice(1))
          assertAlmostDeepEqual(profile, profiles[0], 8);
      } finally {
        rect.destroy();
      }
    });
  }

  it('native CSS shadow offsets scale without changing colors or percentages', function () {
    if (!('filter' in Konva.Util.createCanvasElement().getContext('2d')!))
      this.skip();
    const filters = [
      'drop-shadow(20px 0px 0px rgb(0, 0, 255)) brightness(50%)',
    ];
    const rect = new Konva.Rect({
      x: 10,
      y: 10,
      width: 10,
      height: 10,
      fill: 'red',
      filters,
    });
    try {
      for (const pixelRatio of [1, 2, 3]) {
        rect.cache({ x: -10, y: -10, width: 60, height: 30, pixelRatio });
        const context = rect
          .toCanvas({ x: 0, y: 0, width: 60, height: 30, pixelRatio: 1 })
          .getContext('2d')!;
        assertAlmostDeepEqual(
          Array.from(context.getImageData(15, 15, 1, 1).data),
          [128, 0, 0, 255],
          2
        );
        assertAlmostDeepEqual(
          Array.from(context.getImageData(35, 15, 1, 1).data),
          [0, 0, 128, 255],
          2
        );
        assert.deepEqual(rect.filters(), filters);
      }
    } finally {
      rect.destroy();
    }
  });

  it('large Blur radii remain visible and keep their size at high DPI', function () {
    const rect = new Konva.Rect({
      x: 200,
      width: 200,
      height: 10,
      fill: 'red',
      filters: [Konva.Filters.Blur],
    });
    try {
      for (const blurRadius of [120, 200]) {
        rect.blurRadius(blurRadius);
        const profiles = [1, 3].map((pixelRatio) => {
          rect.cache({ x: -200, y: 0, width: 600, height: 10, pixelRatio });
          const context = rect
            .toCanvas({ x: 0, y: 0, width: 600, height: 10, pixelRatio: 1 })
            .getContext('2d')!;
          return [120, 160, 200, 240, 280].map(
            (x) => context.getImageData(x, 5, 1, 1).data[3]
          );
        });
        assert.isAbove(profiles[0][4], 200);
        assertAlmostDeepEqual(profiles[1], profiles[0], 4);
      }
    } finally {
      rect.destroy();
    }
  });

  it('Pixelate keeps block size while custom filters receive full-resolution pixels', function () {
    const group = new Konva.Group({ pixelSize: 8 });
    group.add(new Konva.Rect({ width: 4, height: 8, fill: 'red' }));
    group.add(new Konva.Rect({ x: 4, width: 12, height: 8, fill: 'blue' }));
    try {
      for (const pixelRatio of [1, 2, 3]) {
        let called = false;
        group.filters([
          Konva.Filters.Pixelate,
          function (data, ratio) {
            assert.strictEqual(this, group);
            assert.equal(ratio, pixelRatio);
            assert.equal(data.width, 16 * pixelRatio);
            assert.equal(data.height, 8 * pixelRatio);
            called = true;
          },
        ]);
        group.cache({ x: 0, y: 0, width: 16, height: 8, pixelRatio });
        const context = group
          .toCanvas({ x: 0, y: 0, width: 16, height: 8, pixelRatio: 1 })
          .getContext('2d')!;
        assert.isTrue(called);
        for (const x of [1, 6])
          assert.deepEqual(
            Array.from(context.getImageData(x, 4, 1, 1).data),
            [128, 0, 128, 255]
          );
        assert.deepEqual(
          Array.from(context.getImageData(12, 4, 1, 1).data),
          [0, 0, 255, 255]
        );
      }
    } finally {
      group.destroy();
    }
  });

  function pixels(rgba: number[], width = 3, height = 3) {
    const data = Konva.Util.createCanvasElement()
      .getContext('2d')!
      .createImageData(width, height);
    for (let i = 0; i < data.data.length; i += 4) data.data.set(rgba, i);
    return data;
  }

  it('Enhance stretches and compresses each channel independently', function () {
    const rect = new Konva.Rect();
    try {
      for (const [amount, expected] of [
        [1, [0, 100, 255, 37, 255, 100, 0, 190]],
        [-1, [50, 128, 160, 37, 50, 128, 160, 190]],
      ] as const) {
        const image = pixels([20, 100, 220, 37], 2, 1);
        image.data.set([80, 100, 100, 190], 4);
        rect.enhance(amount);
        Konva.Filters.Enhance.call(rect, image);
        assert.deepEqual(Array.from(image.data), expected);
      }
    } finally {
      rect.destroy();
    }
  });

  it('Posterize preserves exact levels and rounds only the final byte', function () {
    const rect = new Konva.Rect({ levels: 0.1 });
    try {
      const red = pixels([255, 0, 0, 255], 1, 1);
      Konva.Filters.Posterize.call(rect, red);
      assert.deepEqual(Array.from(red.data), [255, 0, 0, 255]);

      // With 81 steps, 85 and 170 are exactly on steps 27 and 54.
      rect.levels(80 / 254);
      const image = pixels([84, 85, 170, 255], 1, 1);
      Konva.Filters.Posterize.call(rect, image);
      assert.deepEqual(Array.from(image.data), [82, 85, 170, 255]);

      // Step 25 of 50 is 127.5, which rounds to 128 in a clamped array.
      rect.levels(49 / 254);
      const gray = pixels([128, 128, 128, 255], 1, 1);
      Konva.Filters.Posterize.call(rect, gray);
      assert.deepEqual(Array.from(gray.data), [128, 128, 128, 255]);
    } finally {
      rect.destroy();
    }
  });

  it('Brightness defaults to identity and keeps an explicit zero', function () {
    const rect = new Konva.Rect();
    try {
      const data = pixels([120, 80, 40, 255]);
      Konva.Filters.Brightness.call(rect, data);
      assert.deepEqual(Array.from(data.data.slice(0, 4)), [120, 80, 40, 255]);
      rect.brightness(0);
      Konva.Filters.Brightness.call(rect, data);
      assert.deepEqual(Array.from(data.data.slice(0, 4)), [0, 0, 0, 255]);
    } finally {
      rect.destroy();
    }
  });

  it('Threshold has its documented default even with Mask imported', function () {
    const rect = new Konva.Rect();
    try {
      assert.equal(rect.threshold(), 0.5);
      const data = pixels([40, 140, 200, 255]);
      Konva.Filters.Threshold.call(rect, data);
      assert.deepEqual(Array.from(data.data.slice(0, 4)), [0, 255, 255, 255]);
    } finally {
      rect.destroy();
    }
  });

  it('Mask keeps pixels at threshold zero and uses its default when unset', function () {
    const rect = new Konva.Rect({
      width: 20,
      height: 20,
      fill: '#f0f0f0',
      filters: [Konva.Filters.Mask],
      threshold: 0,
    });
    try {
      rect.cache({ pixelRatio: 1 });
      const pixel = () =>
        Array.from(
          rect.toCanvas().getContext('2d')!.getImageData(10, 10, 1, 1).data
        );
      assert.deepEqual(pixel(), [240, 240, 240, 255]);
      rect.threshold(undefined);
      assert.deepEqual(pixel(), [0, 0, 0, 0]);
    } finally {
      rect.destroy();
    }
  });

  it('Mask feathers a foreground stripe at the image edge and around a hole', function () {
    const group = new Konva.Group({ filters: [Konva.Filters.Mask] });
    group.add(
      new Konva.Rect({ width: 11, height: 9, fill: 'white' }),
      new Konva.Rect({ x: 2, width: 7, height: 9, fill: 'red' }),
      new Konva.Rect({ x: 5, y: 4, width: 1, height: 1, fill: 'white' })
    );
    try {
      group.cache({ pixelRatio: 1 });
      const ctx = group.toCanvas({ pixelRatio: 1 }).getContext('2d')!;
      const alphaRow = (y: number) =>
        Array.from(ctx.getImageData(0, y, 11, 1).data).filter(
          (_, i) => i % 4 === 3
        );
      assert.deepEqual(alphaRow(0), [0, 0, 28, 57, 85, 85, 85, 57, 28, 0, 0]);
      assert.deepEqual(
        alphaRow(4),
        [0, 0, 57, 142, 198, 227, 198, 142, 57, 0, 0]
      );
    } finally {
      group.destroy();
    }
  });

  it('Kaleidoscope wraps angles and caps power at the smallest usable section', function () {
    const rect = new Konva.Rect({
      width: 64,
      height: 64,
      fillLinearGradientStartPoint: { x: 0, y: 0 },
      fillLinearGradientEndPoint: { x: 64, y: 64 },
      fillLinearGradientColorStops: [0, 'red', 0.5, 'green', 1, 'blue'],
      filters: [Konva.Filters.Kaleidoscope],
    });
    try {
      rect.cache({ pixelRatio: 1 });
      const render = (angle: number, power = 2) => {
        rect.kaleidoscopeAngle(angle);
        rect.kaleidoscopePower(power);
        return rect.toCanvas().getContext('2d')!.getImageData(0, 0, 64, 64)
          .data;
      };
      const expected = render(315);
      assert.notDeepEqual(render(315, 1), expected);
      assert.deepEqual(render(315, 1024), expected);
      for (const angle of [-405, -45, 675]) {
        const actual = render(angle);
        assert.isTrue(
          actual.every((value, i) => value === expected[i]),
          `angle ${angle} matches 315 degrees`
        );
      }
    } finally {
      rect.destroy();
    }
  });

  it('Emboss processes borders and one-pixel images', function () {
    const rect = new Konva.Rect();
    try {
      for (const [width, height] of [
        [3, 3],
        [1, 3],
        [3, 1],
        [1, 1],
      ]) {
        const data = pixels([200, 40, 80, 128], width, height);
        Konva.Filters.Emboss.call(rect, data);
        for (let i = 0; i < data.data.length; i += 4) {
          assert.deepEqual(
            Array.from(data.data.slice(i, i + 4)),
            [128, 128, 128, 128]
          );
        }
      }
    } finally {
      rect.destroy();
    }
  });

  it('Emboss lights the side named by embossDirection', function () {
    const rect = new Konva.Rect();
    try {
      // gray of the middle pixel of each edge of a white square on black
      const edges = (direction: string) => {
        rect.embossDirection(direction);
        const data = pixels([0, 0, 0, 255], 8, 8);
        for (let y = 2; y < 6; y++) {
          for (let x = 2; x < 6; x++) {
            data.data.set([255, 255, 255, 255], (y * 8 + x) * 4);
          }
        }
        Konva.Filters.Emboss.call(rect, data);
        const gray = (x: number, y: number) => data.data[(y * 8 + x) * 4];
        return {
          top: gray(3, 2),
          bottom: gray(3, 5),
          left: gray(2, 3),
          right: gray(5, 3),
        };
      };
      const opposite = {
        top: 'bottom',
        bottom: 'top',
        left: 'right',
        right: 'left',
      };
      for (const direction of [
        'top',
        'bottom',
        'left',
        'right',
        'top-left',
        'top-right',
        'bottom-left',
        'bottom-right',
      ]) {
        const gray = edges(direction);
        for (const lit of direction.split('-')) {
          const shaded = opposite[lit];
          assert.isAbove(
            gray[lit],
            gray[shaded],
            `${direction}: the ${lit} edge is lighter than the ${shaded} edge`
          );
        }
      }
    } finally {
      rect.destroy();
    }
  });

  it('Emboss warns on an unknown direction and falls back to top-left', function () {
    const rect = new Konva.Rect({ embossDirection: 'topleft' });
    const oldWarn = Konva.Util.warn;
    const warnings: string[] = [];
    Konva.Util.warn = (str: string) => warnings.push(str);
    try {
      const run = () => {
        const data = pixels([0, 0, 0, 255], 4, 4);
        data.data.set([255, 255, 255, 255], (1 * 4 + 1) * 4);
        return Konva.Filters.Emboss.call(rect, data).data;
      };
      const unknown = run();
      assert.lengthOf(warnings, 1);
      assert.include(warnings[0], 'topleft');
      rect.embossDirection('top-left');
      assert.deepEqual(Array.from(unknown), Array.from(run()));
      assert.lengthOf(warnings, 1);
    } finally {
      Konva.Util.warn = oldWarn;
      rect.destroy();
    }
  });

  it('CSS fallback applies a chain without changing node attributes', function () {
    const rect = new Konva.Rect({
      width: 10,
      height: 10,
      fill: 'rgb(80,40,20)',
      brightness: 0.6,
    });
    try {
      let changes = 0;
      rect.on('brightnessChange', () => changes++);
      rect.filters([
        'brightness(200%) invert(1)',
        function () {
          assert.equal(this.brightness(), 0.6);
        },
      ]);
      rect.cache();
      const canvas = rect.toCanvas({ x: 0, y: 0, width: 10, height: 10 });
      assert.deepEqual(
        Array.from(canvas.getContext('2d')!.getImageData(5, 5, 1, 1).data),
        [95, 175, 215, 255]
      );
      assert.equal(rect.brightness(), 0.6);
      assert.equal(changes, 0);
    } finally {
      rect.destroy();
    }
  });

  it('CSS fallback honors zero and partial amounts', function () {
    for (const [filter, expected] of [
      ['grayscale(0) sepia(0) invert(0) contrast(100%)', [80, 40, 20, 255]],
      ['invert(50%)', [128, 128, 128, 255]],
    ] as const) {
      const rect = new Konva.Rect({
        width: 10,
        height: 10,
        fill: 'rgb(80,40,20)',
        filters: [filter, function () {}],
      });
      try {
        rect.cache();
        const canvas = rect.toCanvas({ x: 0, y: 0, width: 10, height: 10 });
        assert.deepEqual(
          Array.from(canvas.getContext('2d')!.getImageData(5, 5, 1, 1).data),
          Array.from(expected)
        );
      } finally {
        rect.destroy();
      }
    }
  });
  it('partial sepia blends before clipping bright channels', function () {
    const rect = new Konva.Rect({
      width: 10,
      height: 10,
      fill: 'rgb(200,200,200)',
      filters: ['sepia(50%)', function () {}],
    });
    try {
      rect.cache();
      const canvas = rect.toCanvas();
      assert.deepEqual(
        Array.from(canvas.getContext('2d')!.getImageData(5, 5, 1, 1).data),
        [235, 220, 194, 255]
      );
    } finally {
      rect.destroy();
    }
  });
  it('Pixelate averages premultiplied colors so transparency does not darken a block', function () {
    const node = new Konva.Rect({ pixelSize: 2 });
    try {
      const image = pixels([255, 0, 0, 255], 2, 1);
      image.data.set([0, 0, 0, 0], 4);
      Konva.Filters.Pixelate.call(node, image);
      assert.deepEqual(
        Array.from(image.data),
        [255, 0, 0, 128, 255, 0, 0, 128]
      );
    } finally {
      node.destroy();
    }
  });

  it('Emboss blending preserves source colors and alpha at image edges', function () {
    const node = new Konva.Rect({
      embossDirection: 'left',
      embossStrength: 0.1,
      embossBlend: true,
    });
    try {
      const image = pixels([20, 40, 60, 71], 2, 1);
      image.data.set([30, 50, 70, 137], 4);
      Konva.Filters.Emboss.call(node, image);
      assert.deepEqual(
        Array.from(image.data),
        [25, 45, 65, 71, 35, 55, 75, 137]
      );
    } finally {
      node.destroy();
    }
  });
});
