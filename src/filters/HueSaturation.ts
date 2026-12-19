import { Factory } from '../Factory.ts';
import { Node } from '../Node.ts';
import { getNumberValidator } from '../Validators.ts';

Factory.addGetterSetter(
  Node,
  'hue',
  0,
  getNumberValidator(),
  Factory.afterSetFilter
);
/**
 * get/set hsv hue in degrees. Use with {@link Konva.Filters.HSV} or {@link Konva.Filters.HSL} filter.
 * @name Konva.Node#hue
 * @method
 * @param {Number} hue value between 0 and 359
 * @returns {Number}
 */

Factory.addGetterSetter(
  Node,
  'saturation',
  0,
  getNumberValidator(),
  Factory.afterSetFilter
);
/**
 * get/set hsv saturation. Use with {@link Konva.Filters.HSV} or {@link Konva.Filters.HSL} filter.
 * @name Konva.Node#saturation
 * @method
 * @param {Number} saturation 0 is no change, -1.0 halves the saturation, 1.0 doubles, etc..
 * @returns {Number}
 */

// Hue and saturation share the same RGB matrix in the HSL and HSV filters.
// HSV scales the coefficients by value. HSL adds luminance to the result.
// http://beesbuzz.biz/code/hsv_color_transforms.php
export function hueSaturationMatrix(
  v: number,
  saturation: number,
  hue: number
) {
  const angle = ((((hue % 360) + 360) % 360) * Math.PI) / 180;
  const chroma = v * 2 ** saturation;
  const vsu = chroma * Math.cos(angle);
  const vsw = chroma * Math.sin(angle);
  return {
    rr: 0.299 * v + 0.701 * vsu + 0.168 * vsw,
    rg: 0.587 * v - 0.587 * vsu + 0.33 * vsw,
    rb: 0.114 * v - 0.114 * vsu - 0.497 * vsw,
    gr: 0.299 * v - 0.299 * vsu - 0.328 * vsw,
    gg: 0.587 * v + 0.413 * vsu + 0.035 * vsw,
    gb: 0.114 * v - 0.114 * vsu + 0.292 * vsw,
    br: 0.299 * v - 0.3 * vsu + 1.25 * vsw,
    bg: 0.587 * v - 0.588 * vsu - 1.05 * vsw,
    bb: 0.114 * v + 0.886 * vsu - 0.203 * vsw,
  };
}
