import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { FontProvider } from 'astro';

/** One woff2 file of a family: its weight and, for split subsets, the subset and code points it covers. */
interface Face { weight: string; file: string; subset?: string; unicodeRange?: string[] }
interface Family { dir: string; faces: Face[] }

const LATIN = ['U+0000-00FF', 'U+0131', 'U+0152-0153', 'U+02BB-02BC', 'U+02C6', 'U+02DA', 'U+02DC', 'U+0304', 'U+0308', 'U+0329', 'U+2000-206F', 'U+20AC', 'U+2122', 'U+2191', 'U+2193', 'U+2212', 'U+2215', 'U+FEFF', 'U+FFFD'];
const LATIN_EXT = ['U+0100-02BA', 'U+02BD-02C5', 'U+02C7-02CC', 'U+02CE-02D7', 'U+02DD-02FF', 'U+0304', 'U+0308', 'U+0329', 'U+1D00-1DBF', 'U+1E00-1E9F', 'U+1EF2-1EFF', 'U+2020', 'U+20A0-20AB', 'U+20AD-20C0', 'U+2113', 'U+2C60-2C7F', 'U+A720-A7FF'];

const titillium = (weight: string): Face[] => [
  { weight, subset: 'latin', file: `TitilliumWeb-latin-${weight}.woff2`, unicodeRange: LATIN },
  { weight, subset: 'latin-ext', file: `TitilliumWeb-latin-ext-${weight}.woff2`, unicodeRange: LATIN_EXT },
];

/** Every family this site serves, with files under `src/assets/fonts/`. Only upright woff2 faces exist. */
const FAMILIES: Record<string, Family> = {
  Formula1: {
    dir: 'formula1',
    faces: [
      { weight: '400', file: 'Formula1-Regular.woff2' },
      { weight: '700', file: 'Formula1-Bold.woff2' },
      { weight: '900', file: 'Formula1-Black.woff2' },
    ],
  },
  'Titillium Web': { dir: 'titillium-web', faces: ['400', '600', '700'].flatMap(titillium) },
};

/**
 * Serves the site's fonts from local woff2 files, so builds need no network and no third-party
 * font service. Requested weights, subsets or styles a family lacks are skipped; Astro warns
 * about them through `getFontProperties`.
 */
export function siteFonts(): FontProvider {
  let root: URL;
  return {
    name: 'site-fonts',
    init(context) {
      root = new URL('src/assets/fonts/', context.root);
    },
    listFonts: () => Object.keys(FAMILIES),
    getFontProperties({ familyName }) {
      const family = FAMILIES[familyName];
      if (!family) return undefined;
      const unique = (xs: string[]) => [...new Set(xs)];
      return {
        weights: unique(family.faces.map((f) => f.weight)),
        styles: ['normal'],
        subsets: unique(family.faces.map((f) => f.subset ?? 'latin')),
        formats: ['woff2'],
      };
    },
    resolveFont({ familyName, weights, styles, subsets, formats }) {
      const family = FAMILIES[familyName];
      if (!family || !styles.includes('normal') || !formats.includes('woff2')) return undefined;
      const fonts = family.faces
        .filter((f) => weights.includes(f.weight) && subsets.includes(f.subset ?? 'latin'))
        .map((f) => ({ ...f, path: fileURLToPath(new URL(`${family.dir}/${f.file}`, root)) }))
        .filter((f) => existsSync(f.path))
        .map((f) => ({
          src: [{ url: f.path, format: 'woff2' }],
          weight: f.weight,
          style: 'normal',
          unicodeRange: f.unicodeRange,
          meta: f.subset ? { subset: f.subset } : undefined,
        }));
      return { fonts };
    },
  };
}
