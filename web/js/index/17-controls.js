  // مخفی یا نمایش عدد تایمر (دکمه‌ی چشم)
  function applyHid() {
    $("tcard").classList.toggle("hid", hid);
    $("eye").setAttribute("aria-pressed", hid ? "true" : "false");
  }
  // قفلِ پایان (دکمه‌ی قفل کنار چشم)
  function applyLock() {
    $("tcard").classList.toggle("lck", locked);
    $("lock").setAttribute("aria-pressed", locked ? "true" : "false");
    $("lock").title = locked
      ? "قفل روشنه: برای باز کردنش " + ZK.fa(HOLD / 1000) + " ثانیه نگه دار"
      : "قفل: وقتی روشنه دکمه‌ی پایان برداشته می‌شه و فقط می‌شه بین گروه‌ها سوییچ کرد";
  }
  /* قفل روی سرور ذخیره می‌شه تا بین تب‌ها و دستگاه‌ها یکی باشه.
     بستنِ قفل یه کلیکه؛ بازکردنش نگه‌داشتنِ دکمه برای HOLD میلی‌ثانیه می‌خواد. */
  var HOLD = 2000,
    holdT = null;
  function setLock(on) {
    locked = on;
    S.lock = { on: on };
    ZK.put("/api/tasks", { lock: S.lock }).catch(function () {
      alert("ذخیره‌سازی ناموفق بود؛ سرویس زمان خالص در حال اجراست؟");
    });
    applyLock();
    renderTop();
  }
  function holdStart() {
    if (!locked || holdT) return;
    var b = $("lock");
    b.style.setProperty("--hold", HOLD + "ms");
    b.classList.add("holding");
    holdT = setTimeout(function () {
      holdStop();
      setLock(false);
    }, HOLD);
  }
  function holdStop() {
    clearTimeout(holdT);
    holdT = null;
    $("lock").classList.remove("holding");
  }
  // ساعت و تاریخ بالای صفحه
  function tickNow() {
    var d = new Date();
    $("nowT").textContent = p2(d.getHours()) + ":" + p2(d.getMinutes());
    $("nowS").textContent = p2(d.getSeconds());
    $("nowD").textContent = dfmt ? dfmt.format(d) : key(d.getTime());
  }
  $("eye").addEventListener("click", function () {
    hid = !hid;
    try {
      localStorage.setItem("zk2h", hid ? "1" : "0");
    } catch (e) {}
    applyHid();
  });
  $("lock").addEventListener("click", function () {
    if (!locked) setLock(true); /* باز کردن فقط با نگه‌داشتن */
  });
  $("lock").addEventListener("pointerdown", function (e) {
    if (e.button === 0 || e.pointerType === "touch") holdStart();
  });
  ["pointerup", "pointerleave", "pointercancel"].forEach(function (ev) {
    $("lock").addEventListener(ev, holdStop);
  });
  $("lock").addEventListener("contextmenu", function (e) {
    e.preventDefault();
  });
  $("lock").addEventListener("keydown", function (e) {
    if ((e.key === "Enter" || e.key === " ") && locked) {
      e.preventDefault();
      if (!e.repeat) holdStart();
    }
  });
  $("lock").addEventListener("keyup", holdStop);
  $("lock").addEventListener("blur", holdStop);
  initSwatches();
  load();
  sel = key(Date.now());
  render();
  applyHid();
  applyLock();
  applyDetail();
  tickNow();
  if (S.pending != null) openModal(S.pending);
  live();
  var n = 0;
  setInterval(function () {
    n++;
    $("clock").textContent = fmt(elapsed());
    tickNow();
    if (sel === key(Date.now())) renderDay();
    if (n % 5 === 0) {
      try {
        renderToday();
      } catch (e) {}
    }
  }, 1000);
  try {
    if (window.claude && window.claude.use)
      window.claude
        .use("downloads")
        .then(function (x) {
          dl = x;
        })
        .catch(function () {});
  } catch (e) {}
