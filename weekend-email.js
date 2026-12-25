// Whazup — email « Ton week-end à <ville> » du jeudi : choisit jusqu'à 4 vraies sorties et fabrique l'email.
// CE FICHIER N'ENVOIE RIEN : il écrit seulement des fichiers à relire. L'envoi est dans weekend-email-envoi.js.
//   node weekend-email.js lyon bordeaux            → apercus-email/lyon.html, lyon.txt…
//   node weekend-email.js --jour=2026-12-24 lyon   → comme si on était ce jour-là
// Les données des robots (data/events/*.json) sont seulement lues. Prix ou horaire inconnu : on l'écrit, on n'invente rien.
const fs = require("fs"), path = require("path");
const { weekendDates } = require("./weekend-push.js");       // mêmes dates que la notification du jeudi
const { browserFilters } = require("./nouvel-an-pages.js");  // mêmes filtres que le site : annulés retirés, doublons réunis
const { image, lecteur } = require("./partage-pages.js");    // même photo que sur la fiche
const { lieu } = require("./recurrence.js");

const SITE = "https://whazup.fr", MAX = 4, MIN = 3, RAYON_KM = 20;
// la rubrique des robots se trompe parfois : une pièce « Famille » à 20 h est souvent une comédie pour adultes, une balade en calèche n'est pas un concert, un atelier n'est pas un spectacle
const PAS_UN_SPECTACLE = /atelier|visite|balade|cal[èe]che|cours\b|initiation|conf[ée]rence|expo|march[ée]\b|loto/i;
// une seule sortie par ambiance ; l'ordre est celui de l'email
const AMBIANCES = [
  { cat: ["Musique", "Festival"], nom: "En musique", sauf: PAS_UN_SPECTACLE },
  { cat: ["Spectacles"], nom: "Au spectacle", sauf: PAS_UN_SPECTACLE },
  { cat: ["Famille"], nom: "En famille", avant: "18:00" },
  { cat: ["Soirée"], nom: "Pour sortir le soir", sauf: /famille|enfant|atelier|visite/i, des: "18:00" },
  { cat: ["Expo", "Exposition"], nom: "Pour les curieux" },
  { cat: ["Sport"], nom: "Côté sport" },
  { cat: ["Marché", "Brocante"], nom: "Pour flâner" }
];
const ECARTER = /\bcomplet\b|sold.?out|recrutement|france travail|don (du |de )?sang|c[ée]libataires|r[ée]serv[ée] aux|stage\b|formation\b|cr[èe]che (?!vivante|de no[ëe]l|proven)|\bafter\b|d[ée]pistage|permanence|conseil municipal/i;
const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"], MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const cle = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const km = (a, b, c, d) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2), y = Math.sin((d - b) * r / 2); return 12742 * Math.asin(Math.sqrt(x * x + Math.cos(a * r) * Math.cos(c * r) * y * y)); };
const jour = (iso) => { const d = new Date(iso + "T12:00:00Z"), n = d.getUTCDate(); return JOURS[d.getUTCDay()] + " " + (n === 1 ? "1er" : n) + " " + MOIS[d.getUTCMonth()]; };
const maj = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const heure = (h) => (/^\d\d:\d\d$/.test(h || "") && h !== "00:00" ? +h.slice(0, 2) + " h" + (h.slice(3) === "00" ? "" : " " + h.slice(3)) : "");
// trop long = souvent coupé par la source : on ne l'affiche pas. Shotgun annonce parfois « Gratuit » une soirée payante
// (vu le 24/12/2026 : Le Sucre, 12 à 16 €) : on ne garde ce mot que si la description de l'organisateur le confirme.
const prixConnu = (e) => {
  const p = String(e.price || "").replace(/\s+/g, " ").replace(/^tarifs?\s*:\s*/i, "").trim();
  if (!/\d|gratuit|libre/i.test(p) || p.length > 45) return "";
  if (/^gratuit$/i.test(p) && /^sg-/.test(e.id)) return /entr[ée]e (est )?(gratuite|libre|offerte)|free entry/i.test(e.description || "") ? "Entrée gratuite, conditions à vérifier" : "";
  return p;
};

function villes() {
  const src = fs.readFileSync("app.js", "utf8"), a = src.indexOf("const CITIES = {"), out = {};
  const re = /^\s*(\w+):\s*\{\s*name:\s*"([^"]+)",\s*lat:\s*(-?[\d.]+),\s*lng:\s*(-?[\d.]+)/gm, bloc = src.slice(a, src.indexOf("\n};", a));
  for (let m; (m = re.exec(bloc));) out[m[1]] = { nom: m[2], lat: +m[3], lng: +m[4] };
  return out;
}
// « Mon spectacle - Théâtre du Lac, Lyon » → « Mon spectacle » : le lieu est déjà écrit dessous
function titre(e, ville) {
  let t = String(e.title).replace(/\s+/g, " ").trim();
  for (let m; (m = t.match(/^(.{4,}) [-–—] ([^-–—]+)$/));) { const mots = cle(m[2]).split(" ").filter((x) => x.length > 2), ou = " " + cle(e.place + " " + ville) + " "; if (!mots.length || !mots.every((x) => ou.includes(" " + x + " "))) break; t = m[1]; }
  return t.length > 80 ? t.slice(0, 80).replace(/\s+\S*$/, "") + "…" : t;
}

