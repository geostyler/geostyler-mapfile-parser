import {
  Expression,
  FillSymbolizer,
  IconSymbolizer,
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
} from './mapfile2js/mapfileTypes';
import {
  WARNINGS,
  asNumber,
  asString,
  ifAllowed,
  removeUndefined,
  reverseDashStart,
  reverseRotation,
} from './Useful';

// Allowed values for line caps and joins in Mapfile.
const CAPS: readonly MapfileLineCap[] = ['butt', 'round', 'square'];
const JOINS: readonly MapfileLineJoin[] = ['bevel', 'round', 'miter'];

// The default size of a mark in the SLD standard, in pixels.
const DEFAULT_MARK_SIZE = 6;

// MapServer does not load a mapfile with a longer PATTERN for dash arrays.
const MAX_DASH_PATTERN_LENGTH = 10;

// The color to use when the writer cannot read a color.
const DEFAULT_COLOR = '#000000';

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
 * For now, it converts only Fill, Line, Mark and Icon symbolizers. It skips the other kinds.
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
    case 'Mark':
      return [markToMapfileStyle(symbolizer)];
    case 'Icon': {
      const style = iconToMapfileStyle(symbolizer);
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
  const color = toMapfileColor(fill.color, [opacity, fillOpacity], 'Fill color');
  const outlineWidth = asNumber(fill.outlineWidth);

  let outlineSource = 'Fill outlineColor';
  let outlineColor = fill.outlineColor;
  if (!outlineColor && outlineWidth) {
    outlineSource = 'Fill color';
    outlineColor = fill.color;
  }

  const outlineOpacity = asNumber(fill.outlineOpacity);
  const outlinecolor = toMapfileColor(
    outlineColor,
    [opacity, outlineOpacity],
    outlineSource,
  );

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
 * - A line without a color is black, because MapServer does not draw a line without a color.
 * - The dash start is written only when there is a dash pattern.
 * - Graphic strokes are not yet supported and will be ignored.
 *
 * @param {LineSymbolizer} line The GeoStyler Line symbolizer.
 * @return {MapfileStyleOutput} The STYLE object.
 */
export function lineToMapfileStyle(line: LineSymbolizer): MapfileStyleOutput {
  const pattern = toMapfilePattern(line.dasharray);

  if (line.color === undefined) {
    WARNINGS.push('Line color: no color is set. The default color is used instead.');
  }
  const lineColor = line.color ?? DEFAULT_COLOR;

  return removeUndefined({
    color: toMapfileColor(lineColor, [asNumber(line.opacity)], 'Line color'),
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
 * - The shape or the font character gives only the name of the symbol, not its definition.
 * - The size is the full height of the symbol, so it is twice the radius.
 * - Opacity is the product of the fill or stroke opacity and the overall opacity.
 * - A stroke with a width of 0 gives no outline.
 * - The angle has the opposite sign, because GeoStyler rotates clockwise and MapServer counter-clockwise.
 *
 * @param {MarkSymbolizer} mark The GeoStyler Mark symbolizer.
 * @return {MapfileStyleOutput} The STYLE object.
 */
export function markToMapfileStyle(mark: MarkSymbolizer): MapfileStyleOutput {
  const symbol = toMapfileSymbol(mark.wellKnownName);

  const radius = asNumber(mark.radius);
  const size = radius === undefined ? DEFAULT_MARK_SIZE : radius * 2;

  const opacity = asNumber(mark.opacity);
  const fillOpacity = asNumber(mark.fillOpacity);
  const color = toMapfileColor(mark.color, [opacity, fillOpacity], 'Mark color');

  const strokeWidth = asNumber(mark.strokeWidth);
  const strokeOpacity = asNumber(mark.strokeOpacity);
  const strokeColor = strokeWidth === 0 ? undefined : mark.strokeColor;
  const outlinecolor = toMapfileColor(
    strokeColor,
    [opacity, strokeOpacity],
    'Mark strokeColor',
  );

  // Only set WIDTH if there is an outline color.
  const width = outlinecolor ? strokeWidth : undefined;

  const angle = toMapfileAngle(mark.rotate);
  const offset = toMapfileOffset(mark.offset);

  return removeUndefined({
    color,
    outlinecolor,
    width,
    ...symbol,
    size,
    angle,
    offset,
  });
}

/**
 * Converts a GeoStyler wellKnownName into a Mapfile SYMBOL name and a comment.
 *
 * | wellKnownName                    | symbol                         | symbolComment                            |
 * |----------------------------------|--------------------------------|------------------------------------------|
 * | `circle`, `star`, `marker`       | the same name                  |                                          |
 * | `ttf://ESRI Default Marker#0x21` | `ttf_ESRI_Default_Marker_0x21` | `source: ttf://ESRI Default Marker#0x21` |
 * | `wkt://POLYGON((...))`           | `drawn_shape`                  | `source: wkt://POLYGON((...))`           |
 *
 *
 * @param {string} wellKnownName The GeoStyler wellKnownName.
 * @return {Pick<MapfileStyleOutput, 'symbol' | 'symbolComment'>} The SYMBOL name and its comment.
 */
function toMapfileSymbol(
  wellKnownName: string,
): Pick<MapfileStyleOutput, 'symbol' | 'symbolComment'> {
  const ttfMatch = /^ttf:\/\/(.+)#(0x[0-9a-f]+)$/i.exec(wellKnownName);
  if (ttfMatch) {
    const [, font, code] = ttfMatch;
    const fontName = font.replace(/[^a-z0-9]/gi, '_');
    return {
      symbol: `ttf_${fontName}_${code.toLowerCase()}`,
      symbolComment: `source: ${wellKnownName}`,
    };
  }

  if (wellKnownName.startsWith('wkt://')) {
    return { symbol: 'drawn_shape', symbolComment: `source: ${wellKnownName}` };
  }

  return { symbol: wellKnownName };
}

/**
 * Converts a GeoStyler Icon symbolizer into one Mapfile STYLE object.
 * - The image gives only the name of the symbol, not its definition.
 * - An image that the writer cannot read gives no STYLE and a warning.
 * - An icon has no color to carry an alpha, so its opacity becomes OPACITY, from 0 to 100.
 *
 * @param {IconSymbolizer} icon The GeoStyler Icon symbolizer.
 * @return {MapfileStyleOutput | undefined} The STYLE object, or undefined when the image is not a text.
 */
export function iconToMapfileStyle(icon: IconSymbolizer): MapfileStyleOutput | undefined {
  if (!icon.image) {
    return undefined;
  }

  // A GeoStyler function or a sprite is not supported yet.
  const image = asString(icon.image);
  if (image === undefined) {
    WARNINGS.push(
      `Cannot read the image ${JSON.stringify(icon.image)} in Icon image. ` +
        'Only a file path, a URL or a data URI is currently accepted. The icon is not written.',
    );
    return undefined;
  }

  const opacity = asNumber(icon.opacity);

  return removeUndefined({
    ...toMapfileImageSymbol(image),
    size: asNumber(icon.size),
    angle: toMapfileAngle(icon.rotate),
    offset: toMapfileOffset(icon.offset),
    // No OPACITY for an opaque icon.
    opacity:
      opacity === undefined || opacity >= 1 ? undefined : Math.round(opacity * 100),
  });
}

/**
 * Converts a GeoStyler image into a Mapfile SYMBOL name and a comment with its source.
 *
 * | image                                 | symbol                 | symbolComment                                 |
 * |---------------------------------------|------------------------|-----------------------------------------------|
 * | `etc/img/subcat_1_30px.png`           | `subcat_1_30px`        | `source: etc/img/subcat_1_30px.png`           |
 * | `https://server/img/nodata16.png?v=2` | `nodata16`             | `source: https://server/img/nodata16.png?v=2` |
 * | `data:image/png;base64,...`           | `embedded_image`       | `source: embedded image/png`                  |
 * | `http://server/icons/`                | `http://server/icons/` | `source: http://server/icons/`                |
 *
 *
 * @param {string} image The GeoStyler image: a path, a URL or a data URI.
 * @return {Pick<MapfileStyleOutput, 'symbol' | 'symbolComment'>} The SYMBOL name and its comment.
 */
function toMapfileImageSymbol(
  image: string,
): Pick<MapfileStyleOutput, 'symbol' | 'symbolComment'> {
  // For embedded image, `data:image/png;base64,...` gives `image/png`.
  if (image.startsWith('data:')) {
    const mimeType = image.slice('data:'.length).split(/[;,]/)[0];
    return { symbol: 'embedded_image', symbolComment: `source: embedded ${mimeType}` };
  }

  // For a path or a URL, extract the file name without the extension.
  const path = image.split(/[?#]/)[0];
  const fileName = path.slice(
    Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\')) + 1,
  );
  const dotIndex = fileName.lastIndexOf('.');
  const name = dotIndex > 0 ? fileName.slice(0, dotIndex) : fileName;

  return { symbol: name || image, symbolComment: `source: ${image}` };
}

/**
 * Converts a GeoStyler rotation into a Mapfile ANGLE.
 *
 * @param {unknown} rotate The GeoStyler rotation, clockwise.
 * @return {number | undefined} The ANGLE, counter-clockwise, or undefined for no rotation.
 */
function toMapfileAngle(rotate: unknown): number | undefined {
  // A GeoStyler function is not supported yet.
  const rotation = asNumber(rotate);
  if (rotation === undefined) {
    return undefined;
  }
  const angle = reverseRotation(rotation);
  return angle === 0 ? undefined : angle;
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
  return pairs.slice(0, MAX_DASH_PATTERN_LENGTH);
}

/**
 * Converts a GeoStyler color and opacities into a Mapfile color.
 * The alpha is the product of the opacities.
 * With no transparency, it returns `#RRGGBB`. Otherwise it returns `#RRGGBBAA`.
 * A color that it cannot read, for example a GeoStyler function, gives black and a warning.
 *
 * @param {Expression<string>} color The color in the form `#RGB` or `#RRGGBB`.
 * @param {number[]} opacities The symbolizer opacity and the part opacity, for example fillOpacity.
 * @param {string} source The symbolizer and the property of the color, for the warning.
 * @return {string | undefined} The Mapfile color, or undefined when there is no color.
 */
export function toMapfileColor(
  color: Expression<string> | undefined,
  opacities: [number | undefined, (number | undefined)?],
  source: string,
): string | undefined {
  if (color === undefined) {
    return undefined;
  }

  let hex = toLongHex(color);
  if (hex === undefined) {
    WARNINGS.push(
      `Cannot read the color ${JSON.stringify(color)} in ${source}. ` +
        'Only the #RGB and #RRGGBB formats are currently accepted. The default color is used instead.',
    );
    hex = DEFAULT_COLOR;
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

/**
 * Gives a hex color in the form `#RRGGBB`.
 *
 * @param {Expression<string>} color The GeoStyler color.
 * @return {string | undefined} The hex color, or undefined when color is not `#RGB` or `#RRGGBB`.
 */
function toLongHex(color: Expression<string>): string | undefined {
  if (typeof color !== 'string') {
    return undefined;
  }
  if (/^#[0-9a-f]{6}$/i.test(color)) {
    return color;
  }
  // The short form #RGB repeats each digit: #F00 is #FF0000.
  if (/^#[0-9a-f]{3}$/i.test(color)) {
    return color.replace(/[0-9a-f]/gi, '$&$&');
  }
  return undefined;
}
