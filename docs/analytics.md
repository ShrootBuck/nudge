# Reading Nudge analytics

## Which channels bring readers back?

Group sessions by entry referrer and campaign (`utm_source`, `utm_medium`, `utm_campaign`). Use distinct session IDs to compare three counts.

1. Sessions with a `$pageview` show traffic that reached the browser SDK.
2. Sessions with `page_interacted` had a trusted click, key press, wheel or touch movement on a visible page. Only the input type is recorded. A quiet reader can miss this threshold and automation can pass it.
3. Sessions with `hint_revealed`, `editorial_opened` or `solution_opened` and `input_observed = true` show deliberate use. Count each session once even if it opened several panels.

For retention, count distinct browser IDs that use help again on a later day. Group by distinct `problem_id` to separate returning to the same problem from trying another one. Browser IDs can split across devices and disappear when storage is cleared. Ad blockers and analytics opt-outs also reduce counts.

## What happened on a problem?

Use the same `$pageview_id` to connect a visible `problem_viewed` with subsequent browser actions. For hint conversion, include only views with `has_content = true` and a positive `hint_count`. Look separately at missing content. Problem events include rating, tags, review status, generation state and model when available.

| Question                            | What to check                                                                                                                                                                                                                                                 |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| How did they choose the problem?    | `problem_selected` and `contest_selected` show the internal source. A same-tab selection can carry through to the problem. Direct arrivals, new tabs and unmatched navigations can be `unattributed`. Use the session entry fields for marketing attribution. |
| Did they go straight to the answer? | Compare the three help events with `first_help = true`. A restored page keeps its previous progress and carries `restored = true`.                                                                                                                            |
| How deep did they go?               | `hints_seen` counts distinct hints. `furthest_hint` is the highest number opened. `is_reopen` separates repeats. `visible_ms` excludes hidden-tab time and can include idle time.                                                                             |
| Did they return to Codeforces?      | Check `codeforces_clicked` with `hints_seen`, `editorial_seen` and `solution_seen`. A click cannot establish an accepted submission.                                                                                                                          |
| Did they take the code?             | `code_copied` follows clipboard success. Compare `code_copy_failed`, `code_download_requested` and `transcript_download_requested`. Downloads measure intent only.                                                                                            |
| Where does content need attention?  | Compare `report_opened` and `report_failed` with `report_submitted` by session and problem. The server emits the latter after a successful write when it can link an enabled browser session. The reports table remains authoritative.                        |

## Where does discovery break down?

- Compare `search_completed` by source, query kind, latency and result count. Catalog counts cover all matches. Command search counts the returned suggestions only. For a problem lookup in command search, check `problem_count` separately because a contest can match on its own.
- Use `searched_problem_id` for standard Codeforces IDs that get no results. Free-form text and pasted URLs are excluded. `search_opened` and `search_failed` apply to the command menu.
- Check `filters_changed`, `problem_tag_clicked`, `list_paginated` and random selections against later help events. `random_problem_failed` separates an empty pool from an error. `external_link_clicked` groups project and contact links by destination.

The original `hint_revealed` event keeps its name. Older events lack the new fields. Treat missing values as unknown when comparing across releases.
