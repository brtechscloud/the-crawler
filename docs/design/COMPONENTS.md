# The Crawler UI

The browser reads a `Snapshot` and sends commands. All components below live in [src/client](../../src/client). Keep validation, field formatting, filtering and export rules in the existing shared modules. A job name, URL or model response is untrusted text.

## Foundations

[Brand tokens](../../brand/tokens.css) supply the fonts, colours, controls, width, row spacing, focus and motion. [styles.css](../../src/client/styles.css) imports them once. Include the local fonts and preserve their licences. Use the [illustrated guide](../../brand/index.html) to review both languages, download the artwork and check colours. Keep page-specific geometry in jobs.css, results.css, editor.css or history.css.

| Component                               | Purpose and contract                                                                                                                                                                             |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| AppHeader, Language                     | Pass current page, workspace mode and navigation callback. The selected tab has an underline and `aria-current`. The mobile menu exposes expanded state. Escape closes it and restores focus.    |
| PageHeader, NextRun                     | One visible page title. Pass an optional scene and `compact` for secondary pages. NextRun finds the earliest enabled, unarchived job with a known timestamp.                                     |
| BrandIllustration, CategoryIllustration | Same-origin, transparent SVGs in [brand/art](../../brand/art). Pick a scene by name. Categories derive from the subject and fall back to a page or magnifier. All drawings are decorative.       |
| Button, IconButton                      | Use one primary action per group. Use quiet for adjacent text actions. Give icons an accessible label and a matching title. Use `type="button"` inside forms unless submitting.                  |
| SearchInput, Toggle                     | Pass label and value or checked state. Text changes and switch commands are controlled by the parent. Use a stable label that includes the job name. Space activates the switch.                 |
| ConfirmationDialog, ListingDetails      | Native modal dialogs with labelled headings and Escape support. Confirmation receives a consequence, a verb and callbacks for both outcomes. Render the dialog only while open.                  |
| Inputs and feedback                     | Use native number, search, date, select and textarea elements with visible labels or accessible names. Use status for progress and notices, alert for validation errors. Icons support the text. |

## Page behaviour

- **Overview** uses Activity to display the five latest runs in chronological order. Select a dot to inspect a run. The job prompt opens an editable preview, with a separate action to save it paused. Findings opens the same details dialog as Results.
- **Jobs** uses JobRow for monitored and archived subjects. The title opens filtered results, and the most recent status opens history. The switch controls recurrence. Run now can start a paused job. Archive pauses the schedule and keeps prior observations. Restore always returns a paused job.
- **JobEditor** shares a single input across general settings, sources, field templates and scheduling. Schedule exposes a compact editor and a full set of presets. SchedulePreview labels the local estimate until a saved time is available. The client never writes a next-run timestamp.
- **Results** groups by job. ResultRow uses visible fields for the reading layout. Switch to columns for all visible custom fields. First seen follows the reader’s local calendar day. The date and filters apply before sorting and export. Click a live title or domain to open its source in another tab. Demo and local fixtures disable external listing links.
- **History** expands a run on request. SavedItems fetches its own field definitions and observations. Show a failed read separately from a completed check with zero findings.
- **Archive** offers text and result-presence filters. A job without retained listings can still have execution history.
- **SEO** appears when the owner workspace supplies its monitor. Opening the monitor reads the report separately. The public demo has no report or navigation entry.

## Review checklist

Use the public fixture workspace in English and Romanian. Check keyboard navigation, magnification, reduced motion and error recovery. At desktop width compare aligned columns. At tablet width compare the two-row layout. On mobile check that job name, source, times, status, switch and actions fit without horizontal scrolling. Try opening a result with an unusually long title and closing it with Escape.

Run `npm run check` and `npm run test:e2e` with the project development server stopped. The local browser tests exercise the offline demo and the mock Agent, including two-tab updates. They do not invoke paid browser rendering or AI.
