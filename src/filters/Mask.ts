import { Factory } from '../Factory.ts';
import type { Filter } from '../Node.ts';
import { Node } from '../Node.ts';
import { getNumberValidator } from '../Validators.ts';

// Cells outside the image contribute zero to each 3-by-3 neighborhood.
function countNeighbors(
  mask: Uint8Array,
  width: number,
  height: number,
  visit: (index: number, count: number) => void
) {
  for (let y = 0; y < height; y++) {
    const top = Math.max(0, y - 1);
    const bottom = Math.min(height - 1, y + 1);
    for (let x = 0; x < width; x++) {
      const left = Math.max(0, x - 1);
      const right = Math.min(width - 1, x + 1);
      let count = 0;
      for (let row = top; row <= bottom; row++) {
        for (let col = left; col <= right; col++) {
          count += mask[row * width + col];
        }
      }
      visit(y * width + x, count);
    }
  }
}

/**
 * Mask Filter
 * @function
 * @name Mask
 * @memberof Konva.Filters
 * @param {Object} imageData
 * @example
 * node.cache();
 * node.filters([Konva.Filters.Mask]);
 * node.threshold(200);
 */
export const Mask: Filter = function (imageData) {
  const { data, width, height } = imageData;
  const threshold = this.attrs.threshold ?? 10;
  const lastRow = (height - 1) * width;
  const corners = [0, width - 1, lastRow + width - 1, lastRow].map(
    (i) => i * 4
  );

  function isBackground(offset: number, r: number, g: number, b: number) {
    return (
      Math.sqrt(
        (data[offset] - r) ** 2 +
          (data[offset + 1] - g) ** 2 +
          (data[offset + 2] - b) ** 2
      ) < threshold
    );
  }

  // Adjacent corners must agree before their mean is used as the background.
  const mean = [0, 0, 0];
  for (let i = 0; i < corners.length; i++) {
    const offset = corners[i];
    const next = corners[(i + 1) % 4];
    if (!isBackground(offset, data[next], data[next + 1], data[next + 2])) {
      return imageData;
    }
    for (let channel = 0; channel < 3; channel++) {
      mean[channel] += data[offset + channel] / 4;
    }
  }
  const mask = new Uint8Array(width * height);
  for (let i = 0; i < mask.length; i++) {
    mask[i] = isBackground(i * 4, mean[0], mean[1], mean[2]) ? 0 : 1;
  }

  // Erosion tests the eight surrounding cells. Dilation and feathering
  // include the center in the count.
  const eroded = new Uint8Array(mask.length);
  countNeighbors(mask, width, height, (i, count) => {
    eroded[i] = count - mask[i] === 8 ? 1 : 0;
  });
  countNeighbors(eroded, width, height, (i, count) => {
    mask[i] = count >= 4 ? 1 : 0;
  });
  countNeighbors(mask, width, height, (i, count) => {
    data[i * 4 + 3] = (count * 255) / 9;
  });
  return imageData;
};

Factory.addGetterSetter(
  Node,
  'threshold',
  0.5,
  getNumberValidator(),
  Factory.afterSetFilter
);
