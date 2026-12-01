/*
  LedgerDesk storage layer.
  - Firebase mode: Google sign-in + Cloud Firestore (when config.js has a Firebase apiKey).
  - Local mode: everything is saved in this browser's localStorage (no sign-in, single device).
  Both modes expose the same small API the app uses:
    db.collection(name).onSnapshot(cb, onError) / .add(data) / .doc(id).set|update|delete|get()
*/
(function () {
  'use strict';
  var FIREBASE_VERSION = '12.19.0';
  var COLLECTIONS = ['companies', 'parties', 'docs', 'payments', 'members'];

  function clone(v) { return JSON.parse(JSON.stringify(v)); }

  /* ---------- Local mode ---------- */
  function localConnect() {
    var KEY = 'ledgerdesk.data.v1';
    var data = {};
    try { data = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { data = {}; }
    var listeners = [];
    function save() {
      try { localStorage.setItem(KEY, JSON.stringify(data)); }
      catch (e) { throw { code: 'quota-exceeded', message: 'Browser storage is full' }; }
    }
    function snap(col) {
      var docs = Object.keys(data[col] || {}).map(function (id) {
        var d = data[col][id];
        return { id: id, data: function () { return clone(d); } };
      });
      return { docs: docs, size: docs.length, empty: !docs.length, metadata: { fromCache: false } };
    }
    function notify(col) {
      listeners.filter(function (l) { return l.col === col; })
        .forEach(function (l) { setTimeout(function () { l.cb(snap(col)); }, 0); });
    }
    window.addEventListener('storage', function (e) {
      if (e.key !== KEY) return;
      try { data = JSON.parse(e.newValue || '{}') || {}; } catch (x) { data = {}; }
      COLLECTIONS.forEach(notify);
    });
    function rid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
    function docRef(col, id) {
      return {
        id: id,
        set: function (d) { return new Promise(function (res) { (data[col] = data[col] || {})[id] = clone(d); save(); notify(col); res(); }); },
        update: function (d) {
          return new Promise(function (res, rej) {
            if (!data[col] || !data[col][id]) return rej({ code: 'not-found' });
            Object.assign(data[col][id], clone(d)); save(); notify(col); res();
          });
        },
        delete: function () { return new Promise(function (res) { if (data[col]) delete data[col][id]; save(); notify(col); res(); }); },
        get: function () { var d = data[col] && data[col][id]; return Promise.resolve({ exists: !!d, data: function () { return d ? clone(d) : undefined; } }); }
      };
    }
    var db = {
      collection: function (col) {
        return {
          onSnapshot: function (cb) {
            var l = { col: col, cb: cb }; listeners.push(l);
            setTimeout(function () { cb(snap(col)); }, 0);
            return function () { var i = listeners.indexOf(l); if (i >= 0) listeners.splice(i, 1); };
          },
          add: function (d) { var id = rid(); return docRef(col, id).set(d).then(function () { return { id: id }; }); },
          doc: function (id) { return docRef(col, id || rid()); }
        };
      }
    };
    return Promise.resolve({
      mode: 'local',
      db: db,
      onUser: function (cb) { setTimeout(function () { cb({ local: true, uid: 'local', email: '', name: 'You' }); }, 0); return function () {}; },
      signIn: function () { return Promise.resolve(); },
      signOut: function () { return Promise.resolve(); },
      importAll: function (obj) {
        if (!obj || typeof obj !== 'object') throw new Error('Not a backup');
        data = obj; save(); COLLECTIONS.forEach(notify);
      }
    });
  }

  /* ---------- Firebase mode ---------- */
  async function firebaseConnect(fbConfig) {
    var base = 'https://www.gstatic.com/firebasejs/' + FIREBASE_VERSION + '/';
    var mods = await Promise.all([
      import(base + 'firebase-app.js'),
      import(base + 'firebase-auth.js'),
      import(base + 'firebase-firestore.js')
    ]);
    var App = mods[0], A = mods[1], F = mods[2];
    var app = App.initializeApp(fbConfig);
    var auth = A.getAuth(app);
    var fs;
    try {
      fs = F.initializeFirestore(app, {
        ignoreUndefinedProperties: true,
        localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() })
      });
    } catch (e) {
      fs = F.initializeFirestore(app, { ignoreUndefinedProperties: true });
    }
    function wrapErr(e) { return { code: (e && e.code) || 'unavailable', message: (e && e.message) || '' }; }
    function wrapSnap(s) {
      return {
        docs: s.docs.map(function (d) { return { id: d.id, data: function () { return d.data(); } }; }),
        size: s.size, empty: s.empty,
        metadata: { fromCache: s.metadata.fromCache, hasPendingWrites: s.metadata.hasPendingWrites }
      };
    }
    function docRef(col, id) {
      var ref = id ? F.doc(fs, col, id) : F.doc(F.collection(fs, col));
      return {
        id: ref.id,
        set: function (d) { return F.setDoc(ref, d).catch(function (e) { throw wrapErr(e); }); },
        update: function (d) { return F.updateDoc(ref, d).catch(function (e) { throw wrapErr(e); }); },
        delete: function () { return F.deleteDoc(ref).catch(function (e) { throw wrapErr(e); }); },
        get: function () {
          return F.getDoc(ref).then(function (s) { return { exists: s.exists(), data: function () { return s.data(); } }; })
            .catch(function (e) { throw wrapErr(e); });
        }
      };
    }
    var db = {
      collection: function (col) {
        var ref = F.collection(fs, col);
        return {
          onSnapshot: function (cb, onErr) {
            return F.onSnapshot(ref, { includeMetadataChanges: true },
              function (s) { cb(wrapSnap(s)); },
              function (e) { if (onErr) onErr(wrapErr(e)); });
          },
          add: function (d) { return F.addDoc(ref, d).then(function (r) { return { id: r.id }; }).catch(function (e) { throw wrapErr(e); }); },
          doc: function (id) { return docRef(col, id); }
        };
      }
    };
    return {
      mode: 'firebase',
      db: db,
      onUser: function (cb) {
        return A.onAuthStateChanged(auth, function (u) {
          cb(u ? { uid: u.uid, email: String(u.email || '').toLowerCase(), name: u.displayName || u.email || '', verified: !!u.emailVerified } : null);
        });
      },
      signIn: function () {
        var p = new A.GoogleAuthProvider();
        p.setCustomParameters({ prompt: 'select_account' });
        return A.signInWithPopup(auth, p);
      },
      signOut: function () { return A.signOut(auth); }
    };
  }

  window.LedgerStore = {
    connect: function (cfg) {
      var fb = cfg && cfg.firebase;
      if (fb && fb.apiKey && fb.projectId) return firebaseConnect(fb);
      return localConnect();
    }
  };
})();
