import type { Stage } from '../Stage.ts';
import type { HtmlCanvas } from './HtmlCanvas.ts';
import { Util } from '../Util.ts';

// Browser hit testing precedes the first event. A drawable's geometry alone
// cannot account for shapes above it or a custom clip. Keep this bridge
// isolated until the browser can ask Stage.getIntersection() directly
// (WICG/html-in-canvas#148).
export class HtmlInput {
  sources = new Set<HtmlCanvas>();
  private stage: Stage;
  constructor(stage: Stage) {
    this.stage = stage;
  }

  update() {
    const regions = new Map<string, Region>();
    let x = Infinity,
      y = Infinity,
      right = 0,
      bottom = 0;
    let firstLayer = Infinity;
    for (const source of this.sources) {
      const { node, stage } = source;
      const layer = node.getLayer();
      if (
        !layer ||
        !source.painted ||
        !node.isVisible() ||
        !node.isListening() ||
        node.isCached() ||
        node._hasCachedAncestor() ||
        !layer.shouldDrawHit()
      ) {
        source.input('');
        continue;
      }
      const rect = node.getClientRect({ skipShadow: true, skipStroke: true });
      const l = Math.max(0, Math.floor(rect.x)),
        t = Math.max(0, Math.floor(rect.y));
      const r = Math.min(
        Math.ceil(rect.x + rect.width),
        Math.floor(stage.width())
      );
      const b = Math.min(
        Math.ceil(rect.y + rect.height),
        Math.floor(stage.height())
      );
      if (r <= l || b <= t) {
        source.input('');
        continue;
      }
      x = Math.min(x, l);
      y = Math.min(y, t);
      right = Math.max(right, r);
      bottom = Math.max(bottom, b);
      firstLayer = Math.min(firstLayer, layer.index);
      source.geometry();
      regions.set(node.colorKey, new Region(source));
    }
    if (!regions.size) return;
    const stage = this.stage;
    const width = right - x,
      height = bottom - y;
    // Read each layer once, only over the bounds of live controls. Paint
    // over the lower hit colors just as Stage.getIntersection prefers the
    // highest listening layer.
    let pixels: Uint8ClampedArray | undefined;
    for (let i = firstLayer; i < stage.children.length; i++) {
      const layer = stage.children[i],
        hit = layer.getHitCanvas();
      if (
        !layer.isVisible() ||
        !layer.isListening() ||
        !hit.width ||
        !hit.height
      )
        continue;
      const data = hit.getContext().getImageData(x, y, width, height).data;
      if (!pixels) pixels = data;
      else {
        const dst = new Uint32Array(pixels.buffer),
          src = new Uint32Array(data.buffer);
        for (let j = 0; j < src.length; j++)
          if (data[j * 4 + 3] >= 128) dst[j] = src[j];
      }
    }
    if (pixels) {
      const words = new Uint32Array(pixels.buffer);
      const colors = new Map<number, Region | null>();
      for (let row = y, k = 0; row < bottom; row++) {
        const end = k + width;
        while (k < end) {
          const start = k,
            color = words[k++];
          while (k < end && words[k] === color) k++;
          const i = 4 * start;
          if (pixels[i + 3] < 128) continue;
          let region = colors.get(color);
          if (region === undefined) {
            region =
              regions.get(
                Util.getHitColorKey(pixels[i], pixels[i + 1], pixels[i + 2])
              ) ?? null;
            colors.set(color, region);
          }
          region?.add(right - end + start, right - end + k, row);
        }
      }
    }
    regions.forEach((region) => region.apply());
  }
}

// Merge runs on successive rows. A rectangular card needs just one rect.
class Region {
  readonly source: HtmlCanvas;
  private path = '';
  private left = -1;
  private right = 0;
  private top = 0;
  private bottom = 0;
  constructor(source: HtmlCanvas) {
    this.source = source;
  }
  add(left: number, right: number, y: number) {
    if (left !== this.left || right !== this.right || this.bottom !== y) {
      this.flush();
      this.left = left;
      this.right = right;
      this.top = y;
    }
    this.bottom = y + 1;
  }
  private flush() {
    if (this.left >= 0)
      this.path +=
        'M' +
        this.left +
        ' ' +
        this.top +
        'H' +
        this.right +
        'V' +
        this.bottom +
        'H' +
        this.left +
        'Z';
  }
  apply() {
    this.flush();
    this.source.input(this.path ? 'path("' + this.path + '")' : '');
  }
}
