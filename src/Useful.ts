export const WARNINGS: string[] = [];

/**
 * Convert a color in RGB (R G B) format to hexadecimal (#RRGGBB) format
 *
 * @param {string} s The string representing the color in RGB in the Mapfile file
 * @return {string} The same color in hexadecimal format
 */
export function rgbToHex(s: string): string {
  const rgb = s.split(' ').map(Number);
  // eslint-disable-next-line no-bitwise
  return (
    '#' +
    ((1 << 24) + (rgb[0] << 16) + (rgb[1] << 8) + rgb[2])
      .toString(16)
      .toUpperCase()
      .slice(1)
  );
}

/**
 * Tests if a given string is a valid hex number
 *
 * @param {string} hex The string to test
 * @returns {boolean} Returns true or false as the result of testing the string
 */
export function isHex(hex: string): boolean {
  return hex.indexOf('#') === 0;
}

/**
 * Convert a color range in RGB (R G B R G B) format to hexadecimal (#RRGGBB) array
 *
 * @param {string} s The strings representing the range of colors in RGB in the Mapfile file
 * @return {string[]} The same colors as an array of strings in hexadecimal format
 */
export function rgbRangeToHexArray(s: string): string[] {
  const lowerBoundColor = rgbToHex(s.split(' ').slice(0, 3).join(' '));
  const upperBoundColor = rgbToHex(s.split(' ').slice(3, 6).join(' '));
  return [lowerBoundColor, upperBoundColor];
}

/**
 * Test weather an sequence of point coordinates are a closed sequence
 *
 * @param {Array<number>} points An array of x, y coordinates
 * @return {boolean}
 */
function isClosedSequence(points: number[]): boolean {
  return (
    points[0] === points[points.length - 2] && points[1] === points[points.length - 1]
  );
}

/**
 * Test weather an sequence of point coordinates represent a Square
 *
 * @param {Array<number>} points An array of x, y coordinates
 * @return {boolean}
 */
export function isSquare(points: number[]): boolean {
  // Squares should be represented by a closed sequence of 5 coordinate pairs
  if (points.length !== 10 || !isClosedSequence(points)) {
    return false;
  }

  // Dot product is 0 for each corner
  const pointsTwice = points.slice(0, 8).concat(points.slice(0, 8));
  for (const i of [0, 2, 4, 6]) {
    const dotProduct =
      (pointsTwice[i] - pointsTwice[i + 2]) * (pointsTwice[i + 4] - pointsTwice[i + 2]) +
      (pointsTwice[i + 1] - pointsTwice[i + 3]) *
        (pointsTwice[i + 5] - pointsTwice[i + 3]);
    if (dotProduct !== 0) {
      return false;
    }
  }

  // Two sides must have same length
  const sideOne = Math.sqrt(
    Math.pow(points[0] - points[2], 2) + Math.pow(points[1] - points[3], 2),
  );
  const sideOther = Math.sqrt(
    Math.pow(points[4] - points[2], 2) + Math.pow(points[5] - points[3], 2),
  );
  if (sideOne !== sideOther) {
    return false;
  }

  // Square must have horizontal and vertical sides
  if (points[0] !== points[2] && points[1] !== points[3]) {
    return false;
  }

  return true;
}

/**
 * Test weather an sequence of point coordinates represent a Triangle
 *
 * @param {Array<number>} points An array of x, y coordinates
 * @return {boolean}
 */
