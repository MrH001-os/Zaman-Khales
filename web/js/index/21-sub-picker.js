  /* ───── زیرگروهِ جلسه: پنجره‌ی کوچکِ «این جلسه چیه؟» موقعِ شروع و موقعِ سوییچِ گروه ─────
     زیرگروه روی بازه‌ی در حال اجرا (S.cur.sub) و بعد روی seg.sub ثبت می‌شود، پس ZK.workIn
     همان لحظه آن را به متریک/هدفِ مربوط حساب می‌کند و نوارها زنده پر می‌شوند، نه بعد از پایانِ جلسه.
     هر گروه در «ویرایشِ گروه‌ها» (✎) فهرستِ زیرگروه‌هایش (g.subs) را دارد و می‌تواند «بدون زیرگروه» باشد
     (g.nosub؛ پیش‌فرضِ گروه‌های خنثی مثل خواب) که اصلاً پنجره باز نمی‌شود.
     وسطِ کار با زدن روی «در حال کار · گروه» می‌شود زیرگروه را عوض کرد؛ بازه می‌شکند: زمانِ قبلی مالِ
     زیرگروهِ قبلی می‌ماند. S.sub = انتخابِ فعلی؛ با پایانِ جلسه یا عوضِ گروه خالی می‌شود. */
  function grpOf(name) {
    return S.groups.filter(function (z) { return z.n === name; })[0] || null;
  }
  // پیش‌فرض: گروهِ خنثی (خواب و...) زیرگروه ندارد، مگر صریح خلافش تنظیم شده باشد
  function grpNoSub(g) {
    return !!g && (g.nosub !== undefined ? !!g.nosub : g.dir === "neutral");
  }
  // متنِ «الف، ب، ج» یا آرایه ← فهرستِ یکتا و تمیز
  function parseSubs(v) {
    var seen = {},
      out = [];
    String(v || "")
      .split(/[,،\n]+/)
      .forEach(function (x) {
        x = x.replace(/\s+/g, " ").trim().slice(0, 60);
        if (x && !seen[x]) {
          seen[x] = 1;
          out.push(x);
        }
      });
    return out.slice(0, 40);
  }
  /* گزینه‌های پنجره برای گروه g: اول فهرستِ تنظیم‌شده، بعد زیرگروهِ متریک‌های ساعتیِ هدف‌های همان گروه
     (چون پیشرفتِ هدف با همین اسم‌ها حساب می‌شود)؛ اگه چیزی تنظیم نشده بود، پرتکرارترین‌های قبلی */
  function subOptions(g) {
    var out = [],
      seen = {};
    function add(n) {
      n = String(n || "").trim();
      if (n && !seen[n]) {
        seen[n] = 1;
        out.push(n);
      }
    }
    var G = grpOf(g);
    ((G && G.subs) || []).forEach(add);
    (S.goals || []).forEach(function (gl) {
      if (gl.group !== g) return;
      ZK.goalMetrics(gl).forEach(function (m) {
        if (m.type === "time") add(m.sub || m.name);
      });
    });
    if (!out.length) {
      var cnt = {};
      S.sessions.forEach(function (x) {
        if (x.sub && sesGroup(x.id) === g) cnt[x.sub] = (cnt[x.sub] || 0) + 1;
      });
      Object.keys(cnt)
        .sort(function (p, q) { return cnt[q] - cnt[p]; })
        .slice(0, 8)
        .forEach(add);
    }
    return out;
  }
  var spCtx = null, // بازه‌ای که پنجره برایش باز شد (برای «انتخابِ بلافاصله، بدون شکستنِ بازه»)
    spQueued = false;
  function spOpen() {
    return $("spop").classList.contains("show");
  }
  // پنجره‌ی «این جلسه چی بود؟»ی جلسه‌ی قبلی باز است؟ اول آن، بعد این
  function askSub() {
    var c = S.cur;
    if (!c || c.t !== "w") return;
    if (grpNoSub(grpOf(c.g))) return;
    if ($("modal").classList.contains("show")) {
      spQueued = true;
      return;
    }
    spShow(true);
  }
  function spFlush() {
    if (spQueued && !$("modal").classList.contains("show")) {
      spQueued = false;
      askSub();
    }
  }
  /* atStart: پنجره همراهِ شروعِ کار/سوییچِ گروه باز شده؛ انتخاب از ابتدای همین بازه حساب می‌شود.
     وسطِ کار (زدن روی pill) false است: زمانِ گذشته مالِ زیرگروهِ قبلی می‌ماند. */
  function spShow(atStart) {
    var c = S.cur;
    if (!c || c.t !== "w") return;
    spCtx = atStart ? { sid: c.sid, a: c.a } : null;
    var g = c.g,
      L = subOptions(g);
    $("spSum").innerHTML = '<span class="dd"><b>' + esc(g) + "</b></span>";
    $("spChips").innerHTML = L.map(function (t) {
      return '<button type="button" class="chip' + (t === S.sub ? " on" : "") + '" data-t="' + esc(t) + '">' + esc(t) + "</button>";
    }).join("");
    $("spChips").style.display = L.length ? "" : "none";
    $("spIn").value = "";
    $("spop").classList.add("show");
    setTimeout(function () { $("spIn").focus(); }, 60);
  }
  function spClose() {
    $("spop").classList.remove("show");
    spCtx = null;
  }
  // ثبتِ زیرگروهِ انتخاب‌شده («» = بدون زیرگروه)
  function setSub(v) {
    v = String(v || "").trim().slice(0, 60);
    var c = S.cur,
      ctx = spCtx;
    spClose();
    if (!c) return; /* وسطِ پنجره جلسه تمام شده */
    var G = grpOf(c.g);
    if (v && G && !grpNoSub(G) && (G.subs || []).indexOf(v) < 0) G.subs = (G.subs || []).concat(v).slice(0, 40); /* زیرگروهِ تازه برای دفعه‌ی بعد می‌ماند */
    if (v === (S.sub || "") && c.sub === (v || undefined)) {
      save();
      return;
    }
    S.sub = v;
    if (c.t === "w") {
      if (ctx && ctx.sid === c.sid && ctx.a === c.a) {
        /* هنوز همان بازه‌ای است که با شروع کار باز شد: زیرگروه از ابتدای همین بازه حساب می‌شود */
        if (v) c.sub = v;
        else delete c.sub;
      } else {
        closeCur();
        S.cur = { t: "w", a: Date.now(), sid: c.sid, g: c.g };
        if (c.fid) S.cur.fid = c.fid;
        if (v) S.cur.sub = v;
      }
    }
    save();
    renderTop();
    renderDay();
  }
  $("spChips").addEventListener("click", function (e) {
    var b = e.target.closest("[data-t]");
    if (b) setSub(b.getAttribute("data-t"));
  });
  $("spOk").addEventListener("click", function () {
    setSub($("spIn").value);
  });
  $("spSkip").addEventListener("click", function () {
    setSub("");
  });
  $("spop").addEventListener("keydown", function (e) {
    if (e.key === "Escape") spClose();
    else if (e.key === "Enter" && e.target.id === "spIn") {
      e.preventDefault();
      setSub($("spIn").value);
    }
  });
  /* وسطِ کار: زدن روی «در حال کار · گروه» پنجره را دوباره باز می‌کند تا زیرگروه عوض شود */
  $("pill").addEventListener("click", function () {
    if (S.cur && S.cur.t === "w" && !grpNoSub(grpOf(S.cur.g))) spShow(false);
  });
