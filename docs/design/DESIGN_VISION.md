# The Crawler design review

The first question on Jobs is “when will this source run again?” The reference answers it with the first line of useful data. A second question, “what happened last time?”, has a separate answer in each row. This distinction matters when a successful crawl belongs to a paused schedule.

[Desktop in English](jobs.png) · [Mobile in Romanian](jobs-mobile.png) · [Brand guide](../../brand/index.html) · [Components](COMPONENTS.md)

![The Jobs view with three monitored subjects and the next scheduled check](jobs.png)

## Reading the reference

The reference has three horizontal bands. The header tells the reader where they are and which workspace they are using. The introduction pairs a fact about the current schedule with a picture of the process. The controls then sit directly over the rows they affect. Each band has one purpose, so there is little need for borders, containers or instructions.

At 1536 px wide, the implementation leaves 152 px on each side and reserves 80 px for the header. The job list has 1232 px to divide among six columns. That space is valuable. Shrinking it to make room for a permanent sidebar would force timestamps onto multiple lines and make jobs harder to compare. The active underline and the thin rules across the list make it possible to scan horizontally without a coloured background for every row.

The scene shows an input, an agent and a clock connected by a single thread. In Results the same character reads the page with a magnifying glass. This is how the application describes extraction visually. A summary, the original source and the captured fields provide the concrete evidence of what the agent understood. Orange draws the eye to a small discovery or a moving hand. It carries no status information by itself.

## Decisions from the earlier interface

| Earlier treatment                               | Reader problem                                                        | Revision                                                                                                                      |
| ----------------------------------------------- | --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| A prominent rendered object beside the timeline | Its light and volume attract more attention than the current check    | Use a transparent drawing with a limited ink palette. Limit Source Serif 4 to a 52 px page heading and set the data in Inter. |
| A date and switch grouped beneath the interval  | Readers must infer which time has passed and which is planned         | Align the two timestamps independently. Keep the saved interval visible when paused and label the next run as paused.         |
| Similar small icons in tiles                    | Repeated shapes make different subjects harder to recognise           | Give a building, a keyboard and a briefcase distinct silhouettes. Text still identifies the domain and subject.               |
| Editing inside an overflow menu                 | A common action requires a second click and cannot be seen in advance | Expose the pencil and archive control with accessible names. Use the job title for results and the last check for history.    |
| A wide table for every result                   | Descriptions compete with URLs, prices and extra columns              | Lead with title, summary and domain. Preserve a column view for comparison and export.                                        |
| Schedule settings on the last editor step       | Owners have to leave the job description to check timing              | Place the interval and local preview alongside the first steps. Give field templates the full working width.                  |

## Where the image needs adaptation

A trash bin suggests permanent deletion. The application preserves observations and restores a job with its schedule paused. An archive icon and a confirmation explaining the outcome accurately describe that action. Archiving belongs to the job. A single listing has no independent archive state in the data model.

The scheduler accepts elapsed minutes. The browser labels the next run as an estimate while editing and shows the local time zone. A schedule for every 24 hours can move by an hour on the wall clock across a daylight saving transition. A calendar-based cron editor would require a separate scheduling contract.

A wide picture with three short job names is an ideal case. On tablets, actions stay on the same line as the subject while timing moves underneath. On phones, each time regains its label. The switch stays beside the subject, and the full action row remains visible. Romanian labels can take more space than English ones. Long source names can wrap, and dates use locale-aware formatting.

## Checks worth repeating

Compare the Jobs view at 1536 × 1024 and 390 × 844. Pause the next scheduled job and confirm that the introduction names the next eligible one. Start a manual run on a paused job and confirm that the switch stays off. Inspect a result, dismiss its dialog with Escape and ensure focus returns to it. Archive the job, find it by domain and restore it. The history and its recorded field definitions should survive the round trip.

See [brand rules](../../brand/tokens.md) for contrast, fonts, artwork and spacing, and [browser tests](../../e2e/workspace.spec.ts) for the automated flows.
