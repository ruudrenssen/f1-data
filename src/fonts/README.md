# Fonts

- **Formula1** (Regular 400, Bold 700, Black 900): headings, from `src/assets/fonts/formula1/`.
- **Titillium Web** (400, 600, 700; latin and latin-ext): all other text, from `src/assets/fonts/titillium-web/`.
  SIL Open Font License (OFL.txt there), taken from the `@fontsource/titillium-web` package.

Both are served by our own Astro font provider, `siteFontsProvider.ts`: no network or font service at build time.

The Formula1 typeface belongs to Formula One and has no public licence. Keep this repository private,
and don't deploy the site publicly with these files unless you have permission. To drop them, remove
the Formula1 entry from `astro.config.mjs` and set `--font-display` in `src/layouts/Base.astro` to
`var(--font-titillium)`.
