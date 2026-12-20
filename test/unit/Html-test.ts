import { assert } from 'chai';

import { addStage, Konva, isNode, isBrowser, nextFrame } from './test-utils.ts';
import '../../src/shapes/Html.ts';
import type { Layer } from '../../src/Layer.ts';

// Konva.Html needs the HTML-in-Canvas API, Chrome 157+. Without it only the
// first test runs. `npm run test:browser` uses the Chrome of .puppeteerrc.cjs.
const supported =
  isBrowser &&
  'drawElementImage' in CanvasRenderingContext2D.prototype &&
  'requestPaint' in HTMLCanvasElement.prototype &&
  'updateElementGeometry' in HTMLCanvasElement.prototype;

// a block of the given color, 50px high
function makeElement(color: string, html = '') {
  const element = document.createElement('div');
  element.style.background = color;
  element.innerHTML = '<div style="height: 50px">' + html + '</div>';
  return element;
}

// The browser paints nothing for an element far outside the viewport, and
// the test report above the stages is long. So the stage is scrolled to.
function addVisibleStage() {
  const stage = addStage();
  stage.content.scrollIntoView();
  return stage;
}

// A paint makes the source available to export. The layer redraw follows.
async function nextPaint(node: Konva.Html) {
  await node.ready();
  await nextFrame();
}

// the color of the layer at a stage position, as 'r,g,b,a'
function pixel(layer: Layer, x: number, y: number) {
  const ratio = layer.getCanvas().getPixelRatio();
  return Array.from(
    layer.getContext().getImageData(x * ratio, y * ratio, 1, 1).data
  ).join(',');
}

const RED = '255,0,0,255';
const EMPTY = '0,0,0,0';

