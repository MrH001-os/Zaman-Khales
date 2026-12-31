# Rebuild plan

Status: **proposal, waiting for approval**. No code is written until then.

This plan rebuilds the app described in [SPEC.md](SPEC.md) with Flutter (Kotlin for Android alarms) for Android and Linux. It works fully offline, starts with an empty database and imports nothing from the old app. Work is committed and pushed to `Rebuild` only.

## 1. Structure

```
packages/zk_core/   pure Dart: models, calculation rules, alarm planning, tests
packages/zk_data/   pure Dart: SQLite schema, migrations, repositories
app/                Flutter UI (Persian, right to left, bundled Vazirmatn)
app/android/        Kotlin alarm code
linux_daemon/       pure Dart background alarm process
```

- `zk_core` has no Flutter, file, database or platform imports. "Now" and the time zone are passed in, so tests control time.
- Each calculation rule is written once, in `zk_core`. Kotlin and SQL hold none.
- `zk_data` is separate so that the app and the Linux daemon share it.
- The Python and web code stays on `Rebuild` as a reference and is deleted in the last phase.

## 2. Data

- Separate tables with foreign keys, not one JSON document. Each phase adds its tables with a migration.
- Phase 1 tables: `groups`, `subgroups`, `sessions`, `segments`, `items` (tasks, events, fixed habits), `rules`, `rule_exceptions`, `flex_rules`, `flex_done`, `counters`, `counter_entries`, `settings`, `pending_alarms` (snoozes and re-rings), `fired_alarms` (prevents repeats).
- References use ids, so renaming a group (D3) changes one row.
- No totals, percentages, quotas or streaks are stored.
- Settings move from `config.json` into the `settings` table.

## 3. How alarms work

`zk_core` turns the stored data and the current time into a list of upcoming alarms. The platform code only schedules that list and rings it. The list is rebuilt after every change, alarm, Stop, Snooze, restart, clock or time zone change, and at least once a day.

### Android

| Part | Job |
|---|---|
| `AlarmManager.setAlarmClock` | Wakes the phone at the exact time, also in battery saving |
| Kotlin receiver and foreground service | Plays the looping alarm sound, shows Stop and Snooze |
| Full-screen activity (native) | Ringing screen over the lock screen |
| Headless Flutter engine | Runs `zk_core` with the app closed to record Stop or Snooze and rebuild the list |
| Boot receiver | Schedules the alarms again after a restart |

- Kotlin keeps a copy of the scheduled list in device-protected storage, so a wake-up alarm can ring after a night-time restart, before the phone is unlocked. A Stop or Snooze pressed then is applied to the database at unlock.
- A ringing alarm does not depend on the Flutter engine starting.
- The permissions for exact alarms, notifications and full-screen alerts get a status screen with a button to fix each one, and a "test alarm in 1 minute" button.
- Limit: after "Force stop" in Android settings, no alarm rings until the app is opened again. Some phone makers' battery savers do similar things.

### Linux

- `linux_daemon` runs as a systemd user service and works with no window open.
- It is the only process that plays alarm sound, so two sounds cannot overlap (D12).
- For a critical alarm it opens the app's ringing screen, which sends Stop or Snooze back over a local socket. Notices use `notify-send`.
- Needs `notify-send`, `paplay` and the freedesktop sounds, as today.

## 4. Build and tests

GitHub Actions workflow, added at the start of phase 1:

1. Runs on every push to `Rebuild`. (A manual "Run workflow" button would require the file on `main`.)
2. Uses a pinned Flutter version (current stable: 3.50.4).
3. Runs analysis, Dart tests and Kotlin unit tests.
4. Builds the debug APK and uploads it as a downloadable artifact. A Linux bundle is built too.

**Signing:** each CI machine creates its own debug key, so Android would refuse to install a new build over the old one, and uninstalling deletes your data. I propose committing a debug-only keystore. It is not secret: anyone with repository access could sign an APK that replaces yours. The alternative is to keep the key in a GitHub Actions secret, which you would add once.

Tests use the examples in SPEC.md, and the old golden data where no decision changed the behaviour. I cannot test on your phone, so each phase that touches Android ends with a short checklist for you.

## 5. Phases

Each phase ends with passing tests, an installable APK and your check before the next one starts.

### Phase 1: alarms

| Step | Content |
|---|---|
| 1a | Project skeleton and the CI workflow. You install an empty app |
| 1b | `zk_core`: every alarm rule in SPEC 5 and the calculations they need (break limits, flex work, counter quota, weekly repeats), with tests |
| 1c | Tables, then Android ringing, snooze, wake-up re-rings, restart and permissions |
| 1d | Linux daemon, ringing screen, install script |

Plain screens to create the data alarms depend on: groups and their limits, tasks, events, fixed habits and sleep (with weekly repeat), a timer (start, break, continue, end), alarm settings.

Flex and counter alarms are tested in the core here. Their screens come in phase 4, so you can check them on a device then.

Done when, on your phone with the app closed and the screen locked:
- task start and end, break over, and "are you still there?" arrive on time;
- Stop and Snooze work, and a snooze survives a restart;
- the wake-up alarm rings 3 times if ignored (07:00, 07:20, 07:40);
- the same alarms work on Linux with no window open.

### Later phases

| Phase | Content | SPEC |
|---|---|---|
| 2 | Full timer and sessions: subgroups, end dialog, resume notes, manual entry, lock, day statistics, dials. Automatic backup | 2.1, 4.1, 4.2, 4.12 |
| 3 | Jalali calendar, all item forms, task percentages, habit streaks, reschedule | 2.2, 4.3, 4.6 |
| 4 | Flex blocks and habits, counters, progress bars, capacity | 4.7, 4.8, 4.10 |
| 5 | Goals, quotas, forecast, weekly analysis, history | 2.3, 4.4, 4.5 |
| 6 | Day plan, automatic day layout, summary and all-cards views | 2.4, 2.5, 4.9 |
| 7 | Data export and import, Markdown report | 3.5, 4.11 |
| 8 | Themes and effects, final Linux packaging, removal of the old code | 2.1 |

## 6. Changes to the spec for you to approve

1. **Repeats are computed, not copied.** SPEC 4.13 writes 180 days of rows. I would store the rule plus only the days you edited or deleted, and compute the rest. Behaviour stays the same, without the 180-day limit.
2. **Web-only features are dropped:** the HTTP server, live sync between tabs and read-only remote access (`remote_hosts`).
3. **Same-second alarms:** the spec says a new alarm replaces the ringing one, but not which wins when two are due together. I propose that the wake-up alarm wins.

## 7. Questions

1. Which phone and Android version do you use? I assume Android 8 or newer.
2. Which Linux distribution and desktop do you use?
3. For signing: committed debug key (my proposal) or a GitHub secret?

## Risks

| Risk | Handling |
|---|---|
| A phone maker's battery saver delays or blocks alarms | Test on your phone in step 1c; show the settings to change |
| Android limits on starting services after a restart | An overdue alarm is scheduled a few seconds ahead instead of rung from the boot receiver |
| Headless Flutter engine fails to start | The alarm still rings; Stop or Snooze is kept and applied at the next start |
