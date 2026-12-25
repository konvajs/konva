import { assert } from 'chai';

import {
  addStage,
  Konva,
  createCanvasAndContext,
  compareLayerAndCanvas,
  compareLayers,
  loadImage,
  isBrowser,
  compareCanvases,
  countCalls,
  getPixelRatio,
  opaqueColors,
} from './test-utils.ts';
import { stringToArray } from '../../src/shapes/Text.ts';
import { getDummyContext } from '../../src/Util.ts';

// @napi-rs/canvas places text at the same positions as Chrome
const placesTextLikeBrowser = () =>
  ['web', 'napi-rs-canvas'].includes(Konva.getCanvasBackend());

export function getOffsetY(
  context: CanvasRenderingContext2D,
  fontSize: number = 0,
  lineHeight: number = 0
) {
  const metrics = context.measureText('M') as any;
  fontSize =
    fontSize || parseInt(context.font.split('px')[0].split(' ').pop()!, 10);
  lineHeight = lineHeight || 1;

  // Use the same fallbacks as Text.measureSize() for missing advanced metrics
  const scaleFactor = fontSize / 100;
  const fbFontBBoxAscent = 91 * scaleFactor;
  const fbFontBBoxDescent = 21 * scaleFactor;
  const fbActualAscent = 71.58203125 * scaleFactor;
  const fbActualDescent = 0;

  const fontBBoxAscent =
    metrics.fontBoundingBoxAscent !== undefined
      ? metrics.fontBoundingBoxAscent
      : fbFontBBoxAscent;
  const actualAscent =
    metrics.actualBoundingBoxAscent !== undefined
      ? metrics.actualBoundingBoxAscent
      : fbActualAscent;
  const fontBBoxDescent =
    metrics.fontBoundingBoxDescent !== undefined
      ? metrics.fontBoundingBoxDescent
      : fbFontBBoxDescent;
  const actualDescent =
    metrics.actualBoundingBoxDescent !== undefined
      ? metrics.actualBoundingBoxDescent
      : fbActualDescent;

  const ascent = fontBBoxAscent ?? actualAscent;
  const descent = fontBBoxDescent ?? actualDescent;

  return (ascent - descent) / 2 + (fontSize * lineHeight) / 2;
}

