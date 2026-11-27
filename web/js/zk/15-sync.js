  /* ── shared sync: live updates (SSE) + writes ──
     Every write returns its revision (X-Rev). While a write is in flight, frames that arrive are
     held; once the write returns, a held frame is applied only if it is newer than our own write.
     So a late, stale frame can never roll back what the user just changed. */
  var busy = 0, held = null, last = 0, liveCb = null;
  ZK.CID = Math.random().toString(36).slice(2) + Date.now().toString(36);
  ZK.headers = function () {
    return { "X-ZK": "1", "Content-Type": "application/json", "X-Client": ZK.CID };
  };
  // پایانِ یک نوشتن: فریمِ نگه‌داشته‌شده اگر تازه‌تر بود اعمال می‌شه
  function release() {
    busy--;
    if (busy > 0 || !held) return;
    var h = held;
    held = null;
    if (liveCb && (!h.rev || h.rev > last)) {
      last = h.rev || last;
      liveCb(h.state);
    }
  }
  // نوشتن روی سرور؛ تا برگشتنش فریم‌های زنده نگه داشته می‌شن
  ZK.put = function (path, body) {
    busy++;
    return g
      .fetch(path, { method: "PUT", headers: ZK.headers(), body: JSON.stringify(body) })
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        var rv = +r.headers.get("X-Rev") || 0;
        if (rv > last) last = rv;
      })
      .then(release, function (e) {
        release();
        throw e;
      });
  };
  /* cb(state) runs for changes made elsewhere (other tab/page, CLI, Telegram), never for our own writes */
  /* opts.alarm: فقط صفحه‌ی اصلی؛ می‌گوید «آلارم‌ها را خودم نشان می‌دهم و صدایشان را خودم پخش می‌کنم» */
  ZK.live = function (cb, opts) {
    if (!g.EventSource) return null;
    var es;
    try {
      es = new g.EventSource(opts && opts.alarm ? "/events?alarm=1" : "/events");
    } catch (e) {
      return null;
    }
    liveCb = cb;
    es.onmessage = function (ev) {
      var m;
      try {
        m = JSON.parse(ev.data);
      } catch (e) {
        return;
      }
      if (!m || !m.state) return;
      if (m.rev && m.rev <= last) return; /* our own echo or a stale frame */
      if (m.src === ZK.CID) {
        last = m.rev || last;
        return;
      }
      if (busy) {
        held = m;
        return;
      }
      last = m.rev || last;
      cb(m.state);
    };
    return es;
  };
