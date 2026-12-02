// Shift luminance toward the theme's foreground while retaining differences
// between pen hues. The last row preserves transparency in both SVG and canvas.
export default function PlotInkFilters() {
  return <svg width="0" height="0" className="ink-filters" aria-hidden="true" focusable="false">
    <defs>
      <filter id="plot-thumbnail-weight">
        <feComponentTransfer><feFuncA type="linear" slope="2.4" /></feComponentTransfer>
      </filter>
      <filter id="plot-ink-light" colorInterpolationFilters="sRGB">
        <feColorMatrix values="
           .86 -.46 -.05 0 .06
          -.14  .54 -.05 0 .09
          -.14 -.46  .95 0 .10
             0    0    0 1   0" />
      </filter>
      <filter id="plot-ink-dark" colorInterpolationFilters="sRGB">
        <feColorMatrix values="
           .83 -.57 -.06 0 .68
          -.17  .43 -.06 0 .73
          -.17 -.57  .94 0 .73
             0    0    0 1   0" />
      </filter>
    </defs>
  </svg>
}
