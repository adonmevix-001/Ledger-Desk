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

    function appError(code, message) { var e = new Error(message); e.code = code; return e; }
    function roundMoney(n) { return Math.round((Number(n) + Number.EPSILON) * 100) / 100; }
    function reservationKey(companyId, type, number) {
      return String(companyId) + '_' + String(type) + '_' + encodeURIComponent(String(number).trim().toLowerCase()).replace(/%/g, '_');
    }
    function reserveNumber(args) {
      args = args || {};
      var companyId = String(args.companyId || ''), type = String(args.type || '');
      var prefix = String(args.prefix || ''), minimum = Math.max(0, Number(args.minimum) || 0);
      var requested = String(args.requested || '').trim(), excludeId = String(args.excludeId || '');
      if (!companyId || !type) return Promise.reject(appError('invalid-number-request', 'Missing company or document type.'));
      data.sequences = data.sequences || {};
      data.numberReservations = data.numberReservations || {};
      function duplicate(number) {
        var lock = data.numberReservations[reservationKey(companyId, type, number)];
        var exists = Object.keys(data.docs || {}).some(function (id) {
          var d = data.docs[id];
          return id !== excludeId && d.companyId === companyId && d.type === type &&
            String(d.number || '').trim().toLowerCase() === number.toLowerCase();
        });
        return exists || !!lock;
      }
      var number = requested;
      if (!number) {
        var seqKey = companyId + '_' + type;
        var current = Math.max(minimum, Number((data.sequences[seqKey] || {}).value) || 0);
        var attempts = 0;
        do {
          current += 1;
          number = prefix + String(current).padStart(4, '0');
          attempts += 1;
        } while (duplicate(number) && attempts < 1000);
        if (attempts >= 1000) return Promise.reject(appError('number-sequence-exhausted', 'Could not reserve a document number.'));
        data.sequences[seqKey] = { value: current, companyId: companyId, type: type, updatedAt: Date.now() };
      } else if (duplicate(number)) {
        return Promise.reject(appError('duplicate-number', 'This document number is already in use.'));
      }
      data.numberReservations[reservationKey(companyId, type, number)] = {
        companyId: companyId, type: type, number: number, reservedAt: Date.now(), claimed: false
      };
      save();
      return Promise.resolve(number);
    }
    function numberReservationId(companyId, type, number) { return reservationKey(companyId, type, number); }
    function saveDocument(body, id, payment) {
      var docId = id || rid(), d = clone(body), reservationId = d.numberReservationId;
      var lock = data.numberReservations && data.numberReservations[reservationId];
      if (!lock || lock.claimed || lock.companyId !== d.companyId || lock.type !== d.type || lock.number !== d.number)
        return Promise.reject(appError('invalid-number-reservation', 'This document number is no longer reserved. Please try again.'));
      if (id && !(data.docs && data.docs[id])) return Promise.reject(appError('not-found', 'The document to update no longer exists.'));
      if (payment) {
        var p = clone(payment);
        p.docId = docId; p.docNo = d.number;
        if (roundMoney(p.amount) !== roundMoney(d.total) || roundMoney(d.paid) !== roundMoney(d.total))
          return Promise.reject(appError('invalid-payment', 'The initial payment does not match the document total.'));
        (data.payments = data.payments || {})[rid()] = p;
      }
      lock.claimed = true; lock.documentId = docId; lock.claimedAt = Date.now();
      (data.docs = data.docs || {})[docId] = d;
      save(); notify('docs'); if (payment) notify('payments');
      return Promise.resolve(docId);
    }

    function validateLinkedPayment(d, payment) {
      if (!d || d.companyId !== payment.companyId || d.status === 'draft' || d.status === 'cancelled' || d.type === 'quotation')
        throw appError('invalid-payment-document', 'That document cannot receive a payment.');
      var amount = roundMoney(payment.amount), paid = roundMoney(d.paid || 0), total = roundMoney(d.total || 0);
      var expected = d.type === 'purchase' ? 'out' : 'in';
      if (payment.dir !== expected) throw appError('payment-direction-mismatch', 'Choose the correct payment direction for this document.');
      if (!(amount > 0) || amount > roundMoney(total - paid) + 0.001)
        throw appError('payment-exceeds-balance', 'The payment is greater than the outstanding balance.');
      return roundMoney(paid + amount);
    }
    function recordPayment(payment) {
      var id = rid(), p = clone(payment);
      if (p.docId) {
        var d = data.docs && data.docs[p.docId], newPaid;
        try { newPaid = validateLinkedPayment(d, p); } catch (e) { return Promise.reject(e); }
        (data.payments = data.payments || {})[id] = p;
        data.docs[p.docId].paid = newPaid;
        save(); notify('payments'); notify('docs');
      } else {
        (data.payments = data.payments || {})[id] = p;
        save(); notify('payments');
      }
      return Promise.resolve(id);
    }
    function deletePayment(id) {
      var p = data.payments && data.payments[id];
      if (!p) return Promise.resolve(false);
      if (p.docId && data.docs && data.docs[p.docId]) {
        var d = data.docs[p.docId];
        d.paid = Math.max(0, roundMoney(Number(d.paid || 0) - Number(p.amount || 0)));
      }
      delete data.payments[id];
      save(); notify('payments'); notify('docs');
      return Promise.resolve(true);
    }
    function createDocumentWithPayment(body, payment) {
      var docId = rid(), paymentId = rid(), d = clone(body), p = clone(payment);
      d.paid = roundMoney(p.amount);
      p.docId = docId; p.docNo = d.number;
      (data.docs = data.docs || {})[docId] = d;
      (data.payments = data.payments || {})[paymentId] = p;
      save(); notify('docs'); notify('payments');
      return Promise.resolve(docId);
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
      },
      reserveNumber: reserveNumber,
      numberReservationId: numberReservationId,
      saveDocument: saveDocument,
      recordPayment: recordPayment,
      deletePayment: deletePayment,
      createDocumentWithPayment: createDocumentWithPayment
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

    function appError(code, message) { var e = new Error(message); e.code = code; return e; }
    function roundMoney(n) { return Math.round((Number(n) + Number.EPSILON) * 100) / 100; }
    function reservationKey(companyId, type, number) {
      return String(companyId) + '_' + String(type) + '_' + encodeURIComponent(String(number).trim().toLowerCase()).replace(/%/g, '_');
    }
    async function reserveNumber(args) {
      args = args || {};
      var companyId = String(args.companyId || ''), type = String(args.type || '');
      var prefix = String(args.prefix || ''), minimum = Math.max(0, Number(args.minimum) || 0);
      var requested = String(args.requested || '').trim(), excludeId = String(args.excludeId || '');
      if (!companyId || !type) throw appError('invalid-number-request', 'Missing company or document type.');
      var counterRef = F.doc(fs, 'sequences', companyId + '_' + type);
      return F.runTransaction(fs, async function (tx) {
        var counterSnap = await tx.get(counterRef);
        if (requested) {
          var lockRef = F.doc(fs, 'numberReservations', reservationKey(companyId, type, requested));
          var lockSnap = await tx.get(lockRef);
          var q = F.query(F.collection(fs, 'docs'), F.where('number', '==', requested));
          var existing = await tx.get(q);
          if (lockSnap.exists() || existing.docs.some(function (d) {
            var data = d.data();
            return d.id !== excludeId && data.companyId === companyId && data.type === type;
          })) throw appError('duplicate-number', 'This document number is already in use.');
          tx.set(lockRef, { companyId: companyId, type: type, number: requested, reservedAt: Date.now(), claimed: false });
          return requested;
        }
        var current = Math.max(minimum, Number(counterSnap.exists() ? counterSnap.data().value : 0) || 0);
        var chosen = '', chosenLock = null, next = current;
        for (var i = 0; i < 1000; i++) {
          next += 1;
          var candidate = prefix + String(next).padStart(4, '0');
          var candidateLock = F.doc(fs, 'numberReservations', reservationKey(companyId, type, candidate));
          var candidateSnap = await tx.get(candidateLock);
          var candidateQuery = F.query(F.collection(fs, 'docs'), F.where('number', '==', candidate));
          var candidateDocs = await tx.get(candidateQuery);
          var exists = candidateDocs.docs.some(function (d) {
            var data = d.data();
            return data.companyId === companyId && data.type === type;
          });
          if (!candidateSnap.exists() && !exists) { chosen = candidate; chosenLock = candidateLock; break; }
        }
        if (!chosen) throw appError('number-sequence-exhausted', 'Could not reserve a document number.');
        tx.set(counterRef, { value: next, companyId: companyId, type: type, updatedAt: Date.now() });
        tx.set(chosenLock, { companyId: companyId, type: type, number: chosen, reservedAt: Date.now(), claimed: false });
        return chosen;
      }).catch(function (e) { throw wrapErr(e); });
    }
    function numberReservationId(companyId, type, number) { return reservationKey(companyId, type, number); }
    function saveDocument(body, id, payment) {
      var reservationId = body.numberReservationId;
      var lockRef = F.doc(fs, 'numberReservations', reservationId);
      var docRef = id ? F.doc(fs, 'docs', id) : F.doc(F.collection(fs, 'docs'));
      var payRef = payment ? F.doc(F.collection(fs, 'payments')) : null;
      return F.runTransaction(fs, async function (tx) {
        var lockSnap = await tx.get(lockRef);
        var existingSnap = id ? await tx.get(docRef) : null;
        if (!lockSnap.exists() || lockSnap.data().claimed ||
            lockSnap.data().companyId !== body.companyId ||
            lockSnap.data().type !== body.type ||
            lockSnap.data().number !== body.number)
          throw appError('invalid-number-reservation', 'This document number is no longer reserved. Please try again.');
        if (id && (!existingSnap || !existingSnap.exists()))
          throw appError('not-found', 'The document to update no longer exists.');
        if (payment) {
          if (roundMoney(payment.amount) !== roundMoney(body.total) || roundMoney(body.paid) !== roundMoney(body.total))
            throw appError('invalid-payment', 'The initial payment does not match the document total.');
          var nextPayment = Object.assign({}, payment, { docId: docRef.id, docNo: body.number });
          tx.set(payRef, nextPayment);
        }
        tx.update(lockRef, { claimed: true, documentId: docRef.id, claimedAt: Date.now() });
        tx.set(docRef, body);
        return docRef.id;
      }).catch(function (e) { throw wrapErr(e); });
    }

    function validateLinkedPayment(d, payment) {
      if (!d || d.companyId !== payment.companyId || d.status === 'draft' || d.status === 'cancelled' || d.type === 'quotation')
        throw appError('invalid-payment-document', 'That document cannot receive a payment.');
      var amount = roundMoney(payment.amount), paid = roundMoney(d.paid || 0), total = roundMoney(d.total || 0);
      var expected = d.type === 'purchase' ? 'out' : 'in';
      if (payment.dir !== expected) throw appError('payment-direction-mismatch', 'Choose the correct payment direction for this document.');
      if (!(amount > 0) || amount > roundMoney(total - paid) + 0.001)
        throw appError('payment-exceeds-balance', 'The payment is greater than the outstanding balance.');
      return roundMoney(paid + amount);
    }
    function recordPayment(payment) {
      var p = Object.assign({}, payment);
      if (!p.docId) return F.addDoc(F.collection(fs, 'payments'), p)
        .then(function (r) { return r.id; }).catch(function (e) { throw wrapErr(e); });
      var docRef = F.doc(fs, 'docs', p.docId), payRef = F.doc(F.collection(fs, 'payments'));
      return F.runTransaction(fs, async function (tx) {
        var snap = await tx.get(docRef), d = snap.exists() ? snap.data() : null;
        var newPaid = validateLinkedPayment(d, p);
        tx.set(payRef, p);
        tx.update(docRef, { paid: newPaid });
        return payRef.id;
      }).catch(function (e) { throw wrapErr(e); });
    }
    function deletePayment(id) {
      var payRef = F.doc(fs, 'payments', id);
      return F.runTransaction(fs, async function (tx) {
        var paySnap = await tx.get(payRef);
        if (!paySnap.exists()) return false;
        var p = paySnap.data();
        var docRef = p.docId ? F.doc(fs, 'docs', p.docId) : null;
        var docSnap = docRef ? await tx.get(docRef) : null;
        tx.delete(payRef);
        if (docSnap && docSnap.exists()) {
          var d = docSnap.data();
          tx.update(docRef, { paid: Math.max(0, roundMoney(Number(d.paid || 0) - Number(p.amount || 0))) });
        }
        return true;
      }).catch(function (e) { throw wrapErr(e); });
    }
    function createDocumentWithPayment(body, payment) {
      var docRef = F.doc(F.collection(fs, 'docs'));
      var payRef = F.doc(F.collection(fs, 'payments'));
      var doc = Object.assign({}, body, { paid: roundMoney(payment.amount) });
      var p = Object.assign({}, payment, { docId: docRef.id, docNo: body.number });
      var batch = F.writeBatch(fs);
      batch.set(docRef, doc);
      batch.set(payRef, p);
      return batch.commit().then(function () { return docRef.id; }).catch(function (e) { throw wrapErr(e); });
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
      },
      reserveNumber: reserveNumber,
      numberReservationId: numberReservationId,
      saveDocument: saveDocument,
      recordPayment: recordPayment,
      deletePayment: deletePayment,
      createDocumentWithPayment: createDocumentWithPayment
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
