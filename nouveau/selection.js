// Whazup — choisit « À ne pas manquer » : les sorties qui valent vraiment le déplacement, au lieu des premières de la liste.
// Compte en plus : grande salle, concert, spectacle, soirée ou festival, une seule date, vraie affiche, proche, heure connue.
// Compte en moins : ateliers, cours, visites, bons plans, tarifs réduits, événements qui durent des semaines, lieux éloignés.
// Jamais : annulé, reporté, complet, « à vérifier », photo d'illustration. Aucun classement payant, rien n'est enregistré.
// titre() enlève à l'affichage ce qui est déjà écrit sur la carte (date, lieu à la fin du titre) : les données ne changent pas.
// Utilisé par nouveau.js, à placer AVANT. POUR ANNULER : retirer la ligne <script src="nouveau/selection.js"> dans index.html.
(function () {
  "use strict";
  var fold = function (x) { return String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); };
  var CAT = { "Musique": 20, "Musique classique": 20, "Spectacles": 20, "Soirée": 18, "Festival": 22, "Sport": 12, "Famille": 8, "Marché": 6, "Brocante": 6, "Expo": 4 };
  var SALLE = /zenith|\barena\b|\bopera\b|palais des (sports|congres|festivals)|\bstade\b|philharmoni|auditorium|bourse du travail|\bolympia\b|\bdome\b|halle tony garnier|theatre (national|royal|du capitole)|scene nationale|grand (palais|theatre)|patinoire|cirque|basilique|cathedrale|casino/;
  var JAMAIS = /\b(annulee?s?|reportee?s?|complet|cancell?ed|sold out)\b|a verifier|a confirmer|don du sang|collecte de sang|job dating|recrutement|reunion publique|conseil municipal|\bsaison 20\d\d|abonnement|carte cadeau|parking/;
  var PETIT = /bon plan|tarifs? reduit|places? (a|offertes)|permanence|\b(ateliers?|stages?|cours|formations?|initiations?|conferences?|reunions?|portes ouvertes|assemblee|tournoi|inscriptions?|baby|bebes? lecteurs?|formule|seance|hebdomadaire|manif|manifestation|offres|programme|rassemblement|projection)\b/;
  var VISITE = /\b(visites?|randonnees?|balades?|lectures?|messes?|rallye|parcours|jeu de piste|explor games)\b/;
  var FETES = /\bnoel\b|creche|\bnouvel an|reveillon|illumination|feerie/;

  // « Ciné-vacances : le grinch - 22/12 » → « Ciné-vacances : le grinch » ; « … - Théâtre 100 Noms, Nantes » → sans le nom de la salle
  var J = "(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)", M = "(?:janvier|février|fevrier|mars|avril|mai|juin|juillet|août|aout|septembre|octobre|novembre|décembre|decembre)";
  var DATE = new RegExp("\\s*(?:=>|->|→|[-–—|·,(])\\s*(?:le\\s+)?(?:" + J + "\\s+)?(?:\\d{1,2}[/.]\\d{1,2}(?:[/.]\\d{2,4})?|\\d{1,2}(?:er)?\\s+" + M + "(?:\\s+20\\d\\d)?)\\s*\\)?\\s*$", "i");
  var DATE2 = /\s+\d{1,2}[/.]\d{1,2}(?:[/.]\d{2,4})?(?:\s*[-–]\s*\d{1,2} ?h ?(?:\d\d)?)?\s*$/i;
  // complet = tout le monde le lit ainsi (« COMPLET - Réveillon », « … : complet », « sold out ») ; « le calendrier complet des matchs » ne l'est pas
  var COMPLET = /^[^a-z0-9]*(complet|sold ?out)\b\s*([-–—:!|\])]|$)|[-–—:|(\[!]\s*(complet|sold ?out)[\s!.)\]]*$/;
  function complet(e) { return COMPLET.test(fold(e.title).trim()) || /\sCOMPLET[\s!]*$/.test(String(e.title || "")) && !/^[^a-zà-ÿ]*$/.test(e.title); }
  var GENRE = /^(marches?|foire|concerts?|rando|randonnees?|visites?|exposition|expo|spectacles?|theatre|brocante|vide|loto|bals?|soiree|reveillon|nouvel an|ateliers?|stage|fete|festival|messe|cine|conference|animations?|noel|illuminations|balade|patinoire|repas|diner|crossing|match|journee)\b/;
  // « L'Espace Gerson » et « Espace Gerson » : la même salle ; « Des vampires… au Forum des images » : un morceau du titre, on n'y touche pas
  var PLUS = /^(l|le|la|les|au|a|de|du|theatre|salle|grande|petite|paris)$/;
  function memeSalle(s, salle, v) {
    if (s.length < 5 || salle.length < 5) return false;
    var a = s.split(" "), b = salle.split(" "), hors = function (x, y) { return x.every(function (w) { return y.indexOf(w) >= 0 || w === v || PLUS.test(w); }); };
    return hors(a, b) && (hors(b, a) || a.length > 1);
  }
  // tout = vrai : retire aussi la ville écrite en dernier et « , salle » (liste et fiche, où la salle et la ville sont affichées dessous).
  // « Marché de Noël – Bozouls » reste entier : sans la ville, le titre ne dirait plus rien.
  function titre(e, tout) {
    var c = court(e); if (!tout || e.isPlace || e.category === "Sport") return c;   // sport : « Nantes - Lyon » nomme l’adversaire
    var a = complet(e) ? c.replace(/^[^a-zà-ÿ0-9]*(complet|sold ?out)\s*[-–—:!|\])]*\s*/i, "").replace(/\s*[-–—:|(\[]?\s*(complet|sold ?out)[\s!.)\]]*$/i, "").trim() : c;
    var n = function (x) { return fold(x).replace(/[^a-z0-9]+/g, " ").trim(); }, v = "", b = a, salle = n(String(e.place || "").split(",")[0]);
    try { v = n((CITIES[e.city] || {}).name); } catch (x) {}
    for (var i = 0; i < 3; i++) {
      var k = b.lastIndexOf(", "), l = Math.max(b.lastIndexOf(" - "), b.lastIndexOf(" – "), b.lastIndexOf(" | ")), p = Math.max(k, l); if (p < 4) break;
      var s = n(b.slice(p + (p === k ? 2 : 3))); if (!s || !(s === v || memeSalle(s, salle, v))) break;
      b = b.slice(0, p).trim();
    }
    return b !== a && (b.length < 5 || GENRE.test(n(b)) && n(b).split(" ").length < 5) ? a : b || c;
  }
  function court(e) {
    var t = String(e.title || "").trim(), a = t, i, s, p = fold(e.place).split(",")[0].replace(/[^a-z0-9]+/g, " ").trim();
    // une date n'est retirée que si c'est bien celle de la sortie (« ouvert 24/7 » reste entier)
    var jm = +String(e.date || "").slice(8), ok = function (m) { return +(/\d+/.exec(m) || [0])[0] === jm ? "" : m; };
    a = a.replace(DATE, ok).replace(DATE2, ok).replace(/^\d{1,2}[\/.]\d{1,2}\s*[-–—:|]\s*/, ok).replace(/\s+[-–—]\s+tourn[ée]e\s*$/i, "");
    if (p.length > 4) for (i = a.search(/ [-–—] /); i > 0;) {
      s = fold(a.slice(i + 3)).replace(/[^a-z0-9]+/g, " ").trim(); if (s.indexOf(p) === 0 || (s.length > 6 && p.indexOf(s) >= 0)) { a = a.slice(0, i); break; }
      var suite = a.slice(i + 3).search(/ [-–—] /); i = suite < 0 ? -1 : i + 3 + suite;
    }
    a = a.trim();
    return a.length >= 4 && /[a-zà-ÿ]{3}/i.test(a) ? a : t;
  }

  var jours = function (a, b) { return Math.round((Date.parse(b) - Date.parse(a)) / 864e5); };
  // Note de qualité d'une fiche, de 0 à 5, jamais affichée : prix, heure, lieu, vraie photo, texte d'au moins 80 caractères.
  // Elle départage les sorties d'« À ne pas manquer ».
  function qualite(e) {
    var c = String(e.photoCredit || ""), l = String(e.place || "").trim(), p = String(e.price || "");
    return (/\d|gratuit|libre/i.test(p) && !/voir la description|voir sur place/i.test(p) ? 1 : 0) + (e.time && e.time !== "00:00" ? 1 : 0) + (l.length > 3 && !/^\d{5}\b/.test(l) ? 1 : 0) +
      (/^https?:|^photos-/.test(e.photo || "") && !(e.photoGeneric || e.photoVenue || e.photoNeutral || /llustration|pixabay|pexel|unsplash|shutterstock|istock|getty/i.test(c + e.photo)) ? 1 : 0) + (String(e.description || "").trim().length >= 80 ? 1 : 0);
  }
  function note(e, lointain) {
    var c = String(e.photoCredit || ""), n = CAT[e.category] || 0;
    if (!/^https?:|^photos-/.test(e.photo || "") || e.photoGeneric || /llustration|pixabay|pexel|unsplash/i.test(c)) return null;   // le moins cher d'abord
    var t = fold(e.title), l; if (JAMAIS.test(t)) return null; l = fold(e.place);
    if (SALLE.test(l) || SALLE.test(t)) n += 28;
    if (e.source === "ticketmaster") n += 10;
    var fin = e.dateFin || e.dateEnd, deb = e.dateDebut || e.date, duree = fin && fin > deb ? jours(deb, fin) : 0;
    n += duree <= 2 ? 18 : duree <= 20 ? 6 : duree > 60 ? -14 : -4;
    if (e.recurring) n -= 12;
    if (e.time && e.time !== "00:00") n += e.time > "01:00" && e.time < "08:00" ? -18 : 8;
    n += e.photoVenue || e.photoArtist || e.photoOrganizer || /photo du lieu|wikip|wikimedia|commons/i.test(c) ? 0 : 16;
    var k = e.distance; if (k != null) n += k <= 3 ? 12 : k <= 8 ? 6 : k > 25 ? -30 : k > 14 ? -14 : 0;
    if (PETIT.test(t) || window.__nvLoin && /\b(tombolas?|lotos?)\b/.test(t)) n -= 45;
    if (VISITE.test(t)) n -= 16;
    if (FETES.test(t)) n += 10;
    n += (qualite(e) - 3) * 4;
    if (t.length > 75) n -= 6;
    if (String(e.description || "").length > 120) n += 3;
    if (lointain) n -= Math.min(30, jours(lointain, e.date)) * 1.2;   // « toutes les dates » : d'abord bientôt
    return n;
  }
  // Jusqu'à quelle minute de la journée proposer une sortie d'aujourd'hui (30/12 : un spectacle de 19 h 30 encore annoncé à 21 h 41).
  // Concert, spectacle, match, visite guidée : 20 minutes après le début. Marché, expo, soirée dont on connaît la fin : tant qu'il reste 45 minutes sur place.
  // null : heure inconnue. Lu aussi par premieres-cartes.js.
  var SEANCE = /^(musique|musique classique|spectacles|sport)$/, LIEU = /^(expo|marche|brocante)/,
    SEANCE_T = /\b(projection|conference|atelier|visites? guidees?)\b/, SCENE_T = /\b(concert|spectacle|cirque|theatre|cine|film|match)\b/;   // « Le cirque, fabrique de l'art » est une expo, ouverte jusqu'au soir
  function minutes(t) { var m = /^(\d{1,2}):(\d{2})/.exec(String(t || "")); return m ? +m[1] * 60 + +m[2] : null; }
  function limite(e) {
    var d = e.time === "00:00" ? null : minutes(e.time), f = minutes(e.horaires && e.horaires.fin);
    if (d === null) return null;
    var c = fold(e.category), t = fold(e.title);
    if (f === null || f === d || SEANCE.test(c) || SEANCE_T.test(t) || !LIEU.test(c) && SCENE_T.test(t)) return d + 20;
    if (f < d) f += 1440;   // finit après minuit
    return Math.max(d + 20, f - 45);
  }
  function maintenant() { try { return minutes(new Date(Date.now()).toLocaleTimeString("fr-FR", { timeZone: window.__wzFuseau || "Europe/Paris", hour: "2-digit", minute: "2-digit" })); } catch (e) { return null; } }
  function passee(e, now) { var l = e.date === window.__wzIsoDay(0) && now !== null ? limite(e) : null; return l !== null && now > l; }   // déjà commencée, ou bientôt finie
  function choisir(list, periode, max) {
    var D = window.__wzIsoDay, now = maintenant(), R = [], out = [], titres = {}, images = {}, creneau = {}, cats = {}, today = D(0);
    var jour = periode === "tomorrow" ? D(1) : /^\d{4}-\d{2}-\d{2}$/.test(periode || "") ? periode : "";
    list.forEach(function (e) {
      if (e.isPlace || e.isBar || !e.date || e.date < today) return;
      if (!jour && passee(e, now)) return;
      var n = note(e, periode ? "" : today); if (n === null) return;
      if (jour && e.date < jour) { e = Object.assign({}, e, { date: jour }); }   // sortie de plusieurs jours : le jour choisi sur la pastille
      R.push({ e: e, n: n });
    });
    // titre et créneau sans accents : seulement pour les sorties comparées, pas pour les milliers d'autres
    function lu(x) { if (x.t === undefined) { var e = x.e; x.t = fold(titre(e)).replace(/\d+ ?h\b ?\d*|[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim(); x.c = fold(e.place).split(",")[0].replace(/[^a-z0-9]+/g, "") + e.date + (e.time || ""); } return x; }
    R.sort(function (a, b) { return b.n - a.n; });
    var mots = function (t) { return t.split(" ").filter(function (w) { return w.length > 4 && !/^(concert|spectacle|theatre|musique|soiree|festival|visite|exposition|grand|petit|petite|noel)$/.test(w); }); };
    function pareil(a, b) { if (a.e.date !== b.e.date || Math.abs(parseInt(a.e.time || 0, 10) - parseInt(b.e.time || 0, 10)) > 1) return false; var B = mots(b.t); return mots(a.t).some(function (w) { return B.indexOf(w) >= 0; }); }
    while (out.length < (max || 8) && R.length) {
      var best = -1, bn = -1e9, i, x;
      for (i = 0; i < R.length && R[i].n > bn; i++) {   // chaque genre à son tour : une deuxième sortie du même genre doit être nettement meilleure
        x = lu(R[i]); var v = x.n - (cats[x.e.category] || 0) * 14 - (creneau[x.c] ? 30 : 0); if (v > bn) { bn = v; best = i; }
      }
      x = R.splice(best, 1)[0];
      if (bn < 5 && out.length >= 4 || bn < -20) break;
      if (titres[x.t] || images[x.e.photo] || out.some(function (o) { return pareil(o, x); })) continue;
      titres[x.t] = images[x.e.photo] = creneau[x.c] = 1; cats[x.e.category] = (cats[x.e.category] || 0) + 1; out.push(x);
    }
    return out.map(function (o) { return o.e; });
  }
  window.WzSelection = { choisir: choisir, titre: titre, complet: complet, note: note, qualite: qualite, limite: limite, passee: function (e) { return e.date === window.__wzIsoDay(0) && passee(e, maintenant()); } };
})();
