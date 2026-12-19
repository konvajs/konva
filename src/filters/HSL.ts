import { Factory } from '../Factory.ts';
import { hueSaturationMatrix } from './HueSaturation.ts';
import type { Filter } from '../Node.ts';
import { Node } from '../Node.ts';
import { getNumberValidator } from '../Validators.ts';

Factory.addGetterSetter(
  Node,
  'luminance',
  0,
  getNumberValidator(),
  Factory.afterSetFilter
);
/**
 * get/set hsl luminance. Use with {@link Konva.Filters.HSL} filter.
 * @name Konva.Node#luminance
 * @method
 * @param {Number} value from -1 to 1
 * @returns {Number}
 */

/**
 * HSL Filter. Adjusts the hue, saturation and luminance (or lightness)
 * @function
 * @memberof Konva.Filters
 * @param {Object} imageData
 * @author ippo615
 * @example
 * image.filters([Konva.Filters.HSL]);
 * image.luminance(0.2);
 */

export const HSL: Filter = function ({ data }) {
  const { rr, rg, rb, gr, gg, gb, br, bg, bb } = hueSaturationMatrix(
    1,
    this.saturation(),
    this.hue()
  );
  const luminance = this.luminance() * 127;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    data[i] = rr * r + rg * g + rb * b + luminance;
    data[i + 1] = gr * r + gg * g + gb * b + luminance;
    data[i + 2] = br * r + bg * g + bb * b + luminance;
  }
};
