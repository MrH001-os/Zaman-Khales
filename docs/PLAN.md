# Rebuild plan

Status: **approved**. Work goes one step at a time: after each step it stops for the owner to check.

This plan rebuilds the app described in [SPEC.md](SPEC.md) with Flutter (Kotlin for Android alarms) for Android and Linux. It works fully offline, starts with an empty database and imports nothing from the old app. Work is committed and pushed to `Rebuild` only.

## Current status (2026-12-31)

### Done

| Step | State |
|---|---|
| 1a skeleton and CI | Checked on the phone |
| 1b alarm spike | Checked on the phone, including reboot without unlocking, with Honor "App launch" set to manual |
| 1c alarm rules in `zk_core` | Automated tests pass |
| 1d database, Android alarms, plain screens | Pushed (`85d4515`, build 4), automated tests pass. **Not checked on the phone** |

### To test on the phone

Install build 4 or later. Updating from build 3 drops a pending build 3 test alarm, so set new ones. For tests 1 to 6 and 8, close the app and lock the screen.

| # | Do this | Expected |
|---|---|---|
| 1 | Add a task starting in 2 minutes and ending in 4 | Notification at the start, full-screen ring at the end |
| 2 | Tap «تعویق» on that ring | Rings again 10 minutes later |
| 3 | Snooze again, restart the phone, do not unlock | The snooze still rings |
| 4 | Give a group a 1-minute break limit, start the timer, take a break | "Break over" after 1 minute, then every 5 |
| 5 | Set "are you still there?" after work to 2 minutes, start the timer | Rings after 2 minutes |
| 6 | Add a sleep habit ending in 3 minutes and ignore it | 3 rings of 10 minutes, 10 minutes apart |
| 7 | Set a test alarm 5 minutes ahead, install the same APK again, do not open the app | It rings; the log shows `rescheduled after MY_PACKAGE_REPLACED` |
| 8 | Set a test alarm for tomorrow morning with the time picker (repeat of the build 3 overnight test) | Rings on time, full screen |

Also tap «باز کردن تنظیمات» on the App launch card and note which page opens. Afterwards send the **Copy log** text.

### Open issues

- No result yet for the build 3 overnight test.
- Rebuilding the alarm list while the app is closed has not run on a device. Look for `error in list rebuild` in the log. If it fails, computed alarms run out about 48 hours after the app was last opened.
- Before the first unlock after a restart, snoozing a "break over" alarm may not hold back its other repeats.
- Snooze and wake-up re-ring timing exist in Kotlin as well as in `zk_core` (they must work before the first unlock). This departs from section 1.
- A new database has two starter groups, «درس» and «پروژه». The owner may want it fully empty.
- Groups cannot be deleted, and a whole weekly repeat cannot be edited (delete and add it again).

### Next step

Get the test results above and fix what fails. Then **1e**: Linux daemon, ringing screen and install script. Do not start it before the owner replies.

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

## 4. Target devices

| Device | Detail |
|---|---|
| Phone | Honor X6b, Android 16. The app needs Android 8 or newer |
| Computer | Linux Mint with XFCE |

## 5. Build and tests

GitHub Actions workflow, added at the start of phase 1:

1. Runs on every push to `Rebuild`. (A manual "Run workflow" button would require the file on `main`.)
2. Uses a pinned Flutter version (current stable: 3.50.4).
3. Runs analysis, Dart tests and Kotlin unit tests.
4. Builds the debug APK and uploads it as a downloadable artifact. A Linux bundle is built too.

**Signing:** the APK is signed with the owner's own key, kept only in GitHub Actions secrets (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`), so a new build installs over the old one. No keystore is ever committed. The workflow fails if the secrets are missing; it never falls back to a temporary key.

Tests use the examples in SPEC.md, and the old golden data where no decision changed the behaviour. I cannot test on your phone, so each phase that touches Android ends with a short checklist for you.

## 6. Phases

Each step ends with passing checks, a push to `Rebuild` and a list of things to check. The next step starts after the owner's reply.

### Phase 1: alarms

| Step | Content |
|---|---|
| 1a | Project skeleton and the CI workflow. You install an empty app |
| 1b | Android alarm spike: one test alarm, tried on your phone with the screen locked, the app closed and after a reboot |
| 1c | `zk_core`: every alarm rule in SPEC 5 and the calculations they need (break limits, flex work, counter quota, weekly repeats), with tests |
| 1d | Tables, then Android ringing, snooze, wake-up re-rings, restart and permissions |
| 1e | Linux daemon, ringing screen, install script |

The spike (1b) uses the Android parts of section 3 with a fixed test alarm and no database. It shows early whether the Honor battery saver blocks alarms. If it does, the Android design is revised before 1c.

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
| 3 | Jalali calendar with an option to show Gregorian dates, all item forms, task percentages, habit streaks, reschedule | 2.2, 4.3, 4.6 |
| 4 | Flex blocks and habits, counters, progress bars, capacity | 4.7, 4.8, 4.10 |
| 5 | Goals, quotas, forecast, weekly analysis, history | 2.3, 4.4, 4.5 |
| 6 | Day plan, automatic day layout, summary and all-cards views | 2.4, 2.5, 4.9 |
| 7 | Data export and import, Markdown report | 3.5, 4.11 |
| 8 | Themes and effects, final Linux packaging, removal of the old code | 2.1 |

## 7. Approved changes to the spec

1. **Repeats are computed, not copied.** SPEC 4.13 writes 180 days of rows. The app stores the rule plus only the days that were edited or deleted, and computes the rest. Behaviour stays the same, without the 180-day limit.
2. **Web-only features are dropped:** the HTTP server, live sync between tabs and read-only remote access (`remote_hosts`).
3. **Same-second alarms:** the wake-up alarm wins. The alarm that loses still shows as a notification.
4. **Gregorian option (phase 3):** dates are Jalali, with a setting to show Gregorian. Calculations that use Jalali months or years (SPEC 1.3) do not change.

## Risks

| Risk | Handling |
|---|---|
| A phone maker's battery saver delays or blocks alarms | Test on your phone in step 1b; show the settings to change |
| Android limits on starting services after a restart | An overdue alarm is scheduled a few seconds ahead instead of rung from the boot receiver |
| Headless Flutter engine fails to start | The alarm still rings; Stop or Snooze is kept and applied at the next start |
