import { Factory } from '../Factory.ts';
import { Util } from '../Util.ts';
import type { Filter } from '../Node.ts';
import { Node } from '../Node.ts';
import { getNumberValidator } from '../Validators.ts';

/**
 * Pixelate Filter. Averages groups of pixels and redraws
 *  them as larger pixels
 * @function
 * @name Pixelate
 * @memberof Konva.Filters
 * @param {Object} imageData
 * @author ippo615
 * @example
 * node.cache();
 * node.filters([Konva.Filters.Pixelate]);
 * node.pixelSize(10);
 */

export const Pixelate: Filter = function (imageData, pixelRatio = 1) {
  const pixelSize = Math.ceil(this.pixelSize() * pixelRatio);
  const { data, width, height } = imageData;

  if (pixelSize <= 0) {
    Util.error('pixelSize value can not be <= 0');
    return;
  }

  if (!Number.isFinite(pixelSize)) return;

  for (let top = 0; top < height; top += pixelSize) {
    const bottom = Math.min(top + pixelSize, height);
    for (let left = 0; left < width; left += pixelSize) {
      const right = Math.min(left + pixelSize, width);
      let red = 0;
      let green = 0;
      let blue = 0;
      let alpha = 0;

      for (let y = top; y < bottom; y++) {
        for (let x = left; x < right; x++) {
          const i = (width * y + x) * 4;
          const a = data[i + 3];
          red += data[i] * a;
          green += data[i + 1] * a;
          blue += data[i + 2] * a;
          alpha += a;
        }
      }

      // average premultiplied colour so transparent pixels do not darken the block
      if (alpha) {
        red = red / alpha;
        green = green / alpha;
        blue = blue / alpha;
      }
      alpha = alpha / ((right - left) * (bottom - top));

      for (let y = top; y < bottom; y++) {
        for (let x = left; x < right; x++) {
          const i = (width * y + x) * 4;
          data[i] = red;
          data[i + 1] = green;
          data[i + 2] = blue;
          data[i + 3] = alpha;
        }
      }
    }
  }
};

Factory.addGetterSetter(
  Node,
  'pixelSize',
  8,
  getNumberValidator(),
  Factory.afterSetFilter
);
/**
 * get/set pixel size. Use with {@link Konva.Filters.Pixelate} filter.
 * @name Konva.Node#pixelSize
 * @method
 * @param {Integer} pixelSize
 * @returns {Integer}
 */
