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

## Changed

<<<<<<< ours
- Restyled the task modal: field labels sit above their fields, fields that hold several values take a full row, contexts, tags and list fields show their values as removable pills, projects, subtasks, dependencies and attachments each sit in a box whose shaded title line holds their add buttons and item count and folds the list when tapped, and the Details pane can be folded to a rail and resized by dragging its divider. The pane remembers its state on each device. See [Task Management](https://tasknotes.dev/features/task-management/#creating-and-editing-tasks). Thanks to @renatomen for implementing.
=======
- Restyled the task modal: field labels sit above their fields, fields that hold several values take a full row, contexts, tags and list fields show their values as removable pills, projects, subtasks, dependencies and attachments each sit in a box whose shaded title line holds their add buttons and item count and folds the list when tapped, subtask and dependency rows carry the same priority bar as task cards in Bases views, and the Details pane can be folded to a rail and resized by dragging its divider. The pane remembers its state on each device. See [Task Management](https://tasknotes.dev/features/task-management/#creating-and-editing-tasks). Thanks to @renatomen for implementing.

## Fixed

- Fixed the task modal's Subtasks list sometimes showing a subtask twice when the list was redrawn while it was still loading. Thanks to @renatomen for implementing.
- Fixed Tab in the task modal's Details editor moving focus to the next field when the cursor is on a bulleted, numbered or checklist line. Tab and Shift+Tab now indent and outdent the list item, as in a note; on other lines Tab still follows the **Tab moves focus in details editor** setting. Thanks to @renatomen for reporting.
- (#2659) Fixed Create Task opening expanded and ignoring natural-language input when another plugin overrides editor autocomplete. Thanks to @wealthychef1 for reporting.
- (#2782) Fixed tasks without a scheduled or due date keeping two empty date columns at the end of their row in a wide Task List that shows dates. The gap left the task's other properties, such as projects, so little room that they wrapped onto several lines; in the relationships section at the bottom of a task note, task titles were squeezed to a few letters per line. Empty date columns are now kept only on rows that show a date, so the dates still line up. Thanks to @minchinweb for reporting.
- (#2785) Fixed Create Task modal NLP autocomplete menus (`+`, `@`, `*`) being positioned off-screen when another plugin (such as LanguageTool Integration) registers a global CodeMirror `tooltips({ tooltipSpace })` extension that constrains tooltips to the compact editor element. Thanks to @jadaCamp for reporting.
- (#2771) Fixed left subtask chevron and Kanban status-column layout issues: in the Task List view, the left subtask chevron and reorder drag handle now sit side by side without overlapping; in Kanban, left chevrons stay inside cards that have subtasks; and with "Show status icon in column header only" enabled, Kanban cards no longer reserve an empty status column on the left when priority is visible. Thanks to @Arachnidai for reporting.
- (#2345) Fixed overlapping auto-archive queue updates on one device dropping pending archives or undoing cancellations. Thanks to @johannes-kaindl for reporting.
- (#2791) The Blocking pill now expands and collapses the inline list of dependent tasks in Task List and Kanban. Thanks to @Vigilans for reporting.
- (#2797) Fixed cramped Kanban card properties and checklist counts by letting metadata wrap across the available width, including on expanded subtasks. Thanks to @Oneiran for reporting.
- (#2802) Fixed submenus inside nested task menus, such as **Organization › Dependencies**, so hovering a sibling item opens its own list instead of leaving the first one open. Thanks to @renatomen for implementing.
>>>>>>> theirs
