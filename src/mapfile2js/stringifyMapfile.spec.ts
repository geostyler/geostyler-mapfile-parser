import { describe, expect, it } from 'vitest';
import { stringifyMapfileLayer } from './stringifyMapfile';

describe('stringifyMapfileLayer', () => {
  it('writes the blocks with indentation and END', () => {
    const text = stringifyMapfileLayer({
      name: 'buildings',
      classes: [
        {
          name: 'all',
          styles: [
            {
              color: '#FF0000',
              outlinecolor: '#00000040',
              width: 2,
              linecap: 'butt',
              linejoin: 'miter',
            },
          ],
        },
      ],
    });
    expect(text).toBe(
      [
        'LAYER',
        '  NAME "buildings"',
        '  CLASS',
        '    NAME "all"',
        '    STYLE',
        '      COLOR "#FF0000"',
        '      OUTLINECOLOR "#00000040"',
        '      WIDTH 2',
        '      LINECAP BUTT',
        '      LINEJOIN MITER',
        '    END',
        '  END',
        'END',
        '',
      ].join('\n'),
    );
  });

  it('writes PATTERN on one line with its END, then INITIALGAP', () => {
    const text = stringifyMapfileLayer({
      classes: [{ styles: [{ pattern: [5, 2], initialgap: 6 }] }],
    });
    expect(text).toContain('      PATTERN 5 2 END\n      INITIALGAP 6\n    END\n');
  });

  it('writes the SYMBOL name in quotes, then SIZE, ANGLE and OFFSET', () => {
    const text = stringifyMapfileLayer({
      classes: [{ styles: [{ symbol: 'circle', size: 8, angle: -45, offset: [2, -3] }] }],
    });
    expect(text).toContain(
      '      SYMBOL "circle"\n      SIZE 8\n      ANGLE -45\n      OFFSET 2 -3\n    END\n',
    );
  });

  it('writes the SYMBOL comment on the same line', () => {
    const text = stringifyMapfileLayer({
      classes: [
        {
          styles: [{ symbol: 'drawn_shape', symbolComment: 'source: wkt://POINT(0 0)' }],
        },
      ],
    });
    expect(text).toContain('      SYMBOL "drawn_shape"  # source: wkt://POINT(0 0)\n');
  });

  it('cuts a comment longer than 80 characters', () => {
    const comment = 'x'.repeat(100);
    const text = stringifyMapfileLayer({
      classes: [{ styles: [{ symbol: 'circle', symbolComment: comment }] }],
    });
    expect(text).toContain(`SYMBOL "circle"  # ${'x'.repeat(80)}...\n`);
  });

  it('writes OPACITY after OFFSET', () => {
    const text = stringifyMapfileLayer({
      classes: [{ styles: [{ symbol: 'nodata16', offset: [2, -3], opacity: 50 }] }],
    });
    expect(text).toContain('      OFFSET 2 -3\n      OPACITY 50\n    END\n');
  });

  it('writes no NAME when the name is undefined', () => {
    expect(stringifyMapfileLayer({ classes: [] })).toBe('LAYER\nEND\n');
  });
});