describe('Html', function () {
  it('does not paint or intercept hits without the HTML-in-Canvas API', async function () {
    if (supported) {
      return this.skip();
    }
    const stage = addStage();
    const layer = new Konva.Layer();
    stage.add(layer);
    const element = isNode
      ? ({ style: {} } as HTMLElement)
      : makeElement('blue');
    const behind = new Konva.Rect({ width: 100, height: 100, fill: 'red' });
    layer.add(behind);
    const html = new Konva.Html({
      x: 10,
      y: 10,
      width: 100,
      height: 50,
      fill: 'lime',
      element,
    });
    layer.add(html);

    layer.draw();
    stage.toCanvas();
    layer.draw();

    assert.equal(pixel(layer, 20, 20), RED);
    assert.equal(stage.getIntersection({ x: 20, y: 20 }), behind);
    const result = await html.ready().catch((error) => error);
    assert.instanceOf(result, Error);
  });

  describe('with the HTML-in-Canvas API', function () {
    before(function () {
      if (!supported) {
        this.skip();
      }
    });

    it('draws the element in the order and with the transform of the node', async function () {
      const stage = addVisibleStage();
      const layer = new Konva.Layer();
      stage.add(layer);

      const element = makeElement('red');
      const html = new Konva.Html({
        x: 20,
        y: 20,
        width: 100,
        scaleX: 2,
        scaleY: 2,
        element,
      });
      layer.add(new Konva.Rect({ width: 300, height: 150, fill: 'blue' }));
      layer.add(html);
      layer.add(
        new Konva.Rect({ x: 150, y: 60, width: 200, height: 20, fill: 'lime' })
      );
      await nextPaint(html);

      // 100x50 at scale 2 covers 20..220 x 20..120
      assert.equal(pixel(layer, 25, 25), RED);
      assert.equal(pixel(layer, 215, 115), RED);
      assert.equal(pixel(layer, 225, 125), '0,0,255,255', 'rect below');
      assert.equal(pixel(layer, 200, 70), '0,255,0,255', 'rect above');
      // the element lives inside the stage
      assert.equal(stage.content.contains(element), true);
    });

    it('has the size of the element, and follows its changes', async function () {
      const stage = addVisibleStage();
      const layer = new Konva.Layer();
      stage.add(layer);

      const element = makeElement('red');
      const html = new Konva.Html({ x: 20, y: 20, width: 120, element });
      const group = new Konva.Group();
      group.add(html);
      layer.add(group);
      const tr = new Konva.Transformer({ nodes: [html] });
      const groupTr = new Konva.Transformer({ nodes: [group] });
      layer.add(tr, groupTr);
      await nextPaint(html);

      assert.equal(element.offsetWidth, 120, 'width sets the CSS width');
      assert.equal(html.width(), 120);
      assert.equal(html.height(), 50, 'height comes from the layout');
      assert.equal(tr.height(), 50);

      let changes = 0;
      html.on('heightChange', () => changes++);
      (element.firstChild as HTMLElement).style.height = '80px';
      await nextPaint(html);

      assert.equal(html.height(), 80);
      assert.equal(changes, 1);
      assert.equal(tr.height(), 80, 'transformer follows');
      assert.equal(groupTr.height(), 80, 'also on a parent');
      assert.equal(pixel(layer, 30, 95), RED, 'the new part is drawn');

      html.width(60);
      html.height(30);
      await nextPaint(html);
      assert.equal(element.offsetWidth, 60);
      assert.equal(element.offsetHeight, 30);
      assert.equal(pixel(layer, 30, 60), EMPTY);

      html.height(undefined);
      await nextPaint(html);
      html.setAttrs({ width: 100, element: undefined });
      assert.equal(tr.height(), 0);
      assert.equal(groupTr.height(), 0);
    });

    it('keeps the CSS size of the element when it has no size attrs', async function () {
      const stage = addVisibleStage();
      const layer = new Konva.Layer();
      stage.add(layer);

      const element = makeElement('red', 'text');
      element.style.width = '80px';
      const html = new Konva.Html({ x: 20, y: 20, element });
      layer.add(html);
      await nextPaint(html);
      assert.equal(html.width(), 80);
      assert.equal(pixel(layer, 95, 30), RED);
      assert.equal(pixel(layer, 105, 30), EMPTY);

      element.style.setProperty('width', '96px', 'important');
      await nextPaint(html);
      assert.equal(html.width(), 96);
      assert.equal(element.offsetWidth, 96);
      html.width(120);
      await nextPaint(html);
      assert.equal(element.offsetWidth, 120);

      // Releasing an explicit width restores the element's CSS sizing.
      html.width(undefined);
      await nextPaint(html);
      assert.equal(html.width(), 96);
      assert.equal(element.style.getPropertyPriority('width'), 'important');
    });

    it('waits for edits made during a layout change before exporting', async function () {
      const stage = addVisibleStage();
      const layer = new Konva.Layer();
      stage.add(layer);
      const element = makeElement('red');
      const html = new Konva.Html({ element, width: 100 });
      let exported: Promise<HTMLCanvasElement>;
      html.on('heightChange', () => {
        element.style.background = 'lime';
        exported = html.ready().then(() => stage.toCanvas());
      });
      layer.add(html);
      await html.ready();
      const context = (await exported!).getContext('2d')!;
      assert.deepEqual(
        [...context.getImageData(20, 20, 1, 1).data],
        [0, 255, 0, 255]
      );
    });

    it('waits for elements swapped in the current update batch', async function () {
      const stage = addVisibleStage();
      const layer = new Konva.Layer();
      stage.add(layer);
      const red = makeElement('red');
      const blue = makeElement('blue');
      const first = new Konva.Html({ element: blue, width: 100 });
      const second = new Konva.Html({ element: red, x: 100, width: 100 });
      layer.add(first, second);
      await Promise.all([first.ready(), second.ready()]);
      const finish = Konva.beginUpdateBatch();
      let painted: Promise<void>[];
      try {
        first.element(undefined);
        second.element(blue);
        first.element(red);
        painted = [first.ready(), second.ready()];
      } finally {
        finish();
      }
      await Promise.all(painted);
      layer.draw();
      assert.equal(pixel(layer, 20, 20), RED);
      assert.equal(pixel(layer, 120, 20), '0,0,255,255');
    });

    it('keeps size and input changes when a batch restores the original element', async function () {
      const stage = addVisibleStage();
      const layer = new Konva.Layer();
      stage.add(layer);
      const element = makeElement('red');
      const html = new Konva.Html({ element, width: 120, interactive: true });
      layer.add(html);
      await nextPaint(html);
      const { left, top } = stage.content.getBoundingClientRect();
      const exposed = () =>
        element.contains(document.elementFromPoint(left + 30, top + 20));
      assert.isTrue(exposed());
      const finish = Konva.beginUpdateBatch();
      try {
        html.element(makeElement('blue'));
        html.width(75);
        html.interactive(false);
        html.element(element);
      } finally {
        finish();
      }
      await nextPaint(html);
      assert.equal(element.offsetWidth, 75);
      assert.isFalse(exposed());
    });

    it('resets auto size on an attached Transformer when a batch removes the node', async function () {
      const stage = addVisibleStage();
      const layer = new Konva.Layer();
      stage.add(layer);
      const html = new Konva.Html({ element: makeElement('red'), width: 100 });
      const tr = new Konva.Transformer({ nodes: [html] });
      layer.add(html, tr);
      await nextPaint(html);
      assert.equal(tr.height(), 50);
      const finish = Konva.beginUpdateBatch();
      try {
        html.width(75);
        html.remove();
      } finally {
        finish();
      }
      assert.equal(tr.height(), 0);
      html.destroy();
    });

    it('rejects an unavailable paint and recovers when visible again', async function () {
      const stage = addVisibleStage();
      const layer = new Konva.Layer();
      stage.add(layer);
      const element = makeElement('red');
      const html = new Konva.Html({ element, width: 100 });
      layer.add(html);
      await nextPaint(html);

      element.style.display = 'none';
      assert.instanceOf(await html.ready().catch((e) => e), Error);
      stage.toCanvas({ pixelRatio: 2 });
      layer.draw();
      assert.isNull(stage.getIntersection({ x: 20, y: 20 }));
      element.style.display = '';
      await nextPaint(html);
      assert.equal(pixel(layer, 20, 20), RED);

      let pending: Promise<void>;
      html.on('widthChange', () => {
        pending = html.ready();
      });
      html.setAttrs({ width: 200 });
      html.element(makeElement('lime'));
      assert.instanceOf(await pending!.catch((e) => e), Error);
      await nextPaint(html);
      assert.equal(pixel(layer, 20, 20), '0,255,0,255');
    });

    it('settles a pending export when the stage leaves the document', async function () {
      const stage = addVisibleStage();
      const layer = new Konva.Layer();
      stage.add(layer);
      const html = new Konva.Html({ element: makeElement('red'), width: 100 });
      layer.add(html);
      const pending = html.ready();
      stage.container().remove();
      assert.instanceOf(await pending.catch((e) => e), Error);
    });

    it('clones the element with the node', async function () {
      const stage = addVisibleStage();
      const layer = new Konva.Layer();
      stage.add(layer);

      const html = new Konva.Html({
        x: 20,
        y: 20,
        width: 100,
        element: makeElement('red'),
      });
      html.element()!.style.setProperty('width', '75px', 'important');
      layer.add(html);
      await nextPaint(html);
      const clone = html.clone({ x: 200 });
      layer.add(clone);
      clone.width(undefined);
      await nextPaint(clone);
      assert.equal(clone.width(), 75, 'clone restores the original CSS width');
      assert.equal(
        clone.element()!.style.getPropertyPriority('width'),
        'important'
      );
      assert.equal(html.width(), 100);
      assert.notEqual(clone.element(), html.element());
      assert.equal(pixel(layer, 30, 30), RED);
      assert.equal(pixel(layer, 210, 30), RED);

      // the clone does not depend on the element of the original
      html.destroy();
      layer.draw();
      assert.equal(pixel(layer, 30, 30), EMPTY);
      assert.equal(pixel(layer, 210, 30), RED);
    });

    it('clones the original CSS during a batched removal', async function () {
      const stage = addVisibleStage();
      const layer = new Konva.Layer();
      stage.add(layer);
      const element = makeElement('red');
      element.style.setProperty('width', '70px', 'important');
      const html = new Konva.Html({ element, width: 110 });
      layer.add(html);
      const finish = Konva.beginUpdateBatch();
      let clone: Konva.Html;
      try {
        html.remove();
        clone = html.clone({ width: undefined });
      } finally {
        finish();
      }
      html.destroy();
      layer.add(clone);
      await nextPaint(clone);
      assert.equal(clone.width(), 70);
      clone.destroy();
      assert.isFalse(clone.element()!.hasAttribute('drawable'));
      assert.equal(
        clone.element()!.style.getPropertyPriority('width'),
        'important'
      );
    });

    it('redraws only its own layer when the element changes', async function () {
      const stage = addVisibleStage();
      const layer = new Konva.Layer();
      const otherLayer = new Konva.Layer();
      stage.add(layer, otherLayer);

      const element = makeElement('red');
      const html = new Konva.Html({ x: 20, y: 20, width: 100, element });
      layer.add(html);
      otherLayer.add(new Konva.Rect({ width: 10, height: 10, fill: 'blue' }));
      await nextPaint(html);
      assert.equal(pixel(layer, 30, 30), RED);

      let otherDraws = 0;
      otherLayer.on('draw', () => otherDraws++);
      element.style.background = 'lime';
      await nextPaint(html);

      assert.equal(pixel(layer, 30, 30), '0,255,0,255');
      assert.equal(otherDraws, 0);
    });

    it('places the element where the node is drawn', async function () {
      const stage = addVisibleStage();
      const layer = new Konva.Layer();
      stage.add(layer);

      const outer = new Konva.Group({ x: 150, y: 20, rotation: 20 });
      const inner = new Konva.Group({ x: 10, y: 10, scaleX: 1.5, scaleY: 2 });
      const element = makeElement('red');
      const html = new Konva.Html({ x: 5, y: 5, width: 100, element });
      inner.add(html);
      outer.add(inner);
      layer.add(outer);
      await nextPaint(html);

      const check = () => {
        const content = stage.content.getBoundingClientRect();
        const dom = element.getBoundingClientRect();
        const rect = html.getClientRect();
        assert.closeTo(dom.left - content.left, rect.x, 0.5);
        assert.closeTo(dom.top - content.top, rect.y, 0.5);
        assert.closeTo(dom.width, rect.width, 0.5);
        assert.closeTo(dom.height, rect.height, 0.5);
      };
      check();

      // a parent moves the element too
      outer.x(200);
      outer.rotation(-10);
      layer.draw();
      check();
    });

    it('applies opacity once across the HTML, fill and stroke', async function () {
      const stage = addVisibleStage();
      const layer = new Konva.Layer();
      stage.add(layer);
      const element = makeElement('transparent');
      (element.firstChild as HTMLElement).style.cssText =
        'height:50px;width:50px;background:red';
      const html = new Konva.Html({
        x: 10,
        y: 10,
        width: 100,
        element,
        fill: 'blue',
        opacity: 0.5,
      });
      layer.add(html);
      await nextPaint(html);
      assert.equal(pixel(layer, 30, 30), '255,0,0,128');
      assert.equal(pixel(layer, 80, 30), '0,0,255,128');
      html.fill('lime');
      layer.draw();
      assert.equal(pixel(layer, 80, 30), '0,255,0,128');
      html.fill(undefined);
      html.stroke('blue').strokeWidth(12);
      layer.draw();
      assert.equal(pixel(layer, 13, 30), '255,0,0,128');
      assert.equal(pixel(layer, 80, 30), EMPTY);
    });

    it('casts a shadow from an offscreen background and respects the stroke shadow setting', async function () {
      const stage = addVisibleStage();
      const layer = new Konva.Layer();
      stage.add(layer);
      const html = new Konva.Html({
        x: -110,
        y: 10,
        width: 100,
        element: makeElement('red'),
        fill: 'blue',
        shadowColor: 'lime',
        shadowOffsetX: 160,
      });
      layer.add(html);
      await nextPaint(html);
      assert.equal(pixel(layer, 75, 30), '0,255,0,255');
      html.opacity(0.5);
      layer.draw();
      assert.equal(pixel(layer, 75, 30), '0,255,0,128');
      html
        .x(10)
        .opacity(1)
        .stroke('blue')
        .strokeWidth(20)
        .shadowForStrokeEnabled(false);
      layer.draw();
      assert.equal(pixel(layer, 165, 30), EMPTY);
      assert.equal(pixel(layer, 175, 30), '0,255,0,255');
    });

    it('is exported, cached and filtered like other shapes', async function () {
      const stage = addVisibleStage();
      const layer = new Konva.Layer();
      stage.add(layer);

      const group = new Konva.Group({ x: 20, y: 20 });
      const html = new Konva.Html({ width: 100, element: makeElement('blue') });
      group.add(html);
      layer.add(group);
      await html.ready();
      html.element()!.style.background = 'red';
      await html.ready();

      const exported = stage.toCanvas({ pixelRatio: 2 });
      const data = exported.getContext('2d')!.getImageData(100, 100, 1, 1).data;
      assert.equal(Array.from(data).join(','), RED);

      group.cache();
      group.filters([Konva.Filters.Invert]);
      layer.draw();
      assert.equal(pixel(layer, 50, 50), '0,255,255,255');
    });

    it('gives input to an interactive element only where its node is on top', async function () {
      const stage = addVisibleStage();
      const layer = new Konva.Layer();
      stage.add(layer);

      const element = makeElement('red', '<input />');
      const html = new Konva.Html({ x: 20, y: 20, width: 200, element });
      layer.add(html);
      const cover = new Konva.Rect({
        x: 150,
        y: 20,
        width: 100,
        height: 50,
        fill: 'blue',
      });
      layer.add(cover);
      await nextPaint(html);

      // what a real click at the stage position would land on
      const isTarget = (x: number, y: number) => {
        const content = stage.content.getBoundingClientRect();
        const target = document.elementFromPoint(
          content.left + x,
          content.top + y
        );
        return element.contains(target);
      };
      assert.isFalse(isTarget(40, 40));
      html.interactive(true);
      assert.isTrue(isTarget(40, 40));
      assert.isFalse(isTarget(170, 40));

      // The pointer never moves. A draw must update native targeting before
      // the next click, even when only another layer changes.
      cover.moveToBottom();
      layer.draw();
      assert.isTrue(isTarget(170, 40));
      const overlay = new Konva.Layer();
      stage.add(overlay);
      cover.moveTo(overlay);
      overlay.draw();
      assert.isFalse(isTarget(170, 40));
      overlay.remove();
      overlay.destroy();
      assert.isTrue(isTarget(170, 40));
      html.hide();
      layer.draw();
      assert.isFalse(isTarget(40, 40));
      html.show();
      layer.draw();
      assert.isTrue(isTarget(40, 40));
      html.interactive(false);
      assert.isFalse(isTarget(40, 40));
    });

    it('keeps native clicks separate and finishes a press that crossed from the scene', async function () {
      const stage = addVisibleStage();
      const layer = new Konva.Layer();
      stage.add(layer);
      const rect = new Konva.Rect({ width: 50, height: 50, fill: 'red' });
      const element = makeElement('blue', '<button>Save</button>');
      const button = element.querySelector('button')!;
      const html = new Konva.Html({
        x: 50,
        element,
        width: 120,
        interactive: true,
      });
      layer.add(rect, html);
      await nextPaint(html);
      const events: string[] = [];
      rect.on('mouseleave', () => events.push('leave'));
      layer.on('mousedown mouseup click', (e) => events.push(e.type));
      button.onclick = () => events.push('save');
      function mouse(x: number, type: string) {
        const { top, left } = stage.content.getBoundingClientRect();
        const clientX = left + x,
          clientY = top + 10;
        document
          .elementFromPoint(clientX, clientY)!
          .dispatchEvent(
            new MouseEvent(type, { bubbles: true, clientX, clientY })
          );
      }
      mouse(65, 'mousedown');
      mouse(65, 'mouseup');
      mouse(65, 'click');
      assert.deepEqual(events, ['save']);
      events.length = 0;
      mouse(20, 'mousemove');
      mouse(20, 'mousedown');
      mouse(65, 'mousemove');
      mouse(65, 'mouseup');
      assert.deepEqual(events, ['mousedown', 'leave', 'mouseup']);
      events.length = 0;
      mouse(65, 'mousedown');
      mouse(20, 'mouseup');
      assert.deepEqual(events, []);
    });

    it('routes overlapping elements through a group clip in scene order', async function () {
      const stage = addVisibleStage();
      const layer = new Konva.Layer();
      stage.add(layer);
      const bottom = new Konva.Html({
        element: makeElement('red'),
        width: 140,
        interactive: true,
      });
      const top = new Konva.Html({
        element: makeElement('blue'),
        width: 140,
        interactive: true,
      });
      const clipped = new Konva.Group({
        clipFunc(ctx) {
          ctx.arc(80, 25, 20, 0, Math.PI * 2);
        },
      });
      clipped.add(top);
      layer.add(bottom, clipped);
      await Promise.all([nextPaint(top), nextPaint(bottom)]);
      const rect = stage.content.getBoundingClientRect();
      const target = (x: number) =>
        document.elementFromPoint(rect.left + x, rect.top + 25);
      assert.isTrue(bottom.element()!.contains(target(20)));
      assert.isTrue(top.element()!.contains(target(80)));
      bottom.moveToTop();
      layer.draw();
      assert.isTrue(bottom.element()!.contains(target(80)));
    });

    it('keeps controls and covers aligned across different hit canvas ratios', async function () {
      const stage = addVisibleStage();
      const layer = new Konva.Layer(),
        overlay = new Konva.Layer();
      stage.add(layer, overlay);
      layer.getHitCanvas().setPixelRatio(0.5);
      overlay.getHitCanvas().setPixelRatio(2);
      const element = makeElement('red');
      const html = new Konva.Html({
        element,
        x: 24,
        y: 12,
        width: 200,
        height: 100,
        interactive: true,
      });
      layer.add(html);
      overlay.add(
        new Konva.Rect({ x: 100, y: 36, width: 50, height: 40, fill: 'blue' })
      );
      await nextPaint(html);
      const { left, top } = stage.content.getBoundingClientRect();
      const exposed = (x: number, y: number) =>
        element.contains(document.elementFromPoint(left + x, top + y));
      assert.isTrue(exposed(178, 80));
      assert.isFalse(exposed(120, 60));
      assert.isTrue(exposed(120, 90));
      assert.isFalse(exposed(100, 60), 'left edge belongs to the cover');
      assert.isFalse(exposed(120, 36), 'top edge belongs to the cover');
      assert.isTrue(exposed(150, 60), 'right edge belongs to the control');
      assert.isTrue(exposed(120, 76), 'bottom edge belongs to the control');
      layer.getHitCanvas().setPixelRatio(2);
      overlay.getHitCanvas().setPixelRatio(0.5);
      stage.draw();
      assert.isFalse(exposed(120, 61.25));
    });

    it('uses the same side of a thin diagonal as Konva hit testing', async function () {
      const stage = addVisibleStage();
      const layer = new Konva.Layer(),
        overlay = new Konva.Layer();
      stage.add(layer, overlay);
      const element = makeElement('blue');
      const html = new Konva.Html({
        element,
        width: 200,
        height: 80,
        interactive: true,
      });
      layer.add(html);
      overlay.add(
        new Konva.Line({
          points: [0, 0, 200, 80],
          stroke: 'red',
          strokeWidth: 1,
          hitStrokeWidth: 1,
        })
      );
      await nextPaint(html);
      const { left, top } = stage.content.getBoundingClientRect();
      for (let y = 17; y < 23; y++) {
        const target = document.elementFromPoint(left + 50.5, top + y + 0.5);
        assert.equal(
          element.contains(target),
          stage.getIntersection({ x: 50, y }) === html,
          'row ' + y
        );
      }
    });

    it('allows native selection of ordinary HTML text', async function () {
      const stage = addVisibleStage();
      const layer = new Konva.Layer();
      stage.add(layer);
      const element = makeElement('red', 'Select me');
      const html = new Konva.Html({ element, width: 120, interactive: true });
      layer.add(html);
      await nextPaint(html);
      const selection = window.getSelection()!;
      selection.selectAllChildren(element);
      const selected = selection.toString();
      selection.removeAllRanges();
      assert.equal(selected, 'Select me');
    });

    it('only exposes live controls to browser focus', async function () {
      const stage = addVisibleStage();
      const layer = new Konva.Layer();
      stage.add(layer);
      const element = makeElement('red', '<input />');
      const field = element.querySelector('input')!;
      const html = new Konva.Html({ element, width: 100 });
      const group = new Konva.Group();
      group.add(html);
      layer.add(group);
      await nextPaint(html);
      function canFocus() {
        field.focus();
        return document.activeElement === field;
      }
      assert.isFalse(canFocus());
      html.interactive(true);
      assert.isTrue(canFocus());
      // A partial clip only limits the pointer. Focus follows the DOM
      // until the entire HTML node is covered.
      const cover = new Konva.Rect({ width: 50, height: 50, fill: 'blue' });
      layer.add(cover);
      layer.draw();
      field.blur();
      assert.isTrue(canFocus());
      cover.width(100);
      layer.draw();
      field.blur();
      assert.isFalse(canFocus());
      cover.destroy();
      group.listening(false);
      layer.draw();
      field.blur();
      assert.isFalse(canFocus());
      group.listening(true);
      group.cache();
      layer.draw();
      assert.isFalse(canFocus());
      group.clearCache();
      layer.draw();
      assert.isTrue(canFocus());
      group.remove();
      assert.isFalse(element.isConnected);
      assert.isFalse(canFocus());
      group.destroy();
    });

    it('keeps the focused control mounted when moving a group between layers', async function () {
      const stage = addVisibleStage();
      const layer = new Konva.Layer();
      const front = new Konva.Layer();
      stage.add(layer, front);
      const group = new Konva.Group();
      const element = makeElement('red', '<input>');
      const field = element.querySelector('input')!;
      const html = new Konva.Html({ element, width: 120, interactive: true });
      group.add(html);
      layer.add(group);
      await nextPaint(html);
      field.focus();
      group.moveTo(front);
      stage.draw();
      assert.equal(pixel(front, 20, 40), RED);
      assert.strictEqual(document.activeElement, field);
    });

    it('keeps additions made by a disconnect callback while clearing the layer', function () {
      const stage = addVisibleStage();
      const layer = new Konva.Layer();
      stage.add(layer);
      const replacement = new Konva.Rect();
      customElements.define(
        'konva-replace-on-disconnect',
        class extends HTMLElement {
          disconnectedCallback() {
            layer.add(replacement);
          }
        }
      );
      const element = document.createElement('konva-replace-on-disconnect');
      layer.add(new Konva.Html({ element }));
      layer.destroyChildren();
      assert.deepEqual(layer.getChildren(), [replacement]);
    });

    it('keeps siblings mounted correctly when callbacks remove a node during a group change', function () {
      const stage = addVisibleStage();
      const layer = new Konva.Layer();
      stage.add(layer);
      const group = new Konva.Group();
      const html = new Konva.Html();
      const sibling = makeElement('blue');
      let onConnect = true;
      customElements.define(
        'konva-unmount-on-connect',
        class extends HTMLElement {
          connectedCallback() {
            if (onConnect) html.remove();
          }
          disconnectedCallback() {
            if (!onConnect) html.remove();
          }
        }
      );
      const element = document.createElement('konva-unmount-on-connect');
      html.element(element);
      group.add(html, new Konva.Html({ element: sibling }));
      layer.add(group);
      assert.isNull(element.parentNode);
      assert.isTrue(sibling.isConnected);
      onConnect = false;
      group.add(html);
      html.moveToBottom();
      group.remove();
      assert.isFalse(sibling.isConnected);
      group.destroy();
      html.destroy();
    });

    it('applies connection-time changes to the replacement element only', async function () {
      const stage = addVisibleStage();
      const layer = new Konva.Layer();
      stage.add(layer);
      const original = makeElement('red');
      const html = new Konva.Html({
        element: original,
        width: 145,
        height: 90,
      });
      layer.add(html);
      customElements.define(
        'konva-resize-on-connect',
        class extends HTMLElement {
          connectedCallback() {
            html.width(150);
            html.interactive(true);
          }
        }
      );
      const replacement = document.createElement('konva-resize-on-connect');
      replacement.style.display = 'block';
      replacement.tabIndex = 0;
      html.element(replacement);
      await nextPaint(html);
      assert.equal(original.style.width, '');
      assert.equal(replacement.offsetWidth, 150);
      replacement.focus();
      assert.strictEqual(document.activeElement, replacement);
      html.destroy();
      assert.isFalse(replacement.isConnected);
    });

    it('removes the correct sibling when a disconnect callback changes the layer', function () {
      const stage = addVisibleStage();
      const layer = new Konva.Layer();
      stage.add(layer);
      const sibling = new Konva.Rect();
      const last = new Konva.Rect();
      customElements.define(
        'konva-remove-sibling',
        class extends HTMLElement {
          disconnectedCallback() {
            sibling.remove();
          }
        }
      );
      const element = document.createElement('konva-remove-sibling');
      const html = new Konva.Html({ element });
      layer.add(html, sibling, last);
      html.remove();
      assert.deepEqual(layer.getChildren(), [last]);
      html.destroy();
      sibling.destroy();
    });

    it('moves the element with the node, and gives it back on destroy', async function () {
      const stage = addVisibleStage();
      const layer = new Konva.Layer();
      stage.add(layer);
      const stage2 = addVisibleStage();
      const layer2 = new Konva.Layer();
      stage2.add(layer2);

      const element = makeElement('red');
      const html = new Konva.Html({ x: 20, y: 20, width: 100, element });
      const other = new Konva.Html({ element: makeElement('blue') });
      layer.add(html, other);
      await nextPaint(html);
      assert.equal(stage.content.contains(element), true);

      html.moveTo(layer2);
      await nextPaint(html);
      assert.equal(stage2.content.contains(element), true);
      assert.equal(pixel(layer2, 30, 30), RED);
      assert.equal(pixel(layer, 30, 30), EMPTY);

      html.destroy();
      assert.equal(element.parentNode, null);
      assert.equal(element.style.pointerEvents, '');
      assert.equal(element.style.width, '');
      assert.isTrue(stage.content.contains(other.element()!));
      other.remove();
      layer.add(new Konva.Rect());
      other.remove();
      assert.equal(layer.getChildren().length, 1);
      other.destroy();
    });
  });
});
