# Zaman Khales: functional specification

"Zaman Khales" (زمان خالص, "pure time") is a single-user, local study timer and planner. This document describes what the code on `main` does (commit `43680c2`), so that the app can be rebuilt in another language. It describes current behaviour, including behaviour that looks wrong. Doubts and suspected bugs are in [section 6](#6-questions-for-you).

Contents: [1. Overview](#1-overview) · [2. Features and screens](#2-features-and-screens) · [3. Data model](#3-data-model) · [4. Calculation rules](#4-calculation-rules) · [5. Alarms and notifications](#5-alarms-and-notifications) · [6. Questions for you](#6-questions-for-you)

## 1. Overview

### 1.1 Architecture

- A local HTTP server (Python standard library, `server.py` and `zk/`) listens on `127.0.0.1:8765` (`ZK_PORT`).
- State is one JSON document in SQLite. The browser does almost all calculation and writes the state back.
- Two background threads run: the alarm tick (every 1 s) and automatic backup (checked every 20 s).
- Live updates go to open pages over Server-Sent Events (SSE).
- The UI is plain HTML, CSS and JavaScript in Persian (`lang="fa"`, right to left), with the bundled Vazirmatn font. There is no framework and no network dependency.
- The server concatenates some source folders into one file: `web/js/zk/` to `/zk.js` (shared rules), `web/js/index/` to `/index.js` (main page), `web/css/index/` to `/index.css`.
- Desktop integration (Linux): `notify-send`, `paplay`, `xdg-open`. `scripts/install.sh` installs a systemd user service and a desktop entry.

### 1.2 Conventions used everywhere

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

### 1.3 Vocabulary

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

Routes: `/` main page, `/calendar`, `/goals`, `/plan`, `/dayplan`, `/alarm`.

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
- **Lock**: removes the End button. One click locks. Unlocking needs a 2 second press-and-hold (also Enter/Space held). Stored on the server.
- Group chips: select a group; `+` creates a group (name prompt); `✎` enters edit mode, then a chip opens the group settings. `⬇` marks a "down" group and `○` a neutral group. Groups with the same parent folder name collapse under a `📁` chip; the folder of the current group is always open.

Timer behaviour is rule 4.1.

#### Subgroup popup ("what is this session?")
Opens when a new session starts, and when the group changes while working. Not for groups with "no subgroups". Choose a chip, type a new name, or "no subgroup". The options are: the group's configured subgroups, then the time-metric names of goals in that group. If both are empty, the 8 most used earlier subgroups of the group. A new name is saved into the group's list (maximum 40 names, 60 characters each).

#### End-of-session dialog
Opens after **End** (except for flex block sessions and "no subgroups" groups). Fields: subgroup (with chips of up to 8 earlier names), "where did you stop and what is next?" (only for positive groups, maximum 200 characters), free note. Buttons: Save, Skip, and Delete (only for manually added sessions). Ctrl/Cmd+Enter saves, Escape closes. The pending dialog reappears on reload.

#### "Resume" bar
Under the timer, for the current or selected group: the newest "where did you stop" note per subgroup (at most 3), with "today / yesterday / N days ago". ✓ hides it (`rdone`). A newest note that is marked done also hides older notes of that subgroup. Click to edit the session.

#### Day card
- Previous/next day. You can go forward up to 366 days.
- Two 12-hour dials (AM and PM): recorded work arcs in group colour, break arcs, hands on today, and thin bars for tasks, events and habits (solid, dashed and long-dashed). Overlapping items use extra outer lanes. The part of a task covered by matching work is lit. Hovering shows a tooltip with times, duration, group, note and percentage.
- Under each dial: total work and break of that half day.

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
- The editor is only on the main page. The theme applies to the main, calendar, goals, day-plan and alarm pages (not `/plan`).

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
- Editing one instance of a repeat detaches it from the rule. A rule itself cannot be edited.
- Delete: "delete this day", or "delete the whole repeat" (from today; past instances stay). Deleting a counter also deletes its recorded values.

### 2.3 Goals `/goals` (`goals.js`, `goalweek.js`)

Sections, in order:
1. Preview of the progress bars.
2. **Weekly analysis** per goal (rule 4.5): week navigation, status chips, one row per metric, three charts (days of the week, past weeks, whole path with projection).
3. Built-in bars: show/hide and rename "current task", "today's tasks", "this week's tasks".
4. **New goal**: name, group (or all groups), length in days including today (default 30), copy the metric structure of an earlier goal, metric rows (name, number or hours, unit, optional target), colour. Name and unit dropdowns are learned from use. Names that differ only in Arabic/Persian ي/ی ك/ک, spaces, half-spaces or digits are merged. List entries can be removed.
5. **Copy from the previous period**: choose goals and a new start date. Each copy keeps metrics, targets and length. Preselected: goals whose deadline is within 6 days of the latest deadline. Default start: day after the latest deadline, or today if later. A finished source goal is hidden.
6. **Goal plans**: capacity line, each goal with edit, delete, progress, forecast, metric rows, add/remove metric. The edit dialog changes name, group, start, deadline, visibility on the main page, colour and all metrics, including the "session label" (`sub`) of a time metric. Renaming a time metric without a label asks for confirmation. Hidden finished goals are under "previous periods".
7. **History**: a day or a week: amounts per metric, whether the day's quota was met, the time intervals or the count log entries.

Opening this page permanently removes stored goals that have no deadline, and hides finished goals that have a copy (unless the user chose to keep them visible).

### 2.4 Day layout `/plan` (`plan.js`)

- 24-hour vertical timeline of one day. Previous/next/today, `?day=`.
- Goal pieces (tasks with `goalId`) can be moved and resized in 5 minute steps (minimum 15 minutes) or deleted. Other items are locked. Pieces never overlap other items. A moved piece records `origStart`, `origEnd`, `moved`.
- One chip per goal subject with the amount to do and the amount already placed. Click to place it (in its time-of-day slot first), or drag it to a time.
- **Automatic layout**: rule 4.9. **Clear remaining layout**: removes automatically placed pieces of that day that have not started.

### 2.5 Day plan `/dayplan` (`dayplan.js`), standalone or popup

- For each active deadline goal and each metric: the amount for that day (hours as `1.5` or `1:30`, Persian digits accepted) and an optional slot: morning 06–12, noon 12–15, afternoon 15–19, night 19–24.
- Default value = the quota, hours rounded to the nearest quarter (minimum 0.25). An empty field means no commitment. `0` means "not this day".
- Days from today to the latest deadline, shown 7 at a time. Drafts are kept per day. **Save** writes the open day and all edited days. **Later** closes.
- Per goal: "use quota", "not today". Per row: copy amount and slot to the next N days (1–60, default 6).
- Live warnings (rule 4.4) and total committed hours against capacity.
- **Opens by itself** once per day per browser when the main page is visible, no timer or dialog is active, and an active goal has no commitment today. Checked 1.5 s after load and every 60 s (`index/19-dayplan.js`).

### 2.6 Alarm page `/alarm`

An older standalone ringing screen with a test button and a stop button. The app no longer opens it. `?title=&msg=&gen=` shows a server alarm.

### 2.7 Behaviour without a screen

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
| `sessions` | `[{id, a, b, sub, note, resume?, rdone?, man?}]` |
| `pending` | id of the session waiting for the end dialog |
| `groups` | `[{n, c, dir?, cap?, p?, nosub?, subs?, nolong?, long?, brk?, brkrep?}]` |
| `g`, `sub`, `fid` | selected group, selected subgroup, running flex block id |

Group fields: `n` name (the identifier), `c` colour, `dir` `"neutral"` or `"down"` (absent = positive), `cap` daily minutes for down groups, `p` folder name, `nosub` no subgroups (default true for neutral), `subs` subgroup list, `nolong` disables "are you still there?" (default true for neutral), `long` own work limit in minutes, `brk` break limit, `brkrep` repeat (all 1–1440). Defaults if empty: "درس" `#a8621f` and "پروژه" `#6a4fc9`. New groups take the next unused colour of a 68-colour palette (`zk/14-palette.js`). Old data is migrated on load (`t:"s"/"p"`, session `tag`).

**Shared keys** (written with `PUT /api/tasks`; the timer write never overwrites them):

| Key | Shape |
|---|---|
| `tasks` | `[{id, day, kind?:"task"\|"event"\|"habit", label, note?, color, start, end, bn?, bl?, group?, anyGroup?, bars?:[barId], rid?, tol?, sleep?, goalId?, subject?, auto?, origStart?, origEnd?, moved?}]` |
| `rules` | `[{id, ts:"HH:MM", te:"HH:MM", days[7], from, until\|null, ex:[day], + the task fields}]` |
| `bars` | `[{id, name, color, range, show}]` |
| `goals` | `[{id, name, group, color, start, deadline, show?, keep?, next?, copyOf?, metrics:[{id, name, type:"time"\|"count", unit?, target?, sub?}], subjects?:[{name, hours}]}]`. `deadline` is the last day. `subjects` is derived from the time metrics for older code. Very old goals have only `subjects` or `hours` |
| `ui` | `{cur?, day?, week?: {show?, label?}, pins?:[cardKey], unpins?:[cardKey], opts?:{n:[{n,t,u}], u:[unit]}}`. Card keys: `g<goalId>`, `f<flexId>`, `c<counterId>`, `t<taskId>` |
| `flex` | `[{id, type:"block"\|"habit", label, note, color, days[7], by, group, count, len, bn, bl, subs?:[{id,name,unit}], from, until\|null}]`. One `id` can have several versions |
| `flexDone` | `{"<flexId>\|<day>": 1}` |
| `flexVals` | `{"<flexId>\|<day>": {"<subId>": number}}`. Kept when a tick is removed |
| `counters` | `[{id, type:"counter", label, note, unit, target, from, until, color}]` |
| `counts` | `{"<counterId>\|<day>": n}` and, for goal count metrics, `{"g<goalId>.<metricId>\|<day>": n}`. Zero is removed |
| `dayPlan` | `{day: {"<goalId>": {"<metricId>": {v, slot}}}}`; `v` in hours or units |
| `lock` | `{on: bool}` |
| `theme` | `{id, custom:[theme]}` |
| `clog` | append-only log of count metric changes `[{t, g, m, mn, u, d, v, dv}]` |
| `xp` | accepted by the server, not used |

### 3.3 Reading, writing and live updates (`zk/handler.py`, `zk/store.py`, `zk/15-sync.js`)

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

## 4. Calculation rules

Unless a rule says otherwise, "now" in the examples is **Saturday 2026-10-10 12:00** local time, and that date is "today". All example results were produced by running the current code.

### 4.1 Timer

Source: `web/js/index/10-timer.js`, `12-actions-today.js`, `14-render.js`, `21-sub-picker.js`.

- Only `cur.a` (start time) is stored. Elapsed time = `now - cur.a`, so the timer survives reloads and server restarts.
- **Close** a segment: append `{t, a, b:now, sid, g, sub, fid}` to `segs`. Segments shorter than 1 second are dropped.
- **Start work**: if there is no `sid`, `sid = now` (new session). Close the running segment; `cur = {t:"w", a:now, sid, g, sub?, fid?}`.
- **Break**: same, with `t:"b"` and no group or subgroup.
- **Continue** keeps session, subgroup and flex block.
- **End** (not while locked): close; session `a` = first segment start, `b` = last segment end, `sub` = the subgroup with most work time (flex block session: the block name); clear `sid`, `fid`, `sub`. No segments: no session.
- **End dialog** is skipped for flex block sessions and when the group of the last work segment has "no subgroups".
- **Change group**: while working, unlocked: same session, new segment. While working, locked: the session ends and a new one starts with the new group. While idle or on break: only the selection changes. The subgroup is cleared. If the new group is not the flex block's group, the block is detached.
- **Change subgroup** while working: if chosen in the popup that opened with this segment, it applies from the segment start; later, the segment is split.
- **Start a flex block**: finishes any other running session, creates the group if needed, and starts work with `fid`. On a break of the same block it just continues.
- Editing a session's subgroup rewrites `sub` on all its work segments.

Example: Start at 09:00 (group "درس"), Break at 09:50, Continue at 10:00, End at 10:30 → `segs`: work 09:00–09:50, break 09:50–10:00, work 10:00–10:30; one session 09:00–10:30; work 1 h 20 m, break 10 m.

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
| Wasted | down groups; shown with the sum of all daily caps |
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
- `percent = min(1, work / net)`.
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

Old goals without `metrics` use `subjects` (name, hours) or `hours` with the same time formula.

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

**Streak**: instances with the same `label` that have started, newest first. Pending and ongoing are skipped; count `ok` until the first fail. Days with no instance do not break it.

**Reschedule** (button): today's habits that are `fail`, in start order, move to now, then one after another with 10 minute gaps, keeping their length. `origStart`, `origEnd`, `moved` are recorded; `id` stays.
Example at 12:00: failed habits 08:00–08:30 and 10:00–11:00 → 12:00–12:30 and 12:40–13:40.

### 4.7 Counters (non-time tasks and count metrics)

Source: `zk/10-counters.js`; server copy `zk/flex.py` (`_counter_info`).

- `total` = sum of entries inside `[from, to]`; `today` = that day's entry. A new value replaces the day's value (rounded to 2 decimals, not below 0).
- `target` at least 1. `daysLeft = max(1, days from today to `to`, inclusive)` (1 without `to`).
- **`quota = max(0, ceil((target - (total - today)) / daysLeft))`**; met if `today >= quota`.
- `lead` = (total before today) − `target × days elapsed / span`; rounded down if ahead, up if behind.
- `fraction = min(1, total/target)`; done if `total >= target`.

Example: 70 pages, 10-08 → 10-14; entries 8, 7, and 4 today → total 19, days left 5, quota `ceil((70 - 15)/5)` = 11, lead `15 - 20` = 5 behind.

### 4.8 Flex blocks, flex habits, capacity

Source: `zk/09-flex.js`, server copy `zk/flex.py`; `web/js/index/13-pin-cards.js`.

- A rule is active on a day if `from <= day <= until` (open ends allowed) and `days[weekday]` is set. Of several versions of one id, the one with the latest `from` wins.
- Editing: a version created today or later is changed in place; an older one gets `until` = yesterday and a new version starts today. Delete works from today on.
- **Block**: `target = max(1,count) × max(1,len)` minutes. Only work started from the block (`fid`) counts, within the day. Completed blocks = `min(count, floor(work/len))`; fraction `min(1, work/target)`; done if `work >= target`.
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
- Placement window: today from `now + 5 min` rounded up to 5; other days from 08:00, or 15 minutes after a sleep habit that ends that day. Ends at 23:30, or 30 minutes before a sleep habit that starts that day.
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
| Goal with metrics | overall %, thin second line = today % (not before start or after deadline) |
| Old goal | today ÷ quota (hours) |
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

Source: `web/js/calendar.js` (`inst`, `gen`, `saveForm`).

- A rule creates real `tasks` entries from `from` to the earlier of `until` and today + 180 days, on the chosen weekdays, except days in `ex`.
- **Only the calendar page does this** (on load and on live updates). Neither the server nor the main page creates instances.
- Instance id = `rule.id × 4096 + (days since 1970-01-01 mod 4096)`, so generating again adds nothing twice. Rule id = creation time in seconds.
- With "N weeks", `until` = Friday of the N-th week, counting the current week as the first.
- An item that crosses midnight belongs to its start day (`day`).

Example: rule created Saturday 10-10, weekdays Saturday and Monday, 2 weeks → `until` 10-23; instances 10-10, 10-12, 10-17, 10-19.

## 5. Alarms and notifications

Source: `zk/alarms.py` (rules and delivery), `web/js/index/16-alarm-overlay.js` (page side). All alarms are raised by the server, once per second, from the saved state and the computer's local time. Goals and goal deadlines raise no alarm.

### 5.1 Settings (`config.json`)

| Kind | Default sound (`/usr/share/sounds/freedesktop/stereo/`) | Urgency |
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
| `alarm.max_sec` | 120 (0 = until stopped) |
| `alarm.page_gone_sec` | 6 |
| `alarm.open_page_if_closed` | true |
| `alarm.group_break_repeat_min` | 5 |
| `break_repeat_sec` / `break_repeat_max` | 180 / 10 |
| `grace_sec` | 60 |

`sound: ""` means silent. A missing sound file is replaced by `complete.oga`.

### 5.2 Delivery

1. Every alarm runs `notify-send -a "زمان خالص" -u <urgency> <title> <body>`.
2. **Critical and has a sound → ringing alarm.**
   - A new one replaces the ringing one.
   - If a local main page is connected: it gets the SSE event `alarm` and shows a full-screen overlay with flashing red border, title, text, elapsed time and a stop button. It loops the sound and pings every 2 s. The tab title gets "⏰".
   - The page reports whether it could play (`ack`). On refusal, or no answer in 2.5 s, the server loops the sound with `paplay`.
   - If no page is connected: the server loops the sound and, if enabled, opens the main page with `xdg-open`.
   - It ends on: stop button (all tabs close it), `max_sec`, a page that had pinged being silent for more than `page_gone_sec`, or replacement. Server playback also gives up after 3 failures in a row.
   - A reloaded or reconnected page restores it from `GET /api/alarm`.
3. **Other urgency with a sound → notice.** A toast on connected main pages (at most 4, 9 s, click to close) with one short sound. No page, or no confirmation in 2.5 s → `paplay` once.
4. Before the user has clicked or pressed a key, the page shows a hint that the browser may block sound.

A key prevents repeats (kind, item, time or repeat number). Keys are kept in memory only (pruned above 2000). "Within grace" below means 0 to 60 s after the moment; older events are skipped, for example after suspend.

### 5.3 Rules

| Alarm | Fires when | Title / text | Kind |
|---|---|---|---|
| Task start | within grace of `start` of any item in `tasks` (task, event, habit), and no work segment is running | «شروع تسک» / label | `task_start` |
| Task end | within grace of `end` of a task or habit (not event), regardless of progress | «پایان تسک» / label | `task_end` |
| Break over (task or block) | see below | «پایان استراحت» | `break_end` |
| Group break limit | on break at least `brk` minutes, then every `brkrep` (else 5) minutes, at most 201 alarms | «پایان استراحت» / "group — …" | `break_end` |
| Flex block done | working on a block; today's block work just passed `n × len` (within grace), `1 <= n <= count` | «پایان بلوک» / "name — block n of count" | `task_end` |
| "Before HH:MM" reminder | within grace of `by`; block or habit not finished today | «ترجیحاً تا الان» | `flex_remind` |
| Day-end flex reminder | at `flex_remind_at`; unfinished active rules without `by`, one combined message | «هنوز N مورد مونده» | `flex_remind` |
| Counter reminder | at `counter_remind_at`; counters not done and today below quota, one combined message with Persian digits | «سهمیه‌ی امروز» or «هنوز N سهمیه مونده» | `counter_remind` |
| Are you still there? | running segment longer than the limit | «هنوز اینجایی؟» | `long_run` |

**Break over (task or block).** The break started at `a`. Take the latest-started item of `tasks` with `start <= a < end`; if none, the flex block of `cur.fid`. With `bl > 0`, fire at `a + bl`, then every `break_repeat_sec`, numbered up to `break_repeat_max` (10 alarms in total). First text: "break k of bn is over" or "this break is outside the allowance" (`k` = 1 + earlier breaks in the task window, or of this block today). Later: "you are still on break".

Example: task 09:00–12:00, `bl` 10; break from 10:00 → alarms at 10:10, 10:13, … 10:37.

**Priority.** If such a task or block has `bl > 0`, the group break limit is ignored.

**Group of the running segment**: `cur.g`, else the group of the last work segment of the session, else the selected group.

**Are you still there?**
- Off for groups with `nolong` (default: neutral groups).
- Limit: `work_min` or `break_min`; repeat every `repeat_min`.
- A group's `long` replaces the work limit and is also the repeat interval.
- A group with `brk` is not checked during breaks.
- Silent while a fixed habit of the same group is in `[start - tol, end + tol]`.

Examples: work from 08:00 → 11:00, 11:30, 12:00, …; break from 08:00 → 09:00, 09:30, …; group `long` 45, work from 08:00 → 08:45, 09:30, 10:15. Group `brk` 15, break from 10:00 → 10:15, 10:20, 10:25, …

Flex block example: 2 × 45 min, working from 09:00 → 09:45 "block 1 of 2", 10:30 "block 2 of 2". Counter example (4.7 data, today 4 of 11): 21:00, "7 p left of today's quota".

Other notifications: a failed automatic backup sends one critical `notify-send`.

Server code for snooze, "quiet for an hour", action buttons and an alert feed (`ACTIONS`, `QUIET`, `SNOOZED`, `FEED`) is still present but nothing on `main` can trigger it. It served the phone.

### 5.4 Removed phone and Android behaviour (tag `before-cleanup`)

Documented for reference only. Sources: `zk/phone.py`, `web/js/remote.js`, `android/…/PollService.java`, `Sound.java`, `LocalAlarms.java`.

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

**Two behaviour changes made by the cleanup commit itself**: before it, a group's `long` limit repeated every `repeat_min` (now every `long`); and the end dialog also opened for "no subgroups" groups.

## 6. Questions for you

"Reproduced" = I ran the current code and saw it. "Read" = found by reading the code. Tell me for each whether the rebuild should keep or change it.

### 6.1 Likely bugs

1. **Unlock re-locks (reproduced).** Holding the lock for 2 s opens it, but releasing the mouse counts as a click and locks it again. The test only checks while the button is held. Should it stay open?
2. **Running flex block does not count for a goal (reproduced).** A block's segments get no subgroup until the session ends, when it becomes the block name. A goal metric with that name shows 0 while you work. Should it count live?
3. **Renaming a group (reproduced)** updates history but not goals, tasks or flex rules that use the old name, so they stop matching. Should rename and merge update them?
4. **Locked group switch (reproduced)** opens the end dialog even for "no subgroups" groups. A normal End does not. Which is right?
5. **An event hides a task's break limit (reproduced).** If an event starts later than the running task and covers the break start, no "break over" alarm fires. Should events be ignored here?
6. **Total silence on a break (reproduced).** On a break from a flex block with `bl > 0`, inside a task with `bl = 0`: neither the block limit nor the group limit fires. Which should apply?
7. **One broken task stops later alarms (reproduced).** A task without `start` makes the whole alarm check fail during a break. The task start and end loop skips such items. Should every rule skip them?
8. **Critical alarm without a sound (reproduced)** gives only a desktop notification, no overlay. `CONFIG.md` says `critical` is the full alarm. Intended?
9. **Sleep that starts after midnight (reproduced).** A sleep habit at 01:00 makes automatic layout place nothing for that day, because the day must end 30 minutes before it. What should happen?
10. **The suggested amount triggers a warning (reproduced).** Quota 2:17 is suggested as 2.25 h (2:15), then warned as "below quota". Round up instead?
11. **Repeats depend on the calendar page (read).** If it is not opened for about 180 days, repeating items run out, with no alarms. Should the server or main page generate them?
12. **Double sound (read).** With no page open, the server loops the sound and opens the page, which then plays it too. Should the server stop when the page confirms?
13. **Dead links (read).** `/plan` links to `/aiplan` and Goals links to `/achievements`; both return 404. Remove the links, or restore the features?

### 6.2 Contradictions

14. The note under the task list says unused breaks and unrecorded time can push a task above 100 %. The code caps at 100 %. Which is intended?
15. `docs/CONFIG.md` still documents `journal_remind`, `phone` and `ZK_PHONE_PORT`, which no longer exist. Should the rebuild drop them completely?
16. `break_repeat_max = 10` is described as a maximum number of repeats. It is 10 alarms in total (1 + 9 repeats). Which do you want?
17. **One browser test fails (reproduced, 3 of 3 runs).** `test_summary_box_shows_the_commitment_of_the_selected_future_day` expects today's summary not to contain «تعهد», but the empty message «برای این روز تعهدی نبسته‌ای» contains it. Is the message right and the test out of date? Also, the "all pages load" test still lists removed pages, which pass although they are 404.
18. The cleanup commit also changed two behaviours (end of 5.4). Was that intended?

### 6.3 Unclear intent

19. Task start and end alarms also fire for fixed habits (a sleep habit rings a critical "task ended" in the morning; reproduced). Wanted?
20. Task end alarms fire even if the task is already complete. Task start alarms are suppressed by any running work, even in another group. Wanted?
21. A down group's daily cap is only shown, never warned about. Should it alert?
22. A habit streak matches instances by label only, so two habits with the same name share one streak. Intended?
23. Changing the subgroup in the end dialog overwrites the subgroups of all segments of that session, including mixed ones. And time recorded before a subgroup was chosen is counted to the session's main subgroup. Wanted?
24. Editing a counter changes its past too, while editing a flex rule keeps history. Should counters be versioned?
25. Snooze, mute, action buttons and the alert feed have no user any more (5.3). Should the rebuild include them?
26. `xp` is accepted by the server but unused; the `/alarm` page and the hidden task form on the main page are unused. Drop them?
27. Should the rebuild read the existing `data.db` (including the old formats that are migrated on load), or start empty?
28. Must the rebuild stay Linux-only with `notify-send`, `paplay` and `xdg-open`?
