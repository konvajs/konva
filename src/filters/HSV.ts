import { Factory } from '../Factory.ts';
import { hueSaturationMatrix } from './HueSaturation.ts';
import type { Filter } from '../Node.ts';
import { Node } from '../Node.ts';
import { getNumberValidator } from '../Validators.ts';

/**
 * HSV Filter. Adjusts the hue, saturation and value
 * @function
 * @name HSV
 * @memberof Konva.Filters
 * @param {Object} imageData
 * @author ippo615
 * @example
 * image.filters([Konva.Filters.HSV]);
 * image.value(1); // twice as bright
 */

export const HSV: Filter = function ({ data }) {
  const { rr, rg, rb, gr, gg, gb, br, bg, bb } = hueSaturationMatrix(
    2 ** this.value(),
    this.saturation(),
    this.hue()
  );

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    data[i] = rr * r + rg * g + rb * b;
    data[i + 1] = gr * r + gg * g + gb * b;
    data[i + 2] = br * r + bg * g + bb * b;
  }
};

Factory.addGetterSetter(
  Node,
  'value',
  0,
  getNumberValidator(),
  Factory.afterSetFilter
);
/**
 * get/set hsv value. Use with {@link Konva.Filters.HSV} filter.
 * @name Konva.Node#value
 * @method
 * @param {Number} value 0 is no change, -1.0 halves the value, 1.0 doubles, etc..
 * @returns {Number}
 */
