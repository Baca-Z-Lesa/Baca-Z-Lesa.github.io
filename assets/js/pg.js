// Authentication for beta requests.
(function () {
  var S = window.SITE || {}, URL_ = S.supabaseUrl, KEY = S.supabaseKey;
  var SKEY = "pg.session", memSess = null, refreshing = null;
  function now() { return Math.floor(Date.now() / 1000); }

  // ---------------------------------------------------------------- relácia (rovnako ako account.html)
  function readSess() {
    try { return JSON.parse(localStorage.getItem(SKEY) || "null"); } catch (e) { return memSess; }
  }
  function saveSess(s) {
    memSess = s;
    try { s ? localStorage.setItem(SKEY, JSON.stringify(s)) : localStorage.removeItem(SKEY); } catch (e) {}
  }
  function keep(j) {
    var old = readSess();
    saveSess({
      access_token: j.access_token, refresh_token: j.refresh_token,
      expires_at: j.expires_at || (Date.now() / 1000 + (j.expires_in || 3600)),
      email: (j.user && j.user.email) || (old && old.email) || ""
    });
  }

  function call(method, path, body, auth) {
    if (!URL_ || !KEY) return Promise.reject("server");
    var h = { "apikey": KEY, "Content-Type": "application/json" }, s = readSess();
    if (auth && s) h.Authorization = "Bearer " + s.access_token;
    return fetch(URL_ + path, { method: method, headers: h, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) {
        return r.text().then(function (t) { var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {} return { ok: r.ok, status: r.status, j: j }; });
      }, function () { throw "net"; });
  }

  // obnova tokenu; súbežné volania zdieľajú jednu požiadavku (refresh token sa pri obnove mení)
  function refresh() {
    if (refreshing) return refreshing;
    var s = readSess();
    if (!s || !s.refresh_token) return Promise.reject("auth");
    refreshing = call("POST", "/auth/v1/token?grant_type=refresh_token", { refresh_token: s.refresh_token })
      .then(function (r) {
        refreshing = null;
        if (r.ok && r.j && r.j.access_token) { keep(r.j); return; }
        if (r.status >= 500) throw "server";
        saveSess(null);
        throw "auth";
      }, function (e) { refreshing = null; throw e; });
    return refreshing;
  }

  function authed(method, path, body, retried) {
    var s = readSess();
    if (!s || !s.refresh_token) return Promise.reject("auth");
    var fresh = s.access_token && s.expires_at - Date.now() / 1000 > 60 ? Promise.resolve() : refresh();
    return fresh.then(function () { return call(method, path, body, true); }).then(function (r) {
      if (r.status !== 401) return r;
      if (retried) { saveSess(null); throw "auth"; }
      return refresh().then(function () { return authed(method, path, body, true); });
    });
  }

  function session() {
    var s = readSess();
    return s && s.refresh_token ? { email: s.email || "" } : null;
  }

  function sendCode(email) {
    return call("POST", "/auth/v1/otp", { email: String(email || "").trim().toLowerCase(), create_user: true })
      .then(function (r) { if (!r.ok) throw "server"; });
  }

  function verify(email, code) {
    return call("POST", "/auth/v1/verify", { type: "email", email: String(email || "").trim().toLowerCase(), token: String(code || "").replace(/\D/g, "") })
      .then(function (r) {
        if (!r.ok || !r.j || !r.j.access_token) throw r.status >= 500 ? "server" : "auth";
        keep(r.j);
        return session();
      });
  }

  function submitFeedback(body) {
    return authed("POST", "/rest/v1/rpc/submit_feedback", body);
  }
  window.PG = {session, sendCode, verify, submitFeedback};
})();
