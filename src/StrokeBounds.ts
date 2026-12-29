import type { Context } from './Context.ts';
import type { Transform } from './Util.ts';
import type { IRect, Vector2d } from './types.ts';

// The same path commands build the canvas path and measure its joins.
export type StrokePath = Pick<
  Context,
  | 'moveTo'
  | 'lineTo'
  | 'quadraticCurveTo'
  | 'bezierCurveTo'
  | 'arc'
  | 'ellipse'
  | 'closePath'
>;

function unit(x: number, y: number, tolerance = 0) {
  const length = Math.hypot(x, y);
  if (length > tolerance && Number.isFinite(length)) {
    return { x: x / length, y: y / length };
  }
}

// The fill bounds padded by half the stroke already cover every segment,
// round cap and bevel. Only miter tips and square caps can reach further.
export class StrokeBounds implements StrokePath {
  extended = false;
  private rect: IRect;
  private half: number;
  private limit: number;
  private square: boolean;
  private transform?: Transform;
  private start: Vector2d;
  private current: Vector2d;
  private first?: Vector2d;
  private last?: Vector2d;

  constructor(
    rect: IRect,
    half: number,
    limit: number,
    square: boolean,
    transform?: Transform
  ) {
    this.rect = rect;
    this.half = half;
    this.limit = limit;
    this.square = square;
    this.transform = transform;
  }

  private point(x: number, y: number) {
    return this.transform ? this.transform.point({ x, y }) : { x, y };
  }

  private direction(a: Vector2d, b: Vector2d) {
    // Rasterizers can collapse short segments and coincident curve controls.
    // Use stroke units so tiny paths scaled up for drawing keep their joins.
    return unit(b.x - a.x, b.y - a.y, this.half * 2e-4);
  }

