(() => {
  const $ = (s) => document.querySelector(s);
  const fa = new Intl.DateTimeFormat("fa-IR", { weekday: "long", day: "numeric", month: "long" });
  const faTime = new Intl.DateTimeFormat("fa-IR", { hour: "2-digit", minute: "2-digit" });
  const faDT = new Intl.DateTimeFormat("fa-IR", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

  let state = { goals: { focus: "", today: "", week: "", months: "" }, thoughts: [] };
  let filter = "open", timer;

  /* ---------- ذخیره‌سازی (روی سرور زمان خالص: PUT /api/zehn) ---------- */
  const embedded = new URLSearchParams(location.search).get("embed") === "1";
  let dirty = false;
  const flush = (keepalive) => {
    clearTimeout(timer);
    if (!dirty) return Promise.resolve();
    dirty = false;
    return fetch("/api/zehn", { method: "PUT", headers: { "X-ZK": "1" }, body: JSON.stringify(state), keepalive: !!keepalive })
      .then((r) => { if (!r.ok) throw new Error(r.status); if (embedded) parent.postMessage({ zehn: "saved" }, location.origin); })
      .catch(() => { dirty = true; toast("ذخیره نشد؛ سرور زمان خالص در حال اجراست؟"); });
  };
  const save = () => { dirty = true; clearTimeout(timer); timer = setTimeout(flush, 350); };
  const toast = (m) => {
    const t = $("#toast"); t.textContent = m; t.classList.add("show");
    setTimeout(() => t.classList.remove("show"), 1800);
  };

  /* ---------- تم شب / صبح ---------- */
  const autoTheme = () => { const h = new Date().getHours(); return h >= 5 && h < 17 ? "dawn" : "night"; };
  const setTheme = (t) => {
    document.documentElement.dataset.theme = t;
    $("#theme").textContent = t === "night" ? "☀" : "☾";
  };
  $("#theme").onclick = () => setTheme(document.documentElement.dataset.theme === "night" ? "dawn" : "night");

  const tick = () => {
    const d = new Date();
    $("#today").textContent = fa.format(d);
    $("#clock").textContent = faTime.format(d);
  };

  /* ---------- اهداف ---------- */
  document.querySelectorAll("[data-goal]").forEach((el) => {
    el.addEventListener("input", () => { state.goals[el.dataset.goal] = el.value; save(); });
  });

  /* ---------- افکار ---------- */
  const open = () => state.thoughts.filter((t) => !t.done);
  const render = () => {
    const list = $("#list"); list.textContent = "";
    $("#n-open").textContent = open().length.toLocaleString("fa-IR");
    const items = (filter === "open" ? open() : state.thoughts).slice().sort((a, b) => b.ts - a.ts);
    if (!items.length) {
      const e = document.createElement("li"); e.className = "empty";
      e.style.display = "block";
      e.textContent = filter === "open" ? "ذهنت خالیه. هر فکری اومد، همین‌جا بنویس." : "هنوز چیزی ننوشتی.";
      list.append(e); return;
    }
    items.forEach((t) => {
      const li = document.createElement("li"); if (t.done) li.className = "done";
      const chk = Object.assign(document.createElement("button"), { className: "chk", title: "انجام شد / تمام شد" });
      chk.onclick = () => { t.done = !t.done; save(); render(); };
      const body = document.createElement("div");
      const txt = Object.assign(document.createElement("div"), { className: "t", textContent: t.text });
      const when = Object.assign(document.createElement("span"), { className: "when", textContent: faDT.format(t.ts) });
      body.append(txt, when);
      const acts = document.createElement("div"); acts.className = "acts";
      const star = Object.assign(document.createElement("button"), { className: "ghost star" + (t.star ? " on" : ""), textContent: "★", title: "مهم" });
      star.onclick = () => { t.star = !t.star; save(); render(); };
      const del = Object.assign(document.createElement("button"), { className: "ghost", textContent: "✕", title: "حذف" });
      del.onclick = () => { state.thoughts = state.thoughts.filter((x) => x !== t); save(); render(); };
      acts.append(star, del);
      li.append(chk, body, acts); list.append(li);
    });
  };

  const add = () => {
    const v = $("#in").value.trim(); if (!v) return;
    state.thoughts.push({ id: Date.now(), text: v, ts: Date.now(), done: false, star: false });
    $("#in").value = ""; save(); render(); toast("ثبت شد؛ دیگه لازم نیست یادت بمونه");
  };
  $("#in").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); add(); }
  });
  document.querySelectorAll(".tabs button").forEach((b) => {
    b.onclick = () => {
      filter = b.dataset.f;
      document.querySelectorAll(".tabs button").forEach((x) => x.classList.toggle("on", x === b));
      render();
    };
  });

  /* ---------- پنجره‌های شب و صبح ---------- */
  const veil = $("#veil"), card = $("#veil-card");
  const h = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const close = () => { veil.hidden = true; };
  const goalBlock = (label, val) => val ? h("div", { className: "blk" }, h("small", { textContent: label }), h("div", { textContent: val })) : "";

  $("#night").onclick = () => {
    const n = open().length.toLocaleString("fa-IR");
    card.textContent = "";
    card.append(
      h("h3", { textContent: "همه‌چیز ذخیره شد" }),
      h("p", { textContent: n === "۰" ? "ذهنت خالیه." : `${n} فکر باز اینجا امن نشسته و صبح منتظرته.` }),
      goalBlock("محور فردا", state.goals.focus),
      goalBlock("هدف امروز که تموم شد", state.goals.today),
      h("p", { textContent: "نفس عمیق؛ دیگه کاری با این‌ها نداری تا صبح." }),
    );
    const b = h("button", { className: "primary", textContent: "شب‌بخیر" });
    b.onclick = () => { close(); setTheme("night"); };
    card.append(b); setTheme("night"); veil.hidden = false; b.focus();
  };

  $("#morning").onclick = () => {
    setTheme("dawn");
    const pend = open().slice().sort((a, b) => (b.star - a.star) || (a.ts - b.ts));
    card.textContent = "";
    card.append(
      h("h3", { textContent: "صبح بخیر" }),
      h("p", { textContent: "این‌ها رو یک بار بخون تا دوباره تو ذهنت بارگذاری بشن." }),
      goalBlock("محور اصلی", state.goals.focus),
      goalBlock("هدف امروز", state.goals.today),
      goalBlock("هدف این هفته", state.goals.week),
      goalBlock("چند ماه آینده", state.goals.months),
    );
    const blk = h("div", { className: "blk" }, h("small", { textContent: pend.length ? "افکار شب‌های قبل" : "فکر بازی نداری." }));
    if (pend.length) blk.append(h("ul", {}, ...pend.map((t) => h("li", { textContent: (t.star ? "★ " : "") + t.text }))));
    card.append(blk);
    const b = h("button", { className: "primary", textContent: "بارگذاری شد، شروع می‌کنم" });
    b.onclick = close; card.append(b); veil.hidden = false; b.focus();
  };
  veil.addEventListener("click", (e) => { if (e.target === veil) close(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !veil.hidden) { close(); e.stopPropagation(); } });

  /* ---------- آسمان زنده: ستاره‌های چشمک‌زن (شب) / ذرات نور (صبح) ---------- */
  const cv = $("#sky"), cx = cv.getContext("2d");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let W, Hh, parts = [], shoot = null, last = 0;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const fit = () => {
    const d = 1; W = cv.width = innerWidth * d; Hh = cv.height = innerHeight * d;
    parts = Array.from({ length: 170 }, () => ({ x: rnd(0, W), y: rnd(0, Hh), r: (Math.random() < .15 ? rnd(1.3, 2.2) : rnd(.5, 1.2)) * d, p: rnd(0, 6.28), s: rnd(.4, 1.6), v: rnd(.1, .5) * d }));
  };
  addEventListener("resize", fit); fit();
  const NS = Array.from({ length: 12 }, (_, i) => `rgba(255,244,214,${(i / 11).toFixed(2)})`);
  const DS = Array.from({ length: 12 }, (_, i) => `rgba(255,190,150,${(i / 22).toFixed(2)})`);
  const frame = (t) => {
    requestAnimationFrame(frame);
    if (t - last < 42 && !still) return; last = t;
    cx.clearRect(0, 0, W, Hh);
    const night = document.documentElement.dataset.theme === "night", d = 1;
    parts.forEach((o, i) => {
      if (!night && i >= 50) return;
      const a = .35 + .65 * Math.abs(Math.sin(o.p + t * .001 * o.s)), k = Math.round(a * 11);
      if (night) cx.fillStyle = NS[k];
      else { o.y -= o.v * .35; o.x += Math.sin(t * .0004 + o.p) * .25; if (o.y < -10) o.y = Hh + 10; cx.fillStyle = DS[k]; }
      if (night && o.r < 1.3) cx.fillRect(o.x, o.y, o.r * 2, o.r * 2);
      else { cx.beginPath(); cx.arc(o.x, o.y, night ? o.r : o.r * 1.6, 0, 6.28); cx.fill(); }
    });
    if (night && !shoot && Math.random() < .004) shoot = { x: rnd(W * .4, W), y: rnd(0, Hh * .3), l: 0 };
    if (shoot) {
      const g = cx.createLinearGradient(shoot.x, shoot.y, shoot.x + 90 * d, shoot.y - 45 * d);
      g.addColorStop(0, `rgba(255,255,255,${1 - shoot.l / 40})`); g.addColorStop(1, "rgba(255,255,255,0)");
      cx.strokeStyle = g; cx.lineWidth = 2 * d; cx.beginPath(); cx.moveTo(shoot.x, shoot.y); cx.lineTo(shoot.x + 90 * d, shoot.y - 45 * d); cx.stroke();
      shoot.x -= 14 * d; shoot.y += 7 * d; if (++shoot.l > 40) shoot = null;
    }
  };
  requestAnimationFrame(frame);

  /* ---------- ماه: موقعیت و فاز از روی ساعت واقعی حساب میشه و هر ۶۰ ثانیه یک بار به‌روز میشه.
     هیچ انیمیشن پیوسته‌ای نیست، پس هزینه‌ی اجرا تقریباً صفره و بعد از بستن و بازکردن برنامه هم ماه سر جای درستش میمونه.
     عبور از یک طرف صفحه به طرف دیگه ~۷ ساعت، بالا و پایین ~۴.۵ ساعت، یک چرخه‌ی فاز ۱۲ ساعت ---------- */
  const term = $("#term"), ph = $("#ph"), mxEl = $(".mx"), myEl = $(".my");
  const moonTick = () => {
    if (document.hidden) return;
    const now = Date.now() / 1000, p = (now / 43200) % 1, c = Math.cos(p * 6.2832);
    term.setAttribute("rx", Math.max(50 * Math.abs(c), .3).toFixed(1));
    term.setAttribute("fill", c > 0 ? "#000" : "#fff");
    ph.setAttribute("transform", p > .5 ? "translate(100 0) scale(-1 1)" : "");
    const fx = .5 - .5 * Math.cos(now / 50400 * 6.2832), fy = .5 - .5 * Math.cos(now / 32400 * 6.2832 + 1.3);
    mxEl.style.transform = `translateX(${Math.round(innerWidth * .03 + fx * (innerWidth * .94 - 100))}px)`;
    myEl.style.transform = `translateY(${Math.round(innerHeight * .1 + fy * (innerHeight * .78 - 100))}px)`;
  };
  moonTick(); setInterval(moonTick, 60000);
  addEventListener("resize", moonTick); document.addEventListener("visibilitychange", moonTick);

  /* ---------- درخشش گاه‌به‌گاه متن‌ها ---------- */
  const glintLoop = () => {
    setTimeout(glintLoop, rnd(2500, 5500));
    if (!veil.hidden || document.hidden) return;
    const els = [...document.querySelectorAll("#today,.focus textarea,.goals input,#list .t,h2,.goals label")]
      .filter((e) => (e.value ?? e.textContent).trim() && e.getBoundingClientRect().height);
    const e = els[Math.floor(Math.random() * els.length)]; if (!e) return;
    e.classList.add("glint"); setTimeout(() => e.classList.remove("glint"), 1800);
    const b = e.getBoundingClientRect(), sp = document.createElement("span");
    sp.className = "spark"; sp.textContent = "✦";
    sp.style.left = b.left + rnd(.15, .85) * b.width + "px"; sp.style.top = b.top + rnd(0, .6) * b.height + "px";
    document.body.append(sp); setTimeout(() => sp.remove(), 1500);
  };
  if (!still) setTimeout(glintLoop, 2500);

  /* ---------- برق گذرای کادرها: هر ۲ تا ۵ دقیقه، یکی‌یکی روی کادرهای دارای متن ---------- */
  const SW = ["rgba(255,157,77,.45)", "rgba(47,214,198,.42)", "rgba(165,139,255,.45)", "rgba(255,255,255,.4)"];
  const shine = () => {
    setTimeout(shine, rnd(120000, 300000));
    if (!veil.hidden || document.hidden) return;
    const m = $("main").getBoundingClientRect();
    const els = [...document.querySelectorAll(".focus, .goals>div, #list li")].filter((e) => {
      const f = e.querySelector("textarea,input"), has = f ? f.value.trim() : e.textContent.trim();
      const b = e.getBoundingClientRect();
      return has && b.bottom > m.top && b.top < m.bottom;
    }).slice(0, 8);
    els.forEach((e, i) => setTimeout(() => {
      e.style.setProperty("--sw", SW[Math.floor(Math.random() * SW.length)]);
      e.classList.add("glow-on"); setTimeout(() => e.classList.remove("glow-on"), 2600);
    }, i * 450));
  };
  if (!still) setTimeout(shine, 25000);

  /* ---------- شروع ---------- */
  const load = () => fetch("/api/zehn").then((r) => r.json()).then((s) => {
    state = { goals: { ...state.goals, ...(s.goals || {}) }, thoughts: s.thoughts || [] };
    document.querySelectorAll("[data-goal]").forEach((el) => { el.value = state.goals[el.dataset.goal] || ""; });
    render();
  }).catch(() => { render(); toast("ارتباط با سرور برقرار نشد"); });

  document.addEventListener("visibilitychange", () => { if (document.hidden) flush(true); });
  addEventListener("pagehide", () => flush(true));

  /* داخل پنجره‌ی صفحه‌ی اصلی (?embed=1): دکمه‌ی بستن، Esc و پیام‌های refresh/flush از دوک */
  if (new URLSearchParams(location.search).get("embed") === "1") {
    $("#homeLink").hidden = true;
    const cb = $("#closeBtn"); cb.hidden = false;
    const exit = () => flush().then(() => parent.postMessage({ zehn: "close" }, location.origin));
    cb.onclick = exit;
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && veil.hidden) exit(); });   // Esc داخل iframe به والد نمی‌رسد
    addEventListener("message", (e) => {
      if (e.origin !== location.origin || !e.data) return;
      if (e.data.zehn === "flush") flush();
      if (e.data.zehn === "refresh") flush().then(load);      // هر بار که پنجره دوباره باز می‌شود، از سرور تازه بخوان
    });
  }

  load();
  setTheme(autoTheme()); tick(); setInterval(tick, 30000);
})();
