# TaskNotes - Unreleased

<!--

**Added** for new features.
**Changed** for changes in existing functionality.
**Deprecated** for soon-to-be removed features.
**Removed** for now removed features.
**Fixed** for any bug fixes.
**Security** in case of vulnerabilities.

Always acknowledge contributors and those who report issues.

Example:

```
## Fixed

- (#768) Fixed calendar view appearing empty in week and day views due to invalid time configuration values
  - Added time validation in settings UI with proper error messages and debouncing
  - Prevents "Cannot read properties of null (reading 'years')" error from FullCalendar
  - Thanks to @userhandle for reporting and help debugging
```

When a change has user-facing documentation, include a canonical tasknotes.dev link:

```
## Added

- Added materialized occurrence notes for recurring tasks. See [Recurring Tasks](https://tasknotes.dev/features/recurring-tasks/#materialized-occurrence-notes) for setup and calendar behavior.
```

-->

## Added

- Kanban swimlane headers show how many tasks are in each column, including collapsed columns. Thanks to @renatomen for the change.

## Changed

- Kanban swimlane headers now show linked names in bold and task totals in lighter, regular-weight text.
- (#2824) [Kanban swimlanes](https://tasknotes.dev/views/kanban-view/) now show the name above the task total. Long names wrap on desktop and end in an ellipsis on mobile. Both stay visible when scrolling sideways. You can add or drop cards into a collapsed swimlane using its header. Thanks to @renatomen for the change.
- Click or tap the first row of a Kanban swimlane header to collapse or expand the swimlane. Thanks to @renatomen for the change.
- Kanban column task counts show as small rounded pills instead of numbers in brackets, and per-column counts in swimlanes use the same pill. Counts over a column limit keep the error color. See [Kanban View](https://tasknotes.dev/views/kanban-view/).

## Fixed

- (#2812) In embedded Task Lists, Auto layout puts wrapped properties below the title so dates and other properties leave room for the task name. Thanks to @alentangzy-jpg for reporting.
- Fixed Kanban swimlanes showing through a thin strip above the pinned column headers while scrolling.
- Fixed long Kanban swimlanes on phones and tablets cutting off cards past the swimlane height limit. See [Kanban View](https://tasknotes.dev/views/kanban-view/#kanban-specific-options).
- Fixed Kanban swimlane cells on phones leaving blank patches below columns with fewer cards.
- Compact Kanban cards keep their usual corners on phones and in themes with pill-shaped text fields. Thanks to @renatomen for reporting.
- (#2830) On phones, collapsed columns on Kanban swimlane boards now show their whole status icon. Tap the header to expand the column. Long-press the icon to move the column or the chevron to open its menu. Thanks to @renatomen for the fix.
- Fixed Kanban cells sharing manual order, task counts or scroll positions when column or swimlane names contain colons. Thanks to @renatomen for the fix.
- Fixed missing Kanban column chevrons and add buttons on tablets and kept status icons fully visible in collapsed columns. Thanks to @renatomen for reporting.
