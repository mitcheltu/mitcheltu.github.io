/**
 * Shared SVG filter definitions, rendered once near the top of the page and
 * referenced by CSS `filter: url(#…)` elsewhere.
 *
 * The element itself is zero-size and hidden from assistive tech — it only
 * exists to host <defs>.
 */
export function PaperDefs() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width="0"
      height="0"
      style={{ position: 'absolute' }}
    >
      <defs>
        {/*
          Paper grain. Desaturated fine turbulence, multiplied over everything.
          An SVG filter costs a few hundred bytes and no network request, unlike
          a noise PNG, and breaking up flat colour is what keeps a page this
          green from looking like plastic.
        */}
        <filter id="paper-grain" colorInterpolationFilters="sRGB">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.75"
            numOctaves={4}
            stitchTiles="stitch"
            result="grain"
          />
          <feColorMatrix type="saturate" values="0" />
        </filter>
      </defs>
    </svg>
  );
}
