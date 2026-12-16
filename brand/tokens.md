# The Crawler · Visual identity 02

[Open the illustrated guide](index.html) · [Print edition](the-crawler.pdf) · [CSS properties](tokens.css)

## Product and voice

The Crawler revisits public pages at a chosen interval. A small spider follows a thread from one check to the next. Give readers the outcome first, its source second, and a way to investigate. Use short sentences, natural Romanian or English, and local dates. Preserve job names in the language the owner used. “No new listings. Next check at 14:30.” is more useful than “Success, 0 items.” Distinguish a blocked page, a partial run and a successful run with zero matches.

## Colour

- `--tc-ink` · `#102E2B` · Headings and body
- `--tc-teal` · `#006F63` · Active controls, links and primary actions
- `--tc-teal-hover` · `#005D53` · Primary hover
- `--tc-teal-dark` · `#004E46` · Selected navigation text
- `--tc-ember` · `#F7733C` · Small highlights with a text label
- `--tc-mist` · `#E2F3ED` · Selected backgrounds
- `--tc-mint` · `#EFF8F4` · Quiet hover surface
- `--tc-paper` · `#F8FAF8` · Page
- `--tc-white` · `#FFFFFF` · Editing surface
- `--tc-ivory` · `#FCFBF8` · Illustrations
- `--tc-cream` · `#F3ECE3` · Paper in illustrations
- `--tc-muted` · `#52635F` · Secondary text
- `--tc-dim` · `#647570` · Metadata on white or paper
- `--tc-line` · `#DDE5E1` · Decorative rules only
- `--tc-control-line` · `#81938C` · Control boundaries
- `--tc-success` · `#087565` · Completed
- `--tc-warning` · `#A96516` · Warning icon
- `--tc-error` · `#C44242` · Failure icon
- `--tc-peach` · `#FFF0E8` · Error background
- `--tc-warning-text` · `#875012` · Warning text
- `--tc-error-text` · `#A53535` · Error text

Ink on paper measures 13.83:1, white on teal 6.08:1, muted on paper 6.05:1. Keep small text at 4.5:1 or higher and meaningful graphics at 3:1. Pair colour with a label or icon. Keep the orange dot out of body copy.

## Typography and spacing

Source Serif 4 at 600 gives page titles their editorial voice, 40–52 px on large screens and 34 px on mobile. Inter at 570 leads sections at 23 px, with 18 px subheads, 15–18 px row titles, 15–16 px copy and controls, 13–14 px metadata. Keep data columns legible with tabular figures. IBM Plex Mono Medium at 13 px is reserved for technical values, templates and logs.

Use 4, 8, 12, 16, 20, 24, 32, 48 and 64 px spaces. Centre content at a maximum of 1232 px. Allow 32–64 px side gutters on larger screens, 20 px on mobile. Keep the desktop header near 80 px. Separate job rows by hairlines and leave room for their illustrations. Keep settings, editing and long results compact.

## Mark and artwork

Use [logo.svg](logo.svg) on paper or [logo-light.svg](logo-light.svg) on dark ink at a minimum width of 112 px. Keep the 324 × 64 ratio. The letters have been converted to outlines. Use [mark.svg](mark.svg), [the reverse](mark-light.svg) or [the one-colour version](mark-mono.svg) at 16 px or larger. Leave a quarter of the symbol width free on all sides. Never stretch or place on a busy image. The original logo keeps its own ink colours.

In [art/](art/), every drawing is an independent transparent SVG. Use one spider per introduction. Its eight legs, teal stipple, white eyes and fine silk stay consistent. Change the gaze, paper and object to distinguish a schedule, result or archive. Keep the full 640 × 260 frame for page introductions and 234 × 195 for empty and error states. Category drawings use a 100 × 78 frame with a single warm detail. They identify subjects visually and never stand in for buttons. Preserve their intrinsic proportions, use empty alt text next to descriptive labels and keep the original standalone 3D experiments in images/ out of the interface.

## Files

Open index.html locally and switch languages with RO or EN. Print the current language to export seven landscape pages. To reuse tokens, import tokens.css with its adjacent fonts/ folder. Source Serif 4 (200–900), Inter Variable (100–900) and IBM Plex Mono Medium (500) are local Latin and Latin Extended web fonts from Fontsource 5.3.2. Preserve their three SIL OFL licences when distributing.

[Interface decisions and components](../docs/design/COMPONENTS.md) · [Product critique](../docs/design/DESIGN_VISION.md)