function choisir(liste, ville, [sam, dim]) {
  const note = (e) => (image(e) ? 4 : 0) + (prixConnu(e) ? 3 : 0) + (heure(e.time) ? 2 : 0) + (/^https:/.test(e.link || "") ? 1 : 0) + (String(e.description || "").length > 120 ? 1 : 0) - ((e.dateFin || e.dateEnd || e.date) > dim ? 1 : 0);   // à l'affiche seulement ce week-end : un peu mieux
  const bonnes = liste.filter((e) => (e.date === sam || e.date === dim) && !e.isPlace && lieu(e.place) && !ECARTER.test(e.title) && heure(e.time) &&
    /^[\w.-]{3,120}$/.test(e.id || "") && e.lat && e.lng && km(ville.lat, ville.lng, +e.lat, +e.lng) <= RAYON_KM)
    .sort((a, b) => note(b) - note(a) || (a.date + a.time + a.id).localeCompare(b.date + b.time + b.id));
  const prises = [], lieux = new Set(); let tour = 0;
  // 1er tour : une sortie par ambiance. Petites villes : un 2e tour complète jusqu'à MIN, toujours dans un autre lieu.
  for (const A of AMBIANCES.concat(AMBIANCES)) {
    if (prises.length >= (tour++ < AMBIANCES.length ? MAX : MIN)) break;
    const e = bonnes.find((x) => A.cat.includes(x.category) && !(A.sauf && A.sauf.test(x.title)) && x.time >= (A.des || "08:00") && x.time <= (A.avant || "23:59") && !lieux.has(cle(lieu(x.place))));
    if (e) { lieux.add(cle(lieu(e.place))); prises.push({ ambiance: A.nom, e }); }
  }
  return prises.sort((a, b) => AMBIANCES.findIndex((A) => A.nom === a.ambiance) - AMBIANCES.findIndex((A) => A.nom === b.ambiance));
}

