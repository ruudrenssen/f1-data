import { defineConfig } from 'astro/config';
import { siteFonts } from './src/fonts/siteFontsProvider.ts';

// Both families come from local files through our own provider; see src/fonts/README.md.
const provider = siteFonts();

export default defineConfig({
  fonts: [
    {
      // Headings. Proprietary to Formula One: read src/fonts/README.md before deploying publicly.
      provider,
      name: 'Formula1',
      cssVariable: '--font-formula1',
      weights: [400, 700, 900],
      styles: ['normal'],
      fallbacks: ['sans-serif'],
    },
    {
      // Everything else. SIL Open Font License, see src/assets/fonts/titillium-web/OFL.txt.
      provider,
      name: 'Titillium Web',
      cssVariable: '--font-titillium',
      weights: [400, 600, 700],
      styles: ['normal'],
      subsets: ['latin', 'latin-ext'],
      fallbacks: ['sans-serif'],
    },
  ],
});
