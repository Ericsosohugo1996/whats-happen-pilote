// ---- « Surprends-moi » : une enveloppe à ouvrir (déc. 2026) ----
// Un toucher ouvre l'enveloppe : une vraie sortie, avec sa vraie photo, apparaît en grand (ou le dessin Whazup s'il n'y a pas de vraie photo). 3 enveloppes par jour et par ville.
// Le choix des sorties reste celui de idea.js (window.__wzSurpriseApi) ; ici, seulement l'écran. Rien à proposer : l'ancien écran s'ouvre.
// Sur le téléphone du visiteur : « wz-surprise-jour » garde les enveloppes ouvertes aujourd'hui (rien n'est envoyé).
// « Maintenant » (d'office) : faisable tout de suite, tout près ; la position n'est demandée qu'ici, elle reste sur le téléphone et n'est pas gardée. « Plus tard » : la suite, jusqu'au week-end.
// « wz-surprise-suivi » : les surprises choisies avec « J'y vais », pour proposer le lendemain de les garder dans le carnet (14 jours, 5 au plus, rien n'est envoyé).
// POUR ANNULER : retirer la ligne <script src="nouveau/surprise.js"> dans index.html, l'ancien écran revient.
(function () {
  "use strict";
  var MAX = 3, KEY = "wz-surprise-jour", IMG = "/nouveau/bonhomme/";
  var noel = new Date() < new Date(2027, 0, 1);   // même bonnet, même date de fin que le bonhomme d'ouverture
  var calme = false; try { calme = matchMedia("(prefers-reduced-motion:reduce)").matches; } catch (e) {}
  var host = null, R = null, G = null, run = 0, focusBack = null, pose = null, avant = null, refus = false;   // pose : position prise pour cet écran seulement ; refus : ne pas redemander aujourd'hui dans cette page. G : la partie en cours
  function api() { return window.__wzSurpriseApi; }
  function mesure(g) { try { if (typeof window.__wzGeste === "function") window.__wzGeste(g); else (window.__wzGestes = window.__wzGestes || []).push(g); } catch (e) {} }   // un simple total, sans la sortie ni la personne (retours.js)
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function $(q) { return R.querySelector(q); }
  function D(n) { return window.__wzIsoDay(n); }
  function mins(t) { var m = /^(\d{1,2})\s*[:h]\s*(\d{2})?/.exec(String(t || "")); return m && +m[1] < 24 ? +m[1] * 60 + +(m[2] || 0) : null; }
  function hh(t) { var m = mins(t); return m == null ? "" : Math.floor(m / 60) + " h" + (m % 60 ? " " + String(m % 60).padStart(2, "0") : ""); }

  // une commune cherchée à la main occupe la place de la position (local-areas.js) : ce n'est pas là qu'est la personne
  function commune() { var L = window.__wzLocal, u = state.userPos; return L && u && L.lat === u.lat && L.lng === u.lng ? L : null; }
  function moi() { return !!state.userPos && !commune(); }
  function nomVille() { var L = commune(), c = CITIES[state.city]; return L ? L.label : c ? c.name : ""; }

  // ---------- les enveloppes ouvertes aujourd'hui, ville par ville ----------
  function place() { var u = pose ? avant : state.userPos, L = window.__wzLocal; return u ? L && L.lat === u.lat && L.lng === u.lng ? "c:" + L.label : "autour" : String(state.city || ""); }
  function opened() { try { var j = JSON.parse(localStorage.getItem(KEY) || "null"); return j && j.d === D(0) && Array.isArray(j.v[place()]) ? j.v[place()] : []; } catch (e) { return []; } }
  function markOpened(id) {
    if (G.ids.indexOf(id) === -1) G.ids.push(id);
    try { var j = JSON.parse(localStorage.getItem(KEY) || "null"); if (!j || j.d !== D(0) || !j.v) j = { d: D(0), v: {} }; j.v[place()] = G.ids; localStorage.setItem(KEY, JSON.stringify(j)); } catch (e) {}
  }

  // ---------- photos : seulement de vraies photos assez grandes, chargées pendant que l'enveloppe est fermée ----------
  function load(u, ms) {
    return new Promise(function (ok) {
      var im = new Image(), t = setTimeout(function () { ok(null); }, ms);
      im.referrerPolicy = "no-referrer";
      im.onload = function () { clearTimeout(t); ok(im); }; im.onerror = function () { clearTimeout(t); ok(null); };
      im.src = u;
    });
  }
  function photo(ev) {
    var u = String(ev.photo || ""); if (!u) return Promise.resolve(null);
    u = window.__wzPhotoReduite && window.__wzPhotoReduite(u) || u;   // Wikimedia refuse ses images en taille d'origine
    var small = /^https?:/i.test(u) && !/wsrv\.nl|whazup\.fr|firebase/i.test(u) ? "https://wsrv.nl/?url=" + encodeURIComponent(u) + "&w=900&we&output=webp&q=78" : "";   // même service de réduction que les cartes
    if (!small) return load(u, 4000);
    return new Promise(function (ok) {   // image réduite d'abord ; si elle échoue ou traîne, l'image d'origine part aussi : la première arrivée gagne
      var left = 1, started = false;
      function end(im) { left--; if (im) ok(im); else if (!started) other(); else if (left <= 0) ok(null); }
      function other() { if (started) return; started = true; left++; load(u, 4000).then(end); }
      setTimeout(other, 1200); load(small, 4000).then(end);
    });
  }
  function good(im) { var w = im && im.naturalWidth, h = im && im.naturalHeight; return !!w && w >= 440 && h >= 260 && w / h < 2.9; }
  // la prochaine belle sortie : 4 photos demandées à la fois ; l'ordre de la liste compte, sauf si une photo se fait attendre.
  // Sans vraie photo, ou si elle ne charge pas : le dessin Whazup. « Maintenant » : à son rang (le plus près d'abord) ; « Plus tard » : une photo qui a échoué passe à la fin.
  function find() {
    var lot = G.list.splice(0, 4), g = G, now = g.mode === "now"; if (!lot.length) return Promise.resolve(g.ratees.shift() || null);
    return new Promise(function (ok) {
      var ims = [], n = 0, fini = false, tard = 0;
      function bon(i) { return ims[i] !== undefined && (good(ims[i]) || lot[i].sansPhoto || now); }
      function look() {
        if (fini) return; var hit = -1, i, trou = false;
        for (i = 0; i < lot.length; i++) {
          if (ims[i] === undefined) { if (!tard) break; trou = true; continue; }
          if (bon(i) && (good(ims[i]) || !trou || tard > 1)) { hit = i; break; }   // un dessin ne passe pas devant une photo encore en route
        }
        if (hit >= 0) {
          fini = true; var im = good(ims[hit]) ? ims[hit] : null; lot[hit].src = im ? im.src : ""; lot[hit].ratio = im ? im.naturalWidth / im.naturalHeight : 0;
          g.list = lot.filter(function (x, k) { return k !== hit && (ims[k] === undefined || bon(k)); }).concat(g.list); reste(function (k) { return k !== hit; }); ok(lot[hit]);
        } else if (n === lot.length) { fini = true; reste(function () { return true; }); ok(null); }
      }
      function reste(q) { lot.forEach(function (x, k) { if (q(k) && ims[k] !== undefined && !bon(k)) { x.src = ""; g.ratees.push(x); } }); }
      lot.forEach(function (x, i) { (x.sansPhoto ? Promise.resolve(null) : photo(x.ev)).then(function (im) { ims[i] = im; n++; look(); }); });
      setTimeout(function () { tard = 1; look(); }, 900); setTimeout(function () { tard = 2; look(); }, 2500);
    }).then(function (x) { return x || (g === G ? find() : null); });
  }
  function prepare() { if (!G.next) G.next = find(); return G.next; }

  // ---------- mots : tout vient des données de la sortie, rien n'est inventé ----------
  function dayWord(ev) {
    if (ev.date === D(0)) return mins(ev.time) >= 17 * 60 ? "Ce soir" : "Aujourd’hui";
    if (ev.date === D(1)) return mins(ev.time) >= 17 * 60 ? "Demain soir" : "Demain";
    var s = new Date(ev.date + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long" }); return s.charAt(0).toUpperCase() + s.slice(1);
  }
  function openFrom(ev) { return api() && api().ouverte ? api().ouverte(ev) : ev.category === "Expo" || ev.category === "Marché" || ev.category === "Brocante"; }   // une visite guidée rangée en « Expo » a une heure de début
  function nowM() { var n = new Date(); return n.getHours() * 60 + n.getMinutes(); }
  // ouvert en ce moment : l'heure de fermeture (idea.js ne dit « ouvert » que si elle est connue)
  function ouvert(ev) { return api() && api().etat && !ev.isPlace && api().etat(ev) === "ouvert" ? hh(ev.horaires.fin) : ""; }
  function when(ev) { return ouvert(ev) ? "Ouvert jusqu’à " + ouvert(ev) : dayWord(ev) + (openFrom(ev) ? ", dès " : ", ") + hh(ev.time); }
  function far(km) { return km == null || isNaN(km) ? "" : km < .95 ? "À " + Math.max(100, Math.round(km * 10) * 100) + "\u00a0m" : "À " + (km < 10 ? String(Math.round(km * 10) / 10).replace(".", ",") : Math.round(km)) + "\u00a0km"; }
  // sans position, la distance part du centre de la ville : on le dit, et qu'elle est approximative (en dessous de 300 m, l'adresse n'est peut-être connue qu'à peu près)
  function dist(ev) { var f = ev.approx ? "" : far(ev.distance); return !f || moi() ? f : ev.distance < .3 ? "Vers le centre" : f.replace("À ", "À environ ") + " du centre"; }
  function lieu(p) { var a = String(p || "").split(",").map(function (s) { return s.replace(/\b\d{5}\b/, "").trim(); }).filter(function (s) { return s && s !== "France"; }), z = a[a.length - 1]; return a.length < 2 || a[0].indexOf(z) !== -1 ? a[0] || "" : a[0] + ", " + z; }
  // le titre, sans le nom du lieu répété à la fin (« Le Bourgeois Gentilhomme - Comédie Tour Eiffel, Paris ») : le lieu est écrit juste en dessous
  function titre(ev) {
    var t = String(ev.title || "").trim(); try { if (window.WzSelection) t = window.WzSelection.titre(ev, true) || t; } catch (e) {}   // comme sur la fiche : sans la date répétée
    var m = /^(.{4,})\s+[-–—|@]\s+([^–—|@]{4,})$/.exec(t);
    function n(x) { return String(x || "").toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, " ").replace(/^ (la|le|l) /, " ").trim(); }
    var salle = n(String(ev.place || "").split(",")[0]), fin = m ? n(m[2]) : "";
    return m && salle.length > 3 && !/^march[ée]s?$/i.test(m[1]) && (fin.indexOf(salle) === 0 || salle.length > 5 && fin.indexOf(salle) > 0 || fin.length > 5 && salle.indexOf(fin) === 0) ? m[1] : t;
  }
  function free(ev) { return /^gratuit\s*$/i.test(String(ev.price || "")); }
  var MOT = { "Musique": "En musique", "Soirée": "Pour vibrer", "Spectacles": "Sur scène", "Théâtre": "Sur scène", "Festival": "En fête", "Marché": "À flâner", "Expo": "À regarder", "Sport": "Pour vibrer", "Famille": "Petits et grands", "Brocante": "À chiner" };
  function clues(x) { return [when(x.ev), dist(x.ev).replace("À environ ", ""), free(x.ev) ? "Gratuit" : x.ev.atouts || MOT[x.ev.category] || ""].filter(Boolean); }
  // le titre de l'enveloppe donne le ton, sans rien dévoiler
  var TON = { "Musique": "On monte le son ?", "Soirée": "On sort ?", "Spectacles": "Le rideau va se lever", "Théâtre": "Le rideau va se lever", "Festival": "Ça sent la fête", "Marché": "On va flâner ?", "Expo": "Ouvre grand les yeux", "Sport": "Ça va vibrer", "Famille": "Petits et grands, suivez-moi", "Brocante": "On va chiner ?", "Bar": "On va boire un verre ?" };
  function dateWord(iso) {
    if (iso === D(0)) return "aujourd’hui"; if (iso === D(1)) return "demain";
    return new Date(iso + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  }
  // les dates qui restent, quand la fiche donne ses périodes ou ses jours d'ouverture ET une date de fin
  // on cherche jusqu'à la date de fin : en s'arrêtant à 40 jours, une sortie mensuelle annonçait « dernière date » à tort
  function left(ev) {
    var end = ev.dateFin || ev.dateEnd; if (!end || !(ev.periodes || (ev.jours && ev.jours.length))) return null;
    var out = [], d = new Date(ev.date + "T12:00:00Z");
    for (var i = 0; i < 800 && out.length < 5; i++, d.setUTCDate(d.getUTCDate() + 1)) {
      var iso = d.toISOString().slice(0, 10); if (iso > end) break;
      if (ev.jours && ev.jours.length && ev.jours.indexOf(d.getUTCDay()) === -1) continue;
      if (ev.periodes && !ev.periodes.some(function (p) { return iso >= p[0] && iso <= p[1]; })) continue;
      out.push(iso);
    }
    return out;
  }
  // une fiche par heure de début (« tms-spectacle-2000 », « oa-123-2026-12-10 » et « oa-123-2026-12-10-h2000 ») : d'autres dates peuvent être sur l'autre fiche, on n'annonce alors aucune fin
  function autreHeure(ev) {
    function base(id) { return String(id).replace(/^(tms-.+)-\d+$/, "$1").replace(/-h\d{4}$/, ""); }
    var moi = base(ev.id);
    try { return allEvents().some(function (e) { return e.id !== ev.id && base(e.id) === moi && (e.dateFin || e.dateEnd || e.date) >= D(0); }); } catch (e) { return false; }
  }
  function why(x) {
    var ev = x.ev, marche = ev.category === "Marché", l = marche ? null : left(ev), end = marche ? "" : ev.dateFin || ev.dateEnd;   // un marché revient : jamais « dernière date »
    if (G && G.mode === "now" && ouvert(ev)) return "Ouvert jusqu’à " + ouvert(ev);
    if ((l || end) && autreHeure(ev)) l = end = null;
    if (l && l[0] === ev.date) {
      if (l.length === 1) return "Dernière date annoncée : " + dateWord(l[0]);
      if (l.length <= 3) return "Plus que " + l.length + " dates : " + l.slice(0, -1).map(dateWord).join(", ") + " et " + dateWord(l[l.length - 1]);
    }
    if (end && end > ev.date && (new Date(end) - new Date(D(0))) / 864e5 <= 10) return "Bientôt fini : " + (end === D(1) ? "jusqu’à demain" : "jusqu’au " + dateWord(end));
    if (ev.date === D(0) && !openFrom(ev)) { var n = new Date(), d = mins(ev.time) - n.getHours() * 60 - n.getMinutes(); if (d > 0 && d < 120) return "Ça commence dans " + (d < 60 ? d + " minutes" : "1 h" + (d > 60 ? " " + String(d - 60).padStart(2, "0") : "")) + (moi() && tropJuste(ev) ? " : trop juste à pied" : ""); }
    if (ouvert(ev)) return "Ouvert jusqu’à " + ouvert(ev);
    if (moi() && !ev.approx && ev.distance < 1) return "Tout près : " + far(ev.distance).replace("À ", "à ");
    return "";
  }
  function accordGouts() { return api() && api().gouts ? api().gouts.accord() : ""; }
  // au moins deux sorties de ce genre gardées par la personne (idea.js, « goûts »)
  var AIME = { "Musique": "la musique", "Soirée": "sortir", "Spectacles": "les spectacles", "Théâtre": "le théâtre", "Festival": "les festivals", "Expo": "les expos", "Sport": "le sport", "Famille": "les sorties en famille", "Marché": "les marchés", "Brocante": "les brocantes" };
  // sur la surprise ouverte, toujours une raison : la plus forte si on la connaît, sinon ce que disent le prix, la distance ou le genre, et le jour
  function raison(x) {
    var w = why(x); if (w) return w;
    var ev = x.ev, j = dayWord(ev), k = j.charAt(0).toLowerCase() + j.slice(1), km = G.ami || ev.approx ? null : ev.distance;
    if (x.gout && !G.ami && accordGouts() === "oui" && AIME[ev.category]) return "Tu aimes " + AIME[ev.category] + ", et c’est " + k;
    if (free(ev)) return "Gratuit, et c’est " + k;
    if (km != null && moi() && km <= 3) return far(km) + " de toi, " + k;
    if (km != null && !moi() && km >= .3 && km <= 1.5) return "Près du centre, " + k;   // en dessous de 300 m, l'adresse n'est peut-être connue qu'à peu près
    return MOT[ev.category] ? MOT[ev.category] + ", " + k : j + (openFrom(ev) ? ", dès " : ", à ") + hh(ev.time);
  }
  // le prix connu, comme sur la fiche ; sinon la phrase choisie par Eric. Un marché n'a pas de billet d'entrée : rien
  function prix(ev) {
    var f = window.wzPrixFiche ? window.wzPrixFiche(ev) : null, t = String((f ? f.texte : ev.price) || "").replace(/\s+/g, " ").trim();
    if (!t || /^(voir sur place|non précisé|billetterie\b.*|prix à vérifier.*|[\d.,]+)$/i.test(t)) return ev.category === "Marché" ? "" : ev.duSoir ? "Prix à voir sur place" : "Prix à vérifier avec l’organisateur";
    if (t.length > 48 || /^prix : voir/i.test(t)) return "Prix : voir la fiche";
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  // une ligne pour le jour, l'heure et la distance, une autre pour le lieu
  // au-delà de 2 km, l'ordre de grandeur du trajet, seulement si la position est connue (4,8 min par km à vol d'oiseau, arrondi aux 5 min du dessus)
  // à 2 km ou moins, seulement si on arriverait après le début en marchant
  function velo(ev) { return moi() && !ev.approx && (ev.distance > 2 || tropJuste(ev)) && ev.distance <= 10 ? ", environ\u00a0" + Math.ceil(ev.distance * 4.8 / 5) * 5 + "\u00a0min\u00a0à\u00a0vélo" : ""; }
  // une sortie à heure fixe, aujourd'hui, où l'on n'arrive pas à temps à pied (idea.js : à vélo ou en transport, si)
  function tropJuste(ev) { return !ev.approx && !!(api() && api().aPied) && !ev.isPlace && ev.date === D(0) && !openFrom(ev) && mins(ev.time) > nowM() && ev.distance <= 2 && nowM() + api().aPied(ev.distance) > mins(ev.time); }
  function quand(ev) { return ev.duSoir ? dist(ev) + velo(ev) : [dayWord(ev) + (hh(ev.time) ? (openFrom(ev) ? ", dès " : ", ") + hh(ev.time) : ""), G.ami ? "" : dist(ev).replace(/^À/, "à").replace(/^V/, "v") + velo(ev)].filter(Boolean).join(" · "); }

  // ---------- la suite : une surprise choisie, puis passée, peut rejoindre le carnet ----------
  var SUIVI = "wz-surprise-suivi";
  // « wz-surprise-deja » : ce que la personne a déjà choisi (numéro, titre, jour) n'est plus proposé comme une surprise pendant 14 jours, même après sa réponse. Rien n'est envoyé.
  var DEJA = "wz-surprise-deja";
  function mots(t) { return String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9]+/).filter(function (m) { return m.length > 2; }); }
  // le même titre, ou un titre contenu dans l'autre, salle comprise (« Noël au Cirque Imagine » et « Noël au Cirque - Edition 2026 » au Cirque Imagine) ; un seul mot doit être identique
  function memeNom(a, b) {
    var x = mots(a.t), y = mots(b.t);
    function dans(u, v, salle) { var l = v.concat(mots(String(salle || "").split(",")[0])); return u.length > 1 && v.some(function (m) { return u.indexOf(m) !== -1; }) && u.every(function (m) { return l.indexOf(m) !== -1; }); }
    return x.length > 0 && x.join() === y.join() || dans(x, y, b.l) || dans(y, x, a.l);
  }
  function dejaLus() { try { var l = JSON.parse(localStorage.getItem(DEJA) || "[]"), min = D(-14); return Array.isArray(l) ? l.filter(function (x) { return x && x.i && x.j >= min; }) : []; } catch (e) { return []; } }
  function dejaNoter(s) { try { localStorage.setItem(DEJA, JSON.stringify(dejaLus().filter(function (x) { return x.i !== s.id; }).concat([{ i: s.id, t: s.titre, l: s.lieu, j: D(0) }]).slice(-20))); } catch (e) {} }
  // les sorties à proposer. Un bar du soir reste possible un autre jour : on y retourne.
  function liste(skip, mode) {
    var ids = {}, noms = []; dejaLus().forEach(function (x) { ids[x.i] = 1; noms.push(x); }); suivi().forEach(function (s) { ids[s.id] = 1; noms.push({ t: s.titre, l: lieu(s.lieu) }); });
    return api().list(skip, mode).filter(function (x) { var ev = x.ev; if (ev.duSoir) return true; if (ids[ev.id]) return false; var t = { t: titre(ev), l: lieu(ev.place) }; return !noms.some(function (n) { return memeNom(t, n); }); });
  }
  function suivi() { try { var l = JSON.parse(localStorage.getItem(SUIVI) || "[]"), min = D(-14); return Array.isArray(l) ? l.filter(function (s) { return s && s.id && s.titre && s.date >= min; }).map(nomme) : []; } catch (e) { return []; } }
  // le même titre que sur la fiche (sans la date répétée), aussi pour les choix déjà gardés : la question, le carnet et le souvenir prérempli
  function nomme(s) { s.titre = titre({ title: s.titre, place: s.lieu, date: s.date, category: s.genre }) || s.titre; return s; }
  function ecrire(l) { try { if (l.length) localStorage.setItem(SUIVI, JSON.stringify(l.slice(-5))); else localStorage.removeItem(SUIVI); } catch (e) {} }
  function choisie(x) {
    var ev = x.ev; if (!ev.date) return;
    dejaNoter({ id: ev.id, titre: titre(ev), lieu: lieu(ev.place).split(",")[0] });
    ecrire(suivi().filter(function (s) { return s.id !== ev.id; }).concat([{ id: ev.id, titre: String(ev.title || ""), date: ev.date, heure: ev.time || "", lieu: ev.place || "", lat: ev.lat || null, lng: ev.lng || null, genre: ev.category || "", photo: /^https?:/.test(x.src || "") ? x.src : "", fiche: x.fiche ? 1 : undefined }]));
  }
  // « J'y vais » touché sur une fiche : la même suite que dans l'enveloppe. Seulement une sortie à une seule date : pour une expo ou un marché, le jour de la visite n'est pas connu, on ne le devine pas.
  function noter(ev) {
    if (!ev || ev.isPlace || ev.isBar || !ev.date || ev.date < D(0) || ev.category === "Marché" || ev.jours && ev.jours.length || ev.periodes || (ev.dateFin || ev.dateEnd || ev.date) !== ev.date) return false;
    if (suivi().some(function (s) { return s.id === ev.id && s.date === ev.date; })) return true;   // déjà choisie : rien ne change
    choisie({ ev: ev, src: api() && api().vraie && api().vraie(ev) ? ev.photo : "", fiche: true }); return true;
  }
  // la pastille de « Mon carnet » (carnet-promo.js) : une seule à la fois, le jour même ou ensuite ; elle part dès que le carnet a été ouvert
  function pastille() {
    var l = prochaines(), p = passees()[0], j = l.filter(function (s) { return s.date <= D(0); })[0];
    if (j) return { cle: j.id + ":jour", mot: commencee(j) ? "en ce moment" : mins(j.heure) >= 17 * 60 ? "ce soir" : "aujourd’hui" };
    if (p) return { cle: p.id + ":apres", mot: "tu y étais ?" };
    return l.length ? { cle: l[0].id + ":note", mot: "ta sortie" } : null;
  }
  function retirer(id) { var l = suivi(); ecrire(l.filter(function (s) { return s.id !== id; })); return l.filter(function (s) { return s.id === id; })[0]; }
  function remettre(s) { if (s) ecrire([s].concat(suivi().filter(function (y) { return y.id !== s.id; }))); }   // « Annuler », dans le carnet
  // passée : à partir du lendemain matin (5 h : une soirée finit tard) ; la plus récente d'abord
  function passees() { var hier = D(new Date().getHours() < 5 ? -2 : -1); return suivi().filter(function (s) { return s.date <= hier; }).reverse(); }
  // pas encore passées : la plus proche d'abord ; « commencée » : du début de la sortie jusqu'à 5 h du matin (heure inconnue : toute la journée)
  function prochaines() { var hier = D(new Date().getHours() < 5 ? -2 : -1); return suivi().filter(function (s) { return s.date > hier; }).sort(function (a, b) { return (a.date + (a.heure || "")) < (b.date + (b.heure || "")) ? -1 : 1; }); }
  function commencee(s) { return s.date < D(0) || s.date === D(0) && (mins(s.heure) == null || nowM() >= mins(s.heure)); }
  function jourProchain(s) {
    var ev = s.date === D(0) && api() && api().find ? api().find(s.id) : null; if (ev && ouvert(ev)) return "Ouvert jusqu’à " + ouvert(ev);
    var h = hh(s.heure), j = s.date < D(0) ? "Hier" : s.date < D(7) ? dayWord({ date: s.date, time: s.heure }) : new Date(s.date + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }).replace(/^./, function (c) { return c.toUpperCase(); });
    return j + (h ? (openFrom({ title: s.titre, category: s.genre }) ? ", dès " : ", ") + h : "");   // une expo ouvre à 9 h 30, elle ne commence pas à 9 h 30
  }
  // la commune écrite dans l'adresse, si ce n'est pas la ville du site la plus proche (Muret n'est pas Toulouse)
  function communeDe(s) {
    var v = lieu(s.lieu).split(",").pop().replace(/\d+\s*(er|e|ème)?\s*arrondissement/i, "").trim(), near = null, best = 1e9;
    if (String(s.lieu || "").indexOf(",") === -1 || !v || v.length > 45 || /\d/.test(v) || !s.lat) return "";
    Object.keys(CITIES).forEach(function (k) { var c = CITIES[k], d = haversineKm(s.lat, s.lng, c.lat, c.lng); if (d < best) { best = d; near = c; } });
    function n(t) { return t.toLowerCase().normalize("NFD").replace(/[^a-z]/g, ""); }
    return best < 4 || n(v).indexOf(n(near.name)) !== -1 || n(near.name).indexOf(n(v)) !== -1 ? "" : v;
  }
  // le nom de la salle ou du musée ; une simple adresse n'en est pas un, et on ne répète pas le titre
  function salleDe(s) { var v = lieu(s.lieu).split(",")[0].trim(); return !v || /^\d/.test(v) || /^(rue|avenue|av\.?|boulevard|bd|place|quai|chemin|route|allée|impasse)\s/i.test(v) || v.length > 80 || String(s.lieu).indexOf(",") === -1 || s.titre.toLowerCase().indexOf(v.toLowerCase()) !== -1 ? "" : v; }
  function jourPasse(s) { return s.date === D(0) ? "aujourd’hui" : s.date === D(-1) ? "hier" : new Date(s.date + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }); }
  // la fenêtre habituelle « Ajouter un souvenir » (souvenirs.js), déjà remplie ; la photo reste facultative
  function garder(id) {
    var s = suivi().filter(function (y) { return y.id === id; })[0]; if (!s || !window.__openAddSouvenirModal) return false;
    var m = mins(s.heure), d = new Date(s.date + "T00:00:00"); d.setMinutes(m == null ? 720 : m);
    window.__openAddSouvenirModal({
      placeName: s.titre.slice(0, 120), placeId: s.id, lat: s.lat, lng: s.lng, createdAt: s.date === D(0) ? undefined : d.getTime(), importKey: (s.fiche ? "fiche-" : "surprise-") + s.id, ville: communeDe(s), lieu: salleDe(s), deuxPhotos: true,
      category: /Musique|Soirée|Festival/.test(s.genre) ? "Soirée" : /Expo|Spectacles|Théâtre/.test(s.genre) ? "Culture" : "Autre",
      onSaved: function () { retirer(s.id); if (!s.fiche) mesure("s-souvenir"); }
    });
    return true;
  }
  window.__wzSurpriseSuivi = { passees: passees, garder: garder, retirer: retirer, remettre: remettre, jour: jourPasse, prochaines: prochaines, noter: noter, pastille: pastille, commencee: commencee, quand: jourProchain, ou: function (s) { return lieu(s.lieu); } };   // pour le carnet (souvenirs.js)

  // ---------- écran ----------
  var CSS = ':host{all:initial}*{box-sizing:border-box;min-width:0}[hidden]{display:none!important}' +
    '#fond{outline:0;position:fixed;inset:0;z-index:2147483100;display:grid;place-items:center;background:#05071A;color:#fff;font:16px/1.5 Inter,system-ui,-apple-system,sans-serif;-webkit-text-size-adjust:100%}' +
    'button{font:700 17px/1.2 Inter,system-ui,sans-serif;border:0;margin:0;cursor:pointer;color:inherit;-webkit-tap-highlight-color:transparent}button:focus-visible{outline:3px solid #fff;outline-offset:3px}p{margin:0}' +
    'h1{font:800 clamp(27px,min(8.4cqw,5cqh),38px)/1.08 "Inter Tight",Inter,system-ui,sans-serif;letter-spacing:-.03em;margin:0;text-wrap:balance;overflow-wrap:break-word}' +
    '#scene{position:relative;width:100%;height:100%;overflow:hidden;container-type:size;background:radial-gradient(90% 60% at 50% 46%,#2B2F86,#14173F 60%,#0B0D24);user-select:none;-webkit-user-select:none}' +
    '@media(min-width:600px){#scene{width:430px;height:min(900px,calc(100% - 32px));border-radius:38px;box-shadow:0 0 0 1px rgba(255,255,255,.14),0 40px 90px #000}}' +
    '#neige i{position:absolute;border-radius:50%;background:#fff;animation:tombe linear infinite}@keyframes tombe{from{transform:translateY(-5cqh)}to{transform:translate(4cqw,106cqh)}}' +
    '#haut{position:absolute;z-index:5;left:12px;right:12px;top:max(12px,env(safe-area-inset-top));display:flex;justify-content:space-between}#haut button{height:44px;border-radius:22px;background:rgba(11,13,36,.55);font-size:14px;font-weight:600;padding:0 16px}#haut :is(#x,#coeur){margin-left:auto;width:44px;padding:0;display:grid;place-items:center}#haut #coeur:not([hidden])+#x{margin-left:10px}#coeur[aria-pressed=true] svg{fill:#FF6B57;stroke:#FF6B57}#dit{position:absolute;z-index:5;right:12px;top:calc(max(12px,env(safe-area-inset-top)) + 52px);padding:8px 14px;border-radius:18px;background:#fff;color:#0B0D24;font-weight:600;font-size:14px}#dit:empty{display:none}' +
    '#ferme{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;text-align:center;padding:max(66px,9cqh) 24px max(4cqh,env(safe-area-inset-bottom))}' +
    '#compte{display:flex;gap:8px;align-items:center;font-size:14px;color:#D9DBF3;margin-bottom:1.8cqh}#compte i{width:22px;height:15px;border-radius:3px;background:#FFF6EA}#compte i.vu{opacity:.25}#ferme h1{max-width:11em}' +
    '#quand{display:flex;gap:4px;padding:4px;border-radius:26px;background:rgba(255,255,255,.12);margin-bottom:2cqh}#quand button{height:44px;padding:0 20px;border-radius:22px;background:none;font-size:15px;font-weight:600}#quand [aria-pressed=true]{background:#fff;color:#0B0D24}#jours{display:flex;gap:8px;margin:-.6cqh 0 2cqh}#jours button{height:44px;padding:0 14px;border-radius:22px;background:none;border:1px solid rgba(255,255,255,.35);font-size:14px;font-weight:600}#jours [aria-pressed=true]{border-color:#fff;background:rgba(255,255,255,.2)}#note{font-size:13px;line-height:1.4;color:#C3C6E8;max-width:30em}#note:empty{display:none}' +
    '#des em{position:absolute;z-index:1;left:22px;top:calc(max(12px,env(safe-area-inset-top)) + 58px);padding:5px 11px;border-radius:14px;background:rgba(11,13,36,.55);font:600 13px/1.3 Inter,system-ui,sans-serif}#vue .nv-des{position:absolute;inset:0;background:radial-gradient(circle at 84% 14%,rgba(255,255,255,.3),transparent 42%),linear-gradient(140deg,var(--a),var(--b));color:#fff;overflow:hidden}#vue .nv-des>svg{position:absolute;display:block}#vue .nv-des>svg:first-child{width:92cqw;height:92cqw;left:-14cqw;top:3cqh;opacity:.26;transform:rotate(-10deg)}#vue .nv-des>.nv-bon{width:34cqw;height:36.5cqw;right:14cqw;top:15cqh;transform:rotate(7deg);filter:drop-shadow(0 12px 16px rgba(11,13,36,.35))}#page .bas .go{min-height:56px}' +
    '#zone{flex:1;width:100%;min-height:0;display:grid;align-items:end;justify-items:center;container-type:size}' +   // la zone sous le titre : l'enveloppe ET le bonnet (0,54 fois sa largeur au-dessus d'elle) y tiennent toujours
    '#env{position:relative;--l:min(86cqw,320px,72cqh);width:var(--l);margin-bottom:calc((100cqh - var(--l)*1.3)/2 + var(--l)*.06);aspect-ratio:1.42;padding:0;background:none;touch-action:manipulation;perspective:900px;-webkit-touch-callout:none}#env>*{position:absolute;display:block;pointer-events:none}' +
    '#ombre{left:4%;right:4%;bottom:-13%;height:14%;border-radius:50%;background:radial-gradient(closest-side,rgba(0,0,0,.55),transparent)}#dos{inset:0;border-radius:12px;background:#E9D3B8}' +
    '#lettre{left:5%;right:5%;top:6%;bottom:6%;border-radius:8px;background:#fff center/cover;border:5px solid #fff;z-index:1}' +
    '#face{inset:0;width:100%;height:100%;z-index:2;filter:drop-shadow(0 -2px 3px rgba(90,50,20,.18))}#rabat{left:0;top:0;width:100%;height:62%;z-index:3;transform-origin:50% 0;filter:drop-shadow(0 3px 3px rgba(90,50,20,.3))}' +
    '#cachet{left:50%;top:58%;width:23%;aspect-ratio:1;margin:-11.5% 0 0 -11.5%;border-radius:50%;z-index:4;background:radial-gradient(circle at 35% 28%,#FF9786,#FF6B57 45%,#D63F2D);box-shadow:0 4px 9px rgba(120,30,15,.45),inset 0 0 0 4px rgba(150,30,15,.18);display:grid!important;place-items:center}#cachet svg{width:52%}' +
    '#indices{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin:2cqh 0 2.2cqh;padding:0;list-style:none;min-height:40px}#indices li{padding:8px 14px;border-radius:20px;background:rgba(255,255,255,.14);font-weight:600;font-size:15px;animation:monte .25s both}#consigne{font-weight:600;min-height:1.5em;padding:10px 24px;margin:-10px 0}#indices,#consigne{cursor:pointer}' +
    '#bon{left:50%;bottom:58%;width:44%;aspect-ratio:632/897;margin-left:-22%;transform-origin:50% 100%;animation:flotte 3s ease-in-out infinite}#bon img{position:absolute;display:block;max-width:none}#bon .corps{width:100%}#bon .o{width:22%;top:26%}#bon .g{left:23%}#bon .d{left:55%}#bon .p{width:12.5%;top:29.5%}#bon .pg{left:29%}#bon .pd{left:58.5%}#bon .clin{width:26%;left:53%;top:30%;opacity:0}#bon .b{width:33%;left:33.5%;top:47%}#bon .h{width:118%;left:-3%;top:-30%}#bon .pom{width:30%;left:86%;top:-2%}' +
    '.clind #bon .d,.clind #bon .pd{opacity:0}.clind #bon .clin{opacity:1}@keyframes flotte{50%{transform:translateY(-7px) rotate(2deg)}}' +
    '.arrive #env{animation:arrive .42s cubic-bezier(.2,1.3,.4,1)}@keyframes arrive{from{transform:translateY(70cqh) rotate(-14deg)}}.attend #env{animation:secoue .3s linear infinite}@keyframes secoue{25%{transform:rotate(-2deg)}75%{transform:rotate(2deg)}}' +
    '.ouvre #cachet{transition:.14s;transform:scale(1.7);opacity:0}.ouvre #rabat{transition:transform .2s .04s ease-in,z-index 0s .15s;transform:rotateX(178deg);z-index:0}.ouvre #lettre{transition:transform .3s .2s cubic-bezier(.2,.9,.3,1);transform:translateY(-52%) scale(1.04)}.ouvre #bon{transition:opacity .15s .3s;opacity:0}.ouvre :is(#indices,#consigne,#note,#jours,#quand,#ferme h1,#compte){opacity:0;transition:opacity .15s}' +
    '#carte{position:absolute;inset:0;background:#0B0D24;display:flex;flex-direction:column;justify-content:flex-end;overflow-y:auto}.neuf #carte{animation:grandit .3s cubic-bezier(.3,.8,.2,1)}@keyframes grandit{from{clip-path:inset(34% 16% 42% 16% round 16px)}to{clip-path:inset(0 0 0 0 round 0)}}' +
    '#vue{position:absolute;left:0;top:0;width:100%;height:66%;overflow:hidden;background:linear-gradient(140deg,#4B4CE0,#FF6B57)}#vue img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}#vue #flou{display:none}.neuf #photo{animation:zoom 7s ease-out both}@keyframes zoom{from{transform:scale(1.14)}}' +
    '.affiche #vue #flou{display:block;filter:blur(18px) brightness(.5);transform:scale(1.15)}.affiche #vue #photo{object-fit:contain;height:74%;top:9%;animation:none}' +
    '#carte::before{content:"";position:absolute;inset:0;z-index:1;pointer-events:none;background:linear-gradient(180deg,rgba(11,13,36,.35),transparent 22%,transparent 34%,rgba(11,13,36,.86) 56%,#0B0D24 66%)}.affiche #carte::before{background:linear-gradient(180deg,rgba(11,13,36,.35),transparent 14%,transparent 48%,rgba(11,13,36,.9) 60%,#0B0D24 66%)}' +
    '#txt{position:relative;z-index:2;padding:0 22px max(18px,env(safe-area-inset-bottom));display:grid;gap:10px}.neuf #txt>*{animation:monte .28s .08s both}@keyframes monte{from{opacity:0;transform:translateY(18px)}}' +
    '#nom{display:-webkit-box;-webkit-line-clamp:5;-webkit-box-orient:vertical;overflow:hidden;padding-bottom:2px}#nom.long{font-size:clamp(22px,6.6cqw,29px)}#pourquoi{justify-self:start;background:#fff;color:#0B0D24;font-weight:700;font-size:15px;line-height:1.3;padding:9px 14px;border-radius:18px}#ou{color:#C9CCE6;margin-top:-7px}#qd,#prix{font-weight:700}#prix{margin-top:-5px}#credit{font-size:12px;line-height:1.4;color:#A9ADD0}' +
    '.duo{display:grid;grid-template-columns:1.25fr 1fr;gap:10px;margin-top:4px}.go,.alt{min-height:56px;border-radius:18px;padding:0 12px}.go{background:linear-gradient(100deg,#FF6B57,#FF8D5C);color:#0B0D24}.alt{background:rgba(255,255,255,.15)}.lien{min-height:46px;background:none;font-weight:600;font-size:15px;text-decoration:underline;text-underline-offset:4px}' +
    '#conf i{position:absolute;z-index:3;left:50%;top:38%;border-radius:2px;pointer-events:none}' +
    '#page{position:absolute;inset:0;background:#FFF6EA;color:#0B0D24;padding:max(72px,9cqh) 20px max(18px,env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:18px;overflow-y:auto;animation:monte .25s both}#page .t{display:grid;gap:8px}#page .t p{color:#5B5048}' +
    '#page .l{display:grid;gap:12px;margin-bottom:auto}#page .l button{display:grid;grid-template-columns:76px minmax(0,1fr);align-items:center;gap:14px;width:100%;background:#fff;border-radius:22px;padding:12px;text-align:left;font-weight:400;box-shadow:0 14px 26px -18px rgba(70,40,10,.55)}#page .l button.nu{grid-template-columns:1fr;padding:16px}#page .l img{width:76px;height:86px;border-radius:14px;object-fit:cover;display:block}' +
    '#page .hier{background:#fff;border-radius:22px;overflow:hidden;box-shadow:0 14px 26px -18px rgba(70,40,10,.55)}#page .hier img{width:100%;height:min(34cqh,260px);border-radius:0}#page .hier span{display:block;padding:14px 16px 16px}' +
    '#page b{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font:800 18px/1.22 "Inter Tight",Inter,sans-serif;letter-spacing:-.02em}#page small{display:block;font-size:14px;line-height:1.4;color:#575C7C}#page .h{color:#C02F18;font-weight:700}#page .bas{display:grid;gap:6px}#page .note{font-size:13px;color:#6A5B4A;text-align:center}#page button:focus-visible{outline-color:#4B4CE0}' +
    '#page .dur{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;padding:4px;border-radius:24px;background:#F1E2CB}#page .l .dur button{display:block;width:auto;min-height:44px;padding:0 6px;border-radius:20px;background:none;box-shadow:none;text-align:center;font-size:15px;font-weight:600;color:#0B0D24}#page .l .dur [aria-pressed=true]{background:#0B0D24;color:#fff}' +
    '#page .prog{list-style:none;margin:0;padding:0}#page .prog .hop{margin:0 0 0 30px;padding:9px 0 9px 16px;border-left:2px dashed #D9B68F;font-size:14px;color:#5B5048}#page .im{position:relative;display:block;width:76px;height:86px;border-radius:14px;overflow:hidden}#page .im .nv-des{position:absolute;inset:0;background:linear-gradient(140deg,var(--a),var(--b));color:#fff}#page .im .nv-des svg{position:absolute;display:block}#page .im .nv-des>svg:first-child{width:70%;height:70%;left:15%;top:15%}#page .im .nv-bon{display:none}#page .im img{position:absolute;inset:0}#page .l button.repas{background:none;box-shadow:none;border:2px dashed #D9B68F;padding:12px 16px}#page .duo2{display:grid;grid-template-columns:1fr 1fr}#page .l .note{text-align:left}' +
    '.clair #haut button{background:#fff;color:#0B0D24}' +
    // l'icône whazup de l'iPhone affiche le site jusqu'au bord, sans dire la place de la barre d'accueil (env = 0) : les boutons du bas restent au-dessus d'elle
    '@media(min-height:740px){#page{padding-bottom:max(44px,calc(env(safe-area-inset-bottom) + 18px))}#txt{padding-bottom:max(34px,env(safe-area-inset-bottom))}}' +
    '@media(max-height:680px){#ferme{padding-top:62px;padding-bottom:10px}#ferme h1{font-size:25px}#quand{margin-bottom:1.2cqh}#quand button,#jours button{height:40px}#indices li{padding:6px 11px;font-size:14px}}' +
    '@media(prefers-reduced-motion:reduce){*,*::before{animation:none!important;transition:none!important}#neige{display:none}}';
  function bon() {
    function i(c, f) { return '<img class="' + c + '" src="' + IMG + f + '.webp" alt="">'; }
    return i("corps", noel ? "body-noel" : "body") + i("o g", "eye") + i("o d", "eye") + i("p pg", "pupil") + i("p pd", "pupil") + i("clin", "wink") + i("b", "mouth") + (noel ? i("h", "hat") + i("pom", "pom") : "");
  }
  // iPhone récent : Safari laisse voir la page derrière l'heure et la barre du bas. Tant que l'écran est ouvert, elle est cachée et le fond est de la même couleur.
  var teinte = "";
  function fond(oui) {
    var h = document.documentElement, st = document.getElementById("wz-sur-fond");
    h.style.overflow = oui ? "hidden" : "";
    if (oui && !st) { st = document.createElement("style"); st.id = "wz-sur-fond"; var x = ":not(#_#_#_#_#_#_)"; st.textContent = "html" + x + ",html" + x + " body{background:#05071A!important}html" + x + " body>*:not(#wz-sur){opacity:0!important;visibility:hidden!important;transition:none!important}"; document.head.appendChild(st); }   // « visibility » aussi : Safari peut prendre la couleur des bandes sur l'en-tête blanc, même transparent
    var t = document.querySelector('meta[name="theme-color"]'); if (t) { if (oui && !teinte) { teinte = t.content; t.content = "#05071A"; } if (!oui && teinte) { t.content = teinte; teinte = ""; } }
    if (!oui && st) st.remove();
  }
  function build() {
    shut(true); focusBack = document.activeElement;
    host = document.createElement("div"); host.id = "wz-sur"; host.style.cssText = "position:fixed;inset:0;z-index:2147483100;background:#05071A"; document.body.appendChild(host); R = host.attachShadow({ mode: "open" });
    var flakes = ""; if (noel) for (var i = 0; i < 24; i++) { var r = 2 + i * 7 % 4; flakes += '<i style="left:' + i * 37 % 100 + "%;width:" + r + "px;height:" + r + "px;opacity:" + (.25 + i % 5 * .12) + ";animation-duration:" + (9 + i * 5 % 9) + "s;animation-delay:-" + i * 3 % 15 + 's"></i>'; }
    R.innerHTML = "<style>" + CSS + '</style><div id="fond" tabindex="-1" role="dialog" aria-modal="true" aria-label="Surprends-moi"><div id="scene"><div id="neige" aria-hidden="true">' + flakes + '</div>' +
      '<div id="haut"><button type="button" id="menu" data-a="menu">Autres idées</button><button type="button" id="coeur" data-a="coeur" aria-pressed="false" aria-label="Garder dans mes favoris" hidden><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.5 4.2 12.8a5 5 0 0 1 7.1-7.1l.7.7.7-.7a5 5 0 0 1 7.1 7.1Z"/></svg></button><button type="button" id="x" data-a="x" aria-label="Fermer"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19"/></svg></button></div><p id="dit" role="status"></p>' +
      '<section id="ferme"><div id="quand" role="group" aria-label="Quand ?"><button type="button" data-a="now">Maintenant</button><button type="button" data-a="later">Plus tard</button></div><div id="jours" role="group" aria-label="Plus tard, mais quand ?" hidden></div><div id="compte"></div><h1 id="titre"></h1><div id="zone"><button id="env" type="button" data-a="ouvre" aria-label="Ouvrir l’enveloppe"><span id="ombre"></span><span id="bon">' + bon() + '</span><span id="dos"></span><span id="lettre"></span>' +
      '<svg id="face" viewBox="0 0 142 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 6V94Q0 100 6 100H136Q142 100 142 94V6L71 62Z" fill="#FFF6EA"/><path d="M2 98 60 50Q71 42 82 50L140 98Q139 100 136 100H6Q3 100 2 98Z" fill="#FBE7CF"/></svg>' +
      '<svg id="rabat" viewBox="0 0 142 62" preserveAspectRatio="none" aria-hidden="true"><path d="M6 0H136Q142 0 142 6L78 58Q71 64 64 58L0 6Q0 0 6 0Z" fill="#FFF0DC"/></svg>' +
      '<span id="cachet"><svg viewBox="-86 -82 172 184" aria-hidden="true"><path d="M0-78C-50-78-82-42-82-2-82 38-35 70 0 98 35 70 82 38 82-2 82-42 50-78 0-78Z" fill="#fff"/><circle cx="-26" cy="-14" r="11" fill="#C8381F"/><path d="M14-14Q26-26 38-14M-28 16C-16 34 16 34 28 16" fill="none" stroke="#C8381F" stroke-width="9" stroke-linecap="round"/></svg></span></button></div>' +
      '<ul id="indices" data-a="ouvre"></ul><p id="consigne" data-a="ouvre" aria-live="polite"></p><p id="note"></p></section>' +
      '<section id="carte" hidden><div id="vue"><img id="flou" alt="" referrerpolicy="no-referrer"><img id="photo" alt="" referrerpolicy="no-referrer"><div id="des"></div></div><div id="conf" aria-hidden="true"></div><div id="txt"><p id="pourquoi"></p><h1 id="nom"></h1><p id="qd"></p><p id="ou"></p><p id="prix"></p><div class="duo"><button type="button" class="go" data-a="go"></button><button type="button" class="alt" data-a="autre"></button></div><button type="button" class="lien" data-a="envoi">L’envoyer fermée à un ami</button><p id="credit"></p></div></section>' +
      '<section id="page" hidden></section></div></div>';
    R.addEventListener("click", click);
    fond(true);
  }
  function shut(quiet) {
    run++; if (host) host.remove(); host = R = null; if (G && G.coeur) { G.coeur = false; try { var u = auth.currentUser; if ((!u || u.isAnonymous) && window.__wzFavNudge) window.__wzFavNudge(); } catch (e) {} }   // la proposition de compte attend que cet écran soit fermé
    if (pose) { if (state.userPos === pose) state.userPos = avant; pose = avant = null; }   // l'accueil et la fiche restent comme avant
    fond(false);
    if (!quiet && focusBack && focusBack.isConnected) try { focusBack.focus({ preventScroll: true }); } catch (e) {}
  }
  // au clavier, le bouton suivant est choisi (et entouré) ; au doigt, rien n'est entouré
  var clavier = false;
  document.addEventListener("pointerdown", function () { clavier = false; }, true);
  function aim(q) { try { $(clavier ? q : "#fond").focus({ preventScroll: true }); } catch (e) {} }
  function only(id) { ["ferme", "carte", "page"].forEach(function (k) { $("#" + k).hidden = k !== id; }); $("#scene").className = id === "page" ? "clair" : ""; $("#menu").hidden = !!G.ami; $("#coeur").hidden = id !== "carte" || !window.__nvFav; $("#dit").textContent = ""; }

  // ---------- 1. l'enveloppe fermée ----------
  function voyons(t) {   // l'enveloppe arrive, encore fermée
    only("ferme"); G.busy = false; G.x = null; $("#titre").textContent = t; $("#quand").hidden = !!G.ami;
    [].forEach.call(R.querySelectorAll("#quand button"), function (b) { b.setAttribute("aria-pressed", String((b.dataset.a === "now") === (G.mode === "now"))); });
    $("#jours").hidden = G.ami || G.mode === "now" || !G.jours.length; $("#jours").innerHTML = $("#jours").hidden ? "" : G.jours.map(function (j) { return '<button type="button" data-a="' + j + '" aria-pressed="' + (G.mode === j) + '">' + JOURS[j] + "</button>"; }).join("");
    $("#compte").innerHTML = $("#indices").innerHTML = ""; $("#consigne").textContent = $("#note").textContent = "";
    void $("#scene").offsetWidth; $("#scene").className = "arrive";
    aim("#env");
  }
  function envelope() {
    var me = ++run, n = G.ids.length; voyons(G.ami ? "On t’emmène quelque part" : n ? "Et celle-ci ?" : "Voyons voir…");
    prepare().then(function (x) {
      if (me !== run) return;
      if (!x) return G.mode === "now" ? plusTard(true) : n ? done() : rien();
      G.x = x; var tot = MAX;
      if (!G.ami && n + 1 + G.list.length + G.ratees.length < MAX) tot = Math.min(MAX, n + 1 + G.list.length + G.ratees.length + (G.mode === "later" ? 0 : liste(G.ids.concat(x.ev.id), "later").length));
      if (!G.ami) $("#titre").textContent = G.bascule ? (n ? "Et pour plus tard ?" : "Rien tout de suite, mais plus tard…") : TON[x.ev.category] || (n ? "Et celle-ci ?" : "J’ai une idée pour toi");
      if (G.ami) $("#compte").textContent = "Une surprise de la part d’un ami";
      else { var h = ""; for (var i = 0; i < tot; i++) h += '<i class="' + (i < n ? "vu" : "") + '"></i>'; $("#compte").innerHTML = h + "<span>" + (tot - n > 1 ? (n ? "Encore " : "") + (tot - n) + " surprises aujourd’hui" : "Ta dernière surprise du jour") + "</span>"; }
      $("#indices").innerHTML = clues(x).map(function (c) { return "<li>" + esc(c) + "</li>"; }).join("");
      $("#consigne").textContent = "Touche pour ouvrir"; $("#lettre").style.backgroundImage = x.src ? "url(" + JSON.stringify(x.src) + ")" : "";
      var note = G.bascule ? ["Aucune " + (n ? "autre " : "") + "sortie sûre dans les deux heures à moins de 10 km."] : [];
      if (!G.ami && !moi() && nomVille()) note.push((G.loin ? "Tu es loin de " + nomVille() + " : les distances partent du centre." : "Sans ta position, les distances sont approximatives, depuis le centre de " + nomVille() + "."));
      $("#note").textContent = note.join(" ");
      if (G.busy) unseal();
    });
  }
  // ---------- « Maintenant » ou « Plus tard » (ce soir, demain, ce week-end) ----------
  var JOURS = { tonight: "Ce soir", tomorrow: "Demain", weekend: "Ce week-end" };
  function choisir(mode) { G.mode = mode; G.next = null; G.ratees = []; G.list = G.ids.length < MAX ? liste(G.ids, mode) : []; }
  function maintenant(auto) { G.bascule = false; choisir("now"); if (G.list.length) envelope(); else if (auto) plusTard(true); else rien(); }
  // auto : rien n'est faisable tout de suite, l'enveloppe le dit et propose la suite. Un moment sans aucune sortie n'est pas proposé.
  function plusTard(auto, jour) {
    if (G.ids.length >= MAX) return done(); G.bascule = !!auto;
    if (!G.jours.length) G.jours = Object.keys(JOURS).filter(function (j) { var h = new Date().getHours(); return !(j === "tonight" && (h >= 22 || h < 5)) && liste(G.ids, j).length; });
    choisir(jour || "later"); if (G.list.length) envelope(); else if (G.ids.length) done(); else rien();
  }
  // rien de prévu : on le dit clairement, et on montre un lieu ou une table à proximité, sans promettre qu'ils sont ouverts
  function rien() {
    var me = ++run, suite = G.mode === "now" && liste(G.ids, "later").length; voyons("Voyons voir…");
    function dire(p) {
      if (me !== run) return; only("page"); G.vide = G.mode;
      // des sorties sont annoncées, mais sans heure : on les montre et on le dit, au lieu d'écrire qu'il n'y a rien
      var a = p.annonces || [], loin = suite ? [] : p.loin || [], maj = function (s) { return s.charAt(0).toUpperCase() + s.slice(1); };
      var l = loin.map(function (x) { return row(x.ev, (x.fin ? "Jusqu’" + (x.fin === D(1) ? "à demain" : "au " + dateWord(x.fin)) : maj(dateWord(x.ev.date))) + (x.ev.approx ? "" : x.km < 1.5 ? " · sur place" : " · à " + Math.round(x.km) + " km"), x.fin ? "Horaires à vérifier avant d’y aller" : x.heure ? "À " + x.heure.replace(/^0/, "").replace(":", " h ").replace(/ 00$/, "") + (/[a-zà-ÿ]{3}/i.test(lieu(x.ev.place)) ? ", " + lieu(x.ev.place) : "") : "Heure à vérifier auprès de l’organisateur", x.photo); }).join("") + a.map(function (x) { return row(x.ev, (x.fin ? "Jusqu’" + (x.fin === D(1) ? "à demain" : x.fin === D(0) ? "à aujourd’hui" : "au " + dateWord(x.fin)) : dateWord(x.ev.date).replace(/^./, function (c) { return c.toUpperCase(); })) + aKm(x).toLowerCase(), (x.fin ? "Jours et heures" : "Heure") + " à vérifier auprès de l’organisateur", x.photo); }).join("") + (p.cours || []).map(function (x) { return row(x.ev, (x.fin === D(1) ? "Jusqu’à demain" : "Jusqu’au " + dateWord(x.fin)) + aKm(x).toLowerCase(), "Horaires à vérifier avant d’y aller", x.photo); }).join("") + p.lieux.map(function (x) { return row(x.ev, (aKm(x).slice(3) + " · lieu à voir").replace(/^ · l/, "L"), "Horaires à vérifier avant d’y aller", x.photo); }).join("") +
        (p.table ? '<button type="button" class="nu" data-a="ancien" data-id="dinner"><span><b>' + (p.table === "diner" ? "Dîner" : "Déjeuner") + " surprise</b><small>Une adresse à moins de 15 min à pied. Horaires à vérifier.</small></span></button>" : "");
      page(suite ? "Rien tout de suite près d’ici" : a.length ? "Des sorties, mais sans heure" : loin.length ? (loin.some(function (x) { return x.km <= 10; }) ? "Rien ce week-end, mais bientôt" : "Rien à côté, mais ça vaut la route") : "Pas de sortie annoncée près d’ici",
        (suite ? "Aucune sortie sûre dans les deux heures, à moins de 10 km." : a.length ? "L’heure n’est pas indiquée, alors je ne peux pas te promettre que tu arriveras à temps." : "Aucune sortie datée d’ici la fin du week-end, à moins de 25 km.") + (a.length ? " Voici ce qui est annoncé :" : loin.length ? " Dans les deux semaines, le plus près de toi :" : l ? " En attendant, tu peux découvrir :" : ""), l,
        suite ? '<button type="button" class="go" data-a="later">Une surprise pour plus tard</button>' : '<button type="button" class="go" data-a="liste">Voir toutes les sorties</button>');
      [].forEach.call(R.querySelectorAll("#page img"), function (im) { im.onerror = function () { im.parentNode.className = "nu"; im.remove(); }; });
      aim("#page .bas .go");
    }
    api().pres().then(dire, function () { dire({ lieux: [] }); });
  }
  // ---------- la position : demandée seulement ici, au toucher ----------
  function position(ok) {
    if (moi() || refus || !navigator.geolocation) return ok(null);
    var fini = false; function end(p) { if (fini) return; fini = true; clearTimeout(t); ok(p); }
    var t = setTimeout(function () { end(null); }, 20000);   // la question du téléphone attend une réponse ; ensuite, 8 s au plus
    // l'enveloppe et l'explication d'abord, la question du téléphone juste après
    setTimeout(function () { try { navigator.geolocation.getCurrentPosition(function (p) { end({ lat: p.coords.latitude, lng: p.coords.longitude }); }, function () { refus = true; end(null); }, { timeout: 8000, maximumAge: 300000 }); } catch (e) { end(null); } }, 700);
  }
  function sorties(ok) {   // les sorties de la ville sont peut-être encore en route (10 s au plus)
    var t0 = Date.now(), fin = ok, bars = api() && api().barsLoad ? api().barsLoad() : null;
    ok = function () { if (!bars) return fin(); var fait = false, une = function () { if (!fait) { fait = true; fin(); } }; bars.then(une); setTimeout(une, 1500); };   // les bars du soir (idea.js) : 1,5 s au plus
    (function voir() { if (!window.__wzDataLoading && Date.now() - t0 > 60 || Date.now() - t0 > 10000) ok(); else setTimeout(voir, 200); })();
  }
  function demarrer() {
    var me = ++run, sansVille = document.body.classList.contains("wz-nocity"), c = commune() || CITIES[state.city]; voyons("Voyons voir…");
    if (!moi() && !refus && navigator.geolocation) $("#note").textContent = "Ta position sert à trouver une idée à deux pas. Whazup ne la garde pas, et tu peux refuser.";
    position(function (p) {
      if (me !== run) return;
      if (sansVille && !state.userPos) {
        if (!p) { shut(); var q = document.getElementById("city-search-input"); if (typeof showShareToast === "function") showShareToast("Choisis ta ville, et je te trouve une surprise."); if (q) q.scrollIntoView({ block: "center" }); return; }
        state.userPos = p; state.city = nearestCityKey(); state.radiusKm = 20; __hasPickedCity = true; renderDiscover();   // comme « Me localiser »
      } else if (p && !moi() && c) { if (haversineKm(p.lat, p.lng, c.lat, c.lng) <= 30) { avant = state.userPos; state.userPos = pose = p; } else G.loin = true; }   // plus loin : la personne regarde une autre ville, on la garde
      sorties(function () { if (me !== run) return; G.ids = opened(); G.pret = true; if (G.ids.length >= MAX) return done(); if (G.mode === "now") maintenant(true); else plusTard(); });
    });
  }
  function unseal() {
    if (!G.x) { G.busy = true; $("#scene").className = "attend"; return; }   // touché avant que la photo soit prête : elle s'ouvre dès que possible
    if (G.opening) return; G.opening = true; var me = run;
    try { if (navigator.vibrate) navigator.vibrate(18); } catch (e) {}
    $("#scene").className = "clind ouvre";
    setTimeout(function () { G.opening = false; if (me !== run) return; if (!G.ami) { markOpened(G.x.ev.id); mesure("s-revelee"); api().mark(G.x.ev, "shown"); G.seen[G.x.ev.id] = G.x; G.next = null; if (G.ids.length < MAX) prepare(); } show(G.x, true); }, calme ? 0 : 520);
  }
  // ---------- 2. la sortie, en grand ----------
  function show(x, fresh) {
    run++; G.x = x; only("carte"); var ev = x.ev, w = raison(x), p = prix(ev); coeur();
    $("#scene").className = (fresh ? "neuf " : "") + (x.ratio && (x.ratio < 1.18 || ev.source === "shotgun") ? "affiche" : "");
    ["#photo", "#flou"].forEach(function (q) { var im = $(q); im.hidden = !x.src; if (x.src) im.src = x.src; else im.removeAttribute("src"); });
    $("#des").innerHTML = x.src ? api().duLieu(ev) ? "<em>Photo du lieu</em>" : "" : window.__nvDessin ? "<em>Illustration</em>" + window.__nvDessin(ev.category) : "";   // un dessin, jamais une photo d'illustration ; la photo de l'endroit se dit aussi
    $("#pourquoi").hidden = !w; $("#pourquoi").textContent = w; $("#nom").className = titre(ev).length > 60 ? "long" : ""; $("#nom").textContent = titre(ev).replace(/ ([!?:;»])/g, "\u00a0$1").replace(/« /g, "«\u00a0"); $("#qd").textContent = quand(ev); $("#ou").textContent = lieu(ev.place) + (ev.atouts ? " · " + ev.atouts : ""); $("#prix").hidden = !p; $("#prix").textContent = p;
    $("#credit").textContent = !x.src ? (ev.duSoir ? "Horaires d’après OpenStreetMap, à confirmer avant de partir. " : "") + "Illustration Whazup, ce n’est pas une photo du lieu" : ev.duSoir ? "Horaires d’après OpenStreetMap, à confirmer avant de partir. Photo : " + ev.photoCredit : api().duLieu(ev) ? ev.photoCredit : ev.photoCredit ? "Photo : " + String(ev.photoCredit).replace(/^(photo|image)\s*:\s*/i, "") : "";
    $(".go").textContent = G.ami ? "Voir la sortie" : "J’y vais"; $(".alt").textContent = G.ami ? "Je viens !" : G.ids.length < MAX ? "Une autre" : "Mes surprises"; $(".lien").hidden = !!G.ami || !!ev.duSoir; if (ev.duSoir) $("#coeur").hidden = true;   // un bar n'a pas de page à partager
    $("#carte").scrollTop = 0; $("#conf").innerHTML = "";
    if (fresh && !calme) confetti();
    aim(".go");
  }
  function coeur() { var on = false; try { on = setHasEvent(state.favorites, G.x.ev); } catch (e) {} $("#coeur").setAttribute("aria-pressed", String(on)); return on; }
  function favori() {
    window.__nvFav(G.x.ev.id, true); var on = coeur(), me = run; if (on) { G.coeur = true; mesure("s-coeur"); api().track("surprise_fav"); }
    $("#dit").textContent = on ? "Gardée dans tes favoris" : "Retirée de tes favoris"; setTimeout(function () { if (me === run && R) $("#dit").textContent = ""; }, 2200);
  }
  function confetti() {
    var c = ["#FFD23F", "#3AB0FF", "#FF6B57", "#fff", "#4ADE80"], box = $("#conf"), me = run;
    for (var i = 0; i < 34; i++) {
      var e = document.createElement("i"); e.style.cssText = "width:" + (7 + i % 4 * 2) + "px;height:" + (5 + i % 3 * 2) + "px;background:" + c[i % 5]; box.appendChild(e);
      var a = i * 2.4, r = 110 + i * 53 % 190, x = Math.cos(a) * r, y = Math.sin(a) * r;
      if (e.animate) e.animate([{ transform: "none", opacity: 1 }, { transform: "translate(" + x + "px," + (y - 60) + "px) rotate(" + i * 70 + "deg)", opacity: 1, offset: .45, easing: "ease-in" }, { transform: "translate(" + x * 1.15 + "px," + (y + 320) + "px) rotate(" + i * 150 + "deg)", opacity: 0 }], { duration: 1900 + i % 5 * 160, easing: "ease-out", fill: "forwards" });
    }
    setTimeout(function () { if (me === run) box.innerHTML = ""; }, 2700);
  }
  // ---------- 3. « J'y vais » : la fiche complète (« Un programme » reste dans « Autres idées ») ----------
  function go() { api().track("surprise_go"); if (!G.ami) { choisie(G.x); mesure("s-jyvais"); } detail(G.x.ev.id); }
  function aKm(x) { var d = dist({ distance: x.km, approx: x.ev.approx }); return d ? " · " + d : ""; }   // rien quand l’adresse n’est connue qu’à peu près
  function row(ev, h, sub, src) { return '<button type="button" class="' + (src ? "" : "nu") + '" data-a="fiche" data-id="' + esc(ev.id) + '">' + (src ? '<img src="' + esc(src) + '" alt="" referrerpolicy="no-referrer">' : "") + '<span><small class="h">' + esc(h) + "</small><b>" + esc(ev.title) + "</b><small>" + esc(sub) + "</small></span></button>"; }
  function page(t, p, list, bas) { $("#page").innerHTML = '<div class="t"><h1>' + t + "</h1><p>" + p + '</p></div><div class="l">' + list + '</div><div class="bas">' + bas + "</div>"; $("#page").scrollTop = 0; }
  // ---------- 4. toutes les enveloppes sont ouvertes ----------
  function done() {
    run++; only("page");
    var l = G.ids.map(function (id) { var ev = G.seen[id] ? G.seen[id].ev : api().find(id); return ev && ev.date >= D(0) ? row(ev, when(ev), lieu(ev.place), G.seen[id] ? G.seen[id].src : api().vraie(ev) ? ev.photo : "").replace('data-a="fiche"', 'data-a="revoir"') : ""; }).join("");
    page("Tes surprises du jour", "Les prochaines enveloppes arrivent demain.", l, '<button type="button" class="go" data-a="liste">Voir toutes les sorties</button><button type="button" class="lien" data-a="menu">Autres idées</button>');
  }
  // une surprise d'un jour passé : une seule question ; « Passer » ou la croix suffisent ; elle ne revient, une dernière fois, que si le site a été quitté sans rien toucher. Elle reste ensuite dans le carnet.
  function noterVu(id, n) { ecrire(suivi().map(function (y) { if (y.id === id) y.vu = n; return y; })); }
  function aDemander() { return passees().filter(function (s) { return !(s.vu >= 2); })[0]; }
  function question(s) {
    noterVu(s.id, (s.vu || 0) + 1);
    run++; only("page"); $("#menu").hidden = true; G.passee = s.id;
    page(s.fiche ? "Alors, cette sortie ?" : "Alors, cette surprise ?", "Tu l’avais choisie. Réponds si tu veux, ou passe.", '<div class="hier">' + (s.photo ? '<img src="' + esc(s.photo) + '" alt="" referrerpolicy="no-referrer">' : "") + '<span><small class="h">' + esc(jourPasse(s).replace(/^./, function (c) { return c.toUpperCase(); })) + "</small><b>" + esc(s.titre) + "</b><small>" + esc(lieu(s.lieu)) + "</small></span></div>",
      '<button type="button" class="go" data-a="garder">J’y étais, je garde un souvenir</button><button type="button" class="lien" data-a="pasla">Je n’y étais pas</button><button type="button" class="lien" data-a="suite">Passer, montre-moi une surprise</button>');
    var im = $(".hier img"); if (im) im.onerror = function () { im.remove(); };
    aim(".go");
  }
  // les goûts : une seule question, une seule fois, quand la personne a déjà gardé au moins deux sorties d'un même genre. Sans « oui », rien ne change.
  // Fermer ou passer vaut « non » : elle n'est jamais reposée, et le choix se change dans « Autres idées ».
  var GARDE = { "Musique": "plusieurs concerts", "Soirée": "plusieurs soirées", "Spectacles": "plusieurs spectacles", "Théâtre": "plusieurs pièces", "Festival": "plusieurs festivals", "Expo": "plusieurs expos", "Sport": "plusieurs sorties sportives", "Famille": "plusieurs sorties en famille", "Marché": "plusieurs marchés", "Brocante": "plusieurs brocantes" };
  function noterGouts(v) { try { localStorage.setItem("wz-gouts", v); } catch (e) {} }
  function questionGouts(g) {
    noterGouts("vu"); run++; only("page"); $("#menu").hidden = true;
    page("Je m’adapte à tes goûts ?", "Tu as gardé " + GARDE[g] + ". Si tu veux, je t’en propose plus souvent.", '<p style="font-size:15px;color:#5B5048">Je regarderai tes favoris, tes «&nbsp;J’y vais&nbsp;» et tes souvenirs, sur ton appareil seulement. Rien de plus n’est envoyé. Tu peux changer d’avis dans «&nbsp;Autres idées&nbsp;».</p>',
      '<button type="button" class="go" data-a="goutoui">Oui, avec plaisir</button><button type="button" class="lien" data-a="goutnon">Non merci</button>');
    aim(".go");
  }
  function ouvrir() {
    var g = api().gouts && !accordGouts() ? api().gouts.pressentis().filter(function (x) { return GARDE[x]; })[0] : "";
    if (g) questionGouts(g); else demarrer();
  }
  function menuGouts() {
    var a = accordGouts(); if (!a && !(api().gouts && api().gouts.pressentis().length)) return "";
    return '<button type="button" class="nu" data-a="gouts" aria-pressed="' + (a === "oui") + '"><span><b>Mes goûts : ' + (a === "oui" ? "pris en compte" : "pas pris en compte") + "</b><small>" + (a === "oui" ? "Touche pour que tes surprises n’en tiennent plus compte" : "Touche pour que tes surprises suivent ce que tu gardes") + "</small></span></button>";
  }
  function menu() {
    run++; G.prev = $("#carte").hidden ? ($("#page").hidden ? "ferme" : "page") : "carte"; only("page"); var d = api().dinner();
    function b(a, t, s) { return '<button type="button" class="nu" data-a="ancien" data-id="' + a + '"><span><b>' + t + "</b><small>" + s + "</small></span></button>"; }
    page("Autres idées", "Tu préfères choisir toi-même ?", b("plan", "Un programme", "Plusieurs sorties qui s’enchaînent à pied").replace('data-a="ancien"', 'data-a="prog"') + (d ? b("dinner", (d === "diner" ? "Dîner" : "Déjeuner") + " surprise", "Une adresse cachée à moins de 15 min à pied") : "") + b("refine", "Affiner ma surprise", "Choisir le moment et le genre de sortie") + '<button type="button" class="nu" data-a="cafes"><span><b>Cafés et tables sympas</b><small>Où déjeuner, goûter ou dîner</small></span></button>' + menuGouts(), '<button type="button" class="go" data-a="retour">Revenir à ma surprise</button>');
  }
  // ---------- « Un programme » : proposé tout de suite, un seul réglage, la durée ----------
  // idea.js ne garde que des sorties qu'on a le temps de rejoindre et de faire ; s'il n'y en a pas assez, l'écran le dit et regarde demain
  var DUREES = [[180, "3 heures"], [300, "5 heures"], [600, "Une journée"]], P = null;
  function hm(m) { return m % 1440 === 0 ? "minuit" : Math.floor(m / 60) % 24 + " h" + (m % 60 ? " " + String(m % 60).padStart(2, "0") : ""); }
  function duree(m) { return m < 60 ? m + " min" : hm(m); }
  function programme() {
    var me = ++run; only("page");
    page("Un programme", "Je cherche des sorties qui s’enchaînent…", "", "");
    var fait = false; function une() { if (fait || me !== run) return; fait = true; P = { l: [], i: 0, d: 0 }; composer(0); }
    sorties(function () { api().restos().then(une, une); setTimeout(une, 2500); });
  }
  // d = 0 : on commence par 5 heures, puis 3 heures, puis la journée ; aujourd'hui d'abord, demain ensuite
  function composer(d) {
    var a = [false, true], essais = d ? [d] : [300, 600], tard = new Date().getHours() >= 17, i, k, l;
    for (i = 0; i < 2; i++) for (k = 0; k < essais.length; k++) {
      if (!i && tard && essais[k] === 600) continue;   // après 17 h, une journée commence demain
      l = api().programmes(essais[k], a[i]); if (l.length) { P = { l: l, i: 0, d: essais[k], demain: a[i], voulu: d }; return programmeVu(); }
    }
    P = { l: [], i: 0, d: d || 600, voulu: d }; programmeVu();
  }
  function programmeVu() {
    run++; only("page");
    var q = P.l[P.i], tard = new Date().getHours() >= 17, choix = '<div class="dur" role="group" aria-label="Combien de temps as-tu ?">' + DUREES.map(function (x) { return '<button type="button" data-a="duree" data-id="' + x[0] + '" aria-pressed="' + (P.d === x[0]) + '">' + x[1] + "</button>"; }).join("") + "</div>";
    var pasAuj = P.demain && !(tard && P.d === 600);
    if (!q) {
      page("Pas assez de sorties", "Je n’ai pas trouvé deux sorties proches qui s’enchaînent en " + (P.d === 600 ? "une journée" : P.d / 60 + " heures") + ", ni aujourd’hui ni demain. Je préfère te le dire plutôt que de te faire courir.", choix, '<button type="button" class="go" data-a="retour">' + (G.x ? "Revenir à ma surprise" : "Une surprise à la place") + '</button><button type="button" class="lien" data-a="liste">Voir toutes les sorties</button>');
      return aim("#page .bas .go");
    }
    var st = q.etapes, vraies = st.filter(function (s) { return !s.meal; }), der = vraies[vraies.length - 1], est = vraies.some(function (s) { return s.k.estime; });
    var h = st.map(function (s, i) {
      var ev = s.ev, hop = "";
      if (i) { hop = '<li class="hop">' + s.walk + " min à pied" + (s.pause >= 15 && !s.meal && !st[i - 1].meal ? ", puis " + duree(Math.round(s.pause / 5) * 5) + " de pause" : "") + "</li>"; }
      if (s.meal) return hop + '<li><button type="button" class="nu repas" data-a="fiche" data-id="' + esc(ev.id) + '"><span><small class="h">Vers ' + hh(ev.time) + " · une pause " + (s.meal === "gouter" ? "goûter" : s.meal === "diner" ? "dîner" : "déjeuner") + "</small><b>" + esc(ev.title) + "</b><small>" + esc(ev.kind || "") + " · horaires à vérifier</small></span></button></li>";
      var src = api().vraie(ev) ? ev.photo : "", p = prix(ev), ou = lieu(ev.place);
      return hop + '<li><button type="button" class="etape" data-a="fiche" data-id="' + esc(ev.id) + '"><i class="im">' + (window.__nvDessin ? window.__nvDessin(ev.category) : "") + (src ? '<img src="' + esc(src) + '" alt="" referrerpolicy="no-referrer">' : "") + '</i><span><small class="h">' + (s.k.ouv ? "Vers " + hm(s.deb) + " · ouvert jusqu’à " + hm(s.k.b) : hm(s.deb) + (s.k.estime ? "" : " à " + hm(s.fin))).replace(/(\d) h/g, "$1\u00a0h").replace(/h (\d)/g, "h\u00a0$1") + "</small><b>" + esc(titre(ev)) + "</b><small>" + esc(ou.indexOf(titre(ev)) === 0 ? ou.slice(titre(ev).length).trim() || ou : ou) + (i || !dist(ev) ? "" : " · " + esc(dist(ev).replace(/^À/, "à").replace(/^V/, "v"))) + "</small>" + (p ? "<small>" + esc(p) + "</small>" : "") + "</span></button></li>";
    }).join("");
    page("Ton programme", (pasAuj ? "Pas assez de sorties qui s’enchaînent " + (P.voulu ? "en " + (P.d === 600 ? "une journée" : P.d / 60 + " heures") + " " : "") + "aujourd’hui. Voici pour demain" : P.demain ? "Demain" : "Aujourd’hui") + ", de " + hm(vraies[0].deb) + " à " + (der.k.estime ? "environ " : "") + hm(der.fin) + ".",
      choix + '<ol class="prog">' + h + "</ol>" + '<p class="note">' + (est ? "Quand l’heure de fin n’est pas annoncée, la durée est estimée. " : "") + "Temps à pied estimés. Pense à réserver si besoin." + (moi() || !nomVille() ? "" : " Sans ta position, le départ est le centre de " + esc(nomVille()) + ".") + "</p>",
      (P.l.length > 1 ? '<button type="button" class="go" data-a="pautre">Un autre programme</button>' : "") + '<div class="duo2"><button type="button" class="lien" data-a="penvoi">Envoyer à un ami</button><button type="button" class="lien" data-a="pagenda">Ajouter au calendrier</button></div>');
    [].forEach.call(R.querySelectorAll("#page .im img"), function (im) { im.onerror = function () { im.remove(); }; });
    aim('#page [data-a="duree"][aria-pressed=true]');
  }
  function programmeTexte() {
    return "Ça te dit, ce programme ? " + (P.demain ? "Demain" : "Aujourd’hui") + " :\n" + P.l[P.i].etapes.map(function (s) { return hh(s.ev.time) + " · " + (s.meal ? s.ev.title : titre(s.ev)) + (s.meal ? "" : " (" + lieu(s.ev.place) + ")"); }).join("\n");
  }
  function back() { if (G.x && G.seen[G.x.ev.id]) return show(G.x); if (G.ids.length >= MAX) return done(); if (G.prev === "page" && G.vide === G.mode) return rien(); envelope(); }
  function detail(id) { shut(true); api().open(id); }
  function classic(mode) { shut(true); api().classic(mode); }

  // ---------- envoyer l'enveloppe fermée ----------
  // le lien est dans le texte, pas à part : sinon WhatsApp sur iPhone envoie le message sans l’affiche
  function send(url, txt, nom) {
    if (navigator.share) return navigator.share({ title: nom || "Une surprise pour toi", text: txt + "\n\n" + url }).catch(function () {});
    if (navigator.clipboard) navigator.clipboard.writeText(txt + " " + url).then(function () { var b = $("#page").hidden ? $(".lien") : $("#page .go"); if (b) b.textContent = "Lien copié"; }).catch(function () {});
  }
  function fermer() { if (G && G.passee) noterVu(G.passee, 2); shut(); }   // fermer la question, c'est passer : elle ne revient pas
  function click(e) {
    var b = e.target.closest("[data-a]"); if (!b) return; var a = b.dataset.a, id = b.dataset.id;
    if (a === "x") return fermer();
    if (a === "ouvre") return unseal();
    if (a === "now" || a === "later" || JOURS[a]) { if (G.opening || (a === G.mode && $("#page").hidden)) return;
      if (!G.pret) { G.mode = a; voyons($("#titre").textContent); return; }   // touché pendant la recherche : ce moment-là sera proposé dès que c'est prêt
      api().track("surprise_when", { when: a }); return a === "now" ? maintenant() : plusTard(false, JOURS[a] && a); }
    if (a === "go") return go();
    if (a === "autre") {
      if (G.ami) choisie(G.x);
      if (G.ami) return send(eventShareUrl(G.x.ev), "Je viens ! " + G.x.ev.title);
      if (G.ids.length >= MAX) return done();
      api().track("surprise_next"); api().mark(G.x.ev, "skip"); return envelope();
    }
    if (a === "envoi") { api().track("surprise_share"); mesure("s-partage"); return send("https://whazup.fr/sorties/e/surprise?ev=" + encodeURIComponent(G.x.ev.id) + (G.x.ev.city ? "&v=" + encodeURIComponent(G.x.ev.city) : ""), "Je t’emmène quelque part. Ouvre l’enveloppe :"); }
    if (a === "fiche") { mesure("s-fiche"); return detail(id); }
    if (a === "coeur") return favori();
    if (a === "garder") { var gid = G.passee; api().track("surprise_souvenir"); mesure("s-reponse"); shut(true); return garder(gid); }
    if (a === "pasla") { mesure("s-reponse"); retirer(G.passee); return demarrer(); }
    if (a === "suite") { noterVu(G.passee, 2); return demarrer(); }
    if (a === "goutoui" || a === "goutnon") { noterGouts(a === "goutoui" ? "oui" : "non"); return demarrer(); }
    if (a === "gouts") { var avantMenu = G.prev; noterGouts(accordGouts() === "oui" ? "non" : "oui"); if (G.pret && G.mode) choisir(G.mode); menu(); G.prev = avantMenu; return aim('[data-a="gouts"]'); }   // les surprises déjà préparées sont refaites
    if (a === "revoir") { if (G.seen[id]) return show(G.seen[id]); var ev = api().find(id); if (!ev) return; return (api().montrable(ev) ? photo(ev) : Promise.resolve(null)).then(function (im) { if (!R) return; if (!good(im)) im = null; G.seen[id] = { ev: ev, src: im ? im.src : "", ratio: im ? im.naturalWidth / im.naturalHeight : 0, when: ev.date === D(0) ? "now" : "tomorrow" }; show(G.seen[id]); }); }
    if (a === "menu") return menu();
    if (a === "retour") { if (!G.pret) return demarrer(); return back(); }
    if (a === "prog") { api().track("surprise_plan"); return programme(); }
    if (a === "duree") { api().track("surprise_plan_duree"); return composer(+id); }
    if (a === "pautre") { api().track("surprise_plan_next"); P.i = (P.i + 1) % P.l.length; return programmeVu(); }
    if (a === "penvoi") return send("https://whazup.fr", programmeTexte(), "Un programme");
    if (a === "pagenda") return api().agenda(P.l[P.i].etapes.filter(function (s) { return !s.meal; }));
    if (a === "ancien") return classic(id);
    if (a === "cafes") { location.href = "adresses.html"; return; }
    if (a === "liste") { shut(true); var t = document.querySelector('[data-nv="explore"]'); if (t) t.click(); }
  }
  document.addEventListener("keydown", function (e) {
    clavier = true; if (!host) return; if (e.key === "Escape") { e.stopPropagation(); return fermer(); }
    if (e.key !== "Tab") return;   // le clavier reste dans l'écran ouvert
    var f = [].filter.call(R.querySelectorAll("button"), function (b) { return b.offsetParent; }), i = f.indexOf(R.activeElement); if (!f.length) return;
    e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
  }, true);

  // la même vraie raison, pour la fiche (nouveau.js) ; rien si on ne sait pas
  window.__wzPourquoi = function (ev) { try { return ev && !ev.isPlace && ev.date >= D(0) ? why({ ev: ev }) : ""; } catch (e) { return ""; } };

  // ---------- ouvertures ----------
  window.__wzEnveloppe = function () {
    if (!api() || !document.body.attachShadow) return false;
    G = { ids: [], seen: {}, list: [], ratees: [], jours: [], next: null, mode: "now" };
    build(); api().track("surprise_open", { when: "now" }); mesure("s-ouverte");
    var p = aDemander();
    if (p && window.__openAddSouvenirModal) question(p); else ouvrir();
    return true;
  };
  // « Un programme », demandé depuis l'ancien écran (idea.js)
  window.__wzProgramme = function () {
    if (!api() || !api().programmes || !document.body.attachShadow) return false;
    G = { ids: opened(), seen: {}, list: [], ratees: [], jours: [], next: null, mode: "now" };
    build(); programme(); return true;
  };
  // lien reçu d'un ami : ?ev=…&v=…&surprise=1 → l'enveloppe fermée au lieu de la fiche (une seule fois)
  try {
    var q = new URLSearchParams(location.search), wait = q.get("surprise") === "1" && (q.get("ev") || "").trim(), debut = 0;
    if (wait) {
      var wrap = function () {
        var o = window.openDetail; if (!wait || typeof o !== "function" || o.__wzSur) return;
        var w = function (id) {
          if (!wait || String(id) !== wait) return o.apply(this, arguments);
          if (!api()) {   // idea.js pas encore arrivé : la fiche s'ouvrait et la surprise était gâchée. On l'attend, 6 s au plus
            if (!debut) { debut = Date.now(); (function voir() { if (!api() && Date.now() - debut < 6000) return void setTimeout(voir, 80); if (!api()) wait = ""; w(id); })(); }
            return;
          }
          wait = ""; var ev = api().find(id); if (!ev) return o.apply(this, arguments);
          G = { ami: true, ids: [], seen: {}, list: [], ratees: [], jours: [], next: (api().montrable(ev) ? photo(ev) : Promise.resolve(null)).then(function (im) { return { ev: ev, src: good(im) ? im.src : "", ratio: im ? im.naturalWidth / im.naturalHeight : 0 }; }) };
          build(); envelope();
        };
        w.__wzSur = w.__wzAfter = true; window.openDetail = w;
      };
      wrap(); document.addEventListener("DOMContentLoaded", wrap); window.addEventListener("load", wrap);
    }
  } catch (e) {}
})();
