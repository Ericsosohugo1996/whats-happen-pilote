// autres-sorties.js — retrouve les concerts, spectacles et expos perdus dans « Divers » (23/12/2026)
// Le tri automatique (reclass.js) ne lit que le titre : « Zazie », « Vianney » ou « Massive Attack » finissaient en « Divers »,
// une rubrique sans bouton. Ici on lit aussi la description et la salle. Appelé par split-data.js, après categories.js.
// Prudent : il faut une preuve claire, et les ateliers, cours, conférences, lectures, films, ventes… ne bougent jamais.
// Aucun identifiant ne change, aucune sortie n'est retirée. Pour annuler : retirer la ligne « autres-sorties.js » de split-data.js.
"use strict";
const fold = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’`]/g, "'").toLowerCase();
const VIDE = /^evenement importe|^sortie pres de chez/;
// ce qui n'est ni un concert, ni un spectacle, ni une expo, même si le mot est cité
const PAS = /\bnouvel an\b|\breveillon|^welcome 20\d\d|^maison de la culture$|^radio |cycle retrovision|\bsaisons?\b.{0,12}(20\d\d|culturelle)|\bsaison$|master.?class|\bateliers?\b|\bstages?\b|\bcours\b|conference|\blectures?\b|\bcafe\b|rencontre|\bdedicace|\bventes?\b|\bvisites?\b|\bconcours\b|\bemploi|\brecrut|projection|\bcine|\bfilm|documentaire|avant.premiere|\bvost|\bloto\b|\bjeux?\b|\btournoi|\binitiation|\bformation|\brepas\b|\bdiner|\bdejeuner|\bbrunch|\bmenu\b|\bmesse|\bculte\b|ceremonie|\bv(o|oe)eux\b|collecte|\bdon du\b|permanence|\bclub de\b|repetition|audition|appel a|inscription|reunion|assemblee|debat|\btable ronde|workshop|\bclass(es)?\b|portes ouvertes|\bbal\b|retransmission|\bquiz|\bescape|\bbilleterie|carte cadeau|abonnement|\bmarches?\b|vernissage|tremplin|\bparking|navette|\bvip\b|heure du conte|racontees?|bebes? lecteur|tricot|couture|yoga|scolaires?\b|seminaire|colloque|congres|salon d/;
const PAS_DEBUT = /^.{0,60}\b(master.?classe?s?|ateliers?|stages?|cours|conferences?|lectures?|rencontres?|projections?|films?|cine|documentaire|visites?|formation|repas|initiation|animations?|seances? d)\b/;
const PREUVES = {
  Musique: /\bconcerts?\b|\bnouvel album|\bpremier album|\bson album|\bnouvel opus|\bchanteu(r|se)s?\b|\bmusiciens?\b|\bauteure?.compositeur|\bguitariste|\bpianiste|\bbatteur|\bviolonistes?|\bsaxophon|\brappeu(r|se)|\bmusiques actuelles|\bline.?up\b|\btrip.hop|\bhip.hop\b.*\brap\b|\bquatuor|\bquintette?|\borchestre|\bsymphoni|\bsonates?\b|\bchoeurs?\b|\bchorale\b|\bpop.rock|\brock\b|\bmetal\b|\bpunk\b|\breggae|\bblues\b|\bsoul\b|\bgospel|\bjazz\b|\bmusique (classique|baroque|traditionnelle|sacree|de chambre|du monde)|\btribute|\bmelodies\b|\brepertoire (musical|de chansons?)|\ben live\b|\bplus grands (tubes|succes|hits)|\bchansons? francaise|\b[a-z]+ tour( 20\d\d)?$/g,
  Spectacles: /\bspectacles?\b|\btheatre\b|\bcomedien(ne)?s?\b|\bcomedies?\b|\bmise? en scene\b|\bmetteu(r|se) en scene|\bpiece (de|en)\b|\bseule? en scene|\bone.?(wo)?man|\bstand.?up|\bhumoristes?\b|\bcirque\b|\bacrobat|\bjongl|\bclown|\bmarionnett|\bchoregraph|\bdanseu(r|se)s?\b|\bballet\b|\bmagicien|\billusionniste|\bmentalis|\bimprovisation theatrale|\bcabaret\b|\b(cie|compagnie|collectif) [a-z]/g,
  Expo: /^.{0,25}\bexpo(sition)?s?\b|\bexposition (de|d'|photo|temporaire|permanente|collective|consacree|presente)/g,
};
const GRANDE_SALLE = /\barenas?\b|\bzenith\b|\barenes\b|\bolympia\b|\bsilo\b|\bdome\b/;
// « Le Solo » (Paris) est une salle d'humour : son nom faisait croire à un « solo » de musique
const LE_SOLO = /^le solo\b/, CHANTE = /concert|release|musique|acoustic|\blive\b|chante|album/;
const compte = (rx, t) => new Set(t.match(rx) || []).size;
const lieuDe = (ev) => fold(ev.place).replace(/^[\d ,]*(bis|ter)?/, "").replace(/[^a-z0-9]+/g, " ").trim().slice(0, 45);

// salles dont on connaît déjà la programmation : au moins 6 titres différents, dont 85 % de la même rubrique
function sallesConnues(items) {
  const m = new Map();
  for (const e of items) {
    if (e.isPlace || !e.place || e.category === "Divers") continue;
    const k = lieuDe(e); if (k.length < 8 || LE_SOLO.test(k) || /cine|mediathe|biblio|musee|mairie|ecole|universite/.test(k)) continue;
    if (!m.has(k)) m.set(k, new Map());
    m.get(k).set(fold(e.title), e.category);
  }
  const s = new Map();
  for (const [k, t] of m) {
    if (t.size < 6) continue;
    const c = {}; for (const x of t.values()) c[x] = (c[x] || 0) + 1;
    for (const q of ["Musique", "Spectacles"]) if ((c[q] || 0) >= 0.85 * t.size) s.set(k, q);
  }
  return s;
}
// artistes déjà classés ailleurs en France (même nom exact, au moins 7 fois sur 10 la même rubrique) : « Zazie », « Booder »…
// noms que les billetteries rangent souvent dans la mauvaise des deux rubriques
const CHANTEURS = /\b(floyd|goldman|goldmen|abba|queen|grand corps malade|sam sauvage|thylacine|kyo|hoshi|emily loizeau|hans zimmer|ennio morricone)\b/;
const HUMOUR = /\bgeremy credeville\b/;
const NOM_SALLE = /^(l embarcadere|centre |espace |zinga zanga|theatre |salle )/;
const TITRE_BANAL = /^(paris|lyon|marseille|bordeaux|toulouse|nantes|nice|lille|strasbourg|rennes|grenoble|geneve|carte blanche|festival|maison|saison|minuit|traversee|carnets? de|centre|theatre|mediatheque|ouverture|soiree|noel|saint valentin|fete|la nuit|hommage|rencontre|decouverte|voyage|carnaval|visite|salon|marche)\b/;
const GENRE = /^(concerts?|chansons?|spectacles?|humour|theatre|musique|one man show|danse|cirque|complet)$/;
const morceaux = (t) => String(t || "").split(/\s+[-–|:]\s+|\s*,\s+/).map((x) => fold(x).replace(/\b(en )?tournee\b.*$/, "").replace(/[^a-z0-9]+/g, " ").trim()).filter((x) => x.length >= 5 && !GENRE.test(x));
function artistesConnus(items) {
  const m = new Map();
  for (const e of items) {
    if (e.isPlace || e.category === "Divers") continue;
    const sur = e.source === "ticketmaster" || e.source === "shotgun";
    for (const x of new Set([morceaux(e.title)[0], fold(e.title).replace(/[^a-z0-9]+/g, " ").trim()])) {
      if (!x || x.length < 5) continue;
      if (!m.has(x)) m.set(x, { Musique: new Set(), Spectacles: new Set(), sur: false });
      const o = m.get(x); if (o[e.category]) { o[e.category].add(e.city); o.sur = o.sur || sur; }
    }
  }
  // « Edouard Deloignon Grandira plus tard » (sans tiret) compte aussi pour « Edouard Deloignon »
  for (const e of items) {
    if (e.isPlace || !/^(Musique|Spectacles)$/.test(e.category)) continue;
    const w = fold(e.title).replace(/[^a-z0-9]+/g, " ").trim().split(" ");
    const o = w.length > 2 && m.get(w.slice(0, 2).join(" ")); if (o) o[e.category].add(e.city);
  }
  const s = new Map();
  for (const [k, o] of m) {
    const mu = o.Musique.size, sp = o.Spectacles.size, tot = mu + sp;
    if (TITRE_BANAL.test(k) || !tot || !(o.sur || tot >= 2)) continue;
    if (mu >= 0.7 * tot) s.set(k, "Musique"); else if (sp >= 0.7 * tot) s.set(k, "Spectacles");
  }
  return s;
}
const SCENE = { Musique: "musique", Spectacles: "spectacle", Expo: "expo", "Soirée": "village", Sport: "sport" };
// deuxième passage (23/12/2026) : une seule preuve, mais une preuve qui ne trompe pas
const FORTE = {
  Musique: /\ben concert\b|^.{0,40}\bconcert (a|au|de|du|d'|en|gratuit|par|avec)\b|\brecital\b|\b(quartet|quintet|quatuor)\b|\bchante [a-z]+ [a-z]+|\bcontrebassiste|\bchanteu(r|se)\b|\bopera de [a-z]|\bnouvel album\b|\bsteelband\b|\bconcerto\b/,
  Spectacles: /^.{0,60}\b(un|une|ce|le|nouveau|son|notre) (nouveau )?spectacle\b|^spectacle\b|\bseule? en scene\b|\bhumoriste\b|\bone.?(wo)?man.?show|\bstand.?up\b(?! paddle)|\bpiece de theatre\b|\bmise? en scene (de|par|:)|^(theatre|danse|cirque|humour|magie|marionnettes?) ?[/:|(-]|^(comedie|spectacle|piece) (de|en|d')\b/,
};
const AUTOUR = /\b(autour|en marge|en lien|a l'issue|avant|apres|decor|coulisses|costumes?) (du|de la|des|d'un|d'une|avec le|avec la)? ?(spectacle|concert|piece)|\bsur scene et|\bparticipez\b|\bvenez (creer|fabriquer|apprendre|decouvrir la pratique)|\bapprene[zr]|\bapprentissage/;
const MATCH = /\b(fc|as|us|rc|stade|olympique|asvel|rmb)\b.* [/-] .*|.* (vs\.?|contre) .*\b(fc|as|us|rc)\b/, SPORT = /\b(football|foot|basket|handball|hand|rugby|volley|hockey|ligue [12]|championnat de france)\b/;
const LIEU_EXPO = /\bmusee\b|\bmuseum\b|\bgalerie\b|\bfrac\b|\bartotheque\b|centre d'art|centre photographique|\bfondation\b/;
const PAS_EXPO = /\bateliers?\b|\bfabrique\b|ferm(e|eture)\b|\bdictee|\blivres?\b|\blitterair|\bcollecte|\bconte\b|\benquete|\bnocturne|\bbebes?\b|\benfants?\b|\bfamille|\bans\b|\banimation|\bseance|\bintervention|\bchant|\bconcert|\bmusique|\bspectacle|\btheatre|\bdanse/;
const VISITE = /visite[ _](commentee|guidee|libre)|\bphotographies?\b|\bphotographes?\b|\bpeintures?\b|\bpeintres?\b|\bsculpt|\bretrospective|\boeuvres?\b|\bcollections?\b|\bartistes?\b|\bdessins?\b/;
function trouver2(ev) {
  const t = fold(ev.title), d0 = fold(ev.description).replace(/\s+/g, " ").slice(0, 500), d = VIDE.test(d0) ? "" : d0, lieu = fold(ev.place);
  if (/\bpaddle\b/.test(d + t)) return "";
  if ((MATCH.test(t) && SPORT.test(d + " " + t)) || /\bfc\b.* \/ .*\bfc\b/.test(t)) return "Sport";
  if (PAS.test(t) || PAS_DEBUT.test(d) || AUTOUR.test(d)) return "";
  const cherche = (q) => FORTE[q].test(t) || FORTE[q].test(d);
  const mu = cherche("Musique"), sp = cherche("Spectacles");
  if (LIEU_EXPO.test(lieu) && /photograph|peintre|sculpt/.test(t) && !/\bconcert\b|\bspectacle\b/.test(t)) return PAS_EXPO.test(t) ? "" : "Expo";
  if (mu !== sp && !/biblio|mediathe|ecole|universite|\bccas\b/.test(lieu)) return mu ? "Musique" : "Spectacles";
  if (!mu && !sp && LIEU_EXPO.test(lieu) && VISITE.test(d + " " + t) && !PAS_EXPO.test(t + " " + d.slice(0, 200))) return "Expo";
  return "";
}
function trouver(ev, salles, artistes) {
  const t = fold(ev.title), d0 = fold(ev.description).replace(/\s+/g, " ").slice(0, 600), d = VIDE.test(d0) ? "" : d0;
  if (/\bfest.?(noz|deiz)\b/.test(t)) return "Soirée";
  if (PAS.test(t) || PAS_DEBUT.test(d)) return "";
  const x = t + " . " + d;
  if (PREUVES.Expo.test(d) || /\bexpo(sition)?\b/.test(t)) { PREUVES.Expo.lastIndex = 0; return "Expo"; }
  PREUVES.Expo.lastIndex = 0;
  const mu = compte(PREUVES.Musique, x), sp = compte(PREUVES.Spectacles, x), salle = salles && salles.get(lieuDe(ev));
  // le nom de l'artiste : tout le titre ou son début ; la suite seulement si le début est le nom d'une salle (« L'Embarcadère : Booder »)
  if (CHANTEURS.test(t)) return "Musique";
  if (HUMOUR.test(t)) return "Spectacles";
  const mo = morceaux(ev.title), entier = t.replace(/[^a-z0-9]+/g, " ").trim();
  const a = artistes && (artistes.get(entier) || artistes.get(mo[0]) || (NOM_SALLE.test(mo[0] || "") && artistes.get(mo[1])));
  if (a === "Musique") return sp > mu ? "Spectacles" : a;
  if (a === "Spectacles") return mu > sp + 1 ? "Musique" : a; // un seul mot de musique ne suffit pas à faire d'un humoriste un chanteur
  if (salle && (salle === "Musique" ? mu >= sp : sp >= mu)) return salle;
  if (GRANDE_SALLE.test(fold(ev.place)) && mu && !sp) return "Musique";
  if (mu >= 2 && mu > sp) return "Musique";
  if (sp >= 2 && sp > mu) return "Spectacles";
  return "";
}
function retrouver(items) {
  const n = {};
  for (const ev of items || []) if (ev.category === "Musique" && ev.source === "openagenda" && LE_SOLO.test(fold(ev.place)) && !CHANTE.test(fold(ev.title))) { ev.category = "Spectacles"; ev.scene = SCENE.Spectacles; n["Le Solo"] = (n["Le Solo"] || 0) + 1; }
  const salles = sallesConnues(items), artistes = artistesConnus(items);
  for (const ev of items || []) {
    if (ev.isPlace || ev.category !== "Divers" || !/^(datatourisme|openagenda|paris-opendata)$/.test(ev.source)) continue;
    const c = trouver(ev, salles, artistes) || trouver2(ev);
    if (c) { ev.category = c; ev.scene = SCENE[c]; n[c] = (n[c] || 0) + 1; }
  }
  return n;
}
module.exports = { retrouver, trouver, sallesConnues, artistesConnus };
