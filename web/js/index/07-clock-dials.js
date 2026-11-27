  // یک ساعت ۱۲ ساعته (AM یا PM): کمان‌های کار و استراحت، نوار تسک‌ها، تیک‌ها و عقربه‌ها
  function dial(k, half) {
    var s = dayStart(k) + half * 12 * H,
      e = s + 12 * H,
      arcs = "",
      sm = { w: 0, b: 0 },
      tk = "",
      lb = "",
      now = Date.now(),
      tarcs = "";
    daySegs(k).forEach(function (x) {
      var a = Math.max(x.a, s),
        b = Math.min(x.b, e);
      if (b <= a) return;
      arcs +=
        '<path class="' +
        x.t +
        '"' +
        (x.t === "w" ? ' style="stroke:' + gc(x.g) + '"' : "") +
        ' d="' +
        arc(85, ((a - s) / (12 * H)) * 360, ((b - s) / (12 * H)) * 360) +
        '"/>';
      /* کمانِ کارِ ثبت‌شده هم tooltip دارد: گروه، ساعت، مدت و (اگر جلسه نام‌دار
         بود) زیرگروه/یادداشت. کمان استراحت هم مثل کار عمل می‌کند. */
      arcs +=
        '<path class="tbhit" style="stroke-width:12" d="' +
        arc(85, ((a - s) / (12 * H)) * 360, ((b - s) / (12 * H)) * 360) +
        '" data-tip=\'' +
        esc(JSON.stringify(segTip({ t: x.t, a: a, b: b, g: x.g, sid: x.sid, sub: x.sub }))) +
        "'/>";
      sm[x.t] += b - a;
    });
    var info = taskLanes(k),
      reach = BASE_R + Math.max(0, info.n - 1) * LANE_GAP + 10,
      hv = Math.max(108, reach),
      vb = 100 - hv;
    tarcs = taskBars(info, s, e);
    for (var i = 0; i < 12; i++) {
      var p = pol(74, i * 30),
        q = pol(i % 3 ? 69 : 64, i * 30);
      tk +=
        '<line class="tk" x1="' +
        p[0].toFixed(1) +
        '" y1="' +
        p[1].toFixed(1) +
        '" x2="' +
        q[0].toFixed(1) +
        '" y2="' +
        q[1].toFixed(1) +
        '"/>';
    }
    [
      [12, 0],
      [3, 90],
      [6, 180],
      [9, 270],
    ].forEach(function (v) {
      var q = pol(52, v[1]);
      lb +=
        '<text class="lb" x="' +
        q[0].toFixed(1) +
        '" y="' +
        (q[1] + 4).toFixed(1) +
        '">' +
        v[0] +
        "</text>";
    });
    var hand = "";
    if (k === key(now) && now >= s && now < e) {
      var dt = new Date(now),
        hd = ((now - s) / (12 * H)) * 360,
        md = (dt.getMinutes() + dt.getSeconds() / 60) * 6,
        sd = dt.getSeconds() * 6;
      hand =
        '<g class="hands"><line class="hh" x1="100" y1="108" x2="100" y2="48" transform="rotate(' +
        hd.toFixed(1) +
        ' 100 100)"/>' +
        '<line class="mh" x1="100" y1="110" x2="100" y2="28" transform="rotate(' +
        md.toFixed(1) +
        ' 100 100)"/>' +
        '<g class="sec" style="--a:' +
        (sd + (dt.getMilliseconds() / 1000) * 6).toFixed(1) +
        'deg"><polygon class="sw" points="100,104 97.8,112 100,122 102.2,112"/><line class="ss" x1="100" y1="106" x2="100" y2="42"/><polygon class="sh" points="100,27 96.6,43 103.4,43"/></g>' +
        '<circle class="cap" cx="100" cy="100" r="5.5"/><circle class="cap2" cx="100" cy="100" r="2"/></g>';
    }
    return (
      '<div class="dial"><svg viewBox="' + vb.toFixed(1) + " " + vb.toFixed(1) + " " + (2 * hv).toFixed(1) + " " + (2 * hv).toFixed(1) + '"><circle class="face" cx="100" cy="100" r="91"/><circle class="bez" cx="100" cy="100" r="91.5"/>' +
      tarcs +
      '<circle class="trk" cx="100" cy="100" r="85"/>' +
      arcs +
      tk +
      lb +
      hand +
      '<text class="ap" x="100" y="86">' +
      (half ? "PM" : "AM") +
      "</text></svg>" +
      '<div class="dcap"><div><span><i></i>کار</span><b>' +
      fmt(sm.w / 1000) +
      '</b></div><div><span><i class="b"></i>استراحت</span><b>' +
      fmt(sm.b / 1000) +
      "</b></div></div></div>"
    );
  }

  // کارت دایره‌ها: عنوان روز، دو ساعت و کاشی‌های آمار
  function renderDay() {
    var today = key(Date.now()),
      st = stats(sel),
      tt = dayTaskStats(sel),
      d = new Date(dayStart(sel) + 12 * H),
      t;
    try {
      t = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      }).format(d);
    } catch (e) {
      t = sel;
    }
    
    $("dtitle").textContent = (sel === today ? "" : "") + t;
    
    
    $("next").disabled = sel >= addDays(today, MAX_AHEAD); /* آینده قابل‌مشاهده است (فقط‌خواندنی) */
    $("dials").innerHTML = dial(sel, 0) + dial(sel, 1);
    /* گوش‌دهنده‌ها یک بار روی خودِ #dials می‌نشینند (delegation)، نه روی محتوایش:
       renderDay هر ثانیه innerHTML را عوض می‌کند ولی خودِ گره ثابت است. */
    if (!$("dials")._tips) {
      $("dials")._tips = 1;
      bindTips($("dials"));
    }
    $("kindLegend").innerHTML = kindLegend(sel);
    // یک کاشی آمار (عدد + برچسب)
    function tile(v, l, c) {
      return (
        '<div class="stat' +
        (c || "") +
        '"><b>' +
        v +
        "</b><span>" +
        l +
        "</span></div>"
      );
    }
    $("stats").innerHTML =
      tile(st.pct + "٪", "درصد خلوص", " big") +
      tile(fmt(st.st / 1000), "کار", " cs") +
      tile(fmt(st.br / 1000), "استراحت", " cb") +
      (st.wa
        ? tile(fmt(st.wa / 1000), "اتلاف زمان" + (st.wc ? " (سقف " + ZK.hm(st.wc) + ")" : ""), " wide")
        : "") +
      tile(fmt(st.tot / 1000), "کل زمان ثبت‌شده") +
      tile(st.n, "تعداد بازه‌های کاری") +
      tile(fmt(st.lg / 1000), "طولانی‌ترین بازه کاری") +
      tile(
        st.f ? hm(st.f) + " – " + hm(st.l) : "—",
        "اولین شروع – آخرین پایان",
        " wide",
      ) +
      tile(
        tt.n ? tt.pct + "٪" : "—",
        "پیشرفت طبق برنامه" + (tt.n ? " (" + tt.n + " تسک)" : ""),
        " wide2",
      ) +
      gbreak(st);
    renderTasks();
  }

