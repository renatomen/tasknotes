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

- Dependency blocking now distinguishes a task's start from its finish, following the predecessor relationship type (finish-to-start, start-to-start, finish-to-finish, start-to-finish). A task shows "Blocked · start" when it cannot begin yet and "Blocked · finish" when it can begin but cannot complete; the signal clears the moment the predecessor reaches the point the relationship requires — started for a start-to-* edge, completed for a finish-to-* edge. A satisfied dependency stays listed under the task but no longer counts toward the blocked signal.
- The task edit modal can set each dependency's relationship type and an optional lag from both the "Blocked by" and "Blocking" lists, with a plain-language summary that names both tasks so the direction is never ambiguous. Editing a "Blocking" edge writes the relationship to the blocked task's own frontmatter. Advanced relationship types are off by default.

## Changed

- Task statuses now have a lifecycle category — Not started, Started, or Completed — shown as a pill in the status settings, replacing the previous "Completed" toggle. Existing completed statuses stay Completed; the rest default to Not started. If you keep a custom "in progress" status, set its category to **Started** in Settings → Task Properties so that start-based dependencies (start-to-start / start-to-finish) release when it begins — until then it is treated as Not started.