describe('Text', function () {
  it('adds its underline to the rect from selfRectFunc', function () {
    const config = {
      text: 'Hello',
      fontSize: 20,
      height: 200,
      verticalAlign: 'bottom',
      textDecoration: 'underline',
    };
    const plain = new Konva.Text(config).getSelfRect();
    const rect = new Konva.Text({
      ...config,
      selfRectFunc: () => ({ x: 0, y: 10, width: 50, height: 20 }),
    }).getSelfRect();
    assert.isAbove(plain.height, 200, 'underline below the box');
    assert.equal(rect.y, 10);
    assert.closeTo(rect.y + rect.height, plain.height, 0.001);
  });

  // ======================================================
  it('text with empty config is allowed', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    stage.add(layer);
    var text = new Konva.Text();

    layer.add(text);
    layer.draw();

    var trace =
      'clearRect(0,0,578,200);clearRect(0,0,578,200);save();transform(1,0,0,1,0,0);restore();';

    assert.equal(layer.getContext().getTrace(), trace);
  });

  it('text constructor does not mutate the config', function () {
    var config = Object.freeze({ text: 'hi', fontSize: 20 });
    var text = new Konva.Text(config);

    assert.equal(text.fill(), 'black');
    assert.equal((config as any).fill, undefined);
  });

  it('check text with FALSY values', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    stage.add(layer);
    var text = new Konva.Text();

    layer.add(text);
    layer.draw();

    text.text(0 as any);
    assert.equal(text.text(), '0');

    text.text(true as any);
    assert.equal(text.text(), 'true');

    text.text(false as any);
    assert.equal(text.text(), 'false');

    text.text(undefined);
    assert.equal(text.text(), '');
  });

  // ======================================================
  it('text with undefined text property should not throw an error', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    stage.add(layer);
    var text = new Konva.Text({ text: undefined });

    layer.add(text);
    layer.draw();

    assert.equal(text.getWidth(), 0);
  });

  it('add text with shadows', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var text = new Konva.Text({
      x: 40,
      y: 40,
      text: 'Hello World!',
      fontSize: 50,
      fontFamily: 'Arial',
      fontStyle: 'normal',
      fill: '#888',
      stroke: '#333',
      align: 'right',
      shadowForStrokeEnabled: false,
      lineHeight: 1.2,
      width: 400,
      height: 100,
      padding: 10,
      shadowColor: 'red',
      shadowBlur: 1,
      shadowOffset: { x: 10, y: 10 },
      shadowOpacity: 0.2,
    });

    var group = new Konva.Group({
      draggable: true,
    });

    group.add(text);
    layer.add(group);
    stage.add(layer);

    const pixels = layer
      .getContext()
      .getImageData(0, 0, stage.width(), stage.height()).data;
    assert.isTrue(
      pixels.some(
        (value, index) => index % 4 === 0 && value > pixels[index + 1]
      )
    );

    assert.equal(text.getClassName(), 'Text', 'getClassName should be Text');
  });

  it('text with fill and shadow', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var text = new Konva.Text({
      x: 10,
      y: 10,
      text: 'Hello World!',
      fontSize: 50,
      fill: 'black',
      shadowColor: 'darkgrey',
      shadowOffsetX: 0,
      shadowOffsetY: 50,
      shadowBlur: 0,
    });

    layer.add(text);
    stage.add(layer);

    const { canvas, context } = createCanvasAndContext();
    context.textBaseline = 'alphabetic';
    context.font = 'normal normal 50px Arial';
    context.fillStyle = 'darkgrey';
    context.fillText('Hello World!', 10, 10 + 50 + getOffsetY(context));
    context.fillStyle = 'black';
    context.fillText('Hello World!', 10, 10 + getOffsetY(context));

    compareLayerAndCanvas(layer, canvas, 254, 200);
  });

  it('check emoji with letterSpacing', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var text = new Konva.Text({
      x: 10,
      y: 10,
      text: '😬👧🏿',
      fontSize: 50,
      letterSpacing: 1,
    });

    layer.add(text);
    stage.add(layer);

    const { canvas, context } = createCanvasAndContext();
    context.textBaseline = 'alphabetic';
    context.font = 'normal normal 50px Arial';

    const offsetY = getOffsetY(context);

    context.fillStyle = 'black';
    context.fillText('😬👧🏿', 10, 10 + offsetY);

    compareLayerAndCanvas(layer, canvas, 254, 100);
  });

  it('check emoji rendering', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var text = new Konva.Text({
      text: '😁😁😁',
      x: 10,
      y: 10,
      fontSize: 20,
      draggable: true,
      width: 55,
      fill: 'black',
      scaleY: 0.9999999999999973,
    });

    layer.add(text);
    stage.add(layer);

    const { canvas, context } = createCanvasAndContext();
    context.textBaseline = 'alphabetic';
    context.font = 'normal normal 20px Arial';
    context.fillStyle = 'black';

    context.fillText('😁😁', 10, 10 + getOffsetY(context));
    context.fillText('😁', 10, 10 + 20 + getOffsetY(context));

    compareLayerAndCanvas(layer, canvas, 254, 100);
  });

  it('check hindi with letterSpacing', function () {
    if (Konva.getCanvasBackend() !== 'web') {
      return;
    }
    var stage = addStage();
    var layer = new Konva.Layer();

    var text = new Konva.Text({
      x: 10,
      y: 10,
      text: 'आपकी दौड़ के लिए परफेक्ट जूते!',
      fontSize: 50,
      letterSpacing: 10,
    });

    layer.add(text);
    stage.add(layer);

    const { canvas, context } = createCanvasAndContext();
    context.textBaseline = 'middle';
    context.letterSpacing = '10px';
    context.font = 'normal normal 50px Arial';
    context.fillStyle = 'darkgrey';
    const offsetY = getOffsetY(context);
    context.fillText('आपकी दौड़ के लिए परफेक्ट जूते!', 10, 10 + offsetY);

    compareLayerAndCanvas(layer, canvas, 254, 200);
  });

  it('text cache with fill and shadow', function () {
    var stage = addStage();
    var layer1 = new Konva.Layer();
    layer1.getCanvas().setPixelRatio(1);
    stage.add(layer1);

    var text1 = new Konva.Text({
      x: 10,
      y: 10,
      text: 'some text',
      fontSize: 50,
      fill: 'black',
      shadowColor: 'black',
      shadowOffsetX: 0,
      shadowOffsetY: 50,
      opacity: 1,
      shadowBlur: 10,
      draggable: true,
    });
    layer1.add(text1);

    var layer2 = new Konva.Layer();
    layer2.getCanvas().setPixelRatio(1);

    layer2.add(text1.clone().cache({ pixelRatio: 3 }));
    stage.add(layer1, layer2);

    compareLayers(layer1, layer2, 250, 100);
  });

  it('text cache with fill and shadow and some scale', function () {
    var stage = addStage();
    var layer1 = new Konva.Layer();
    stage.add(layer1);

    var text1 = new Konva.Text({
      x: 10,
      y: 10,
      text: 'some text',
      fontSize: 50,
      fill: 'black',
      shadowColor: 'black',
      shadowOffsetX: 0,
      shadowOffsetY: 50,
      opacity: 1,
      shadowBlur: 10,
      draggable: true,
    });
    layer1.add(text1);

    var layer2 = new Konva.Layer({
      scaleX: 0.5,
      scaleY: 0.5,
    });
    stage.add(layer2);

    var group = new Konva.Group();
    layer2.add(group);

    var text2 = text1.clone();
    group.add(text2);

    text2.cache();
    group.scale({ x: 2, y: 2 });

    stage.draw();

    compareLayers(layer1, layer2, 200);
  });

  // ======================================================
  it('add text with letter spacing', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    stage.add(layer);
    var text = new Konva.Text({
      text: 'hello',
    });
    layer.add(text);
    layer.draw();

    var oldWidth = text.width();
    text.letterSpacing(10);

    assert.equal(text.width(), oldWidth + 50);
    layer.draw();
  });
  // ======================================================
  it('text getters and setters', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var text = new Konva.Text({
      x: stage.width() / 2,
      y: stage.height() / 2,
      text: 'Hello World!',
      fontSize: 50,
      fontFamily: 'Calibri',
      fontStyle: 'normal',
      fontVariant: 'normal',
      fill: '#888',
      stroke: '#333',
      align: 'right',
      lineHeight: 1.2,
      width: 400,
      height: 100,
      padding: 10,
      shadowColor: 'black',
      shadowBlur: 1,
      shadowOffset: { x: 10, y: 10 },
      shadowOpacity: 0.2,
      draggable: true,
    });

    // center text box
    text.offsetX(text.getWidth() / 2);

    layer.add(text);
    stage.add(layer);

    /*
     * test getters and setters
     */

    assert.equal(text.x(), stage.width() / 2);
    assert.equal(text.y(), stage.height() / 2);
    assert.equal(text.text(), 'Hello World!');
    assert.equal(text.fontSize(), 50);
    assert.equal(text.fontFamily(), 'Calibri');
    assert.equal(text.fontStyle(), 'normal');
    assert.equal(text.fontVariant(), 'normal');
    assert.equal(text.fill(), '#888');
    assert.equal(text.stroke(), '#333');
    assert.equal(text.align(), 'right');
    assert.equal(text.lineHeight(), 1.2);
    assert.equal(text.getWidth(), 400);
    assert.equal(text.height(), 100);
    assert.equal(text.padding(), 10);
    assert.equal(text.shadowColor(), 'black');
    assert.equal(text.draggable(), true);
    assert.equal(text.getWidth(), 400);
    assert.equal(text.height(), 100);
    assert(text.getTextWidth() > 0, 'text width should be greater than 0');
    assert(text.fontSize() > 0, 'text height should be greater than 0');

    text.x(1);
    text.y(2);
    text.text('bye world!');
    text.fontSize(10);
    text.fontFamily('Arial');
    text.fontStyle('bold');
    text.fontVariant('small-caps');
    text.fill('green');
    text.stroke('yellow');
    text.align('left');
    text.width(300);
    text.height(75);
    text.padding(20);
    text.shadowColor('green');
    text.setDraggable(false);

    assert.equal(text.x(), 1);
    assert.equal(text.y(), 2);
    assert.equal(text.text(), 'bye world!');
    assert.equal(text.fontSize(), 10);
    assert.equal(text.fontFamily(), 'Arial');
    assert.equal(text.fontStyle(), 'bold');
    assert.equal(text.fontVariant(), 'small-caps');
    assert.equal(text.fill(), 'green');
    assert.equal(text.stroke(), 'yellow');
    assert.equal(text.align(), 'left');
    assert.equal(text.getWidth(), 300);
    assert.equal(text.height(), 75);
    assert.equal(text.padding(), 20);
    assert.equal(text.shadowColor(), 'green');
    assert.equal(text.draggable(), false);

    // test set text to integer
    text.text(5 as any);

    //document.body.appendChild(layer.bufferCanvas.element)

    //layer.setListening(false);
    layer.drawHit();
  });

  // ======================================================
  it('reset text auto width', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var text = new Konva.Text({
      text: 'Hello World!',
      fontSize: 50,
      draggable: true,
      width: 10,
    });

    assert.equal(text.width(), 10);
    text.setAttr('width', undefined);
    assert.equal(text.width() > 100, true);

    layer.add(text);
    stage.add(layer);
  });

  // ======================================================
  it('text multi line', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var rect = new Konva.Rect({
      x: 10,
      y: 10,
      width: 380,
      height: 300,
      fill: 'red',
    });

    var text = new Konva.Text({
      x: 10,
      y: 10,
      text: "HEADING\n\nAll the world's a stage, merely players. They have their exits and their entrances; And one man in his time plays many parts.",
      //text: 'HEADING\n\nThis is a really cool paragraph. \n And this is a footer.',
      fontSize: 14,
      fontFamily: 'Calibri',
      fontStyle: 'normal',
      fill: '#555',
      //width: 20,
      width: 380,
      //width: 200,
      padding: 10,
      lineHeight: 20,
      align: 'center',
      draggable: true,
      wrap: 'WORD',
    });

    rect.height(text.height());
    // center text box
    //text.setOffset(text.getBoxWidth() / 2, text.getBoxHeight() / 2);

    layer.add(rect).add(text);
    stage.add(layer);

    assert.equal(text.lineHeight(), 20);
  });

  // ======================================================
  it('text single line with ellipsis', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var rect = new Konva.Rect({
      x: 10,
      y: 10,
      width: 380,
      height: 300,
      fill: 'red',
    });

    var text = new Konva.Text({
      x: 10,
      y: 10,
      text: "HEADING\n\nAll the world's a stage, merely players. They have their exits and their entrances; And one man in his time plays many parts.",
      fontSize: 14,
      fontFamily: 'Calibri',
      fontStyle: 'normal',
      fill: '#555',
      width: 100,
      padding: 0,
      lineHeight: 20,
      align: 'center',
      wrap: 'none',
      ellipsis: true,
    });

    layer.add(rect).add(text);
    stage.add(layer);

    assert.equal(text.textArr.length, 3);
    assert.equal(text.textArr[2].text.slice(-1), '…');
  });

  // ======================================================
  it('text single line with ellipsis when there is no need in them', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var rect = new Konva.Rect({
      x: 10,
      y: 10,
      width: 380,
      height: 300,
      fill: 'red',
    });

    var text = new Konva.Text({
      width: 497,
      height: 49,
      text: 'Body text',
      fill: 'black',
      fontSize: 40,
      shadowColor: 'black',
      shadowOpacity: 1,
      lineHeight: 1.2,
      letterSpacing: 0,
      ellipsis: true,
    });

    layer.add(rect).add(text);
    stage.add(layer);

    assert.equal(text.textArr.length, 1);
    assert.equal(text.textArr[0].text.slice(-1), 't');
  });

  // ======================================================
  it('multiline with ellipsis', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var text = new Konva.Text({
      x: 10,
      y: 10,
      text: "HEADING\n\nAll the world's a stage, merely players. They have theirrrrrrr exits and theirrrrr entrances; And one man in his time plays many parts.",
      fontSize: 14,
      fontFamily: 'Arial',
      fontStyle: 'normal',
      width: 100,
      padding: 0,
      align: 'center',
      height: 100,
      ellipsis: true,
    });

    layer.add(text);
    stage.add(layer);

    assert.equal(text.textArr.length, 7);
    assert.equal(text.textArr[6].text.slice(-1), '…');

    if (placesTextLikeBrowser()) {
      assert.equal(
        layer.getContext().getTrace(false, true),
        "clearRect(0,0,578,200);save();transform(1,0,0,1,10,10);font=normal normal 14px Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();fillStyle=black;fillText(HEADING,18,12);restore();save();fillStyle=black;fillText(,50,26);restore();save();fillStyle=black;fillText(All the world's a,1,40);restore();save();fillStyle=black;fillText(stage, merely,7,54);restore();save();fillStyle=black;fillText(players. They,7,68);restore();save();fillStyle=black;fillText(have theirrrrrrr,5,82);restore();save();fillStyle=black;fillText(exits and…,14,96);restore();restore();"
      );
    } else {
      assert.equal(
        layer.getContext().getTrace(false, true),
        "clearRect(0,0,578,200);save();transform(1,0,0,1,10,10);font=normal normal 14px Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();fillStyle=black;fillText(HEADING,18,11);restore();save();fillStyle=black;fillText(,50,25);restore();save();fillStyle=black;fillText(All the world's a,1,39);restore();save();fillStyle=black;fillText(stage, merely,7,53);restore();save();fillStyle=black;fillText(players. They,8,67);restore();save();fillStyle=black;fillText(have theirrrrrrr,5,81);restore();save();fillStyle=black;fillText(exits and…,14,95);restore();restore();"
      );
    }
  });

  // ======================================================
  it('multiline with ellipsis and lineWidth less than maxWidth', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var text = new Konva.Text({
      x: 10,
      y: 10,
      text: "HEADING\nAll the\n world's a stage, merely players. They have theirrrrrrr exits and theirrrrr entrances; And one man in his time plays many parts.",
      fontSize: 14,
      fontFamily: 'Arial',
      fontStyle: 'normal',
      width: 100,
      padding: 0,
      align: 'center',
      height: 30,
      ellipsis: true,
    });

    layer.add(text);
    stage.add(layer);

    assert.equal(text.textArr.length, 2);
    assert.equal(text.textArr[1].text.slice(-1), '…');

    if (placesTextLikeBrowser()) {
      assert.equal(
        layer.getContext().getTrace(false, true),
        'clearRect(0,0,578,200);save();transform(1,0,0,1,10,10);font=normal normal 14px Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();fillStyle=black;fillText(HEADING,18,12);restore();save();fillStyle=black;fillText(All the…,23,26);restore();restore();'
      );
    } else {
      assert.equal(
        layer.getContext().getTrace(false, true),
        'clearRect(0,0,578,200);save();transform(1,0,0,1,10,10);font=normal normal 14px Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();fillStyle=black;fillText(HEADING,18,11);restore();save();fillStyle=black;fillText(All the…,23,25);restore();restore();'
      );
    }
  });

  // ======================================================
  it('make sure we respect false for ellipsis', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var text = new Konva.Text({
      x: 10,
      y: 10,
      text: 'Hello foo bar',
      wrap: 'word',
      ellipsis: false,
      width: 60,
      height: 20,
    });

    layer.add(text);
    stage.add(layer);

    assert.equal(text.textArr.length, 1);
    assert.equal(text.textArr[0].text, 'Hello foo');
  });

  // ======================================================
  it('wrap none check', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var text = new Konva.Text({
      x: 10,
      y: 10,
      text: 'Hello foo bar',
      wrap: 'none',
      ellipsis: false,
      width: 60,
      height: 20,
    });

    layer.add(
      new Konva.Rect({
        ...text.getClientRect(),
        fill: 'rgba(0, 0, 0, 0.4)',
      })
    );

    layer.add(text);
    stage.add(layer);

    assert.equal(text.textArr.length, 1);
    assert.equal(text.textArr[0].text, 'Hello foo b');

    if (placesTextLikeBrowser()) {
      var trace =
        'clearRect(0,0,578,200);save();transform(1,0,0,1,10,10);beginPath();rect(0,0,60,20);closePath();fillStyle=rgba(0, 0, 0, 0.4);fill();restore();save();transform(1,0,0,1,10,10);font=normal normal 12px Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();fillStyle=black;fillText(Hello foo b,0,10);restore();restore();';

      assert.equal(layer.getContext().getTrace(), trace);
    } else if (Konva.getCanvasBackend() === 'node-canvas') {
      var trace =
        'clearRect(0,0,578,200);save();transform(1,0,0,1,10,10);beginPath();rect(0,0,60,20);closePath();fillStyle=rgba(0, 0, 0, 0.4);fill();restore();save();transform(1,0,0,1,10,10);font=normal normal 12px Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();fillStyle=black;fillText(Hello foo b,0,10.2);restore();restore();';

      assert.equal(layer.getContext().getTrace(), trace);
    } else {
      var trace =
        'clearRect(0,0,578,200);save();transform(1,0,0,1,10,10);beginPath();rect(0,0,60,20);closePath();fillStyle=rgba(0, 0, 0, 0.4);fill();restore();save();transform(1,0,0,1,10,10);font=normal normal 12px Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();fillStyle=black;fillText(Hello foo b,0,10.16);restore();restore();';
      assert.equal(layer.getContext().getTrace(), trace);
    }
  });

  // ======================================================
  it('text multi line with justify align', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var rect = new Konva.Rect({
      x: 10,
      y: 10,
      width: 380,
      height: 300,
      fill: 'yellow',
    });

    var text = new Konva.Text({
      x: 10,
      y: 10,
      text: "HEADING\n\n    All the world's a stage, merely players. They have their exits and their entrances; And one man in his time plays many parts.",
      fontSize: 14,
      fontFamily: 'Arial',
      fontStyle: 'normal',
      fill: '#555',
      width: 380,
      align: 'justify',
      letterSpacing: 5,
      draggable: true,
    });

    rect.height(text.height());
    layer.add(rect).add(text);

    stage.add(layer);

    var trace =
      'fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();restore();save();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();restore();restore();';

    assert.equal(layer.getContext().getTrace(true), trace);
  });

  it('text justify should not justify just one line', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var text = new Konva.Text({
      x: 10,
      y: 10,
      rotation: 0,
      width: 500,
      height: 58,
      text: 'YOU ARE INVITED!',
      fontSize: 30,
      align: 'justify',
      draggable: true,
    });

    layer.add(text);

    stage.add(layer);

    var trace =
      'clearRect(0,0,578,200);save();transform(1,0,0,1,10,10);font=normal normal 30px Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();fillStyle=black;fillText(Y,0,25);fillStyle=black;fillText(O,20,25);fillStyle=black;fillText(U,43,25);fillStyle=black;fillText( ,65,25);fillStyle=black;fillText(A,73,25);fillStyle=black;fillText(R,93,25);fillStyle=black;fillText(E,115,25);fillStyle=black;fillText( ,135,25);fillStyle=black;fillText(I,143,25);fillStyle=black;fillText(N,151,25);fillStyle=black;fillText(V,173,25);fillStyle=black;fillText(I,193,25);fillStyle=black;fillText(T,201,25);fillStyle=black;fillText(E,220,25);fillStyle=black;fillText(D,240,25);fillStyle=black;fillText(!,261,25);restore();restore();';

    assert.equal(layer.getContext().getTrace(false, true), trace);
  });

  it('text multi line with justify align and several paragraphs', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var rect = new Konva.Rect({
      x: 10,
      y: 10,
      width: 380,
      height: 300,
      fill: 'yellow',
    });

    var text = new Konva.Text({
      x: 10,
      y: 10,
      text: "HEADING\n\n    All the world's a stage, merely players. They have their exits and their entrances;\nAnd one man in his time plays many parts.",
      fontSize: 14,
      fontFamily: 'Arial',
      fontStyle: 'normal',
      fill: '#555',
      width: 380,
      align: 'justify',
      letterSpacing: 5,
      draggable: true,
    });

    rect.height(text.height());
    layer.add(rect).add(text);

    stage.add(layer);

    var trace =
      'fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();restore();save();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();restore();save();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();restore();restore();';

    assert.equal(layer.getContext().getTrace(true), trace);
  });

  // ======================================================
  it('text multi line with justify align and decoration', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var rect = new Konva.Rect({
      x: 10,
      y: 10,
      width: 380,
      height: 300,
      fill: 'yellow',
    });

    var text = new Konva.Text({
      x: 10,
      y: 10,
      text: "HEADING\n\n    All the world's a stage, merely players. They have their exits and their entrances; And one man in his time plays many parts.",
      fontSize: 14,
      fontFamily: 'Arial',
      fontStyle: 'normal',
      fill: '#555',
      width: 380,
      align: 'justify',
      letterSpacing: 5,
      textDecoration: 'underline line-through',
      padding: 20,
      draggable: true,
    });

    rect.height(text.height());

    layer.add(rect).add(text);

    stage.add(layer);

    if (placesTextLikeBrowser()) {
      var trace =
        'fillText(n,139.776,82);fillStyle=#555;fillText(d,152.563,82);fillStyle=#555;fillText( ,166.525,82);fillStyle=#555;fillText(o,175.415,82);fillStyle=#555;fillText(n,188.201,82);fillStyle=#555;fillText(e,200.987,82);fillStyle=#555;fillText( ,214.95,82);fillStyle=#555;fillText(m,223.84,82);fillStyle=#555;fillText(a,240.502,82);fillStyle=#555;fillText(n,253.288,82);fillStyle=#555;fillText( ,267.251,82);fillStyle=#555;fillText(i,276.141,82);fillStyle=#555;fillText(n,284.251,82);fillStyle=#555;fillText( ,298.214,82);fillStyle=#555;fillText(h,307.104,82);fillStyle=#555;fillText(i,319.89,82);fillStyle=#555;fillText(s,328,82);save();beginPath();moveTo(0,78);lineTo(340,78);stroke();restore();restore();save();save();beginPath();moveTo(0,100);lineTo(250,100);stroke();restore();fillStyle=#555;fillText(t,0,96);fillStyle=#555;fillText(i,8.89,96);fillStyle=#555;fillText(m,17,96);fillStyle=#555;fillText(e,33.662,96);fillStyle=#555;fillText( ,46.448,96);fillStyle=#555;fillText(p,55.338,96);fillStyle=#555;fillText(l,68.124,96);fillStyle=#555;fillText(a,76.234,96);fillStyle=#555;fillText(y,89.021,96);fillStyle=#555;fillText(s,101.021,96);fillStyle=#555;fillText( ,113.021,96);fillStyle=#555;fillText(m,121.91,96);fillStyle=#555;fillText(a,138.572,96);fillStyle=#555;fillText(n,151.358,96);fillStyle=#555;fillText(y,164.145,96);fillStyle=#555;fillText( ,176.145,96);fillStyle=#555;fillText(p,185.034,96);fillStyle=#555;fillText(a,197.82,96);fillStyle=#555;fillText(r,210.606,96);fillStyle=#555;fillText(t,220.269,96);fillStyle=#555;fillText(s,229.158,96);fillStyle=#555;fillText(.,241.158,96);save();beginPath();moveTo(0,92);lineTo(250,92);stroke();restore();restore();restore();';

      assert.equal(layer.getContext().getTrace(), trace);
    } else if (Konva.getCanvasBackend() === 'node-canvas') {
      var trace =
        'fillText(n,139.931,81.9);fillStyle=#555;fillText(d,152.717,81.9);fillStyle=#555;fillText( ,166.834,81.9);fillStyle=#555;fillText(o,175.724,81.9);fillStyle=#555;fillText(n,188.51,81.9);fillStyle=#555;fillText(e,201.296,81.9);fillStyle=#555;fillText( ,215.414,81.9);fillStyle=#555;fillText(m,224.303,81.9);fillStyle=#555;fillText(a,240.965,81.9);fillStyle=#555;fillText(n,253.752,81.9);fillStyle=#555;fillText( ,267.869,81.9);fillStyle=#555;fillText(i,276.759,81.9);fillStyle=#555;fillText(n,284.869,81.9);fillStyle=#555;fillText( ,298.986,81.9);fillStyle=#555;fillText(h,307.876,81.9);fillStyle=#555;fillText(i,320.662,81.9);fillStyle=#555;fillText(s,328.772,81.9);save();beginPath();moveTo(0,77.9);lineTo(340,77.9);stroke();restore();restore();save();save();beginPath();moveTo(0,99.9);lineTo(250,99.9);stroke();restore();fillStyle=#555;fillText(t,0,95.9);fillStyle=#555;fillText(i,8.89,95.9);fillStyle=#555;fillText(m,17,95.9);fillStyle=#555;fillText(e,33.662,95.9);fillStyle=#555;fillText( ,46.448,95.9);fillStyle=#555;fillText(p,55.338,95.9);fillStyle=#555;fillText(l,68.124,95.9);fillStyle=#555;fillText(a,76.234,95.9);fillStyle=#555;fillText(y,89.021,95.9);fillStyle=#555;fillText(s,101.021,95.9);fillStyle=#555;fillText( ,113.021,95.9);fillStyle=#555;fillText(m,121.91,95.9);fillStyle=#555;fillText(a,138.572,95.9);fillStyle=#555;fillText(n,151.358,95.9);fillStyle=#555;fillText(y,164.145,95.9);fillStyle=#555;fillText( ,176.145,95.9);fillStyle=#555;fillText(p,185.034,95.9);fillStyle=#555;fillText(a,197.82,95.9);fillStyle=#555;fillText(r,210.606,95.9);fillStyle=#555;fillText(t,220.269,95.9);fillStyle=#555;fillText(s,229.158,95.9);fillStyle=#555;fillText(.,241.158,95.9);save();beginPath();moveTo(0,91.9);lineTo(250,91.9);stroke();restore();restore();restore();';

      assert.equal(layer.getContext().getTrace(), trace);
    } else {
      var trace =
        'fillText(n,139.776,81.854);fillStyle=#555;fillText(d,152.563,81.854);fillStyle=#555;fillText( ,166.525,81.854);fillStyle=#555;fillText(o,175.415,81.854);fillStyle=#555;fillText(n,188.201,81.854);fillStyle=#555;fillText(e,200.987,81.854);fillStyle=#555;fillText( ,214.95,81.854);fillStyle=#555;fillText(m,223.84,81.854);fillStyle=#555;fillText(a,240.502,81.854);fillStyle=#555;fillText(n,253.288,81.854);fillStyle=#555;fillText( ,267.251,81.854);fillStyle=#555;fillText(i,276.141,81.854);fillStyle=#555;fillText(n,284.251,81.854);fillStyle=#555;fillText( ,298.214,81.854);fillStyle=#555;fillText(h,307.104,81.854);fillStyle=#555;fillText(i,319.89,81.854);fillStyle=#555;fillText(s,328,81.854);save();beginPath();moveTo(0,77.854);lineTo(340,77.854);stroke();restore();restore();save();save();beginPath();moveTo(0,99.854);lineTo(250,99.854);stroke();restore();fillStyle=#555;fillText(t,0,95.854);fillStyle=#555;fillText(i,8.89,95.854);fillStyle=#555;fillText(m,17,95.854);fillStyle=#555;fillText(e,33.662,95.854);fillStyle=#555;fillText( ,46.448,95.854);fillStyle=#555;fillText(p,55.338,95.854);fillStyle=#555;fillText(l,68.124,95.854);fillStyle=#555;fillText(a,76.234,95.854);fillStyle=#555;fillText(y,89.021,95.854);fillStyle=#555;fillText(s,101.021,95.854);fillStyle=#555;fillText( ,113.021,95.854);fillStyle=#555;fillText(m,121.91,95.854);fillStyle=#555;fillText(a,138.572,95.854);fillStyle=#555;fillText(n,151.358,95.854);fillStyle=#555;fillText(y,164.145,95.854);fillStyle=#555;fillText( ,176.145,95.854);fillStyle=#555;fillText(p,185.034,95.854);fillStyle=#555;fillText(a,197.82,95.854);fillStyle=#555;fillText(r,210.606,95.854);fillStyle=#555;fillText(t,220.269,95.854);fillStyle=#555;fillText(s,229.158,95.854);fillStyle=#555;fillText(.,241.158,95.854);save();beginPath();moveTo(0,91.854);lineTo(250,91.854);stroke();restore();restore();restore();';

      assert.equal(layer.getContext().getTrace(), trace);
    }
  });

  it('text decoration with stroke', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var text = new Konva.Text({
      x: 50,
      y: 50,
      width: 800,
      fontFamily: 'Microsoft Yahei',
      verticalAlign: 'bottom',
      lineHeight: 1,
      text: 'ABCD123abcd中文',
      fontSize: 80,
      fill: 'red',
      stroke: 'blue',
      strokeWidth: 10,
      draggable: true,
      listening: true,
      fillAfterStrokeEnabled: true,
      textDecoration: 'line-through underline',
    });
    layer.add(text);
    stage.add(layer);
    stage.draw();

    const trace = layer.getContext().getTrace(true);
    assert.equal(
      trace,
      'clearRect();save();transform();font;textBaseline;textAlign;translate();save();save();beginPath();moveTo();lineTo();stroke();restore();lineWidth;strokeStyle;miterLimit;strokeText();fillStyle;fillText();save();beginPath();moveTo();lineTo();stroke();restore();restore();restore();clearRect();save();transform();font;textBaseline;textAlign;translate();save();save();beginPath();moveTo();lineTo();stroke();restore();lineWidth;strokeStyle;miterLimit;strokeText();fillStyle;fillText();save();beginPath();moveTo();lineTo();stroke();restore();restore();restore();'
    );
  });

  // ======================================================
  it('text multi line with shadows', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var text = new Konva.Text({
      x: 10,
      y: 10,
      //stroke: '#555',
      //strokeWidth: 5,
      text: "HEADING\n\nAll the world's a stage, and all the men and women merely players. They have their exits and their entrances; And one man in his time plays many parts.",
      //text: 'HEADING\n\nThis is a really cool paragraph. \n And this is a footer.',
      fontSize: 16,
      fontFamily: 'Calibri',
      fontStyle: 'normal',
      fill: '#555',
      //width: 20,
      width: 380,
      //width: 200,
      padding: 20,
      align: 'center',
      shadowColor: 'red',
      shadowBlur: 1,
      shadowOffset: { x: 10, y: 10 },
      shadowOpacity: 0.5,
      draggable: true,
    });

    layer.add(text);
    stage.add(layer);

    if (isBrowser) {
      assert.equal(
        layer.getContext().getTrace(false, true),
        "clearRect(0,0,578,200);save();transform(1,0,0,1,10,10);shadowColor=rgba(255,0,0,0.5);shadowBlur=1;shadowOffsetX=10;shadowOffsetY=10;font=normal normal 16px Calibri;textBaseline=alphabetic;textAlign=left;translate(20,20);save();fillStyle=#555;fillText(HEADING,133,13);restore();save();fillStyle=#555;fillText(,170,29);restore();save();fillStyle=#555;fillText(All the world's a stage, and all the men and women,6,45);restore();save();fillStyle=#555;fillText(merely players. They have their exits and their,21,61);restore();save();fillStyle=#555;fillText(entrances; And one man in his time plays many,18,77);restore();save();fillStyle=#555;fillText(parts.,152,93);restore();restore();"
      );
    } else {
      // use relax, because in GitHub Actions calculations are too different
      assert.equal(
        layer.getContext().getTrace(true, true),
        'clearRect();save();transform();shadowColor;shadowBlur;shadowOffsetX;shadowOffsetY;font;textBaseline;textAlign;translate();save();fillStyle;fillText();restore();save();fillStyle;fillText();restore();save();fillStyle;fillText();restore();save();fillStyle;fillText();restore();save();fillStyle;fillText();restore();save();fillStyle;fillText();restore();restore();'
      );
    }
  });

  // ======================================================
  it('text multi line with underline and spacing', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var text = new Konva.Text({
      x: 10,
      y: 10,
      text: 'hello\nworld',
      fontSize: 80,
      fill: 'red',
      letterSpacing: 5,
      textDecoration: 'underline',
      draggable: true,
    });

    layer.add(text);
    stage.add(layer);

    assert.equal(
      layer.getContext().getTrace(true),
      'clearRect();save();transform();font;textBaseline;textAlign;translate();save();save();beginPath();moveTo();lineTo();stroke();restore();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();restore();save();save();beginPath();moveTo();lineTo();stroke();restore();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();fillStyle;fillText();restore();restore();'
    );
  });

  // ======================================================
  it('test text with crazy font families', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var text = new Konva.Text({
      text: 'hello',
      fontFamily: 'Arial',
    });
    layer.add(text);
    layer.draw();

    text.fontFamily('Font Awesome');
    layer.draw();
    text.fontFamily('Font Awesome, Arial');
    layer.draw();
    text.fontFamily('"Font Awesome", Arial');
    layer.draw();

    if (Konva.getCanvasBackend() === 'web') {
      var trace =
        'clearRect(0,0,578,200);clearRect(0,0,578,200);save();transform(1,0,0,1,0,0);font=normal normal 12px Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();fillStyle=black;fillText(hello,0,10);restore();restore();clearRect(0,0,578,200);save();transform(1,0,0,1,0,0);font=normal normal 12px "Font Awesome";textBaseline=alphabetic;textAlign=left;translate(0,0);save();fillStyle=black;fillText(hello,0,10);restore();restore();clearRect(0,0,578,200);save();transform(1,0,0,1,0,0);font=normal normal 12px "Font Awesome", Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();fillStyle=black;fillText(hello,0,10);restore();restore();clearRect(0,0,578,200);save();transform(1,0,0,1,0,0);font=normal normal 12px "Font Awesome", Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();fillStyle=black;fillText(hello,0,10);restore();restore();';

      assert.equal(layer.getContext().getTrace(), trace);
    } else if (Konva.getCanvasBackend() === 'node-canvas') {
      var trace =
        'clearRect(0,0,578,200);clearRect(0,0,578,200);save();transform(1,0,0,1,0,0);font=normal normal 12px Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();fillStyle=black;fillText(hello,0,10.2);restore();restore();clearRect(0,0,578,200);save();transform(1,0,0,1,0,0);font=normal normal 12px "Font Awesome";textBaseline=alphabetic;textAlign=left;translate(0,0);save();fillStyle=black;fillText(hello,0,10.2);restore();restore();clearRect(0,0,578,200);save();transform(1,0,0,1,0,0);font=normal normal 12px "Font Awesome", Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();fillStyle=black;fillText(hello,0,10.2);restore();restore();clearRect(0,0,578,200);save();transform(1,0,0,1,0,0);font=normal normal 12px "Font Awesome", Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();fillStyle=black;fillText(hello,0,10.2);restore();restore();';

      assert.equal(layer.getContext().getTrace(), trace);
    } else {
      var trace =
        'clearRect();clearRect();save();transform();font;textBaseline;textAlign;translate();save();fillStyle;fillText();restore();restore();clearRect();save();transform();font;textBaseline;textAlign;translate();save();fillStyle;fillText();restore();restore();clearRect();save();transform();font;textBaseline;textAlign;translate();save();fillStyle;fillText();restore();restore();clearRect();save();transform();font;textBaseline;textAlign;translate();save();fillStyle;fillText();restore();restore();';

      // relaxed for GitHub Actions
      assert.equal(layer.getContext().getTrace(true, true), trace);
    }
  });

  // ======================================================
  it('text with underline and large line height', function () {
    if (Konva.getCanvasBackend() === 'node-canvas') {
      return;
    }

    var stage = addStage();
    var layer = new Konva.Layer();

    var text = new Konva.Text({
      fontFamily: 'Arial',
      text: 'text',
      fontSize: 80,
      lineHeight: 2,
      textDecoration: 'underline',
    });

    layer.add(text);
    stage.add(layer);

    const { canvas, context } = createCanvasAndContext();
    context.translate(0, 80);
    context.lineWidth = 2;
    context.font = '80px Arial';
    context.textBaseline = 'alphabetic';
    context.fillText('text', 0, getOffsetY(context, 80, 2) - 80);
    context.beginPath();
    context.moveTo(0, getOffsetY(context, 80, 2) - 60);
    context.lineTo(text.width(), getOffsetY(context, 80, 2) - 60);
    context.lineWidth = 80 / 15;
    context.stroke();
    compareLayerAndCanvas(layer, canvas, 100, 100);
  });

  it('text multi line with strike', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var text = new Konva.Text({
      x: 10,
      y: 10,
      text: 'hello\nworld',
      fontSize: 80,
      fill: 'red',
      textDecoration: 'line-through',
    });

    layer.add(text);
    stage.add(layer);

    var trace =
      'clearRect();save();transform();font;textBaseline;textAlign;translate();save();fillStyle;fillText();save();beginPath();moveTo();lineTo();stroke();restore();restore();save();fillStyle;fillText();save();beginPath();moveTo();lineTo();stroke();restore();restore();restore();';
    assert.equal(layer.getContext().getTrace(true), trace);
  });

  it('text multi line with underline and strike', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var text = new Konva.Text({
      x: 10,
      y: 10,
      text: 'hello\nworld',
      fontSize: 80,
      fill: 'red',
      textDecoration: 'underline line-through',
    });

    layer.add(text);
    stage.add(layer);

    var trace =
      'clearRect();save();transform();font;textBaseline;textAlign;translate();save();save();beginPath();moveTo();lineTo();stroke();restore();fillStyle;fillText();save();beginPath();moveTo();lineTo();stroke();restore();restore();save();save();beginPath();moveTo();lineTo();stroke();restore();fillStyle;fillText();save();beginPath();moveTo();lineTo();stroke();restore();restore();restore();';

    assert.equal(layer.getContext().getTrace(true), trace);
  });

  it('decoration with align', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var text = new Konva.Text({
      x: 10,
      y: 10,
      text: 'hello world',
      fontSize: 40,
      fill: 'black',
      width: 300,
      textDecoration: 'underline line-through',
      align: 'center',
    });
    layer.add(text);
    stage.add(layer);

    if (Konva.getCanvasBackend() === 'node-canvas') {
      var trace =
        'clearRect(0,0,578,200);save();transform(1,0,0,1,10,10);font=normal normal 40px Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();save();beginPath();moveTo(54,44);lineTo(245,44);stroke();restore();fillStyle=black;fillText(hello world,54,34);save();beginPath();moveTo(54,24);lineTo(245,24);stroke();restore();restore();restore();';
      assert.equal(layer.getContext().getTrace(false, true), trace);
    } else if (Konva.getCanvasBackend() === 'skia-canvas') {
      var trace =
        'clearRect(0,0,578,200);save();transform(1,0,0,1,10,10);font=normal normal 40px Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();save();beginPath();moveTo(54,43);lineTo(245,43);stroke();restore();fillStyle=black;fillText(hello world,54,33);save();beginPath();moveTo(54,23);lineTo(245,23);stroke();restore();restore();restore();';
      assert.equal(layer.getContext().getTrace(false, true), trace);
    } else {
      var trace =
        'clearRect(0,0,578,200);save();transform(1,0,0,1,10,10);font=normal normal 40px Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();save();beginPath();moveTo(54,44);lineTo(245,44);stroke();restore();fillStyle=black;fillText(hello world,54,34);save();beginPath();moveTo(54,24);lineTo(245,24);stroke();restore();restore();restore();';
      assert.equal(layer.getContext().getTrace(false, true), trace);
    }
  });

  it('text multi line with underline and strike and gradient', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var text = new Konva.Text({
      x: 10,
      y: 10,
      text: 'hello\nworld',
      fontSize: 80,
      // fill: 'red',
      fillPriority: 'linear-gradient',
      fillLinearGradientStartPoint: { x: 0, y: 0 },
      fillLinearGradientEndPoint: { x: 100, y: 0 },
      fillLinearGradientColorStops: [0, 'red', 1, 'yellow'],
      fillAfterStrokeEnabled: true,
      textDecoration: 'underline line-through',
    });

    layer.add(text);
    stage.add(layer);

    if (placesTextLikeBrowser()) {
      var trace =
        'clearRect(0,0,578,200);save();transform(1,0,0,1,10,10);font=normal normal 80px Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();save();beginPath();moveTo(0,87.5);lineTo(169,87.5);stroke();restore();fillStyle=[object CanvasGradient];fillText(hello,0,67.5);save();beginPath();moveTo(0,47.5);lineTo(169,47.5);stroke();restore();restore();save();save();beginPath();moveTo(0,167.5);lineTo(191,167.5);stroke();restore();fillStyle=[object CanvasGradient];fillText(world,0,147.5);save();beginPath();moveTo(0,127.5);lineTo(191,127.5);stroke();restore();restore();restore();';

      assert.equal(layer.getContext().getTrace(), trace);
    } else if (Konva.getCanvasBackend() === 'node-canvas') {
      var trace =
        'clearRect(0,0,578,200);save();transform(1,0,0,1,10,10);font=normal normal 80px Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();save();beginPath();moveTo(0,88);lineTo(169,88);stroke();restore();fillStyle=[object CanvasGradient];fillText(hello,0,68);save();beginPath();moveTo(0,48);lineTo(169,48);stroke();restore();restore();save();save();beginPath();moveTo(0,168);lineTo(191,168);stroke();restore();fillStyle=[object CanvasGradient];fillText(world,0,148);save();beginPath();moveTo(0,128);lineTo(191,128);stroke();restore();restore();restore();';

      assert.equal(layer.getContext().getTrace(), trace);
    } else {
      var trace =
        'clearRect(0,0,578,200);save();transform(1,0,0,1,10,10);font=normal normal 80px Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();save();beginPath();moveTo(0,87.734);lineTo(169,87.734);stroke();restore();fillStyle=[object Object];fillText(hello,0,67.734);save();beginPath();moveTo(0,47.734);lineTo(169,47.734);stroke();restore();restore();save();save();beginPath();moveTo(0,167.734);lineTo(191,167.734);stroke();restore();fillStyle=[object Object];fillText(world,0,147.734);save();beginPath();moveTo(0,127.734);lineTo(191,127.734);stroke();restore();restore();restore();';

      assert.equal(layer.getContext().getTrace(), trace);
    }
  });

  it('text decoration uses the fill selected by fillPriority', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var text = new Konva.Text({
      text: 'hello',
      fontSize: 80,
      fill: 'blue',
      fillPriority: 'color',
      fillLinearGradientStartPoint: { x: 0, y: 0 },
      fillLinearGradientEndPoint: { x: 0, y: 80 },
      fillLinearGradientColorStops: [0, 'red', 1, 'yellow'],
      textDecoration: 'underline line-through',
    });
    layer.add(text);
    stage.add(layer);

    assert.deepEqual(opaqueColors(layer), ['0,0,255']);

    // a radial gradient is used for the decorations too
    text.setAttrs({
      fill: undefined,
      fillPriority: 'radial-gradient',
      fillRadialGradientStartPoint: { x: 0, y: 0 },
      fillRadialGradientEndPoint: { x: 0, y: 0 },
      fillRadialGradientStartRadius: 0,
      fillRadialGradientEndRadius: 200,
      fillRadialGradientColorStops: [0, 'red', 1, 'red'],
    });
    layer.draw();
    assert.deepEqual(opaqueColors(layer), ['255,0,0']);
  });

  it('text decoration of outlined text uses the stroke', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var text = new Konva.Text({
      text: 'hello',
      fontSize: 60,
      stroke: 'green',
      strokeWidth: 2,
      textDecoration: 'underline line-through',
    });
    // Text defaults to a black fill
    text.fill(undefined);
    layer.add(text);
    stage.add(layer);

    assert.deepEqual(opaqueColors(layer), ['0,128,0']);

    // a disabled fill is not drawn, so the decorations do not use it
    text.setAttrs({ fill: 'red', fillEnabled: false });
    layer.draw();
    assert.deepEqual(opaqueColors(layer), ['0,128,0']);

    // text that paints nothing gets no decorations
    text.strokeEnabled(false);
    layer.draw();
    assert.deepEqual(opaqueColors(layer), []);
  });
  it('text multi line with underline and strike and gradient vertical', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var text = new Konva.Text({
      x: 10,
      y: 10,
      text: 'hello\nworld',
      fontSize: 80,
      // fill: 'red',
      fillPriority: 'linear-gradient',
      fillLinearGradientStartPoint: { x: 0, y: 0 },
      fillLinearGradientEndPoint: { x: 0, y: 160 },
      fillLinearGradientColorStops: [0, 'red', 1, 'yellow'],
      fillAfterStrokeEnabled: true,
      textDecoration: 'underline line-through',
    });

    layer.add(text);
    stage.add(layer);

    if (placesTextLikeBrowser()) {
      var trace =
        'clearRect(0,0,578,200);save();transform(1,0,0,1,10,10);font=normal normal 80px Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();save();beginPath();moveTo(0,87.5);lineTo(169,87.5);stroke();restore();fillStyle=[object CanvasGradient];fillText(hello,0,67.5);save();beginPath();moveTo(0,47.5);lineTo(169,47.5);stroke();restore();restore();save();save();beginPath();moveTo(0,167.5);lineTo(191,167.5);stroke();restore();fillStyle=[object CanvasGradient];fillText(world,0,147.5);save();beginPath();moveTo(0,127.5);lineTo(191,127.5);stroke();restore();restore();restore();';

      assert.equal(layer.getContext().getTrace(), trace);
    } else if (Konva.getCanvasBackend() === 'node-canvas') {
      var trace =
        'clearRect(0,0,578,200);save();transform(1,0,0,1,10,10);font=normal normal 80px Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();save();beginPath();moveTo(0,88);lineTo(169,88);stroke();restore();fillStyle=[object CanvasGradient];fillText(hello,0,68);save();beginPath();moveTo(0,48);lineTo(169,48);stroke();restore();restore();save();save();beginPath();moveTo(0,168);lineTo(191,168);stroke();restore();fillStyle=[object CanvasGradient];fillText(world,0,148);save();beginPath();moveTo(0,128);lineTo(191,128);stroke();restore();restore();restore();';

      assert.equal(layer.getContext().getTrace(), trace);
    } else {
      var trace =
        'clearRect(0,0,578,200);save();transform(1,0,0,1,10,10);font=normal normal 80px Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();save();beginPath();moveTo(0,87.734);lineTo(169,87.734);stroke();restore();fillStyle=[object Object];fillText(hello,0,67.734);save();beginPath();moveTo(0,47.734);lineTo(169,47.734);stroke();restore();restore();save();save();beginPath();moveTo(0,167.734);lineTo(191,167.734);stroke();restore();fillStyle=[object Object];fillText(world,0,147.734);save();beginPath();moveTo(0,127.734);lineTo(191,127.734);stroke();restore();restore();restore();';

      assert.equal(layer.getContext().getTrace(), trace);
    }
  });

  it('text with underline and shadow', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var text = new Konva.Text({
      text: 'Test',
      fill: 'black',
      fontSize: 40,
      textDecoration: 'underline',
      shadowEnabled: true,
      shadowColor: 'red',
      shadowOffsetX: 15,
      shadowOffsetY: 15,
    });

    layer.add(text);
    stage.add(layer);

    var trace =
      'clearRect();save();shadowColor;shadowBlur;shadowOffsetX;shadowOffsetY;setTransform();drawImage();restore();';

    assert.equal(layer.getContext().getTrace(true), trace);

    // now check result visually
    // text with red shadow is the same as red text with back text on top
    const group = new Konva.Group({});
    layer.add(group);
    group.add(text.clone({ shadowEnabled: false, x: 15, y: 15, fill: 'red' }));
    group.add(text.clone({ shadowEnabled: false }));
    const groupCanvas = group.toCanvas();

    compareCanvases(groupCanvas, text.toCanvas(), 200);
  });

  it('text with line-through and shadow', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var text = new Konva.Text({
      text: 'Test',
      fill: 'black',
      fontSize: 40,
      textDecoration: 'line-through',
      shadowEnabled: true,
      shadowColor: 'red',
      shadowOffsetX: 5,
      shadowOffsetY: 5,
    });

    layer.add(text);
    stage.add(layer);

    var trace =
      'clearRect();save();shadowColor;shadowBlur;shadowOffsetX;shadowOffsetY;setTransform();drawImage();restore();';

    assert.equal(layer.getContext().getTrace(true), trace);

    // now check result visually
    // text with red shadow is the same as red text with back text on top
    const group = new Konva.Group({});
    layer.add(group);
    group.add(text.clone({ shadowEnabled: false, x: 5, y: 5, fill: 'red' }));
    group.add(text.clone({ shadowEnabled: false }));
    const groupCanvas = group.toCanvas();

    compareCanvases(groupCanvas, text.toCanvas(), 200, 50);
  });

  // ======================================================
  it('change font size should update text data', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var text = new Konva.Text({
      x: 10,
      y: 10,
      text: 'Some awesome text',
      fontSize: 16,
      fontFamily: 'Calibri',
      fontStyle: 'normal',
      fill: '#555',
      align: 'center',
      padding: 5,
      draggable: true,
    });

    var width = text.getWidth();
    var height = text.height();

    layer.add(text);
    stage.add(layer);

    text.fontSize(30);
    layer.draw();

    assert(text.getWidth() > width, 'width should have increased');
    assert(text.height() > height, 'height should have increased');
  });

  it('text vertical align', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var rect = new Konva.Rect({
      x: 10,
      y: 10,
      width: 200,
      height: 100,
      stroke: 'black',
    });
    layer.add(rect);

    var text = new Konva.Text({
      x: rect.x(),
      y: rect.y(),
      width: rect.width(),
      height: rect.height(),
      text: 'Some awesome text',
      fontSize: 16,
      fill: '#555',
      align: 'center',
      padding: 10,
      draggable: true,
    });

    assert.equal(text.verticalAlign(), 'top');

    text.verticalAlign('middle');

    layer.add(text);
    stage.add(layer);

    assert.equal(
      layer.getContext().getTrace(false, true),
      'clearRect(0,0,578,200);save();transform(1,0,0,1,10,10);beginPath();rect(0,0,200,100);closePath();lineWidth=2;strokeStyle=black;stroke();restore();save();transform(1,0,0,1,10,10);font=normal normal 16px Arial;textBaseline=alphabetic;textAlign=left;translate(10,42);save();fillStyle=#555;fillText(Some awesome text,17,13);restore();restore();'
    );
  });

  it('get text width', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);
    var text = new Konva.Text({
      text: 'hello asd fasdf asdf asd fasdf asdfasd fa sds helloo',
      fill: 'black',
      width: 100,
    });

    layer.add(text);
    layer.draw();
    assert.equal(text.getTextWidth() > 0 && text.getTextWidth() < 100, true);
  });

  it('get text width of long text with spacing (check it visually!)', function () {
    var stage = addStage();
    stage.draggable(true);
    var layer = new Konva.Layer();
    stage.add(layer);

    var textProps = {
      x: 10,
      y: 10,
      fontSize: 19,
      text: 'very long text, very long text, very long text, very long text, very long text, very long text, very long text, very long text, very long text, very long text, very long text, very long text, very long text, very long text.',
      draggable: true,
    };

    var text1 = new Konva.Text(textProps);
    layer.add(text1);
    var box1 = new Konva.Rect(
      Object.assign(text1.getClientRect(), { stroke: 'black' })
    );
    layer.add(box1);

    // demo2
    var text2 = new Konva.Text(
      Object.assign(textProps, { letterSpacing: 4, y: 50 })
    );
    layer.add(text2);
    var box2 = new Konva.Rect(
      Object.assign(text2.getClientRect(), { stroke: 'black' })
    );
    layer.add(box2);

    // demo3

    var text3 = new Konva.Text(
      Object.assign(textProps, {
        text: 'gregrg44g4g4g4g4g4g4g4regrg44g4g4g4g4g4g4g4regrg44g4g4g4g4g4g4g4regrg44g4g4g4g4g4g4g4regrg44g4g4g4g4g4g4g4regrg44g4g4g4g4g4g4g4regrg4g4g4',
        letterSpacing: 4,
        fontSize: 20,
        y: 100,
      })
    );
    layer.add(text3);
    var box3 = new Konva.Rect(
      Object.assign(text3.getClientRect(), { stroke: 'black' })
    );
    layer.add(box3);

    // demo4
    var text4 = new Konva.Text(
      Object.assign(textProps, {
        text: 'gregrg44g4g4g4g4g4g4g4regrg44g4g4g4g4g4g4g4regrg44g4g4g4g4g4g4g4regrg44g4g4g4g4g4g4g4regrg44g4g4g4g4g4g4g4regrg44g4g4g4g4g4g4g4regrg4g4g4',
        letterSpacing: 4,
        fontSize: 19,
        y: 150,
      })
    );
    layer.add(text4);
    var box4 = new Konva.Rect(
      Object.assign(text4.getClientRect(), { stroke: 'black' })
    );
    layer.add(box4);

    layer.draw();

    // on nodejs the length is very different
    // so we need to adjust offset
    const diff = isBrowser ? 4 : 50;
    assert.equal(Math.abs(Math.round(text1.width()) - 1725) < diff, true);
    assert.equal(Math.abs(Math.round(text2.width()) - 2616) < diff, true);
    assert.equal(Math.abs(Math.round(text3.width()) - 2009) < diff, true);
    assert.equal(Math.abs(Math.round(text4.width()) - 1936) < diff, true);
  });

  it('default text color should be black', function () {
    var text = new Konva.Text();
    assert.equal(text.fill(), 'black');
  });

  it('text with stoke and strokeScaleEnabled', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var text = new Konva.Text({
      fontSize: 50,
      y: 50,
      x: 50,
      fill: 'black',
      text: 'text',
      stroke: 'red',
      strokeScaleEnabled: false,
      strokeWidth: 2,
      scaleX: 2,
    });
    layer.add(text);
    stage.add(layer);

    const { canvas, context } = createCanvasAndContext();
    context.translate(50, 50);
    context.lineWidth = 2;
    context.font = '50px Arial';
    context.strokeStyle = 'red';
    context.scale(2, 1);
    context.textBaseline = 'alphabetic';
    context.fillText('text', 0, getOffsetY(context));
    context.miterLimit = 2;
    context.strokeText('text', 0, getOffsetY(context));
    compareLayerAndCanvas(layer, canvas);
  });

  it('text getSelfRect includes the underline', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var text = new Konva.Text({
      fontSize: 40,
      fill: 'black',
      text: 'text',
      textDecoration: 'underline',
    });
    layer.add(text);

    assert.isAbove(text.getSelfRect().height, text.height());

    // the underline is drawn below the text height, so caching must not clip it
    const lastInkRow = function () {
      const pixels = layer
        .getContext()
        .getImageData(0, 0, stage.width(), stage.height()).data;
      let last = -1;
      for (let i = 3; i < pixels.length; i += 4) {
        if (pixels[i] > 0) {
          last = Math.floor(i / 4 / (stage.width() * getPixelRatio()));
        }
      }
      return last;
    };
    layer.draw();
    const withoutCache = lastInkRow();
    text.cache();
    layer.draw();
    assert.equal(lastInkRow(), withoutCache);

    text.textDecoration('');
    assert.equal(text.getSelfRect().height, text.height());
  });

  it('text getSelfRect measures nothing', function () {
    // getSelfRect runs per drag frame through getClientRect
    var text = new Konva.Text({
      fontSize: 40,
      text: 'text',
      textDecoration: 'underline',
    });
    var dummy = getDummyContext();
    var measureText = dummy.measureText;
    var calls = 0;
    dummy.measureText = function (this: any, ...args: [string]) {
      calls++;
      return measureText.apply(this, args);
    };
    try {
      text.getSelfRect();
    } finally {
      dummy.measureText = measureText;
    }
    assert.equal(calls, 0);
  });

  it('text getSelfRect', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var text = new Konva.Text({
      fontSize: 50,
      y: 50,
      x: 50,
      fill: 'black',
      text: 'text',
    });

    layer.add(text);
    stage.add(layer);

    var rect = text.getSelfRect();

    assert.deepEqual(rect, {
      x: 0,
      y: 0,
      width: text.width(),
      height: 50,
    });
  });

  it('linear gradient', function () {
    // Konva.pixelRatio = 1;
    var stage = addStage();
    var layer = new Konva.Layer();

    var text = new Konva.Text({
      fontSize: 50,
      fillLinearGradientStartPoint: { x: 0, y: 0 },
      fillLinearGradientEndPoint: { x: 300, y: 0 },
      fillLinearGradientColorStops: [0, 'black', 1, 'red'],
      text: 'Text with gradient!!',
      draggable: true,
    });
    layer.add(text);
    stage.add(layer);

    const { canvas, context: ctx } = createCanvasAndContext();

    ctx.fillStyle = 'green';
    ctx.font = 'normal 50px Arial';
    ctx.textBaseline = 'alphabetic';

    var start = { x: 0, y: 0 };
    var end = { x: 300, y: 0 };
    var colorStops = [0, 'black', 1, 'red'];
    var grd = ctx.createLinearGradient(start.x, start.y, end.x, end.y);

    // build color stops
    for (var n = 0; n < colorStops.length; n += 2) {
      grd.addColorStop(colorStops[n] as number, colorStops[n + 1] as string);
    }
    ctx.fillStyle = grd;

    ctx.fillText(text.text(), text.x(), text.y() + getOffsetY(ctx));

    compareLayerAndCanvas(layer, canvas, 200);
  });

  it('linear gradient multiline', function () {
    const oldRatio = Konva.pixelRatio;
    Konva.pixelRatio = 1;
    var stage = addStage();
    var layer = new Konva.Layer();

    var text = new Konva.Text({
      fontSize: 50,
      fillLinearGradientStartPoint: { x: 0, y: 0 },
      fillLinearGradientEndPoint: { x: 0, y: 100 },
      fillLinearGradientColorStops: [0, 'yellow', 1, 'red'],
      text: 'Text with gradient!!\nText with gradient!!',
      draggable: true,
    });
    layer.add(text);
    stage.add(layer);

    const { canvas, context: ctx } = createCanvasAndContext();

    ctx.fillStyle = 'green';
    ctx.font = 'normal 50px Arial';
    ctx.textBaseline = 'alphabetic';

    var start = { x: 0, y: 0 };
    var end = { x: 0, y: 100 };
    var colorStops = [0, 'yellow', 1, 'red'];
    var grd = ctx.createLinearGradient(start.x, start.y, end.x, end.y);

    // build color stops
    for (var n = 0; n < colorStops.length; n += 2) {
      grd.addColorStop(colorStops[n] as number, colorStops[n + 1] as string);
    }
    ctx.fillStyle = grd;

    ctx.fillText('Text with gradient!!', text.x(), text.y() + getOffsetY(ctx));
    ctx.fillText(
      'Text with gradient!!',
      text.x(),
      text.y() + getOffsetY(ctx) + text.fontSize()
    );

    compareLayerAndCanvas(layer, canvas, 200);

    Konva.pixelRatio = oldRatio;
  });

  it('radial gradient', function () {
    const oldRatio = Konva.pixelRatio;
    Konva.pixelRatio = 1;
    var stage = addStage();
    var layer = new Konva.Layer();

    var text = new Konva.Text({
      fontSize: 50,
      y: 0,
      x: 0,
      fillRadialGradientStartPoint: { x: 100, y: 0 },
      fillRadialGradientStartRadius: 0,
      fillRadialGradientEndRadius: 100,
      fillRadialGradientEndPoint: { x: 100, y: 0 },
      fillRadialGradientColorStops: [0, 'yellow', 1, 'red'],
      text: 'Text with gradient!!',
      draggable: true,
    });
    layer.add(text);
    stage.add(layer);

    const { canvas, context: ctx } = createCanvasAndContext();

    ctx.fillStyle = 'green';
    ctx.font = 'normal 50px Arial';
    ctx.textBaseline = 'alphabetic';

    var start = { x: 100, y: 0 };
    var end = { x: 100, y: 0 };
    var colorStops = [0, 'yellow', 1, 'red'];
    var grd = ctx.createRadialGradient(start.x, start.y, 0, end.x, end.y, 100);

    // build color stops
    for (var n = 0; n < colorStops.length; n += 2) {
      grd.addColorStop(colorStops[n] as number, colorStops[n + 1] as string);
    }
    ctx.fillStyle = grd;

    ctx.fillText(text.text(), 0, getOffsetY(ctx));

    Konva.pixelRatio = oldRatio;

    compareLayerAndCanvas(layer, canvas, 100, 30);
  });

  it('text should be centered in line height', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    layer.add(
      new Konva.Rect({
        stroke: 'black',
        width: 100,
        height: 40 * 3,
      })
    );

    var text = new Konva.Text({
      fontSize: 40,
      text: 'Some good text',
      lineHeight: 3,
      draggable: true,
    });
    layer.add(text);
    stage.add(layer);

    if (placesTextLikeBrowser() || Konva.getCanvasBackend() === 'node-canvas') {
      var trace =
        'clearRect(0,0,578,200);save();transform(1,0,0,1,0,0);beginPath();rect(0,0,100,120);closePath();lineWidth=2;strokeStyle=black;stroke();restore();save();transform(1,0,0,1,0,0);font=normal normal 40px Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();fillStyle=black;fillText(Some good text,0,74);restore();restore();';

      assert.equal(layer.getContext().getTrace(), trace);
    } else {
      assert.equal(
        layer.getContext().getTrace(),
        'clearRect(0,0,578,200);save();transform(1,0,0,1,0,0);beginPath();rect(0,0,100,120);closePath();lineWidth=2;strokeStyle=black;stroke();restore();save();transform(1,0,0,1,0,0);font=normal normal 40px Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();fillStyle=black;fillText(Some good text,0,73.867);restore();restore();'
      );
    }
  });

  it('check wrapping', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var text = new Konva.Text({
      fontSize: 40,
      text: 'Hello, this is some good text',
      width: 185,
      draggable: true,
    });
    layer.add(text);
    stage.add(layer);

    var lines = text.textArr;

    // first line should fit "Hello, this"
    // I faced this issue in large app
    // we should draw as much text in one line, as possible
    // so Konva.Text + textarea editing works better
    assert.equal(lines[0].text, 'Hello, this');
  });

  it('check trip when go to new line', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var text = new Konva.Text({
      text: 'Hello, this is some good text',
      fontSize: 30,
    });
    layer.add(text);
    stage.add(layer);

    text.width(245);

    var lines = text.textArr;

    // remove all trimming spaces
    // it also looks better in many cases
    // it will work as text in div
    assert.equal(lines[0].text, 'Hello, this is some');
    assert.equal(lines[1].text, 'good text');

    text.width(261);
    var lines = text.textArr;

    assert.equal(lines[0].text, 'Hello, this is some');
    assert.equal(lines[1].text, 'good text');
    layer.draw();
  });

  it('image gradient for text', function (done) {
    const oldRatio = Konva.pixelRatio;
    Konva.pixelRatio = 1;
    loadImage('darth-vader.jpg', (imageObj) => {
      var stage = addStage();
      var layer = new Konva.Layer();

      var text = new Konva.Text({
        text: 'Hello, this is some good text',
        fontSize: 30,
        fillPatternImage: imageObj,
      });
      layer.add(text);
      stage.add(layer);

      const { canvas, context: ctx } = createCanvasAndContext();

      ctx.fillStyle = 'green';
      ctx.font = 'normal normal 30px Arial';
      ctx.textBaseline = 'alphabetic';

      var grd = ctx.createPattern(imageObj, 'repeat')!;
      ctx.fillStyle = grd;

      ctx.fillText(text.text(), 0, getOffsetY(ctx));

      compareLayerAndCanvas(layer, canvas, 200, 30);
      Konva.pixelRatio = oldRatio;
      done();
    });
  });

  it('image gradient for text with offset', function (done) {
    const oldRatio = Konva.pixelRatio;
    Konva.pixelRatio = 1;
    loadImage('darth-vader.jpg', (imageObj) => {
      var stage = addStage();
      var layer = new Konva.Layer();

      var text = new Konva.Text({
        text: 'Hello, this is some good text',
        fontSize: 30,
        fillPatternImage: imageObj,
        fillPatternOffsetX: 50,
        fillPatternRotation: 0,
      });
      layer.add(text);
      stage.add(layer);

      const { canvas, context: ctx } = createCanvasAndContext();

      ctx.fillStyle = 'green';
      ctx.font = 'normal normal 30px Arial';
      ctx.textBaseline = 'alphabetic';

      var grd = ctx.createPattern(imageObj, 'repeat')!;
      const matrix = new (global as any).DOMMatrix([1, 0, 0, 1, -50, 0]);
      grd.setTransform(matrix);

      ctx.fillStyle = grd;

      ctx.fillText(text.text(), 0, getOffsetY(ctx));

      compareLayerAndCanvas(layer, canvas, 200, 30);
      Konva.pixelRatio = oldRatio;
      done();
    });
  });

  it('image gradient for text with scale', function (done) {
    const oldRatio = Konva.pixelRatio;
    Konva.pixelRatio = 1;
    loadImage('darth-vader.jpg', (imageObj) => {
      var stage = addStage();
      var layer = new Konva.Layer();

      var text = new Konva.Text({
        text: 'Hello, this is some good text',
        fontSize: 30,
        fillPatternImage: imageObj,
        fillPatternScaleX: 0.5,
        fillPatternScaleY: 0.5,
      });
      layer.add(text);
      stage.add(layer);

      const { canvas, context: ctx } = createCanvasAndContext();

      ctx.fillStyle = 'green';
      ctx.font = 'normal normal 30px Arial';
      ctx.textBaseline = 'alphabetic';

      var grd = ctx.createPattern(imageObj, 'repeat')!;
      const matrix = new (global as any).DOMMatrix([0.5, 0, 0, 0.5, 0, 0]);

      grd.setTransform(matrix);

      ctx.fillStyle = grd;

      ctx.fillText(text.text(), 0, getOffsetY(ctx));

      Konva.pixelRatio = oldRatio;
      compareLayerAndCanvas(layer, canvas, 200, 30);

      done();
    });
  });

  it('stripe bad stroke', () => {
    var stage = addStage();
    var layer = new Konva.Layer();

    stage.add(layer);
    var text = new Konva.Text({
      text: 'HELLO WORLD',
      fontFamily: 'Arial',
      fontSize: 80,
      stroke: 'red',
      strokeWidth: 20,
      fillAfterStrokeEnabled: true,
      draggable: true,
    });

    layer.add(text);
    layer.draw();

    if (Konva.getCanvasBackend() === 'node-canvas') {
      var trace =
        'clearRect(0,0,578,200);clearRect(0,0,578,200);save();transform(1,0,0,1,0,0);font=normal normal 80px Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();lineWidth=20;strokeStyle=red;miterLimit=2;strokeText(HELLO WORLD,0,68);fillStyle=black;fillText(HELLO WORLD,0,68);restore();restore();';

      assert.equal(layer.getContext().getTrace(false, true), trace);
    } else {
      var trace =
        'clearRect(0,0,578,200);clearRect(0,0,578,200);save();transform(1,0,0,1,0,0);font=normal normal 80px Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();lineWidth=20;strokeStyle=red;miterLimit=2;strokeText(HELLO WORLD,0,67);fillStyle=black;fillText(HELLO WORLD,0,67);restore();restore();';

      assert.equal(layer.getContext().getTrace(false, true), trace);
    }
  });

  it('sets ltr text direction', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    stage.add(layer);
    var text = new Konva.Text({
      text: 'ltr text',
      direction: 'ltr',
    });

    layer.add(text);
    layer.draw();

    var trace =
      'clearRect(0,0,578,200);clearRect(0,0,578,200);save();transform(1,0,0,1,0,0);direction=ltr;font=normal normal 12px Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();fillStyle=black;fillText(ltr text,0,10);restore();restore();';

    assert.equal(layer.getContext().getTrace(false, true), trace);
  });

  it('sets rtl text direction', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    stage.add(layer);
    var text = new Konva.Text({
      text: 'rtl text',
      direction: 'rtl',
    });

    layer.add(text);
    layer.draw();

    var trace =
      'clearRect(0,0,578,200);clearRect(0,0,578,200);save();transform(1,0,0,1,0,0);direction=rtl;font=normal normal 12px Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();fillStyle=black;fillText(rtl text,0,10);restore();restore();';

    assert.equal(layer.getContext().getTrace(false, true), trace);
  });

  it('sets rtl text direction with letterSpacing', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    stage.add(layer);
    var text = new Konva.Text({
      text: 'rtl text',
      direction: 'rtl',
      letterSpacing: 2,
    });

    layer.add(text);
    layer.draw();

    var trace =
      'clearRect(0,0,578,200);clearRect(0,0,578,200);save();transform(1,0,0,1,0,0);direction=rtl;font=normal normal 12px Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();letterSpacing=2px;fillStyle=black;fillText(rtl text,0,10);restore();restore();';

    assert.equal(layer.getContext().getTrace(false, true), trace);
  });

  it('inherits rtl text direction from the canvas context', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    stage.add(layer);
    // the browser resolves an inherited direction from the page, node-canvas
    // needs it set on the context directly
    layer.getContext().direction = 'rtl';
    var text = new Konva.Text({
      text: 'rtl text',
      letterSpacing: 2,
    });

    layer.add(text);
    layer.draw();

    // inherited rtl must stay in one native run, not be split per character
    var trace =
      'clearRect(0,0,578,200);clearRect(0,0,578,200);save();transform(1,0,0,1,0,0);font=normal normal 12px Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();letterSpacing=2px;fillStyle=black;fillText(rtl text,0,10);restore();restore();';

    assert.equal(layer.getContext().getTrace(false, true), trace);
  });

  it('try fixed render', () => {
    var stage = addStage();
    var layer = new Konva.Layer();

    stage.add(layer);
    var text = new Konva.Text({ text: 'hello', fontSize: 100 });

    layer.add(text);
    layer.draw();

    if (Konva.getCanvasBackend() === 'skia-canvas') {
      const trace =
        'clearRect(0,0,578,200);clearRect(0,0,578,200);save();transform(1,0,0,1,0,0);font=normal normal 100px Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();fillStyle=black;fillText(hello,0,84.668);restore();restore();';
      assert.equal(layer.getContext().getTrace(), trace);
    } else {
      const trace =
        'clearRect(0,0,578,200);clearRect(0,0,578,200);save();transform(1,0,0,1,0,0);font=normal normal 100px Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();fillStyle=black;fillText(hello,0,85);restore();restore();';
      assert.equal(layer.getContext().getTrace(), trace);
    }
  });

  it('charRenderFunc draws per character and can mutate context', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var text = new Konva.Text({
      x: 10,
      y: 10,
      text: 'AB',
      fontSize: 20,
      charRenderFunc: function (props) {
        if (props.index === 1) {
          // shift only the second character
          props.context.translate(0, 10);
        }
      },
    });
    layer.add(text);
    layer.draw();

    var trace = layer.getContext().getTrace();

    if (placesTextLikeBrowser()) {
      assert.equal(
        trace,
        'clearRect(0,0,578,200);clearRect(0,0,578,200);save();transform(1,0,0,1,10,10);font=normal normal 20px Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();save();fillStyle=black;fillText(A,0,17);restore();save();translate(0,10);fillStyle=black;fillText(B,13.34,17);restore();restore();restore();'
      );
    } else if (Konva.getCanvasBackend() === 'node-canvas') {
      assert.equal(
        trace,
        'clearRect(0,0,578,200);clearRect(0,0,578,200);save();transform(1,0,0,1,10,10);font=normal normal 20px Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();save();fillStyle=black;fillText(A,0,17);restore();save();translate(0,10);fillStyle=black;fillText(B,13.34,17);restore();restore();restore();'
      );
    } else {
      assert.equal(
        trace,
        'clearRect(0,0,578,200);clearRect(0,0,578,200);save();transform(1,0,0,1,10,10);font=normal normal 20px Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();save();fillStyle=black;fillText(A,0,16.934);restore();save();translate(0,10);fillStyle=black;fillText(B,13.34,16.934);restore();restore();restore();'
      );
    }
  });

  it('charRenderFunc can change character fill and stroke color', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    var text = new Konva.Text({
      x: 10,
      y: 10,
      text: 'AB',
      fontSize: 40,
      fill: 'black',
      stroke: 'blue',
      charRenderFunc: function (props) {
        if (props.index === 1) {
          props.context.fillStyle = 'red';
          props.context.strokeStyle = 'green';
        }
      },
    });
    layer.add(text);
    layer.draw();

    const colors = new Set(opaqueColors(layer));
    for (const color of ['0,0,0', '0,0,255', '255,0,0', '0,128,0'])
      assert.isTrue(colors.has(color), `draws ${color}`);
  });

  it('text decoration with letterSpacing and lineHeight', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var text = new Konva.Text({
      x: 10,
      y: 10,
      text: 'hello\nworld',
      fontSize: 40,
      fill: 'red',
      letterSpacing: 5,
      lineHeight: 2,
      textDecoration: 'underline line-through',
    });

    layer.add(text);
    stage.add(layer);

    var trace = layer.getContext().getTrace(false, true);
    if (placesTextLikeBrowser()) {
      assert.equal(
        trace,
        'clearRect(0,0,578,200);save();transform(1,0,0,1,10,10);font=normal normal 40px Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();save();beginPath();moveTo(0,64);lineTo(110,64);stroke();restore();fillStyle=red;fillText(h,0,54);fillStyle=red;fillText(e,27,54);fillStyle=red;fillText(l,54,54);fillStyle=red;fillText(l,68,54);fillStyle=red;fillText(o,82,54);save();beginPath();moveTo(0,44);lineTo(110,44);stroke();restore();restore();save();save();beginPath();moveTo(0,144);lineTo(121,144);stroke();restore();fillStyle=red;fillText(w,0,134);fillStyle=red;fillText(o,33,134);fillStyle=red;fillText(r,61,134);fillStyle=red;fillText(l,79,134);fillStyle=red;fillText(d,93,134);save();beginPath();moveTo(0,124);lineTo(121,124);stroke();restore();restore();restore();'
      );
    } else if (Konva.getCanvasBackend() === 'node-canvas') {
      assert.equal(
        trace,
        'clearRect(0,0,578,200);save();transform(1,0,0,1,10,10);font=normal normal 40px Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();save();beginPath();moveTo(0,64);lineTo(110,64);stroke();restore();fillStyle=red;fillText(h,0,54);fillStyle=red;fillText(e,27,54);fillStyle=red;fillText(l,54,54);fillStyle=red;fillText(l,68,54);fillStyle=red;fillText(o,82,54);save();beginPath();moveTo(0,44);lineTo(110,44);stroke();restore();restore();save();save();beginPath();moveTo(0,144);lineTo(121,144);stroke();restore();fillStyle=red;fillText(w,0,134);fillStyle=red;fillText(o,33,134);fillStyle=red;fillText(r,61,134);fillStyle=red;fillText(l,79,134);fillStyle=red;fillText(d,93,134);save();beginPath();moveTo(0,124);lineTo(121,124);stroke();restore();restore();restore();'
      );
    } else {
      assert.equal(
        trace,
        'clearRect(0,0,578,200);save();transform(1,0,0,1,10,10);font=normal normal 40px Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();save();beginPath();moveTo(0,63);lineTo(110,63);stroke();restore();fillStyle=red;fillText(h,0,53);fillStyle=red;fillText(e,27,53);fillStyle=red;fillText(l,54,53);fillStyle=red;fillText(l,68,53);fillStyle=red;fillText(o,82,53);save();beginPath();moveTo(0,43);lineTo(110,43);stroke();restore();restore();save();save();beginPath();moveTo(0,143);lineTo(121,143);stroke();restore();fillStyle=red;fillText(w,0,133);fillStyle=red;fillText(o,33,133);fillStyle=red;fillText(r,61,133);fillStyle=red;fillText(l,79,133);fillStyle=red;fillText(d,93,133);save();beginPath();moveTo(0,123);lineTo(121,123);stroke();restore();restore();restore();'
      );
    }
  });

  it('text with underline offset', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var text = new Konva.Text({
      x: 10,
      y: 10,
      text: 'hello\nworld',
      fontSize: 80,
      fill: 'red',
      textDecoration: 'underline',
      underlineOffset: 16,
    });

    layer.add(text);
    stage.add(layer);

    const trace = layer.getContext().getTrace();

    if (placesTextLikeBrowser()) {
      assert.equal(
        trace,
        'clearRect(0,0,578,200);save();transform(1,0,0,1,10,10);font=normal normal 80px Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();save();beginPath();moveTo(0,83.5);lineTo(169,83.5);stroke();restore();fillStyle=red;fillText(hello,0,67.5);restore();save();save();beginPath();moveTo(0,163.5);lineTo(191,163.5);stroke();restore();fillStyle=red;fillText(world,0,147.5);restore();restore();'
      );
    } else if (Konva.getCanvasBackend() === 'node-canvas') {
      assert.equal(
        trace,
        'clearRect(0,0,578,200);save();transform(1,0,0,1,10,10);font=normal normal 80px Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();save();beginPath();moveTo(0,84);lineTo(169,84);stroke();restore();fillStyle=red;fillText(hello,0,68);restore();save();save();beginPath();moveTo(0,164);lineTo(191,164);stroke();restore();fillStyle=red;fillText(world,0,148);restore();restore();'
      );
    } else {
      assert.equal(
        trace,
        'clearRect(0,0,578,200);save();transform(1,0,0,1,10,10);font=normal normal 80px Arial;textBaseline=alphabetic;textAlign=left;translate(0,0);save();save();beginPath();moveTo(0,83.734);lineTo(169,83.734);stroke();restore();fillStyle=red;fillText(hello,0,67.734);restore();save();save();beginPath();moveTo(0,163.734);lineTo(191,163.734);stroke();restore();fillStyle=red;fillText(world,0,147.734);restore();restore();'
      );
    }
  });

  it('text with shadow and opacity=0 should be fully transparent', function () {
    var stage = addStage();
    var layer = new Konva.Layer();

    var text = new Konva.Text({
      x: 10,
      y: 10,
      text: 'Hello World!',
      fontSize: 50,
      fill: 'black',
      shadowColor: 'black',
      shadowBlur: 10,
      shadowOffsetX: 5,
      shadowOffsetY: 5,
      opacity: 0,
    });

    layer.add(text);
    stage.add(layer);

    // sample a pixel in the middle of where text would be rendered
    var ratio = layer.canvas.pixelRatio;
    var data = layer
      .getContext()
      .getImageData(Math.round(50 * ratio), Math.round(30 * ratio), 1, 1).data;

    // alpha should be 0 (fully transparent)
    assert.equal(
      data[3],
      0,
      'pixel should be fully transparent when opacity is 0'
    );
  });

  it('charRenderFunc index is a running grapheme index across lines', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    stage.add(layer);

    const indexes: number[] = [];
    var text = new Konva.Text({
      text: 'a😀b cd\nef 😀g',
      fontSize: 20,
      width: 60,
      wrap: 'word',
      charRenderFunc: function (props) {
        indexes.push(props.index);
      },
    });
    layer.add(text);
    layer.draw();

    assert.isAbove(text.textArr.length, 2, 'text wraps to several lines');
    const graphemes = text.textArr.reduce(
      (acc, line) => acc + stringToArray(line.text).length,
      0
    );
    assert.deepEqual(
      indexes,
      Array.from({ length: graphemes }, (_, i) => i)
    );
  });

  it('stringToArray keeps flags, ZWJ sequences and combining marks together', function () {
    assert.deepEqual(stringToArray('🇺🇸👨‍👩‍👧👧🏿éa'), ['🇺🇸', '👨‍👩‍👧', '👧🏿', 'é', 'a']);
  });

  it('letterSpacing adds one spacing per grapheme, like the per-character rendering does', function () {
    var text = new Konva.Text({
      text: '🇺🇸🇺🇸',
      fontSize: 30,
      letterSpacing: 10,
    });
    // two flags are four UTF-16 code units but only two drawn glyphs
    assert.equal(text.getTextWidth(), text.measureSize('🇺🇸🇺🇸').width + 2 * 10);
  });

  it('measures without kerning when characters are drawn one by one', function () {
    // node-canvas ignores fontKerning, so only the measurement mode can be
    // checked here; pixel parity is browser-only
    new Konva.Text({ text: 'AVAV', letterSpacing: 1 });
    assert.equal(getDummyContext().fontKerning, 'none');

    new Konva.Text({ text: 'AVAV', align: 'justify' });
    assert.equal(getDummyContext().fontKerning, 'none');

    new Konva.Text({ text: 'AVAV' });
    assert.equal(getDummyContext().fontKerning, 'auto');
  });

  it('wrapping measures a bounded amount of text per line', function () {
    var text = new Konva.Text({
      text: 'lorem ipsum dolor sit amet, consectetur adipiscing elit. '.repeat(
        200
      ),
      width: 300,
      fontSize: 16,
    });
    const total = text.text().length;
    let measured = 0;
    const original = text._getTextWidth;
    text._getTextWidth = function (str) {
      measured += str.length;
      return original.call(this, str);
    };
    text._setTextData();
    assert.isAbove(text.textArr.length, 100, 'text wraps to many lines');
    // every wrapped line should cost a few measurements of about its own
    // length, not of the whole remaining text
    assert.isBelow(measured, total * 60);
  });

  it('per-character rendering does not rebuild text metrics for every glyph', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    var text = new Konva.Text({
      text: 'Hello world, hello Konva',
      fontSize: 30,
      letterSpacing: 2,
    });
    layer.add(text);
    stage.add(layer);

    const calls = countCalls(text, 'measureSize', () => layer.draw());
    // at most one call per pass (scene and hit) for the font ascent
    assert.isAtMost(calls, 2);
  });

  it('text relayout listeners live on the prototype, not on every instance', function () {
    // prime the prototype listener cache of another shape class first
    var rect = new Konva.Rect();
    rect.width(10);

    var text = new Konva.Text({
      text: 'Hello world hello world hello world',
      fontSize: 20,
      width: 500,
    });
    assert.deepEqual(Object.keys(text.eventListeners), []);

    var lines = text.textArr.length;
    text.width(60);
    assert.isAbove(text.textArr.length, lines);

    var height = text.textHeight;
    text.fontSize(40);
    assert.isAbove(text.textHeight, height);
  });

  it('a subclass override of _setTextData is used for relayout', function () {
    class MyText extends Konva.Text {
      relayouts = 0;
      _setTextData() {
        this.relayouts++;
        return super._setTextData();
      }
    }
    var text = new MyText({ text: 'hello' });
    // the field initializer runs after the layout done by the constructor
    text.text('hello world');
    text.fontSize(30);
    assert.equal(text.relayouts, 2);
  });

  it('charRenderFunc isLastInLine is true for the last character of every line', function () {
    var stage = addStage();
    var layer = new Konva.Layer();
    var last: string[] = [];
    var text = new Konva.Text({
      text: 'ab cd',
      width: 30,
      fontSize: 20,
      charRenderFunc: (props) => {
        if (props.isLastInLine) {
          last.push(props.char);
        }
      },
    });
    layer.add(text);
    stage.add(layer);
    assert.equal(text.textArr.length, 2);
    assert.deepEqual(last, ['b', 'd']);
  });
});

