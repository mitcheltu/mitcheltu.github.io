# Portfolio visual direction

Current refinement: the landing page is now a quieter keyboard of six pastel project keycaps. Pressing a key slowly depresses it and reveals the longer description and links; another press releases it. Default content is limited to the title and a short caption. Divider lines, visible skill lists, and long experience descriptions have been removed. A short introduction and optional experience disclosure keep the résumé available without crowding the page. Scroll entrances take 1.4 seconds and respect reduced-motion preferences. The CRT and forest remain implemented but are not mounted or linked from the landing page.

The research below records the original visual direction.

Research: Mini Motorways and Townscaper, 18 September 2026.

Primary references:
- Dinosaur Polo Club: https://dinopoloclub.com/games/mini-motorways/
- Mini Motorways official screenshots: https://store.steampowered.com/app/1127500/Mini_Motorways/
- Townscaper official description and screenshots: https://store.steampowered.com/app/1291340/Townscaper/

The following are design interpretations of the references, not claims about the games' implementation.

| Element | Inspiration | Portfolio treatment |
| --- | --- | --- |
| Background | Mini Motorways' quiet map fields and dark palette | Near-black charcoal with a very faint static dot grid; no moving background |
| Color | Distinct destinations in Mini Motorways; Townscaper's painted buildings | Muted coral, blue, mint, ochre and lilac on project illustrations; readable cream text |
| Buttons | Compact, rounded game controls | Rounded pills, solid surfaces, short press movement and clear keyboard focus |
| Project art | Road connections and miniature architecture | Original SVG miniature maps; small block buildings with shaded sides |
| Cards | Townscaper's gentle depth | Rounded tiles, shallow shadows and a restrained hover lift |
| Navigation | Minimal controls around the main activity | Small top navigation; projects remain first; all six recent projects stay visible |
| Experience | Map routes and destination markers | A simple vertical line with colored stops |
| Computer | Townscaper's object-first interactions | Beige 1990s CRT with vents, chunky bezel, green power LED, wired two-button mouse and static keyboard |
| Entry | Direct manipulation and spatial continuity | Click the powered-off computer at 45 degrees; animate forward into a nearly full-window monitor with its rim visible |
| Accessibility | Preserve clarity alongside playfulness | Labeled power/close controls, modal focus containment, Escape exit, reduced-motion support |
| Performance | Keep the decorative interface cheap | CSS 3D housing and static SVG art; the forest loads only after power-on and pauses in a hidden tab |

Potential future refinements: distinct project-specific miniature models, a day/night palette toggle, and optional muted UI sounds. These are not added automatically: they would need additional content or preferences.


## Cube interaction refinement

Use separate CSS 3D front, top, and side planes instead of stacked flat shadows. Titles and captions live on the front; the map illustration is on top. Peer cubes descend through a clipped surface before fading away. The selected cube follows a transform-only layout animation with a small overshoot and settling phase. A static, low-resolution SVG darkens the viewport edges with a dithered pixel fade, replacing the former local pale halo. Reduced motion disables travel and the bounce.

Research references: [CSS 3D boxes](https://3dtransforms.desandro.com/box), [Motion spring animation](https://motion.dev/docs/spring), and [transform-based layout transitions](https://motion.dev/docs/layout-animations). These support using DOM faces and spring-like transform motion for this UI; the implementation uses the existing Web Animations API without adding another library or WebGL renderer.


## Personal interface refinement

Keep the deep, press-and-release keycaps. Surround them with a custom MT monogram, a compact icon navigation bar, stronger section typography, a concise profile panel, an education card using the supplied résumé, an animated experience disclosure, and a prominent email action with quieter social links. The type hierarchy follows the principles illustrated by [Geist typography](https://vercel.com/geist/typography), using local system fonts and custom components. The palette matches the keycaps; no third-party component runtime or external font request is required.
