// ---- notifications push (Firebase Cloud Messaging) ----
// Le SDK Messaging a besoin d'un contexte Firebase dans le service worker pour afficher les
// notifications reçues quand l'appli est en arrière-plan ou fermée. On réutilise ce service
// worker existant plutôt que d'en enregistrer un second (firebase-messaging-sw.js), pour éviter
// deux service workers qui se disputent le même scope.
importScripts("https://www.gstatic.com/firebasejs/10.7.1/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.7.1/firebase-messaging-compat.js");

firebase.initializeApp({
  apiKey: "AIzaSyCBF51BEU354GbcIAcDVoTSwQHrZ7xHCWQ",
  authDomain: "whazup-46bb4.firebaseapp.com",
  projectId: "whazup-46bb4",
  storageBucket: "whazup-46bb4.firebasestorage.app",
  messagingSenderId: "371962234007",
  appId: "1:371962234007:web:037414d1d756c6b66c15d2"
});

try {
  const messaging = firebase.messaging();
  messaging.onBackgroundMessage(function (payload) {
    const n = payload.notification || {};
    self.registration.showNotification(n.title || "Whazup", {
      body: n.body || "",
      icon: "/logo-192.png",
      badge: "/logo-192.png",
    });
  });
} catch (e) {
  console.error("Erreur messagerie push (arrière-plan) :", e);
}

const CACHE_NAME = "whazup-cache-v20";

const FILES_TO_CACHE = [
  "/",
  "/styles.css",
  "/app.js",
  "/logo.svg",
   "/offline.html",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(FILES_TO_CACHE))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME && key !== CODE_CACHE && key !== PHOTOS).map((key) => caches.delete(key)))
    ).then(() => rangerCode())
  );
  self.clients.claim();
});

// ---- code du site : ne retélécharger que ce qui a changé ----
// empreinte.json (écrit par empreinte.js à chaque changement du code) donne l'empreinte du contenu de chaque fichier.
// À l'ouverture, on lit d'abord ce petit fichier (toujours en ligne) : un fichier gardé dans le téléphone avec la MÊME
// empreinte est rendu tout de suite ; sinon il est téléchargé, puis gardé seulement si son contenu correspond bien.
// Le visiteur a donc toujours la dernière version. Sécurité : rien n'est gardé plus de 3 jours sans être relu en ligne.
// Avant : chaque publication d'un robot (environ 60 par jour) faisait tout retélécharger, 1,7 Mo.
const CODE_CACHE = "whazup-code-v1";
const CODE_MAX = 3 * 864e5;
let listeLue = null, listeHeure = 0;

function lireListe(nouvelleVisite) {
  if (listeLue && Date.now() - listeHeure < (nouvelleVisite ? 3000 : 600000)) return listeLue;
  listeHeure = Date.now();
  const enLigne = fetch("/empreinte.json", { cache: "no-cache" }).then((r) => {
    if (!r.ok) return {};   // fichier retiré : tout se recharge comme avant
    const copie = r.clone();
    caches.open(CODE_CACHE).then((c) => c.put("/empreinte.json", copie)).catch(() => {});
    return r.json().then((d) => (d && d.fichiers) || {});
  });
  const gardee = () => caches.match("/empreinte.json", { cacheName: CODE_CACHE }).then((r) => (r ? r.json() : null)).then((d) => d && d.fichiers).catch(() => null);
  // réseau coupé ou très lent (plus de 3 s) : la dernière liste connue
  listeLue = new Promise((ok) => {
    const secours = setTimeout(() => gardee().then((f) => { if (f) ok(f); }), 3000);
    enLigne.then((f) => { clearTimeout(secours); ok(f); }, () => { clearTimeout(secours); gardee().then((f) => ok(f || {})); });
  });
  return listeLue;
}

function nomCode(url) { return url.pathname === "/" ? "index.html" : url.pathname.slice(1); }
function cleCode(nom, empreinte) { return "/" + nom + "?empreinte=" + empreinte; }

async function garderCode(nom, empreinte, reponse) {
  if (!reponse.ok || reponse.redirected) return;
  const contenu = await reponse.arrayBuffer();
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", contenu));
  if (Array.from(h.slice(0, 8), (x) => x.toString(16).padStart(2, "0")).join("") !== empreinte) return;   // publication en cours : pas la bonne version
  const c = await caches.open(CODE_CACHE);
  await c.put(cleCode(nom, empreinte), new Response(contenu, { headers: { "Content-Type": reponse.headers.get("Content-Type") || "", "X-Garde": String(Date.now()) } }));
}

