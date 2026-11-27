/* زمان خالص: پلیر موسیقی (فایل محلی).
   - فایل‌ها از پوشه‌ی music کنار دیتابیس می‌آیند (سرور: /api/music و /music/<name>)
   - ظاهر کاملاً از متغیرهای تم (theme.js) پیروی می‌کند
   - وضعیت (صدا، آخرین آهنگ، شافل، تکرار) فقط روی همین مرورگر در localStorage می‌ماند */
(function () {
  if (location.pathname === "/alarm") return;
  var LS = "zk.music",
    S = { vol: 0.7, name: "", shuffle: false, rep: 0 }; // rep: 0 خاموش، 1 همه، 2 یک آهنگ
  try {
    var o = JSON.parse(localStorage.getItem(LS));
    if (o && typeof o === "object") {
      if (o.vol >= 0 && o.vol <= 1) S.vol = +o.vol;
      if (typeof o.name === "string") S.name = o.name;
      S.shuffle = o.shuffle === true;
      S.rep = o.rep === 1 || o.rep === 2 ? o.rep : 0;
    }
  } catch (e) {}
  function save() {
    try { localStorage.setItem(LS, JSON.stringify(S)); } catch (e) {}
  }

  var list = [], cur = -1, hist = [], seeking = false, dir = "", muted = false, msgT = 0;
  var a = new Audio();
  a.preload = "metadata";
  a.volume = S.vol;

  var fa = function (s) { return window.ZK && ZK.fa ? ZK.fa(s) : String(s); };
  var esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };
  var title = function (n) { return String(n).replace(/\.[^.]+$/, "").replace(/_+/g, " ").trim() || n; };
  var clock = function (s) {
    if (!isFinite(s) || s < 0) s = 0;
    var m = Math.floor(s / 60), r = Math.floor(s % 60);
    return fa(m + ":" + (r < 10 ? "0" : "") + r);
  };

  /* ───── CSS ───── */
  var C = 2 * Math.PI * 17;
  var CSS = [
    "#zkm-btn{position:fixed;left:60px;bottom:14px;z-index:60;width:38px;height:38px;border-radius:50%;padding:0;cursor:pointer;background:var(--panel);color:var(--ink);border:1px solid var(--border);opacity:.7;transition:opacity .2s,box-shadow .3s;display:grid;place-items:center}",
    "#zkm-btn:hover,#zkm-btn:focus-visible,#zkm-btn.on{opacity:1}",
    "#zkm-btn.playing{box-shadow:0 0 0 0 var(--study);animation:zmPulse 2.4s ease-in-out infinite;color:var(--study)}",
    "#zkm-btn svg{position:absolute;inset:-1px;width:38px;height:38px}",
    "#zkm-btn .rg{fill:none;stroke:var(--study);stroke-width:2;stroke-linecap:round;transform:rotate(-90deg);transform-origin:50% 50%;transition:stroke-dashoffset .4s linear}",
    "#zkm-btn .nt{fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}",
    "#zkm-btn .bx{display:none}#zkm-btn.playing .bx{display:block}#zkm-btn.playing .nt{display:none}",
    "#zkm-btn .bx rect{fill:currentColor;transform-box:fill-box;transform-origin:50% 100%;animation:zmBar .9s ease-in-out infinite alternate}",
    "#zkm-btn .bx rect:nth-child(2){animation-duration:.6s}#zkm-btn .bx rect:nth-child(3){animation-duration:1.1s}",
    "@keyframes zmPulse{50%{box-shadow:0 0 14px 2px color-mix(in srgb,var(--study) 45%,transparent)}}",
    "@keyframes zmBar{from{transform:scaleY(.25)}to{transform:scaleY(1)}}",
    "@keyframes zmSpin{to{transform:rotate(360deg)}}",
    "#zkm{position:fixed;left:14px;bottom:60px;z-index:61;width:340px;max-width:calc(100vw - 16px);direction:rtl;font:13px/1.7 Vazirmatn,Tahoma,sans-serif;padding:16px;border-radius:calc(var(--r,14px)*1.4);color:var(--ink);border:1px solid var(--ln,var(--border));overflow:hidden;",
    "background:linear-gradient(160deg,color-mix(in srgb,var(--study) 16%,var(--panel)),var(--panel) 58%);box-shadow:0 14px 40px rgba(0,0,0,.38),0 0 calc(var(--glow,0)*14px) var(--gl,transparent)}",
    "#zkm[hidden]{display:none}",
    "#zkm button{font:inherit;color:inherit;background:transparent;border:0;padding:0;cursor:pointer;display:grid;place-items:center;border-radius:50%;transition:transform .15s,background .2s,color .2s}",
    "#zkm button:hover:not(:disabled){transform:scale(1.08)}#zkm button:active{transform:scale(.94)}",
    "#zkm :focus-visible{outline:2px solid var(--study);outline-offset:2px}",
    "#zkm svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}",
    "#zkm .zm-top{display:flex;align-items:center;gap:14px}",
    "#zkm .zm-x{width:28px;height:28px;align-self:flex-start;color:var(--muted)}#zkm .zm-x svg{width:14px;height:14px}",
    "#zkm .zm-disc{flex:none;width:84px;height:84px;border-radius:50%;position:relative;border:1px solid var(--border);",
    "background:radial-gradient(circle,var(--panel) 0 9%,var(--study) 10% 21%,transparent 22%),repeating-radial-gradient(circle,rgba(255,255,255,.07) 0 1px,transparent 1px 4px),conic-gradient(from 20deg,#1a1d22,color-mix(in srgb,var(--study) 55%,#111),#1a1d22 38%,color-mix(in srgb,var(--prj) 50%,#111) 62%,#1a1d22);",
    "box-shadow:0 6px 18px rgba(0,0,0,.4),inset 0 0 0 3px rgba(0,0,0,.25);animation:zmSpin 5s linear infinite;animation-play-state:paused}",
    "#zkm.playing .zm-disc{animation-play-state:running}",
    "#zkm .zm-meta{flex:1;min-width:0}",
    "#zkm .zm-t{display:block;font-size:14.5px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    "#zkm .zm-s{display:block;font-size:11.5px;color:var(--muted);min-height:20px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    "#zkm .zm-eq{display:flex;align-items:flex-end;gap:2px;height:26px;margin-top:4px;direction:ltr}",
    "#zkm .zm-eq i{flex:1;max-width:5px;height:100%;border-radius:2px;background:linear-gradient(to top,var(--study),var(--brk));transform-origin:50% 100%;transform:scaleY(.12);animation:zmEq var(--d,.7s) ease-in-out var(--l,0s) infinite alternate;animation-play-state:paused;opacity:.9}",
    "#zkm.playing .zm-eq i{animation-play-state:running}",
    "@keyframes zmEq{from{transform:scaleY(.12)}to{transform:scaleY(var(--h,1))}}",
    "#zkm .zm-prog{display:flex;align-items:center;gap:8px;margin:14px 0 6px;direction:ltr;font-size:11px;color:var(--muted);font-variant-numeric:tabular-nums}",
    "#zkm .zm-prog span{width:34px;text-align:center;flex:none}",
    "#zkm input[type=range]{-webkit-appearance:none;appearance:none;flex:1;height:16px;margin:0;background:transparent;cursor:pointer;direction:ltr}",
    "#zkm input[type=range]::-webkit-slider-runnable-track{height:5px;border-radius:99px;background:linear-gradient(to right,var(--study) var(--v,0%),var(--track) var(--v,0%))}",
    "#zkm input[type=range]::-moz-range-track{height:5px;border-radius:99px;background:var(--track)}",
    "#zkm input[type=range]::-moz-range-progress{height:5px;border-radius:99px;background:var(--study)}",
    "#zkm input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:13px;height:13px;margin-top:-4px;border-radius:50%;background:var(--ink);border:2px solid var(--study);box-shadow:0 1px 4px rgba(0,0,0,.4)}",
    "#zkm input[type=range]::-moz-range-thumb{width:10px;height:10px;border-radius:50%;background:var(--ink);border:2px solid var(--study)}",
    "#zkm .zm-ctl{display:flex;align-items:center;justify-content:center;gap:10px;margin:4px 0 8px}",
    "#zkm .zm-ctl button{width:38px;height:38px;color:var(--muted)}#zkm .zm-ctl button:hover{color:var(--ink)}",
    "#zkm .zm-ctl button.on{color:var(--study);background:color-mix(in srgb,var(--study) 16%,transparent)}",
    "#zkm .zm-ctl .zm-play{width:52px;height:52px;color:var(--on,#fff);background:var(--study);box-shadow:0 8px 18px -8px var(--study)}#zkm .zm-ctl .zm-play:hover{color:var(--on,#fff)}",
    "#zkm .zm-play svg{fill:currentColor;stroke:none;width:22px;height:22px}",
    "#zkm .zm-ctl .zm-sk svg{fill:currentColor;stroke-width:1.6}",
    "#zkm .zm-play .pa{display:none}#zkm.playing .zm-play .pa{display:block}#zkm.playing .zm-play .pl{display:none}",
    "#zkm .zm-rep{position:relative}#zkm .zm-rep sup{position:absolute;top:6px;right:8px;font-size:9px;font-weight:800;display:none}#zkm .zm-rep.one sup{display:block}",
    "#zkm .zm-vol{display:flex;align-items:center;gap:8px;direction:ltr;margin-bottom:10px}",
    "#zkm .zm-vol button{width:26px;height:26px;color:var(--muted)}#zkm .zm-vol svg{width:17px;height:17px}",
    "#zkm .zm-l{max-height:152px;overflow:auto;margin:0 -4px;padding:0 4px;border-top:1px solid var(--border);padding-top:8px;scrollbar-width:thin;scrollbar-color:var(--border) transparent}",
    "#zkm .zm-l button{width:100%;display:flex;align-items:center;gap:10px;justify-content:flex-start;text-align:start;padding:5px 8px;border-radius:10px;color:var(--muted);font-size:12.5px}",
    "#zkm .zm-l button:hover{background:color-mix(in srgb,var(--ink) 7%,transparent);color:var(--ink);transform:none}",
    "#zkm .zm-l button.cur{color:var(--study);background:color-mix(in srgb,var(--study) 14%,transparent);font-weight:700}",
    "#zkm .zm-l b{flex:none;width:20px;text-align:center;font-size:11px;font-weight:600;opacity:.7}",
    "#zkm .zm-l span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    "#zkm .zm-e{padding:10px 4px;text-align:center;color:var(--muted);font-size:12.5px;line-height:1.9}",
    "#zkm .zm-e code{direction:ltr;display:block;margin-top:6px;padding:4px 8px;border-radius:8px;background:color-mix(in srgb,var(--ink) 8%,transparent);font-size:11px;word-break:break-all;user-select:all}",
    "@media (max-width:640px){#zkm{left:8px;right:8px;width:auto;bottom:58px}#zkm-btn{left:56px}}",
    "body[data-dock] #zkm-btn{left:14px}",
    "@media (prefers-reduced-motion:reduce){#zkm *,#zkm-btn,#zkm-btn *{animation:none!important;transition:none!important}}",
  ].join("");

  /* ───── ساخت DOM ───── */
  var ic = function (p, v) { return '<svg viewBox="0 0 24 24"' + (v || "") + ">" + p + "</svg>"; };
  var ICON = {
    play: ic('<path d="M8 5v14l11-7z"/>', ' class="pl"'),
    pause: ic('<path d="M7 5h4v14H7zM13 5h4v14h-4z"/>', ' class="pa"'),
    prev: ic('<path d="M6 5v14"/><path d="M19 5L9 12l10 7z"/>'),
    next: ic('<path d="M18 5v14"/><path d="M5 5l10 7-10 7z"/>'),
    shuffle: ic('<path d="M3 7h3c3.5 0 5 10 8.5 10H19M3 17h3c1.3 0 2.3-1 3.1-2.3M14 7h5"/><path d="M16.5 4.5L19 7l-2.5 2.5M16.5 14.5L19 17l-2.5 2.5"/>'),
    repeat: ic('<path d="M4 11V9a3 3 0 013-3h11"/><path d="M15 3l3 3-3 3"/><path d="M20 13v2a3 3 0 01-3 3H6"/><path d="M9 21l-3-3 3-3"/>'),
    vol: ic('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 010 6"/><path d="M18.5 6.5a8 8 0 010 11"/>'),
    mute: ic('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/>'),
    x: ic('<path d="M6 6l12 12M18 6L6 18"/>'),
  };

  var btn, panel, $ = function (s) { return panel.querySelector(s); };
  function build() {
    var st = document.createElement("style");
    st.id = "zk-music-css";
    st.textContent = CSS;
    document.head.appendChild(st);

    btn = document.createElement("button");
    btn.id = "zkm-btn";
    btn.type = "button";
    btn.title = "پخش‌کننده‌ی موسیقی";
    btn.setAttribute("aria-label", "پخش‌کننده‌ی موسیقی");
    btn.setAttribute("aria-expanded", "false");
    btn.innerHTML =
      '<svg viewBox="0 0 38 38" aria-hidden="true"><circle class="rg" cx="19" cy="19" r="17" stroke-dasharray="' + C.toFixed(2) + '" stroke-dashoffset="' + C.toFixed(2) + '"/></svg>' +
      '<svg viewBox="0 0 24 24" aria-hidden="true" style="width:18px;height:18px;inset:auto"><g class="nt"><path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/></g>' +
      '<g class="bx"><rect x="4" y="6" width="3.6" height="14" rx="1.2"/><rect x="10.2" y="3" width="3.6" height="17" rx="1.2"/><rect x="16.4" y="9" width="3.6" height="11" rx="1.2"/></g></svg>';

    panel = document.createElement("div");
    panel.id = "zkm";
    panel.hidden = true;
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "پخش‌کننده‌ی موسیقی");
    var eq = "";
    for (var i = 0; i < 30; i++)
      eq += '<i style="--d:' + (0.35 + Math.random() * 0.7).toFixed(2) + "s;--l:-" + (Math.random() * 1).toFixed(2) + "s;--h:" + (0.35 + Math.random() * 0.65).toFixed(2) + '"></i>';
    panel.innerHTML =
      '<div class="zm-top"><div class="zm-disc" aria-hidden="true"></div>' +
      '<div class="zm-meta"><b class="zm-t">—</b><span class="zm-s"></span><div class="zm-eq" aria-hidden="true">' + eq + "</div></div>" +
      '<button type="button" class="zm-x" data-a="close" aria-label="بستن">' + ICON.x + "</button></div>" +
      '<div class="zm-prog"><span class="zm-c">' + clock(0) + '</span><input type="range" class="zm-p" min="0" max="1000" value="0" aria-label="جلو و عقب"><span class="zm-d">' + clock(0) + "</span></div>" +
      '<div class="zm-ctl"><button type="button" data-a="shuffle" class="zm-sh" title="پخش تصادفی" aria-label="پخش تصادفی">' + ICON.shuffle + "</button>" +
      '<button type="button" data-a="prev" class="zm-sk" title="قبلی" aria-label="قبلی">' + ICON.prev + "</button>" +
      '<button type="button" data-a="play" class="zm-play" title="پخش یا توقف" aria-label="پخش یا توقف">' + ICON.play + ICON.pause + "</button>" +
      '<button type="button" data-a="next" class="zm-sk" title="بعدی" aria-label="بعدی">' + ICON.next + "</button>" +
      '<button type="button" data-a="repeat" class="zm-rep" title="تکرار" aria-label="تکرار">' + ICON.repeat + "<sup>۱</sup></button></div>" +
      '<div class="zm-vol"><button type="button" data-a="mute" aria-label="بی‌صدا"></button><input type="range" class="zm-v" min="0" max="100" value="' + Math.round(S.vol * 100) + '" aria-label="صدا"></div>' +
      '<div class="zm-l" role="list"></div>';
    document.body.appendChild(btn);
    document.body.appendChild(panel);

    btn.addEventListener("click", toggle);
    panel.addEventListener("click", onClick);
    $(".zm-p").addEventListener("input", function (e) {
      seeking = true;
      var f = e.target.value / 1000;
      e.target.style.setProperty("--v", f * 100 + "%");
      if (isFinite(a.duration)) $(".zm-c").textContent = clock(f * a.duration);
    });
    $(".zm-p").addEventListener("change", function (e) {
      if (isFinite(a.duration)) a.currentTime = (e.target.value / 1000) * a.duration;
      seeking = false;
    });
    $(".zm-v").addEventListener("input", function (e) {
      S.vol = e.target.value / 100;
      muted = false;
      a.volume = S.vol;
      volUi();
      save();
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !panel.hidden) close(); });
    /* با باز شدن پنل تم، پنل موسیقی بسته می‌شه (هر دو گوشه‌ی پایین-چپ‌اند) */
    document.addEventListener("click", function (e) {
      if (e.target.closest && e.target.closest("#zkt-btn") && !panel.hidden) close(true);
    }, true);
    volUi();
    ui();
  }

  /* ───── رفتار ───── */
  function toggle() { panel.hidden ? open() : close(); }
  function open() {
    var tp = document.getElementById("zkt"), tb = document.getElementById("zkt-btn");
    if (tp && !tp.hidden && tb) tb.click();
    panel.hidden = false;
    btn.setAttribute("aria-expanded", "true");
    btn.classList.add("on");
    refresh();
  }
  function close(quiet) {
    panel.hidden = true;
    btn.setAttribute("aria-expanded", "false");
    btn.classList.remove("on");
    if (!quiet) btn.focus();
  }
  function say(t) {
    var s = $(".zm-s");
    s.textContent = t;
    clearTimeout(msgT);
    msgT = setTimeout(sub, 3500);
  }
  function sub() {
    var s = $(".zm-s");
    if (!s) return;
    s.textContent = cur >= 0 ? fa(cur + 1) + " از " + fa(list.length) : "";
  }
  /* لیست آهنگ‌ها را از سرور می‌گیرد؛ آهنگ فعلی را با اسم نگه می‌دارد */
  function refresh() {
    fetch("/api/music", { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        dir = j.dir || "";
        var keep = cur >= 0 ? list[cur] : S.name;
        list = Array.isArray(j.files) ? j.files : [];
        var i = list.indexOf(keep);
        if (i < 0) i = list.indexOf(S.name);
        if (i >= 0 && i !== cur) setTrack(i, false, true);
        else if (i < 0 && list.length && cur < 0) setTrack(0, false, true);
        else if (i < 0 && !list.length) { cur = -1; a.removeAttribute("src"); }
        else cur = i;
        ui();
      })
      .catch(function () { list = []; ui(); say("فهرست آهنگ‌ها گرفته نشد"); });
  }
  function setTrack(i, go, noHist) {
    if (!list.length) return;
    i = ((i % list.length) + list.length) % list.length;
    if (!noHist && cur >= 0 && cur !== i) hist.push(cur);
    cur = i;
    S.name = list[i];
    a.src = "/music/" + encodeURIComponent(list[i]);
    save();
    ui();
    meta();
    if (go) a.play().catch(function () { say("پخش نشد؛ دوباره بزن"); });
  }
  function rnd() {
    if (list.length < 2) return 0;
    var i;
    do i = Math.floor(Math.random() * list.length); while (i === cur);
    return i;
  }
  function next(auto) {
    if (!list.length) return;
    if (auto && S.rep === 2) { a.currentTime = 0; a.play().catch(function () {}); return; }
    var i = S.shuffle ? rnd() : cur + 1;
    if (auto && !S.shuffle && i >= list.length && S.rep === 0) { setTrack(0, false, true); hist = []; return; }
    setTrack(i, true);
  }
  function prev() {
    if (!list.length) return;
    if (a.currentTime > 3 || (!hist.length && cur <= 0)) { a.currentTime = 0; return; }
    if (hist.length) setTrack(hist.pop(), true, true);
    else setTrack(cur - 1, true, true);
  }
  function playPause() {
    if (!list.length) return refresh();
    if (cur < 0) setTrack(0, true);
    else if (a.paused) a.play().catch(function () { say("پخش نشد؛ دوباره بزن"); });
    else a.pause();
  }
  function onClick(e) {
    var b = e.target.closest("[data-a],[data-i]");
    if (!b) return;
    if (b.hasAttribute("data-i")) return setTrack(+b.getAttribute("data-i"), true);
    var k = b.getAttribute("data-a");
    if (k === "close") close();
    else if (k === "play") playPause();
    else if (k === "next") next(false);
    else if (k === "prev") prev();
    else if (k === "shuffle") { S.shuffle = !S.shuffle; save(); ui(); }
    else if (k === "repeat") { S.rep = (S.rep + 1) % 3; save(); ui(); }
    else if (k === "mute") { muted = !muted; a.volume = muted ? 0 : S.vol; volUi(); }
  }

  /* ───── نمایش ───── */
  function volUi() {
    if (!panel) return;
    var v = $(".zm-v"), m = $('[data-a="mute"]'), lvl = muted ? 0 : S.vol;
    v.value = Math.round(lvl * 100);
    v.style.setProperty("--v", lvl * 100 + "%");
    m.innerHTML = lvl === 0 ? ICON.mute : ICON.vol;
  }
  function ui() {
    if (!panel) return;
    var on = !a.paused && !a.ended && cur >= 0;
    panel.classList.toggle("playing", on);
    btn.classList.toggle("playing", on);
    $(".zm-t").textContent = cur >= 0 ? title(list[cur]) : "موزیکی انتخاب نشده";
    $(".zm-sh").classList.toggle("on", S.shuffle);
    var r = $(".zm-rep");
    r.classList.toggle("on", S.rep > 0);
    r.classList.toggle("one", S.rep === 2);
    r.title = S.rep === 2 ? "تکرارِ این آهنگ" : S.rep === 1 ? "تکرارِ همه" : "تکرار خاموش";
    if (!msgT || !$(".zm-s").textContent || /^[۰-۹]+ از/.test($(".zm-s").textContent)) sub();
    var L = $(".zm-l");
    if (!list.length) {
      L.innerHTML = '<div class="zm-e">هنوز آهنگی نیست.<br>فایل‌های mp3 یا ogg یا m4a را توی این پوشه بریز:' + (dir ? "<code>" + esc(dir) + "</code>" : "") + "</div>";
      return;
    }
    var h = list.map(function (n, i) {
      return '<button type="button" role="listitem" data-i="' + i + '"' + (i === cur ? ' class="cur"' : "") + "><b>" + (i === cur && on ? "♪" : fa(i + 1)) + "</b><span>" + esc(title(n)) + "</span></button>";
    }).join("");
    if (L._h !== h) { L._h = h; L.innerHTML = h; }
    var c = L.querySelector(".cur");
    if (c && c.scrollIntoView && L._sc !== cur) { L._sc = cur; c.scrollIntoView({ block: "nearest" }); }
  }
  function tick() {
    if (!panel) return;
    var d = a.duration, t = a.currentTime, f = isFinite(d) && d > 0 ? Math.min(1, t / d) : 0;
    btn.querySelector(".rg").setAttribute("stroke-dashoffset", (C * (1 - f)).toFixed(2));
    if (seeking) return;
    var p = $(".zm-p");
    p.value = f * 1000;
    p.style.setProperty("--v", f * 100 + "%");
    $(".zm-c").textContent = clock(t);
    $(".zm-d").textContent = clock(d);
  }
  /* اسم آهنگ روی صفحه‌ی قفل و کلیدهای رسانه‌ی کیبورد */
  function meta() {
    if (!("mediaSession" in navigator) || cur < 0) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({ title: title(list[cur]), artist: "زمان خالص" });
      navigator.mediaSession.setActionHandler("play", playPause);
      navigator.mediaSession.setActionHandler("pause", playPause);
      navigator.mediaSession.setActionHandler("previoustrack", prev);
      navigator.mediaSession.setActionHandler("nexttrack", function () { next(false); });
    } catch (e) {}
  }

  a.addEventListener("timeupdate", tick);
  a.addEventListener("loadedmetadata", tick);
  a.addEventListener("play", ui);
  a.addEventListener("pause", ui);
  a.addEventListener("ended", function () { ui(); next(true); });
  a.addEventListener("error", function () { if (a.getAttribute("src")) say("این فایل پخش نشد"); ui(); });

  function ready() {
    build();
    /* لیست را بی‌صدا بگیر تا اسم آخرین آهنگ از همون اول آماده باشه */
    refresh();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ready);
  else ready();
})();
