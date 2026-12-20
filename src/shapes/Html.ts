import { Factory } from '../Factory.ts';
import type { ShapeConfig } from '../Shape.ts';
import { Shape } from '../Shape.ts';
import { Node } from '../Node.ts';
import { _registerNode } from '../Global.ts';
import { getBooleanValidator } from '../Validators.ts';
import type { GetSet } from '../types.ts';
import type { Context } from '../Context.ts';
import { HtmlInput } from './HtmlInput.ts';
import { HtmlCanvas } from './HtmlCanvas.ts';
import type {} from '../_FullInternals.ts';

declare module '../_CoreInternals.ts' {
  interface KonvaExtensions {
    Html: typeof Html;
  }
  namespace Konva {
    type Html = import('./Html.ts').Html;
    type HtmlConfig = import('./Html.ts').HtmlConfig;
  }
}

declare module '../_FullInternals.ts' {
  namespace Konva {
    type Html = import('./Html.ts').Html;
    type HtmlConfig = import('./Html.ts').HtmlConfig;
  }
}

export interface HtmlConfig extends ShapeConfig {
  element?: HTMLElement;
  interactive?: boolean;
}

/**
 * Draws an HTML element as a shape using the experimental
 * [HTML-in-Canvas API](https://developer.chrome.com/docs/web-platform/html-in-canvas).
 * The node takes ownership of the element while on a stage. Removing the
 * node releases the element. Supply a different element for each node.
 *
 * Width and height set CSS layout size. Omitted dimensions come from the
 * browser after paint. Scaling transforms the picture without reflow.
 * Use interactive: true to let the browser handle typing, selection and
 * clicks on exposed parts of the shape. Use a separate shape as a drag
 * handle. Cached or non-listening content cannot receive native input.
 * Clipping affects pointer targeting. Keyboard focus follows the DOM within
 * each partly exposed element. Use separate nodes for independent controls.
 * The browser must be able to paint the stage in the viewport. The bitmap
 * is limited to 4096 pixels on each side, including for high-resolution export.
 * In browsers without this API and on Node.js the shape draws and hits nothing.
 * @constructor
 * @memberof Konva
 * @augments Konva.Shape
 * @param {Object} config
 * @param {HTMLElement} config.element
 * @param {Boolean} [config.interactive] default is false
 * @@shapeParams
 * @@nodeParams
 * @example
 * import Konva from 'konva';
 * import 'konva/lib/shapes/Html';
 *
 * const element = document.createElement('div');
 * element.innerHTML = 'Hello <b>world</b>';
 * const html = new Konva.Html({ width: 200, element });
 * layer.add(html);
 * await html.ready();
 * const image = stage.toDataURL();
 */
export class Html extends Shape<HtmlConfig> {
  private mounted?: HtmlCanvas;

  // A Transformer can measure the new element before the batch commits.
  private get source() {
    const source = this.mounted;
    if (
      source &&
      source.element === this.attrs.element &&
      source.stage === this.getStage()
    )
      return source;
  }

  constructor(config?: HtmlConfig) {
    super(config);
    this.on('elementChange.konva', this._queueSync);
    this.on('interactiveChange.konva', this._queueSync);
    this.on('widthChange.konva heightChange.konva', () => this.source?.size());
  }

  // Parent changes walk descendants, including children of a cached group.
  _clearCaches() {
    super._clearCaches();
    this._queueSync();
  }
  private static pending = new Set<Html>();
  private _queueSync() {
    Html.pending.add(this);
    Node._runAfterUpdateBatch(Html._syncElements);
  }
  private static _syncElements() {
    const nodes = Html.pending;
    Html.pending = new Set();
    // Release all old owners before a swap. DOM callbacks during either
    // pass queue a new batch, so they cannot interrupt the handoff.
    Node._updateBatch(() => {
      for (const node of nodes) {
        if (node.mounted && !node.source) {
          const previous = node.mounted;
          node.mounted = undefined;
          previous.release();
        }
      }
      for (const node of nodes) {
        const stage = node.getStage();
        const element = node.element();
        if (!stage || !element) continue;
        if (!node.mounted) {
          node.mounted = HtmlCanvas.create(node, stage, element);
          node.mounted?.mount();
        } else {
          node.mounted.size();
        }
        if (node.mounted) HtmlInput.set(node.mounted, node.interactive());
      }
    });
  }

  /**
   * Wait for the next browser paint before exporting or caching a mounted
   * element on a visible stage. The promise rejects if the element cannot
   * be painted or is detached while waiting. Wait for fonts and images
   * separately. A cached node or ancestor stays frozen until cached again.
   * @method
   * @name Konva.Html#ready
   * @returns {Promise<void>}
   */
  ready(): Promise<void> {
    // Bind the request to the element at the end of this batch, before
    // another synchronous edit can replace it.
    if (Node._updateBatchDepth) {
      this._queueSync();
      return new Promise<void>((resolve) => {
        Node._runAfterUpdateBatch(() => resolve(this.ready()));
      });
    }
    return (
      this.source?.ready() ??
      Promise.reject(
        new Error(
          'Konva.Html needs an element on a stage with HTML-in-Canvas support.'
        )
      )
    );
  }

  _useBufferCanvas(forceFill?: boolean, opacity = this.getAbsoluteOpacity()) {
    return super._useBufferCanvas(true, opacity);
  }
  _sceneFunc(context: Context) {
    const source = this.source;
    const width = this.width(),
      height = this.height();
    if (!source?.painted || width <= 0 || height <= 0) return;
    const t = context._context.getTransform();
    const canvas = source.bitmap(
      width * Math.hypot(t.a, t.b),
      height * Math.hypot(t.c, t.d)
    );
    if (!canvas) return;
    // A stroke belongs between the background and the HTML, as in Image.
    if (this.hasStroke()) this._hitFunc(context);
    context.drawImage(canvas, 0, 0, width, height);
    if (!this.interactive()) source.geometry();
  }
  _hitFunc(context: Context) {
    if (!this.source?.painted || this.width() <= 0 || this.height() <= 0)
      return;
    context.beginPath();
    context.rect(0, 0, this.width(), this.height());
    context.closePath();
    context.fillStrokeShape(this);
  }
  getWidth() {
    return this.attrs.width ?? this.source?.width ?? 0;
  }
  getHeight() {
    return this.attrs.height ?? this.source?.height ?? 0;
  }
  clone(obj?: any) {
    const element = HtmlCanvas.clone(this.element());
    return super.clone({ element, ...obj });
  }
  element: GetSet<HTMLElement | undefined, this>;
  interactive: GetSet<boolean, this>;
}
Html.prototype.className = 'Html';
Html.prototype._attrsAffectingSize = ['element'];
_registerNode(Html, true);

/**
 * Get or set the element to draw.
 * @method
 * @name Konva.Html#element
 * @param {HTMLElement} element
 * @returns {HTMLElement}
 */
Factory.addGetterSetter(Html, 'element');

/**
 * Get or set whether the browser handles input inside the element.
 * @method
 * @name Konva.Html#interactive
 * @param {Boolean} interactive
 * @returns {Boolean}
 */
Factory.addGetterSetter(Html, 'interactive', false, getBooleanValidator());
