import { parseMapfile } from './mapfile2js/parseMapfile';
import { stringifyMapfileLayer } from './mapfile2js/stringifyMapfile';
import { mapfileLayerToGeoStylerStyle } from './MapfileStyleReader';
import { styleToMapfileLayer } from './MapfileStyleWriter';
import { WARNINGS } from './Useful';
import {
  StyleParser,
  Style,
  ReadStyleResult,
  UnsupportedProperties,
  WriteStyleResult,
} from 'geostyler-style';
import { Mapfile } from './mapfile2js/mapfileTypes';

/**
 * The Result of the readMultiStyle function.
 */
export type ReadStyleMultiResult = {
  warnings?: string[];
  unsupportedProperties?: UnsupportedProperties;
  /**
   * The geostyler-style array as read by the parser.
   */
  output?: Style[];
  errors?: Error[];
};

export type ConstructorParams = Record<string, unknown>;

/**
 * This parser can be used with the GeoStyler.
 * It implements the GeoStyler-Style StyleParser interface.
 *
 * @class MapfileStyleParser
 * @implements StyleParser
 */
export class MapfileStyleParser implements StyleParser<string> {
  /**
   * The name of the Mapfile Style Parser.
   */
  public static title = 'Mapfile Style Parser';

  title = 'Mapfile Style Parser';

  symbolsPath = `${process.cwd()}/symbols.sym`;

  unsupportedProperties: UnsupportedProperties = {
    Symbolizer: {
      support: 'partial',
      info: 'Read only',
    },
    Filter: {
      support: 'partial',
      info: 'Read only',
    },
    Function: 'none',
    ScaleDenominator: {
      support: 'partial',
      info: 'Read only',
    },
  };

  constructor(opts?: ConstructorParams) {
    Object.assign(this, opts);
  }

  /**
   * The readStyle implementation of the GeoStyler-Style StyleParser interface.
   * It reads one mapfile LAYER as a string and returns a Promise.
   * If there are multiple LAYER, only the first will be read and returned.
   * The Promise itself resolves containing a GeoStyler-Style Style.
   *
   * @param  {string} mapfileString A Mapfile as a string.
   * @return {Promise} The Promise resolving containing the GeoStyler-Style Style.
   */
  readStyle(mapfileString: string): Promise<ReadStyleResult> {
    return new Promise<ReadStyleResult>((resolve) => {
      try {
        // Start with an empty list, because all reads and writes share it.
        WARNINGS.length = 0;
        const mapfile: Mapfile = parseMapfile(mapfileString, this.symbolsPath);
        const mapfileLayers = mapfile.map.layers || [];
        if (mapfileLayers.length > 1) {
          throw new Error(
            'Cannot read multiple LAYER in one file. Use method readMultiStyles instead.',
          );
        }
        const geoStylerStyle: Style = mapfileLayerToGeoStylerStyle(mapfileLayers[0]);
        resolve({
          output: geoStylerStyle,
          warnings: [...WARNINGS],
        });
      } catch (error) {
        resolve({
          errors: [error],
        });
      }
    });
  }

  /**
   * Same as readStyle but read mutliple LAYER in a mapfile.
   *
   * @param  {string} mapfileString A Mapfile as a string.
   * @return {Promise} The Promise resolves containing an array of GeoStyler-Style Style.
   */
  readMultiStyles(mapfileString: string): Promise<ReadStyleMultiResult> {
    return new Promise<ReadStyleMultiResult>((resolve) => {
      try {
        // Start with an empty list, because all reads and writes share it.
        WARNINGS.length = 0;
        const mapfile: Mapfile = parseMapfile(mapfileString, this.symbolsPath);
        const mapfileLayers = mapfile.map.layers || [];
        const geoStylerStyles: Style[] = mapfileLayers.map((layer: any) => {
          return mapfileLayerToGeoStylerStyle(layer);
        });
        resolve({
          output: geoStylerStyles,
          warnings: [...WARNINGS],
        });
      } catch (error) {
        resolve({
          errors: [error],
        });
      }
    });
  }

  /**
   * The writeStyle implementation of the GeoStyler-Style StyleParser interface.
   * It reads a GeoStyler-Style Style and returns a Promise.
   * The Promise itself resolves with a Mapfile string.
   *
   * @param {Style} geoStylerStyle A GeoStyler-Style Style.
   * @return {Promise} The Promise resolving with the Mapfile as a string.
   */
  writeStyle(geoStylerStyle: Style): Promise<WriteStyleResult<string>> {
    return new Promise<WriteStyleResult<string>>((resolve) => {
      try {
        // Start with an empty list, because all reads and writes share it.
        WARNINGS.length = 0;
        const mapfileLayer = styleToMapfileLayer(geoStylerStyle);
        const mapfileString = stringifyMapfileLayer(mapfileLayer);
        resolve({
          output: mapfileString,
          warnings: [...WARNINGS],
        });
      } catch (error) {
        resolve({
          errors: [error],
        });
      }
    });
  }
}

export default MapfileStyleParser;
