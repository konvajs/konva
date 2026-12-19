import type { Stage } from '../Stage.ts';
import { SceneCanvas } from '../Canvas.ts';
import type { SceneContext } from '../Context.ts';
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

const owners = new WeakMap<HTMLElement, HtmlCanvas>();
const MAX_BITMAP_SIZE = 4096;

// The browser only paints an element into its owning canvas. Keep the latest
// picture there so a pan, a cache and an export can all use drawImage.
export class HtmlCanvas {
  readonly stage: Stage;
  readonly element: HTMLElement;
  readonly canvas: DrawableCanvas;
  private scene: SceneCanvas;
  private background?: string | CanvasGradient | CanvasPattern;
  readonly node: Html;
  private style = new Map<string, [value: string, priority: string]>();
  private drawable: string | null;
  private dirty = true;
  width = 0;
  height = 0;
  private pending = new Set<() => void>();

  static create(node: Html, stage: Stage, element: HTMLElement) {
    const scene =
      stage.content && new SceneCanvas({ pixelRatio: 1, width: 1, height: 1 });
    const canvas = scene?._canvas as DrawableCanvas;
    const context = scene?.context._context as DrawableContext;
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
    return new HtmlCanvas(node, stage, element, scene);
  }
  static clone(element?: HTMLElement) {
    if (!element) return;
    const copy = element.cloneNode(true) as HTMLElement;
    owners.get(element)?.restore(copy);
    return copy;
  }
  private constructor(
    node: Html,
    stage: Stage,
    element: HTMLElement,
    scene: SceneCanvas
  ) {
    this.node = node;
    this.stage = stage;
    this.element = element;
    this.scene = scene;
    const canvas = (this.canvas = scene._canvas as DrawableCanvas);
    owners.set(element, this);
    this.drawable = element.getAttribute('drawable');
    canvas.setAttribute('content', 'drawable');
    canvas.style.cssText =
      'position:absolute;inset:0;width:100%;height:100%;opacity:0;pointer-events:none;user-select:text;z-index:1';
    canvas.inert = true;
  }

  mount() {
    const { element, canvas, stage, node } = this;
    element.setAttribute('drawable', '');
    this.size();
    canvas.appendChild(element);
    canvas.addEventListener('paint', this.paint);
    stage.content.appendChild(canvas);
    HtmlInput.set(this, node.interactive());
  }

  size() {
    const { width, height } = this.node.attrs;
    const { style } = this.element;
    // Only override properties owned by explicit sizing attributes. CSS may
    // change independently while a dimension is measured by the browser.
    const set = (key: string, value?: string) => {
      const original = this.style.get(key);
      if (value !== undefined) {
        if (!original)
          this.style.set(key, [
            style.getPropertyValue(key),
            style.getPropertyPriority(key),
          ]);
        style.setProperty(key, value);
      } else if (original) {
        style.setProperty(key, ...original);
        this.style.delete(key);
      }
    };
    set('width', width == null ? undefined : width + 'px');
    set('height', height == null ? undefined : height + 'px');
    set(
      'box-sizing',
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
    const { canvas } = this;
    // Chrome may lay out an offscreen canvas without recording pixels.
    // A canvas removed before paint never receives its paint event. Observe
    // only while waiting for an export, including CSS clipping by ancestors.
    return new Promise<void>((resolve, reject) => {
      let visible = false,
        painted = false;
      const finish = (error?: string) => {
        if (!error && (!visible || !painted)) return;
        observer.disconnect();
        canvas.removeEventListener('paint', onPaint);
        this.pending.delete(cancel);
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
      const cancel = () => finish('Konva.Html was detached before paint.');
      this.pending.add(cancel);
      observer.observe(this.stage.content);
      canvas.addEventListener('paint', onPaint, { once: true });
      canvas.requestPaint();
    });
  }

  get painted() {
    return (
      this.width > 0 &&
      this.height > 0 &&
      this.element.parentNode === this.canvas
    );
  }

  bitmap(width: number, height: number) {
    const { canvas, scene, node } = this;
    if (!canvas.isConnected) return canvas;
    const context = scene.context as SceneContext;
    const native = context._context as DrawableContext;
    // Combine a background with the HTML before applying opacity and shadow.
    // A stage-sized buffer would discard offscreen pixels casting a shadow.
    const background =
      node.hasFill() && !node.hasStroke()
        ? context._getFillStyle(node)
        : undefined;
    width = Math.min(MAX_BITMAP_SIZE, Math.max(1, Math.ceil(width)));
    height = Math.min(MAX_BITMAP_SIZE, Math.max(1, Math.ceil(height)));
    const resize = canvas.width !== width || canvas.height !== height;
    if (resize || this.dirty || this.background !== background) {
      if (!this.element.checkVisibility({ visibilityProperty: true })) return;
      if (resize) {
        scene.setSize(width, height);
        canvas.style.width = canvas.style.height = '100%';
      }
      native.reset();
      if (background !== undefined) {
        native.scale(width / node.width(), height / node.height());
        native.rect(0, 0, node.width(), node.height());
        context.fillShape(node);
        native.resetTransform();
      }
      native.drawElementImage(this.element, 0, 0, width, height, {
        preserveElementGeometry: true,
      });
      this.background = background;
      // Patterns and gradients can be edited in place.
      this.dirty = typeof background === 'object';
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

  private clip = '';
  input(clip: string) {
    if (this.clip === clip) return;
    this.clip = clip;
    this.canvas.inert = !clip;
    this.canvas.style.pointerEvents = clip ? 'auto' : 'none';
    this.canvas.style.clipPath = clip;
  }
  private restore(element: HTMLElement) {
    if (this.drawable === null) element.removeAttribute('drawable');
    else element.setAttribute('drawable', this.drawable);
    this.style.forEach((original, key) =>
      element.style.setProperty(key, ...original)
    );
  }
  release() {
    HtmlInput.set(this, false);
    const { canvas, element } = this;
    canvas.removeEventListener('paint', this.paint);
    this.pending.forEach((cancel) => cancel());
    owners.delete(element);
    if (element.parentNode === canvas) element.remove();
    this.restore(element);
    canvas.remove();
    Util.releaseCanvas(canvas);
  }
}
