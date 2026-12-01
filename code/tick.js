/* FED-13 World Tick client. Version 4.0.0-overhaul, tick spec tick-1.0.
 * Loads after engine.js. Attaches window.FED13.tick.
 * The world tick URL comes ONLY from window.FED13_TICK_URL, set by
 * trusted host code before this file loads. A ?tick=<url> query
 * parameter is NEVER honored: a URL carried in a shared link is
 * attacker-controlled, and register() / submitCommand() POST player
 * data (playerId, displayName, creatures, deck) to that URL, so
 * honoring it would exfiltrate player data to any host named in a
 * link. V53 hardening: the ?tick= source was removed entirely.
 * The host URL must parse as http(s) and must not be a placeholder,
 * or the client stays unconnected. When no URL is set the World Tick
 * screen says plainly that the world tick is not connected yet, and
 * submissions FAIL VISIBLY. Nothing is ever saved to localStorage
 * as if it were shared.
 * Player id: state.tick.playerId, minted once on first World Tick open
 * and stored in the save (fed13_save_v1) under state.tick.playerId.
 * The local wallet is NEVER overwritten from a tick report: the local
 * wallet holds the story bounty (1,000,000 Cr trial reward) while the
 * world ledger tracks its own walletCr per player. Tick reports apply
 * creature XP, levels, bond, and survival resources only. */
