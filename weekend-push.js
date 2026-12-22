// Whazup — notification hebdomadaire « Ton week-end » (envoyée le jeudi par GitHub Actions).
// Lit les utilisateurs ayant activé les notifications (users/{uid}.fcmToken + pushCity),
// compte les sorties du prochain samedi/dimanche dans data/events/<ville>.json et envoie 1 push.
// Variables : FIREBASE_SERVICE_ACCOUNT (secret), DRY_RUN=true|false, ONLY_UID=<uid> (test).
const fs = require("fs");
const path = require("path");

const MIN_EVENTS = 3;
const DRY = String(process.env.DRY_RUN || "true") !== "false";
const ONLY_UID = (process.env.ONLY_UID || "").trim();
const ROOT = process.env.REPO_ROOT || process.cwd();

function pad(n) { return String(n).padStart(2, "0"); }
function iso(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }

// Prochain samedi et dimanche (si on est samedi/dimanche : ce week-end).
function weekendDates(now) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dow = d.getDay(); // 0 dim … 6 sam
  const toSat = dow === 0 ? -1 : 6 - dow;
  const sat = new Date(d); sat.setDate(d.getDate() + toSat);
  const sun = new Date(sat); sun.setDate(sat.getDate() + 1);
  return [iso(sat), iso(sun)];
}

const cityCache = {};
function loadCity(key) {
  if (!/^[a-z0-9-]+$/.test(key)) return [];
  if (cityCache[key]) return cityCache[key];
  const f = path.join(ROOT, "data", "events", key + ".json");
  let arr = [];
  try { arr = JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { arr = []; }
  return (cityCache[key] = Array.isArray(arr) ? arr.filter((e) => !(e && /openagenda\.com\/randodate\//i.test(e.link || ""))) : [] /* annonces en série masquées, comme sur le site */);
}

const CATS_LOW = new Set(["Marché", "Divers"]);
function weekendEvents(key, sat, sun) {
  const seen = new Set();
  return loadCity(key).filter(function (e) {
    if (!e || !e.date || !e.title) return false;
    if (e.date !== sat && e.date !== sun) return false; // seulement ce qui commence ce week-end
    const k = (e.title + "|" + e.date).toLowerCase();
    if (seen.has(k)) return false; seen.add(k); return true;
  });
}
function pickHighlights(evs) {
  const good = evs.filter(function (e) { return !CATS_LOW.has(e.category); });
  const base = good.length >= 2 ? good : evs;
  return base.slice().sort(function (a, b) {
    return (b.photo ? 1 : 0) - (a.photo ? 1 : 0) || String(a.time).localeCompare(String(b.time));
  }).slice(0, 2).map(function (e) { return e.title.length > 40 ? e.title.slice(0, 38) + "…" : e.title; });
}

let CITY_NAMES = {};
try { CITY_NAMES = JSON.parse(fs.readFileSync(path.join(ROOT, "city-names.json"), "utf8")); } catch (e) {}
function cityName(key) { return CITY_NAMES[key] || key.charAt(0).toUpperCase() + key.slice(1); }

function buildMessage(key, now) {
  const [sat, sun] = weekendDates(now);
  const evs = weekendEvents(key, sat, sun);
  if (evs.length < MIN_EVENTS) return null;
  const h = pickHighlights(evs);
  return {
    title: "Ton week-end à " + cityName(key),
    body: evs.length + " sorties ce week-end, dont : " + h.join(" · ") + " 🎉",
  };
}

module.exports = { weekendDates, buildMessage };

async function main() {
  const admin = require("firebase-admin");
  admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
  const db = admin.firestore();
  const now = new Date();
  let q = db.collection("users").where("fcmToken", ">", "");
  const snap = await q.get();
  let sent = 0, skipped = 0, failed = 0, removed = 0;
  // ONLY_UID=latest : cible l'utilisateur dont le jeton a été renouvelé le plus récemment (test)
  let latestId = null;
  if (ONLY_UID.toLowerCase() === "latest") {
    let best = -1;
    snap.docs.forEach(function (d) { const t = Number(d.data().fcmTokenAt || 0); if (t > best) { best = t; latestId = d.id; } });
    console.log("[test] cible : compte au jeton le plus récent (" + (best > 0 ? new Date(best).toISOString() : "?") + ")");
  }
  for (const doc of snap.docs) {
    if (latestId) { if (doc.id !== latestId) continue; }
    else if (ONLY_UID && !doc.id.toLowerCase().startsWith(ONLY_UID.toLowerCase())) continue;
    const u = doc.data();
    const prefs = u.prefs || {};
    const optedOut = u.weekendPush === false || (prefs.reminders && prefs.reminders.weekend === false);
    if (!u.pushCity && prefs.city) u.pushCity = prefs.city; // ville choisie à l'accueil
    if (optedOut) { console.log("[ignoré] " + doc.id.slice(0, 6) + "… : l'utilisateur a refusé le rappel du week-end"); skipped++; continue; }
    if (!u.pushCity) { console.log("[ignoré] " + doc.id.slice(0, 6) + "… : pas encore de ville enregistrée (appli pas rouverte depuis la mise à jour ?) — dernier jeton : " + (u.fcmTokenAt ? new Date(u.fcmTokenAt).toISOString() : "?")); skipped++; continue; }
    const msg = buildMessage(u.pushCity, now);
    if (!msg) { console.log("[ignoré] " + doc.id.slice(0, 6) + "… : ville « " + u.pushCity + " » avec moins de " + MIN_EVENTS + " sorties ce week-end"); skipped++; continue; }
    if (DRY) { console.log("[DRY] " + doc.id.slice(0, 6) + "… →", msg.title, "|", msg.body); sent++; continue; }
    try {
      await admin.messaging().send({
        token: u.fcmToken,
        notification: { title: msg.title, body: msg.body },
        webpush: { fcmOptions: { link: "https://whazup.fr/" } },
      });
      sent++;
    } catch (err) {
      const code = err && err.code || "";
      if (code.indexOf("registration-token-not-registered") >= 0 || code.indexOf("invalid-argument") >= 0) {
        await doc.ref.update({ fcmToken: admin.firestore.FieldValue.delete() }); removed++;
      } else { failed++; console.error("Échec", doc.id.slice(0, 6), code); }
    }
  }
  console.log("Terminé — envoyés:", sent, "ignorés:", skipped, "échecs:", failed, "jetons périmés retirés:", removed, DRY ? "(TEST à blanc)" : "");
}
if (require.main === module) main().catch(function (e) { console.error(e); process.exit(1); });
