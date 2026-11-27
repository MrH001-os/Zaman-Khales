  // رندر کل صفحه
  function render() {
    renderTop();
    renderResume();
    renderDay();
    renderSes();
    renderToday();
  }



  $("grp").addEventListener("click", function (e) {
    var b = e.target.closest(".gchip");
    if (!b) return;
    if (b.getAttribute("data-fold")) {
      var fp = b.getAttribute("data-fold");
      openFolders[fp] = !openFolders[fp];
      renderTop();
      return;
    }
    if (b.getAttribute("data-edit")) {
      gedit = !gedit;
      renderTop();
      return;
    }
    if (gedit && b.getAttribute("data-g")) {
      openGroup(b.getAttribute("data-g"));
      return;
    }
    var nm;
    if (b.getAttribute("data-add")) {
      nm = (
        prompt("اسم گروه جدید (مثلاً: ورزش، زبان، کار)") || ""
      ).trim();
      if (!nm) return;
      ensureG(nm);
    } else nm = b.getAttribute("data-g");
    /* قفل روشن و گروهِ در حال کار عوض می‌شه: جلسه‌ی قبلی تموم می‌شه و پنجره‌ی نام‌گذاری باز می‌شه؛
       گروه جدید با یه جلسه‌ی تازه شروع می‌شه (بدون قفل، همون جلسه ادامه پیدا می‌کنه) */
    if (locked && S.cur && S.cur.t === "w" && S.cur.g !== nm) {
      var done = endForSwitch(); /* S.fid هنوز قدیمیه، پس جلسه‌ی بلوک منعطف هم درست نام‌گذاری می‌شه */
      S.g = nm;
      S.sub = "";
      S.fid = null;
      S.sid = Date.now();
      S.cur = { t: "w", a: Date.now(), sid: S.sid, g: S.g };
      sel = key(Date.now());
      save();
      render();
      if (done !== null) openModal(done);
      askSub(); /* اگه پنجره‌ی پایانِ جلسه‌ی قبلی باز شد، این بعد از بسته‌شدنش می‌آید */
      return;
    }
    if (S.g !== nm) S.sub = ""; /* زیرگروه مالِ گروهِ قبلی بود */
    S.g = nm;
    if (S.fid) {
      var fl = flexLatest(S.fid);
      if (!fl || ZK.flexGroup(fl) !== S.g) S.fid = null; /* گروه عوض شد؛ از این به بعد کارِ بلوک حساب نمی‌شه */
    }
    save();
    if (S.cur && S.cur.t === "w" && S.cur.g !== S.g) act("w", true);
    else render();
  });
  $("ctl").addEventListener("click", function (e) {
    var a = e.target.getAttribute("data-a");
    if (a) act(a);
  });
  $("prev").addEventListener("click", function () {
    sel = addDays(sel, -1);
    renderDay();
    renderSes();
    renderToday(); /* خلاصه‌ی روز هم همراه ساعت‌ها عوض می‌شه */
  });
  $("next").addEventListener("click", function () {
    if (sel < addDays(key(Date.now()), MAX_AHEAD)) {
      sel = addDays(sel, 1);
      renderDay();
      renderSes();
      renderToday();
    }
  });
  $("ses").addEventListener("click", function (e) {
    var r = e.target.closest(".srow");
    if (r) openModal(+r.getAttribute("data-id"));
  });
  $("chips").addEventListener("click", function (e) {
    var t = e.target.getAttribute("data-t");
    if (t !== null) {
      $("tag").value = t;
      $("note").focus();
    }
  });
  $("mSave").addEventListener("click", saveModal);
  $("mSkip").addEventListener("click", closeModal);
  $("mDel").addEventListener("click", delManualSession);
  $("modal").addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeModal();
    else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) saveModal();
    else if (e.key === "Enter" && e.target.id === "tag") {
      e.preventDefault();
      (!$("rsRow").hidden ? $("rsIn") : $("note")).focus();
    } else if (e.key === "Enter" && e.target.id === "rsIn") {
      e.preventDefault();
      $("note").focus();
    }
  });
  // نوار «کجا موندی؟»: ✓ = انجام شد (دیگه نشون نده)، بقیه‌ی نوار = ویرایشِ همون جلسه
  $("rsBar").addEventListener("click", function (e) {
    var d = e.target.closest("[data-done]");
    if (d) {
      var s = sesById(+d.getAttribute("data-done"));
      if (s) {
        s.rdone = true;
        save();
        renderResume();
      }
      return;
    }
    var r = e.target.closest(".rs-item");
    if (r) openModal(+r.getAttribute("data-id"));
  });
  $("rsBar").addEventListener("keydown", function (e) {
    if ((e.key === "Enter" || e.key === " ") && e.target.classList.contains("rs-item")) {
      e.preventDefault();
      openModal(+e.target.getAttribute("data-id"));
    }
  });
  $("swrow").addEventListener("click", function (e) {
    var b = e.target.closest(".sw");
    if (!b) return;
    selColor = b.getAttribute("data-c");
    Array.prototype.forEach.call($("swrow").children, function (x) {
      x.classList.remove("sel");
    });
    b.classList.add("sel");
  });
  $("tAdd").addEventListener("click", addTask);
  function cardClick(e) {
    var pb = e.target.closest("[data-pin]");
    if (pb) {
      togglePin(pb.getAttribute("data-pin"));
      return;
    }
    var mb = e.target.closest("[data-ma]");
    if (mb) {
      var w = mb.closest(".gm-act");
      if (!w) return;
      var gid = w.getAttribute("data-mg"), mid = w.getAttribute("data-mm");
      if (mb.getAttribute("data-ma") === "n") return setMetric(gid, mid, +mb.getAttribute("data-n"));
      var mi = w.querySelector("[data-min]"),
        mv = mi ? parseFloat(mi.value) : NaN;
      if (!isFinite(mv) || mv === 0) {
        if (mi) mi.focus();
        return;
      }
      return setMetric(gid, mid, mv);
    }
    var cb = e.target.closest("[data-cadd],[data-cplus],[data-cset]");
    if (cb) {
      var cid = +(cb.getAttribute("data-cadd") || cb.getAttribute("data-cplus") || cb.getAttribute("data-cset"));
      if (cb.hasAttribute("data-cadd")) return setCounter(cid, +cb.getAttribute("data-n"));
      var inp = cb.parentNode.querySelector("[data-cin]"),
        v = inp ? parseFloat(inp.value) : NaN;
      if (!isFinite(v) || (v < 0 && cb.hasAttribute("data-cset")) || (v === 0 && cb.hasAttribute("data-cplus"))) {
        if (inp) inp.focus();
        return;
      }
      return cb.hasAttribute("data-cplus") ? setCounter(cid, v) : setCounter(cid, 0, v);
    }
    var dpd = e.target.closest("[data-dpday]");
    if (dpd && window.ZKDock) {
      window.__zkDpDay = sel || key(Date.now()); /* پنجره‌ی برنامه‌ی روز این را می‌خواند و پاک می‌کند */
      ZKDock.open("dayplan");
      return;
    }
    var gt = e.target.closest("[data-gotoday]");
    if (gt) {
      sel = key(Date.now());
      renderDay();
      renderSes();
      renderToday();
      return;
    }
    var b = e.target.closest("[data-fgo],[data-fck]");
    if (!b) return;
    if (viewMode !== "live" && !b.hasAttribute("data-fck")) return; /* گذشته/آینده: فقط تیکِ عادت‌ها */
    if (b.hasAttribute("data-fgo")) startFlex(+b.getAttribute("data-fgo"));
    else toggleFlexDone(+b.getAttribute("data-fck"));
  }
  $("todaySum").addEventListener("click", cardClick);
  // Enter در فیلد مقدار = افزودن به امروز
  function cardKey(e) {
    if (e.key === "Enter" && e.target.hasAttribute("data-hv")) {
      /* Enter در ورودیِ زیرمتریک: برو سراغ بعدی؛ آخری که بود، ذخیره و خروج */
      var ins = Array.prototype.slice.call(e.target.closest("[data-hf]").querySelectorAll("[data-hv]")),
        nx = ins[ins.indexOf(e.target) + 1];
      if (nx) nx.focus();
      else e.target.blur();
      return;
    }
    if (e.key === "Enter" && e.target.hasAttribute("data-min")) {
      var w2 = e.target.closest(".gm-act"),
        v2 = parseFloat(e.target.value);
      if (w2 && isFinite(v2) && v2 !== 0) {
        e.target.blur(); /* تا رندرِ بعدیِ کارت مسدود نشه */
        setMetric(w2.getAttribute("data-mg"), w2.getAttribute("data-mm"), v2);
      }
      return;
    }
    if (e.key !== "Enter" || !e.target.hasAttribute("data-cin")) return;
    var v = parseFloat(e.target.value);
    if (isFinite(v) && v !== 0) setCounter(+e.target.getAttribute("data-cin"), v);
  }
  $("todaySum").addEventListener("keydown", cardKey);
  function hvChange(e) {
    var w = e.target.hasAttribute && e.target.hasAttribute("data-hv") ? e.target.closest("[data-hf]") : null;
    if (w) setHabitVal(+w.getAttribute("data-hf"), e.target.getAttribute("data-hv"), e.target.value);
  }
  $("todaySum").addEventListener("change", hvChange);
  $("zpop").addEventListener("change", hvChange);
  // پاپ‌اپ همه‌ی کارت‌ها: همان کلیک‌ها و کیبورد، به‌علاوه‌ی تب‌ها، بستن و Esc
  $("zpop").addEventListener("click", function (e) {
    if (e.target === $("zpop") || e.target.closest("[data-zpclose]")) return closePop();
    var tb = e.target.closest("[data-tab]");
    if (tb) {
      popFilter = tb.getAttribute("data-tab");
      $("zpBody")._h = null;
      renderToday();
      return;
    }
    cardClick(e);
  });
  $("zpop").addEventListener("keydown", cardKey);
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape" || !popOpen()) return;
    if ($("modal").classList.contains("show") || $("gmodal").classList.contains("show")) return;
    closePop();
  });