// à l'installation : prépare la visite suivante avec ce que le navigateur vient de télécharger, et jette les anciennes versions
async function rangerCode() {
  try {
    const f = await lireListe(true), c = await caches.open(CODE_CACHE);
    const voulu = new Set(Object.keys(f).map((n) => cleCode(n, f[n])).concat("/empreinte.json"));
    const la = new Set();
    for (const r of await c.keys()) { const u = new URL(r.url), k = u.pathname + u.search; if (voulu.has(k)) la.add(k); else await c.delete(r); }
    const reste = Object.keys(f).filter((n) => !la.has(cleCode(n, f[n])) && n.indexOf("min/villes/"));   // les fiches des villes : gardées seulement une fois demandées (138 fichiers)
    const suite = async () => { while (reste.length) { const n = reste.shift(); try { await garderCode(n, f[n], await fetch(n === "index.html" ? "/" : "/" + n)); } catch (e) {} } };
    await Promise.all([suite(), suite(), suite()]);
  } catch (e) {}
}

// ---- photos hébergées chez nous : une photo déjà vue s'affiche tout de suite ----
// Leur nom vient de leur adresse d'origine et leur contenu ne change pas (photo-cache.js). Avant : chaque publication
// d'un robot les faisait retélécharger. Relues en ligne après 3 jours, 80 au plus dans le téléphone, les plus anciennes partent d'abord.
const PHOTOS = "whazup-photos-v1", PHOTOS_MAX = 80;
async function rendrePhoto(event) {
  const c = await caches.open(PHOTOS), garde = await c.match(event.request.url);
  if (garde && Date.now() - Number(garde.headers.get("X-Garde")) < CODE_MAX) return garde;
  try {
    const r = await fetch(event.request);
    if (!r.ok) return r;   // photo retirée du site : l'ancienne n'est pas remontrée
    const copie = r.clone();
    event.waitUntil(copie.arrayBuffer().then(async (b) => {
      await c.delete(event.request.url);
      await c.put(event.request.url, new Response(b, { headers: { "Content-Type": copie.headers.get("Content-Type") || "", "X-Garde": String(Date.now()) } }));
      const l = await c.keys();
      for (const k of l.slice(0, Math.max(0, l.length - PHOTOS_MAX))) await c.delete(k);
    }).catch(() => {}));
    return r;
  } catch (e) { return garde || (await caches.match(event.request)) || Response.error(); }
}

// Pour tout le reste, "réseau d'abord, cache en secours" :
// on va toujours chercher la dernière version en ligne, et on ne se
// rabat sur le cache que si la requête réseau échoue (hors connexion).
function reseauDabord(event) {
  return fetch(event.request, { cache: "no-cache" })
    .then((response) => {
      const responseClone = response.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(event.request, responseClone));
      return response;
    })
    .catch(() => caches.match(event.request).then((r) => r || (event.request.mode === "navigate" ? caches.match("/offline.html") : Response.error())));
}

async function rendreCode(event, nom) {
  const f = await lireListe(event.request.mode === "navigate"), empreinte = f[nom];
  if (!empreinte) return reseauDabord(event);
  const cle = cleCode(nom, empreinte), garde = await caches.match(cle, { cacheName: CODE_CACHE });
  if (garde && Date.now() - Number(garde.headers.get("X-Garde")) < CODE_MAX) return garde;
  try {
    const r = await fetch(event.request, { cache: "no-cache" });
    if (!r.ok) return garde || r;
    const copie = r.clone();
    event.waitUntil(garderCode(nom, empreinte, copie).catch(() => {}));
    return r;
  } catch (e) {
    if (garde) return garde;
    return reseauDabord(event);
  }
}

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  if (!event.request.url.startsWith(self.location.origin)) return;
  const url = new URL(event.request.url);
  const code = event.request.mode === "navigate" ? url.pathname === "/" || url.pathname === "/index.html"
    : /^\/(min\/)?(nouveau\/|villes\/)?[\w-]+\.(js|css)$|^\/nouveau\/bonhomme\/|^\/polices\/[\w-]+\.woff2$|^\/logo\.svg$/.test(url.pathname);   // tout ce que liste empreinte.js (tests/empreinte.test.js le vérifie)
  event.respondWith(code ? rendreCode(event, nomCode(url)) : /^\/photos-local\/\w+\.webp$|^\/photo-[\w-]+\.jpg$/.test(url.pathname) && event.request.mode !== "navigate" ? rendrePhoto(event) : reseauDabord(event));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if ("focus" in client) return client.focus();
      }
      if (clients.openWindow) return clients.openWindow("/");
    })
  );
});
