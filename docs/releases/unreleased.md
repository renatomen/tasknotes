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

- Added a resizable swimlane label column to the Kanban view. Drag the grip on the right edge of the top-left header cell, or use the Left and Right arrow keys on it, to fit long swimlane names such as dates; double-click it to fit the longest label. The width is saved per view. See [Kanban View](https://tasknotes.dev/views/kanban-view/#swimlane-layout). No action needed if you don't use it: boards keep the current 96px column until resized.

## Fixed

- (#2812) In embedded Task Lists, Auto layout puts wrapped properties below the title so dates and other properties leave room for the task name. Thanks to @alentangzy-jpg for reporting.
- (#2814) Fixed Kanban columns snapping back to a task when scrolling after an inline edit or modal save. Thanks to @Ender367 for reporting.
