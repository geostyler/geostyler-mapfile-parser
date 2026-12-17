import {
  FillSymbolizer,
  LineSymbolizer,
  MarkSymbolizer,
  Rule,
  Style,
  Symbolizer,
} from 'geostyler-style';
import {
  MapfileLineCap,
  MapfileClassOutput,
  MapfileLineJoin,
  MapfileLayerOutput,
  MapfileStyleOutput,
  MapfileSymbolName,
} from './mapfile2js/mapfileTypes';
import {
  asNumber,
  asString,
  ifAllowed,
  removeUndefined,
  reverseDashStart,
} from './Useful';

// Allowed values for line caps and joins in Mapfile.
const CAPS: readonly MapfileLineCap[] = ['butt', 'round', 'square'];
const JOINS: readonly MapfileLineJoin[] = ['bevel', 'round', 'miter'];

// MapServer does not load a mapfile with a symbol name that is not in its symbol file.
const SYMBOLS: readonly MapfileSymbolName[] = ['circle', 'square', 'triangle'];

// The default size of a mark in the SLD standard, in pixels.
const DEFAULT_MARK_SIZE = 6;

// MapServer does not load a mapfile with a longer PATTERN.
const MAX_PATTERN_LENGTH = 10;

/**
 * Converts a GeoStyler Style into one Mapfile LAYER object.
 *
 * @param {Style} style The GeoStyler Style.
 * @return {MapfileLayerOutput} The LAYER object.
 */
export function styleToMapfileLayer(style: Style): MapfileLayerOutput {
  return {
    name: style.name || undefined,
    classes: style.rules.map((rule) => ruleToMapfileClass(rule)),
  };
}

/**
 * Converts a GeoStyler Rule into one Mapfile CLASS object.
 *
 * @param {Rule} rule The GeoStyler Rule.
 * @return {MapfileClassOutput} The CLASS object.
 */
export function ruleToMapfileClass(rule: Rule): MapfileClassOutput {
  return {
    name: rule.name || undefined,
    styles: rule.symbolizers.flatMap((symbolizer) =>
      symbolizerToMapfileStyles(symbolizer),
    ),
  };
}

/**
 * Converts a GeoStyler symbolizer into Mapfile STYLE objects.
 * For now, it converts only Fill, Line and Mark symbolizers. It skips the other kinds.
 *
 * @param {Symbolizer} symbolizer The GeoStyler symbolizer.
 * @return {MapfileStyleOutput[]} The STYLE objects. Empty for a kind that is not supported.
 */
export function symbolizerToMapfileStyles(symbolizer: Symbolizer): MapfileStyleOutput[] {
  switch (symbolizer.kind) {
    case 'Fill':
      return [fillToMapfileStyle(symbolizer)];
    case 'Line':
      return [lineToMapfileStyle(symbolizer)];
    case 'Mark': {
      const style = markToMapfileStyle(symbolizer);
      return style ? [style] : [];
    }
    default:
      return [];
  }
}

/**
 * Converts a GeoStyler Fill symbolizer into one Mapfile STYLE object.
 * - Opacity is the product of the fill or outline opacity and the overall opacity.
 * - The outline color defaults to the fill color if unspecified and an outline width is set.
 * - linecap and linejoin default to butt and miter.
 *
 * @param {FillSymbolizer} fill The GeoStyler Fill symbolizer.
 * @return {MapfileStyleOutput} The STYLE object.
 */
export function fillToMapfileStyle(fill: FillSymbolizer): MapfileStyleOutput {
  const opacity = asNumber(fill.opacity);
  const fillOpacity = asNumber(fill.fillOpacity);
  const color = toMapfileColor(asString(fill.color), [opacity, fillOpacity]);
  const outlineWidth = asNumber(fill.outlineWidth);

  let outlineHex = asString(fill.outlineColor);
  if (!outlineHex && outlineWidth) {
    outlineHex = asString(fill.color);
  }

  const outlineOpacity = asNumber(fill.outlineOpacity);
  const outlinecolor = toMapfileColor(outlineHex, [opacity, outlineOpacity]);

  // Only set WIDTH, LINECAP and LINEJOIN if there is an outline color.
  const hasOutline = outlinecolor !== undefined;
  const width = hasOutline ? outlineWidth : undefined;
  const linecap = hasOutline ? (ifAllowed(fill.outlineCap, CAPS) ?? 'butt') : undefined;
  const linejoin = hasOutline
    ? (ifAllowed(fill.outlineJoin, JOINS) ?? 'miter')
    : undefined;

  return removeUndefined({ color, outlinecolor, width, linecap, linejoin });
}

/**
 * Converts a GeoStyler Line symbolizer into one Mapfile STYLE object.
 * - linecap and linejoin default to butt and miter.
 * - The dash start is written only when there is a dash pattern.
 * - Graphic strokes are not yet supported and will be ignored.
 *
 * @param {LineSymbolizer} line The GeoStyler Line symbolizer.
 * @return {MapfileStyleOutput} The STYLE object.
 */
