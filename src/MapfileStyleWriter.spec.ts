import { describe, expect, it } from 'vitest';
import {
  FillSymbolizer,
  LineSymbolizer,
  MarkSymbolizer,
  Rule,
  Style,
} from 'geostyler-style';
import {
  fillToMapfileStyle,
  lineToMapfileStyle,
  markToMapfileStyle,
  ruleToMapfileClass,
  styleToMapfileLayer,
  symbolizerToMapfileStyles,
} from './MapfileStyleWriter';

describe('MapfileStyleWriter', () => {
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

  describe('#symbolizerToMapfileStyles', () => {
    it('writes no STYLE for a Mark with a shape that is not supported', () => {
      expect(symbolizerToMapfileStyles({ kind: 'Mark', wellKnownName: 'star' })).toEqual(
        [],
      );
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
      const line: LineSymbolizer = { kind: 'Line', dasharray: [5, 2] };
      expect(lineToMapfileStyle(line)).toEqual({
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
  });
});
