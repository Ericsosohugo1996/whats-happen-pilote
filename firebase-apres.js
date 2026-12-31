// firebase-apres.js — les comptes et la base (Firebase, 145 Ko compressés) arrivent après l'affichage de l'accueil (déc. 2026).
// Avant, personne ne voyait une sortie avant leur téléchargement ; et si Firebase était bloqué, l'accueil ne démarrait pas du tout.
//  - app.js reçoit tout de suite « auth » et « db », qui s'utilisent exactement comme avant ;
//  - tant que Firebase n'est pas là, ce qu'on leur demande attend son tour, puis part tel quel, dans l'ordre ;
//  - dès qu'il est là, ils ne font plus que transmettre aux vrais auth et db ;
//  - plus-tard.js charge les fichiers, juste après l'accueil (ou tout de suite pour un lien d'invitation, de souvenir…).
// À placer AVANT app.js. Pour tout annuler : remettre les trois <script> Firebase (app, auth, firestore) dans index.html avant ce fichier.
(function () {
  "use strict";
  var config = null, vrai = null, ok, pret = new Promise(function (r) { ok = r; });

  // ce qui est demandé trop tôt : « db.collection("x").where(…).get() » est rejoué sur la vraie base
  function Attente(p) { this.p = p; }
  function vrais(a) { return Promise.all([].map.call(a, function (x) { return x instanceof Attente ? x.p.then(function (o) { return [o]; }) : [x]; })).then(function (l) { return l.map(function (x) { return x[0]; }); }); }
  function rejouer(p, nom, a) { return vrais(a).then(function (l) { return p.then(function (o) { return [o[nom].apply(o, l)]; }); }); }   // dans un tableau : le résultat peut avoir un « then »
  "collection doc collectionGroup where orderBy limit limitToLast startAt startAfter endAt endBefore".split(" ").forEach(function (nom) {
    Attente.prototype[nom] = function () { return new Attente(rejouer(this.p, nom, arguments).then(function (x) { return x[0]; })); };
  });
  "get set update delete add runTransaction".split(" ").forEach(function (nom) {
    Attente.prototype[nom] = function () { return rejouer(this.p, nom, arguments).then(function (x) { return x[0]; }); };
  });
  function ecouter(p, nom, a) {   // onSnapshot, onAuthStateChanged : rend tout de suite de quoi arrêter d'écouter
    var arrete = false, stop = null;
    p.then(function (o) { if (!arrete) stop = o[nom].apply(o, a); });
    return function () { arrete = true; if (stop) stop(); };
  }
  Attente.prototype.onSnapshot = function () { return ecouter(this.p, "onSnapshot", arguments); };
  Attente.prototype.batch = function () {   // plusieurs écritures ensemble : gardées, puis faites d'un coup
    var p = this.p, l = [], lot = { commit: function () {
      return p.then(function (o) { var b = o.batch(); return l.reduce(function (s, x) { return s.then(function () { return vrais(x[1]).then(function (a) { b[x[0]].apply(b, a); }); }); }, Promise.resolve()).then(function () { return b.commit(); }); });
    } };
    ["set", "update", "delete"].forEach(function (k) { lot[k] = function () { l.push([k, arguments]); return lot; }; });
    return lot;
  };

  function relais(nom, avant) {
    return new Proxy({}, {
      get: function (_, k) {
        if (!vrai) return avant(k);
        var o = vrai[nom], v = o[k]; return typeof v === "function" ? v.bind(o) : v;
      },
      set: function (_, k, v) { if (vrai) vrai[nom][k] = v; else pret.then(function (x) { x[nom][k] = v; }); return true; }
    });
  }
  window.__wzFirebase = function (c) {
    config = c;
    var laBase = new Attente(pret.then(function (x) { return x.db; })), lAuth = pret.then(function (x) { return x.auth; });
    if (window.firebase && firebase.firestore) window.__wzFirebaseLa();   // déjà chargé (anciens <script> remis)
    return {
      auth: relais("auth", function (k) {
        if (k === "currentUser") return null;   // comme avant, tant que la connexion n'est pas reconnue
        if (typeof k !== "string" || k === "then" || k === "languageCode") return undefined;
        if (/^on[A-Z]/.test(k)) return function () { return ecouter(lAuth, k, arguments); };
        return function () { return rejouer(lAuth, k, arguments).then(function (x) { return x[0]; }); };
      }),
      db: relais("db", function (k) { return typeof laBase[k] === "function" && k !== "constructor" ? laBase[k].bind(laBase) : undefined; })
    };
  };
  // appelé par plus-tard.js quand app, auth et firestore sont chargés
  window.__wzFirebaseLa = function () {
    if (vrai || !config || !window.firebase || !firebase.auth || !firebase.firestore) return;
    firebase.initializeApp(config);
    if (window.__wzAvantFirebase) window.__wzAvantFirebase();   // version d'essai : écritures refusées (outils/version-essai.js)
    vrai = { auth: firebase.auth(), db: firebase.firestore() }; ok(vrai);
  };

  // Le téléphone garde parfois une liaison morte avec la base (appli rouverte, changement de réseau) : la lecture reste alors muette, plus de 40 s mesurées.
  // Après 3 s sans réponse, on demande la même chose par un second chemin, neuf ; la première vraie réponse gagne. Lecture seule, avec le compte et les règles habituels.
  //  q : la lecture habituelle ; chemin : « users/<uid> » ; liste : { from, where, orderBy } pour une liste sous ce chemin, rien pour lire la fiche elle-même
  function valeur(v) {
    var k = Object.keys(v)[0], x = v[k];
    if (k === "nullValue") return null;
    if (k === "stringValue" || k === "booleanValue") return x;
    if (k === "integerValue" || k === "doubleValue") return Number(x);
    if (k === "timestampValue") return firebase.firestore.Timestamp.fromDate(new Date(x));
    if (k === "arrayValue") return (x.values || []).map(valeur);
    if (k === "mapValue") return champs(x.fields);
    throw new Error("valeur non prévue : " + k);
  }
  function champs(f) { var o = {}; Object.keys(f || {}).forEach(function (k) { o[k] = valeur(f[k]); }); return o; }
  function fiche(d) { var o = champs(d.fields); return { id: d.name.split("/").pop(), exists: true, data: function () { return o; } }; }
  async function secours(chemin, liste) {
    var jeton = await vrai.auth.currentUser.getIdToken();
    // « omit » : le navigateur ouvre une autre liaison que celle, peut-être morte, de Firebase
    var r = await fetch("https://firestore.googleapis.com/v1/projects/" + config.projectId + "/databases/(default)/documents" + (chemin ? "/" + chemin : "") + (liste ? ":runQuery" : ""), {
      method: liste ? "POST" : "GET", credentials: "omit", cache: "no-store", headers: { Authorization: "Bearer " + jeton }, body: liste ? JSON.stringify({ structuredQuery: liste }) : undefined });
    if (!liste && r.status === 404) return { exists: false, data: function () {}, metadata: { fromCache: false } };
    if (!r.ok) throw new Error("second chemin : " + r.status);
    var j = await r.json();
    if (!liste) { var une = fiche(j); une.metadata = { fromCache: false }; return une; }
    var docs = j.filter(function (x) { return x.document; }).map(function (x) { return fiche(x.document); });
    return { docs: docs, size: docs.length, empty: !docs.length, metadata: { fromCache: false } };
  }
  var muette = 0;   // la liaison vient d'être muette : on n'attend plus 3 s à chaque lecture de la minute qui suit
  window.__wzLire = function (q, chemin, liste) {
    return new Promise(function (oui, non) {
      var fini = false, lance = false, echecs = 0;
      function gagne(s) { fini = true; clearTimeout(tard); oui(s); }
      function perd(e) { if (++echecs === 2 && !fini) { fini = true; non(e); } }
      function second() { if (fini || lance) return; lance = true; clearTimeout(tard); (vrai ? secours(chemin, liste).then(function (s) { if (!fini) muette = Date.now(); return s; }) : Promise.reject(new Error("Firebase pas encore là"))).then(gagne, perd); }
      var tard = setTimeout(second, Date.now() - muette < 60000 ? 300 : 3000);
      q.get().then(function (s) {
        // sans réseau, Firebase répond « de mémoire » : une liste vide, ou seulement ce que le téléphone vient d'écrire. Ce n'est pas une réponse complète.
        if (s.metadata && s.metadata.fromCache) throw new Error("pas de réponse de la base");
        gagne(s);
      }).catch(function (e) { second(); perd(e); });
    });
  };

  // « Me connecter » touché avant que tout soit prêt : le geste est gardé, pas perdu. On attend aussi la session de visiteur sans compte
  // (4 s au plus) : partie en même temps que la connexion, elle pourrait finir après elle et prendre sa place.
  var compte = false;
  pret.then(function () { return Promise.race([window.__authReady, new Promise(function (r) { setTimeout(r, 4000); })]); }).then(function () { compte = true; });
  document.addEventListener("click", function (e) {
    var b = !compte && e.target.closest && e.target.closest("#account-modal button"); if (!b || /close|toggle|show|wz-pw/i.test(b.id + b.className)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    (function voir() { if (compte) b.click(); else setTimeout(voir, 100); })();
  }, true);
})();
