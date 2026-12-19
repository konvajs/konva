import { Factory } from '../Factory.ts';
import type { Filter } from '../Node.ts';
import { Node, _registerCSSFilterFallback } from '../Node.ts';
import { getNumberValidator } from '../Validators.ts';
/**
 * Contrast Filter.
 * @function
 * @memberof Konva.Filters
 * @param {Object} imageData
 * @example
 * node.cache();
 * node.filters([Konva.Filters.Contrast]);
 * node.contrast(10);
 */

export const Contrast: Filter = function (imageData) {
  applyContrast(imageData, Math.pow((this.contrast() + 100) / 100, 2));
};

// CSS contrast(v) scales the distance from mid-grey by v.
_registerCSSFilterFallback('contrast', applyContrast);

function contrastChannel(value: number, adjust: number) {
  const result = ((value / 255 - 0.5) * adjust + 0.5) * 255;
  // Floating-point ImageData can store values outside the byte range.
  return Math.max(0, Math.min(255, result));
}

function applyContrast(imageData: ImageData, adjust: number) {
  const { data } = imageData;
  for (let i = 0, len = data.length; i < len; i += 4) {
    data[i] = contrastChannel(data[i], adjust);
    data[i + 1] = contrastChannel(data[i + 1], adjust);
    data[i + 2] = contrastChannel(data[i + 2], adjust);
  }
}

/**
 * get/set filter contrast.  The contrast is a number between -100 and 100.
 * Use with {@link Konva.Filters.Contrast} filter.
 * @name Konva.Node#contrast
 * @method
 * @param {Number} contrast value between -100 and 100
 * @returns {Number}
 */
Factory.addGetterSetter(
  Node,
  'contrast',
  0,
  getNumberValidator(),
  Factory.afterSetFilter
);
