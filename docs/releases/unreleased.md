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

- Kanban swimlane bars now show each column's task count for that swimlane, lined up under the column header's count, including collapsed columns. The counts share the swimlane name's line, or move to a thin line just below it when one would sit under the name. Each open column's add button for the swimlane moves from the foot of its cell into the bar's name line. See [Kanban View](https://tasknotes.dev/views/kanban-view/).

## Changed

- Kanban swimlane names now sit in a bar above each swimlane instead of in a column on the left, so long names have room and the task columns get the whole board width. The bar stays in view while scrolling sideways, and below the column headers while the swimlane's cards are on screen, on desktop and phones alike. A collapsed swimlane shrinks to just its bar, and cards dropped on the bar move into that swimlane. The swimlane's task count shows after its name and lined up from one swimlane to the next for names that fit a column; names stay on one line, and one too long for the bar is cut short with an ellipsis. See [Kanban View](https://tasknotes.dev/views/kanban-view/).
- Kanban column task counts show as small rounded pills instead of numbers in brackets, and swimlane counts use the same pill. Counts over a column limit keep the error color. See [Kanban View](https://tasknotes.dev/views/kanban-view/).

## Fixed

- Fixed Kanban swimlanes showing through a thin strip above the pinned column headers while scrolling.
- Fixed long Kanban swimlanes on phones and tablets cutting off cards past the swimlane height limit. See [Kanban View](https://tasknotes.dev/views/kanban-view/#kanban-specific-options).
- Fixed Kanban swimlane cells on phones leaving blank patches below columns with fewer cards.
- Fixed collapsed Kanban columns on phones cutting off the column's status icon.
