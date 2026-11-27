"""برنامه‌ریزی با هوش مصنوعی (web/js/zk/19-aiplan.js): ساختن پرامپت+داده و اعتبارسنجیِ پاسخ؛ با node روی bundle واقعیِ /zk.js."""
import json, os, shutil, subprocess, sys, tempfile, unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

JS = r'''
const ZK = require(process.argv[2]);
const now = new Date("2026-11-20T08:00:00").getTime();
const D = (n) => ZK.key(new Date(now + n * 864e5));
const st = {groups: [{n: "درس", c: "#a8621f", p: "دانشگاه"}, {n: "ورزش", c: "#39a242"}], segs: [], tasks: [
  {id: 1, kind: "event", label: "کلاس", start: new Date(D(1) + "T10:00:00").getTime(), end: new Date(D(1) + "T12:00:00").getTime(), day: D(1)},
  {id: 2, kind: "task", ai: true, label: "قدیمی", start: new Date(D(2) + "T09:00:00").getTime(), end: new Date(D(2) + "T10:00:00").getTime(), day: D(2)}],
  goals: [{id: 7, name: "کنکور", group: "درس", color: "#d97b73", start: D(-5), deadline: D(20), subjects: [{name: "ریاضی", hours: 40}]}], flex: [], counters: []};
const out = {};
const pack = ZK.aiPack(st, {from: D(0), days: 3, prefs: "بعد از ۲۲ تسک نباشه"}, now);
out.hasGoal = pack.includes("کنکور") && pack.includes("remaining_min") && pack.includes("بعد از ۲۲") && pack.includes(D(2));
out.hasParent = pack.includes("دانشگاه");
out.noJournal = !pack.includes("journal");
const ok = JSON.stringify({version: 1, tasks: [
  {day: D(1), start: "08:00", end: "09:30", label: "ریاضی ۱", group: "درس", goal: "کنکور", subject: "ریاضی"},
  {day: D(1), start: "09:00", end: "09:45", label: "هم‌پوشان", group: "درس"},
  {day: D(1), start: "11:00", end: "11:30", label: "روی کلاس", group: "ناموجود"},
  {day: D(-3), start: "08:00", end: "09:00", label: "گذشته"},
  {day: D(1), start: "25:00", end: "26:00", label: "بد"}]});
const P = ZK.aiParse(st, "```json\n" + ok + "\n```", now);
out.n = P.tasks.length; out.errs = P.errs.length; out.warns = P.warns.length;
out.goal = P.tasks[0].goalId === 7 && P.tasks[0].ai === true && P.tasks[0].subject === "ریاضی" && P.tasks[0].color === "#d97b73";
out.bad = ZK.aiParse(st, "نه json", now).errs.length + ZK.aiParse(st, '{"a":1}', now).errs.length;
console.log(JSON.stringify(out));
'''


class AiPlanTest(unittest.TestCase):
    def test_pack_and_parse(self):
        from zk.handler import read_web
        d = tempfile.mkdtemp(prefix='zk-ai-')
        try:
            with open(os.path.join(d, 'zk.js'), 'w', encoding='utf-8') as f:
                f.write(read_web('js/zk/'))
            with open(os.path.join(d, 't.js'), 'w', encoding='utf-8') as f:
                f.write(JS)
            r = subprocess.run(['node', os.path.join(d, 't.js'), os.path.join(d, 'zk.js')], capture_output=True, text=True, timeout=30,
                               env={'PATH': os.environ.get('PATH', ''), 'TZ': 'Asia/Tehran'})
            self.assertEqual(r.returncode, 0, r.stderr)
            o = json.loads(r.stdout)
        finally:
            shutil.rmtree(d, ignore_errors=True)
        self.assertTrue(o['hasGoal'] and o['hasParent'] and o['noJournal'])
        self.assertEqual(o['n'], 3)            # دو تسکِ معتبر + «روی کلاس» (گروهِ ناموجود فقط هشدار می‌دهد)
        self.assertEqual(o['errs'], 2)         # گذشته و ساعتِ بد ردّ می‌شوند
        self.assertGreaterEqual(o['warns'], 2)  # هم‌پوشانی با هم و با رویداد + گروهِ ناموجود
        self.assertTrue(o['goal'])
        self.assertEqual(o['bad'], 2)


if __name__ == '__main__':
    unittest.main()
