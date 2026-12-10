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

- Kanban swimlane names now sit in a bar above each swimlane instead of in a column on the left, so long names have room and the task columns get the whole board width. The bar stays in view while scrolling sideways, and below the column headers while the swimlane's cards are on screen, on desktop and phones alike. A collapsed swimlane shrinks to just its bar, and cards dropped on the bar move into that swimlane. The swimlane's task count shows in brackets after its name, lined up from one swimlane to the next for names that fit a column; names stay on one line, and one too long for the bar is cut short with an ellipsis. See [Kanban View](https://tasknotes.dev/views/kanban-view/).

## Fixed

- (#2812) In embedded Task Lists, Auto layout puts wrapped properties below the title so dates and other properties leave room for the task name. Thanks to @alentangzy-jpg for reporting.
- (#2814) Fixed Kanban columns snapping back to a task when scrolling after an inline edit or modal save. Thanks to @Ender367 for reporting.
