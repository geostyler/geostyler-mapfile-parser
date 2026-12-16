import { describe, expect, it } from 'vitest';
import { ComparisonFilter } from 'geostyler-style';
import { getFilterFromMapfileExpression } from './MapfileStyleReader';

describe('MapfileStyleReader', () => {
  describe('#getFilterFromMapfileExpression', () => {
    it('is defined', () => {
      expect(getFilterFromMapfileExpression).toBeDefined();
    });

    it('can parse simple expression', () => {
      const mapfileExpression = '( "[attribute_name]" == "string_literal" )';
      const geoStylerFilter = getFilterFromMapfileExpression(mapfileExpression);
      expect(geoStylerFilter).toEqual([
        '==',
        'attribute_name',
        'string_literal',
      ] as ComparisonFilter);
    });
  });
});
