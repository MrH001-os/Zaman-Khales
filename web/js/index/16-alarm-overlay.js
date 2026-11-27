  /* ── آلارم و اعلان داخل صفحه ──
     سرور آلارم‌ها را با همان اتصالِ SSE (/events?alarm=1) می‌فرستد:
       alarm       آلارمِ فوری: overlay + صدای تکرارشونده، تا «قطع» یا سقفِ alarm.max_sec
       alarm_stop  قطع (از هر تب یا سقف) ← overlay بسته شود
       notice      اعلانِ ساده: کارتِ کوچک + یک صدای کوتاه
     صدا را همین صفحه پخش می‌کند و به سرور ack می‌دهد؛ اگه مرورگر اجازه نداد (autoplay)، ack=0 می‌رود
     و سرور خودش با paplay می‌زند. این فایل قبل از 17-controls.js می‌آید چون live() همان‌جا صدا زده می‌شود. */
  var AL = { gen: null, audio: null, tick: 0, ping: 0, t0: 0, title: "" };
  var alActive = false; /* کاربر یک بار روی صفحه کلیک/کلید زده؟ (شرطِ مرورگر برای پخشِ صدا) */
  function alPost(path) {
    return fetch(path, { method: "POST", headers: { "X-ZK": "1" }, keepalive: true }).catch(function () {});
  }
  function alParse(ev) {
    try {
      return JSON.parse(ev.data);
    } catch (e) {
      return null;
    }
  }
  /* پخش یک صدا؛ نتیجه‌اش (ok) را با cb می‌دهد */
  function alPlay(url, loop, cb) {
    var a;
    try {
      a = new Audio(url);
      a.loop = !!loop;
      var p = a.play();
      if (p && p.then) p.then(function () { cb(true); }, function () { cb(false); });
      else cb(true);
    } catch (e) {
      cb(false);
      return null;
    }
    return a;
  }
  function alStopAudio() {
    if (!AL.audio) return;
    try {
      AL.audio.pause();
      AL.audio.removeAttribute("src");
      AL.audio.load();
    } catch (e) {}
    AL.audio = null;
  }
  function alClock() {
    var s = Math.max(0, Math.floor((Date.now() - AL.t0) / 1000));
    $("alTime").textContent = ZK.fa(p2(Math.floor(s / 60))) + ":" + ZK.fa(p2(s % 60));
  }
  function alHide() {
    clearInterval(AL.tick);
    clearInterval(AL.ping);
    alStopAudio();
    if (AL.gen !== null) document.title = AL.title;
    AL.gen = null;
    $("alarmOv").hidden = true;
    $("alSnd").hidden = true;
    document.body.classList.remove("alring");
  }
  function alShow(d) {
    if (AL.gen === null) AL.title = document.title;
    clearInterval(AL.tick);
    clearInterval(AL.ping);
    alStopAudio();
    AL.gen = d.gen;
    AL.t0 = d.t0 || Date.now();
    $("alTitle").textContent = d.title || "";
    $("alMsg").textContent = d.body || "";
    $("alSnd").hidden = true;
    $("alarmOv").hidden = false;
    document.body.classList.add("alring");
    document.title = "⏰ " + (d.title || "") + " · " + AL.title;
    alClock();
    AL.tick = setInterval(alClock, 1000);
    var gen = d.gen;
    /* «هنوز بازم»: سرور اگه ping نیاید فرض می‌کند صفحه بسته شده و آلارم را قطع می‌کند */
    var ping = function () { alPost("/api/alarm/ping?gen=" + gen); };
    ping();
    AL.ping = setInterval(ping, 2000);
    AL.audio = alPlay((d.sound || "/api/sound/task_end") + "?g=" + gen, true, function (ok) {
      if (AL.gen !== gen) return;
      alPost("/api/alarm/ack?gen=" + gen + "&ok=" + (ok ? 1 : 0));
      if (!ok) {
        $("alSnd").hidden = false;
        AL.audio = null;
      }
    });
    setTimeout(function () { if (AL.gen === gen) $("alStop").focus(); }, 50);
  }
  function alStop() {
    var gen = AL.gen;
    alHide();
    if (gen !== null) alPost("/api/alarm/stop?gen=" + gen);
  }
  /* بعد از (باز)شدنِ اتصال: اگه آلارمی در جریان است نشانش بده، و اگه قطع شده بود و ما نمی‌دانستیم ببند */
  function alRestore() {
    fetch("/api/alarm", { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (a) {
        if (a.on && AL.gen !== a.gen)
          alShow({ gen: a.gen, title: a.title, body: a.body, t0: a.t0, sound: "/api/sound/" + (a.kind || "task_end") });
        else if (!a.on && AL.gen !== null) alHide();
      })
      .catch(function () {});
  }
  function alNotice(d) {
    var box = $("alToasts"),
      el = document.createElement("div");
    el.className = "altoast";
    var t = document.createElement("b");
    t.textContent = d.title || "";
    var m = document.createElement("span");
    m.textContent = d.body || "";
    el.appendChild(t);
    el.appendChild(m);
    var close = function () { if (el.parentNode) el.parentNode.removeChild(el); };
    el.addEventListener("click", close);
    box.appendChild(el);
    while (box.children.length > 4) box.removeChild(box.firstChild);
    setTimeout(close, 9000);
    if (d.sound)
      alPlay(d.sound + "?n=" + encodeURIComponent(d.id), false, function (ok) {
        alPost("/api/alarm/ack?n=" + encodeURIComponent(d.id) + "&ok=" + (ok ? 1 : 0));
      });
  }
  function alarmInit(es) {
    if (!es) return;
    es.addEventListener("alarm", function (ev) { var d = alParse(ev); if (d) alShow(d); });
    es.addEventListener("alarm_stop", function (ev) {
      var d = alParse(ev);
      if (d && AL.gen !== null && d.gen === AL.gen) alHide();
    });
    es.addEventListener("notice", function (ev) { var d = alParse(ev); if (d) alNotice(d); });
    es.addEventListener("open", alRestore);
  }
  /* یادآورِ فعال‌کردنِ صدا: تا کاربر یک بار روی صفحه کلیک نکرده، مرورگر پخشِ خودکار را نمی‌دهد */
  (function () {
    var ua = window.navigator.userActivation;
    alActive = !!(ua && ua.hasBeenActive);
    var lock = $("alLock");
    if (!alActive) lock.hidden = false;
    var on = function () {
      alActive = true;
      lock.hidden = true;
    };
    ["pointerdown", "keydown", "touchstart"].forEach(function (n) { window.addEventListener(n, on, { capture: true, once: true }); });
  })();
  $("alStop").addEventListener("click", alStop);
