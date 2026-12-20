import type { Stage } from '../Stage.ts';
import type { HtmlCanvas } from './HtmlCanvas.ts';
import type { Shape } from '../Shape.ts';
import type { IRect } from '../types.ts';
import { getHitShape, getHitRing } from '../Layer.ts';
import { Util } from '../Util.ts';

// Browser hit testing precedes the first event. A drawable's geometry alone
// cannot account for shapes above it or a custom clip. Keep this bridge
// isolated until the browser can ask Stage.getIntersection() directly
// (WICG/html-in-canvas#148).
export class HtmlInput {
  private sources = new Set<HtmlCanvas>();
  private stage: Stage;
  private presses = new Set<string>();
  private deferred = false;

  private constructor(stage: Stage) {
    this.stage = stage;
  }

  static set(source: HtmlCanvas, enabled: boolean) {
    const { stage } = source;
    if (enabled) {
      const input = (stage._htmlInput ??= new HtmlInput(stage));
      if (input.sources.has(source)) return;
      input.sources.add(source);
      if (source.painted) input.update();
    } else {
      source.input('');
      const input = stage._htmlInput;
      if (input?.sources.delete(source) && !input.sources.size)
        stage._htmlInput = undefined;
    }
  }

  // Hover crosses both surfaces. A press belongs to the surface where it
  // started, even if its release lands on the other one.
  handles(evt: Event) {
    const type = evt.type;
    if (
      type === 'mousemove' ||
      type === 'pointermove' ||
      type === 'lostpointercapture'
    )
      return false;
    const native = !!(evt.target as Element)?.closest?.(
      'canvas[content="drawable"]'
    );
    // Touch events keep their initial DOM target throughout the gesture.
    if (type.startsWith('touch')) return native;
    const key = Util._getEventType(type) + ':' + Util._getFirstPointerId(evt);
    if (type === 'pointerdown' || type === 'mousedown') {
      if (native) this.presses.add(key);
      else this.presses.delete(key);
    } else if (
      type === 'pointerup' ||
      type === 'mouseup' ||
      type === 'pointercancel'
    ) {
      return this.presses.delete(key);
    }
    return native;
  }

  // All layers in a frame share one read of the final hit graph. Explicit
  // draw() calls still change native targeting before returning.
  defer() {
    if (this.deferred) return;
    this.deferred = true;
    queueMicrotask(() => this.flush());
  }
  flush() {
    if (!this.deferred) return;
    this.deferred = false;
    this.update();
  }

  update() {
    if (this.deferred) return;
    const regions = new Map<Shape, Region>();
    let left = Infinity,
      top = Infinity,
      right = 0,
      bottom = 0,
      area = 0,
      firstLayer = Infinity;
    for (const source of this.sources) {
      const bounds = inputBounds(source);
      if (!bounds) {
        source.input('');
        continue;
      }
      const { x, y, width, height } = bounds;
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x + width);
      bottom = Math.max(bottom, y + height);
      area += width * height;
      firstLayer = Math.min(firstLayer, source.node.getLayer()!.index);
      source.geometry();
      regions.set(source.node, new Region(source, bounds));
    }
    if (!regions.size) return;
    const width = right - left,
      height = bottom - top;
    // A single read amortizes the browser call for nearby controls. Avoid
    // reading an entire poster for small controls in opposite corners.
    if (width * height > 4 * area) {
      regions.forEach((region) =>
        scan(
          this.stage,
          region.source.node.getLayer()!.index,
          region.bounds,
          new Map([[region.source.node, region]])
        )
      );
    } else {
      scan(this.stage, firstLayer, { x: left, y: top, width, height }, regions);
    }
    regions.forEach((region) => region.apply());
  }
}

function inputBounds({ node, stage, painted }: HtmlCanvas) {
  if (
    !painted ||
    !node.isVisible() ||
    !node.isListening() ||
    node.isCached() ||
    node._hasCachedAncestor() ||
    !node.getLayer()?.shouldDrawHit()
  )
    return;
  const rect = node.getClientRect({ skipShadow: true, skipStroke: true });
  const x = Math.max(0, Math.floor(rect.x)),
    y = Math.max(0, Math.floor(rect.y));
  const right = Math.min(
    Math.ceil(rect.x + rect.width),
    Math.floor(stage.width())
  );
  const bottom = Math.min(
    Math.ceil(rect.y + rect.height),
    Math.floor(stage.height())
  );
  if (right > x && bottom > y)
    return { x, y, width: right - x, height: bottom - y };
}