export function lineToMapfileStyle(line: LineSymbolizer): MapfileStyleOutput {
  const pattern = toMapfilePattern(line.dasharray);

  return removeUndefined({
    color: toMapfileColor(asString(line.color), [asNumber(line.opacity)]),
    width: asNumber(line.width),
    linecap: ifAllowed(line.cap, CAPS) ?? 'butt',
    linejoin: ifAllowed(line.join, JOINS) ?? 'miter',
    pattern,
    initialgap: pattern
      ? reverseDashStart(asNumber(line.dashOffset), pattern)
      : undefined,
  });
}

/**
 * Converts a GeoStyler Mark symbolizer into one Mapfile STYLE object.
 * - The shape gives only the name of the symbol, not its definition.
 * - The size is the full height of the symbol, so it is twice the radius.
 * - Opacity is the product of the fill or stroke opacity and the overall opacity.
 * - A stroke with a width of 0 gives no outline.
 * - The angle has the opposite sign, because GeoStyler rotates clockwise and MapServer counter-clockwise.
 *
 * @param {MarkSymbolizer} mark The GeoStyler Mark symbolizer.
 * @return {MapfileStyleOutput | undefined} The STYLE object, or undefined when the shape is not supported.
 */
export function markToMapfileStyle(mark: MarkSymbolizer): MapfileStyleOutput | undefined {
  const symbol = ifAllowed(mark.wellKnownName, SYMBOLS);
  if (!symbol) {
    return undefined;
  }

  const radius = asNumber(mark.radius);
  const size = radius === undefined ? DEFAULT_MARK_SIZE : radius * 2;

  const opacity = asNumber(mark.opacity);
  const fillOpacity = asNumber(mark.fillOpacity);
  const color = toMapfileColor(asString(mark.color), [opacity, fillOpacity]);

  const strokeWidth = asNumber(mark.strokeWidth);
  const strokeOpacity = asNumber(mark.strokeOpacity);
  const strokeColor = strokeWidth === 0 ? undefined : asString(mark.strokeColor);
  const outlinecolor = toMapfileColor(strokeColor, [opacity, strokeOpacity]);

  // Only set WIDTH if there is an outline color.
  const width = outlinecolor ? strokeWidth : undefined;

  // MapServer does not load a mapfile with an ANGLE above 360 or below -360.
  const rotate = (asNumber(mark.rotate) ?? 0) % 360;
  const angle = rotate ? -rotate : undefined;

  const offset = toMapfileOffset(mark.offset);

  return removeUndefined({ color, outlinecolor, width, symbol, size, angle, offset });
}

/**
 * Converts a GeoStyler offset into a Mapfile OFFSET.
 * Both use positive values for right and down, so the values stay the same.
 *
 * @param {MarkSymbolizer['offset']} offset The GeoStyler offset as x and y.
 * @return {[number, number] | undefined} The OFFSET values, or undefined when the symbol does not move.
 */
function toMapfileOffset(offset: MarkSymbolizer['offset']): [number, number] | undefined {
  if (!offset) {
    return undefined;
  }

  // A GeoStyler function is not supported yet.
  const x = asNumber(offset[0]);
  const y = asNumber(offset[1]);
  if (x === undefined || y === undefined) {
    return undefined;
  }

  return x === 0 && y === 0 ? undefined : [x, y];
}

/**
 * Converts a GeoStyler dasharray into a Mapfile PATTERN.
 * PATTERN needs pairs of a dash and a gap, so an odd list is written twice.
 * A list that is too long for MapServer is cut.
 *
 * @param {unknown[] | undefined} dasharray The GeoStyler dasharray.
 * @return {number[] | undefined} The PATTERN values, or undefined for a solid line.
 */
function toMapfilePattern(dasharray: unknown[] | undefined): number[] | undefined {
  if (!dasharray) {
    return undefined;
  }

  // A GeoStyler function is not supported yet.
  if (!dasharray.every((dash) => typeof dash === 'number')) {
    return undefined;
  }

  // An empty list or a list of zeros is a solid line.
  if (dasharray.every((dash) => dash === 0)) {
    return undefined;
  }

  const isOdd = dasharray.length % 2 === 1;
  const pairs = isOdd ? [...dasharray, ...dasharray] : dasharray;
  return pairs.slice(0, MAX_PATTERN_LENGTH);
}

/**
 * Converts a GeoStyler hex color and opacities into a Mapfile color.
 * The alpha is the product of the opacities.
 * With no transparency, it returns `#RRGGBB`. Otherwise it returns `#RRGGBBAA`.
 *
 * @param {string} hex The color in the form `#RRGGBB`.
 * @param {number[]} opacities The symbolizer opacity and the part opacity, for example fillOpacity.
 * @return {string | undefined} The Mapfile color, or undefined when hex is not `#RRGGBB`.
 */
export function toMapfileColor(
  hex: string | undefined,
  opacities: [number | undefined, (number | undefined)?],
): string | undefined {
  if (hex === undefined || !/^#[0-9a-f]{6}$/i.test(hex)) {
    return undefined;
  }
  // A missing opacity counts as 1 (opaque).
  const alpha = (opacities[0] ?? 1) * (opacities[1] ?? 1);
  const alphaByte = Math.round(Math.min(Math.max(alpha, 0), 1) * 255);
  if (alphaByte === 255) {
    return hex.toUpperCase();
  }
  const alphaHex = alphaByte.toString(16).padStart(2, '0');
  return `${hex}${alphaHex}`.toUpperCase();
}
