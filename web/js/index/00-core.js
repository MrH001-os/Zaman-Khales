  var bg = document.getElementById("bg");
  for (var i = 0; i < 14; i++) {
    var m = document.createElement("div");
    m.className = "mote";
    var z = 3 + Math.random() * 4;
    m.style.width = m.style.height = z + "px";
    m.style.left = Math.random() * 100 + "%";
    m.style.setProperty("--dx", Math.random() * 60 - 30 + "px");
    m.style.animationDuration = 14 + Math.random() * 14 + "s";
    m.style.animationDelay = Math.random() * 20 + "s";
    if (i % 3 === 0) m.style.background = "var(--brk)";
    bg.appendChild(m);
  }

  var KEY = "zk2",
    H = 3600000;
  var S = {
      segs: [],
      cur: null,
      sid: null,
      sessions: [],
      pending: null,
      tasks: [],
      groups: [],
      g: null,
      rules: [],
      bars: [],
      goals: [],
      ui: {},
      flex: [],
      flexDone: {},
      flexVals: {},
      counters: [],
      counts: {},
      lock: {},
      fid: null,
    },
    sel = null,
    dl = null,
    MAX_AHEAD = 366; /* حداکثر چند روز جلوتر از امروز را می‌شود دید */
  function $(id) {
    return document.getElementById(id);
  }
  function p2(n) {
    return n < 10 ? "0" + n : "" + n;
  }
  var PAL = [
      "#a8621f",
      "#6a4fc9",
      "#2f6f68",
      "#d1569f",
      "#3d7fd1",
      "#4f9d5c",
      "#d4b119",
      "#e0524f",
    ],
    LEG = { s: "درس", p: "پروژه" };
