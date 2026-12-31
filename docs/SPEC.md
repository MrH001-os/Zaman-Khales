# Zaman Khales: functional specification

"Zaman Khales" (زمان خالص, "pure time") is a single-user, local study timer and planner. This document describes the **intended behaviour** of the app, so that it can be rebuilt in another language for Linux and Android. It is based on the code on `main` (commit `43680c2`), changed by the owner's decisions in [section 6](#6-decisions). The rebuild **starts with an empty database**; importing data from the old app is out of scope **[D27]**.

A mark such as **[D5]** means decision 5 applies. Where a decision differs from the current code, the current code and its tests are **not** the reference. Minor points that were not decided are recorded as assumptions in [section 7](#7-assumptions).

Contents: [1. Overview](#1-overview) · [2. Features and screens](#2-features-and-screens) · [3. Data model](#3-data-model) · [4. Calculation rules](#4-calculation-rules) · [5. Alarms and notifications](#5-alarms-and-notifications) · [6. Decisions](#6-decisions) · [7. Assumptions](#7-assumptions)

## 1. Overview

### 1.1 Architecture of the current app

- A local HTTP server (Python standard library, `server.py` and `zk/`) listens on `127.0.0.1:8765` (`ZK_PORT`).
- State is one JSON document in SQLite. The browser does almost all calculation and writes the state back.
- Two background threads run: the alarm tick (every 1 s) and automatic backup (checked every 20 s).
- Live updates go to open pages over Server-Sent Events (SSE).
- The UI is plain HTML, CSS and JavaScript in Persian (`lang="fa"`, right to left), with the bundled Vazirmatn font. There is no framework and no network dependency.
- The server concatenates some source folders into one file: `web/js/zk/` to `/zk.js` (shared rules), `web/js/index/` to `/index.js` (main page), `web/css/index/` to `/index.css`.
- Desktop integration (Linux): `notify-send`, `paplay`, `xdg-open`. `scripts/install.sh` installs a systemd user service and a desktop entry.

### 1.2 Platforms for the rebuild [D28]

- Targets now: **Linux and Android**. Windows must stay possible later; do not build for it yet.
- The core (state, calculation rules, repeat generation, deciding when an alarm is due) and the UI have **no Linux-only dependencies**.
- Platform-specific work sits behind interfaces:

| Interface | The core asks for | Linux today | Android |
|---|---|---|---|
| Alarms | wake the core at a given time even with no screen open; show and close a ringing alarm with Stop and Snooze | 1 s loop in a background service; overlay on the main page | must work with no screen open; see 5.4 for what the old app used |
| Notifications | show a normal notice | `notify-send`, in-page toast | system notification |
| Sound | play, loop and stop; give the default sound of an alarm kind | page audio or `paplay`; freedesktop sound files | system audio |
| File paths | data, backup, image and sound locations; choosing where to save or open an export file | `data/` or `ZK_DATA_DIR` | app storage |

Opening the app (`xdg-open`) and starting it automatically (systemd) are also platform code. Freedesktop sound paths belong to the Linux implementation only.

### 1.3 Conventions used everywhere

| Topic | Rule | Source |
|---|---|---|
| Time values | Epoch milliseconds | all |
| Day key | `YYYY-MM-DD`, Gregorian, local time zone. A day runs from local midnight to midnight | `zk/02-dates.js` |
| Week | Saturday to Friday. Weekday index: Saturday = 0, Friday = 6. Every 7-element `days` array uses this order | `ZK.wd`, `zk/alarms.py` |
| Calendar shown to the user | Persian (Jalali). Months 1–6 have 31 days, 7–11 have 30, Esfand = days between two Nowruz dates minus 336 | `zk/02-dates.js` |
| Digits | Persian digits in the UI. Latin digits in the export and in alarm text (except the counter reminder) | |
| Intervals | Half open `[start, end)`. Time inside an interval = `max(0, min(b1,b2) - max(a1,a2))` | `zk/03-range-work.js` |

Paths such as `zk/05-goals.js` mean `web/js/zk/05-goals.js`. `zk/alarms.py` and other `.py` files are in the `zk/` package.

Named ranges (`ZK.range`, `zk/02-dates.js`): `day` today; `week` Saturday–Friday; `month` current Jalali month; `year` current Jalali year; `last7` and `last30` include today; `all` everything.

Example: Saturday 2026-10-10 is Jalali 1405/07/18 with weekday index 0. `week` = 2026-10-10 up to (not including) 2026-10-17. `month` = 2026-09-23 up to 2026-10-23.

### 1.4 Vocabulary

| Term | Meaning |
|---|---|
| Segment (`seg`) | One continuous block of work or break recorded by the timer |
| Session | All segments between "start work" and "end" |
| Group | Top-level category of work (for example "درس" study). Required for every work segment |
| Subgroup (`sub`) | Optional finer label (for example a subject) |
| Task / event / fixed habit | Calendar items with a start and end time |
| Rule | Weekly repeat that generates calendar items |
| Flex block / flex habit | A daily target with no clock time |
| Counter ("non-time task") | A numeric target over a date range (pages, tests) |
| Goal | A target with a deadline, made of metrics |
| Metric | One part of a goal: `time` (from the timer) or `count` (typed in) |
| Commitment ("pick", «تعهد») | The amount you promise for one metric on one day |
| Quota («سهمیه») | The calculated amount per day needed to finish on time |

## 2. Features and screens

Screens (routes in the current app): `/` main page, `/calendar`, `/goals`, `/plan`, `/dayplan`. There is no separate alarm page **[D26]**.

### 2.1 Main page `/`

#### Header
- Digital clock with seconds and the Jalali date.
- Progress bars (rule 4.10). The list includes built-in, custom, goal and counter bars.
- "☰ صفحه‌ها" menu: links to Goals, Day layout (`/plan`), Calendar; buttons Export, show/hide bars, show/hide details.
- "Details" hides the task, session and selected-day statistics cards (stored in `localStorage` `zk2d`). Bars visibility is stored in `zk.bars`.

#### Round menu (top left, `dock.js`)
Only one popup is open at a time. Keyboard shortcuts work when not typing and no other dialog is open (physical key codes).

| Key | Popup |
|---|---|
| C | All cards |
| D | Today's plan (the `/dayplan` page in an iframe) |
| T | Theme editor |

Escape closes the menu or popup. Arrow keys, Home and End move inside the menu.

#### Timer bar
- State pill: "ready", "working · group · subgroup", or "on break". Clicking it while working opens the subgroup popup again.
- Running clock of the **current segment** (not the session), `mm:ss` or `h:mm:ss`.
- Buttons: idle → **Start work**; working → **Break**, **End**; on break → **Continue**, **End**.
- **Eye**: blurs the clock (`localStorage` `zk2h`).
- **Lock**: removes the End button. One click locks. Unlocking needs a 2 second press-and-hold (also Enter/Space held), and it **stays unlocked** after release **[D1]**. Stored on the server.
- Group chips: select a group; `+` creates a group (name prompt); `✎` enters edit mode, then a chip opens the group settings. `⬇` marks a "down" group and `○` a neutral group. Groups with the same parent folder name collapse under a `📁` chip; the folder of the current group is always open.

Timer behaviour is rule 4.1.

#### Subgroup popup ("what is this session?")
Opens when a new session starts, and when the group changes while working. Not for groups with "no subgroups". Choose a chip, type a new name, or "no subgroup". The options are: the group's configured subgroups, then the time-metric names of goals in that group. If both are empty, the 8 most used earlier subgroups of the group. A new name is saved into the group's list (maximum 40 names, 60 characters each).

#### End-of-session dialog
Opens when a session finishes, except for flex block sessions and "no subgroups" groups. This holds for every way of finishing: End, a locked group switch, or starting a flex block **[D4]**. Fields: subgroup (with chips of up to 8 earlier names), "where did you stop and what is next?" (only for positive groups, maximum 200 characters), free note. Buttons: Save, Skip, and Delete (only for manually added sessions). Ctrl/Cmd+Enter saves, Escape closes. The pending dialog reappears on reload.

#### "Resume" bar
Under the timer, for the current or selected group: the newest "where did you stop" note per subgroup (at most 3), with "today / yesterday / N days ago". ✓ hides it (`rdone`). A newest note that is marked done also hides older notes of that subgroup. Click to edit the session.

#### Day card
- Previous/next day. You can go forward up to 366 days.
- Two 12-hour dials (AM and PM): recorded work arcs in group colour, break arcs, hands on today, and thin bars for tasks, events and habits (solid, dashed and long-dashed). Overlapping items use extra outer lanes. The part of a task covered by matching work is lit. Hovering shows a tooltip with times, duration, group, note and percentage.
- Under each dial: total work and break of that half day.
- Any explanation of task percentages says they stop at 100 % **[D14]**. (The current note under the task list wrongly says they can go above.) The hidden "add task" form of the current main page is dropped **[D26]**.

#### Task list and session list (selected day)
- Items with time, allowed breaks and result: percentage (task), ◆ (event), ✓ ✗ … ● with 🔥 streak (habit). Read only here.
- Sessions with start–end, group, subgroup, work and break totals, resume note and note. Click to edit.
- **＋ Add session** (manual entry): group, subgroup, from, to, note. An end time not later than the start means the next day. Rejected if the end is in the future, shorter than 1 minute, or overlapping any segment or the running one.

#### Selected-day statistics
See rule 4.2.

#### Day summary card ("today's summary")
Follows the day chosen in the day card. Three modes: **today** (all actions), **past** (only flex habit ticks and their values can be edited), **future** (read only; buttons "plan this day", "lay out this day", "back to today").
- Today shows a "now" or "next" line.
- Cards shown here: pinned cards, plus goals that have a commitment above 0 for that day (they can be unpinned). On future days, events and goals with any commitment are always shown.
- "🔄 reschedule" (today): rule 4.6.

#### All cards popup
Every card for the selected day with tabs (all, goals, blocks, habits, non-time, tasks and events), a 📌 pin on each, and header information: item counts, weighted task progress, recorded work, and a capacity warning (rule 4.8).

Card actions:
- Flex block: start / continue / more work. Shows blocks done, remaining time, "before HH:MM", streak.
- Flex habit: tick or untick; after ticking, number inputs for its sub-metrics (Enter moves to the next).
- Counter: −1, +1, or type an amount and add (negative subtracts).
- Goal: overall and today's percentage, warnings, forecast, one row per metric; count metrics have −1, +1, add.

#### Export dialog
Presets (today, yesterday, selected day, last 7, last 30) or a date range (maximum 366 days; reversed dates are swapped). Editable Markdown preview, copy, or download `zaman-khales-<from>[_to_<to>].md` with a UTF-8 BOM. Content: rule 4.11.

#### Theme editor
- 5 presets (night forest, warm paper, charcoal amber, minimal grey, calm ocean) and up to 40 custom themes: new (copy), edit, delete, import/export `.zktheme.json` (includes the background image).
- A theme has 10 colours, corner radius, glow, card transparency and blur, corner brackets, floating motes, vignette, grid lines, background image (with dim and blur), up to 4 particle effects (fireflies, twinkling stars, meteors) and "live background" options (image drift, moving mist, time-of-day tint, moon, aurora, card shine, text glint, breathing glow).
- "Low power" mode is per device. Motion stops in hidden tabs and respects reduced motion.
- All values are validated and clamped (`theme.js`, `clean`, `cleanLive`, `cleanFx`). Uploaded images are reduced to at most 2560 px and 8 MB (jpg, png, webp).
- The editor is only on the main page. The theme applies to the main, calendar, goals and day-plan pages (not `/plan`).

### 2.2 Calendar `/calendar` (`calendar.js`)

- **Year view**: 12 Jalali months with season colours, up to 3 item dots per day, Friday in red, today outlined. **Month view**: up to 3 items per cell and "+N more". Previous, next, today, back to year.
- Custom progress bars are shown at the top. **Progress bars** button: create (name, range, colour), show/hide, delete. Ranges: today, this week, this month, this year, last 7 days, last 30 days, all.
- Clicking a day opens a sheet: tasks, events and habits of that day, the flex rules and counters active that day, and one form for all six item types.

| Type | Fields (besides name, note, colour, linked bars) | Stored in |
|---|---|---|
| Task | group (empty = same as name), from, to, allowed breaks (count × minutes), weekly repeat | `tasks` / `rules` |
| Event (a calendar point only) | group, from, to, weekly repeat | `tasks` / `rules` |
| Fixed habit (for example sleep) | group, from, to, tolerance minutes (default 30), "this is sleep", weekly repeat | `tasks` / `rules` |
| Flex block (no clock time) | group, block count (default 2), block minutes (default 90), breaks, weekdays, "preferably before" | `flex` |
| Flex habit | weekdays, "preferably before", sub-metrics (name, unit) | `flex` |
| Counter | unit, total target, from date, to date (default: that day + 6) | `counters` |

- "To" earlier than "from" means the next day.
- Weekly repeat: pick weekdays (default Saturday–Wednesday) and optionally a number of weeks (tasks, events, habits). Without a number it has no end.
- Validation (`ZK.kindCheck`, `zk/07-kinds.js`): name required; start and end required and different; allowed breaks total less than the length (block: less than count × length); block count and length at least 1; at least one weekday; counter target at least 1 and end date not before start date.
- Editing one instance of a repeat detaches it from the rule. A rule itself cannot be edited. A detached fixed habit keeps its habit identity for streaks **[D22]**.
- A sleep habit with a start time from 00:00 up to, but not including, **05:00** **[D32]**, entered on a day, is the sleep at the **end** of that day (it takes place on the next calendar date) **[D9]**. From 05:00 on it takes place on the entered date.
- Editing a counter keeps history **[D24]** (rule 4.7).
- Delete: "delete this day", or "delete the whole repeat" (from today; past instances stay). Deleting a counter keeps its history and deactivates it from today **[D33]** (rule 4.7).

### 2.3 Goals `/goals` (`goals.js`, `goalweek.js`)

Sections, in order:
1. Preview of the progress bars.
2. **Weekly analysis** per goal (rule 4.5): week navigation, status chips, one row per metric, three charts (days of the week, past weeks, whole path with projection).
3. Built-in bars: show/hide and rename "current task", "today's tasks", "this week's tasks".
4. **New goal**: name, group (or all groups), length in days including today (default 30), copy the metric structure of an earlier goal, metric rows (name, number or hours, unit, optional target), colour. Name and unit dropdowns are learned from use. Names that differ only in Arabic/Persian ي/ی ك/ک, spaces, half-spaces or digits are merged. List entries can be removed.
5. **Copy from the previous period**: choose goals and a new start date. Each copy keeps metrics, targets and length. Preselected: goals whose deadline is within 6 days of the latest deadline. Default start: day after the latest deadline, or today if later. A finished source goal is hidden.
6. **Goal plans**: capacity line, each goal with edit, delete, progress, forecast, metric rows, add/remove metric. The edit dialog changes name, group, start, deadline, visibility on the main page, colour and all metrics, including the "session label" (`sub`) of a time metric. Renaming a time metric without a label asks for confirmation. Hidden finished goals are under "previous periods".
7. **History**: a day or a week: amounts per metric, whether the day's quota was met, the time intervals or the count log entries.

The Achievements link is removed **[D13]**.

Opening this page hides finished goals that have a copy (unless the user chose to keep them visible).

### 2.4 Day layout `/plan` (`plan.js`)

- 24-hour vertical timeline of one day. Previous/next/today, `?day=`. No link to the removed AI page **[D13]**.
- Goal pieces (tasks with `goalId`) can be moved and resized in 5 minute steps (minimum 15 minutes) or deleted. Other items are locked. Pieces never overlap other items. A moved piece records `origStart`, `origEnd`, `moved`.
- One chip per goal subject with the amount to do and the amount already placed. Click to place it (in its time-of-day slot first), or drag it to a time.
- **Automatic layout**: rule 4.9. **Clear remaining layout**: removes automatically placed pieces of that day that have not started.

### 2.5 Day plan `/dayplan` (`dayplan.js`), standalone or popup

- For each active deadline goal and each metric: the amount for that day (hours as `1.5` or `1:30`, Persian digits accepted) and an optional slot: morning 06–12, noon 12–15, afternoon 15–19, night 19–24.
- Default value = the quota, hours rounded **up** to the next quarter (minimum 0.25) **[D10]**. An exact quarter stays. Example: quota 2:17 → 2.5 h. An empty field means no commitment. `0` means "not this day".
- Days from today to the latest deadline, shown 7 at a time. Drafts are kept per day. **Save** writes the open day and all edited days. **Later** closes.
- Per goal: "use quota", "not today". Per row: copy amount and slot to the next N days (1–60, default 6).
- Live warnings (rule 4.4) and total committed hours against capacity.
- **Opens by itself** once per day per browser when the main page is visible, no timer or dialog is active, and an active goal has no commitment today. Checked 1.5 s after load and every 60 s (`index/19-dayplan.js`).

### 2.6 Behaviour without a screen

- The core generates repeating items (rule 4.13) **[D11]** and raises alarms without any screen being opened.
- Live sync: every write is pushed to all tabs (section 3.3).
- Automatic backup (rule 4.12). Restore with `scripts/restore.sh` (lists backups, checks integrity, stops the service, keeps the current database as `data.db.before-restore-<time>`).
- Read-only access from host names in `remote_hosts`.
- There is no screen for backup status, backup errors or the alarm test (`/api/backup`, `/api/test` exist).

## 3. Data model

### 3.1 Files (data folder: `data/` next to the code, or `ZK_DATA_DIR`)

| Path | Content |
|---|---|
| `data.db` | SQLite, one table `kv(k TEXT PRIMARY KEY, v TEXT, updated INTEGER)`. One row: `k='state'`, `v` = the whole state as JSON; `updated` in seconds |
| `config.json` | Settings (section 5.1 and `docs/CONFIG.md`). Created with all defaults; new keys are added on start; an invalid file is never overwritten; read again on each use |
| `backups/zaman-YYYYMMDD-HHMMSS.db` | Backups |
| `bg/<sha1>.jpg/png/webp` | Theme background images. Unused ones older than 24 h are removed at the next upload |

### 3.2 The state document

All keys are optional. `?` marks optional fields. Ids are usually the creation time in ms.

**Timer keys** (written by the main page with `PUT /api/state`):

| Key | Shape |
|---|---|
| `segs` | `[{t:"w"\|"b", a, b, sid, g?, sub?, fid?}]`. Break segments have no `g` |
| `cur` | running segment `{t, a, sid, g?, sub?, fid?}` or `null` |
| `sid` | current session id (ms) or `null` |
| `sessions` | `[{id, a, b, sub, note, resume?, rdone?, man?}]`. `sub` is the main subgroup |
| `pending` | id of the session waiting for the end dialog |
| `groups` | `[{n, c, dir?, cap?, p?, nosub?, subs?, nolong?, long?, brk?, brkrep?}]` |
| `g`, `sub`, `fid` | selected group, selected subgroup, running flex block id |

Group fields: `n` name (the identifier), `c` colour, `dir` `"neutral"` or `"down"` (absent = positive), `cap` daily minutes for down groups, `p` folder name, `nosub` no subgroups (default true for neutral), `subs` subgroup list, `nolong` disables "are you still there?" (default true for neutral), `long` own work limit in minutes, `brk` break limit, `brkrep` repeat (all 1–1440). Defaults if empty: "درس" `#a8621f` and "پروژه" `#6a4fc9`. New groups take the next unused colour of a 68-colour palette (`zk/14-palette.js`).

**Shared keys** (written with `PUT /api/tasks`; the timer write never overwrites them):

| Key | Shape |
|---|---|
| `tasks` | `[{id, day, kind?:"task"\|"event"\|"habit", label, note?, color, start, end, bn?, bl?, group?, anyGroup?, bars?:[barId], rid?, tol?, sleep?, goalId?, subject?, auto?, origStart?, origEnd?, moved?, hid?}]`. `hid` is the habit id: set on every instance of one fixed habit, and kept when an instance is edited or detached from its rule **[D22]** |
| `rules` | `[{id, ts:"HH:MM", te:"HH:MM", days[7], from, until\|null, ex:[day], + the task fields}]` |
| `bars` | `[{id, name, color, range, show}]` |
| `goals` | `[{id, name, group, color, start, deadline, show?, keep?, next?, copyOf?, metrics:[{id, name, type:"time"\|"count", unit?, target?, sub?}]}]`. `deadline` is required and is the last day. A goal's **subjects** are its time metrics that have a target, each named by `sub`, else `name` |
| `ui` | `{cur?, day?, week?: {show?, label?}, pins?:[cardKey], unpins?:[cardKey], opts?:{n:[{n,t,u}], u:[unit]}}`. Card keys: `g<goalId>`, `f<flexId>`, `c<counterId>`, `t<taskId>` |
| `flex` | `[{id, type:"block"\|"habit", label, note, color, days[7], by, group, count, len, bn, bl, subs?:[{id,name,unit}], from, until\|null}]`. One `id` can have several versions |
| `flexDone` | `{"<flexId>\|<day>": 1}` |
| `flexVals` | `{"<flexId>\|<day>": {"<subId>": number}}`. Kept when a tick is removed |
| `counters` | `[{id, type:"counter", label, note, unit, target, from, until, color}]`. Versioned **[D24]**: one `id` can have several versions, each with its own validity dates, separate from the counting range `from`–`until` |
| `counts` | `{"<counterId>\|<day>": n}` and, for goal count metrics, `{"g<goalId>.<metricId>\|<day>": n}`. Zero is removed |
| `dayPlan` | `{day: {"<goalId>": {"<metricId>": {v, slot}}}}`; `v` in hours or units |
| `lock` | `{on: bool}` |
| `theme` | `{id, custom:[theme]}` |
| `clog` | append-only log of count metric changes `[{t, g, m, mn, u, d, v, dv}]` |

Pending snoozes (due time, kind, title, text and, for "break over", which break) are stored with the app data, so they survive a restart **[D29]**. Pending wake-up re-rings (due time and ring number) are stored the same way **[D41]**. The unused `xp` key is dropped **[D26]**.

### 3.3 Reading, writing and live updates (`zk/handler.py`, `zk/store.py`, `zk/15-sync.js`)

This describes the current web implementation. `POST /api/alarm/*` also needs a snooze action **[D25]**.

| Request | Behaviour |
|---|---|
| `GET /api/state` | The whole state (`null` if none) |
| `PUT /api/state` | Replaces the state, but shared keys that already exist on the server are kept |
| `PUT /api/tasks` | Replaces only the shared keys sent (not `clog`). `clogAdd` (maximum 200 entries) appends to `clog`. Unknown keys or wrong types: 400 |
| `GET /events[?alarm=1]` | SSE: full state on connect and after each write; `alarm`, `alarm_stop`, `notice` events only for local `alarm=1` pages. Maximum 32 subscribers, queue of 8, ping every 15 s |
| `GET /api/alarm`, `POST /api/alarm/{stop,ping,ack}` | Alarm control |
| `GET /api/sound/<kind>` | The configured sound file of an alarm kind |
| `POST /api/bg`, `GET /bg/<name>` | Background images |
| `GET/POST /api/backup`, `GET /api/subs`, `POST /api/test?kind=task_start\|task_end\|break_end` | Maintenance |

- Writes need `Host: 127.0.0.1:<port>` or `localhost:<port>` and header `X-ZK: 1`. A write body is at most 50 MB. `remote_hosts` names can only read. Other hosts get 403.
- Each write returns a revision (`X-Rev`, based on the clock). A client ignores its own echo (`X-Client`) and frames not newer than its last write. Frames that arrive during a write are held. There is no conflict detection: the last write of a key wins.
- Some pages also receive the state inside the served file, replacing `/*__ZK_STATE__*/null`.

### 3.4 Browser-only storage

`localStorage`: `zk2h` clock hidden, `zk2d` details hidden, `zk.bars` bars hidden (`"0"`), `zk.dayplan.asked` day of the last automatic popup, `zk.theme` theme cache, `zk.fxlite` low power. `BroadcastChannel("zk-theme")` syncs the theme between tabs.

### 3.5 Export and import of the app's own data [D27]

New in the rebuild: the current app has only the Markdown report (4.11), theme files and database backups.

- The user can export the app's data to a file and import it again, on Linux and on Android, for backup and for moving between devices.
- The export holds the whole state document (3.2), including history, the theme background images it refers to, and the settings (`config.json`). It does **not** hold pending snoozes **[D40]** or wake-up re-rings.
- Import **replaces** all data and settings; it does not merge. The app first asks for confirmation, then makes an automatic backup of the current data, then replaces it **[D39]**.
- Only files written by the new app are imported. Files and databases of the old app are not.
- Items in a file that cannot be read are skipped and logged **[D7]**.

The Markdown report (4.11) is for reading and cannot be imported.

## 4. Calculation rules

Unless a rule says otherwise, "now" in the examples is **Saturday 2026-10-10 12:00** local time, and that date is "today". Example results were produced by running the current code, except in parts marked with a decision **[Dn]**: those are worked out from the intended rule.

### 4.1 Timer

Source: `web/js/index/10-timer.js`, `12-actions-today.js`, `14-render.js`, `21-sub-picker.js`.

- Only `cur.a` (start time) is stored. Elapsed time = `now - cur.a`, so the timer survives reloads and server restarts.
- **Close** a segment: append `{t, a, b:now, sid, g, sub, fid}` to `segs`. Segments shorter than 1 second are dropped.
- **Start work**: if there is no `sid`, `sid = now` (new session). Close the running segment; `cur = {t:"w", a:now, sid, g, sub?, fid?}`.
- **Break**: same, with `t:"b"` and no group or subgroup.
- **Continue** keeps session, subgroup and flex block.
- **End** (not while locked): close; session `a` = first segment start, `b` = last segment end, `sub` = the subgroup with most work time (flex block session: the block name); clear `sid`, `fid`, `sub`. No segments: no session.
- **End dialog** is skipped for flex block sessions and when the group of the last work segment of the finished session has "no subgroups", however the session was finished **[D4]** **[D18]**.
- **Change group**: while working, unlocked: same session, new segment. While working, locked: the session ends and a new one starts with the new group. While idle or on break: only the selection changes. The subgroup is cleared. If the new group is not the flex block's group, the block is detached.
- **Change subgroup** while working: if chosen in the popup that opened with this segment, it applies from the segment start; later, the segment is split.
- **Start a flex block**: finishes any other running session, creates the group if needed, and starts work with `fid` and with the block name as subgroup, so the time counts for goals while it runs **[D2]**. A subgroup chosen later by the user replaces it. On a break of the same block it just continues.
- **Rename or merge a group** updates every reference to the old name: recorded and running segments, the selected group, tasks, rules, flex rules and goals **[D3]**. A task, rule or flex rule that used its own name as the group gets the new name in its `group` field, so it still matches. On merge, subgroup lists are combined.
- **Delete a group**: a group with recorded or running work cannot be deleted, only merged into another (as today). At least one group remains. If goals, tasks (including repeating rules) or flex rules use the group, the app first asks which group to move them to, moves them, then deletes it **[D34]**. Cancelling deletes nothing. Example: "English" has no recorded work, one goal, two tasks and one flex rule; choosing "Study" moves all four.
- **Editing a session's subgroup** changes only the work segments of the main subgroup, including segments without their own `sub` (they count as main). Segments of other subgroups stay **[D23]**.

Example: Start at 09:00 (group "درس"), Break at 09:50, Continue at 10:00, End at 10:30 → `segs`: work 09:00–09:50, break 09:50–10:00, work 10:00–10:30; one session 09:00–10:30; work 1 h 20 m, break 10 m.

Example of [D23]: a session with 60 min math, 20 min physics and 10 min without a subgroup has main subgroup math. Changing it to chemistry gives chemistry 70 min, physics 20 min.

### 4.2 Work time and day statistics

Source: `zk/03-range-work.js` (`ZK.workIn`), `web/js/index/04-time-stats.js`, `07-clock-dials.js`.

`workIn(range, group?, sub?, block?)` sums the overlap of work segments (including the running one):
- With a group: only that group (any type).
- Without a group: only positive ("up") groups. Neutral and down groups do not count.
- A segment's subgroup is `seg.sub`; if missing, the session's `sub`.

Selected-day statistics (segments clipped to the day):

| Value | Definition |
|---|---|
| Work | positive groups |
| Wasted | down groups; shown with the sum of all daily caps. Caps are display only, never an alarm **[D21]** |
| Break | break segments |
| Total | work + wasted + break (neutral excluded) |
| Purity % | work ÷ total |
| Count, longest | number and longest of positive work **segments** |
| First, last | of all segments |

The totals under the dials count all work, including neutral and down groups.

Example: work 3 h (positive), film 1 h (down), break 30 m, sleep 7 h (neutral) → work 3:00, wasted 1:00, total 4:30, purity 67 %.

### 4.3 Tasks

Source: `zk/04-tasks.js`, `13-bars.js`.

- Only items of kind task (or no kind) count in percentages; events and habits do not.
- Task group = `group`, else `label`. With `anyGroup`, all positive groups count.
- `net = max(1 min, end - start - bn × bl)`.
- `work` = matching work inside `[start, end]`.
- `percent = min(1, work / net)`: capped at 100 % everywhere **[D14]**.
- Several tasks: `sum(min(net, work)) / sum(net)`.
- Status: waiting (before start), running, then complete (100 %) or incomplete.

Example: task 09:00–11:00, group "درس", 2 × 10 min breaks; work 09:00–10:00 → net 100 min, 60 %. Add a second task 10:00–11:00 with no work → together 60 / 160 = 37.5 %.

### 4.4 Goals, quotas and deadlines

Source: `zk/05-goals.js` (`goalPlan`, `metricInfo`, `carried`, `forecast`), `16-daypick.js`.

Definitions: `s0` = start of the start day, `e0` = end of the deadline day, `t0` = start of the planned day.
`left = max(1, days from t0 to e0)` (includes that day and the deadline day).
`pace = clamp((now - s0) / (e0 - s0), 0, 1)`.

**Time metric** (work of the goal's group whose subgroup equals `metric.sub` or `metric.name`):
- `before` = work in `[s0, t0)`, `today` = work that day, `total = before + today`.
- `quota = max(0, target - before - carried) / left`. Work done today does not change today's quota.
- `fraction = min(1, total / target)`; `lead = total - target × pace` (ahead if positive; within ±1 minute = on plan); `done = total >= target`.

**Count metric** (typed values from start to deadline): rule 4.7 with `from` = start and `to` = deadline. Quota is rounded up. The lead uses whole days.

**Goal totals**: overall % = simple mean of the fractions of metrics that have a target. Hour sums, `ahead`, rate, need and forecast use time metrics only. Each metric is capped separately.

**Commitment**: `plan` = commitment if set, else quota. Today's fraction per metric = `min(1, today / commitment)`; without commitment `min(1, today / quota)` (1 if quota is 0). A commitment of 0 is left out. Goal "today %" = mean of these.

**Suggested commitment**: count metrics use the quota (already a whole number). Hours are rounded **up** to the next quarter, at least 0.25, so accepting the suggestion never gives a "below quota" warning **[D10]**. Example: quota 2.29 h → 2.5 h.

**Future day**: `carried` = sum of commitments from today up to the day before the planned day; for today only `max(0, commitment - already done)`.

**Forecast** (time only): `rate = done / max(1, days since s0)`; `need = remaining / left`; `eta = now + remaining / rate`; `late = eta - e0` in days. Text: finished; "deadline passed, X left"; "no work yet"; more than 365 days late; about on time (|late| rounds to 0); or "about N days early/late (date)", plus the needed and current daily hours.

**Warnings** for a day: no commitment yet; commitment below quota (and done below quota), with the new quota for later days `max(0, target - (total - today) - carried - max(commitment, today)) / (left - 1)`; metric behind the straight line; forecast is late.

**Example.** Goal 2026-10-03 → 2026-10-16. Metrics: math, 20 h; tests, 140. Done: 4 h and 40 tests on 10-05; 1 h and 5 tests today.
- `left = 7`, `pace = 7.5 / 14`.
- Math: quota `(20 - 4) / 7` = 2.29 h (2:17). Total 5 h = 25 %. Lead `5 - 10.71` = 5:43 behind.
- Tests: quota `ceil((140 - 40) / 7)` = 15. Total 45 = 32 %. Lead `40 - 140×7/14` = 30 behind.
- Overall 29 %. Today `mean(1/2.29, 5/15)` = 39 %.
- Rate `5 / 7.5` = 0:40 per day; need `15 / 7` = 2:09 per day; ETA 2026-11-02 → "about 16 days late".
- Commit 3 h and 20 tests today, then look at 10-11: carried 2 h and 15 tests; `left = 6`; quotas `(20-5-2)/6` = 2.17 h and `ceil((140-45-15)/6)` = 14.
- Commit only 1 h today instead: warning says later quota rises from 2:17 to `(20-4-1)/6` = 2:30.

### 4.5 Weekly analysis

Source: `zk/17-weekly.js`, `web/js/goalweek.js`.

Week part = the days of the Saturday–Friday week inside the goal. For each metric with a target:
- `share = max(0, target - done before the week) × days in week part / days from week part start to deadline` (count: rounded up, never above the remainder).
- Past week: `done` or `missed`. A shortfall automatically raises later shares.
- Current week: `need = (share - done) / days left in week (with today)`; `avg` = daily mean of the previous 14 days (from the start date at most).
  - share reached: `done`
  - `avg` missing or 0: `risk` on the last day, else `watch`
  - `need <= 0.9 × avg`: `safe`; `<= 1.3 × avg`: `watch`; else `risk`
  - projection = `(total + avg × (days to deadline - 1) + max(0, avg - today)) / target`; shown green from 97 %.
- Week % = mean of `min(1, done/share)`; goal week status = the worst metric status (`done` only if all are).

Example (goal above, week 10-10 → 10-16): math share `16 × 7/7` = 16 h, done 1 h; `avg` = 4 h / 7 = 0.57 h; `need` = 15/7 = 2.14 h → **risk**; projection 42 %. Tests: share 100, done 5 → **risk**, projection 57 %.

### 4.6 Fixed habits, streak, reschedule

Source: `zk/06-habits.js`, `08-reschedule.js`.

Work of the habit's group within `[start - 3 h, end + 6 h]`. `tol` defaults to 30 minutes.

| Order | Condition | Result |
|---|---|---|
| 1 | no work and `now > start + tol` | fail (start) |
| 1 | no work, otherwise | pending |
| 2 | first work later than `start + tol` | fail (start) |
| 3 | `now <= end + tol` | ongoing |
| 4 | last work later than `end + tol` | fail (end) |
| 5 | work < 80 % of the planned length | fail (short) |
| 6 | otherwise | ok |

Starting or finishing early is never a failure.

Example: sleep 23:00–07:00 (8 h). 23:20–07:10 = ok. Start 23:31 = fail (start). 23:20–05:00 = 5 h 40 m < 6 h 24 m = fail (short). End 07:31 = fail (end).

**Streak**: instances with the same habit id (3.2) that have started, newest first **[D22]**. Renaming or editing one instance does not break the chain; two habits with the same name are separate. Pending and ongoing are skipped; count `ok` until the first fail. Days with no instance do not break it.

**Reschedule** (button): today's habits that are `fail`, in start order, move to now, then one after another with 10 minute gaps, keeping their length. `origStart`, `origEnd`, `moved` are recorded; `id` stays.
Example at 12:00: failed habits 08:00–08:30 and 10:00–11:00 → 12:00–12:30 and 12:40–13:40.

### 4.7 Counters (non-time tasks and count metrics)

Source: `zk/10-counters.js`; server copy `zk/flex.py` (`_counter_info`).

- `total` = sum of entries inside `[from, to]`; `today` = that day's entry. A new value replaces the day's value (rounded to 2 decimals, not below 0).
- `target` at least 1. `daysLeft = max(1, days from today to `to`, inclusive)` (1 without `to`).
- **`quota = max(0, ceil((target - (total - today)) / daysLeft))`**; met if `today >= quota`.
- `lead` = (total before today) − `target × days elapsed / span`; rounded down if ahead, up if behind.
- `fraction = min(1, total/target)`; done if `total >= target`.

**Versions [D24]**: editing a counter keeps history, in the same way as flex rules. The old version stays in force up to yesterday, and a new version starts today (a version created today is changed in place). A day is always calculated with the version in force on that day (target, unit, range). Recorded values belong to the counter id and are shared by all versions.

**Delete [D33]**: the version in force ends yesterday and no new one starts. From today the counter has no card, progress bar or reminder. Past days still show it, and all recorded values are kept. Example: delete on 10-10 → 10-09 still shows the counter, 10-10 does not.

Example: 70 pages, 10-08 → 10-14; entries 8, 7, and 4 today → total 19, days left 5, quota `ceil((70 - 15)/5)` = 11, lead `15 - 20` = 5 behind. If the target is changed to 100 today, today's quota is `ceil((100 - 15)/5)` = 17, while 10-09 is still shown against 70 (quota `ceil((70 - 8)/6)` = 11).

### 4.8 Flex blocks, flex habits, capacity

Source: `zk/09-flex.js`, server copy `zk/flex.py`; `web/js/index/13-pin-cards.js`.

- A rule is active on a day if `from <= day <= until` (open ends allowed) and `days[weekday]` is set. Of several versions of one id, the one with the latest `from` wins.
- Editing: a version created today or later is changed in place; an older one gets `until` = yesterday and a new version starts today. Delete works from today on.
- **Block**: `target = max(1,count) × max(1,len)` minutes. Only work started from the block (`fid`) counts, within the day. It also counts live for goal metrics labelled with the block name **[D2]**. Completed blocks = `min(count, floor(work/len))`; fraction `min(1, work/target)`; done if `work >= target`.
- **Habit**: done if ticked in `flexDone`.
- **Streak**: walk back from today to the earliest `from`; skip days when the rule is inactive; count done days; an unfinished today is skipped; the first unfinished earlier day ends it.
- "Before HH:MM" only marks the card late and drives a reminder.

Example: 3 × 45 min, worked 100 min → 2 of 3 blocks, 74 %, 35 min left. Habit on Saturday, Monday, Wednesday, done on 10-07 and 10-05 but not 10-03: today (10-10, not yet done) is skipped → streak 2.

**Capacity** (`06-habits.js`) = 24 h − total length of fixed habits marked "sleep" whose `day` is that day; if none, 24 − 8 h. Example: sleep 23:00–06:00 → 17 h; no sleep habit → 16 h.
The warning compares capacity with: the sum of time commitments or quotas of all goals, plus the targets of flex blocks whose name is not a goal subject.

### 4.9 Automatic day layout

Source: `zk/11-planning.js` (`planDay`, `nearestFree`), `web/js/plan.js`.

- Goals: with deadline, visible, active on that day; earliest deadline first.
- For each time subject: `need = plan - max(work done, time already placed)`. Skip below 10 minutes.
- Split into `n = ceil(need / 90 min)` equal pieces, rounded to 5 minutes, at least 20 minutes.
- Placement window: today from `now + 5 min` rounded up to 5; other days from 08:00, or 15 minutes after the previous day's sleep if it ends that morning. Ends at 23:30, or 30 minutes before the start of the day's own sleep if that is earlier.
- **Sleep after midnight [D9]** (start before 05:00 **[D32]**) belongs to the end of the previous calendar date: it never cuts off the date on which its clock time falls. Capacity (4.8) counts it for the day it belongs to.

Example of [D9]: sleep 01:00–08:00 for Saturday 10-10 means 10-11 01:00–08:00. Layout on 10-10 ends at 23:30; layout on 10-11 starts at 08:15; capacity of 10-10 is 17 h.
- Keep 5 minutes around every item of the day. Goals take turns, one piece each. Within a goal, subjects are placed in order.
- A piece goes into its commitment slot if possible, else to the first free place. If there is none, halve it once; what cannot be placed is reported.
- `nearestFree` returns the wanted start if free, else the free position closest to it. Example: busy 100–200, length 50, wanted 120, range 0–1000 → 50.
- Manual chip placement differs: piece length = min(remaining, 90), at least 15 min, halved repeatedly down to 15; day end 24:00.

Example: tomorrow is the deadline, math 8 h and physics 4 h left, empty day → 6 math and 3 physics pieces of 80 minutes, 08:00–09:20, 09:25–10:45, … 19:20–20:40.

### 4.10 Progress bars

Source: `zk/13-bars.js`.

| Bar | Value |
|---|---|
| Current task | the latest-started task running now |
| Today's tasks | weighted % of tasks with `day` = today |
| This week's tasks | weighted % of tasks starting this week |
| Custom bar | weighted % of tasks linked to it that start in its range |
| Goal | overall %, thin second line = today % (not before start or after deadline) |
| Counter | total ÷ target |

Built-in bars can be hidden or renamed; custom bars, goals and counters can be hidden with `show:false`.

Example: only the 60 % task of 4.3, linked to one weekly bar → today 60 %, week 60 %, custom 60 %, current "no task now" (it ended at 11:00).

### 4.11 Export

Source: `zk/12-export.js`. Persian Markdown with Latin digits; durations like `1h25m`. For each day (both calendars): summary (positive, negative and neutral work, break, purity, first/last activity, capacity, task count and weighted %, totals per group and subgroup); tasks, events and habits with status; flex rules; counters; goals with metrics and forecast (not for future days); list of intervals. Past days are evaluated as of the end of that day. Order of range ends does not matter.

Example: a day with work 09:00–10:00 gives the line `- کار مثبت: 1h در 1 بازه (طولانی‌ترین 1h)`.

### 4.12 Backup retention

Source: `zk/backup.py`.

- Every 20 s: if the state changed since the last backup and the last attempt is at least `every_min` old → snapshot with the SQLite backup API, integrity check, optional copy to `extra_dir`. One backup follows each service start.
- Keep: the newest `keep_recent` (24), plus the newest of each day for `keep_days` (30), plus the newest of each ISO week for `keep_weeks` (26). Only files named `zaman-<date>-<time>.db` are ever deleted.

Example: one backup per hour for 40 days → 54 files remain (24 hourly, then daily ones, then weekly ones).

### 4.13 Weekly repeats

Source of the formulas: `web/js/calendar.js` (`inst`, `gen`, `saveForm`). There only the calendar page generates; in the rebuild the **core** does **[D11]**.

- A rule creates real `tasks` entries from `from` to the earlier of `until` and today + 180 days, on the chosen weekdays, except days in `ex`.
- The core generates without any screen open: at start, when a rule changes, and as days pass, so the next 180 days are always filled.
- Instance id = `rule.id × 4096 + (days since 1970-01-01 mod 4096)`, so generating again adds nothing twice. Rule id = creation time in seconds.
- With "N weeks", `until` = Friday of the N-th week, counting the current week as the first.
- An item that crosses midnight belongs to its start day (`day`). A sleep habit that starts before 05:00 belongs to the previous date **[D9]** **[D32]**.

Example: rule created Saturday 10-10, weekdays Saturday and Monday, 2 weeks → `until` 10-23; instances 10-10, 10-12, 10-17, 10-19.

## 5. Alarms and notifications

Current sources: `zk/alarms.py` (rules and delivery), `web/js/index/16-alarm-overlay.js` (page side). The core raises all alarms from the saved state and the device's local time, **with or without an open screen**. Goals and goal deadlines raise no alarm.

**Invalid items [D7]**: an item with missing or unreadable required fields (for example a task without `start`) is skipped and logged. It never stops other alarms.

### 5.1 Settings (`config.json`)

| Kind | Default sound on Linux (`/usr/share/sounds/freedesktop/stereo/`) | Urgency |
|---|---|---|
| `task_start` | `message.oga` | normal |
| `task_end` (also flex block done) | `complete.oga` | critical |
| `break_end` | `alarm-clock-elapsed.oga` | critical |
| `long_run` | `alarm-clock-elapsed.oga` | critical |
| `flex_remind`, `counter_remind` | `message.oga` | normal |

| Key | Default |
|---|---|
| `long_run.work_min` / `break_min` / `repeat_min` | 180 / 60 / 30 (0 = off) |
| `flex_remind_at`, `counter_remind_at` | `"21:00"` |
| `alarm.max_sec` | 120 (0 = until stopped); all alarms except the wake-up alarm **[D41]** |
| `alarm.snooze_min` | 10 **[D29]** |
| `alarm.page_gone_sec` | 6 |
| `alarm.open_page_if_closed` | true |
| `alarm.group_break_repeat_min` | 5 |
| `break_repeat_sec` / `break_repeat_max` | 180 / 10 |
| `grace_sec` | 60 |

- A critical alarm with an empty or missing sound uses the default sound of its kind **[D8]**.
- A non-critical alarm with `sound: ""` is silent. If its sound file is missing, the default sound is used.
- `journal_remind`, `phone` and `ZK_PHONE_PORT` are dropped **[D15]**.

### 5.2 Delivery

1. Every alarm also shows a system notification with its title and text (Linux today: `notify-send -a "زمان خالص" -u <urgency>`).
2. **Critical → always the full ringing alarm [D8].**
   - A new one replaces the ringing one.
   - It shows title, text, elapsed time and the buttons **Stop** and **Snooze** **[D25]**, and loops the sound.
   - **Only one sound source plays at any time [D12]**: once an open screen takes over the sound, the background player stops; a screen opened while the background player rings must not add a second sound.
   - Stop and Snooze close it on every screen. It also ends at `max_sec` (the wake-up alarm: after 10 minutes, see below) or when replaced.
3. **Other urgency → notice** with one short sound (none if `sound` is empty).

How the current Linux app delivers a ringing alarm (the mechanism may differ in the rebuild):
- A connected main page gets the SSE event `alarm`, shows a full-screen overlay with a flashing red border, sets "⏰" in the tab title, loops the sound and pings every 2 s. It reports whether it could play (`ack`). On refusal, or no answer in 2.5 s, the server plays with `paplay`.
- With no page connected, the server plays and, if `open_page_if_closed`, opens the main page.
- A page that had pinged and is silent for more than `page_gone_sec` ends the alarm. Server playback gives up after 3 failures in a row. A reloaded page restores the alarm from `GET /api/alarm`.
- Notices are toasts on the main page (at most 4, 9 s). No page, or no confirmation in 2.5 s → `paplay`.
- Until the first click or key press, the page warns that the browser may block sound.

**Snooze [D29]**: stops the sound, closes the alarm on every screen, and raises the same alarm again after `alarm.snooze_min` minutes. It exists on ringing alarms only, not on notices. A pending snooze survives a restart of the app or device.

Example: "task end" rings at 11:00, Snooze at 11:01 → it rings again at 11:11.

- **Break repeats are held back [D37]**: from Snooze until the snoozed alarm is due, no other "break over" alarm (task, block or group limit) rings for that break. Repeats continue after the snoozed ring. Example: break alarm at 10:10, Snooze at 10:11 → nothing at 10:13, 10:16 or 10:19; it rings at 10:21, then at 10:24, 10:27, …
- **Break ended [D38]**: a snoozed "break over" alarm is dropped if that break is no longer running.
- **App closed [D38]**: a snooze that came due while the app or device was off rings at the next start, however late (the grace period does not apply). The only exception is an ended break.

**Wake-up alarm [D41]**: the end alarm of a sleep habit (a fixed habit marked "this is sleep").
- Each ring lasts 10 minutes; `alarm.max_sec` does not apply.
- If neither Stop nor Snooze is pressed, it rings again 10 minutes after the ring ends, at most **3 rings in total**.
- Stop ends it, with no further rings. Snooze works as for any alarm (`alarm.snooze_min`).

Example: sleep ends at 07:00, nothing pressed → rings 07:00–07:10, 07:20–07:30, 07:40–07:50, then no more.

There is no "quiet for an hour", no other action button and no alert feed **[D25]**.

A key prevents repeats (kind, item, time or repeat number). "Within grace" below means 0 to 60 s after the moment; older events are skipped, for example after suspend.

### 5.3 Rules

| Alarm | Fires when | Title / text | Kind |
|---|---|---|---|
| Task start | within grace of `start` of any item in `tasks` (task, event, fixed habit **[D19]**), and no work segment is running **[D20]** | «شروع تسک» / label | `task_start` |
| Task end | within grace of `end` of **every** task and fixed habit, sleep included, **completed or not** **[D19]** **[D30]**. Never for events | «پایان تسک» / label | `task_end` |
| Break over (task or block) | see below | «پایان استراحت» | `break_end` |
| Group break limit | on break at least `brk` minutes, then every `brkrep` (else 5) minutes, at most 201 alarms | «پایان استراحت» / "group — …" | `break_end` |
| Flex block done | working on a block; today's block work just passed `n × len` (within grace), `1 <= n <= count` | «پایان بلوک» / "name — block n of count" | `task_end` |
| "Before HH:MM" reminder | within grace of `by`; block or habit not finished today | «ترجیحاً تا الان» | `flex_remind` |
| Day-end flex reminder | at `flex_remind_at`; unfinished active rules without `by`, one combined message | «هنوز N مورد مونده» | `flex_remind` |
| Counter reminder | at `counter_remind_at`; counters not done and today below quota, one combined message with Persian digits | «سهمیه‌ی امروز» or «هنوز N سهمیه مونده» | `counter_remind` |
| Are you still there? | running segment longer than the limit | «هنوز اینجایی؟» | `long_run` |

Examples: a task 09:00–11:00 alarms at 11:00, whether 100 or 60 minutes of work were done. A sleep habit 23:00–07:00 alarms at 23:00 (unless work is running) and always at 07:00, with the wake-up behaviour of 5.2 **[D41]**. Completion, the 80 % rule and streaks (4.6) have no effect on this alarm.

**Break over (task or block).** The break started at `a`. Take the latest-started task with `start <= a < end`; **events [D5] and fixed habits [D31] are ignored**. If there is none, take the flex block of `cur.fid`. If the chosen one has `bl > 0`, fire at `a + bl`, then every `break_repeat_sec`, **at most `break_repeat_max` alarms in total** (10 = the first and 9 repeats) **[D16]**. First text: "break k of bn is over" or "this break is outside the allowance" (`k` = 1 + earlier breaks in the task window, or of this block today). Later: "you are still on break".

Example: task 09:00–12:00, `bl` 10; break from 10:00 → alarms at 10:10, 10:13, … 10:37. An event or a habit 09:30–11:00 changes nothing.

**Fallback [D6].** If the chosen task or block has no break limit (`bl = 0`), or there is none, the group break limit applies. Example: inside a task with `bl = 0`, on a break from a block with `bl = 10`, group `brk` 15, break from 10:00 → first alarm at 10:15.

**Group of the running segment**: `cur.g`, else the group of the last work segment of the session, else the selected group.

**Are you still there?**
- Off for groups with `nolong` (default: neutral groups).
- Limit: `work_min` or `break_min`; repeat every `repeat_min`.
- A group's `long` replaces the work limit and is also the repeat interval **[D18]**.
- A group with `brk` is not checked during breaks.
- Fixed habits, sleep included, do **not** silence this alarm **[D36]**. Only `nolong` turns it off (and a group `brk` replaces the break check).

Examples: work from 08:00 → 11:00, 11:30, 12:00, …; break from 08:00 → 09:00, 09:30, …; group `long` 45, work from 08:00 → 08:45, 09:30, 10:15. Group `brk` 15, break from 10:00 → 10:15, 10:20, 10:25, …

Flex block example: 2 × 45 min, working from 09:00 → 09:45 "block 1 of 2", 10:30 "block 2 of 2". Counter example (4.7 data, today 4 of 11): 21:00, "7 p left of today's quota".

Other notifications: a failed automatic backup sends one critical system notification.

### 5.4 Removed phone and Android behaviour (tag `before-cleanup`)

Documented for reference only; it is **not** part of the intended behaviour. It shows what an Android implementation of 1.2 may need. Sources: `zk/phone.py`, `web/js/remote.js`, `android/…/PollService.java`, `Sound.java`, `LocalAlarms.java`.

**Server.** A second server on the LAN (port 8766), paired with a 6-digit code (5 minutes, 5 tries), token in `X-Phone-Token`. Every alarm was added to a feed of the last 100 items. Clients long-polled (up to 25 s). Action buttons:

| Alarm | Buttons |
|---|---|
| Task start | start (switches group, starts work), 10 minutes later |
| Task end | break, end session, 5 minutes later |
| Break over | continue work, 5 more minutes, end |
| Are you still there? | I am here (mutes this kind 60 min), break, end |
| Flex and counter reminders | 30 minutes later |
| Journal reminder | mood 1–5 |

Any button marked the item done and stopped the computer alarm. "End" was refused while locked. Snoozes were kept in memory only.

**Journal reminder** (removed with the journal): at `journal_remind.at` (21:30) if today had no entry. Default sound empty.

**Which items rang**: critical, not done, and either the computer alarm still ringing or (if it never rang) younger than `phone.ring_sec` (45 s). Items missed for up to 15 minutes were shown later as normal notifications. A first-time client showed no old items.

**Phone web page**: ringing screen with action and stop buttons; three generated tones every 2 s with vibration; toasts (20 s) with two tones; local settings for volume, tone (beep, chime, siren) and vibration.

**Android app**: foreground service with a permanent "connected / disconnected" notification. Normal alerts: high-priority notification with up to 3 buttons, suppressed for non-critical items while the app was visible. Urgent alerts: full-screen notification, looping ringtone on the alarm stream at the chosen volume (default 100 %, restored afterwards), vibration, up to 2 buttons plus "stop". If the computer forgot the phone, it said so and stopped. No start after reboot.

`LocalAlarms.java` describes offline alarms for the next 48 hours, but it is not declared in the manifest and nothing calls it. The app's README says it was never compiled or tested.

**Two behaviour changes made by the cleanup commit itself** are kept **[D18]**: a group's `long` limit now repeats every `long` (before: every `repeat_min`), and "no subgroups" groups get no end dialog.

## 6. Decisions

The owner's answers to the questions raised about the code. "Change" means the current code behaves differently.

| D | Decision | Against current code | Where |
|---|---|---|---|
| 1 | The lock stays unlocked after the 2 s hold | change | 2.1 |
| 2 | A running flex block counts for goals live | change | 4.1, 4.8 |
| 3 | Group rename and merge update all references | change | 4.1 |
| 4 | No end dialog for "no subgroups" groups | change (locked switch) | 2.1, 4.1 |
| 5 | Events do not suppress break alarms | change | 5.3 |
| 6 | Without a task or block break limit, use the group limit | change | 5.3 |
| 7 | Invalid items are skipped and logged; other alarms continue | change | 5, 3.5 |
| 8 | Critical always shows the full alarm, with a default sound | change | 5.1, 5.2 |
| 9 | Sleep after midnight is the end of the same day | change | 2.2, 4.9, 4.13 |
| 10 | Suggested hours are rounded up | change | 2.5, 4.4 |
| 11 | The core generates repeats; no screen needed | change | 4.13 |
| 12 | Ring once only (never two sounds at once) | change | 5.2 |
| 13 | Remove the dead links | change | 2.3, 2.4 |
| 14 | Percentages are capped at 100 % | keep; fix the note | 2.1, 4.3 |
| 15 | Drop `journal_remind`, `phone`, `ZK_PHONE_PORT` | change (`docs/CONFIG.md`) | 5.1 |
| 16 | `break_repeat_max` = 10 alarms in total | keep | 5.3 |
| 17 | The empty-summary message is right; the test is wrong | keep; fix the test | below |
| 18 | Keep the behaviour after the cleanup commit | keep | 4.1, 5.3, 5.4 |
| 19 | Fixed habits, sleep included, have start and end alarms | keep | 5.3 |
| 20 | Keep start suppression (its earlier "no end alarm for completed tasks" is replaced by D30) | keep | 5.3 |
| 21 | Daily caps are display only | keep | 4.2 |
| 22 | Habit streaks match by ID | change | 3.2, 4.6 |
| 23 | Editing a session's subgroup changes only main-subgroup segments | change | 4.1 |
| 24 | Counters are versioned and keep history | change | 3.2, 4.7 |
| 25 | Alarms have only Stop and Snooze; no mute, other buttons or feed | change (Snooze is new on screen) | 5.2 |
| 26 | Drop `xp`, the `/alarm` page and the hidden task form | change | 2, 3 |
| 27 | Start with an empty database; no import from the old app. Keep export and import of the new app's own data (replaces the earlier decision to import `data.db`) | new | 3.5 |
| 28 | Android and Linux now, Windows possible later, platform interfaces | new | 1.2 |
| 29 | Snooze: 10 minutes, configurable, alarms only, survives restart | change | 3.2, 5.1, 5.2 |
| 30 | Every task and fixed habit rings its end alarm, completed or not. Habit success and streaks are unchanged | keep | 5.3 |
| 31 | Habits do not suppress break alarms | change | 5.3 |
| 32 | The 05:00 cut-off applies to sleep after midnight only; statistics and quotas change day at 00:00 | change | 2.2, 4.9, 4.13 |
| 33 | Deleting a counter keeps its history and deactivates it from today | change | 2.2, 4.7 |
| 34 | Before deleting a group used by goals, tasks or flex rules, ask where to move them | change | 4.1 |
| 35 | Old journal data is not needed | keep | - |
| 36 | Habits do not silence "are you still there?" | change | 5.3 |
| 37 | Snooze also holds back break repeats | change | 5.2 |
| 38 | Drop a snoozed break alarm if the break has ended; a snooze due while the app was closed still rings | change | 5.2 |
| 39 | Import replaces all data, after confirmation and an automatic backup | new | 3.5 |
| 40 | Export includes settings, not pending snoozes | new | 3.5 |
| 41 | The wake-up alarm rings 10 minutes; without Stop or Snooze it rings again 10 minutes later, 3 rings in total. Other alarms keep `alarm.max_sec` | change | 5.1, 5.2 |

**D17, test to correct**: `test_summary_box_shows_the_commitment_of_the_selected_future_day` (`tests/test_ui_dayplan.py`) must accept the message «برای این روز تعهدی نبسته‌ای» on a day without commitments. The test itself has not been changed.

## 7. Assumptions

The simplest behaviour was chosen for these minor points. None of them blocks phase 1 (alarms); change any that is wrong.

**Alarms**

1. Only "break over" alarms are held back by Snooze. Other alarms, including new ones of other kinds, ring as usual.
2. `break_repeat_max` counts automatic break alarms that actually rang. Held-back repeats and snoozed rings do not count.
3. A break has ended when that break segment is no longer running. A later break is a different one.
4. If several snoozes are overdue at start, they are raised in due order. As usual a new alarm replaces the ringing one, so the last one keeps ringing; each still shows its notification.
5. An alarm other than the wake-up alarm that stops by itself (`max_sec`) does not ring again.
6. "10 minutes later" is counted from the end of the previous ring.
7. A Snooze starts a new series: the snoozed ring is again ring 1 of 3.
8. The wake-up durations (10 minutes, 10 minutes, 3 rings) are fixed, not settings.
9. A wake-up ring replaced by another alarm before its 10 minutes are over counts as unanswered; it rings again 10 minutes after it was replaced.
10. A wake-up re-ring that came due while the app or device was off rings at the next start, like a snooze (D38).

**Export and import**

11. If the backup fails or the file cannot be read, nothing is replaced. Unreadable single items are skipped (D7).
12. The backup made before an import holds the same content as an export.
13. Import clears pending snoozes and wake-up re-rings.
14. An imported sound path that does not exist on this device falls back to the default sound (5.1).
