# Plotter layout review

The first desktop captures showed clipped thumbnails in the cabinet, an extra band above the worktable paper and a contrasting mat around the article illustration. The final layouts constrain thumbnail grid tracks to the available space, place the desktop worktable dimensions on the bed and give the article print a continuous paper surface. The action and position colors now use the same mint token as the puzzle tools.

The final desktop captures are in screens/. At 375 pixels wide, each player fits horizontally and the slider sits inside the first 812 pixels. The worktable offers a drawing picker near the title on phones, and the cabinet places the current print above its library. The article player followed a same-origin host through light, dark and system theme changes.

Build the review with `bun run --bun build:design` from frontend/ after the main workspace build. It is served at `/design-demos/` by the local Vpyper server. A new default workspace build clears the design output. The review sources and screenshots are retained here.

## Production worktable

At widths of 701–780 CSS pixels, a leftover phone rule set the filename margin to −6px. The title and filename now share a header with an explicit row gap and separate line heights. The speed and example pickers use a native select with an inset chevron. Both the main entry and the worktable review load the same UI.