function email(cleVille, ville, prises, [sam, dim]) {
  const lien = (e) => SITE + "/sorties/e/" + e.id + "?v=" + encodeURIComponent(cleVille), tout = SITE + "/?ville=" + encodeURIComponent(cleVille) + "&page=accueil";
  const du = sam.slice(0, 7) === dim.slice(0, 7) ? "des " + +sam.slice(8) + " et " + jour(dim).split(" ").slice(1).join(" ") : "des " + jour(sam).split(" ").slice(1).join(" ") + " et " + jour(dim).split(" ").slice(1).join(" ");
  const lignes = prises.map(({ ambiance, e }) => ({ ambiance, t: titre(e, ville.nom), quand: maj(jour(e.date)) + " · " + heure(e.time), ou: lieu(e.place), prix: prixConnu(e) || "Prix à vérifier auprès de l’organisateur", photo: image(e), u: lien(e) }));
  const objet = "Ton week-end à " + ville.nom + " : " + prises.length + " idées de sorties", apercu = lignes.slice(0, 2).map((l) => l.t).join(", ") + "…";
  const F = "font-family:Inter,-apple-system,'Segoe UI',Arial,sans-serif;";
  const carte = (l) => '<tr><td style="padding:0 0 18px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #E3E6F0;border-radius:16px;border-collapse:separate;background:#ffffff">' +
    (l.photo ? '<tr><td><a href="' + esc(l.u) + '"><img src="' + esc(l.photo) + '" width="558" alt="' + esc(l.t) + '" style="display:block;width:100%;height:auto;border:0;font:600 14px Arial,sans-serif;color:#575C7C;border-radius:15px 15px 0 0"></a></td></tr>' : "") +
    '<tr><td style="padding:18px 20px 20px;' + F + 'color:#0B0D24"><p style="margin:0 0 6px;font-size:13px;font-weight:700;color:#C8381F">' + esc(l.ambiance) + '</p><p style="margin:0 0 8px;font-size:20px;line-height:1.25;font-weight:800"><a href="' + esc(l.u) + '" style="color:#0B0D24;text-decoration:none">' + esc(l.t) + '</a></p>' +
    '<p style="margin:0 0 14px;font-size:16px;line-height:1.5;color:#575C7C">' + esc(l.quand) + "<br>" + esc(l.ou) + "<br>" + esc(l.prix) + '</p><a href="' + esc(l.u) + '" style="font-size:16px;font-weight:700;color:#C8381F">Voir la sortie</a></td></tr></table></td></tr>';
  // {{ unsubscribe }} : lien de désinscription que Brevo remplace à l'envoi, obligatoire
  const html = '<!doctype html>\n<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(objet) + '</title></head>\n<body style="margin:0;background:#F6F7FB">' +
    '<div style="display:none;max-height:0;overflow:hidden">' + esc(apercu) + '</div>\n<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F6F7FB"><tr><td align="center" style="padding:24px 14px">\n<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">\n' +
    '<tr><td style="padding:0 4px 20px;' + F + 'color:#0B0D24"><p style="margin:0 0 22px;font-size:20px;font-weight:800"><img src="' + SITE + '/logo-192.png" width="30" height="30" alt="" style="vertical-align:middle;border-radius:8px;margin-right:9px">Whazup</p><h1 style="margin:0 0 10px;font-size:32px;line-height:1.1;letter-spacing:-.03em">Ton week-end à ' + esc(ville.nom) + '</h1><p style="margin:0;font-size:17px;line-height:1.5;color:#575C7C">' + prises.length + " idées pour le week-end " + esc(du) + ".</p></td></tr>\n" +
    lignes.map(carte).join("\n") +
    '\n<tr><td align="center" style="padding:6px 0 26px;' + F + '"><a href="' + esc(tout) + '" style="display:inline-block;padding:16px 26px;border-radius:15px;background:#FF6B57;color:#0B0D24;font-size:16px;font-weight:700;text-decoration:none">Voir toutes les sorties à ' + esc(ville.nom) + '</a><p style="margin:14px 0 0;font-size:15px;color:#575C7C">Sur Whazup, touche « Ce week-end ». Pas d’idée\u00a0? Touche « Surprends-moi ».</p><p style="margin:26px 0 0;font-size:18px;font-weight:800;color:#0B0D24">Si j’avais su, j’y serais allé.</p></td></tr>\n' +
    '<tr><td style="padding:18px 4px;border-top:1px solid #E3E6F0;' + F + 'font-size:13px;line-height:1.6;color:#575C7C">Un événement peut changer ou être annulé : vérifie auprès de l’organisateur avant de partir.<br>Tu reçois cet email car tu t’es inscrit(e) pour ' + esc(ville.nom) + ' sur whazup.fr. <a href="{{ unsubscribe }}" style="color:#575C7C">Me désinscrire</a> · <a href="' + SITE + '/confidentialite.html" style="color:#575C7C">Confidentialité</a></td></tr>\n</table></td></tr></table></body></html>\n';
  const texte = "Ton week-end à " + ville.nom + "\n" + prises.length + " idées pour le week-end " + du + ".\n\n" + lignes.map((l) => l.ambiance.toUpperCase() + "\n" + l.t + "\n" + l.quand + "\n" + l.ou + "\n" + l.prix + "\n" + l.u).join("\n\n") + "\n\nToutes les sorties : " + tout + "\n\nSi j’avais su, j’y serais allé.\n\nMe désinscrire : {{ unsubscribe }}\n";
  return { objet, apercu, html, texte };
}

async function fabriquer(cleVille, maintenant) {
  const V = villes()[cleVille]; if (!V) throw new Error("ville inconnue : " + cleVille);
  const we = weekendDates(maintenant), brut = await lecteur()(cleVille);
  const liste = browserFilters()((Array.isArray(brut) ? brut : []).filter((e) => e && e.title && !/openagenda\.com\/randodate\//i.test(e.link || "")));
  const prises = choisir(liste, V, we);
  return prises.length < MIN ? null : Object.assign({ prises }, email(cleVille, V, prises, we));   // trop peu de choix : pas d'email cette semaine
}
module.exports = { fabriquer, choisir, titre, villes };

if (require.main === module) (async () => {
  const args = process.argv.slice(2), j = (args.find((a) => a.startsWith("--jour=")) || "").slice(7), quand = j ? new Date(j + "T12:00:00") : new Date();
  const demandees = args.filter((a) => !a.startsWith("--")), liste = demandees.length ? demandees : Object.keys(villes());
  fs.mkdirSync("apercus-email", { recursive: true });
  let faits = 0;
  for (const v of liste) {
    const m = await fabriquer(v, quand);
    if (!m) { console.log(v, ": moins de", MIN, "sorties retenues, pas d'email"); continue; }
    fs.writeFileSync(path.join("apercus-email", v + ".html"), m.html); fs.writeFileSync(path.join("apercus-email", v + ".txt"), m.texte); faits++;
    if (demandees.length) console.log(m.objet + "\n" + m.texte);
  }
  console.log("emails fabriqués :", faits, "sur", liste.length, "· rien n'a été envoyé");
})().catch((e) => { console.error(e); process.exit(1); });
