// Komunita – verejné projekty zo Supabase (rovnaké dáta ako okno Komunita v appke). Bez knižníc.
(function () {
  var S = window.SITE || {};
  var $ = function (id) { return document.getElementById(id); };
  var SELECT = "visibility,hidden,id,owner,name,short_desc,description,tags,language,unity_version,status,repo_url,download_url,banner,screenshots,likes,created_at," +
               "author:public_profiles(name,avatar_url,role,github,website)";

  function siteAuthor(author) {
    if (!author) return false;
    const login = String(author.github || '').replace(/^https?:\/\/(www\.)?github\.com\//i,'').replace(/\/$/,'').toLowerCase();
    return !!(S.author && String(author.name || '').trim().toLowerCase() === S.author.toLowerCase()) ||
      !!(login && (S.github || '').toLowerCase() === 'https://github.com/'+login);
  }
  function publicEntry(project) {
    return project.visibility === 'public' && project.hidden === false && !siteAuthor(project.author);
  }
  function api(path) {
    const isProjects = path.startsWith('/rest/v1/public_projects?');
    if (isProjects) path += '&visibility=eq.public';

    return fetch(S.supabaseUrl + path, { headers: { apikey: S.supabaseKey } }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json().then(rows => isProjects ? rows.filter(publicEntry) : rows);
    });
  }
  // PostgREST oreže odpoveď na max-rows (Supabase: 1000) → stránkovať, kým nepríde neúplná strana
  function apiAll(path, page) {
    page = page || 1000;
    var out = [];
    function step(off) {
      return api(path + "&limit=" + page + "&offset=" + off).then(function (rows) {
        out = out.concat(rows);
        return rows.length < page || off > 200000 ? out : step(off + rows.length);
      });
    }
    return step(0);
  }
  function esc(t) { var d = document.createElement("div"); d.textContent = t == null ? "" : String(t); return d.innerHTML; }
  function safeUrl(u) { return /^https?:\/\//i.test(u || "") ? u : ""; }
  function hex(c, fb) { if (!c) return fb; c = c >>> 0; return "#" + [c & 0xFF, (c >>> 8) & 0xFF, (c >>> 16) & 0xFF].map(function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");  }  // appka ukladá ImU32 = 0xAABBGGRR
  function tech(p) { return p.unity_version ? "Unity " + p.unity_version : (p.language || ""); }

  // ---------------------------------------------------------------- hodnosti (rovnaký vzorec a prahy ako v appke – src/social.inl)
  //  XP = projekty*20 + ❤*5 + sledovatelia*10, úroveň = 1 + floor(sqrt(XP/25))
  var RANKS = [
    { l: 1, n: "Newcomer", c: "#9AA4B2", i: "●" }, { l: 3, n: "Apprentice", c: "#7FD4A8", i: "✦" },
    { l: 5, n: "Creator", c: "#8FB8FF", i: "⚡" }, { l: 8, n: "Craftsman", c: "#5ED1D9", i: "⚙" },
    { l: 12, n: "Master", c: "#C9A2FF", i: "◆" }, { l: 17, n: "Grandmaster", c: "#FFB86B", i: "✪" },
    { l: 23, n: "Legend", c: "#FFD95E", i: "★" }
  ];
  function xpOf(s) { return (s.projects || 0) * 20 + (s.likes || 0) * 5 + (s.followers || 0) * 10; }
  function levelOf(xp) { return 1 + Math.floor(Math.sqrt(xp / 25)); }
  function levelXp(l) { return (l - 1) * (l - 1) * 25; }
  function rankIdx(l) { var r = 0; RANKS.forEach(function (k, i) { if (l >= k.l) r = i; }); return r; }
  function rankChip(xp, big) {
    var l = levelOf(xp), k = RANKS[rankIdx(l)];
    return '<span class="rk' + (big ? " big" : "") + '" style="--rk:' + k.c + '" title="Level ' + l + " · " + xp + ' XP"><i aria-hidden="true">' + k.i + "</i>" + k.n + "</span>";
  }
  function blank() { return { projects: 0, likes: 0, followers: 0 }; }
  // štatistiky všetkých autorov z načítaných projektov (+ spoluautori a sledovatelia, ak je na serveri 006_social.sql)
  function statsMap(rows) {
    return Promise.all([
      apiAll("/rest/v1/project_collaborators?select=project_id,user_id&status=eq.accepted&order=project_id,user_id").catch(function () { return []; }),
      apiAll("/rest/v1/follows?select=followee&order=follower,followee").catch(function () { return []; })
    ]).then(function (r) {
      var co = {}, m = {};
      r[0].forEach(function (c) { (co[c.project_id] = co[c.project_id] || []).push(c.user_id); });
      var add = function (u, p) { var s = m[u] || (m[u] = blank()); s.projects++; s.likes += p.likes || 0; };
      rows.forEach(function (p) {
        if (p.owner) add(p.owner, p);
        (co[p.id] || []).forEach(function (u) { if (u !== p.owner) add(u, p); });
      });
      r[1].forEach(function (f) { if (f.followee) (m[f.followee] || (m[f.followee] = blank())).followers++; });
      return m;
    });
  }
  // štatistiky jedného autora (vlastné + spoluautorské verejné projekty, sledovatelia)
  function creatorStats(id) {
    return Promise.all([
      api("/rest/v1/public_projects?select=" + SELECT + "&hidden=eq.false&owner=eq." + id + "&order=created_at.desc"),
      api("/rest/v1/project_collaborators?select=project_id&status=eq.accepted&user_id=eq." + id).catch(function () { return []; }),
      api("/rest/v1/follows?select=follower&followee=eq." + id).catch(function () { return []; })
    ]).then(function (r) {
      var own = r[0], ids = r[1].map(function (x) { return x.project_id; }).filter(function (x) { return /^[0-9a-f-]{36}$/i.test(x); });
      var more = ids.length ? api("/rest/v1/public_projects?select=" + SELECT + "&hidden=eq.false&id=in.(" + ids.join(",") + ")").catch(function () { return []; }) : Promise.resolve([]);
      return more.then(function (cop) {
        cop = cop.filter(function (p) { return p.owner !== id; });
        var list = own.concat(cop), likes = 0;
        list.forEach(function (p) { likes += p.likes || 0; });
        return { own: own, cop: cop, list: list, projects: list.length, likes: likes, followers: r[2].length };
      });
    });
  }

  // banner: prvý screenshot, inak farby a text bannera z appky
  function cover(p, big) {
    var b = p.banner || {}, shot = (p.screenshots || [])[0];
    if (safeUrl(shot)) return '<div class="cm-cover' + (big ? " big" : "") + '"><img src="' + esc(shot) + '" alt="" loading="lazy"></div>';
    var a = hex(b.colorA, "#5847D9"), c = hex(b.colorB, "#16151A");
    var label = b.text === 1 && b.label ? b.label : (p.name || "").split(/\s+/).map(function (w) { return w[0] || ""; }).join("").slice(0, 3).toUpperCase();
    return '<div class="cm-cover gen' + (big ? " big" : "") + '" style="background:linear-gradient(135deg,' + a + "," + c + ')"><span>' + esc(label) + "</span></div>";
  }

  // ---------------------------------------------------------------- zoznam (explore.html)
  var all = [], tag = new URLSearchParams(location.search).get("tag") || "";
  function renderTags() {
    var n = {};
    all.forEach(function (p) { (p.tags || []).forEach(function (t) { n[t] = (n[t] || 0) + 1; }); });
    var top = Object.keys(n).sort(function (a, b) { return n[b] - n[a]; }).slice(0, 14);
    if (tag && top.indexOf(tag) < 0) top.unshift(tag);
    $("tags").innerHTML = top.map(function (t) { return '<button type="button" data-tag="' + esc(t) + '"' + (t === tag ? ' class="on"' : "") + ">#" + esc(t) + "</button>"; }).join("");
    $("tags").querySelectorAll("button").forEach(function (b) {
      b.addEventListener("click", function () {
        tag = tag === b.getAttribute("data-tag") ? "" : b.getAttribute("data-tag");
        history.replaceState(null, "", tag ? "?tag=" + encodeURIComponent(tag) : location.pathname);
        renderTags(); renderList();
      });
    });
  }
  function renderList() {
    var q = ($("q").value || "").toLowerCase().trim(), lang = $("lang").value, sort = $("sort").value;
    var weekAgo = new Date(Date.now() - 7 * 864e5).toISOString();
    var list = all.filter(function (p) {
      if (lang && (p.unity_version ? "Unity" : p.language) !== lang) return false;
      if (tag && (p.tags || []).indexOf(tag) < 0) return false;
      if (sort === "week" && (p.created_at || "") < weekAgo) return false;
      if (!q) return true;
      var hay = [p.name, p.short_desc, p.language, (p.author || {}).name].concat(p.tags || []).join(" ").toLowerCase();
      return hay.indexOf(q) >= 0;
    });
    if (sort !== "new") list.sort(function (a, b) { return b.likes - a.likes; });
    $("count").textContent = list.length + (list.length === 1 ? " project" : " projects");
    $("grid").innerHTML = list.length ? list.map(function (p) {
      return '<a class="cm-card" href="p.html?id=' + encodeURIComponent(p.id) + '">' + cover(p) +
        '<div class="cm-body"><b>' + esc(p.name) + "</b><p>" + esc(p.short_desc) + "</p>" +
        '<div class="cm-meta">' + (tech(p) ? '<span class="cm-pill">' + esc(tech(p)) + "</span>" : "") +
        "<span>" + esc((p.author || {}).name || "") + '</span><span class="cm-like">♥ ' + (p.likes || 0) + "</span></div></div></a>";
    }).join("") : '<p class="cm-empty">' + (all.length ? "Nothing found." : "No public projects yet – be the first: publish yours from the app (project ⋯ → Publish to Community).") + "</p>";
  }

  function initList() {
    ["q", "lang", "sort"].forEach(function (id) { $(id).addEventListener(id === "q" ? "input" : "change", renderList); });
    api("/rest/v1/public_projects?select=" + SELECT + "&hidden=eq.false&order=created_at.desc&limit=300").then(function (rows) {
      all = rows;
      var langs = {};
      rows.forEach(function (p) { var l = p.unity_version ? "Unity" : p.language; if (l) langs[l] = 1; });
      Object.keys(langs).sort().forEach(function (l) { var o = document.createElement("option"); o.value = l; o.textContent = l; $("lang").appendChild(o); });
      renderTags();
      renderList();
    }).catch(function () { $("grid").innerHTML = '<p class="cm-empty">Couldn\'t load projects. Try again later.</p>'; });
  }

  // ---------------------------------------------------------------- detail (p.html)
  function initDetail() {
    var id = new URLSearchParams(location.search).get("id") || "";
    if (!/^[0-9a-f-]{36}$/i.test(id)) { $("detail").innerHTML = '<p class="cm-empty">Project not found.</p>'; return; }
    api("/rest/v1/public_projects?select=" + SELECT + "&hidden=eq.false&id=eq." + id).then(function (rows) {
      var p = rows[0];
      if (!p) { $("detail").innerHTML = '<p class="cm-empty">This project isn\'t public (anymore).</p>'; return; }
      document.title = p.name + " — Neural Community";
      var a = p.author || {};
      var links = "";
      if (safeUrl(p.repo_url)) links += '<a class="btn btn-ink" href="' + esc(p.repo_url) + '" target="_blank" rel="noopener">View the code ↗</a>';
      if (safeUrl(p.download_url)) links += '<a class="btn btn-line" href="' + esc(p.download_url) + '" target="_blank" rel="noopener">Download ↓</a>';
      var shots = (p.screenshots || []).filter(safeUrl).map(function (s) { return '<img src="' + esc(s) + '" alt="Screenshot" loading="lazy" data-zoom>'; }).join("");
      $("detail").innerHTML = cover(p, true) +
        '<h1 class="cm-title">' + esc(p.name) + "</h1>" +
        '<a class="cm-author" href="u.html?id=' + encodeURIComponent(p.owner) + '">' + (safeUrl(a.avatar_url) ? '<img src="' + esc(a.avatar_url) + '" alt="">' : "<i>" + esc((a.name || "?")[0]) + "</i>") +
        "<span><b>" + esc(a.name || "Unknown author") + '</b><em class="cm-rk" id="authorRank"></em><small>' + esc(a.role || "") + "</small></span></a>" +
        '<p class="cm-coauth" id="coauth"></p>' +
        (p.short_desc ? '<p class="lede">' + esc(p.short_desc) + "</p>" : "") +
        '<div class="cm-actions">' + links + '<span class="cm-like big">♥ ' + (p.likes || 0) + '</span></div>' +
        (tech(p) || (p.tags || []).length ? '<p class="cm-tags">' + (tech(p) ? '<span class="cm-pill">' + esc(tech(p)) + "</span>" : "") +
          (p.tags || []).map(function (t) { return '<a href="explore.html?tag=' + encodeURIComponent(t) + '">#' + esc(t) + "</a>"; }).join("") + "</p>" : "") +
        (p.description ? '<div class="cm-desc">' + esc(p.description).replace(/\n/g, "<br>") + "</div>" : "") +
        (shots ? '<div class="cm-shots">' + shots + "</div>" : "") +
        '<div class="cm-comments" id="comments"></div>' +
        '<p class="fine">Like it? Give it a ♥ or leave a comment in the app (Community). Something wrong? Report it there too.</p>';
      loadExtras(p.id);
      if (/^[0-9a-f-]{36}$/i.test(p.owner || ""))
        creatorStats(p.owner).then(function (st) { var el = $("authorRank"); if (el) el.innerHTML = rankChip(xpOf(st)); }).catch(function () {});
      document.querySelectorAll("img[data-zoom]").forEach(function (img) {
        img.addEventListener("click", function () { var b = document.querySelector(".lightbox"); b.querySelector("img").src = img.src; b.hidden = false; });
      });
    }).catch(function () { $("detail").innerHTML = '<p class="cm-empty">Couldn\'t load the project. Try again later.</p>'; });
  }

  // profily k zoznamu uid → {uid: profil}
  function people(ids) {
    ids = ids.filter(function (u, i) { return /^[0-9a-f-]{36}$/i.test(u) && ids.indexOf(u) === i; });
    if (!ids.length) return Promise.resolve({});
    return api("/rest/v1/public_profiles?select=user_id,name,avatar_url,role&user_id=in.(" + ids.join(",") + ")").then(function (rows) {
      var m = {};
      rows.forEach(function (r) { m[r.user_id] = r; });
      return m;
    });
  }
  function avatar(pr) { return safeUrl(pr.avatar_url) ? '<img src="' + esc(pr.avatar_url) + '" alt="">' : "<i>" + esc((pr.name || "?")[0]) + "</i>"; }

  // spoluautori a komentáre (supabase/006_social.sql; bez neho sa nič neukáže)
  function loadExtras(pid) {
    Promise.all([
      api("/rest/v1/project_collaborators?select=user_id&status=eq.accepted&project_id=eq." + pid).catch(function () { return []; }),
      api("/rest/v1/comments?select=user_id,body,created_at&project_id=eq." + pid + "&order=created_at&limit=300").catch(function () { return []; })
    ]).then(function (r) {
      var co = r[0], cm = r[1];
      return people(co.map(function (x) { return x.user_id; }).concat(cm.map(function (x) { return x.user_id; }))).then(function (pp) {
        if (co.length) $("coauth").innerHTML = "with " + co.map(function (x) {
          return '<a href="u.html?id=' + encodeURIComponent(x.user_id) + '">' + esc((pp[x.user_id] || {}).name || "co-author") + "</a>";
        }).join(", ");
        $("comments").innerHTML = "<h3>Comments" + (cm.length ? " (" + cm.length + ")" : "") + "</h3>" + (cm.length ? cm.map(function (c) {
          var pr = pp[c.user_id] || {};
          return '<div class="cm-comment">' + avatar(pr) + "<div><b>" + esc(pr.name || "Someone") + "</b><small>" + esc((c.created_at || "").slice(0, 10)) +
            "</small><p>" + esc(c.body) + "</p></div></div>";
        }).join("") : '<p class="cm-empty">No comments yet – be the first in the app.</p>');
      });
    }).catch(function () {});
  }

  // profil autora (u.html?id=…): projekty, sledovatelia, úroveň a odznaky (rovnaký výpočet ako v appke)
  function initProfile() {
    var id = new URLSearchParams(location.search).get("id") || "";
    if (!/^[0-9a-f-]{36}$/i.test(id)) { $("profile").innerHTML = '<p class="cm-empty">Creator not found.</p>'; return; }
    Promise.all([
      api("/rest/v1/public_profiles?select=user_id,name,role,bio,avatar_url,github,website&user_id=eq." + id),
      creatorStats(id)
    ]).then(function (r) {
      var pr = r[0][0], st = r[1];
      if (!pr || siteAuthor(pr)) { $("profile").innerHTML = '<p class="cm-empty">Creator not found.</p>'; return; }
      (function () {
        var list = st.list, cop = st.cop, likes = st.likes, followers = st.followers, unity = false;
        list.forEach(function (p) { unity = unity || !!p.unity_version; });
        var xp = xpOf(st), lvl = levelOf(xp), ri = rankIdx(lvl);
        var next = RANKS[ri + 1], prog = "";
        if (next) {   // ďalšia hodnosť a postup k nej
          var from = levelXp(RANKS[ri].l), to = levelXp(next.l), k = Math.max(0, Math.min(1, (xp - from) / Math.max(1, to - from)));
          prog = '<div class="rk-next"><span class="rk-bar" style="--rk:' + next.c + '"><span style="width:' + Math.round(k * 100) + '%"></span></span>' +
                 "<span>Next rank: <b>" + esc(next.n) + "</b> (level " + next.l + " · " + Math.max(0, to - xp) + " XP to go)</span></div>";
        }
        var badges = ["Level " + lvl];
        if (list.length >= 1) badges.push("First project");
        if (list.length >= 5) badges.push("Creator");
        if (likes >= 10) badges.push("Popular");
        if (likes >= 100) badges.push("Star");
        if (followers >= 10) badges.push("Followed");
        if (unity) badges.push("Unity creator");
        if (cop.length) badges.push("Team player");
        document.title = (pr.name || "Creator") + " — Neural Community";
        var links = (safeUrl(pr.github) ? '<a href="' + esc(pr.github) + '" target="_blank" rel="noopener">GitHub ↗</a> ' : "") +
                    (safeUrl(pr.website) ? '<a href="' + esc(pr.website) + '" target="_blank" rel="noopener">Website ↗</a>' : "");
        $("profile").innerHTML = '<div class="cm-profile">' + (safeUrl(pr.avatar_url) ? '<img class="av" src="' + esc(pr.avatar_url) + '" alt="">' : '<i class="av">' + esc((pr.name || "?")[0]) + "</i>") +
          "<div><h1>" + esc(pr.name || "Unknown creator") + " " + rankChip(xp, true) + "</h1>" + (pr.role ? "<p>" + esc(pr.role) + "</p>" : "") +
          '<p class="stats">' + list.length + " projects · ♥ " + likes + " · " + followers + " followers · " + xp + " XP</p>" +
          '<div class="cm-badges">' + badges.map(function (b, i) { return "<span" + (i ? "" : ' class="lvl"') + ">" + esc(b) + "</span>"; }).join("") + "</div>" + prog +
          (links ? "<p>" + links + "</p>" : "") + "</div></div>" + (pr.bio ? '<p class="cm-desc">' + esc(pr.bio).replace(/\n/g, "<br>") + "</p>" : "");
        $("ugrid").innerHTML = list.length ? list.map(function (p) {
          return '<a class="cm-card" href="p.html?id=' + encodeURIComponent(p.id) + '">' + cover(p) +
            '<div class="cm-body"><b>' + esc(p.name) + "</b><p>" + esc(p.short_desc) + "</p>" +
            '<div class="cm-meta">' + (tech(p) ? '<span class="cm-pill">' + esc(tech(p)) + "</span>" : "") +
            '<span class="cm-like">♥ ' + (p.likes || 0) + "</span></div></div></a>";
        }).join("") : '<p class="cm-empty">No public projects yet.</p>';
      })();
    }).catch(function () { $("profile").innerHTML = "<p class='cm-empty'>Couldn&#39;t load this creator. Try again later.</p>"; });
  }

  // hlavná stránka: 6 najnovších projektov, obnova každú minútu
  function initLive() {
    var load = function () {
      api("/rest/v1/public_projects?select=" + SELECT + "&hidden=eq.false&order=created_at.desc&limit=6").then(function (rows) {
        $("cmLive").innerHTML = rows.length ? rows.map(function (p) {
          return '<a class="cm-card" href="p.html?id=' + encodeURIComponent(p.id) + '">' + cover(p) +
            '<div class="cm-body"><b>' + esc(p.name) + "</b><p>" + esc(p.short_desc) + "</p>" +
            '<div class="cm-meta">' + (tech(p) ? '<span class="cm-pill">' + esc(tech(p)) + "</span>" : "") +
            "<span>" + esc((p.author || {}).name || "") + '</span><span class="cm-like">♥ ' + (p.likes || 0) + "</span></div></div></a>";
        }).join("") : '<p class="cm-empty">No public projects yet – be the first.</p>';
      }).catch(function () { $("cmLive").innerHTML = "<p class='cm-empty'>Couldn&#39;t load the Community right now.</p>"; });
    };
    load();
    setInterval(load, 60000);
  }

  // trendy (trends.html): hot tento týždeň, populárne štítky, top autori
  function card(p) {
    return '<a class="cm-card" href="p.html?id=' + encodeURIComponent(p.id) + '">' + cover(p) +
      '<div class="cm-body"><b>' + esc(p.name) + "</b><p>" + esc(p.short_desc) + "</p>" +
      '<div class="cm-meta">' + (tech(p) ? '<span class="cm-pill">' + esc(tech(p)) + "</span>" : "") +
      "<span>" + esc((p.author || {}).name || "") + '</span><span class="cm-like">♥ ' + (p.likes || 0) + "</span></div></div></a>";
  }
  function initTrends() {
    api("/rest/v1/public_projects?select=" + SELECT + "&hidden=eq.false&order=created_at.desc&limit=300").then(function (rows) {
      var byLikes = function (a, b) { return (b.likes || 0) - (a.likes || 0); };
      var weekAgo = new Date(Date.now() - 7 * 864e5).toISOString();
      var hot = rows.filter(function (p) { return (p.created_at || "") >= weekAgo; }).sort(byLikes).slice(0, 12);
      if (hot.length < 3) { hot = rows.slice().sort(byLikes).slice(0, 12); $("hotTitle").textContent = "Most liked all time"; }
      $("hot").innerHTML = hot.length ? hot.map(card).join("") : '<p class="cm-empty">No public projects yet – be the first: publish yours from the app.</p>';

      var n = {};
      rows.forEach(function (p) { (p.tags || []).forEach(function (t) { n[t] = (n[t] || 0) + 1; }); });
      var tags = Object.keys(n).sort(function (a, b) { return n[b] - n[a]; }).slice(0, 20);
      $("ttags").innerHTML = tags.length ? tags.map(function (t) {
        return '<a href="explore.html?tag=' + encodeURIComponent(t) + '">#' + esc(t) + " <small>" + n[t] + "</small></a>";
      }).join("") : '<p class="cm-empty">No tags yet.</p>';

      var by = {};
      rows.forEach(function (p) {
        if (!p.owner) return;
        var c = by[p.owner] || (by[p.owner] = { id: p.owner, a: p.author || {}, n: 0, likes: 0 });
        c.n++; c.likes += p.likes || 0;
      });
      var top = Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return b.likes - a.likes || b.n - a.n; }).slice(0, 8);
      var drawCreators = function (stats) {
        $("creators").innerHTML = top.length ? top.map(function (c, i) {
          var st = stats[c.id] || { projects: c.n, likes: c.likes, followers: 0 };
          return '<a class="tr-creator" href="u.html?id=' + encodeURIComponent(c.id) + '"><span class="tr-rank">' + (i + 1) + "</span>" + avatar(c.a) +
            "<span><b>" + esc(c.a.name || "Unknown creator") + "</b>" + rankChip(xpOf(st)) + "<small>" + c.n + (c.n === 1 ? " project" : " projects") +
            '</small></span><span class="cm-like">♥ ' + c.likes + "</span></a>";
        }).join("") : '<p class="cm-empty">No creators yet.</p>';
      };
      drawCreators({});
      statsMap(rows).then(function (stats) { drawCreators(stats); initBoards(rows, stats); })
        .catch(function () { initBoards(rows, {}); });
    }).catch(function () {
      ["hot", "ttags", "creators", "lb"].forEach(function (id) { if ($(id)) $(id).innerHTML = "<p class='cm-empty'>Couldn&#39;t load trends. Try again later.</p>"; });
    });
  }

  // ---------------------------------------------------------------- rebríčky (trends.html): tvorcovia a projekty za týždeň / mesiac / celé obdobie
  //  Týždeň a mesiac počíta funkcia leaderboard() zo supabase/007_ranks.sql; kým nie je na serveri, ukáže sa celé obdobie.
  function rpc(name, body) {
    return fetch(S.supabaseUrl + "/rest/v1/rpc/" + name, {
      method: "POST", headers: { apikey: S.supabaseKey, "Content-Type": "application/json" }, body: JSON.stringify(body)
    }).then(function (r) {
      if (r.ok) return r.json();
      return r.text().catch(function () { return ""; }).then(function (t) {
        var e = new Error("HTTP " + r.status);
        e.missing = r.status === 404 || /PGRST202/.test(t);   // funkcia na serveri chýba (nie dočasná chyba)
        throw e;
      });
    });
  }
  function initBoards(rows, stats) {
    if (!$("lb")) return;
    var period = "week", kind = "creators", cache = {};
    var authors = {}, projects = {};
    rows.forEach(function (p) { projects[p.id] = p; if (p.owner && !authors[p.owner]) authors[p.owner] = p.author || {}; });
    var xpFor = function (u) { return xpOf(stats[u] || blank()); };
    // meno a avatar autorov, ktorí nemajú žiadny z načítaných projektov (spoluautori, starší autori z RPC)
    var asked = {};
    function fillAuthors(uids) {
      var need = uids.filter(function (u) { return u && !authors[u] && !asked[u] && /^[0-9a-f-]{36}$/i.test(u); });
      need = need.slice(0, 100);
      if (!need.length) return Promise.resolve(false);
      need.forEach(function (u) { asked[u] = 1; });
      return api("/rest/v1/public_profiles?select=user_id,name,avatar_url,role&user_id=in.(" + need.join(",") + ")").then(function (list) {
        (list || []).forEach(function (pr) { if (pr.user_id) authors[pr.user_id] = pr; });
        return true;
      }).catch(function () { return false; });
    }

    // celé obdobie – z verejných projektov, ktoré stránka už má
    function allTime(k) {
      if (k === "creators")
        return Object.keys(stats).filter(function (u) { return stats[u].projects > 0; }).map(function (u) {
          var st = stats[u];
          return { uid: u, name: (authors[u] || {}).name || "Unknown creator", av: authors[u] || {}, score: xpOf(st), unit: "XP",
                   sub: st.projects + (st.projects === 1 ? " project" : " projects") + " · ♥ " + st.likes + " · " + st.followers + " followers" };
        }).sort(function (a, b) { return b.score - a.score; }).slice(0, 50);
      return rows.filter(function (p) { return (p.likes || 0) > 0 && (!p.visibility || p.visibility === "public"); }).slice()
        .sort(function (a, b) { return (b.likes || 0) - (a.likes || 0); }).slice(0, 50).map(function (p) {
          return { pid: p.id, uid: p.owner, name: p.name, av: p.author || {}, score: p.likes || 0, unit: "♥", sub: (p.author || {}).name || "Unknown creator", p: p };
        });
    }
    function fromRpc(k, list) {
      return list.map(function (r) {
        if (k === "creators" && siteAuthor(authors[r.id] || r)) return null;
        if (k === "creators")
          return { uid: r.id, name: r.name || (authors[r.id] || {}).name, av: authors[r.id] || { name: r.name }, score: r.score, unit: "♥",
                   sub: "♥ " + r.score + " this " + period };
        var p = projects[r.id];
        if (!p || !publicEntry(p)) return null;   // len priatelia sa nikdy neukazujú
        return { pid: r.id, uid: r.owner, name: (p && p.name) || r.name, av: (p && p.author) || authors[r.owner] || {}, score: r.score, unit: "♥",
                 sub: ((p && p.author) || authors[r.owner] || {}).name || "Unknown creator", p: p };
      }).filter(Boolean);
    }
    function href(it) { return it.pid ? "p.html?id=" + encodeURIComponent(it.pid) : "u.html?id=" + encodeURIComponent(it.uid); }
    function face(it) { return it.p ? cover(it.p) : avatar(it.av); }
    function render(items, note) {
      $("lbNote").hidden = !note;
      if (!items.length) {
        $("lb").innerHTML = '<p class="cm-empty">' + (period === "all" || note ? "Nothing here yet – publish a project and give ♥ to the ones you like." : "Nobody got a ♥ in this period yet.") + "</p>";
        return;
      }
      var medal = ["gold", "silver", "bronze"], order = [1, 0, 2];
      var podium = order.map(function (i) {   // prázdne miesto, aby 1. bol vždy v strede
        var it = items[i];
        if (!it) return '<span class="lb-pod" aria-hidden="true"></span>';
        return '<a class="lb-pod ' + medal[i] + (it.pid ? " proj" : "") + '" href="' + href(it) + '"><span class="lb-face">' + face(it) +
          '<span class="lb-medal">' + (i + 1) + "</span></span><b>" + esc(it.name || "Unknown") + "</b>" + (it.uid ? rankChip(xpFor(it.uid)) : "") +
          '<span class="lb-score">' + it.score + " " + it.unit + '</span><span class="lb-step">' + (i + 1) + "</span></a>";
      }).join("");
      var rest = items.slice(3).map(function (it, j) {
        return '<li><a href="' + href(it) + '"><span class="tr-rank">' + (j + 4) + "</span>" + avatar(it.av) +
          "<span><b>" + esc(it.name || "Unknown") + "</b>" + (it.uid ? rankChip(xpFor(it.uid)) : "") + "<small>" + esc(it.sub) + "</small></span>" +
          '<span class="cm-like">' + it.score + " " + it.unit + "</span></a></li>";
      }).join("");
      $("lb").innerHTML = '<div class="lb-podium">' + podium + "</div>" + (rest ? '<ol class="lb-list">' + rest + "</ol>" : "") +
        (kind === "creators" && (period === "all" || note) ? '<p class="fine">XP = projects × 20 + ♥ × 5 + followers × 10.</p>' : "");
    }
    function show() {
      document.querySelectorAll("#lbPeriod button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-p") === period); });
      document.querySelectorAll("#lbKind button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-k") === kind); });
      if (period === "all") return render(allTime(kind), false);
      var key = period + "|" + kind, p = period, k = kind;
      if (cache[key]) return cache[key] === "x" ? render(allTime(k), true) : render(fromRpc(k, cache[key]), false);
      $("lb").innerHTML = '<p class="cm-empty">Loading…</p>';
      rpc("leaderboard", { period: p, kind: k, lim: 50 }).then(function (list) {
        list = Array.isArray(list) ? list : [];
        cache[key] = list;
        return fillAuthors(list.map(function (r) { return k === "creators" ? r.id : r.owner; }));
      }).then(function () { if (period === p && kind === k) show(); }, function (err) {
        if (err && err.missing) { cache[key] = "x"; if (period === p && kind === k) show(); return; }
        // dočasná chyba (sieť, 503…) – nič neukladať, dať možnosť skúsiť znova
        if (period !== p || kind !== k) return;
        $("lbNote").hidden = true;
        $("lb").innerHTML = '<p class="cm-empty">Couldn&#39;t load the leaderboard. <button type="button" class="lb-retry">Try again</button></p>';
        var b = $("lb").querySelector(".lb-retry");
        if (b) b.addEventListener("click", show);
      });
    }
    document.querySelectorAll("#lbPeriod button").forEach(function (b) { b.addEventListener("click", function () { period = b.getAttribute("data-p"); show(); }); });
    document.querySelectorAll("#lbKind button").forEach(function (b) { b.addEventListener("click", function () { kind = b.getAttribute("data-k"); show(); }); });
    show();
    // spoluautori bez vlastného načítaného projektu → dotiahnuť profily a prekresliť
    fillAuthors(Object.keys(stats).filter(function (u) { return stats[u].projects > 0; })).then(function (got) { if (got) show(); });
  }

  if ($("cmLive")) initLive();
  if ($("trends")) initTrends();
  if ($("grid")) initList();
  if ($("detail")) initDetail();
  if ($("profile")) initProfile();
})();
