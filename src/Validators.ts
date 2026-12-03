import { Konva } from './Global.ts';
import { TypedArray, Util } from './Util.ts';

function _formatValue(val: any) {
  if (Util._isString(val)) {
    return '"' + val + '"';
  }
  if (Object.prototype.toString.call(val) === '[object Number]') {
    return val;
  }
  if (Util._isBoolean(val)) {
    return val;
  }
  return Object.prototype.toString.call(val);
}

export function RGBComponent(val: number) {
  if (val > 255) {
    return 255;
  } else if (val < 0) {
    return 0;
  }
  return Math.round(val);
}

export function getNumberValidator<T>() {
  if (Konva.isUnminified) {
    return function (val: T, attr: string): T {
      if (!Util._isNumber(val)) {
        Util.warn(
          _formatValue(val) +
            ' is a not valid value for "' +
            attr +
            '" attribute. The value should be a number.'
        );
      }
      return val;
    };
  }
}

// without noOfElements, an array of any length is valid
export function getNumberOrArrayOfNumbersValidator<T>(noOfElements?: number) {
  const arrayType =
    noOfElements === undefined
      ? 'Array<number>'
      : 'Array<number>(' + noOfElements + ')';
  if (Konva.isUnminified) {
    return function (val: T, attr: string): T {
      const isNumber = Util._isNumber(val);
      const isValidArray =
        Util._isArray(val) &&
        (noOfElements === undefined || val.length === noOfElements);
      if (!isNumber && !isValidArray) {
        Util.warn(
          _formatValue(val) +
            ' is a not valid value for "' +
            attr +
            '" attribute. The value should be a number or ' +
            arrayType
        );
      }
      return val;
    };
  }
}

export function getNumberOrAutoValidator<T>() {
  if (Konva.isUnminified) {
    return function (val: T, attr: string): T {
      const isNumber = Util._isNumber(val);
      const isAuto = val === 'auto';

      if (!(isNumber || isAuto)) {
        Util.warn(
          _formatValue(val) +
            ' is a not valid value for "' +
            attr +
            '" attribute. The value should be a number or "auto".'
        );
      }
      return val;
    };
  }
}

export function getStringValidator<T>() {
  if (Konva.isUnminified) {
    return function (val: T, attr: string): T {
      if (!Util._isString(val)) {
        Util.warn(
          _formatValue(val) +
            ' is a not valid value for "' +
            attr +
            '" attribute. The value should be a string.'
        );
      }
      return val;
    };
  }
}

export function getStringOrGradientValidator<T>() {
  if (Konva.isUnminified) {
    return function (val: T, attr: string): T {
      const isString = Util._isString(val);
      const isGradient =
        Object.prototype.toString.call(val) === '[object CanvasGradient]' ||
        (val && val['addColorStop']);
      if (!(isString || isGradient)) {
        Util.warn(
          _formatValue(val) +
            ' is a not valid value for "' +
            attr +
            '" attribute. The value should be a string or a native gradient.'
        );
      }
      return val;
    };
  }
}

export function getNumberArrayValidator<T>() {
  if (Konva.isUnminified) {
    return function (val: T, attr: string): T {
      if (val instanceof TypedArray) {
        return val;
      }
      if (!Util._isArray(val)) {
        Util.warn(
          _formatValue(val) +
            ' is a not valid value for "' +
            attr +
            '" attribute. The value should be a array of numbers.'
        );
      } else {
        val.forEach(function (item: any) {
          if (!Util._isNumber(item)) {
            Util.warn(
              '"' +
                attr +
                '" attribute has non numeric element ' +
                item +
                '. Make sure that all elements are numbers.'
            );
          }
        });
      }
      return val;
    };
  }
}
export function getBooleanValidator<T>() {
  if (Konva.isUnminified) {
    return function (val: T, attr: string): T {
      const isBool = val === true || val === false;
      if (!isBool) {
        Util.warn(
          _formatValue(val) +
            ' is a not valid value for "' +
            attr +
            '" attribute. The value should be a boolean.'
        );
      }
      return val;
    };
  }
}
export function getComponentValidator<T>(components: string[]) {
  if (Konva.isUnminified) {
    return function (val: T, attr: string): T {
      // ignore validation on undefined value, because it will reset to defalt
      if (val === undefined || val === null) {
        return val;
      }
      if (!Util.isObject(val)) {
        Util.warn(
          _formatValue(val) +
            ' is a not valid value for "' +
            attr +
            '" attribute. The value should be an object with properties ' +
            components
        );
      }
      return val;
    };
  }
}
