  // به‌روزکردن نوارهای بالای صفحه
  function barsTick() {
    ZK.mount($("bars"), S, Date.now());
  }
  // گرفتن تسک‌ها و قانون‌ها از سرور (تقویم ممکنه عوضشون کرده باشه)
  function syncTasks() {
    fetch("/api/state", { cache: "no-store" })
      .then(function (r) {
        return r.json();
      })
      .then(function (d) {
        if (d && d.tasks) {
          S.tasks = d.tasks;
          S.rules = d.rules || [];
          S.bars = d.bars || [];
          S.goals = d.goals || [];
          S.ui = d.ui || {};
          S.flex = d.flex || [];
          S.flexDone = d.flexDone || {};
          S.flexVals = d.flexVals || {};
          S.counters = d.counters || [];
          S.counts = d.counts || {};
          S.dayPlan = d.dayPlan || {};
          S.lock = d.lock || {};
          locked = !!S.lock.on;
          applyLock();
          renderTop();
          renderDay();
          barsTick();
          renderToday();
        }
      })
      .catch(function () {});
  }
  // فرستادن تسک‌ها و قانون‌ها به سرور
  function pushTasks() {
    ZK.put("/api/tasks", { tasks: S.tasks, rules: S.rules }).catch(function () {});
  }
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) syncTasks();
  });
  setInterval(syncTasks, 60000);
  barsTick();
  setInterval(barsTick, 4000);
  $("tasks").addEventListener("click", function (e) {
    var b = e.target.closest(".tdel");
    if (b) delTask(+b.getAttribute("data-del"));
  });
  
  /* حالتِ «جزئیات مخفی»: تسک‌ها و جلسه‌ها جمع می‌شوند تا صفحه‌ی اصلی که همیشه
     باز است تمیز بماند. مثل hidِ زمان‌سنج، انتخاب در localStorage می‌ماند.
     کلاس روی body است (نه روی کارت) تا هر دو کارت با یک تغییر وضعیت جمع شوند. */
  var nodetail = false;
  try {
    nodetail = localStorage.getItem("zk2d") === "1";
  } catch (e) {}
  function applyDetail() {
    document.body.classList.toggle("nodetail", nodetail);
    var b = $("detail");
    if (b) b.setAttribute("aria-pressed", nodetail ? "true" : "false");
    var t = $("detailTxt");
    if (t) t.textContent = nodetail ? "نمایش جزئیات" : "جزئیات";
  }
  $("detail").addEventListener("click", function () {
    nodetail = !nodetail;
    try {
      localStorage.setItem("zk2d", nodetail ? "1" : "0");
    } catch (e) {}
    applyDetail();
  });
  // دکمه‌ی «برنامه‌ریزی مجدد»: عادات ناموفقِ امروز را به اولین فرصت (الان)
  // منتقل می‌کند. منطق خالص در ZK.rescheduleFailed است (تست‌پذیر در node).
  // فقط tasks همان روز را دست می‌زند؛ segs[] (تاریخچه) و id ثابت می‌مانند تا
  // استریک سالم بماند.
  var rb = $("resched");
  if (rb) {
    rb.addEventListener("click", function () {
      var changed = ZK.rescheduleFailed(S, Date.now());
      if (!changed.length) {
        alert("عادت ناموفقی برای امروز پیدا نشد.");
        return;
      }
      // ذخیره فقط tasks — نه segs/cur/sessions (آن‌ها از /api/tasks دست نمی‌خورند)
      var payload = { tasks: S.tasks };
      ZK.put("/api/tasks", payload).then(function () {
        // به‌روزرسانی نمایش بدون منتظر ماندن برای SSE
        if (typeof render === "function") render();
      }).catch(function () {
        alert("ذخیره‌سازی ناموفق بود؛ سرویس زمان خالص در حال اجراست؟");
      });
    });
  }
  var hid = false,
    dfmt;
  try {
    hid = localStorage.getItem("zk2h") === "1";
  } catch (e) {}
  try {
    dfmt = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
      weekday: "long",
      day: "numeric",
      month: "long",
    });
  } catch (e) {
    dfmt = null;
  }