export function isTriangle(points: number[]): boolean {
  // Triangles should be represented by a closed sequence of 4 coordinate pairs
  if (points.length !== 8 || !isClosedSequence(points)) {
    return false;
  }

  // Should be vaguely isosceles like
  for (const i of [0, 2, 4]) {
    // Should have two horizontal adjacent points
    if (points[i + 1] === points[i + 3]) {
      const pointsTwice = points.slice(0, 6).concat(points.slice(0, 6));
      const middle = (points[i] + points[i + 2]) / 2;
      // The remaining corner should be vetically aligned with the middle and point upwards
      if (middle === pointsTwice[i + 4] && pointsTwice[i + 4] < points[i + 1]) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Test weather an sequence of point coordinates represent a Cross
 *
 * @param {Array<number>} points An array of x, y coordinates
 * @return {boolean}
 */
export function isCross(points: number[]): boolean {
  // Crosses should be represented by a sequence of 5 coordinate pairs
  if (points.length !== 10 || points[4] !== -99 || points[5] !== -99) {
    return false;
  }

  // Should consist of horizontal and vertical line
  if (!(
    (points[0] === points[2] && points[7] === points[9]) ||
    (points[1] === points[3] && points[6] === points[8])
  )) {
    return false;
  }

  // Should intersect in the middle
  const middleOne = [(points[0] + points[2]) / 2, (points[1] + points[3]) / 2];
  const middleOther = [(points[6] + points[8]) / 2, (points[7] + points[9]) / 2];
  if (middleOne[0] !== middleOther[0] || middleOne[1] !== middleOther[1]) {
    return false;
  }

  return true;
}

/**
 * Removes the keys with an undefined value, so that tests can compare objects with toEqual.
 *
 * @param {T} object The object.
 * @return {T} The object without the undefined values.
 */
export function removeUndefined<T extends object>(object: T): T {
  return Object.fromEntries(
    Object.entries(object).filter(([, value]) => value !== undefined),
  ) as T;
}

/**
 * Returns the value when it is one of the allowed literal strings.
 *
 * @param {unknown} value The GeoStyler value.
 * @param {T[]} allowed The allowed values.
 * @return {T | undefined} The value, or undefined when it is not allowed.
 */
export function ifAllowed<T extends string>(
  value: unknown,
  allowed: readonly T[],
): T | undefined {
  return allowed.includes(value as T) ? (value as T) : undefined;
}

/**
 * Returns the value when it is a literal number. A GeoStyler function is not supported yet.
 *
 * @param {unknown} value The GeoStyler value.
 * @return {number | undefined} The number.
 */
export function asNumber(value: unknown): number | undefined {
  return typeof value === 'number' ? value : undefined;
}

/**
 * Returns the value when it is a literal string. A GeoStyler function is not supported yet.
 *
 * @param {unknown} value The GeoStyler value.
 * @return {string | undefined} The string.
 */
export function asString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

/**
 * Converts a GeoStyler dashOffset into a Mapfile INITIALGAP, or an INITIALGAP into a dashOffset.
 * dashOffset moves the dashes back to the start of the line. INITIALGAP moves them forward.
 * The pattern repeats, so a move back by n is a move forward by the pattern length minus n.
 * For example, with the pattern 5 2, dashOffset 1 is the same as INITIALGAP 6.
 *
 * @param {number | undefined} dashStart The dashOffset or the INITIALGAP.
 * @param {number[]} pattern The lengths of the dashes and gaps.
 * @return {number | undefined} The other value, or undefined when the dashes do not move.
 */
export function reverseDashStart(
  dashStart: number | undefined,
  pattern: number[],
): number | undefined {
  const length = pattern.reduce((sum, value) => sum + value, 0);
  // Adding the length keeps the result positive. INITIALGAP cannot be negative.
  const reversed = (length - ((dashStart ?? 0) % length)) % length;
  return reversed === 0 ? undefined : reversed;
}

/**
 * Converts a GeoStyler rotation into a Mapfile ANGLE, or an ANGLE into a GeoStyler rotation.
 * GeoStyler rotates clockwise and MapServer rotates counter-clockwise, so the sign changes.
 * The result is between -360 and 360, because MapServer does not load other values.
 *
 * @param {number} degrees The GeoStyler rotation or the ANGLE.
 * @return {number} The other value.
 */
export function reverseRotation(degrees: number): number {
  // 405 degrees is the same as 45 degrees.
  const withinOneTurn = degrees % 360;
  // Without this check, the result for 0 is -0.
  return withinOneTurn === 0 ? 0 : -withinOneTurn;
}