describe('Text layout', function () {
  function renderedLines(text) {
    const lines: string[] = [];
    text.charRenderFunc(({ char, lineIndex }) => {
      lines[lineIndex] = (lines[lineIndex] || '') + char;
    });
    text.toCanvas();
    return lines;
  }

  it('a fitting justified line measures its displayed text without outer spaces', function () {
    const text = new Konva.Text({ text: 'AV', width: 200, align: 'justify' });
    const width = text.getTextWidth();
    text.text('  AV  ');
    assert.equal(text.getTextWidth(), width);
  });

  it('fitting paragraphs and empty paragraphs have no ellipsis', function () {
    const text = new Konva.Text({
      text: 'hello\n\nworld',
      width: 300,
      wrap: 'none',
      ellipsis: true,
    });
    try {
      assert.equal(renderedLines(text).join('\n'), 'hello\n\nworld');
    } finally {
      text.destroy();
    }
  });

  // the ends of the underline and of the line-through of every line
  function decorationWidths(config) {
    const stage = addStage();
    const layer = new Konva.Layer();
    stage.add(layer);
    const text = new Konva.Text({
      fontSize: 20,
      fontFamily: 'Arial',
      align: 'justify',
      textDecoration: 'underline line-through',
      ...config,
    });
    layer.add(text);
    layer.draw();
    const widths = layer
      .getContext()
      .getTrace(false, true)
      .split(';')
      .filter((call) => call.startsWith('lineTo('))
      .map((call) => parseFloat(call.slice('lineTo('.length)));
    return {
      widths,
      lines: text.textArr.map((line) => Math.round(line.width)),
    };
  }

  it('decoration of a justified line with one word ends with the word', function () {
    const { widths, lines } = decorationWidths({
      text: 'internationalization of a page',
      width: 180,
    });
    assert.equal(lines.length, 2);
    assert.isBelow(lines[0], 175);
    assert.deepEqual(widths, [lines[0], lines[0], lines[1], lines[1]]);
  });

  it('decoration of a stretched justified line fills the width', function () {
    const { widths, lines } = decorationWidths({
      text: 'one two three four five',
      width: 120,
      padding: 5,
    });
    assert.equal(lines.length, 3);
    assert.deepEqual(widths, [110, 110, 110, 110, lines[2], lines[2]]);
  });

  it('decoration of justified rtl text ends with the text', function () {
    const { widths, lines } = decorationWidths({
      text: 'one two three four five',
      width: 120,
      direction: 'rtl',
    });
    assert.isAbove(lines.length, 1);
    assert.isBelow(lines[0], 119);
    assert.deepEqual(
      widths,
      lines.flatMap((width) => [width, width])
    );
  });

  it('CRLF line endings lay out like LF', function () {
    const lf = new Konva.Text({ text: 'hello world\nfoo', fontSize: 20 });
    const crlf = new Konva.Text({ text: 'hello world\r\nfoo', fontSize: 20 });
    try {
      assert.deepEqual(crlf.textArr, lf.textArr);
      assert.equal(crlf.width(), lf.width());
      assert.equal(crlf.text(), 'hello world\r\nfoo');

      // a line that just fits does not wrap because of the \r
      const fitting = lf.width() + 1;
      lf.width(fitting);
      crlf.width(fitting);
      assert.deepEqual(crlf.textArr, lf.textArr);
      assert.equal(crlf.height(), lf.height());
    } finally {
      lf.destroy();
      crlf.destroy();
    }
  });

  it('ellipsis preserves graphemes and fits the available width', function () {
    for (const sample of [
      '😀'.repeat(12),
      'i'.repeat(80),
      'e\u0301'.repeat(20),
    ]) {
      const text = new Konva.Text({
        text: sample,
        fontSize: 20,
        width: 85,
        wrap: 'none',
        ellipsis: true,
      });
      try {
        const line = renderedLines(text)[0];
        assert.isAtMost(text.measureSize(line).width, text.width());
        assert.equal(line.slice(-1), '…');
        for (const grapheme of stringToArray(line.slice(0, -1))) {
          assert.include(stringToArray(sample), grapheme);
        }
      } finally {
        text.destroy();
      }
    }
  });

  it('auto width includes the ellipsis on the last visible line', function () {
    const text = new Konva.Text({
      text: 'hello\nworld',
      fontSize: 20,
      height: 20,
      ellipsis: true,
    });
    try {
      assert.deepEqual(renderedLines(text), ['hello…']);
      assert.equal(text.width(), text.measureSize('hello…').width);
    } finally {
      text.destroy();
    }
  });

  it('an ellipsis that does not fit leaves an empty line', function () {
    const text = new Konva.Text({
      text: 'iiiiiiiiiiiiiiiiiiii',
      width: 8,
      fontSize: 20,
      wrap: 'none',
      ellipsis: true,
    });
    try {
      assert.deepEqual(renderedLines(text), []);
    } finally {
      text.destroy();
    }
  });

  it('word wrap does not start a line with a dash', function () {
    const text = new Konva.Text({ text: 'a real-time', fontSize: 20 });
    const lines = () => text.textArr.map((line) => line.text);
    try {
      // "a real" fits, the dash after it does not
      text.width(text.measureSize('a real').width + 1);
      assert.deepEqual(lines(), ['a', 'real-', 'time']);
      // a dash that fits still ends its line
      text.width(text.measureSize('a real-').width + 1);
      assert.deepEqual(lines(), ['a real-', 'time']);
      // the line does not break between the dashes of a double dash
      text.text('a real--time');
      assert.deepEqual(lines(), ['a', 'real--', 'time']);
    } finally {
      text.destroy();
    }
  });

  it('word wrap breaks next to Chinese and Japanese characters', function () {
    const text = new Konva.Text({ text: 'Konva 是畫布函式庫', fontSize: 20 });
    const lines = () => text.textArr.map((line) => line.text);
    // wide enough for each sample. CJK glyphs can be narrower than latin ones
    // (placeholder boxes where no CJK font is installed) or wider
    const fit = (...samples: string[]) =>
      text.width(
        Math.max(...samples.map((s) => text.measureSize(s).width)) + 1
      );
    try {
      // the line is filled, not cut at the only space
      fit('Konva 是畫');
      assert.equal(lines()[0], 'Konva 是畫');
      // a latin word next to them stays whole
      text.text('畫布Konva');
      fit('畫布Ko', 'Konva');
      assert.deepEqual(lines(), ['畫布', 'Konva']);
      // a line can end between a latin word and them
      text.text('Konva日。');
      fit('Konva日');
      assert.deepEqual(lines(), ['Konva', '日。']);
      // a line ends after the punctuation that follows a latin word
      text.text('你好，Konva');
      fit('你好，Ko', 'Konva');
      assert.deepEqual(lines(), ['你好，', 'Konva']);
    } finally {
      text.destroy();
    }
  });

  it('word wrap keeps punctuation with Chinese and Japanese text', function () {
    const text = new Konva.Text({ fontSize: 20 });
    const firstLine = () => text.textArr[0].text;
    try {
      // closing punctuation and iteration marks like 々 do not start a line
      for (const mark of [
        '，',
        '。',
        '！',
        '）',
        '」',
        '”',
        ',',
        '——',
        '…',
        '々',
        'ゝ',
        '％',
        '｡',
      ]) {
        text.text('你好' + mark + '世界');
        text.width(text.measureSize('你好').width + 1);
        assert.equal(firstLine(), '你', 'before ' + mark);
      }
      // opening punctuation does not end a line
      for (const mark of ['（', '「', '“', '(']) {
        text.text('你好' + mark + '世界');
        text.width(text.measureSize('你好' + mark).width + 1);
        assert.equal(firstLine(), '你好', 'after ' + mark);
      }
      // text without any break opportunity is still cut where it stops fitting
      text.text('！！！！');
      text.width(text.measureSize('！！').width + 1);
      assert.deepEqual(
        text.textArr.map((line) => line.text),
        ['！！', '！！']
      );
    } finally {
      text.destroy();
    }
  });

  it('word wrap still breaks Korean text only at spaces', function () {
    const text = new Konva.Text({
      text: '안녕하세요 세계입니다',
      fontSize: 20,
    });
    try {
      text.width(text.measureSize('안녕하세요 세계').width + 1);
      assert.deepEqual(
        text.textArr.map((line) => line.text),
        ['안녕하세요', '세계입니다']
      );
    } finally {
      text.destroy();
    }
  });

  it('word wrap breaks at a soft hyphen and a zero-width space', function () {
    const text = new Konva.Text({ text: 'Donau\u00ADdampf', fontSize: 20 });
    const lines = () => text.textArr.map((line) => line.text);
    try {
      // a line that ends at a soft hyphen shows a dash
      text.width(text.measureSize('Donau-').width + 1);
      assert.deepEqual(lines(), ['Donau-', 'dampf']);
      // the dash must fit too, else the word breaks by character
      text.width(text.measureSize('Donau').width + 1);
      assert.equal(lines()[0].indexOf('-'), -1);
      // a soft hyphen that is not at a line end stays invisible
      text.width(1000);
      assert.deepEqual(lines(), ['Donau\u00ADdampf']);
      // a zero-width space is a break opportunity that never shows
      text.text('Donau\u200Bdampf');
      text.width(text.measureSize('Donau').width + 1);
      assert.deepEqual(lines(), ['Donau\u200B', 'dampf']);
    } finally {
      text.destroy();
    }
  });

  it('Label follows text spacing and wrapping changes', function () {
    const label = new Konva.Label();
    const tag = new Konva.Tag();
    const text = new Konva.Text({ text: 'hello world', width: 45 });
    label.add(tag, text);
    try {
      text.letterSpacing(5);
      assert.deepEqual(tag.size(), text.size());
      text.wrap('none');
      assert.deepEqual(tag.size(), text.size());
    } finally {
      label.destroy();
    }
  });

  it('Transformer follows font changes that change text bounds', function () {
    const stage = addStage();
    const layer = new Konva.Layer();
    stage.add(layer);
    const text = new Konva.Text({ text: 'Hello world', fontSize: 20 });
    const tr = new Konva.Transformer({ nodes: [text] });
    layer.add(text, tr);
    text.fontStyle('bold');
    assert.equal(tr.width(), text.width());
    assert.equal(tr.findOne('.top-right')!.x(), text.width());
  });
  it('Transformer follows decoration changes that change text bounds', function () {
    const stage = addStage();
    const layer = new Konva.Layer();
    stage.add(layer);
    const text = new Konva.Text({ text: 'Hello world', fontSize: 40 });
    const tr = new Konva.Transformer({ nodes: [text] });
    layer.add(text, tr);
    text.textDecoration('underline');
    assert.equal(tr.height(), text.getSelfRect().height);
    text.underlineOffset(30);
    assert.equal(tr.height(), text.getSelfRect().height);
  });
  it('charRenderFunc can paint black over a colored fill', function () {
    const text = new Konva.Text({
      text: 'X',
      fontSize: 40,
      fill: 'red',
      charRenderFunc: ({ context }) => {
        context.fillStyle = 'black';
      },
    });
    try {
      const canvas = text.toCanvas();
      const pixels = canvas
        .getContext('2d')!
        .getImageData(0, 0, canvas.width, canvas.height).data;
      assert.isTrue(
        pixels.some((value, index) => index % 4 === 3 && value === 255)
      );
      for (let i = 0; i < pixels.length; i += 4) {
        assert.equal(pixels[i], 0, 'every drawn pixel is black');
      }
    } finally {
      text.destroy();
    }
  });

  it('charRenderFunc can paint a black stroke over a colored stroke', function () {
    const text = new Konva.Text({
      text: 'X',
      fontSize: 40,
      fillEnabled: false,
      stroke: 'red',
      strokeWidth: 2,
      charRenderFunc: ({ context }) => {
        context.strokeStyle = 'black';
      },
    });
    try {
      const canvas = text.toCanvas();
      const pixels = canvas
        .getContext('2d')!
        .getImageData(0, 0, canvas.width, canvas.height).data;
      assert.isTrue(
        pixels.some((value, index) => index % 4 === 3 && value === 255)
      );
      for (let i = 0; i < pixels.length; i += 4) assert.equal(pixels[i], 0);
    } finally {
      text.destroy();
    }
  });

  for (const gradient of [false, true]) {
    it(`character callbacks preserve ${gradient ? 'gradient' : 'solid'} fills through balanced save/restore`, function () {
      // Node backends do not reliably restore gradient style getters.
      // Konva delegates canvas state to the backend; verify this on the web.
      if (gradient && !isBrowser) this.skip();
      const text = new Konva.Text({
        text: 'X',
        fontSize: 40,
        fill: 'red',
        ...(gradient
          ? {
              fillPriority: 'linear-gradient',
              fillLinearGradientStartPoint: { x: 0, y: 0 },
              fillLinearGradientEndPoint: { x: 30, y: 0 },
              fillLinearGradientColorStops: [0, 'red', 1, 'blue'],
            }
          : {}),
      });
      try {
        const before = text.toCanvas();
        text.charRenderFunc(({ context }) => {
          context.save();
          context.fillStyle = 'black';
          context.restore();
        });
        const after = text.toCanvas();
        assert.deepEqual(
          after.getContext('2d')!.getImageData(0, 0, after.width, after.height)
            .data,
          before
            .getContext('2d')!
            .getImageData(0, 0, before.width, before.height).data
        );
      } finally {
        text.destroy();
      }
    });
  }
});
