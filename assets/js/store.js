/* Data layer. One API, two back ends:
   - preview mode: localStorage in this browser
   - live mode: Supabase RPC functions (see supabase/schema.sql) */
(function () {
  'use strict';
  var C = window.GMP_CONFIG;
  var LS = 'gmp.v1.';
  var remote = !!(C.supabase && C.supabase.url && C.supabase.anonKey);

  function get(k, d) { try { var v = localStorage.getItem(LS + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function set(k, v) { localStorage.setItem(LS + k, JSON.stringify(v)); }
  function uid(n) {
    var a = new Uint8Array(n || 12); crypto.getRandomValues(a);
    return Array.prototype.map.call(a, function (b) { return (b % 36).toString(36); }).join('');
  }
  function sha(s) {
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)).then(function (buf) {
      return Array.prototype.map.call(new Uint8Array(buf), function (b) { return b.toString(16).padStart(2, '0'); }).join('');
    });
  }
  /* Starting staff code for preview mode, so the code is the same on every
     device. Changing it in Settings saves a new one on that device only. This
     hash is public and a 4-digit code is guessable from it: fine here because
     preview mode holds no shared data. Live mode keeps its code in the database. */
  var START_PIN = { salt: '1cb27c72ac87f47a', hash: '3081c2d52836b2b4e31d5ea48966273cebebf1aba3119bb6bb18c93cd66f5360' };
  function pinRec() { return get('pin', null) || START_PIN; }
  function today() { return new Date().toISOString(); }

  var DEFAULT_SETTINGS = {
    hours: {
      0: { on: true, start: '10:00', end: '17:00' },
      1: { on: true, start: '09:00', end: '18:00' },
      2: { on: true, start: '09:00', end: '18:00' },
      3: { on: true, start: '09:00', end: '18:00' },
      4: { on: true, start: '09:00', end: '18:00' },
      5: { on: true, start: '09:00', end: '18:00' },
      6: { on: true, start: '08:00', end: '20:00' }
    },
    blocked: [],
    leadDays: 2,
    depositPct: 30,
    taxRate: 0,
    quoteValidDays: 14,
    invoiceDueDays: 7,
    payment: 'Venmo, Zelle, cash or check payable to Micah Bathrick. Payment details are sent with your invoice.',
    payLink: ''
  };
  function mergeSettings(s) {
    var o = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
    Object.keys(s || {}).forEach(function (k) { o[k] = s[k]; });
    return o;
  }
  function publicAvailability(settings, jobs) {
    return {
      hours: settings.hours, blocked: settings.blocked || [], leadDays: settings.leadDays,
      booked: jobs.filter(function (j) { return j.status === 'booked' && j.date; }).map(function (j) { return j.date; })
    };
  }
  function newJob(form, seq) {
    var y = new Date().getFullYear();
    return {
      id: uid(14), num: 'GMP-' + y + '-' + String(seq).padStart(3, '0'),
      createdAt: today(), status: 'new',
      client: {
        name: String(form.name || '').slice(0, 120), email: String(form.email || '').slice(0, 160),
        phone: String(form.phone || '').slice(0, 40), pref: form.pref || 'email',
        instagram: String(form.instagram || '').replace(/^@/, '').slice(0, 60)
      },
      service: String(form.service || '').slice(0, 80), date: form.date || '', time: form.time || '',
      location: String(form.location || '').slice(0, 200), budget: String(form.budget || '').slice(0, 60),
      message: String(form.message || '').slice(0, 4000),
      notes: '', log: [{ at: today(), text: 'Inquiry received from website' }],
      quote: null, invoices: [], contract: null
    };
  }

  /* ---------- preview (local) back end ---------- */
  var local = {
    submitInquiry: function (form) {
      var jobs = get('jobs', []); var seq = get('seq', 0) + 1; set('seq', seq);
      var j = newJob(form, seq); jobs.push(j); set('jobs', jobs);
      return Promise.resolve({ num: j.num });
    },
    availability: function () { return Promise.resolve(publicAvailability(mergeSettings(get('settings', {})), get('jobs', []))); },
    pinState: function () { return Promise.resolve(pinRec() ? 'set' : 'unset'); },
    createPin: function (pin) {
      if (pinRec()) return Promise.reject(new Error('A code already exists'));
      var salt = uid(16);
      return sha(salt + pin).then(function (h) { set('pin', { salt: salt, hash: h }); sessionStorage.setItem(LS + 'auth', '1'); return { ok: true }; });
    },
    login: function (pin) {
      var lock = get('lock', { fails: 0, until: 0 });
      if (Date.now() < lock.until) return Promise.resolve({ ok: false, wait: Math.ceil((lock.until - Date.now()) / 1000) });
      var p = pinRec(); if (!p) return Promise.resolve({ ok: false });
      return sha(p.salt + pin).then(function (h) {
        if (h === p.hash) { set('lock', { fails: 0, until: 0 }); sessionStorage.setItem(LS + 'auth', '1'); return { ok: true }; }
        lock.fails++; if (lock.fails >= 5) { lock.until = Date.now() + 5 * 60000; lock.fails = 0; }
        set('lock', lock);
        return { ok: false, wait: lock.until > Date.now() ? 300 : 0 };
      });
    },
    authed: function () { return sessionStorage.getItem(LS + 'auth') === '1'; },
    logout: function () { sessionStorage.removeItem(LS + 'auth'); },
    load: function () { return Promise.resolve({ jobs: get('jobs', []), settings: mergeSettings(get('settings', {})), docs: get('docs', {}) }); },
    saveJob: function (job) {
      var jobs = get('jobs', []); var i = jobs.findIndex(function (j) { return j.id === job.id; });
      if (i < 0) jobs.push(job); else jobs[i] = job; set('jobs', jobs); return Promise.resolve();
    },
    createJob: function (form) {
      var jobs = get('jobs', []); var seq = get('seq', 0) + 1; set('seq', seq);
      var j = newJob(form, seq); j.log = [{ at: today(), text: 'Job added by staff' }]; jobs.push(j); set('jobs', jobs); return Promise.resolve(j);
    },
    deleteJob: function (id) { set('jobs', get('jobs', []).filter(function (j) { return j.id !== id; })); return Promise.resolve(); },
    saveSettings: function (s) { set('settings', s); return Promise.resolve(); },
    changePin: function (oldPin, newPin) {
      var p = pinRec();
      return sha(p.salt + oldPin).then(function (h) {
        if (h !== p.hash) return { ok: false };
        var salt = uid(16); return sha(salt + newPin).then(function (h2) { set('pin', { salt: salt, hash: h2 }); return { ok: true }; });
      });
    },
    putDoc: function (token, payload) { var d = get('docs', {}); d[token] = payload; set('docs', d); return Promise.resolve(); },
    getDoc: function (token) { return Promise.resolve(get('docs', {})[token] || null); },
    signDoc: function (token, sig) {
      var d = get('docs', {}); if (d[token]) { if (!d[token].signature) d[token].signature = sig; set('docs', d); }
      return Promise.resolve({ ok: true });
    },
    exportAll: function () { return { jobs: get('jobs', []), settings: get('settings', {}), docs: get('docs', {}), seq: get('seq', 0) }; },
    importAll: function (o) { set('jobs', o.jobs || []); set('settings', o.settings || {}); set('docs', o.docs || {}); set('seq', o.seq || (o.jobs || []).length); }
  };

  /* ---------- live (Supabase) back end ---------- */
  function rpc(fn, args) {
    return fetch(C.supabase.url.replace(/\/$/, '') + '/rest/v1/rpc/' + fn, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: C.supabase.anonKey, Authorization: 'Bearer ' + C.supabase.anonKey },
      body: JSON.stringify(args || {})
    }).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (body) {
        if (!r.ok) { var e = new Error((body && body.message) || 'Request failed'); e.status = r.status; throw e; }
        return body;
      });
    });
  }
  function tok() { return sessionStorage.getItem(LS + 'tok') || ''; }
  var live = {
    submitInquiry: function (form) { return rpc('gmp_submit', { p: newJob(form, 0) }).then(function (num) { return { num: num }; }); },
    availability: function () { return rpc('gmp_availability').then(function (a) { var s = mergeSettings(a.settings || {}); return { hours: s.hours, blocked: s.blocked, leadDays: s.leadDays, booked: a.booked || [] }; }); },
    pinState: function () { return Promise.resolve('set'); },
    createPin: function () { return Promise.reject(new Error('Set the code in schema.sql')); },
    login: function (pin) { return rpc('gmp_login', { p_pin: pin }).then(function (r) { if (r.ok) sessionStorage.setItem(LS + 'tok', r.token); return r; }); },
    authed: function () { return !!tok(); },
    logout: function () { sessionStorage.removeItem(LS + 'tok'); },
    load: function () {
      return rpc('gmp_load', { p_token: tok() }).then(function (r) { return { jobs: r.jobs || [], settings: mergeSettings(r.settings || {}), docs: r.docs || {} }; })
        .catch(function (e) { if (/session/i.test(e.message)) live.logout(); throw e; });
    },
    saveJob: function (job) { return rpc('gmp_put', { p_token: tok(), p_kind: 'job', p_id: job.id, p_data: job }); },
    createJob: function (form) { var j = newJob(form, 0); j.log = [{ at: today(), text: 'Job added by staff' }]; return rpc('gmp_submit', { p: j }).then(function (num) { j.num = num; return j; }); },
    deleteJob: function (id) { return rpc('gmp_del', { p_token: tok(), p_id: id }); },
    saveSettings: function (s) { return rpc('gmp_put', { p_token: tok(), p_kind: 'settings', p_id: 'settings', p_data: s }); },
    changePin: function (o, n) { return rpc('gmp_set_pin', { p_token: tok(), p_old: o, p_new: n }); },
    putDoc: function (token, payload) { return rpc('gmp_put', { p_token: tok(), p_kind: 'doc', p_id: token, p_data: payload }); },
    getDoc: function (token) { return rpc('gmp_doc_get', { p_id: token }); },
    signDoc: function (token, sig) { return rpc('gmp_doc_sign', { p_id: token, p_sig: sig }); },
    exportAll: null, importAll: null
  };

  /* ---------- helpers shared by pages ---------- */
  function b64url(bytes) { var s = ''; bytes.forEach(function (b) { s += String.fromCharCode(b); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function unb64url(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); var bin = atob(s); var a = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return a; }
  function pipe(bytes, stream) {
    var w = stream.writable.getWriter(); w.write(bytes); w.close();
    return new Response(stream.readable).arrayBuffer().then(function (b) { return new Uint8Array(b); });
  }
  /* Pack a document into a link-safe string so a client can open it without a server. */
  function pack(obj) {
    var raw = new TextEncoder().encode(JSON.stringify(obj));
    if (!window.CompressionStream) return Promise.resolve('j' + b64url(raw));
    return pipe(raw, new CompressionStream('deflate-raw')).then(function (z) { return 'z' + b64url(z); });
  }
  function unpack(str) {
    var kind = str[0], bytes = unb64url(str.slice(1));
    var p = kind === 'z' ? pipe(bytes, new DecompressionStream('deflate-raw')) : Promise.resolve(bytes);
    return p.then(function (b) { return JSON.parse(new TextDecoder().decode(b)); });
  }

  var api = remote ? live : local;
  api.remote = remote; api.uid = uid; api.sha = sha; api.pack = pack; api.unpack = unpack;
  api.DEFAULT_SETTINGS = DEFAULT_SETTINGS;
  window.GMP = window.GMP || {}; window.GMP.store = api;

  /* ---------- small shared formatting helpers ---------- */
  window.GMP.fmt = {
    esc: function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); },
    money: function (n) { return (Number(n) || 0).toLocaleString('en-US', { style: 'currency', currency: 'USD' }); },
    date: function (iso, opt) {
      if (!iso) return '—';
      var d = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(iso + 'T12:00:00') : new Date(iso);
      return d.toLocaleDateString('en-US', opt || { year: 'numeric', month: 'long', day: 'numeric' });
    },
    time: function (t) {
      if (!t) return ''; var p = t.split(':'), h = +p[0];
      return ((h % 12) || 12) + ':' + p[1] + (h < 12 ? ' AM' : ' PM');
    },
    ymd: function (d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  };
})();
