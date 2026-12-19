import type { Stage } from '../Stage.ts';
import type { Html } from './Html.ts';
import { HtmlInput } from './HtmlInput.ts';
import { Util } from '../Util.ts';

// Keep the experimental browser API here until it lands in lib.dom.
interface DrawableCanvas extends HTMLCanvasElement {
  requestPaint(): void;
  updateElementGeometry(
    element: HTMLElement,
    options: { canvasTransform: DOMMatrix }
  ): void;
}
interface DrawableContext extends CanvasRenderingContext2D {
  drawElementImage(
    element: HTMLElement,
    x: number,
    y: number,
    width: number,
    height: number,
    options: { preserveElementGeometry: boolean }
  ): void;
}

const owners = new WeakSet<HTMLElement>();
const MAX_BITMAP_SIZE = 4096;

// The browser only paints an element into its owning canvas. Keep the latest
// picture there so a pan, a cache and an export can all use drawImage.
export class HtmlCanvas {
  readonly stage: Stage;
  readonly element: HTMLElement;
  readonly canvas: DrawableCanvas;
  private context: DrawableContext;
  readonly node: Html;
  private style: Partial<
    Pick<CSSStyleDeclaration, 'width' | 'height' | 'boxSizing'>
  > = {};
  private drawable: string | null;
  private dirty = true;
  width = 0;
  height = 0;
  private pending?: Promise<void>;
  private cancel?: () => void;

  static create(node: Html, stage: Stage, element: HTMLElement) {
    const canvas = stage.content?.ownerDocument.createElement(
      'canvas'
    ) as DrawableCanvas;
    const context = canvas?.getContext('2d') as DrawableContext;
    if (
      !canvas?.requestPaint ||
      !canvas.updateElementGeometry ||
      !context?.drawElementImage
    ) {
      Util.warn(
        'Konva.Html requires HTML-in-Canvas. This node will not render.'
      );
      return;
    }
    if (owners.has(element)) {
      Util.warn(
        'A DOM element can only belong to one Konva.Html. Clone the element to reuse it.'
      );
      return;
    }
    return new HtmlCanvas(node, stage, element, canvas, context);
  }
  private constructor(
    node: Html,
    stage: Stage,
    element: HTMLElement,
    canvas: DrawableCanvas,
    context: DrawableContext
  ) {
    this.node = node;
    this.stage = stage;
    this.element = element;
    this.canvas = canvas;
    this.context = context;
    owners.add(element);
    this.drawable = element.getAttribute('drawable');
    canvas.setAttribute('content', 'drawable');
    canvas.width = canvas.height = 1;
    canvas.style.cssText =
      'position:absolute;inset:0;width:100%;height:100%;opacity:0;pointer-events:none;z-index:1';
    canvas.inert = true;
    element.setAttribute('drawable', '');
    this.size();
    canvas.appendChild(element);
    canvas.addEventListener('paint', this.paint);
    stage.content.appendChild(canvas);
    this.interactive(node.interactive());
  }

  size() {
    const { width, height } = this.node.attrs;
    const { style } = this.element;
    // Only override properties owned by explicit sizing attributes. CSS may
    // change independently while a dimension is measured by the browser.
    const set = (key: 'width' | 'height' | 'boxSizing', value?: string) => {
      if (value !== undefined) {
        this.style[key] ??= style[key];
        style[key] = value;
      } else if (this.style[key] !== undefined) {
        style[key] = this.style[key]!;
        delete this.style[key];
      }
    };
    set('width', width == null ? undefined : width + 'px');
    set('height', height == null ? undefined : height + 'px');
    set(
      'boxSizing',
      width == null && height == null ? undefined : 'border-box'
    );
  }

