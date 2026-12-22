import { beforeEach, describe, expect, it } from 'vitest';
import {
  Expression,
  FillSymbolizer,
  IconSymbolizer,
  LineSymbolizer,
  MarkSymbolizer,
  Rule,
  Style,
  WellKnownName,
} from 'geostyler-style';
import {
  fillToMapfileStyle,
  iconToMapfileStyle,
  lineToMapfileStyle,
  markToMapfileStyle,
  ruleToMapfileClass,
  styleToMapfileLayer,
  symbolizerToMapfileStyles,
  toMapfileColor,
} from './MapfileStyleWriter';
import { WARNINGS } from './Useful';

describe('MapfileStyleWriter', () => {
  beforeEach(() => {
    WARNINGS.length = 0;
  });

  describe('#toMapfileColor', () => {
    it.each([
      { hex: '#ff0000', opacity: undefined, color: '#FF0000' },
      { hex: '#f0a', opacity: undefined, color: '#FF00AA' },
      { hex: '#f0a', opacity: 0.5, color: '#FF00AA80' },
    ])('converts $hex with opacity $opacity to $color', ({ hex, opacity, color }) => {
      expect(toMapfileColor(hex, [opacity], 'Fill color')).toBe(color);
      expect(WARNINGS).toEqual([]);
    });

    it.each(['red', 'rgb(255, 0, 0)', '#ff00', '#ff000080', 'ff0000'])(
      'gives black and a warning for %s',
      (color) => {
        expect(toMapfileColor(color, [1], 'Mark strokeColor')).toBe('#000000');
        expect(WARNINGS).toEqual([
          `Cannot read the color "${color}" in Mark strokeColor. ` +
            'Only the #RGB and #RRGGBB formats are currently accepted. ' +
            'The default color is used instead.',
        ]);
      },
    );

    it('gives black and a warning for a GeoStyler function, and keeps the opacity', () => {
      const color: Expression<string> = { name: 'property', args: ['color'] };
      expect(toMapfileColor(color, [0.5], 'Fill color')).toBe('#00000080');
      expect(WARNINGS).toEqual([
        'Cannot read the color {"name":"property","args":["color"]} in Fill color. ' +
          'Only the #RGB and #RRGGBB formats are currently accepted. ' +
          'The default color is used instead.',
      ]);
    });

    it('gives no color and no warning when there is no color', () => {
      expect(toMapfileColor(undefined, [1], 'Fill color')).toBeUndefined();
      expect(WARNINGS).toEqual([]);
    });
  });

  describe('#styleToMapfileLayer', () => {
    it('converts a style into a LAYER with one CLASS and one STYLE', () => {
      const style: Style = {
        name: 'buildings',
        rules: [{ name: 'all', symbolizers: [{ kind: 'Fill', color: '#ff0000' }] }],
      };
      expect(styleToMapfileLayer(style)).toEqual({
        name: 'buildings',
        classes: [{ name: 'all', styles: [{ color: '#FF0000' }] }],
      });
    });
  });

  describe('#ruleToMapfileClass', () => {
    it('converts a line with a casing into two STYLEs in the same order', () => {
      const rule: Rule = {
        name: 'road',
        symbolizers: [
          { kind: 'Line', color: '#000000', width: 6 },
          { kind: 'Line', color: '#ffffff', width: 4 },
        ],
      };
      expect(ruleToMapfileClass(rule).styles).toEqual([
        { color: '#000000', width: 6, linecap: 'butt', linejoin: 'miter' },
        { color: '#FFFFFF', width: 4, linecap: 'butt', linejoin: 'miter' },
      ]);
    });
  });

  describe('#fillToMapfileStyle', () => {
    it('converts an opaque color to #RRGGBB', () => {
      const fill: FillSymbolizer = { kind: 'Fill', color: '#ff0000' };
      expect(fillToMapfileStyle(fill)).toEqual({ color: '#FF0000' });
    });

    it('converts a transparent color to #RRGGBBAA', () => {
      const fill: FillSymbolizer = { kind: 'Fill', color: '#ff0000', fillOpacity: 0.5 };
      expect(fillToMapfileStyle(fill)).toEqual({ color: '#FF000080' });
    });

    it('multiplies opacity and fillOpacity', () => {
      const fill: FillSymbolizer = {
        kind: 'Fill',
        color: '#73b2ff',
        opacity: 0.5,
        fillOpacity: 0.5,
      };
      // 0.25 * 255 = 63.75, rounded to 64 = 0x40
      expect(fillToMapfileStyle(fill)).toEqual({ color: '#73B2FF40' });
    });

    it('converts the outline with the alpha of opacity and outlineOpacity', () => {
      const fill: FillSymbolizer = {
        kind: 'Fill',
        color: '#ff0000',
        opacity: 0.5,
        outlineColor: '#000000',
        outlineOpacity: 0.5,
        outlineWidth: 2,
      };
      expect(fillToMapfileStyle(fill)).toEqual({
        color: '#FF000080',
        outlinecolor: '#00000040',
        width: 2,
        linecap: 'butt',
        linejoin: 'miter',
      });
    });

    it('gives no color for an outline-only fill', () => {
      const fill: FillSymbolizer = {
        kind: 'Fill',
        outlineColor: '#000000',
        outlineWidth: 2,
      };
      expect(fillToMapfileStyle(fill)).toEqual({
        outlinecolor: '#000000',
        width: 2,
        linecap: 'butt',
        linejoin: 'miter',
      });
    });

    it('uses the fill color for the outline when only outlineWidth is set', () => {
      const fill: FillSymbolizer = {
        kind: 'Fill',
        color: '#ff0000',
        fillOpacity: 0.5,
        outlineWidth: 2,
      };
      // fillOpacity does not apply to the outline, so the outline is opaque.
      expect(fillToMapfileStyle(fill)).toEqual({
        color: '#FF000080',
        outlinecolor: '#FF0000',
        width: 2,
        linecap: 'butt',
        linejoin: 'miter',
      });
    });

    it('writes no outline when neither outlineColor nor outlineWidth is set', () => {
      const fill: FillSymbolizer = { kind: 'Fill', color: '#ff0000' };
      expect(fillToMapfileStyle(fill)).toEqual({ color: '#FF0000' });
    });

    it('writes the outlineCap and outlineJoin of the style', () => {
      const fill: FillSymbolizer = {
        kind: 'Fill',
        outlineColor: '#000000',
        outlineCap: 'round',
        outlineJoin: 'bevel',
      };
      expect(fillToMapfileStyle(fill)).toEqual({
        outlinecolor: '#000000',
        linecap: 'round',
        linejoin: 'bevel',
      });
    });
  });

  describe('#lineToMapfileStyle', () => {
    it('converts an opaque color and the width', () => {
      const line: LineSymbolizer = { kind: 'Line', color: '#ff0000', width: 2 };
      expect(lineToMapfileStyle(line)).toEqual({
        color: '#FF0000',
        width: 2,
        linecap: 'butt',
        linejoin: 'miter',
      });
    });

    it('converts the opacity to the alpha of the color', () => {
      const line: LineSymbolizer = { kind: 'Line', color: '#ff0000', opacity: 0.5 };
      expect(lineToMapfileStyle(line)).toEqual({
        color: '#FF000080',
        linecap: 'butt',
        linejoin: 'miter',
      });
    });

    it('writes a black line and a warning when there is no color', () => {
      const line: LineSymbolizer = { kind: 'Line', width: 2, opacity: 0.5 };
      expect(lineToMapfileStyle(line).color).toBe('#00000080');
      expect(WARNINGS).toEqual([
        'Line color: no color is set. The default color is used instead.',
      ]);
    });

    it('writes the cap and join of the style', () => {
      const line: LineSymbolizer = {
        kind: 'Line',
        color: '#ff0000',
        cap: 'round',
        join: 'bevel',
      };
      expect(lineToMapfileStyle(line)).toEqual({
        color: '#FF0000',
        linecap: 'round',
        linejoin: 'bevel',
      });
    });

    it('converts the dasharray to the pattern', () => {
      const line: LineSymbolizer = { kind: 'Line', color: '#ff0000', dasharray: [5, 2] };
      expect(lineToMapfileStyle(line)).toEqual({
        color: '#FF0000',
        linecap: 'butt',
        linejoin: 'miter',
        pattern: [5, 2],
      });
    });

    it.each([
      { name: 'writes an odd list twice', dasharray: [5], pattern: [5, 5] },
      {
        name: 'cuts a list that is longer than 10 values',
        dasharray: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
        pattern: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
      },
      { name: 'writes no pattern for an empty list', dasharray: [], pattern: undefined },
      { name: 'writes no pattern for zeros', dasharray: [0, 0], pattern: undefined },
    ])('$name', ({ dasharray, pattern }) => {
      expect(lineToMapfileStyle({ kind: 'Line', dasharray }).pattern).toEqual(pattern);
    });

    it.each([
      { dashOffset: 1, initialgap: 6 },
      { dashOffset: 8, initialgap: 6 },
      { dashOffset: -1, initialgap: 1 },
      { dashOffset: 0, initialgap: undefined },
      { dashOffset: 7, initialgap: undefined },
    ])(
      'converts dashOffset $dashOffset to initialgap $initialgap for a pattern of 7',
      ({ dashOffset, initialgap }) => {
        const line: LineSymbolizer = { kind: 'Line', dasharray: [5, 2], dashOffset };
        expect(lineToMapfileStyle(line).initialgap).toEqual(initialgap);
      },
    );

    it('writes no pattern when a dash is a GeoStyler function', () => {
      const line: LineSymbolizer = {
        kind: 'Line',
        dasharray: [{ name: 'property', args: ['dash_len'] }, 2],
      };
      expect(lineToMapfileStyle(line)).not.toHaveProperty('pattern');
    });

    it('writes no initialgap without a dasharray', () => {
      const line: LineSymbolizer = { kind: 'Line', dashOffset: 1 };
      expect(lineToMapfileStyle(line)).not.toHaveProperty('initialgap');
    });
  });

  describe('#markToMapfileStyle', () => {
    it.each(['circle', 'square', 'triangle'] as const)(
      'converts the shape %s to the symbol name',
      (wellKnownName) => {
        const mark: MarkSymbolizer = { kind: 'Mark', wellKnownName, radius: 4 };
        expect(markToMapfileStyle(mark)).toEqual({ symbol: wellKnownName, size: 8 });
      },
    );

    it('writes size 6 when there is no radius', () => {
      const mark: MarkSymbolizer = { kind: 'Mark', wellKnownName: 'circle' };
      expect(markToMapfileStyle(mark)).toEqual({ symbol: 'circle', size: 6 });
    });

    it('converts the fill and stroke with their own alpha', () => {
      const mark: MarkSymbolizer = {
        kind: 'Mark',
        wellKnownName: 'circle',
        radius: 4,
        color: '#ff0000',
        opacity: 0.5,
        fillOpacity: 0.5,
        strokeColor: '#000000',
        strokeWidth: 2,
      };
      expect(markToMapfileStyle(mark)).toEqual({
        color: '#FF000040',
        outlinecolor: '#00000080',
        width: 2,
        symbol: 'circle',
        size: 8,
      });
    });

    it('applies strokeOpacity only to the outline', () => {
      const mark: MarkSymbolizer = {
        kind: 'Mark',
        wellKnownName: 'circle',
        color: '#ff0000',
        strokeColor: '#000000',
        strokeOpacity: 0.5,
      };
      expect(markToMapfileStyle(mark)).toEqual({
        color: '#FF0000',
        outlinecolor: '#00000080',
        symbol: 'circle',
        size: 6,
      });
    });

    it.each([
      { name: 'the stroke width is 0', strokeColor: '#000000', strokeWidth: 0 },
      { name: 'there is no stroke color', strokeColor: undefined, strokeWidth: 2 },
    ])('writes no outline when $name', ({ strokeColor, strokeWidth }) => {
      const mark: MarkSymbolizer = {
        kind: 'Mark',
        wellKnownName: 'circle',
        color: '#ff0000',
        strokeColor,
        strokeWidth,
      };
      expect(markToMapfileStyle(mark)).toEqual({
        color: '#FF0000',
        symbol: 'circle',
        size: 6,
      });
    });

    it('writes the offset without a change of direction', () => {
      const mark: MarkSymbolizer = {
        kind: 'Mark',
        wellKnownName: 'circle',
        offset: [2, -3],
      };
      expect(markToMapfileStyle(mark)).toEqual({
        symbol: 'circle',
        size: 6,
        offset: [2, -3],
      });
    });

    it.each<{ name: string; offset: MarkSymbolizer['offset'] }>([
      { name: 'it is 0 0', offset: [0, 0] },
      {
        name: 'a value is a GeoStyler function',
        offset: [{ name: 'property', args: ['dx'] }, 2],
      },
    ])('writes no offset when $name', ({ offset }) => {
      const mark: MarkSymbolizer = { kind: 'Mark', wellKnownName: 'circle', offset };
      expect(markToMapfileStyle(mark)).not.toHaveProperty('offset');
    });

    it.each([
      { rotate: 45, angle: -45 },
      { rotate: -30, angle: 30 },
      { rotate: 405, angle: -45 },
      { rotate: 0, angle: undefined },
      { rotate: 360, angle: undefined },
    ])('converts rotate $rotate to angle $angle', ({ rotate, angle }) => {
      const mark: MarkSymbolizer = { kind: 'Mark', wellKnownName: 'triangle', rotate };
      expect(markToMapfileStyle(mark)?.angle).toEqual(angle);
    });

    it.each<{ wellKnownName: WellKnownName; symbol: string }>([
      {
        wellKnownName: 'ttf://esri_11#0x21',
        symbol: 'ttf_esri_11_0x21',
      },
      {
        wellKnownName: 'ttf://ESRI Default Marker#0x21',
        symbol: 'ttf_ESRI_Default_Marker_0x21',
      },
      {
        wellKnownName: 'ttf://ESRI Oil, Gas, & Water#0xA1',
        symbol: 'ttf_ESRI_Oil__Gas____Water_0xa1',
      },
    ])(
      'converts the font character $wellKnownName to $symbol',
      ({ wellKnownName, symbol }) => {
        const mark: MarkSymbolizer = {
          kind: 'Mark',
          wellKnownName,
          radius: 5,
          color: '#000000',
        };
        expect(markToMapfileStyle(mark)).toEqual({
          color: '#000000',
          symbol,
          symbolComment: `source: ${wellKnownName}`,
          size: 10,
        });
      },
    );
  });

  describe('#markToMapfileStyle other shapes', () => {
    it.each(['star', 'shape://dot', 'brush://dense3'])(
      'keeps the shape name %s as the symbol name',
      (wellKnownName) => {
        const mark: MarkSymbolizer = {
          kind: 'Mark',
          wellKnownName: wellKnownName as WellKnownName,
        };
        expect(markToMapfileStyle(mark)).toEqual({ symbol: wellKnownName, size: 6 });
      },
    );

    it('writes drawn_shape for a drawn shape, with the shape in the comment', () => {
      const wellKnownName =
        'wkt://POLYGON((0.5 0, 0 0.5, -0.5 0, 0 -0.5, 0.5 0))' as WellKnownName;
      const mark: MarkSymbolizer = {
        kind: 'Mark',
        wellKnownName,
        radius: 4,
        color: '#ff0000',
      };
      expect(markToMapfileStyle(mark)).toEqual({
        color: '#FF0000',
        symbol: 'drawn_shape',
        symbolComment: `source: ${wellKnownName}`,
        size: 8,
      });
    });
  });

  describe('#iconToMapfileStyle', () => {
    it.each([
      {
        image: 'etc/img/subcat_1_30px.png',
        symbol: 'subcat_1_30px',
        symbolComment: 'source: etc/img/subcat_1_30px.png',
      },
      {
        image: 'https://data.geo.admin.ch/ch.meteoschweiz/images/nodata16.png?v=2',
        symbol: 'nodata16',
        symbolComment:
          'source: https://data.geo.admin.ch/ch.meteoschweiz/images/nodata16.png?v=2',
      },
      {
        image: 'C:\\Users\\me\\symbols\\park.svg',
        symbol: 'park',
        symbolComment: 'source: C:\\Users\\me\\symbols\\park.svg',
      },
    ])(
      'converts the image $image to the symbol $symbol',
      ({ image, symbol, symbolComment }) => {
        const icon: IconSymbolizer = { kind: 'Icon', image };
        expect(iconToMapfileStyle(icon)).toEqual({ symbol, symbolComment });
      },
    );

    it('converts an embedded image to embedded_image', () => {
      const icon: IconSymbolizer = {
        kind: 'Icon',
        image: 'data:image/png;base64,iVBORw0KGgo=',
      };
      expect(iconToMapfileStyle(icon)).toEqual({
        symbol: 'embedded_image',
        symbolComment: 'source: embedded image/png',
      });
    });

    it('keeps the whole URL as the name when it has no file name', () => {
      const icon: IconSymbolizer = { kind: 'Icon', image: 'http://server/icons/' };
      expect(iconToMapfileStyle(icon)?.symbol).toBe('http://server/icons/');
    });

    it('converts the size, rotation, offset and opacity', () => {
      const icon: IconSymbolizer = {
        kind: 'Icon',
        image: 'nodata16.png',
        size: 16,
        rotate: 90,
        offset: [2, -3],
        opacity: 0.5,
      };
      expect(iconToMapfileStyle(icon)).toEqual({
        symbol: 'nodata16',
        symbolComment: 'source: nodata16.png',
        size: 16,
        angle: -90,
        offset: [2, -3],
        opacity: 50,
      });
    });

    it('writes no opacity for an opaque icon', () => {
      const icon: IconSymbolizer = { kind: 'Icon', image: 'nodata16.png', opacity: 1 };
      expect(iconToMapfileStyle(icon)).not.toHaveProperty('opacity');
    });

    it.each<{ kind: string; image: IconSymbolizer['image'] }>([
      { kind: 'GeoStyler function', image: { name: 'property', args: ['icon_path'] } },
      {
        kind: 'sprite',
        image: { source: 'sprite.png', position: [0, 0], size: [16, 16] },
      },
    ])('writes no STYLE and a warning when the image is a $kind', ({ image }) => {
      expect(symbolizerToMapfileStyles({ kind: 'Icon', image })).toEqual([]);
      expect(WARNINGS).toEqual([
        `Cannot read the image ${JSON.stringify(image)} in Icon image. ` +
          'Only a file path, a URL or a data URI is currently accepted. ' +
          'The icon is not written.',
      ]);
    });

    it('writes no STYLE and no warning when there is no image', () => {
      expect(symbolizerToMapfileStyles({ kind: 'Icon' })).toEqual([]);
      expect(WARNINGS).toEqual([]);
    });
  });
});