// Scan every hit layer from front to back. Include a one-pixel border
// so the ordinary edge search can run in memory on smoothed edges.
function scan(
  stage: Stage,
  firstLayer: number,
  { x, y, width, height }: IRect,
  regions: Map<Shape, Region>
) {
  const right = x + width,
    bottom = y + height;
  const layers = stage.children
    .slice(firstLayer)
    .reverse()
    .filter(
      (layer) =>
        layer.isVisible() &&
        layer.isListening() &&
        layer.getHitCanvas().width &&
        layer.getHitCanvas().height
    )
    .map((layer) => {
      const canvas = layer.getHitCanvas(),
        ratio = canvas.pixelRatio;
      const left = Math.floor(x * ratio) - 1,
        top = Math.floor(y * ratio) - 1;
      const stride = Math.ceil(right * ratio) - left + 1;
      const pixels = canvas
        .getContext()
        .getImageData(
          left,
          top,
          stride,
          Math.ceil(bottom * ratio) - top + 1
        ).data;
      return {
        layer,
        ratio,
        left,
        top,
        stride,
        pixels,
        words: new Uint32Array(pixels.buffer),
        row: 0,
        runEnd: 0,
      };
    });
  const colors = new Map<number, Shape>();
  // Advance in stage coordinates to the next pixel boundary of any layer.
  // Rounding down a boundary such as (29 / 1.1) * 1.1 can revisit a pixel.
  const pixel = (v: number) => Math.floor(v + 1e-8);
  for (let row = y; row < bottom;) {
    let nextRow = bottom;
    for (const hit of layers) {
      const py = pixel(row * hit.ratio);
      hit.row = (py - hit.top) * hit.stride;
      hit.runEnd = 0;
      nextRow = Math.min(nextRow, (py + 1) / hit.ratio);
    }
    for (let start = x; start < right;) {
      let end = right;
      for (const hit of layers) {
        const { layer, pixels, words, ratio, stride } = hit;
        const px = pixel(start * ratio);
        const index = hit.row + px - hit.left;
        const color = words[index];
        // A long transparent run may span many shapes on lower layers.
        if (index >= hit.runEnd) {
          let next = index + 1;
          while (next < hit.row + stride - 1 && words[next] === color) next++;
          hit.runEnd = next;
        }
        end = Math.min(end, (hit.left + hit.runEnd - hit.row) / ratio);
        if (!color) continue;
        let shape = colors.get(color);
        if (!shape) {
          shape = getHitShape(pixels, 4 * index);
          if (shape) colors.set(color, shape);
          else {
            // Neighbours can differ even for consecutive identical colors.
            end = Math.min(end, (px + 1) / ratio);
            const ring = getHitRing(
              pixels,
              4 * index,
              stride,
              1,
              pixels[4 * index + 3]
            );
            shape = ring.shape;
            if (ring.max !== undefined) {
              shape =
                layer.getIntersection({
                  x: (px + 0.5) / ratio,
                  y: (pixel(row * ratio) + 0.5) / ratio,
                }) ?? undefined;
            }
          }
        }
        if (shape) {
          regions.get(shape)?.add(start, end, row, nextRow);
          break;
        }
      }
      start = end;
    }
    row = nextRow;
  }
}

// A CSS path includes its edges. Konva's floor() excludes the right and
// bottom edges. Move those just inside using the float32 value below one.
const INSIDE = 1 - 2 ** -24;

// Merge runs on successive rows. A rectangular card needs just one rect.
class Region {
  readonly source: HtmlCanvas;
  private path = '';
  private left = -1;
  private right = 0;
  private top = 0;
  private bottom = 0;
  readonly bounds: IRect;
  constructor(source: HtmlCanvas, bounds: IRect) {
    this.bounds = bounds;
    this.source = source;
  }
  add(left: number, right: number, y: number, bottom: number) {
    if (left !== this.left || right !== this.right || this.bottom !== y) {
      this.flush();
      this.left = left;
      this.right = right;
      this.top = y;
    }
    this.bottom = bottom;
  }
  private flush() {
    if (this.left >= 0)
      this.path += `M${this.left} ${this.top}H${this.right * INSIDE}V${this.bottom * INSIDE}H${this.left}Z`;
  }
  apply() {
    this.flush();
    this.source.input(this.path ? 'path("' + this.path + '")' : '');
  }
}
