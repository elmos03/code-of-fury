// Code of Fury - start-up. (c) All rights reserved - Eli Amos
// Loads the game from this folder. If an update was installed from inside the game, its files are used instead;
// if an updated version fails to start twice, the original one comes back by itself.
(function () {
  'use strict';
  var C = window.__COF = { files: window.__COF_FILES || {}, patch: null, db: null }, wait = {};
  window.__COF_PUT = function (n, s) { var w = wait[n]; delete wait[n]; if (w) w.ok(s); };
  function script(src) { return new Promise(function (ok, no) { var e = document.createElement('script'); e.src = src; e.onload = function () { e.remove(); ok(); }; e.onerror = function () { e.remove(); no(new Error('missing ' + src)); }; document.head.appendChild(e); }); }
  function openDb() { return new Promise(function (ok) { var r; try { r = indexedDB.open('code-of-fury', 1); } catch (e) { return ok(null); } r.onupgradeneeded = function () { r.result.createObjectStore('kv'); }; r.onerror = r.onblocked = function () { ok(null); }; r.onsuccess = function () {
    var d = r.result; function tx(mode, f) { return new Promise(function (y, n) { var t = d.transaction('kv', mode), q = f(t.objectStore('kv')); t.oncomplete = function () { y(q && q.result); }; t.onerror = t.onabort = function () { n(t.error || new Error('db')); }; }); }
    ok({ get: function (k) { return tx('readonly', function (s) { return s.get(k); }); }, put: function (k, v) { return tx('readwrite', function (s) { return s.put(v, k); }); }, clear: function () { return tx('readwrite', function (s) { return s.clear(); }); },
      sweep: function (keep) { return tx('readwrite', function (s) { var q = s.openKeyCursor(); q.onsuccess = function () { var c = q.result; if (!c) return; if (String(c.key).slice(0, 2) === 'f:' && !keep.has(c.key)) s.delete(c.key); c.continue(); }; }); } });
  }; }); }
  function b64(ab) { var u = new Uint8Array(ab), o = ''; if (u.toBase64) return u.toBase64(); for (var i = 0; i < u.length; i += 32768) o += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(o); }
  window.__COF_LOAD = async function (path) {
    var n = 'assets/' + path, f = C.patch && C.patch.files[n]; if (f) { var ab = await C.db.get('f:' + f.v + ':' + n); if (ab) return b64(ab); }
    return new Promise(function (ok, no) { wait[path] = { ok: ok }; script('data/' + path.replace(/\//g, '__') + '.js').then(function () { if (wait[path]) { delete wait[path]; no(new Error('bad ' + path)); } }, no); });
  };
  // the program version reads its files directly; only files that an update replaced come from the store
  if (location.protocol === 'cof:') { delete window.__COF_LOAD; window.__COF_GET = async function (path) { var n = 'assets/' + path, f = C.patch && C.patch.files[n]; return f ? await C.db.get('f:' + f.v + ':' + n) || null : null; }; }
  function tries(v) { try { if (v === undefined) return +localStorage.getItem('cof-tries') || 0; if (v) localStorage.setItem('cof-tries', v); else localStorage.removeItem('cof-tries'); } catch (e) { } return 0; }
  window.__COF_OK = function () { tries(0); };
  window.__COF_FAIL = function () { if (C.patch) { C.db.clear().then(function () { tries(0); location.reload(); }); } };
  (async function () {
    C.db = await openDb(); try { C.patch = C.db && await C.db.get('patch') || null; } catch (e) { C.patch = null; }
    if (C.patch && (tries() >= 2 || older(C.patch.version, window.__COF_VERSION))) { try { await C.db.clear(); } catch (e) { } C.patch = null; tries(0); }
    if (C.patch) { tries(tries() + 1); var a = C.patch.files['app.js']; if (a) { var ab = await C.db.get('f:' + a.v + ':app.js'); if (ab) { await script(URL.createObjectURL(new Blob([ab], { type: 'text/javascript' }))); return; } } }
    await script('app.js');
  })().catch(function (e) { console.error(e); var p = document.querySelector('#boot p'); if (p) p.textContent = 'קובץ של המשחק חסר. צריך להתקין אותו מחדש. / A game file is missing. Please install it again.'; });
  function older(a, b) { a = String(a).split('.'); b = String(b || '0').split('.'); for (var i = 0; i < 3; i++) if (+a[i] !== +b[i]) return +a[i] < +b[i]; return true; }
})();
