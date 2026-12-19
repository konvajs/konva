import { Factory } from '../Factory.ts';
import type { ShapeConfig } from '../Shape.ts';
import { Shape } from '../Shape.ts';
import { _registerNode } from '../Global.ts';
import { getBooleanValidator } from '../Validators.ts';
import type { GetSet } from '../types.ts';
import type { Context } from '../Context.ts';
import { HtmlInput } from './HtmlInput.ts';
import { HtmlCanvas } from './HtmlCanvas.ts';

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
 * const element = document.createElement('div');
 * element.innerHTML = 'Hello <b>world</b>';
 * const html = new Konva.Html({ width: 200, element });
 * layer.add(html);
 * await html.ready();
 * const image = stage.toDataURL();
 */
export class Html extends Shape<HtmlConfig> {
  private source?: HtmlCanvas;

  constructor(config?: HtmlConfig) {
    super(config);
    this.on('elementChange.konva', this._syncElement);
    this.on(
      'interactiveChange.konva',
      () => this.source && HtmlInput.set(this.source, this.interactive())
    );
    this.on('widthChange.konva heightChange.konva', () => this.source?.size());
  }

  // Parent changes walk descendants, including children of a cached group.
  _clearCaches() {
    super._clearCaches();
    this._syncElement();
  }
  private _syncElement() {
    const stage = this.getStage();
    const element = this.element();
    if (
      this.source &&
      this.source.stage === stage &&
      this.source.element === element
    )
      return;
    this.source?.release();
    this.source =
      stage && element ? HtmlCanvas.create(this, stage, element) : undefined;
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
    return (
      this.source?.ready() ??
      Promise.reject(
        new Error(
          'Konva.Html needs an element on a stage with HTML-in-Canvas support.'
        )
      )
    );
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
    if (this.hasFill() || this.hasStroke()) this._hitFunc(context);
    context.drawImage(canvas, 0, 0, width, height);
    if (!this.interactive() && context.canvas === this.getLayer()?.getCanvas())
      source.geometry();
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
    const element = this.element()?.cloneNode(true) as HTMLElement | undefined;
    if (element) this.source?.restore(element);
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