(function () {
  var FED13 = window.FED13 || null;
  if (!FED13) { return; }

  /* V53: no ?tick= query source. Only window.FED13_TICK_URL, set by
   * trusted host code before this file loads, is ever used, and only
   * when it parses as a real http(s) URL and is not a placeholder.
   * Anything else leaves the client unconnected, so no fetch ever
   * goes to an untrusted host. The shipped build sets no
   * FED13_TICK_URL, so the client is unconnected by default. */
  function validTickUrl(raw) {
    try {
      var u = String(raw || "").replace(/\/+$/, "");
      if (!u || u.indexOf("PLACEHOLDER") !== -1) { return ""; }
      var parsed = new URL(u);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") { return ""; }
      return u;
    } catch (e) { return ""; }
  }
  var TICK_URL = validTickUrl(window.FED13_TICK_URL);
  var connected = !!TICK_URL;
  var cachedWorld = null;
  var cachedReport = null;
  var registered = false;

  function uuid() {
    var s = "";
    try {
      var a = new Uint8Array(16);
      crypto.getRandomValues(a);
      a[6] = (a[6] & 0x0f) | 0x40;
      a[8] = (a[8] & 0x3f) | 0x80;
      var h = [];
      for (var i = 0; i < 16; i++) { h.push(("0" + a[i].toString(16)).slice(-2)); }
      s = h[0] + h[1] + h[2] + h[3] + "-" + h[4] + h[5] + "-" + h[6] + h[7] + "-" + h[8] + h[9] + "-" + h[10] + h[11] + h[12] + h[13] + h[14] + h[15];
    } catch (e) {
      s = "p-" + Date.now().toString(36) + "-" + Math.floor(Math.random() * 1e9).toString(36);
    }
    return s;
  }
  function ensureTick() {
    var st = FED13.state;
    if (!st) { return null; }
    if (!st.tick || typeof st.tick !== "object") {
      st.tick = { worldDay: 1, lastTickAt: "", nextTickAt: 0, lastReport: [], playerId: "",
        submitted: [], resources: { food: 5, water: 5, wood: 0, stone: 0, hunger: 80, thirst: 80, stamina: 100, weakened: false },
        lastAppliedDay: 0 };
    }
    if (!st.tick.resources) {
      st.tick.resources = { food: 5, water: 5, wood: 0, stone: 0, hunger: 80, thirst: 80, stamina: 100, weakened: false };
    }
    if (!Array.isArray(st.tick.submitted)) { st.tick.submitted = []; }
    if (!Array.isArray(st.tick.lastReport)) { st.tick.lastReport = []; }
    return st.tick;
  }
  function ensurePlayerId() {
    var t = ensureTick();
    if (!t) { return ""; }
    if (!t.playerId) {
      t.playerId = "p_" + uuid();
      try { FED13.saveGame(); } catch (e) {}
    }
    return t.playerId;
  }
  function localCreatureId(p, i) {
    if (p && p._bankId) { return String(p._bankId); }
    return "party-" + i;
  }
  var SPECIES_BASE_HP = { Whelp: 22, Puk: 20, Mandragora: 24 };
  var SPECIES_TYPE = { Whelp: 'Fire', Puk: 'Flying and Dragon', Mandragora: 'Grass' };
  function collectCreatures() {
    var out = [];
    var seen = {};
    var st = FED13.state;
    /* Bank migration first: it gives every party Wildlife its stable
     * bank id (_bankId), so the party loop and the roster loop below
     * record one creature each, never two copies of the same one. */
    try {
      if (FED13.monsterBank && FED13.monsterBank.ensure) { FED13.monsterBank.ensure(); }
    } catch (e) {}
    var party = (st && st.party) || [];
    for (var i = 0; i < party.length; i++) {
      var p = party[i];
      if (!p) { continue; }
      var id = localCreatureId(p, i);
      if (seen[id]) { continue; }
      seen[id] = true;
      /* World ledger scale (spec): baseHp/maxHp/hp from the species
       * table, not the local hatch HP. The local save keeps its own HP. */
      var bhp = SPECIES_BASE_HP[p.name] || (p.maxHp || 12);
      out.push({ creatureId: id, species: p.name || "Wildlife", kind: p.kind || "Wildlife",
        level: p.level || 1, xp: p.xp || 0, hp: bhp,
        maxHp: bhp, bond: p.bond || 1, baseHp: bhp,
        type: p.type || SPECIES_TYPE[p.name] || "", moves: p.moves || [] });
    }
    try {
      var bank = FED13.monsterBank && FED13.monsterBank.ensure ? FED13.monsterBank.ensure() : null;
      if (bank && bank.roster) {
        for (var j = 0; j < bank.roster.length; j++) {
          var w = bank.roster[j];
          if (!w || seen[w.id]) { continue; }
          seen[w.id] = true;
          var bhp2 = SPECIES_BASE_HP[w.name] || (w.maxHp || 12);
          out.push({ creatureId: String(w.id), species: w.name || "Wildlife", kind: "Wildlife",
            level: w.level || 1, xp: w.xp || 0, hp: bhp2,
            maxHp: bhp2, bond: 1, baseHp: bhp2, type: w.type || SPECIES_TYPE[w.name] || "", moves: [] });
        }
      }
    } catch (e) {}
    return out;
  }
  function deployedIds() {
    try {
      var bank = FED13.monsterBank && FED13.monsterBank.ensure ? FED13.monsterBank.ensure() : null;
      if (bank && bank.deployedIds) { return bank.deployedIds.slice(); }
    } catch (e) {}
    var party = (FED13.state && FED13.state.party) || [];
    var ids = [];
    for (var i = 0; i < party.length; i++) { ids.push(localCreatureId(party[i], i)); }
    return ids;
  }
  function post(path, body) {
    return fetch(TICK_URL + path, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then(function (r) { return r.json(); });
  }
  function get(path) {
    return fetch(TICK_URL + path).then(function (r) { return r.json(); });
  }
  function register() {
    if (!connected) { return Promise.resolve({ ok: false, error: "not_connected" }); }
    if (registered) { return Promise.resolve({ ok: true }); }
    var t = ensureTick();
    var pid = ensurePlayerId();
    var st = FED13.state;
    var tr = (st && st.trainer) || {};
    return post("/register", {
      playerId: pid, displayName: tr.name || "Trainer", class: tr.klass || "",
      creatures: collectCreatures(), deck: deployedIds(),
    }).then(function (j) {
      if (j && j.ok) { registered = true; }
      return j;
    }).catch(function (e) { return { ok: false, error: "network", detail: String(e) }; });
  }
  function getWorld() {
    if (!connected) { return Promise.resolve({ ok: false, error: "not_connected" }); }
    return get("/world").then(function (j) {
      if (j && j.ok) {
        cachedWorld = j.world;
        var t = ensureTick();
        if (t && j.world) { t.worldDay = j.world.worldDay; if (j.world.lastTickAt) { t.lastTickAt = j.world.lastTickAt; } }
      }
      return j;
    }).catch(function (e) { return { ok: false, error: "network", detail: String(e) }; });
  }
  function getReport() {
    if (!connected) { return Promise.resolve({ ok: false, error: "not_connected" }); }
    return get("/report").then(function (j) {
      if (j && j.ok) { cachedReport = j.report; }
      return j;
    }).catch(function (e) { return { ok: false, error: "network", detail: String(e) }; });
  }
  function submitCommand(type, payload) {
    if (!connected) {
      return Promise.resolve({ ok: false, error: "not_connected",
        detail: "The world tick is not connected yet. Nothing was sent." });
    }
    return register().then(function (reg) {
      if (!reg || !reg.ok) { return { ok: false, error: (reg && reg.error) || "register_failed", detail: "Registration failed. Nothing was sent." }; }
      var t = ensureTick();
      var pid = ensurePlayerId();
      var worldDay = (cachedWorld && cachedWorld.worldDay) || (t && t.worldDay) || 1;
      var cmd = { commandId: uuid(), playerId: pid, type: type, worldDay: worldDay,
        submittedAt: new Date().toISOString(), payload: payload };
      return post("/commands", cmd).then(function (j) {
        if (j && j.ok && t) {
          t.submitted.push({ commandId: cmd.commandId, type: type, worldDay: worldDay, late: !!j.late });
          try { FED13.saveGame(); } catch (e) {}
        }
        return j;
      });
    }).catch(function (e) { return { ok: false, error: "network", detail: String(e) }; });
  }
  function applyReport(report) {
    if (!report || !report.perPlayer) { return false; }
    var t = ensureTick();
    if (!t) { return false; }
    if (t.lastAppliedDay >= report.worldDay) { return false; }
    var pp = report.perPlayer[t.playerId];
    if (!pp) { return false; }
    var st = FED13.state;
    var byId = {};
    var party = st.party || [];
    for (var i = 0; i < party.length; i++) { byId[localCreatureId(party[i], i)] = party[i]; }
    try {
      var bank = FED13.monsterBank && FED13.monsterBank.ensure ? FED13.monsterBank.ensure() : null;
      if (bank && bank.roster) {
        /* Party wins: the roster copy can be stale (it keeps the level
         * from migration day), the party entry is the live one. */
        for (var j = 0; j < bank.roster.length; j++) {
          if (!byId[String(bank.roster[j].id)]) { byId[String(bank.roster[j].id)] = bank.roster[j]; }
        }
      }
    } catch (e) {}
    (pp.xp || []).forEach(function (x) {
      var c = byId[x.creatureId];
      if (!c) { return; }
      if (typeof x.levelAfter === "number") { c.level = x.levelAfter; }
      if (typeof x.bondAfter === "number") { c.bond = x.bondAfter; }
    });
    /* Full creature sync from the world record when it is available:
     * the report carries gains, not XP remainders, so a helper or an
     * event can leave local xp behind the world record. refresh()
     * passes the world in, and the world record wins for tick fields. */
    var wp = report._world && report._world.players ? report._world.players[t.playerId] : null;
    if (wp && wp.creatures) {
      Object.keys(wp.creatures).forEach(function (cid) {
        var wc = wp.creatures[cid];
        var lc = byId[cid];
        if (!lc || !wc) { return; }
        /* Level, XP and bond only. HP stays game-scale locally; the
         * world ledger tracks HP on the species baseHp scale. */
        lc.level = wc.level; lc.xp = wc.xp;
        if (wc.bond != null) { lc.bond = wc.bond; }
      });
    }
    var r = pp.resources || {};
    t.resources = { food: r.foodAfter != null ? r.foodAfter : t.resources.food,
      water: r.waterAfter != null ? r.waterAfter : t.resources.water,
      wood: r.woodAfter != null ? r.woodAfter : t.resources.wood,
      stone: r.stoneAfter != null ? r.stoneAfter : t.resources.stone,
      hunger: pp.survival ? pp.survival.hungerAfter : t.resources.hunger,
      thirst: pp.survival ? pp.survival.thirstAfter : t.resources.thirst,
      stamina: 100, weakened: pp.survival ? !!pp.survival.weakened : t.resources.weakened };
    t.lastReport = (pp.headlines || []).slice();
    t.worldDay = report.worldSummary ? report.worldSummary.newWorldDay : t.worldDay;
    t.lastTickAt = report.resolvedAt || t.lastTickAt;
    t.lastAppliedDay = report.worldDay;
    try { FED13.saveGame(); } catch (e) {}
    return true;
  }
  function refresh() {
    if (!connected) { return Promise.resolve({ ok: false, error: "not_connected" }); }
    return getWorld().then(function () { return getReport(); }).then(function (j) {
      if (j && j.ok && j.report) { j.report._world = cachedWorld; applyReport(j.report); }
      return j;
    });
  }
  /* Next 03:00 America/New_York, as a countdown label. */
  function tzOffsetMs(date) {
    try {
      var parts = {};
      new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour12: false,
        year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
        .formatToParts(date).forEach(function (p) { parts[p.type] = p.value; });
      var asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, (+parts.hour) % 24, +parts.minute, +parts.second);
      return asUtc - date.getTime();
    } catch (e) { return -5 * 3600 * 1000; }
  }
  function nextTickMs(nowMs) {
    var now = new Date(nowMs);
    var parts = {};
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour12: false,
        year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
        .formatToParts(now).forEach(function (p) { parts[p.type] = p.value; });
    } catch (e) { return nowMs + 3600 * 1000; }
    var h = (+parts.hour) % 24;
    var y = +parts.year, mo = +parts.month, d = +parts.day;
    if (h >= 3) {
      var nd = new Date(Date.UTC(y, mo - 1, d + 1));
      y = nd.getUTCFullYear(); mo = nd.getUTCMonth() + 1; d = nd.getUTCDate();
    }
    var guess = Date.UTC(y, mo - 1, d, 3, 0, 0);
    return guess - tzOffsetMs(new Date(guess));
  }
  function nextTickLabel() {
    var ms = nextTickMs(Date.now()) - Date.now();
    if (ms < 0) { ms = 0; }
    var totalMin = Math.floor(ms / 60000);
    var hh = Math.floor(totalMin / 60);
    var mm = totalMin % 60;
    return "Next tick " + (hh < 10 ? "0" + hh : hh) + ":" + (mm < 10 ? "0" + mm : mm);
  }
  FED13.tick = {
    url: TICK_URL,
    connected: connected,
    ensureTick: ensureTick,
    ensurePlayerId: ensurePlayerId,
    collectCreatures: collectCreatures,
    deployedIds: deployedIds,
    register: register,
    getWorld: getWorld,
    getReport: getReport,
    submitCommand: submitCommand,
    applyReport: applyReport,
    refresh: refresh,
    nextTickLabel: nextTickLabel,
    nextTickMs: nextTickMs,
    get cachedWorld() { return cachedWorld; },
    get cachedReport() { return cachedReport; },
  };
})();
