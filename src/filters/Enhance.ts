import { Factory } from '../Factory.ts';
import type { Filter } from '../Node.ts';
import { Node } from '../Node.ts';
import { getNumberValidator } from '../Validators.ts';

/**
 * Enhance Filter. Adjusts the colors so that they span the widest
 * possible range (0-255).
 * @function
 * @name Enhance
 * @memberof Konva.Filters
 * @param {Object} imageData
 * @author ippo615
 * @example
 * node.cache();
 * node.filters([Konva.Filters.Enhance]);
 * node.enhance(0.4);
 */
export const Enhance: Filter = function (imageData) {
  const { data } = imageData;
  const amount = this.enhance();
  if (amount === 0) return;

  for (let channel = 0; channel < 3; channel++) {
    let min = data[channel];
    let max = min;
    for (let i = channel + 4; i < data.length; i += 4) {
      const value = data[i];
      if (value < min) min = value;
      else if (value > max) max = value;
    }
    // A constant channel uses the full range for its contrast adjustment.
    if (min === max) {
      min = 0;
      max = 255;
    }

    let low: number, high: number;
    if (amount > 0) {
      low = min - amount * min;
      high = max + amount * (255 - max);
    } else {
      const mid = (max + min) / 2;
      low = min + amount * (min - mid);
      high = max + amount * (max - mid);
    }
    if (low === min && high === max) continue;

    const inputRange = max - min;
    const outputRange = high - low;
    for (let i = channel; i < data.length; i += 4) {
      data[i] =
        outputRange === 0
          ? low
          : low + outputRange * ((data[i] - min) / inputRange);
    }
  }
};

/**
 * get/set enhance. Use with {@link Konva.Filters.Enhance} filter. -1 to 1 values
 * @name Konva.Node#enhance
 * @method
 * @param {Float} amount
 * @returns {Float}
 */
Factory.addGetterSetter(
  Node,
  'enhance',
  0,
  getNumberValidator(),
  Factory.afterSetFilter
);
