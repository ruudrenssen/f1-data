import { describe, expect, it } from 'vitest';
import { pathToFileURL } from 'node:url';
import { siteFonts } from '../../src/fonts/siteFontsProvider';

const provider = siteFonts();
provider.init!({ root: pathToFileURL(`${process.cwd()}/`), storage: {} as never, fetch: fetch });
const resolve = (familyName: string, weights: string[], subsets = ['latin']) =>
  provider.resolveFont({ familyName, weights, styles: ['normal'], subsets, formats: ['woff2'], options: undefined }) as { fonts: { weight: string; src: { url: string }[]; unicodeRange?: string[] }[] } | undefined;

describe('siteFonts provider', () => {
  it('serves the three Formula1 weights from local files', () => {
    const { fonts } = resolve('Formula1', ['400', '700', '900'])!;
    expect(fonts.map((f) => f.weight)).toEqual(['400', '700', '900']);
    expect(fonts[2].src[0].url).toMatch(/formula1\/Formula1-Black\.woff2$/);
  });

  it('splits Titillium Web into latin and latin-ext faces with unicode ranges', () => {
    const { fonts } = resolve('Titillium Web', ['600'], ['latin', 'latin-ext'])!;
    expect(fonts).toHaveLength(2);
    expect(fonts.every((f) => f.unicodeRange?.length)).toBe(true);
  });

  it('skips weights a family lacks and ignores unknown families', () => {
    expect(resolve('Formula1', ['300']))!.toEqual({ fonts: [] });
    expect(resolve('Comic Sans', ['400'])).toBeUndefined();
  });

  it('reports what each family can serve', () => {
    expect(provider.getFontProperties!({ familyName: 'Titillium Web' })).toMatchObject({ weights: ['400', '600', '700'], subsets: ['latin', 'latin-ext'] });
  });
});
