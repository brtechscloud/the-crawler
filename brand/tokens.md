# The Crawler · Visual identity 01

Keep the interface as light as a reading list. A continuous path turns back on itself to form a C. A single orange point marks a finding. Repeated checks follow the same route, while AI picks out the useful detail.

## Colour

| CSS property | Value     | Use                                                  |
| ------------ | --------- | ---------------------------------------------------- |
| `--tc-ink`   | `#122F30` | Names, headlines, reading text, dark surface         |
| `--tc-teal`  | `#006D62` | Primary action, focused link, path of the mark       |
| `--tc-ember` | `#FF6538` | One mark of discovery, always paired with text in UI |
| `--tc-mist`  | `#E1F2EB` | Selected item, quiet illustration ground             |
| `--tc-paper` | `#F7F9F6` | Page background                                      |
| `--tc-white` | `#FFFFFF` | Writing surfaces, text on teal                       |
| `--tc-muted` | `#586D6B` | Secondary labels on white or paper                   |
| `--tc-line`  | `#D9E4DF` | Decorative hairlines only                            |

For the reversed mark use white with `#FF815B` on ink. Keep orange out of small text. Use an icon and a literal message for errors.

## Type

- Inter Variable 600, 26/32 px for a page title, tracking −0.03 em. Cap at 30 px.
- Inter Variable 570, 18/25 px for a section heading. Inter 420, 15/23 px for copy. Inter 540, 14/20 px for controls.
- IBM Plex Mono Medium 500, 13/20 px, for next run, interval, and output examples. Use Inter tabular figures for full tables.
- Preserve diacritics in both locales. Examples: “Următoarea rulare la 14:30” and “Next run at 14:30”.

## Application

Start with a slim wordmark and horizontal navigation above one centred column, 1080–1160 px wide. Keep 40–64 px outer margins, 20 px on mobile. Show jobs in a continuous list, with time, subject and the newest finding aligned along one row. Use 20–24 px vertical padding and quiet rules between subjects. Move actions onto a second line at narrow widths. A single primary action, compact outline icons, sentence case and generous white space are enough.

A fine dotted time trace can connect past checks to a labelled next run. Use the orange dot once to identify a new result. Let an active check travel along the path for 600 ms, then settle. Respect reduced motion. Show only real timestamps and counts in the product. Keep illustrations for introductions and empty states.

## Mark

Use `mark.svg` on paper, `mark-light.svg` on ink, `mark-mono.svg` for one-colour output. At 32 px the minimum clear space on each side is 8 px. Minimum standalone width 16 px. Wordmark uses “The Crawler” in Inter 620, tracking −0.035 em, at 20 px with a 30 px symbol and 10 px gap.

Use the outlined `logo.svg` or `logo-light.svg` for horizontal placements at least 112 px wide. Keep the ratio of 324 × 64. Both files include the lettering as paths so they render independently of installed fonts.

## Files and usage

- Open `index.html` directly for Romanian. Use the EN button for English, or load `index.html?lang=en` on a web server. The print action exports the current language in five landscape pages.
- Import `tokens.css` to use the CSS properties. Keep the adjacent `fonts/` directory intact, including the Latin Extended files for Romanian glyphs.
- The packaged web fonts are Inter Variable (100–900) and IBM Plex Mono Medium (500), from `@fontsource-variable/inter` and `@fontsource/ibm-plex-mono` 5.3.2. Both are distributed under SIL OFL 1.1. Preserve the two licence notices in `fonts/` when distributing the font files.
- The PNG illustrations are for editorial use. Their original generation prompts are in `prompts.md`.
