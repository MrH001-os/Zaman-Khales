  /* ── افزودن دستیِ جلسه ──
     برای وقتی که شروع/پایانِ تایمر را فراموش کرده‌ای یا دسترسی نداشتی. یک بازه‌ی «کار» برای روزِ
     انتخاب‌شده (sel) می‌سازد: همان شکلی که تایمر می‌سازد (seg + session)، فقط با نشانه‌ی man:1 تا
     بشود جدایش کرد و فقط همین‌ها قابل حذف باشند. مرزهای ورودی: نه در آینده، نه هم‌پوشان با بازه‌ی دیگر. */
  var MIN = 60000;
  function parseHM(v) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(v || "");
    return m ? +m[1] * 60 + +m[2] : null;
  }
  // بازه‌ی واردشده ← {a, b} (ms) یا {err}. پایان ≤ شروع یعنی بازه از نیمه‌شب رد شده (مثلاً خواب).
  function manualRange() {
    var s = parseHM($("aStart").value),
      e = parseHM($("aEnd").value);
    if (s === null || e === null) return { err: "ساعت شروع و پایان را وارد کن." };
    var base = dayStart(sel),
      a = base + s * MIN,
      b = base + e * MIN,
      next = false;
    if (b <= a) {
      b += 24 * H;
      next = true;
    }
    return { a: a, b: b, next: next };
  }
  // هم‌پوشانی با بازه‌های ثبت‌شده یا بازه‌ی در حال اجرا؛ متنِ خطا یا ""
  function manualClash(a, b) {
    for (var i = 0; i < S.segs.length; i++) {
      var g = S.segs[i];
      if (g.a < b && g.b > a) return "با بازه‌ی ثبت‌شده‌ی " + hm(g.a) + " – " + hm(g.b) + " هم‌پوشانی دارد.";
    }
    if (S.cur && S.cur.a < b) return "با بازه‌ی در حال اجرا هم‌پوشانی دارد.";
    return "";
  }
  function manualCheck() {
    var r = manualRange();
    if (r.err) return r;
    if (r.b > Date.now()) return { err: "پایان بازه در آینده است." };
    if (r.b - r.a < MIN) return { err: "بازه باید دست‌کم یک دقیقه باشد." };
    var c = manualClash(r.a, r.b);
    if (c) return { err: c };
    return r;
  }
  function manualHint() {
    var h = $("aHint"),
      r = manualRange();
    if (r.err) {
      h.textContent = "";
      h.className = "ahint";
      return;
    }
    var chk = manualCheck();
    h.className = "ahint" + (chk.err ? " bad" : "");
    h.textContent = chk.err || "مدت: " + fmt((r.b - r.a) / 1000) + (r.next ? " (تا ساعتِ روز بعد)" : "");
  }
  // پیشنهادِ زیرگروه‌های همین گروه (پرتکرارها اول)
  function manualSubs() {
    var g = $("aGrp").value,
      cnt = {};
    S.sessions.forEach(function (z) {
      if (z.sub && sesGroup(z.id) === g) cnt[z.sub] = (cnt[z.sub] || 0) + 1;
    });
    $("asublist").innerHTML = Object.keys(cnt)
      .sort(function (p, q) { return cnt[q] - cnt[p]; })
      .map(function (t) { return '<option value="' + esc(t) + '">'; })
      .join("");
  }
  function openManual() {
    $("aday").innerHTML = '<span class="dd"><b>' + esc(dfmt ? dfmt.format(new Date(dayStart(sel))) : sel) + "</b></span>";
    $("aGrp").innerHTML = S.groups
      .map(function (x) {
        return '<option value="' + esc(x.n) + '"' + (x.n === S.g ? " selected" : "") + ">" + esc(x.n) + "</option>";
      })
      .join("");
    $("aSub").value = "";
    $("aNote").value = "";
    $("aStart").value = "";
    $("aEnd").value = "";
    manualSubs();
    manualHint();
    $("amodal").classList.add("show");
    setTimeout(function () { $("aStart").focus(); }, 60);
  }
  function closeManual() {
    $("amodal").classList.remove("show");
  }
  function saveManual() {
    var r = manualCheck();
    if (r.err) {
      $("aHint").className = "ahint bad";
      $("aHint").textContent = r.err;
      return;
    }
    var id = r.a;
    while (sesById(id)) id++; /* شناسه یکتا (همان قرارداد: id = شروعِ جلسه) */
    var g = $("aGrp").value,
      sub = $("aSub").value.trim(),
      sg = { t: "w", a: r.a, b: r.b, sid: id, g: g };
    if (sub) sg.sub = sub;
    S.segs.push(sg);
    S.sessions.push({ id: id, a: r.a, b: r.b, sub: sub, note: $("aNote").value.trim(), man: 1 });
    closeManual();
    save();
    render();
  }
  function delManualSession() {
    var x = sesById(mid);
    if (!x || !x.man) return;
    if (!confirm("این جلسه‌ی دستی حذف شود؟")) return;
    S.segs = S.segs.filter(function (g) { return g.sid !== x.id; });
    S.sessions = S.sessions.filter(function (z) { return z.id !== x.id; });
    closeModal(); /* save و رندر جلسه‌ها را خودش می‌کند */
    render();
  }
  $("sesAdd").addEventListener("click", openManual);
  $("aSave").addEventListener("click", saveManual);
  $("aCancel").addEventListener("click", closeManual);
  $("aGrp").addEventListener("change", manualSubs);
  $("aStart").addEventListener("input", manualHint);
  $("aEnd").addEventListener("input", manualHint);
  $("amodal").addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeManual();
    else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) saveManual();
  });
