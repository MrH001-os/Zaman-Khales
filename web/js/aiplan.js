(function () {
  var $ = function (i) { return document.getElementById(i); }, st = window.__ZK || {}, parsed = null, PK = "zk_ai_prefs";
  function pad(n) { return ("0" + n).slice(-2); }
  function hm(ms) { var d = new Date(ms); return pad(d.getHours()) + ":" + pad(d.getMinutes()); }
  var today = ZK.key(new Date());
  $("from").value = today; $("from").min = today;
  try { $("prefs").value = localStorage.getItem(PK) || ""; } catch (e) {}
  // وضعیتِ تازه (صفحه ممکنه از قبل باز مانده باشد)
  function fresh() { return fetch("/api/state", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (s) { st = s || {}; return st; }); }

  $("gen").onclick = function () {
    try { localStorage.setItem(PK, $("prefs").value); } catch (e) {}
    fresh().then(function (s) {
      var t = ZK.aiPack(s, { from: $("from").value, days: $("days").value, prefs: $("prefs").value }, Date.now());
      $("out").value = t; $("info").textContent = ZK.fa(t.length) + " نویسه";
    });
  };
  $("copy").onclick = function () {
    var tx = $("out").value; if (!tx) return;
    var ok = function () { $("copy").textContent = "کپی شد ✓"; setTimeout(function () { $("copy").textContent = "کپی"; }, 1500); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(tx).then(ok, function () { $("out").select(); document.execCommand("copy"); ok(); });
    else { $("out").select(); document.execCommand("copy"); ok(); }
  };
  $("dl").onclick = function () {
    if (!$("out").value) return;
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + $("out").value], { type: "text/markdown;charset=utf-8" }));
    a.download = "zaman-khales-ai-plan-request.md"; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };
  $("file").onchange = function () {
    var f = $("file").files[0]; if (!f) return;
    if (f.size > 2e6) { $("msgs").innerHTML = '<div class="err">فایل خیلی بزرگ است.</div>'; return; }
    var r = new FileReader(); r.onload = function () { $("inp").value = r.result; check(); }; r.readAsText(f, "utf-8");
  };
  function esc(s) { return ZK.esc(s); }
  function check() {
    $("done").textContent = ""; $("apply").disabled = true; parsed = null;
    fresh().then(function (s) {
      var P = ZK.aiParse(s, $("inp").value, Date.now()), h = "";
      P.errs.forEach(function (e) { h += '<div class="err">✗ ' + esc(e) + "</div>"; });
      P.warns.slice(0, 30).forEach(function (w) { h += '<div class="warn">⚠ ' + esc(w) + "</div>"; });
      if (P.warns.length > 30) h += '<div class="warn">… و ' + ZK.fa(P.warns.length - 30) + " هشدار دیگر</div>";
      $("msgs").innerHTML = h;
      var by = {}; P.tasks.forEach(function (t) { (by[t.day] = by[t.day] || []).push(t); });
      $("prev").innerHTML = Object.keys(by).sort().map(function (d) {
        var p = ZK.jp(new Date(d + "T12:00")), tot = by[d].reduce(function (n, t) { return n + t.end - t.start; }, 0);
        return '<div class="d">' + ZK.fa(p.year + "/" + p.month + "/" + p.day) + " · " + d + " — " + ZK.durTxt(tot) + "</div>" + by[d].map(function (t) {
          return '<div class="t"><i style="background:' + esc(t.color) + '"></i><bdi dir="ltr">' + hm(t.start) + "–" + hm(t.end) + "</bdi> " + esc(t.label) + (t.group ? " · " + esc(t.group) : "") + (t.goalId ? " 🎯" : "") + "</div>";
        }).join("");
      }).join("");
      if (P.tasks.length) { parsed = P; $("apply").disabled = false; $("msgs").insertAdjacentHTML("afterbegin", '<div class="okm">' + ZK.fa(P.tasks.length) + " تسک آماده‌ی ثبت است" + (P.errs.length ? " (موارد ردشده بالا آمده)" : "") + ".</div>"); }
    });
  };
  $("chk").onclick = check;
  $("apply").onclick = function () {
    if (!parsed || !parsed.tasks.length) return;
    $("apply").disabled = true;
    var add = parsed.tasks, days = add.map(function (t) { return t.day; }).sort(), lo = days[0], hi = days[days.length - 1];
    fetch("/api/state", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (s) {
      s = s || {};
      var now = Date.now(), ts = s.tasks || [], removed = 0;
      if ($("rep").checked) ts = ts.filter(function (t) { var drop = t.ai && t.day >= lo && t.day <= hi && t.start > now; if (drop) removed++; return !drop; });
      var used = {}; ts.forEach(function (t) { used[t.id] = 1; });
      add.forEach(function (t) { while (used[t.id]) t.id++; used[t.id] = 1; ts.push(t); });
      return ZK.put("/api/tasks", { tasks: ts }).then(function () { return removed; });
    }).then(function (removed) {
      $("done").textContent = "✓ " + ZK.fa(add.length) + " تسک ثبت شد" + (removed ? " (" + ZK.fa(removed) + " تسکِ هوشمندِ قبلی جایگزین شد)" : "") + ". در تقویم و صفحه‌ی چیدمان می‌بینی‌شان.";
      parsed = null;
    }, function () { $("done").textContent = ""; $("msgs").innerHTML = '<div class="err">ذخیره نشد؛ سرور در دسترس نیست.</div>'; $("apply").disabled = false; });
  };
})();