  private paint = (event: Event) => {
    const { element, node } = this;
    const changed = (
      event as Event & { changedElements: HTMLElement[] }
    ).changedElements.includes(element);
    // A hidden drawable loses its paint record without appearing in
    // changedElements. Drop the previous picture and hit area together.
    const visible = element.checkVisibility({ visibilityProperty: true });
    if (!changed && (visible || !this.painted)) return;
    this.dirty = true;
    const { width, height } = this;
    this.width = visible ? element.offsetWidth : 0;
    this.height = visible ? element.offsetHeight : 0;
    if (width !== this.width && node.attrs.width == null)
      node._fireChangeEvent('width', width, this.width);
    if (height !== this.height && node.attrs.height == null)
      node._fireChangeEvent('height', height, this.height);
    node._requestDraw();
  };

  ready() {
    if (this.pending) return this.pending;
    const { canvas } = this;
    // Chrome may lay out an offscreen canvas without recording pixels.
    // A canvas removed before paint never receives its paint event. Observe
    // only while waiting for an export, including CSS clipping by ancestors.
    this.pending = new Promise<void>((resolve, reject) => {
      let visible = false,
        painted = false;
      const finish = (error?: string) => {
        if (!error && (!visible || !painted)) return;
        observer.disconnect();
        canvas.removeEventListener('paint', onPaint);
        this.pending = this.cancel = undefined;
        if (error) reject(new Error(error));
        else resolve();
      };
      const observer = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        finish(
          visible
            ? undefined
            : 'Konva.Html needs a stage visible in the document.'
        );
      });
      const onPaint = () => {
        painted = this.painted;
        finish(
          painted
            ? undefined
            : 'Konva.Html needs a painted element with nonzero size.'
        );
      };
      this.cancel = () => finish('Konva.Html was detached before paint.');
      observer.observe(canvas);
      canvas.addEventListener('paint', onPaint);
      canvas.requestPaint();
    });
    return this.pending;
  }

  get painted() {
    return (
      this.width > 0 &&
      this.height > 0 &&
      this.element.parentNode === this.canvas
    );
  }

  bitmap(width: number, height: number) {
    const { canvas, context } = this;
    if (!canvas.isConnected) return canvas;
    width = Math.min(MAX_BITMAP_SIZE, Math.max(1, Math.ceil(width)));
    height = Math.min(MAX_BITMAP_SIZE, Math.max(1, Math.ceil(height)));
    if (canvas.width !== width || canvas.height !== height || this.dirty) {
      if (!this.element.checkVisibility({ visibilityProperty: true })) return;
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      context.reset();
      context.drawElementImage(this.element, 0, 0, width, height, {
        preserveElementGeometry: true,
      });
      this.dirty = false;
    }
    return canvas;
  }

  geometry() {
    if (!this.canvas.isConnected) return;
    const matrix = new DOMMatrix(this.node.getAbsoluteTransform().getMatrix());
    matrix.scaleSelf(
      this.node.width() / this.width,
      this.node.height() / this.height
    );
    this.canvas.updateElementGeometry(this.element, {
      canvasTransform: matrix,
    });
  }

  interactive(enabled: boolean) {
    const stage = this.stage;
    if (enabled) {
      const manager = (stage._htmlInput ??= new HtmlInput(stage));
      manager.sources.add(this);
      if (this.painted) manager.update();
    } else {
      this.input('');
      if (
        stage._htmlInput?.sources.delete(this) &&
        !stage._htmlInput.sources.size
      )
        stage._htmlInput = undefined;
    }
  }
  private clip = '';
  input(clip: string) {
    if (this.clip === clip) return;
    this.clip = clip;
    this.canvas.inert = !clip;
    this.canvas.style.pointerEvents = clip ? 'auto' : 'none';
    this.canvas.style.clipPath = clip;
  }
  release() {
    this.interactive(false);
    const { canvas, element } = this;
    canvas.removeEventListener('paint', this.paint);
    this.cancel?.();
    owners.delete(element);
    if (element.parentNode === canvas) element.remove();
    if (this.drawable === null) element.removeAttribute('drawable');
    else element.setAttribute('drawable', this.drawable);
    Object.assign(element.style, this.style);
    canvas.remove();
    Util.releaseCanvas(canvas);
  }
}
