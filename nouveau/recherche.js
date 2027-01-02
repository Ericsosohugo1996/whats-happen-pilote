// Whazup — la recherche comprend les phrases de tous les jours : « concert demain », « gratuit ce week-end », « vers 20h », « avec les enfants samedi »…
// Lu par free-search.js (filtre) et nouveau.js (date, phrase sous la case). Tout se passe sur le téléphone : rien n'est envoyé ni enregistré.
// - les mots de date deviennent la date choisie ; les types, « gratuit », « enfants », « soir » deviennent des filtres ;
// - les autres mots (artiste, lieu, titre) sont cherchés comme avant ;
// - une sortie dont le titre contient la phrase tapée est toujours gardée.
// À placer AVANT nouveau.js. POUR ANNULER : retirer la ligne <script src="nouveau/recherche.js"> dans index.html (l'ancienne recherche revient).
(function () {
  "use strict";
  var fold = function (x) { return String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/œ/g, "oe").replace(/[’`]/g, "'"); };
  var JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
  var MOIS = ["janvier", "fevrier", "mars", "avril", "mai", "juin", "juillet", "aout", "septembre", "octobre", "novembre", "decembre"], MOISF = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  var p2 = function (n) { return (n < 10 ? "0" : "") + n; };
  var plus = function (iso, n) { var d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  var dow = function (iso) { return new Date(iso + "T12:00:00Z").getUTCDay(); };
  var range = function (a, b) { return a === b ? a : "range:" + a + ":" + b; };
  function today() { try { return window.__wzIsoDay(0); } catch (e) { return new Date().toISOString().slice(0, 10); } }

  // titre et lieu suffisent pour reconnaître un type : la description parle souvent d'autre chose
  var cat = function () { var a = [].slice.call(arguments); return function (e) { return a.indexOf(e.category) >= 0; }; };
  var titre = function (re) { return function (e, t) { return re.test(t); }; };
  var ou = function (a, b) { return function (e, t, h) { return a(e, t, h) || b(e, t, h); }; };
  // « classique » seul est trop large (théâtre, danse, voitures) : seulement avec « concert » ou « musique »
  var CLASSIQUE = /\b(musique|concerts?|recital) (de (la )?musique )?classiques?\b|symphoni|philharmoni|\b(orchestre (de chambre|national|baroque)|quatuor|requiem|baroque|sonates?|cantates?|opera|orgues?|vivaldi|mozart|beethoven|bach|chopin|schubert|brahms|debussy|ravel|haendel|tchaikov\w*|rachmaninov|verdi|puccini|candlelight)\b/;
  var DANSE = /\b(dans(e|er|ez|ante?s?|ons)|dance\w*|dj|djs|clubs?|clubbing|techno|house|electro|disco|bals?|salsa|bachata|kizomba|dancefloor|reggaeton)\b/;
  var ASSIS = /\b(repas|diners?|menu|gospel|theatre|quine|loto|jeux de societe|quiz|conference|cine\w*|projection)\b/;
  var TYPES = [
    // le même jeu change de nom selon la région : « quine » dans le Sud-Ouest, « rifle » en Catalogne
    [/\b(super |grands? )?(lotos?|quines?|bingos?|rifles?)\b/, "Lotos et quines", titre(/\b(lotos?|quines?|bingos?|rifles)\b/)],
    [/\b(soirees? )?((entre|pour|de|des) )?(celibataires?|celibs?|speed[ -]?dating)\b/, "Célibataires", function (e, t, h) { return e.category !== "Spectacles" && !/divorce/.test(t) && (/celibataire|speed.?dating/.test(t) || /speed.?dating|(soirees?|rencontres?|reservee?s?) (entre |pour |aux |de )?(les )?celibataires/.test(h)); }],
    [/\b(ados?|adolescente?s?)\b/, "Ados", function (e, t, h) { return /\b(ados?|adolescent\w*)\b/.test(h); }],
    [/\b(concerts?|musiques?)( de musique)? classiques?\b/, "Musique classique", function (e, t) { return e.category === "Musique classique" || /^(Musique|Spectacles|Festival)$/.test(e.category) && CLASSIQUE.test(t); }],
    [/\b(thes? dansants?|apres[- ]midis? dansants?|bals?)\b/, "Bals et thés dansants", function (e, t) { return !/^(Expo|Exposition)$/.test(e.category) && /\bthes? dansants?\b|\bapres[- ]midis? dansants?\b|\bbals?\b/.test(t); }],
    [/\b(courses? (a pied|nature|pedestres?)|trails?|running|jogging|footing|marathons?|semi[- ]marathons?)\b/, "Courses à pied et trails", function (e, t) { return /\btrails?\b|\bcourses? (a pied|nature|pedestres?)\b/.test(t) && !/^(Expo|Exposition)$/.test(e.category) || e.category === "Sport" && /\b(corrida|foulees?|(semi[- ]?)?marathons?|\d+ ?km|cross|ekiden|running|courir|coureurs?)\b/.test(t); }],
    [/\b(randonn?ees?|randos?|balades?)\b/, "Balades et randonnées", titre(/\brandonn|\brandos?\b|\bbalades?\b|marche nordique/)],
    [/\b(concerts?|musique|musiques|live)\b/, "Concerts", function (e, t) { return /\bconcerts?\b/.test(t) || (e.category === "Musique" || e.category === "Musique classique") && !/^marche\b/.test(t); }],
    [/\b(stand ?-?up|humour|humoristes?|one ?-?(wo)?man ?-?show|comedy ?club|comiques?|rire|rigoler|se marrer)\b/, "Humour", drole],
    [/\b(theatres?|pieces? de theatre)\b/, "Théâtre", function (e, t, h) { return e.category === "Spectacles" && /theatr|comedie|piece de/.test(h + " " + fold(e.place)); }],
    [/\bspectacles?\b/, "Spectacles", cat("Spectacles")],
    [/\b(expos?|expositions?)\b/, "Expos", ou(cat("Expo", "Exposition"), titre(/\bexpo(sition)?s?\b/))],
    [/\b(brocantes?|vides?[ -]greniers?|puces)\b/, "Brocantes", ou(cat("Brocante"), titre(/brocante|vides?[ -]greniers?|\bpuces\b/))],
    [/\bmarches?\b/, "Marchés", ou(cat("Marché", "Marché de Noël"), titre(/\bmarches?\b/))],
    [/\bfestivals?\b/, "Festivals", ou(cat("Festival"), titre(/\bfestivals?\b/))],
    // « danser » : pas un repas de réveillon ni un concert de gospel rangés en « Soirée »
    [/\b(clubbing|danser|en boite|boites? de nuit|discotheques?)\b/, "Soirées", function (e, t, h) { return e.category === "Soirée" && (DANSE.test(h) || !ASSIS.test(h)) || /\bbals?\b|\bthes? dansants?\b|\bsoirees? dansantes?\b/.test(t); }],
    [/\bsoirees?\b/, "Soirées", cat("Soirée")],
    [/\bmatch(e?s)? (de |du )?(foot(ball)?|futsal)\b/, "Matchs de foot", function (e, t) { return foot(e, t) && match(e, t); }],
    [/\b(foot(ball)?|futsal)\b/, "Foot", foot],
    [/\bmatch(e?s)?\b/, "Matchs", match],
    [/\bsports?\b/, "Sport", cat("Sport")],
    [/\b(cine|cinema|films?)\b/, "Cinéma", titre(/\bcine|\bfilms?\b|projection/)],
    // les envies : elles s'ajoutent aux autres critères (« rire entre amis » = les deux)
    [/\b((en |entre )?(amoureux|couple)|romantiques?|avec (ma|mon) (copine|copain|cherie?|femme|mari))\b/, "En amoureux", amoureux],
    [/\b(entre|avec (mes|des|les)) (amis?|potes?|copains|copines)\b/, "Entre amis", amis],
    [/\b(enfants?|en famille|familles?|bambins?|kids|jeune public|tout[- ]petits?)\b/, "Avec les enfants", enfants]
  ];
  // « match » : une rencontre, pas une randonnée ni un atelier rangés en « Sport » ; « Nantes / Toulouse », « Lyon - Pau » sont des matchs
  function match(e, t) {
    if (/\b(lotos?|motricite|gym|paris sport(ives?)?|ou encourager|trails?|randos?|randonn\w*|marches?|foulees?|courses?|croisieres?|ateliers?|stages?|camp|cours|debat|conferences?|gala|corrida|ekiden|marathons?|cross|visites?|initiation|expo\w*)\b|\bparis match\b|\bsport (proximite|dimanches?|nature|familles?|seniors?)\b/.test(t)) return false;
    return e.category === "Sport" && /\bmatch(e?s)?\b|\b(vs|contre|championnats?|coupe|tournoi|rugby|foot(ball)?|futsal|basket|hand(ball)?|hbc|hockey|volley)\b|\S ?\/ \S/.test(t) || /\bmatch(e?s)?\b/.test(t) && e.category !== "Expo";
  }
  // « Toulouse FC / OGC Nice » est du foot même si le titre ne le dit pas
  function foot(e, t) {
    if (/\blotos?\b/.test(t)) return false;
    return /\bfoot(ball)?\b|\bfutsal\b/.test(t) || match(e, t) && /\b(fc|afc|ogc|losc|psg|sco|asse|olympique (de )?(marseille|lyonnais))\b/.test(t) && !/\b(basket\w*|hand\w*|hbc|rugby|volley\w*|hockey)\b/.test(t);
  }
  // « 3 ans », « enfant de 8 ans » : l'âge écrit par l'organisateur (« dès 3 ans », « 6-10 ans »), jamais supposé. Un tarif (« gratuit jusqu'à 12 ans ») n'est pas un âge conseillé.
  var AGES = /(?:\b(?:de )?(\d{1,2})(?: ans)? ?(?:a|-|–|\/|et) ?(\d{1,2})|(?:\ba partir de(?: l'age de)?|@des(?: l'age de)?|\+) ?(\d{1,2})|(?:\b(?:mois|naissance) a|\b(?:enfants|petits)(?: ages)? (?:de moins de|jusqu'?a)) (\d{1,2})) ?ans\b/g;
  function age(q, r) {
    return q.replace(/(\bles )?\b(?:(?:pour|enfants?|bebes?|fille|fils|garcons?|ados?|age|de|d'|des|a) (?:un |une |mon |ma |mes )?)*(\d{1,2}) ans\b(?! de\b)/, function (x, les, n) { if (les || +n < 1 || +n > 17) return x; r.age = +n; return " "; });
  }
  function agePour(e, n) {
    if (e.isPlace) return false;
    var x = fold((e.title + " . " + (e.description || "")).replace(/d[èÈ]s(?= )/gi, "@des").replace(/’/g, "'")), m;   // « dès 10 ans », pas « tournée des 10 ans »
    AGES.lastIndex = 0;
    while ((m = AGES.exec(x))) {
      var a = m[4] ? 0 : +(m[3] || m[1]), b = m[4] ? +m[4] : m[3] ? (a >= 12 ? 99 : a + 7) : +m[2];
      if (a > b || /tarif|reduit|gratuit|€|euros?|moins|interdit/.test(x.slice(Math.max(0, m.index - 28), m.index)) || /^ ?:? ?\d+ ?(€|euros?)/.test(x.slice(AGES.lastIndex))) continue;
      if (n >= a && n <= b) return true;
    }
    return false;
  }
  // budget : « moins de 10 euros », « 15 € max », « pas cher » (15 € au plus, écrit dans la réponse). Un prix inconnu n'est jamais supposé bas.
  var PAS_CHER = 15;
  function budget(q, r) {
    q = q.replace(/\b(pas (trop )?cher(e|s|es)?|petits? (prix|budgets?)|bon marche)\b/g, function () { r.max = PAS_CHER; return " "; });
    return q.replace(/(?:\b(?:(?:a |pour )?(?:pas plus|moins|maximum|max|jusqu'? ?a|budget|sous)(?: de| d')?|a|pour) )?\b(\d{1,3})(?:[.,]\d{1,2})? ?(?:€|euros?\b)(?: ?(?:max(?:imum)?|ou moins)\b)?/, function (x, n, i, t) {
      if (/(^|[^s] )plus de $/.test(t.slice(0, i))) return x;   // « plus de 20 euros » : pas un maximum
      r.max = +n; return " ";
    });
  }
  function prixMini(e) {
    try { if (/^(free|libre)$/.test(eventPriceType(e))) return 0; } catch (x) {}
    var m = String(e.price || "").replace(/\bcat(?:[ée]gorie|\.)?\s*\d+/gi, " ").match(/\d+(?:[.,]\d+)?(?=(?:\s*(?:à|a|-|–|\/|et|ou)\s*\d+(?:[.,]\d+)?)*\s*(?:€|euros?\b))/gi);
    return m ? Math.min.apply(null, m.map(function (x) { return parseFloat(x.replace(",", ".")); })) : null;
  }
  // « quand il pleut » : ce qui se passe d'habitude en salle, sauf si le texte parle de plein air
  var PLUIE = /\b(quand il pleut|s'il pleut|il pleut|en cas de pluie|(les? )?jours? de pluie|(quand |par )?temps de pluie|sous la pluie|pluie|pluvieux|a l'abri|(en )?interieur)\b/;
  function abrite(e, t, h) { return /^(Expo|Exposition|Spectacles|Musique|Musique classique|Cinéma)$/.test(e.category) && !/plein air|exterieur|parade|deambul|balade|randonn|\bjardins?\b|\bparcs?\b|feu d.artifice|illuminations?|de rue\b/.test(h); }
  var CUMUL = ["Ados", "Avec les enfants", "En amoureux", "Entre amis"];
  function enfants(e, t, h) { return e.category !== "Soirée" && (e.category === "Famille" || /\benfants?\b|en famille|familial|jeune public|tout.petit|\bbebes?\b/.test(t) || /jeune public|en famille|spectacle familial|pour (les )?(petits|enfants|toute la famille)|des (l'age de )?[1-9] ans|a partir de [1-9] ans/.test(h) && !/interdit aux|adultes? (seulement|uniquement)|deconseille/.test(h) && (e.time || "") < "20:30"); }
  function drole(e, t, h) { return !/^(Expo|Exposition)$/.test(e.category) && drole0(e, t, h); }
  function drole0(e, t, h) { return e.kind === "humour" || /stand.?up|\bhumour|humorist|one.?(wo)?.?man|comedy club|fous? rires?|hilarant|desopilant/.test(h) || /\bcomedie\b(?![- ](musicale|francaise))/.test(t); }
  function amoureux(e, t, h) {
    if (/^(Famille|Sport|Marché|Brocante|Soirée)$/.test(e.category) || enfants(e, t, h) || /stand.?up|\bhumour|humorist|one.?(wo)?.?man|comedy club/.test(h) || /\bvisites?\b|celibat|divorce|rupture|\brater\b|connasse|emmerd|\b(ateliers?|stages?|cours|conferences?|reunions?)\b/.test(t)) return false;
    if (/\bcomedies?\b(?! musicale)|sketch|galeres|humour/.test(h.replace(/billetterie : .*/, "")) || /boui.?boui|comedy|cafe.?theatre|espace gerson|\bcomplexe du rire/.test(fold(e.place))) return false;   // café-théâtre : plutôt « Rire »
    if (/romanti|en amoureux|aux chandelles|candlelight|diner.(spectacle|concert|croisiere)/.test(h) || e.category === "Musique classique") return true;
    if (/\b(jazz|piano|acoustique|quatuor|gospel|orchestre|philharmoni\w*|symphoni\w*|violons?|vivaldi|opera|ballet)\b/.test(t)) return true;
    return e.category === "Spectacles" && (e.time || "") >= "18:00";
  }
  function amis(e, t, h) {
    if (e.category === "Famille" || enfants(e, t, h) || /\b(ateliers?|stages?|cours|conferences?|reunions?|messe|visites?|balades?|activites|seniors?)\b/.test(t)) return false;
    return /^(Soirée|Festival|Musique)$/.test(e.category) || drole(e, t, h) || /\bquiz|blind.?test|karaoke|escape game|jeux de societe|murder party|open mic|\bjam\b|scene ouverte|degustation/.test(t);
  }
  var VIDES = /^(a|au|aux|en|et|ou|le|la|les|l|un|une|des|du|de|d|pour|avec|sans|sur|dans|par|ce|cet|cette|ces|mon|ma|mes|nos|qui|que|quoi|qu|quel|quels|quelle|quelles|faire|fait|voir|aller|sortir|sorties?|idees?|evenements?|activites?|trucs?|choses?|je|j|on|nous|veux|cherche|envie|envies|y|il|t|est|c|s|se|passe|prochaine?s?|pres|chez|moi|ici|autour|ville|quelque|chose|seule?s?|the)$/;
  // mots corrigés s'ils sont tapés avec une seule faute (« cnocert », « demian ») et s'ils n'existent dans aucun titre
  var CONNUS = "concert concerts musique spectacle spectacles theatre expo exposition festival brocante marche soiree soirees gratuit gratuite gratuits enfants famille cinema humour demain weekend aujourd samedi dimanche vendredi mercredi jeudi lundi janvier fevrier decembre novembre".split(" ");
  // des mots de sortie bien écrits : « karting » n'est pas « Karine », « piscine » n'est pas « Pucine »
  var SURS = /^(piscines?|patinoires?|kartings?|bowlings?|poteries?|loteries?|lotos?|quines?|bingos?|yoga|pilates|zumba|salsa|bachata|kizomba|tango|guinguettes?|brunchs?|coutures?|tricot|zoos?|aquariums?|fermes?|jardins?|parcs?|plages?|chateaux?|musees?|galeries?|orgues?|piano|opera|ballets?|cirques?|magie|magiciens?|contes?|lectures?|poesie|peintures?|photos?|sculptures?|quiz|karaoke|laser|escalade|velos?|natation|football|rugby|basket|tennis|escape|games?|vins?|bieres?|fromages?|cuisines?|chocolats?|croisieres?|bateaux?|trains?|jazz|rock|rap|techno|electro|reggae|metal|gospel|chorales?)$/;
  function sur(w) { return SURS.test(w); }
  function uneFaute(a, b) {
    if (a === b || Math.abs(a.length - b.length) > 1) return false;
    var i = 0; while (i < a.length && a[i] === b[i]) i++;
    if (a.slice(i + 1) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) || a.slice(i) === b.slice(i + 1)) return true;
    return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
  }
  var mots = { n: -1, v: "", s: null };
  function titres() {
    var L = []; try { L = allEvents(); } catch (e) {}
    var v = ""; try { v = state.city; } catch (e) {}
    if (mots.n !== L.length || mots.v !== v) { mots = { n: L.length, v: v, s: new Set() }; L.forEach(function (e) { fold(e.title + " " + (e.place || "")).split(/[^a-z0-9]+/).forEach(function (w) { mots.s.add(w); }); }); }
    return mots.s;
  }
  function corrige(q) {
    var T = null;
    return q.replace(/[a-z]{5,}/g, function (w) {
      if (CONNUS.indexOf(w) >= 0) return w;
      var c = CONNUS.filter(function (k) { return k.length >= 5 && uneFaute(w, k); })[0]; if (!c) return w;
      T = T || titres(); return T.has(w) ? w : c;
    });
  }

  // date : { p: période du site, soir/matin/aprem }
  function quand(q, r) {
    var t = today(), m, a, b, q0 = q;
    function pris(re) { m = re.exec(q); if (m) q = q.slice(0, m.index) + " " + q.slice(m.index + m[0].length); return m; }
    if (pris(/\b(reveillon|soir|veille) de noel\b/)) { r.p = annee(12, 24); r.moment = "soir"; }
    else if (pris(/\bjour de noel\b/)) r.p = annee(12, 25);
    else if (pris(/\b(nouvel an|jour de l'? ?an|reveillon|saint[- ]sylvestre|st[- ]sylvestre)\b/)) { r.p = annee(12, 31); r.nye = true; }
    else if (pris(/\b(saint|st)[- ]valentin\b/)) { a = annee(2, 14); b = plus(a, -2); r.p = range(b < t ? t : b, a); r.valentin = a; }
    else if (pris(/\baujourd'? ?hui\b|\baujourd\b/)) r.p = "today";
    else if (pris(/\b(ce soir|cette nuit|tonight)\b/)) r.p = "wz-tonight";
    else if (pris(/\bapres[- ]demain\b/)) r.p = plus(t, 2);
    else if (pris(/\bdemain\b/)) r.p = "tomorrow";
    else if (pris(/\b(le |ce )?(week[- ]?end|we)( prochain)?\b/)) {
      if (m[3] && dow(t) !== 6 && dow(t) !== 0) { a = plus(t, 6 - dow(t)); a = plus(a, 7); r.p = range(a, plus(a, 1)); }
      else if (m[3]) { a = plus(t, dow(t) === 6 ? 7 : 6); r.p = range(a, plus(a, 1)); }
      else r.p = "wz-weekend";
    }
    else if (pris(/\bsemaine prochaine\b/)) { a = plus(t, (8 - (dow(t) || 7))); r.p = range(a, plus(a, 6)); }
    else if (pris(/\bcette semaine\b/)) r.p = range(t, plus(t, (7 - dow(t)) % 7));
    else if (pris(new RegExp("\\b(\\d{1,2})(?:er)? ?(" + MOIS.join("|") + ")(?: (20\\d\\d))?\\b"))) r.p = date(+m[1], MOIS.indexOf(m[2]) + 1, m[3]);
    else if (pris(/\b(\d{1,2})\/(\d{1,2})(?:\/(20\d\d))?\b/)) r.p = date(+m[1], +m[2], m[3]);
    else if (!/\bmardi gras\b/.test(q) && pris(new RegExp("\\b(" + JOURS.join("|") + ")( prochain)?(?: (\\d{1,2}))?\\b"))) r.p = m[3] ? leJour(+m[3]) : plus(t, (JOURS.indexOf(m[1]) - dow(t) + 7) % 7 || (m[2] ? 7 : 0));
    else if (pris(/\ble (\d{1,2})\b/)) r.p = leJour(+m[1]);
    else if (pris(new RegExp("\\b(?:en|au mois de?|mois de?|debut|fin) ?(" + MOIS.join("|") + ")\\b")) || pris(new RegExp("\\b(janvier|fevrier|avril|juin|juillet|aout|septembre|octobre|novembre|decembre)\\b"))) {
      a = MOIS.indexOf(m[1]) + 1; b = +t.slice(0, 4) + (a < +t.slice(5, 7) ? 1 : 0); r.mois = MOISF[a - 1];
      var d1 = b + "-" + p2(a) + "-01", d2 = b + "-" + p2(a) + "-" + new Date(Date.UTC(b, a, 0)).getUTCDate(); r.p = range(d1 < t ? t : d1, d2);
    }
    if (r.p && m && /\d/.test(m[0])) q = q.replace(new RegExp("\\b(" + JOURS.join("|") + ")\\b"), " ");   // « samedi 26 décembre »
    if (r.p === null) q = q0;   // « 32/13 » : pas une date
    // « thé dansant l'après-midi », sans date : l'après-midi, n'importe quel jour
    if (!r.p && q === q0 && /\S/.test(q.replace(/\b(l')?apres[- ]midi\b/, "")) && !/apres[- ]midis? dansant/.test(q) && pris(/\b(l'|en |dans l')?apres[- ]midi\b/)) r.moment = "après-midi";
    if (r.p && r.p !== "wz-tonight") { if (pris(/\b(au |le )?soir(ee)?\b/)) r.moment = "soir"; else if (pris(/\b(le )?matin\b/)) r.moment = "matin"; else if (pris(/\b(l')?(apres[- ]midi|aprem)\b/)) r.moment = "après-midi"; }
    return q;
    function leJour(j) { for (var i = 0; i < 62; i++) { var d = plus(t, i); if (+d.slice(8) === j) return d; } return null; }
    function annee(mo, j) { var d = t.slice(0, 4) + "-" + p2(mo) + "-" + p2(j); return d < t ? (+t.slice(0, 4) + 1) + d.slice(4) : d; }
    function date(j, mo, an) { if (mo < 1 || mo > 12 || j < 1 || j > new Date(Date.UTC(2028, mo, 0)).getUTCDate()) return null; var d = an ? an + "-" + p2(mo) + "-" + p2(j) : annee(mo, j); return new Date(d + "T12:00:00Z").toISOString().slice(0, 10) === d ? d : null; }
  }

  // heure : « à 20h », « vers 21h30 », « après 19h », « avant 18h », « entre 18h et 20h », « à midi », « dans 2 heures » -> r.heure = { a, b } en minutes
  function heure(q, r) {
    var H = "(\\d{1,2}) ?(?:h(?:eures?)?|:) ?(\\d{2})?(?![a-z0-9])", m;
    function mn(h, mi) { h = +h; mi = +(mi || 0); return h > 24 || mi > 59 ? null : h * 60 + mi; }
    function soir(x) { return x != null && x < 720 && (r.moment === "soir" || r.p === "wz-tonight") ? x + 720 : x; }   // « demain soir à 8h » = 20 h
    function dit(x) { return x === 720 ? "midi" : x === 1440 ? "minuit" : Math.floor(x / 60) % 24 + " h" + (x % 60 ? " " + p2(x % 60) : ""); }
    function pose(a, b, d) { r.heure = { a: a, b: b, d: d }; q = q.slice(0, m.index) + " " + q.slice(m.index + m[0].length); }
    var x, y;
    if (!/apres[- ]midi/.test(q)) q = q.replace(/\bmidi\b/, "12h");
    q = q.replace(/\bminuit\b/, "24h");
    if ((m = new RegExp("\\bdans (une|un|\\d{1,2}) ?h(?:eures?)?\\b").exec(q))) { var n = new Date(); try { n = new Date(n.toLocaleString("en-US", { timeZone: window.__wzFuseau || "Europe/Paris" })); } catch (e) {} x = n.getHours() * 60 + n.getMinutes() + (+m[1] || 1) * 60; if (x < 1440) { if (!r.p) r.p = "today"; pose(x - 30, x + 60, "vers " + dit(Math.round(x / 30) * 30)); } return q; }
    if ((m = new RegExp("\\b(?:entre|de) (\\d{1,2}) ?(?:h(?:eures?)?|:)? ?(\\d{2})? (?:et|a) " + H).exec(q))) { x = soir(mn(m[1], m[2])); y = soir(mn(m[3], m[4])); if (x != null && y != null && x < y) { pose(x, y, "entre " + dit(x) + " et " + dit(y)); return q; } }
    if ((m = new RegExp("\\b(a partir de|des|apres|avant|jusqu'?a|vers|autour de|a|pour)? ?(?:les )?" + H).exec(q)) || (m = /\b(vers|apres|avant|a partir de) (\d{1,2})()(?! ?(ans?|euros?|e|km|min|minutes?|jours?)\b)(?![\d€\/])\b/.exec(q))) {
      x = soir(mn(m[2], m[3])); if (x == null || !m[1] && /^ ?(de|du|des|non)\b/.test(q.slice(m.index + m[0].length))) return q;   // « 24h du Mans », « 2h de marche » : pas une heure
      var k = m[1] || "a";
      if (/partir|des|apres/.test(k)) pose(x, 1440, "à partir de " + dit(x)); else if (/avant|jusqu/.test(k)) pose(0, x, "avant " + dit(x));
      else if (/vers|autour/.test(k)) pose(x - 60, x + 90, "vers " + dit(x)); else pose(x - 30, x + 60, "à " + dit(x));
    }
    return q;
  }
  function min(t) { var m = /^(\d{1,2})[:h](\d{2})/.exec(String(t || "")); return m && t !== "00:00" ? +m[1] * 60 + +m[2] : null; }
  function aLHeure(e, h) {
    var d = min(e.horaires && e.horaires.debut || e.time), f = min(e.horaires && e.horaires.fin); if (d == null) return false;
    if (d >= h.a && d <= h.b) return true;
    // déjà ouvert à cette heure-là : expo, marché, brocante
    return /^(Expo|Exposition|Marché|Marché de Noël|Brocante)$/.test(e.category) && d < h.a && h.a + 30 < (f != null ? f : Math.min(d + 240, 1080));
  }

  // une autre ville dans la phrase : proposée par un bouton, jamais changée toute seule (« Nice », « Tours » sont aussi des mots)
  function ville(q, r) {
    var C; try { C = CITIES; } catch (e) { return q; }
    var ici = ""; try { ici = state.city; } catch (e) {}
    var s = " " + q.replace(/[^a-z0-9]+/g, " ").trim() + " ", best = null;
    Object.keys(C).forEach(function (k) { var n = fold(C[k].name).replace(/[^a-z0-9]+/g, " ").trim().replace(/^(le|la|les) /, ""); if (n.length > 2 && s.indexOf(" " + n + " ") >= 0 && (!best || n.length > best.n.length)) best = { k: k, n: n }; });
    if (!best) return q;
    if (best.k === ici) return s.replace(" " + best.n + " ", " ");
    r.ville = { cle: best.k, nom: C[best.k].name, sans: (" " + r.tape.replace(/[^a-z0-9\/]+/g, " ") + " ").replace(new RegExp(" ((a|au|aux|vers|sur) )?" + best.n + " "), " ").trim() };
    return q;
  }

  var memo = { q: null, j: "", v: "", n: null, r: null };
  function lire(txt) {
    var v = "", n = !!window.__wzDataLoading; try { v = state.city; } catch (e) {}
    if (memo.q === txt && memo.v === v && memo.n === n && memo.j === today()) return memo.r;
    var r = { p: null, moment: "", nye: false, heure: null, types: [], gratuit: false, max: null, abri: false, age: null, ville: null }, q = corrige(fold(txt).replace(/\s+/g, " ").trim()); r.tape = q;
    q = budget(q, r);
    q = age(q, r);
    q = q.replace(PLUIE, function () { r.abri = true; return " "; });
    if (/\b(musees?|bars?|restos?|restaurants?)\b/.test(q)) q = q.replace(/\bouverte?s?\b/, " ");
    q = quand(q, r);
    q = heure(q, r);
    q = q.replace(/\b(gratuite?s?|gratos|free)\b/g, function () { r.gratuit = true; return " "; });
    TYPES.forEach(function (T) { if (T[0].test(q)) { r.types.push(T); q = q.replace(new RegExp(T[0].source, "g"), " "); } });
    q = ville(q, r);
    r.reste = q.split(/[^a-z0-9]+/).filter(function (w) { return w && !VIDES.test(w); }).join(" ");
    var W = r.reste.split(" "); r.mots = txt.split(/[\s,;:!?]+/).filter(function (w) { return fold(w).split(/[^a-z0-9]+/).some(function (x) { return x && W.indexOf(x) >= 0; }); }).join(" ") || r.reste;   // tels que tapés, avec les accents
    r.compris = !!(r.p || r.moment || r.heure || r.types.length || r.gratuit || r.max != null || r.abri || r.age);
    r.vide = !r.compris && !r.reste;     // que des petits mots (« quoi faire ») : tout montrer
    r.entier = fold(txt).trim();
    memo = { q: txt, j: today(), v: v, n: n, r: r };
    return r;
  }

  var textes = new WeakMap();
  function texte(e) { var c = textes.get(e), n = (e.description || "").length; if (!c || c.n !== n) { c = { n: n, t: fold(e.title) }; c.h = c.t + " " + fold(e.description); textes.set(e, c); } return c; }
  function garde(e, r) {
    var c = texte(e);
    if (r.entier.length > 3 && !r.age && (" " + c.t.replace(/[^a-z0-9]+/g, " ")).indexOf(" " + r.entier.replace(/[^a-z0-9]+/g, " ").trim()) >= 0 && !r.types.some(function (T) { return CUMUL.indexOf(T[1]) >= 0 || /^(Matchs|Foot)/.test(T[1]); })) return true;   // « En famille » : une envie, pas un titre
    if (r.gratuit) { try { if (eventPriceType(e) !== "free") return false; } catch (x) {} }
    if (r.max != null) { var pm = prixMini(e); if (pm == null || pm > r.max) return false; }
    if (r.abri && !abrite(e, c.t, c.h)) return false;
    if (r.age && !agePour(e, r.age)) return false;
    if (r.moment && !e.isPlace) { var h = e.time || ""; if (!h || h === "00:00") return false; if (r.moment === "soir" ? h < "17:00" && h > "04:00" : r.moment === "matin" ? h >= "12:00" || h < "05:00" : h < "12:00" || h >= "18:00") return false; }
    if (r.heure && !e.isPlace && !aLHeure(e, r.heure)) return false;
    if (r.nye && !(e.category === "Soirée" || /nouvel an|jour de l.an|reveillon|sylvestre|new year|\bnye\b|2027|31 dec/.test(c.t))) return false;
    if (r.valentin && !/valentin/.test(c.t) && !(e.date === r.valentin && amoureux(e, c.t, c.h))) return false;   // le 14 février, pas n'importe quel concert
    // plusieurs types : « brocante marché » = l'un ou l'autre ; « spectacle enfants » = les deux
    var cumul = r.types.filter(function (T) { return CUMUL.indexOf(T[1]) >= 0; }), aut = r.types.filter(function (T) { return CUMUL.indexOf(T[1]) < 0; });
    if (!cumul.every(function (T) { return T[2](e, c.t, c.h); })) return false;
    // « pièce de théâtre comique », « spectacle humour » : du théâtre ou un spectacle, ET drôle
    var noms = aut.map(function (T) { return T[1]; }), deux = aut.length === 2 && noms.indexOf("Humour") >= 0 && (noms.indexOf("Théâtre") >= 0 || noms.indexOf("Spectacles") >= 0);
    return !aut.length || aut[deux ? "every" : "some"](function (T) { return T[2](e, c.t, c.h); });
  }

  // rien trouvé : ce qui ressemble le plus à la demande. Rend { l, dit } ou null.
  // L : toutes les sorties du moment demandé ; r : la phrase lue ; quel : « Le même jour » ou « Bientôt »
  var VOISINS = [
    [/\b(celibataires?|celibs?|speed[ -]?dating)\b/, "des soirées", function (e) { return e.category === "Soirée"; }],
    [/\b(ados?|adolescente?s?)\b/, "des sorties en famille", function (e, t, h) { return enfants(e, t, h); }],
    [/\b(foot(ball)?|rugby|basket|hand(ball)?|tennis|volley|hockey|course|running|yoga|fitness)\b/, "du sport", function (e) { return e.category === "Sport"; }],
    [/\b(randonn?ees?|rando|balades?|promenades?|marcher|nature)\b/, "des balades", function (e, t) { return /\bbalade|\brando|promenade|marche nordique/.test(t); }],
    [/\b(randonn?ees?|rando|balades?|promenades?|marcher|nature|visites?|guidees?)\b/, "des balades et des visites", function (e, t) { return /balade|\brando|promenade|visite/.test(t); }],
    [/\b(danse|salsa|bachata|kizomba|tango|swing|rock|zumba|bals?|dansants?|dancing|dj|techno|electro)\b/, "de quoi danser", function (e, t) { return e.category === "Soirée" || /\b(danse|danser|bal|salsa|bachata|tango|swing)\b/.test(t); }],
    [/\b(jazz|rap|metal|chorale|gospel|opera|classique|piano|chanson|reggae|blues)\b/, "de la musique", function (e) { return /^Musique/.test(e.category); }],
    [/\b(magie|magicien|cirque|ballet|marionnettes?|conte|theatre)\b/, "des spectacles", function (e) { return e.category === "Spectacles"; }],
    [/\b(musees?|peinture|photos?|galeries?|art|sculpture)\b/, "des expos", function (e) { return /^Expo/.test(e.category); }],
    [/\b(noel|sapin|pere noel)\b/, "des sorties en famille", function (e, t, h) { return enfants(e, t, h); }]
  ];
  function proches(L, r, quel) {
    var W = r.reste ? r.reste.split(" ").filter(function (w) { return w.length > 2; }) : [];
    function essai(o) { var q = Object.assign({}, r, { entier: "", reste: "" }, o); return L.filter(function (e) { return garde(e, q); }); }
    var l, sujet = r.types.length || r.abri, mots = r.reste ? "Rien pour « " + r.mots + " ». " : "", bas = quel.toLowerCase();
    // plusieurs mots : les sorties qui en ont le plus (au moins la moitié)
    if (W.length > 1) {
      var N = {}, haut = 0; l = essai({});
      l.forEach(function (e) { var h = " " + texte(e).t + " " + fold(e.place), n = W.filter(function (w) { return h.replace(/[^a-z0-9]+/g, " ").indexOf(" " + w.replace(/s$/, "")) >= 0; }).length; N[e.id] = n; haut = Math.max(haut, n); });
      if (haut * 2 >= W.length && haut) return { l: l.filter(function (e) { return N[e.id] === haut; }), dit: "Rien avec tous ces mots. " + quel + ", ce qui s’en approche :" };
    }
    if (r.reste && sujet && (l = essai({})).length) return { l: l, dit: mots + quel + ", le même genre :" };
    if ((r.heure || r.moment) && !r.reste && (l = essai({ heure: null, moment: "" })).length) return { l: l, dit: "Rien à cette heure-là. " + quel + ", à un autre moment :" };
    if (r.max != null && !r.reste && (l = essai({ max: null })).length) return { l: l, dit: "Aucun prix annoncé à " + r.max + " € ou moins. " + quel + ", prix plus élevé ou à vérifier :" };
    var petits = r.age ? essai({ age: null }).filter(function (e) { var c = texte(e); return enfants(e, c.t, c.h); }) : [], avecMots = W.length ? petits.filter(function (e) { var t = " " + texte(e).t.replace(/[^a-z0-9]+/g, " "); return W.every(function (w) { return t.indexOf(" " + w) >= 0; }); }) : [];   // « atelier 10 ans » : d'abord les ateliers
    if ((l = avecMots.length ? avecMots : petits).length) return { l: l, dit: "Aucun âge annoncé pour " + r.age + " an" + (r.age > 1 ? "s" : "") + ". " + quel + ", avec les enfants (âge à vérifier) :" };
    if (r.reste) for (var i = 0; i < VOISINS.length; i++) if (VOISINS[i][0].test(r.reste)) {
      l = essai({ types: [], heure: null, moment: "" }).filter(function (e) { var c = texte(e); return VOISINS[i][2](e, c.t, c.h); });
      if (l.length) return { l: l, dit: mots + quel + ", " + VOISINS[i][1] + " :" };
    }
    if (sujet && (l = essai({ heure: null, moment: "", max: null, gratuit: false })).length) return { l: l, dit: "Rien d’exact. " + quel + ", le même genre :" };
    if (r.valentin && (l = essai({ valentin: null, reste: "" }).filter(function (e) { var c = texte(e); return amoureux(e, c.t, c.h); })).length) return { l: l, dit: "Pas encore de sortie annoncée pour la Saint-Valentin. " + quel + ", pour une sortie à deux :" };
    // « randonnée », « bal » : reconnus comme types, mais aucune sortie de ce genre
    if (sujet && !r.reste) for (var j = 0; j < VOISINS.length; j++) if (VOISINS[j][0].test(r.tape)) {
      l = essai({ types: [], heure: null, moment: "" }).filter(function (e) { var c = texte(e); return VOISINS[j][2](e, c.t, c.h); });
      if (l.length) return { l: l, dit: "Rien d’exact. " + quel + ", " + VOISINS[j][1] + " :" };
    }
    return null;
  }

  // phrase courte : « Concerts · demain · gratuit »
  function dire(r) {
    var l = r.types.map(function (T) { return T[1]; }), d = "";
    if (r.valentin) d = "Saint-Valentin, jusqu’au 14 février";
    else if (r.nye) d = "Nouvel An, 31 décembre";
    else if (r.mois) d = "en " + r.mois;
    else if (r.p) d = { today: "aujourd’hui", "wz-tonight": "ce soir", tomorrow: "demain", "wz-weekend": "ce week-end" }[r.p] || (/^range/.test(r.p) ? "du " + court(r.p.slice(6, 16)) + " au " + court(r.p.slice(17)) : new Date(r.p + "T12:00:00Z").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).replace(/ 1 /, " 1er "));
    if (d) l.push(d + (r.moment ? (r.p === "tomorrow" ? " " : r.moment === "après-midi" ? ", l’" : ", le ") + r.moment : ""));
    else if (r.moment) l.push(r.moment === "après-midi" ? "l’après-midi" : "le " + r.moment);
    if (r.heure) l.push(r.heure.d);
    if (r.abri) l.push("plutôt en intérieur");
    if (r.age) l.push("annoncé pour " + r.age + " an" + (r.age > 1 ? "s" : ""));
    if (r.gratuit) l.push("gratuit");
    if (r.max != null) l.push(r.max + " € ou moins");
    if (r.reste) l.push("« " + r.mots + " »");
    var s = l.join(" · "); return s.charAt(0).toUpperCase() + s.slice(1);
    function court(i) { return +i.slice(8) + " " + MOISF[+i.slice(5, 7) - 1]; }
  }
  // chargé après l'accueil (plus-tard.js) : l'objet de recherche-attente.js est gardé, ceux qui le tiennent déjà ont les vraies fonctions
  window.WzRecherche = Object.assign(window.WzRecherche || {}, { lire: lire, garde: garde, dire: dire, proches: proches, sur: sur, attente: false });
  // une phrase déjà commencée est relue
  if (typeof document !== "undefined" && document.querySelectorAll) [].forEach.call(document.querySelectorAll("#nv-q,#nv-rq"), function (i) { if (i.value.trim()) i.dispatchEvent(new Event("input", { bubbles: true })); });
})();