  private include(x: number, y: number) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const r = this.rect;
    if (x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height)
      return;
    this.extended = true;
    const right = Math.max(r.x + r.width, x);
    const bottom = Math.max(r.y + r.height, y);
    r.x = Math.min(r.x, x);
    r.y = Math.min(r.y, y);
    r.width = right - r.x;
    r.height = bottom - r.y;
  }

  private join(p: Vector2d, u: Vector2d, v: Vector2d) {
    // For incoming and outgoing unit tangents, |u + v| = 2 sin(angle/2).
    // Beyond the limit canvas bevels the corner instead of clipping the tip.
    const ratio = 2 / Math.hypot(u.x + v.x, u.y + v.y);
    // An exact reversal has no finite tip. Leave a little room at the
    // cutoff because native paths can be quantized before the miter test.
    if (!Number.isFinite(ratio) || ratio / this.limit > 1.005) return;
    const x = u.x - v.x,
      y = u.y - v.y;
    const length = Math.hypot(x, y);
    if (!length) return;
    const scale = (this.half * ratio) / length;
    this.include(p.x + x * scale, p.y + y * scale);
  }

  private segment(end: Vector2d, from?: Vector2d, to = from) {
    if (!from || !to) return; // repeated vertices don't interrupt a join
    if (this.last) this.join(this.current, this.last, from);
    else this.first = from;
    this.last = to;
    this.current = end;
  }

  polygon(points: Vector2d[], radius: number | number[] = 0) {
    const n = points.length;
    if (n < 3) return;
    const transform = this.transform;
    const vertices = transform ? points.map((p) => transform.point(p)) : points;
    for (let i = 0; i < n; ++i) {
      // A very small arcTo can rasterize as a sharp corner.
      if ((typeof radius === 'number' ? radius : radius[i]) >= this.half * 2)
        continue;
      const p = vertices[i];
      const u = this.direction(vertices[(i + n - 1) % n], p);
      const v = this.direction(p, vertices[(i + 1) % n]);
      if (u && v) this.join(p, u, v);
    }
  }

  rectangle({ x, y, width, height }: IRect, radius?: number | number[]) {
    // Axis-aligned right angles already fit in the half-stroke padding.
    if (!this.transform) return;
    x += Math.min(0, width);
    y += Math.min(0, height);
    width = Math.abs(width);
    height = Math.abs(height);
    this.polygon(
      [
        { x, y },
        { x: x + width, y },
        { x: x + width, y: y + height },
        { x, y: y + height },
      ],
      radius
    );
  }

  finish() {
    if (this.square && this.first && this.last) {
      const cap = (p: Vector2d, t: Vector2d, half: number) => {
        this.include(p.x + half * (t.x - t.y), p.y + half * (t.y + t.x));
        this.include(p.x + half * (t.x + t.y), p.y + half * (t.y - t.x));
      };
      cap(this.start, this.first, -this.half);
      cap(this.current, this.last, this.half);
    }
    this.first = this.last = undefined;
  }

  moveTo(x: number, y: number) {
    this.finish();
    this.start = this.current = this.point(x, y);
  }
  lineTo(x: number, y: number) {
    if (!this.current) return this.moveTo(x, y);
    const end = this.point(x, y);
    this.segment(end, this.direction(this.current, end));
  }
  closePath() {
    if (!this.first) return;
    this.segment(this.start, this.direction(this.current, this.start));
    this.join(this.start, this.last!, this.first);
    this.current = this.start;
    this.first = this.last = undefined;
  }
  quadraticCurveTo(cx: number, cy: number, x: number, y: number) {
    this.bezierCurveTo(cx, cy, cx, cy, x, y);
  }
  bezierCurveTo(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    x: number,
    y: number
  ) {
    if (!this.current) this.moveTo(x1, y1);
    const a = this.current,
      b = this.point(x1, y1),
      c = this.point(x2, y2),
      d = this.point(x, y);
    // When a control coincides with its endpoint use the next distinct one.
    this.segment(
      d,
      this.direction(a, b) || this.direction(a, c) || this.direction(a, d),
      this.direction(c, d) || this.direction(b, d) || this.direction(a, d)
    );
  }
  arc(
    x: number,
    y: number,
    radius: number,
    start: number,
    end: number,
    ccw = false
  ) {
    this.ellipse(x, y, radius, radius, 0, start, end, ccw);
  }
  ellipse(
    x: number,
    y: number,
    rx: number,
    ry: number,
    rotation: number,
    start: number,
    end: number,
    ccw = false,
    svgStart?: Vector2d,
    svgEnd?: Vector2d
  ) {
    const cos = Math.cos(rotation),
      sin = Math.sin(rotation);
    const at = (t: number) => {
      const a = rx * Math.cos(t),
        b = ry * Math.sin(t);
      return this.point(x + a * cos - b * sin, y + a * sin + b * cos);
    };
    // Canvas arcs connect to their start with a line. An SVG arc starts
    // exactly at the previous endpoint, even if center conversion lost bits.
    const a = svgStart ? this.point(svgStart.x, svgStart.y) : at(start);
    if (!this.current) this.start = this.current = a;
    else if (svgStart) this.current = a;
    else this.segment(a, this.direction(this.current, a));
    if (!rx || !ry || start === end) return;
    if ((end - start) * (ccw ? -1 : 1) >= 2 * Math.PI) end = start;
    // Differentiate before transforming so translation cannot affect direction.
    const tangent = (t: number) => {
      const dx = -rx * Math.sin(t),
        dy = ry * Math.cos(t);
      const u = (dx * cos - dy * sin) * (ccw ? -1 : 1),
        v = (dx * sin + dy * cos) * (ccw ? -1 : 1);
      if (!this.transform) return unit(u, v);
      const [a, b, c, d] = this.transform.getMatrix();
      return unit(a * u + c * v, b * u + d * v);
    };
    const b = svgEnd ? this.point(svgEnd.x, svgEnd.y) : at(end);
    this.segment(b, tangent(start), tangent(end));
  }
}
