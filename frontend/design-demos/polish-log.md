# Plotter layout review

The first desktop captures showed clipped thumbnails in the cabinet, an extra band above the worktable paper and a contrasting mat around the article illustration. The final layouts constrain thumbnail grid tracks to the available space, place the desktop worktable dimensions on the bed and give the article print a continuous paper surface. The action and position colors now use the same mint token as the puzzle tools.

The final desktop captures are in screens/. At 375 pixels wide, each player fits horizontally and the slider sits inside the first 812 pixels. The worktable offers a drawing picker near the title on phones, and the cabinet places the current print above its library. The article player followed a same-origin host through light, dark and system theme changes.

Build the review with `bun run --bun build:design` from frontend/ after the main workspace build. It is served at `/design-demos/` by the local Vpyper server. A new default workspace build clears the design output. The review sources and screenshots are retained here.

## Production worktable

At widths of 701–780 CSS pixels, a leftover phone rule set the filename margin to −6px. The title and filename now share a header with an explicit row gap and separate line heights. The speed and example pickers use a native select with an inset chevron. Both the main entry and the worktable review load the same UI.

## Opening drawings and preview inks

The old loading row pushed the bed, timeline and gallery down 40px at a 1280px viewport. Finishing a switch from Woven cube to Guilloché rosette then shortened the pen list and moved the gallery 53px above its original position. Loading now appears inside the bed and on the requested tile. The inspector reserves room for the three pens used by the examples. The bed, scrubber and gallery kept the same positions throughout all five selections at 375px, 744px and 1280px.

The sheet takes its surface color from the theme, and the same ink treatment colors the canvas, layer dots and transparent thumbnails. The first dark-mode capture showed that fine lines lost definition at thumbnail size. A second pass increased their visibility and kept 14px of horizontal padding inside the worktable tiles. The Desmos thumbnail shows the two actual plotted outlines, including the perimeter of its source background. Exporting Woven cube still gives the original three SVG ink colors.
