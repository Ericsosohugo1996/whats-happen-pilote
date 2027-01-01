// whazupeurs.js — « Les Whazupeurs » : des habitants, associations et mairies font découvrir leur commune (déc. 2026).
//  - écrans : la page, le formulaire, l'objectif commun, « Mes contributions », les règles. Lien direct : whazup.fr/#whazupeurs
//  - même circuit que « Suggérer un événement » : collection communityEvents, statut « pending ». Rien n'est visible avant la décision de l'administrateur
//    (whazupeurs-moderation.js, chargé seulement quand on ouvre la modération). L'identifiant commence par « community-whazupeur- ».
//  - la photo, réduite sur le téléphone, reste dans la fiche en attente (champ photoAttente) : elle n'est rangée avec les photos publiques qu'à la validation.
//  - suivi : { etat, motif, message, le } dans la fiche tant qu'elle n'est pas publiée. L'historique et la source sont dans communityContacts (administrateur seulement).
//  - répondre, demander un retrait : une fiche « community-whazupeur-demande-… » { demande: { quoi, pour, texte } }, car l'auteur ne peut pas modifier la sienne.
//  - pas de classement ni de points : un objectif par commune, compté sur les seules propositions validées.
//  - sur la version d'essai, whazupeurs-exemples.js ajoute des exemples, et rien n'est envoyé.
// Pour tout annuler : retirer ce fichier de plus-tard.js et remettre « suggest » dans nouveau/nouveau.js.
(function () {
  "use strict";
  if (window.__wzWhazupeurs && window.__wzWhazupeurs.pret) return;
  var PRE = "community-whazupeur-", RAYON = 30, OBJECTIF = { lieux: 15, evenements: 5 };
  var PILOTE = "Épernay";   // choisie par Eric le 27/12/2026, nom exact : le formulaire n'accepte alors qu'elle. Vide = toutes les communes.
  var GENRES = ["Marché", "Brocante", "Festival", "Musique", "Spectacles", "Expo", "Sport", "Famille", "Soirée", "Divers"];
  var ESSAI = /^whazup-essai\.|^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  if (ESSAI) PILOTE = "";   // la version d'essai montre le parcours dans toutes les communes ; rien n'y est envoyé
  var ROLES = [["habitant", "Habitant"], ["association", "Association"], ["mairie", "Mairie ou office"], ["organisateur", "Organisateur"]];

  // ---------- petits outils ----------
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
  function net(t, n) { return String(t == null ? "" : t).replace(/</g, "‹").replace(/>/g, "›").replace(/[ \t\r\f\v\u00a0]+/g, " ").trim().slice(0, n || 200); }
  function plat(t) { return String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/œ/g, "oe").replace(/[^a-z0-9]+/g, " ").trim().replace(/\b(st|ste)(?= )/g, function (m) { return m === "st" ? "saint" : "sainte"; }); }
  function iso(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function de(n) { return /^Le /.test(n) ? "du " + n.slice(3) : /^Les /.test(n) ? "des " + n.slice(4) : /^[aeiouyhâàéèêëîïôœ]/i.test(n) ? "d’" + n : "de " + n; }
  function a(n) { return /^Le /.test(n) ? "au " + n.slice(3) : /^Les /.test(n) ? "aux " + n.slice(4) : "à " + n; }
  function est(e) { return !!(e && e.whazupeur && String(e.id || "").indexOf(PRE) === 0); }
  function connecte() { try { var u = auth.currentUser; return u && !u.isAnonymous && u.email ? u : null; } catch (e) { return null; } }

  // de simples totaux par semaine, sans la commune ni la personne : retours.js les envoie (et respecte « Ne pas me compter ») ; en essai ils restent en mémoire
  var comptes = window.__wzpComptes = {}, vues = {};
  function mesure(g) { try { if (ESSAI) comptes[g] = (comptes[g] || 0) + 1; else if (typeof window.__wzGeste === "function") window.__wzGeste(g); else (window.__wzGestes = window.__wzGestes || []).push(g); } catch (e) {} }
  // sur ce téléphone seulement : communes où l'invitation a été fermée, ou où la personne a déjà proposé quelque chose
  function notes(k) { try { return JSON.parse(localStorage.getItem(k) || "{}") || {}; } catch (e) { return {}; } }
  function noter(k, nom) { try { var o = notes(k); o[plat(nom)] = Date.now(); localStorage.setItem(k, JSON.stringify(o)); } catch (e) {} }
  // cinq propositions par jour et par téléphone : un frein aux envois en masse, compté sur ce téléphone seulement
  var PAR_JOUR = 5, duJour = null;
  function envoisDuJour() { var j = iso(new Date()), o = notes("wzp_jour"), m = duJour && duJour.jour === j ? duJour.n : 0; if (o.jour && o.jour !== j) try { localStorage.removeItem("wzp_jour"); } catch (e) {} return Math.max(m, o.jour === j && o.n > 0 ? Math.floor(o.n) : 0); }
  function compterEnvoi() { duJour = { jour: iso(new Date()), n: envoisDuJour() + 1 }; try { localStorage.setItem("wzp_jour", JSON.stringify(duJour)); } catch (e) {} }
  // fermée une fois : plus rien dans cette commune pendant 30 jours ; fermée dans deux communes : plus rien nulle part pendant 30 jours
  function silence(nom, t) { var o = notes("wzp_non"), l = Object.keys(o).filter(function (k) { return t - o[k] < 30 * 864e5; }); return l.length > 1 || l.indexOf(plat(nom)) >= 0; }

  // textes envoyés par le public : jamais de code, même si une fiche a été fabriquée hors du formulaire
  function nettoyer(e) {
    if (!est(e) || e.__wzp) return e;
    e.__wzp = 1;
    ["title", "place", "description", "price", "time", "recurring"].forEach(function (k) { if (e[k]) e[k] = net(e[k], k === "description" ? 700 : 200); });
    e.whazupeur = { pseudo: net(e.whazupeur.pseudo, 20), commune: net(e.whazupeur.commune, 60), dep: net(e.whazupeur.dep, 3), compte: e.whazupeur.compte === true, citer: e.whazupeur.citer === true, maPhoto: e.whazupeur.maPhoto === true, adresseTrouvee: e.whazupeur.adresseTrouvee === true, sorte: SORTES[e.whazupeur.sorte] ? e.whazupeur.sorte : e.isPlace ? "lieu" : "evenement", lien: e.whazupeur.lien === true };
    if (e.photo && !/^(https:\/\/|data:image\/)/.test(e.photo)) e.photo = null;
    return e;
  }
  function exemples() { return window.__wzpExemples || []; }
  if (typeof allEvents === "function") {
    var baseAll = allEvents;
    allEvents = function () {   // eslint-disable-line no-global-assign
      var l = baseAll.apply(this, arguments);
      try { ((state && state.communityEvents) || []).forEach(nettoyer); if (exemples().length) l = l.concat(exemples()); } catch (e) {}
      return l;
    };
  }

  // ---------- objectif commun : seulement ce qui est validé, et les pseudos des personnes qui ont dit oui ----------
  function genre(e) { var s = e.whazupeur.sorte; return !e.isPlace ? "evenement" : s === "adresse" || s === "activite" ? s : "lieu"; }
  function objectif(fiches, commune) {
    var o = { lieux: 0, evenements: 0, sortes: { lieu: 0, adresse: 0, activite: 0, evenement: 0 }, merci: [], autres: 0 }, gens = {};
    fiches.forEach(function (e) {
      if (!est(e) || e.status !== "approved" || e.whazupeur.commune !== commune) return;
      o[e.isPlace ? "lieux" : "evenements"]++; o.sortes[genre(e)]++; gens[e.authorId] = gens[e.authorId] || (e.whazupeur.citer ? e.whazupeur.pseudo : "");
    });
    Object.keys(gens).forEach(function (k) { if (!gens[k]) o.autres++; else if (o.merci.indexOf(gens[k]) < 0) o.merci.push(gens[k]); });
    return o;
  }
  function raconte(c) { return c + (/^La /.test(c) ? " racontée" : /^Les /.test(c) ? " racontés" : " raconté") + " par ses habitants"; }
  // où en est une proposition, pour son auteur et pour la modération
  function retiree(e) { return e.status === "rejected" && !!e.suivi && e.suivi.etat === "retiree"; }   // validée, puis enlevée du site
  function etat(e) { return e.status === "approved" ? "validee" : e.status === "rejected" ? "refusee" : e.suivi && e.suivi.etat === "attente" ? "attente" : "recue"; }

  // ---------- communes : même liste que la recherche du site, téléchargée au premier besoin ----------
  var COM = null, comP = null;
  function communes() {
    return comP || (comP = fetch("communes-recherche.json").then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (j) { return (COM = j.map(function (c) { return { nom: c[0], dep: c[1], lat: c[2], lng: c[3], pop: c[4] || 0, p: plat(c[0]) }; })); }).catch(function (e) { comP = null; throw e; }));
  }
  function chercher(q, l) {
    var p = plat(q); if (p.length < 2) return [];
    var note = function (c) { var s = c.p.replace(/^(le|la|les|l) /, ""); return c.p === p || s === p ? 3 : c.p.indexOf(p) === 0 || s.indexOf(p) === 0 ? 2 : 0; };
    return l.map(function (c) { return [note(c), c]; }).filter(function (x) { return x[0]; }).sort(function (x, y) { return y[0] - x[0] || y[1].pop - x[1].pop; }).slice(0, 6).map(function (x) { return x[1]; });
  }
  function km(a1, b1, a2, b2) { return haversineKm(a1, b1, a2, b2); }
  function villeProche(p) { var b = "", d = 1e9; Object.keys(CITIES).forEach(function (k) { var x = km(p.lat, p.lng, CITIES[k].lat, CITIES[k].lng); if (x < d) { d = x; b = k; } }); return b; }
  // l'adresse, si le service officiel la trouve dans la commune ; sinon le centre de la commune, jamais un point au hasard
  function situer(lieu, c) {
    return fetch("https://data.geopf.fr/geocodage/search/?limit=1&q=" + encodeURIComponent(lieu + " " + c.nom) + "&lat=" + c.lat + "&lon=" + c.lng).then(function (r) { return r.json(); }).then(function (j) {
      var f = j && j.features && j.features[0], g = f && f.geometry.coordinates, t = f && f.properties;
      if (g && t.score >= 0.6 && /^(housenumber|street|locality)$/.test(t.type) && plat(t.city) === c.p) return { lat: g[1], lng: g[0], trouvee: true };
      return { lat: c.lat, lng: c.lng, trouvee: false };
    }).catch(function () { return { lat: c.lat, lng: c.lng, trouvee: false }; });
  }

  // ---------- contrôle du formulaire (sans écran, pour les tests) : renvoie [champ, message] ou null ----------
  // cinq sortes : un événement a une date ; un lieu, une activité ou une bonne adresse n'en ont pas ; une affiche photographiée est lue par Whazup, qui écrit la fiche
  var SORTES = { evenement: "Un événement", lieu: "Un lieu", activite: "Une activité", adresse: "Une bonne adresse", affiche: "Une affiche" };
  function sansDate(t) { return t === "lieu" || t === "activite" || t === "adresse"; }
  function verifier(v, auj) {
    var fixe = sansDate(v.type), affiche = v.type === "affiche";
    if (!affiche && v.titre.length < 4 && !(fixe && v.titre.length > 1)) return ["titre", { lieu: "Écris le nom du lieu.", activite: "Écris le nom de l’activité.", adresse: "Écris le nom de cette adresse." }[v.type] || "Écris le nom de l’événement."];
    if (!v.commune) return ["commune", "Choisis ta commune dans la liste."];
    if (PILOTE && v.commune.nom !== PILOTE) return ["commune", "Pendant l’essai, on commence par " + PILOTE + ". Les autres communes viendront ensuite."];
    if (affiche) { if (!v.photo) return ["photo", "Prends l’affiche en photo."]; }
    else {
      if (v.lieu.length < 3) return ["lieu", fixe ? "Indique où c’est : une rue, une place ou un repère." : "Indique le lieu : une salle, une place ou une adresse."];
      if (!fixe && !/^\d{4}-\d\d-\d\d$/.test(v.date)) return ["date", "Choisis le jour."];
      if (!fixe && v.date < auj) return ["date", "Cette date est déjà passée."];
      if (!fixe && v.date > (+auj.slice(0, 4) + 1) + auj.slice(4)) return ["date", "Cette date est dans plus d’un an."];
      if (v.type === "adresse") { if (!v.lien) return ["lien", "Dis-nous si tu y travailles. Les deux réponses conviennent."]; }
      else if (!v.prix) return ["prix", "Dis-nous si c’est gratuit ou payant."];
      if (v.prix === "payant" && v.montant && !(parseFloat(v.montant.replace(",", ".")) > 0 && /^\d{1,4}([.,]\d{1,2})?$/.test(v.montant))) return ["montant", "Écris seulement le prix, par exemple 5 ou 7,50."];
      if (v.photo && !v.droit) return ["droit", "Dis-nous d’où vient la photo."];
      if (v.photo && !v.gens) return ["gens", "Confirme que les personnes visibles sont d’accord et qu’aucun enfant n’est reconnaissable."];
    }
    if (v.pseudo.length === 1) return ["pseudo", "Un pseudo a au moins 2 lettres. Tu peux aussi laisser vide."];   // jamais imposé (demande d'Eric, 31/12/2026)
    if (/@|https?:|www\.|\d{6}/.test(v.pseudo.replace(/[ .]/g, "")) || /\.(fr|com|net|org)\b/i.test(v.pseudo)) return ["pseudo", "Pas d’email, de numéro ni de site dans le pseudo : il est visible par tout le monde."];
    if (!v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.contact)) return ["contact", "Écris un email valable, pour qu’on puisse te poser une question."];
    if (!v.majeur) return ["majeur", "Cet essai est réservé aux personnes de 18 ans ou plus."];
    if (!v.regles) return ["regles", "Accepte les règles pour envoyer ta proposition."];
    return null;
  }
  function prixTexte(v) { return v.prix === "gratuit" ? "Gratuit" : v.prix === "payant" ? (v.montant ? v.montant.replace(".", ",") + " €" : "Payant") : "Voir sur place"; }
  // la même sortie est peut-être déjà sur Whazup : même jour, à moins de 5 km, titre proche (parmi les sorties déjà chargées)
  function deja(v, pos, liste) {
    var mots = plat(v.titre).split(" ").filter(function (m) { return m.length > 3; }), l = liste || []; if (!mots.length) return null;
    if (!liste) try { l = allEvents(); } catch (e) {}
    return l.filter(function (e) {
      if (sansDate(v.type) ? !e.isPlace : e.isPlace || e.date !== v.date) return false;
      if (!(km(pos.lat, pos.lng, e.lat, e.lng) < 5)) return false;
      var t = " " + plat(e.title) + " ", n = mots.filter(function (m) { return t.indexOf(" " + m + " ") >= 0; }).length; return n / mots.length >= 0.6;
    })[0] || null;
  }

  // ---------- écrans : une fenêtre par écran, pour que le « retour » du téléphone ferme seulement le dernier (nav-back.js) ----------
  var CSS = ".wzp{position:fixed;inset:0;z-index:100000;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;background:var(--bg);color:var(--ink);font:400 16px/1.5 var(--txt);text-align:left}" +
    "body:has(> .wzp) > main{visibility:hidden}" +   // Safari sur iPhone montre la page de derrière au-dessus de l'écran, sous sa barre d'adresse
    ".wzp *{box-sizing:border-box}.wzp-in{position:relative;max-width:560px;margin:0 auto;padding:calc(16px + env(safe-area-inset-top,0px)) 18px calc(44px + env(safe-area-inset-bottom,0px))}" +
    ".wzp:before{content:'';position:absolute;inset:0 0 auto;height:420px;pointer-events:none;background:radial-gradient(420px 300px at 0 0,var(--h2),transparent),radial-gradient(460px 340px at 100% 8%,var(--h1),transparent)}" +
    ".wzp h1{font:800 34px/1.08 var(--disp);letter-spacing:-.035em;margin:0 0 10px;color:var(--ink);text-wrap:balance}.wzp h1:focus{outline:0}.wzp h2{font:800 22px/1.15 var(--disp);letter-spacing:-.03em;margin:28px 0 10px;color:var(--ink)}" +
    ".wzp p{margin:0 0 14px}.wzp .m{color:var(--muted)}.wzp .k,.nv-wzp .nv-kick{font-size:14px;font-weight:600;color:var(--coralk)}.wzp .k{margin:0 0 5px}.wzp small,.wzp .s{font-size:14px;line-height:1.45}" +
    ".wzp button{font-family:inherit;cursor:pointer}.wzp-back{min-height:44px;padding:0 15px;margin:0 0 22px;border:1px solid var(--line);border-radius:12px;background:var(--card);color:var(--ink);font-weight:600;font-size:14.5px}" +
    ".wzp-go{display:block;width:100%;min-height:54px;border:0;border-radius:16px;padding:12px 18px;background:linear-gradient(95deg,#FF6B57,#FF8A5B);color:#0B0D24;font-weight:600;font-size:16.5px;box-shadow:0 14px 28px -14px rgba(255,107,87,.8)}.wzp-go[disabled]{opacity:.6}" +
    ".wzp-inv{max-width:560px;margin:18px auto;padding:18px;box-sizing:border-box;border:1px solid var(--line);border-radius:18px;background:var(--card);color:var(--ink);text-align:left}.wzp-inv h2{margin:0 0 6px!important;font-size:20px;line-height:1.25;overflow-wrap:anywhere}.wzp-inv p{margin:0 0 14px;font-size:16px;line-height:1.5}.wzp-inv small{display:block;margin-top:10px;font-size:14px;color:var(--muted)}" +
    ".wzp-c{border:1px solid var(--line);border-radius:18px;background:var(--card);padding:4px 16px}.wzp-l{display:flex;gap:13px;align-items:center;padding:12px 0;width:100%;border:0;background:none;color:inherit;text-align:left;font-size:16px}.wzp-l+.wzp-l{border-top:1px solid var(--line)}.wzp-l b,.wzp-l small{display:block}.wzp-dc{display:flex;gap:14px;width:100%;margin-top:12px;padding:14px 16px;text-align:left;color:inherit;font:inherit;cursor:pointer}.wzp-dc img{width:84px;height:84px;flex:none;border-radius:12px;object-fit:cover}.wzp-dc span{flex:1;min-width:0;overflow-wrap:anywhere}.wzp-dc b,.wzp-dc small,.wzp-dc i{display:block}.wzp-dc b{font-size:18px;line-height:1.25;margin:2px 0 4px}.wzp-dc i{font-style:normal;font-size:15px;line-height:1.4;margin-bottom:4px}.wzp-dc small{color:var(--muted);font-size:14px}.wzp-l small{color:var(--muted)}.wzp-l>span:nth-child(2){flex:1;min-width:0;overflow-wrap:anywhere}" +
    ".wzp-n{flex:none;width:34px;height:34px;border-radius:11px;display:grid;place-items:center;background:color-mix(in srgb,var(--coral) 13%,var(--card));color:var(--coralk);font-weight:800}.wzp-f{color:var(--coralk);font-weight:700;white-space:nowrap}" +
    ".wzp label.t,.wzp legend{display:block;font-weight:600;font-size:14.5px;margin:16px 0 6px;padding:0}.wzp legend{margin-top:0}.wzp fieldset{border:0;margin:16px 0 0;padding:0;min-width:0}.wzp i{font-style:normal;font-weight:400;color:var(--muted)}" +
    ".wzp :is(input:not([type=checkbox],[type=radio],[type=file]),select,textarea){width:100%;min-height:50px;border:1px solid var(--line);border-radius:14px;padding:11px 14px;background:var(--card);color:var(--ink);font:400 16px/1.4 var(--txt);-webkit-appearance:none;appearance:none}.wzp select{padding-right:42px;background-image:linear-gradient(45deg,transparent 50%,var(--muted) 50%),linear-gradient(135deg,var(--muted) 50%,transparent 50%);background-position:calc(100% - 22px) 22px,calc(100% - 17px) 22px;background-size:5px 5px;background-repeat:no-repeat}.wzp ::placeholder{color:var(--muted);opacity:1}" +
    ".wzp :is(input,select,textarea,button):focus-visible,.wzp label:has(input:focus-visible){outline:2px solid var(--indigo);outline-offset:2px}.wzp [aria-invalid=true]{border-color:var(--coralk)!important}" +
    ".wzp-2{display:grid;grid-template-columns:1fr 1fr;gap:10px}.wzp-2>div{min-width:0}.wzp-ch{display:flex;flex-wrap:wrap;gap:8px}.wzp-ch label{position:relative;min-height:44px;display:inline-flex;align-items:center;padding:0 16px;border:1px solid var(--line);border-radius:22px;background:var(--card);font-weight:600;font-size:14.5px;cursor:pointer}.wzp-ch input{position:absolute;opacity:0;inset:0;margin:0}.wzp-ch label:has(:checked){background:var(--ink);color:var(--bg);border-color:var(--ink)}" +
    ".wzp-k{display:flex;gap:11px;align-items:flex-start;padding:10px 0;font-size:14.5px;line-height:1.45;cursor:pointer}.wzp-k input{flex:none;width:24px;height:24px;margin:0;accent-color:#C8381F}" +
    ".wzp-inv .wzp-non{display:inline-flex;align-items:center;min-height:44px;margin:6px 0 -8px;padding:0 4px;border:0;background:none;color:var(--muted);font:600 14.5px var(--txt);cursor:pointer}.wzp-ph{position:relative;display:grid;place-items:center;min-height:76px;border:1.5px dashed var(--line);border-radius:16px;background:var(--card);font-weight:600;overflow:hidden;cursor:pointer}.wzp-ph input{position:absolute;inset:0;opacity:0;width:100%;height:100%;cursor:pointer}.wzp-ph img{display:block;width:100%;max-height:220px;object-fit:cover}" +
    ".wzp-sg{border:1px solid var(--line);border-radius:14px;background:var(--card);margin-top:6px;overflow:hidden}.wzp-sg button{display:block;width:100%;min-height:46px;padding:0 14px;border:0;background:none;color:var(--ink);text-align:left;font-size:15.5px}.wzp-sg button+button{border-top:1px solid var(--line)}.wzp-sg p{margin:0;padding:12px 14px;font-size:14px;color:var(--muted)}" +
    ".wzp-er{margin:16px 0 0!important;padding:12px 14px;border-radius:14px;background:color-mix(in srgb,var(--coral) 13%,var(--card));font-weight:600;font-size:14.5px}.wzp [hidden]{display:none!important}" +
    ".wzp-ba{height:12px;border-radius:9px;background:var(--bg2);border:1px solid var(--line);overflow:hidden;margin:7px 0 16px}.wzp-ba span{display:block;height:100%;border-radius:9px;background:#C8381F}.wzp-p{padding:14px 16px;margin-bottom:12px}.wzp-p>b,.wzp-p>small{display:block}.wzp-p>b{font-size:17px;margin-top:8px}.wzp-p>small{color:var(--muted)}.wzp-ms{margin:10px 0 0!important;padding:11px 13px;border-radius:13px;background:var(--bg2);font-size:15px;overflow-wrap:anywhere;white-space:pre-line}.wzp-et{display:inline-block;border-radius:9px;padding:4px 10px;font-weight:700;font-size:13px;background:#E3E5F5;color:#2B2D66}.wzp-et.attente{background:#FFE9A8;color:#5A4200}.wzp-et.validee{background:#D3F3E0;color:#0C5A33}.wzp-et.refusee{background:#FFDDD7;color:#8E2412}.wzp-sq{display:grid;grid-template-columns:1fr 1fr;border:1px solid var(--line);background:var(--bg2);border-radius:15px;padding:4px;margin:16px 0 8px}.wzp-sq button{min-height:44px;border:0;border-radius:11px;background:none;color:var(--muted);font-weight:600;font-size:14.5px}.wzp-sq [aria-pressed=true]{background:var(--ink);color:var(--bg)}" +
    ".wzp ul{margin:0 0 6px;padding-left:20px}.wzp li{margin:7px 0}.wzp-ex{display:inline-block;margin:0 0 14px;padding:6px 12px;border-radius:10px;background:#FFD23F;color:#14213D;font-weight:700;font-size:13.5px}" +
    "#wzp-badge{display:flex;width:fit-content;max-width:100%;align-items:center;gap:8px;box-sizing:border-box;margin:0 0 14px;padding:7px 14px 7px 8px;border:0;border-radius:18px;background:color-mix(in srgb,var(--coral) 13%,var(--card));color:var(--coralk);font:600 14px/1.35 var(--txt);text-align:left;cursor:pointer}#wzp-badge svg{flex:none}#wzp-badge[hidden]{display:none}" +
    "html body.wz-v2.nv.nv:not(#_) #view-discover>#wzp-nouv{order:0;margin:18px auto 4px;width:100%}html body.wz-v2.nv.nv #view-discover>.nv-wzp{order:12;margin:34px 0 6px}body.wz-nocity #view-discover>.nv-wzp,.nv-wzp[hidden]{display:none!important}.nv-wzp h2{margin:4px 0 14px!important}.nv-wzr{display:flex;gap:12px;overflow-x:auto;scroll-snap-type:x proximity;scrollbar-width:none;margin:0 -24px;padding:0 24px 4px}.nv-wzr::-webkit-scrollbar{display:none}@media(max-width:760px){.nv-wzr{margin:0 -16px;padding:0 16px 4px}}" +
    "@media(max-width:700px){#view-discover .nv-thu[hidden] ~ #wzp-carte{grid-column:auto}#view-discover .nv-thu:not([hidden]) ~ #wzp-carte{grid-column:1/-1}}#wzp-carte[hidden]{display:none!important}" +
    "#view-discover .nv-wzc{flex:none;scroll-snap-align:center;width:250px;height:262px;padding:0;border:0;border-radius:22px;position:relative;overflow:hidden;color:#fff;background:linear-gradient(140deg,#5B5CF0,#E84393);text-align:left;font-family:var(--txt);cursor:pointer}.nv-wzc img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.nv-wzc:after{content:'';position:absolute;inset:0;background:linear-gradient(transparent 22%,rgba(11,13,36,.9) 74%)}.nv-wzc em{position:absolute;z-index:1;left:12px;top:12px;padding:6px 12px;border-radius:15px;background:#fff;color:#0B0D24;font:600 13px/1.4 var(--txt)}.nv-wzp h2+.nv-wzm{margin:-8px 0 14px;color:var(--muted);font-size:15px;line-height:1.4}.nv-wzc>span:not(.wz-amb-tag){position:absolute;z-index:1;inset:auto 15px 14px}.nv-wzc b{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;font:800 19px/1.14 var(--disp);letter-spacing:-.03em;margin:3px 0 7px}.nv-wzc small{display:block;font-size:13px}.nv-wzc small:first-child{color:#FFC9C0;font-weight:600}" +
    "#view-discover .nv-wzl{display:flex;justify-content:space-between;align-items:center;gap:12px;width:100%;box-sizing:border-box;min-height:52px;margin-top:14px;padding:8px 16px;border:1px solid var(--line);border-radius:16px;background:var(--card);color:var(--ink);font:600 15px var(--txt);text-align:left;cursor:pointer}.nv-wzl span{color:var(--coralk);white-space:nowrap}";
  var PIN = '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#C8381F"/><path d="M12 5a5 5 0 0 0-5 5c0 3.600 5 9 5 9s5-5.400 5-9a5 5 0 0 0-5-5zm0 6.700A1.700 1.700 0 1 1 12 8.300a1.700 1.700 0 0 1 0 3.400z" fill="#fff"/></svg>';
  function habiller() { if (document.getElementById("wzp-css")) return; var s = document.createElement("style"); s.id = "wzp-css"; s.textContent = CSS; document.head.appendChild(s); }

  var retourA = {};
  function ecran(nom, titre, html) {
    habiller();
    var id = "wzp-" + nom, vieux = document.getElementById(id); if (vieux) vieux.remove();
    var d = document.createElement("div"); d.id = id; d.className = "wzp"; d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true"); d.setAttribute("aria-label", titre);
    d.innerHTML = '<div class="wzp-in"><button type="button" class="wzp-back" data-wzp="retour">← Retour</button>' + html + "</div>";
    if (!vieux) retourA[id] = document.activeElement;
    document.body.appendChild(d); document.documentElement.style.overflow = "hidden";
    var h = d.querySelector("h1"); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
    return d;
  }
  function fermer(d) {
    if (!d) return;
    if (d.id === "wzp-form") { brouillon = lire(d); brouillon.etape = d.dataset.etape; }   // un « retour » par erreur ne fait pas tout perdre
    d.remove(); var r = retourA[d.id]; delete retourA[d.id]; if (r && r.isConnected) try { r.focus({ preventScroll: true }); } catch (e) {}
    if (!document.querySelector(".wzp")) {
      document.documentElement.style.overflow = "";
    }
  }
  function toutFermer() { [].slice.call(document.querySelectorAll(".wzp")).reverse().forEach(fermer); }
  var EX = function () { return exemples().length ? '<span class="wzp-ex">Données d’exemple</span>' : ""; };

  // la commune dont on parle : celle du lien reçu ou de l'invitation, sinon celle affichée par le site
  var ici = null, iciPret = Promise.resolve(null), roleLien = "";
  function affichee() { try { var L = window.__wzLocal; return state.userPos ? L && L.label ? String(L.label).replace(/ \(.*$/, "") : "" : CITIES[state.city].name; } catch (e) { return ""; } }
  function laCommune() { return ici ? ici.nom : PILOTE || affichee(); }
  function ouverte(nom) { return !!nom && (!PILOTE || nom === PILOTE); }
  function slug(c) { return c.p.replace(/ /g, "-") + "-" + c.dep.toLowerCase(); }
  // « Die » : la commune de ce nom la plus proche de ce que la personne regarde ; « die-26 » : celle du lien
  function trouver(l, nom, code, pres) {
    var x = l.filter(function (c) { return code ? slug(c) === code : c.p === plat(nom); });
    return x.sort(function (m, n) { return !code && pres ? km(pres.lat, pres.lng, m.lat, m.lng) - km(pres.lat, pres.lng, n.lat, n.lng) : n.pop - m.pop; })[0] || null;
  }
  function situerIci(nom, code) {
    var pres = null; try { pres = state.userPos || CITIES[state.city]; } catch (e) {}
    ici = nom ? { nom: nom } : null;
    return (iciPret = communes().then(function (l) { var c = trouver(l, nom, code, pres); if (c) ici = c; return c; }).catch(function () { return null; }));
  }
  // un village n'a pas quinze lieux à montrer : l'objectif suit la taille de la commune
  function but(pop) { return !pop || pop >= 10000 ? OBJECTIF : pop >= 2000 ? { lieux: 8, evenements: 3 } : { lieux: 3, evenements: 1 }; }
  function publiees() { try { return (state.communityEvents || []).map(nettoyer).concat(exemples()); } catch (e) { return exemples(); } }
  function lien(k, t, s) { return '<button type="button" class="wzp-l" data-wzp="' + k + '"><span hidden></span><span><b>' + t + "</b><small>" + s + '</small></span><span class="wzp-f">Voir →</span></button>'; }
  function page() {
    var e = function (n, t, s) { return '<div class="wzp-l"><span class="wzp-n">' + n + "</span><span><b>" + t + "</b><small>" + s + "</small></span></div>"; };
    var c = laCommune(), oc = objectif(publiees(), c), total = oc.lieux + oc.evenements, ok = !c || ouverte(c), pro = { association: "Une activité toute l’année, un lieu à montrer, un événement ouvert à tous ? Fais-le découvrir ici, gratuitement.", mairie: "Une fête, un marché, un lieu à montrer ? Annonce-le ici, gratuitement, pour les habitants et les visiteurs.", organisateur: "Tu organises quelque chose d’ouvert à tous ? Annonce-le ici, gratuitement." }[roleLien];
    ecran("page", "Les Whazupeurs", '<p class="k">Les Whazupeurs' + (c ? " · " + esc(c) : "") + '</p><h1>La France se découvre ensemble.</h1><p class="m" style="font-size:17px">' + (pro || "Fais découvrir ta commune ! Un lieu que tu aimes, une bonne adresse, une activité, une sortie : raconte, on s’occupe du reste.") + "</p>" +
      (ok ? '<button type="button" class="wzp-go" data-wzp="form"' + (c ? ' data-commune="' + esc(c) + '"' : "") + ">Faire découvrir " + (c ? esc(c) : "ma commune") + "</button>" : '<p>Les Whazupeurs commencent ' + esc(a(PILOTE)) + '. Ta commune viendra ensuite. Tu peux déjà y annoncer un événement.</p><button type="button" class="wzp-go" data-wzp="publier">Publie ton événement</button>') +
      (pro ? '<p class="m s" style="margin-top:14px">Tu as déjà un agenda en ligne ? <a href="mailto:whazup.contact@gmail.com?subject=' + encodeURIComponent("Notre agenda" + (c ? " à " + c : "")) + '" style="color:var(--coralk)">Envoie-nous son adresse</a>, on regarde comment le reprendre sans double saisie.</p>' : "") +
      '<h2>Comment ça marche</h2><div class="wzp-c">' + e(1, "Tu proposes", "Un lieu, une bonne adresse, une activité ou un événement.") + e(2, "Whazup vérifie", "Rien n’est publié sans vérification.") + e(3, "Les visiteurs découvrent", "Avec ton pseudo si tu veux, jamais ton nom.") + "</div>" +
      '<div class="wzp-c" style="margin-top:12px">' + lien("propositions", "Mes contributions", "Ce que tu fais découvrir, et ce qui est en cours") + (c && ok ? lien("objectif", raconte(c), total ? "Déjà " + total + (total > 1 ? " découvertes vérifiées" : " découverte vérifiée") : "Ce qu’on veut faire découvrir ensemble") + lien("inviter", "Inviter quelqu’un d’ici", "Un voisin, une association, la mairie") : "") + lien("regles", "Les règles", "Photos, enfants, vérification") + "</div>" +
      (ESSAI ? '<h2>Pour Eric, en essai seulement</h2><div class="wzp-c">' + lien("moderation", "L’espace de modération", window.__wzBaseEssai ? "Dans la base de test" : "Avec des exemples, rien n’est enregistré") + "</div>" : "") +
      '<p class="m s" style="margin-top:16px">Gratuit. Réservé aux adultes pendant l’essai. Habitants, associations et mairies bienvenus.</p>');
  }

  // ---------- inviter quelqu'un d'ici : la personne envoie elle-même le message ; Whazup ne contacte personne et ne demande aucun numéro ----------
  var CIBLES = [["habitant", "Un voisin, un ami", "Quelqu’un qui connaît bien le coin"], ["association", "Une association", "Fêtes, lotos, concerts, clubs"], ["mairie", "La mairie ou l’office de tourisme", "Marchés, fêtes, lieux à visiter"], ["organisateur", "Un café, une salle, un organisateur", "Soirées, expos, ateliers"]];
  function message(role, c) {
    var t = { habitant: "Tu connais bien " + c.nom + " ? Fais découvrir une sortie ou un lieu que tu aimes sur Whazup.", association: "Votre association peut faire découvrir ses activités et ses événements ouverts à tous " + a(c.nom) + " sur Whazup.",
      mairie: "Vous pouvez annoncer les marchés, les fêtes et les lieux à découvrir " + a(c.nom) + " sur Whazup.", organisateur: "Vous organisez quelque chose d’ouvert à tous " + a(c.nom) + " ? Annoncez-le sur Whazup." }[role];
    return t + " C’est gratuit, et tout est vérifié avant d’être publié :\n\n" + (ESSAI ? location.origin : "https://whazup.fr") + "/#whazupeurs/" + slug(c) + (role === "habitant" ? "" : "/" + role);
  }
  function inviterQuelquun() {
    var n = laCommune(), va = function (c) {
      if (!c) return alerte("La liste des communes ne répond pas. Vérifie ta connexion et réessaie."); ici = c;
      ecran("inviter", "Inviter quelqu’un d’ici", '<p class="k">Les Whazupeurs · ' + esc(c.nom) + '</p><h1>Qui connaît bien ' + esc(c.nom) + ' ?</h1><p class="m">Choisis à qui tu écris. Ton téléphone ouvre un message déjà prêt : c’est toi qui l’envoies.</p><div class="wzp-c">' +
        CIBLES.map(function (x) { return '<button type="button" class="wzp-l" data-wzp="envoyer" data-role="' + x[0] + '"><span hidden></span><span><b>' + x[1] + "</b><small>" + x[2] + '</small></span><span class="wzp-f">Écrire →</span></button>'; }).join("") + '</div><p class="wzp-cp" role="status" hidden></p><p class="m s" style="margin-top:16px">Whazup ne voit pas à qui tu écris.</p>');
    };
    return ici && ici.dep ? va(ici) : situerIci(n).then(va);
  }
  function envoyerInvitation(role) {
    mesure("s-wzinvite"); var t = message(role, ici), dire = function (x) { var p = document.querySelector("#wzp-inviter .wzp-cp"); if (p) { p.hidden = false; p.textContent = x; } };
    var copier = function () { return (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { dire("Message copié. Colle-le où tu veux."); }).catch(function () { dire(t); }); };
    if (!navigator.share) return copier();
    return navigator.share({ title: "Les Whazupeurs", text: t }).catch(function (e) { if (!e || e.name !== "AbortError") return copier(); });   // le lien reste dans le texte, comme pour une sortie : voir share-event.js
  }

  function regles() {
    var u = function (t, l) { return "<h2>" + t + "</h2><ul>" + l.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul>"; };
    ecran("regles", "Les règles des Whazupeurs", '<h1>Les règles</h1><p class="m">Courtes, pour que tout le monde puisse s’y fier.</p>' +
      u("Ce que tu peux proposer", ["Un événement ouvert à tous, avec un lieu et une date.", "Un lieu public à découvrir, une activité ouverte à tous, une bonne adresse. Si tu y travailles, dis-le.", PILOTE ? "Pendant l’essai, seulement " + a(PILOTE) + "." : "Dans ta commune, même toute petite.", "Ce que tu écris est exact, à ta connaissance. Tu ne connais pas l’heure ou le prix ? Dis-le. N’invente rien."]) +
      u("Ce qu’on refuse", ["Les soirées privées et les adresses de particuliers sans leur accord.", "La publicité, les arnaques, les contenus illégaux, haineux, violents ou sexuels.", "Se faire passer pour quelqu’un d’autre. Si tu représentes une mairie, une association ou un organisateur, on peut te demander de le prouver."]) +
      u("Les photos", ["Tu as pris la photo, ou son auteur t’a donné son accord écrit. Une image trouvée sur Internet ne convient pas.", "L’avoir prise ne suffit pas toujours : une œuvre, une affiche ou une personne visible peut demander un autre accord.", "Les personnes qu’on reconnaît sont d’accord. Aucun enfant reconnaissable."]) +
      u("Tes droits", ["Tu gardes tes droits sur ton texte et ta photo.", "Tu autorises Whazup, gratuitement et sans exclusivité, à les afficher sur whazup.fr avec ta proposition, et à corriger le texte, jusqu’à leur retrait."]) +
      u("La vérification", ["Chaque proposition est vérifiée par une personne avant d’apparaître.", "S’il manque quelque chose, on te pose une question. Si on refuse, on te dit pourquoi.", "Une erreur, une annulation ? Écris-nous et on corrige."]) +
      u("Ton pseudo et ton email", ["Le pseudo est facultatif. Si tu en mets un, il est visible par tous : évite ton nom de famille.", "Ton email reste confidentiel. Il sert seulement à parler de ta proposition, jamais à de la publicité.", "Tu peux demander le retrait d’une proposition, d’une photo ou de ton pseudo dans « Mes contributions », ou à <a href=\"mailto:whazup.contact@gmail.com\" style=\"color:var(--coralk)\">whazup.contact@gmail.com</a>.", "Si tu supprimes ton compte, tu choisis : retirer tes fiches publiées, ou les laisser sans ton pseudo, ton email ni ta photo."]) +
      '<p class="m s" style="margin-top:18px">L’essai est réservé aux personnes de 18 ans ou plus.</p>');
  }

  function ecranObjectif() {
    if (!ici || !ici.dep) { var nom = laCommune(); return situerIci(nom).then(function (c) { if (!c) ici = { nom: nom, dep: "?" }; ecranObjectif(); }); }
    var c = laCommune(), OBJ = but(ici.pop), o = objectif(publiees(), c); var S = o.sortes, li = function (n, un, des) { return '<div class="wzp-l"><span class="wzp-n">' + n + "</span><span><b>" + (n > 1 ? des : un) + "</b></span></div>"; };
    var auj = iso(new Date()), tout = publiees().filter(function (e) { return est(e) && e.status === "approved" && e.whazupeur.commune === c; }), l = melanger(tout.filter(function (e) { return e.isPlace || e.date >= auj; }).sort(function (x, y) { return (x.date || "") < (y.date || "") ? -1 : (x.date || "") > (y.date || "") ? 1 : y.createdAt - x.createdAt; })), passe = tout.length - l.length;
    ecran("objectif", raconte(c), '<p class="k">Les Whazupeurs</p><h1>' + esc(raconte(c)) + "</h1>" + EX() + '<p class="m">' + (tout.length ? "Des lieux, des adresses et des sorties choisis par des gens d’ici, puis vérifiés par Whazup. Merci à eux&nbsp;!" : "Tout reste à faire découvrir. Tu commences ?") + "</p>" +
      l.map(function (e) {
        var mots = /proposée? par un Whazupeur/.test(e.description || "") ? "" : net(e.description, 140);
        return '<button type="button" class="wzp-c wzp-dc" data-wzp="voir" data-id="' + esc(e.id) + '">' + (/souvenirs(%2F|\/)/i.test(e.photo || "") ? '<img alt="" loading="lazy" decoding="async" src="' + esc(e.photo) + '">' : "") + "<span><small>" + esc(quand(e)) + "</small><b>" + esc(e.title) + "</b>" + (mots ? "<i>«&nbsp;" + esc(mots) + "&nbsp;»</i>" : "") + (e.whazupeur.pseudo ? "<small>Fait découvrir par " + esc(e.whazupeur.pseudo) + "</small>" : "") + "</span></button>";
      }).join("") + (passe ? '<p class="m s" style="margin:12px 0 0">Et ' + passe + (passe > 1 ? " événements déjà passés." : " événement déjà passé.") + "</p>" : "") +
      '<button type="button" class="wzp-go" data-wzp="form" data-commune="' + esc(c) + '" style="margin-top:16px">Faire découvrir ' + esc(c) + "</button>" + '<button type="button" class="wzp-back" data-wzp="inviter" style="margin:12px 0 0">Inviter quelqu’un d’ici</button>' +
      '<h2>Ce qu’on fait découvrir ensemble</h2><div class="wzp-c">' + li(S.lieu, "Lieu à découvrir", "Lieux à découvrir") + li(S.adresse, "Bonne adresse", "Bonnes adresses") + li(S.activite, "Activité", "Activités") + li(S.evenement, "Événement", "Événements") + '</div><p class="m s" style="margin:12px 0 0">Pour se repérer : ' + OBJ.lieux + " lieux, adresses ou activités, et " + OBJ.evenements + (OBJ.evenements > 1 ? " événements" : " événement") + ". Ce n’est pas une course : une proposition vérifiée et utile compte plus que dix à peu près.</p>");
  }

  // ---------- « Mes contributions » : ce que la personne a envoyé, avec ce compte ou depuis ce téléphone ----------
  var ETATS = { recue: ["Reçue", "Whazup la vérifie."], attente: ["En attente", ""], validee: ["Publiée", "Vérifiée et visible par tous. Merci !"], refusee: ["Refusée", "Elle n’est pas sur le site."] }, miennes = [];
  function mesFiches(attendu) {
    if (exemples().length) return Promise.resolve(window.__wzpExemplesMiennes || []);
    var u = null; try { u = auth.currentUser; } catch (e) {}
    // page tout juste ouverte ou rechargée par le téléphone : le compte n'est retrouvé qu'après quelques secondes, on l'attend (12 s au plus)
    if (!u && !attendu) return Promise.race([window.__authReady, new Promise(function (r) { setTimeout(r, 12000); })]).then(function () { return mesFiches(1); });
    if (!u) return Promise.reject(new Error("pas de session"));
    return db.collection("communityEvents").where("authorId", "==", u.uid).get().then(function (s) { return s.docs.map(function (d) { return Object.assign({}, d.data(), { id: d.id }); }); });
  }
  function propositions(vers) {   // vers : la fiche dont on vient d'envoyer la demande, montrée tout de suite (sinon la page repart du haut et la confirmation ne se voit pas)
    var d = ecran("propositions", "Mes contributions", '<h1>Mes contributions</h1><p class="m">Ce que tu fais découvrir, et où en est chaque proposition.</p>' + EX() + '<div class="wzp-mp" aria-live="polite"><p class="m">Un instant…</p></div>'), z = d.querySelector(".wzp-mp");
    mesFiches().then(function (l) {
      miennes = l;
      var dem = {}; l.forEach(function (e) { var q = e.demande, c2 = q && q.pour + "|" + q.quoi; if (q && e.status === "pending" && !(dem[c2] && q.pseudo)) dem[c2] = q; });
      var f = l.filter(est).sort(function (x, y) { return y.createdAt - x.createdAt; });
      var carte = function (e) {
        var k = etat(e), m = e.suivi && k !== "validee" && k !== "recue" ? net(e.suivi.message, 600) : "", b = function (x, t, plein) { return '<button type="button" class="' + (plein ? "wzp-go" : "wzp-back") + '" data-wzp="' + x + '" data-id="' + esc(e.id) + '" style="margin:10px 8px 0 0">' + t + "</button>"; };
        return '<div class="wzp-c wzp-p" data-fiche="' + esc(e.id) + '"><span class="wzp-et ' + k + '">' + (retiree(e) ? "Retirée" : ETATS[k][0]) + "</span><b>" + esc(net(e.title, 90)) + "</b><small>" + esc(quand(e)) + " · " + esc(net(e.whazupeur.commune, 60)) + "</small>" + (m ? '<p class="wzp-ms">' + esc(m) + "</p>" : '<p class="s" style="margin:6px 0 0">' + (k === "validee" && !e.isPlace && e.date < iso(new Date()) ? "L’événement est passé. Merci de l’avoir fait découvrir !" : ETATS[k][1]) + "</p>") +
          (k === "attente" ? (dem[e.id + "|reponse"] ? '<p class="m s" style="margin:8px 0 0">Ta réponse est envoyée.</p>' : b("repondre", "Répondre", 1)) : "") + (k === "validee" && !exemples().length ? b("voir", "Voir la fiche") + b("partager", "Partager") : "") +
          (dem[e.id + "|retrait"] ? '<p class="m s" style="margin:8px 0 0">' + (dem[e.id + "|retrait"].pseudo === true ? "Ta demande est envoyée : ton pseudo sera retiré, la découverte reste." : "Ta demande de retrait est envoyée.") + "</p>" + (dem[e.id + "|retrait"].pseudo === true ? b("retrait", "Demander le retrait") : "") : (k === "validee" && net(e.whazupeur.pseudo, 20) ? b("sanspseudo", "Retirer mon pseudo") : "") + b("retrait", k === "refusee" ? "Demander l’effacement" : "Demander le retrait")) + "</div>";
      }, L = [["attente", "Une question pour toi"], ["validee", "Publiées sur Whazup"], ["recue", "En cours de vérification"], ["refusee", "Pas sur le site"]].map(function (x) { return [x[1], f.filter(function (e) { return etat(e) === x[0]; })]; }).filter(function (x) { return x[1].length; });
      z.innerHTML = (f.length ? fierte(f) + L.map(function (x) { return (L.length > 1 ? "<h2>" + x[0] + "</h2>" : "") + x[1].map(carte).join(""); }).join("") : "<p>Tu n’as encore rien proposé" + (connecte() ? "" : " depuis ce téléphone") + ".</p>" + '<button type="button" class="wzp-go" data-wzp="form">Faire découvrir ma commune</button>') +
        (connecte() || exemples().length ? "" : '<p class="m s" style="margin-top:14px">Sans compte, tes propositions restent visibles seulement sur ce téléphone, qui peut finir par les oublier. Crée un compte ici pour les garder. Tu en as déjà un ? Connecte-toi avec le bonhomme, en haut de l’accueil, pour les retrouver.</p>') +
        (exemples().length ? "" : '<p class="m s" style="margin-top:14px">Une précision à ajouter, ou une proposition introuvable ? Écris à <a href="mailto:whazup.contact@gmail.com" style="color:var(--coralk)">whazup.contact@gmail.com</a>, depuis l’email de ta proposition.</p>');
      var la = typeof vers === "string" && [].filter.call(z.querySelectorAll("[data-fiche]"), function (x) { return x.getAttribute("data-fiche") === vers; })[0]; if (la) { la.tabIndex = -1; la.focus({ preventScroll: true }); la.scrollIntoView({ block: "center" }); }
      marquer(f);
    }).catch(function (e) { console.error(e); z.innerHTML = "<p>Tes propositions ne répondent pas. Vérifie ta connexion, puis reviens dans un instant.</p>"; });
  }
  // ---------- ce que la personne a permis de faire découvrir : seulement ce qui est vérifié et compté, jamais un rang ----------
  function compter(l) { var o = { lieu: 0, adresse: 0, activite: 0, evenement: 0 }; l.forEach(function (e) { o[genre(e)]++; }); return o; }
  function dire(o) {
    var t = [["lieu", "lieu", "lieux"], ["adresse", "bonne adresse", "bonnes adresses"], ["activite", "activité", "activités"], ["evenement", "événement", "événements"]].filter(function (x) { return o[x[0]]; }).map(function (x) { return o[x[0]] + " " + (o[x[0]] > 1 ? x[2] : x[1]); });
    return t.length > 1 ? t.slice(0, -1).join(", ") + " et " + t[t.length - 1] : t[0] || "";
  }
  function fierte(f) {
    var p = f.filter(function (e) { return etat(e) === "validee"; }), par = {}; if (!p.length) return "";
    p.forEach(function (e) { (par[e.whazupeur.commune] = par[e.whazupeur.commune] || []).push(e); });
    return '<div class="wzp-c wzp-p"><b style="margin-top:0">Grâce à toi</b>' + Object.keys(par).map(function (c) {
      var o = objectif(publiees(), c), n = o.lieux + o.evenements;
      return '<p style="margin:6px 0 0">On découvre ' + esc(a(net(c, 60))) + " " + dire(compter(par[c])) + "." + (n > par[c].length ? " Avec les autres habitants, la commune en compte " + n + "." : "") + "</p>";
    }).join("") + '<button type="button" class="wzp-back" data-wzp="inviter" style="margin:12px 0 0">Inviter quelqu’un d’ici</button></div>';
  }
  // la bonne nouvelle, à l'ouverture de Whazup : lue dans les fiches publiées que le site a déjà ; une réponse de Whazup, elle, demande une lecture, faite une fois et seulement si on a proposé quelque chose depuis moins de 90 jours
  var reponsesLues = null, NV = "wzp_vu";
  function cle(e) { return e.id + "|" + etat(e); }
  function marquer(l) { try { var o = notes(NV); l.forEach(function (e) { if (etat(e) !== "recue") o[cle(e)] = 1; }); localStorage.setItem(NV, JSON.stringify(o)); } catch (e) {} var c = document.getElementById("wzp-nouv"); if (c) c.remove(); }
  function aDire(l, uid, vu, jour) { return l.filter(function (e) { return est(e) && e.authorId === uid && etat(e) !== "recue" && !vu[cle(e)] && (e.isPlace || !e.date || e.date >= jour); }); }
  function nouvelles() {
    var h = document.getElementById("nv-hero"), u = null, c = document.getElementById("wzp-nouv"), t = Date.now(), f = notes("wzp_fait"); try { u = auth.currentUser; } catch (e) {} if (!h || !u) return;
    if (!reponsesLues && Object.keys(f).some(function (k) { return t - f[k] < 90 * 864e5; })) { reponsesLues = []; mesFiches().then(function (l) { reponsesLues = l.filter(est).filter(function (e) { return e.status !== "approved"; }); miennes = l; nouvelles(); }).catch(function (e) { console.error(e); }); }
    var l = aDire((state.communityEvents || []).concat(reponsesLues || []), u.uid, notes(NV), iso(new Date())), p = l.filter(function (e) { return etat(e) === "validee"; }).map(nettoyer), x = p[0] || l[0];
    if (!x) { if (c) c.remove(); return; }
    var id = l.map(cle).join(); if (c && c.getAttribute("data-cle") === id) return; if (c) c.remove();
    habiller(); c = document.createElement("section"); c.id = "wzp-nouv"; c.className = "wzp-inv"; c.setAttribute("data-cle", id); c.setAttribute("aria-label", "Des nouvelles de tes contributions");
    var ti = "« " + esc(net(x.title, 90)) + " »", co = esc(net(x.whazupeur.commune, 60)), b = function (k, y, plein) { return '<button type="button" class="' + (plein ? "wzp-go" : "wzp-non") + '" data-wzp="' + k + '" data-id="' + esc(x.id) + '">' + y + "</button>"; };
    c.innerHTML = p.length ? "<h2>Merci" + (x.whazupeur.pseudo ? " " + esc(x.whazupeur.pseudo) : "") + "&nbsp;!</h2><p>" + (p.length > 1 ? p.length + " de tes découvertes sont publiées" : "Ta découverte " + ti + " est publiée") + " sur Whazup. Grâce à toi, on connaît un peu mieux " + co + ".</p>" + (p.length > 1 ? b("propositions", "Voir mes contributions", 1) : b("voir", "Voir ma découverte", 1)) + '<div style="display:flex;flex-wrap:wrap;gap:0 18px">' + (p.length > 1 ? "" : b("partager", "Envoyer à mes proches") + b("propositions", "Mes contributions")) + b("vu", "Fermer") + "</div>"
      : "<h2>Whazup t’a répondu</h2><p>Au sujet de " + ti + ".</p>" + b("propositions", "Lire la réponse", 1) + b("vu", "Fermer");
    c.wzpDites = p.length ? p : l; var mq = document.getElementById("nv-mq"); if (mq && h.contains(mq)) mq.insertAdjacentElement("beforebegin", c); else h.insertAdjacentElement("afterend", c);   // juste sous « Surprends-moi » : plus bas, on pouvait ne jamais le voir (essai d'Eric, 31 déc.)
  }
  // la personne envoie elle-même la fiche, avec ses mots à elle : Whazup n'écrit à personne
  function partager(id) {
    var e = null; try { e = findEventById(id); } catch (x) {} e = e || miennes.filter(function (x) { return x.id === id; })[0]; if (!e) return;
    var lienF = typeof eventShareUrl === "function" ? eventShareUrl(e) : "https://whazup.fr/"; if (window.__wzBaseEssai) lienF = lienF.replace("https://whazup.fr/?", location.origin + "/?base=essai&");
    var t = "J’ai fait découvrir « " + net(e.title, 90) + " » sur Whazup, " + a(net(e.whazupeur.commune, 60)) + ". Et toi, quel endroit aimes-tu ici ?\n" + lienF, copie = function () { return (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { alerte("Message copié. Colle-le où tu veux.", "C’est prêt"); }).catch(function () { alerte(t, "Message à copier"); }); };
    mesure("s-wzinvite"); if (!navigator.share) return copie();
    return navigator.share({ title: net(e.title, 90), text: t }).catch(function (x) { if (!x || x.name !== "AbortError") return copie(); });
  }
  function quand(e) { var so = e.whazupeur && e.whazupeur.sorte; if (so === "affiche" && !e.date) return "À lire sur l’affiche"; if (e.isPlace) return (so === "activite" ? "Activité" : so === "adresse" ? "Bonne adresse" : "Lieu à découvrir") + (e.recurring ? ", " + net(e.recurring, 80) : ""); var d = new Date(e.date + "T12:00:00"); return isNaN(d) ? "Date inconnue" : d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }) + (e.time ? " à " + String(e.time).replace(":", " h ") : ", heure inconnue"); }
  // répondre ou demander un retrait
  function ecranDemande(quoi, id, pseudo) {
    var e = miennes.filter(function (x) { return x.id === id; })[0]; if (!e) return;
    var rep = quoi === "reponse", titre = pseudo ? "Retirer mon pseudo" : etat(e) === "refusee" ? "Demander l’effacement" : "Demander le retrait", d = ecran("demande", rep ? "Répondre" : titre, "<h1>" + (rep ? "Ta réponse" : titre) + '</h1><p class="m">' + esc(net(e.title, 90)) + "</p>" + (rep && e.suivi ? '<p class="wzp-ms">' + esc(net(e.suivi.message, 600)) + "</p>" : "") +
      '<form novalidate><label class="t" for="wzp-i-rep">' + (rep ? "Écris ta réponse" : "Que veux-tu retirer, et pourquoi ? <i>(la raison est facultative)</i>") + '</label><textarea name="texte" id="wzp-i-rep" rows="4" maxlength="600">' + (rep ? "" : pseudo ? "Seulement mon pseudo. La découverte peut rester." : "Toute la proposition") + '</textarea><p class="wzp-er" role="alert" hidden></p><button type="submit" class="wzp-go" style="margin-top:16px">Envoyer</button></form>');
    d.querySelector("form").addEventListener("submit", function (ev) {
      ev.preventDefault(); var b = d.querySelector(".wzp-go"), t = net(d.querySelector("textarea").value, 600), u = null; if (b.disabled) return;
      if (t.length < 2) return erreur(d, ["texte", "Écris quelques mots."]);
      try { u = auth.currentUser; } catch (x) {}
      var f = demande(quoi, id, t, u || { uid: "exemple" }, pseudo); b.disabled = true;
      (exemples().length ? Promise.resolve(miennes.push(f)) : db.collection("communityEvents").doc(f.id).set(f)).then(function () { fermer(d); propositions(id); }).catch(function (x) { console.error(x); b.disabled = false; erreur(d, ["", "L’envoi a échoué. Réessaie dans un instant."]); });
    });
  }
  function demande(quoi, pour, texte, u, pseudo) { var t = Date.now(), q = { quoi: quoi, pour: pour, texte: texte }; if (pseudo) q.pseudo = true; return { id: PRE + "demande-" + t, status: "pending", authorId: u.uid, createdAt: t, demande: q }; }

  // ---------- formulaire ----------
  var brouillon = null, choisie = null, image = null, vuDeja = "", envoi = false;
  function lire(d) {
    var q = function (n) { var x = d.querySelector('[name="' + n + '"]'); return x ? net(x.value, x.maxLength > 0 ? x.maxLength : 200) : ""; }, r = function (n) { var x = d.querySelector('[name="' + n + '"]:checked'); return x ? x.value : ""; }, u = connecte();
    return { titre: q("titre"), genre: q("genre"), saisie: q("commune"), commune: choisie, lieu: q("lieu"), date: q("date"), heure: q("heure"), prix: r("prix"), montant: q("montant").replace(/\s*(€|euros?)\s*$/i, ""), texte: q("texte"),
      photo: image, droit: r("droit"), gens: !!r("gens"), pseudo: q("pseudo"), contact: q("contact"), type: SORTES[q("type")] ? q("type") : "evenement", quand: q("quand"), lien: r("lien"), role: q("role"), regles: !!r("regles"), majeur: !!r("majeur"), email: u ? u.email : "" };
  }
  function formulaire(neuf) {
    if (envoisDuJour() >= PAR_JOUR) return ecran("limite", "À demain", "<h1>Merci, c’est déjà beaucoup&nbsp;!</h1><p>Tu as envoyé " + PAR_JOUR + " propositions aujourd’hui. Une personne de Whazup vérifie chacune d’elles, alors on s’arrête là pour ce jour. Tu pourras continuer demain.</p>" +
      '<p>Quelque chose d’urgent&nbsp;? Écris à <a href="mailto:whazup.contact@gmail.com" style="color:var(--coralk)">whazup.contact@gmail.com</a>.</p><button type="button" class="wzp-go" data-wzp="propositions">Voir mes contributions</button>');
    if (neuf || !brouillon) {
      if (neuf) brouillon = null; choisie = null; image = null;
    }
    vuDeja = "";
    var b = brouillon || { type: "evenement", role: neuf && neuf.role || roleLien || "habitant", genre: "", prix: "", pseudo: neuf && neuf.pseudo || "", contact: neuf && neuf.contact || "" }, j = new Date(), max = new Date(j.getFullYear() + 1, j.getMonth(), j.getDate()), u = connecte();
    var v = function (n) { return ' name="' + n + '" id="wzp-i-' + n + '" value="' + esc(b[n] || "") + '"'; }, L = function (n, t) { return '<label class="t" for="wzp-i-' + n + '">' + t + "</label>"; };
    var R = function (n, k, t) { return '<label><input type="radio" name="' + n + '" value="' + k + '"' + (b[n] === k ? " checked" : "") + ">" + t + "</label>"; }, K = function (n, t) { return '<label class="wzp-k"><input type="checkbox" name="' + n + '" value="1"' + (b[n] ? " checked" : "") + "><span>" + t + "</span></label>"; };
    var P = function (pour, h) { return '<div data-pour="' + pour + '">' + h + "</div>"; }, E = function (n, h) { return '<div class="wzp-e" data-e="' + n + '" hidden>' + h + "</div>"; };
    var S = function (k, t, x) { return '<button type="button" class="wzp-l" data-wzp="sorte" data-s="' + k + '"><span hidden></span><span><b>' + t + "</b><small>" + x + '</small></span><span class="wzp-f" aria-hidden="true">→</span></button>'; };
    var d = ecran("form", "Faire découvrir ma commune", '<p class="k"></p><h1></h1><form novalidate><input type="hidden" name="type" value="' + esc(b.type) + '">' +
      E("quoi", '<div class="wzp-c">' + S("lieu", "Un lieu", "Un parc, un vieux lavoir, une vue") + S("adresse", "Une bonne adresse", "Un café, un artisan, une boutique") + S("activite", "Une activité", "Pétanque, chorale, balade, club") + S("evenement", "Un événement", "Une fête, un marché, un concert") + S("affiche", "J’ai juste une affiche", "Prends-la en photo, on recopie tout") + '</div><p class="m s" style="margin-top:16px">Tu préfères nous écrire ? <a href="mailto:whazup.contact@gmail.com?subject=' + encodeURIComponent("Une idée pour ma commune") + '" style="color:var(--coralk)">Envoie un email</a>, avec tes mots.</p>') +
      E("nom", P("evenement lieu activite adresse", L("titre", "Son nom") + "<input" + v("titre") + ' maxlength="90" autocomplete="off">') +
        L("commune", "Ta commune") + '<input name="commune" id="wzp-i-commune" value="' + esc(b.saisie || "") + '" maxlength="60" placeholder="Tape les premières lettres" autocomplete="off"><div class="wzp-sg" aria-live="polite" hidden></div>' +
        P("evenement lieu activite adresse", L("lieu", "Où, exactement ?") + "<input" + v("lieu") + ' maxlength="110" placeholder="Une salle, une rue ou un repère" autocomplete="off">')) +
      E("quand", P("evenement", '<div class="wzp-2"><div>' + L("date", "Quel jour ?") + "<input" + v("date") + ' type="date" min="' + iso(j) + '" max="' + iso(max) + '"></div><div>' + L("heure", "À quelle heure ?") + "<input" + v("heure") + ' type="time"></div></div><p class="m s" style="margin:6px 0 0">Tu ne connais pas l’heure ? Laisse vide.</p>') +
        P("activite", L("quand", "Quels jours, à quelle heure ? <i>(si tu sais)</i>") + "<input" + v("quand") + ' maxlength="80" placeholder="Ex. le mardi à 14 h" autocomplete="off">') +
        P("evenement lieu activite", '<fieldset><legend>Combien ça coûte ?</legend><div class="wzp-ch">' + R("prix", "gratuit", "Gratuit") + R("prix", "payant", "Payant") + R("prix", "inconnu", "Je ne sais pas") + "</div></fieldset>" +
        '<div class="wzp-mt"' + (b.prix === "payant" ? "" : " hidden") + ">" + L("montant", "Le prix en euros <i>(si tu le connais)</i>") + "<input" + v("montant") + ' inputmode="decimal" maxlength="12" placeholder="Ex. 5"></div>') +
        P("adresse", '<fieldset><legend>Tu y travailles, ou elle est à toi ?</legend><div class="wzp-ch">' + R("lien", "non", "Non") + R("lien", "oui", "Oui") + '</div></fieldset><p class="m s" style="margin:10px 0 0">Les deux conviennent. On l’indique, pour rester honnête avec les visiteurs.</p>') +
        P("evenement", L("genre", "Quel genre ? <i>(facultatif)</i>") + '<select name="genre" id="wzp-i-genre"><option value="">Je ne sais pas</option>' + GENRES.map(function (g) { return "<option" + (g === b.genre ? " selected" : "") + ' value="' + g + '">' + (g === "Divers" ? "Autre" : g) + "</option>"; }).join("") + "</select>")) +
      E("raconte", P("evenement lieu activite adresse", L("texte", "Pourquoi il faut y aller ? <i>(facultatif)</i>") + '<textarea name="texte" id="wzp-i-texte" rows="4" maxlength="400" placeholder="Une ou deux phrases suffisent">' + esc(b.texte || "") + '</textarea><p class="m s" style="margin:6px 0 0">Tu peux dicter avec le micro de ton clavier.</p>') +
        '<label class="t" for="wzp-i-photo"><span class="wzp-tp"></span></label><div class="wzp-ph"><span>+ Ajouter une photo</span><input type="file" id="wzp-i-photo" accept="image/*"></div>' +
        '<div class="wzp-dp" hidden><button type="button" class="wzp-back" data-wzp="sansphoto" style="margin:8px 0 0">Retirer la photo</button>' + P("evenement lieu activite adresse", "<fieldset><legend>D’où vient cette photo ?</legend><div class=\"wzp-ch\">" + R("droit", "moi", "Je l’ai prise") + R("droit", "accord", "J’ai l’accord écrit de son auteur") + "</div></fieldset>" + K("gens", "Les personnes reconnaissables sont d’accord. Aucun enfant n’est reconnaissable.")) + "</div>" +
        P("affiche", '<p class="m s" style="margin-top:12px">Elle sert seulement à lire les informations. Elle n’est jamais publiée.</p>')) +
      E("toi", L("pseudo", "Ton pseudo <i>(facultatif)</i>") + "<input" + v("pseudo") + ' maxlength="20" placeholder="Un prénom ou un surnom" autocomplete="nickname"><p class="m s" style="margin:8px 0 0">Il s’affiche sur ta découverte : « Fait découvrir par Marie ». Laisse vide pour ne pas apparaître. Tu peux le faire retirer quand tu veux.</p>' +
        (u ? "" : L("contact", "Ton email <i>(jamais affiché)</i>") + "<input" + v("contact") + ' type="email" maxlength="100" placeholder="Pour te poser une question" autocomplete="email"><p class="m s" style="margin:8px 0 0">Sans compte, tu la suis seulement sur ce téléphone, qui peut finir par l’oublier. On garde ton email pour te répondre.</p>') +
        L("role", "Tu es") + '<select name="role" id="wzp-i-role">' + ROLES.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === b.role ? " selected" : "") + ">" + x[1] + "</option>"; }).join("") + "</select>" +
        '<div style="margin-top:10px">' + K("majeur", "J’ai 18 ans ou plus.") + K("regles", "J’accepte les règles, et ce que j’écris est exact à ma connaissance.") + '</div><button type="button" class="wzp-back" data-wzp="regles" style="margin:0 0 4px">Lire les règles</button>') +
      '<p class="wzp-er" role="alert" hidden></p><button type="submit" class="wzp-go" style="margin-top:18px">Continuer</button></form>');
    aller(d, b.etape || "quoi"); mesure("s-wzform");
    if (image) montrerPhoto(d);
    if (!b.saisie && ici && ouverte(ici.nom)) iciPret.then(function () { var i = d.querySelector("#wzp-i-commune"); if (d.isConnected && ici && ici.lat && !choisie && !i.value) choisir(d, ici); });
    d.addEventListener("input", function (e) {
      var n = e.target.name; e.target.removeAttribute("aria-invalid");
      if (n === "commune") { choisie = null; proposer(d, e.target.value); }
      if (n === "prix") d.querySelector(".wzp-mt").hidden = e.target.value !== "payant";
    });
    d.querySelector("#wzp-i-commune").addEventListener("focus", function () { communes().catch(function () {}); }, { once: true });
    d.querySelector("#wzp-i-photo").addEventListener("change", function () { var f = this.files[0]; this.value = ""; if (f) reduire(f).then(function (x) { image = x; montrerPhoto(d); }, function () { erreur(d, ["photo", "Cette photo ne peut pas être lue. Essaie avec une autre."]); }); });
    d.querySelector("form").addEventListener("submit", function (e) { e.preventDefault(); if (d.dataset.etape === "toi") envoyer(d); else suivant(d); });
  }
  // une question par écran ; « Retour » (et celui du téléphone) revient à la question d'avant
  var ETAPE = { titre: "nom", commune: "nom", lieu: "nom", date: "quand", heure: "quand", quand: "quand", prix: "quand", montant: "quand", lien: "quand", genre: "quand", texte: "raconte", photo: "raconte", droit: "raconte", gens: "raconte" };
  function chemin(t) { return t === "affiche" ? ["quoi", "raconte", "nom", "toi"] : ["quoi", "nom", "quand", "raconte", "toi"]; }
  function aller(d, e) {
    var t = d.querySelector("[name=type]").value, c = chemin(t), n = Math.max(0, c.indexOf(e)); e = c[n]; d.dataset.etape = e;
    d.querySelectorAll("[data-e]").forEach(function (x) { x.hidden = x.getAttribute("data-e") !== e; });
    d.querySelectorAll("[data-pour]").forEach(function (x) { x.hidden = x.getAttribute("data-pour").split(" ").indexOf(t) < 0; });
    d.querySelector(".k").textContent = n ? SORTES[t] + " · Étape " + n + " sur " + (c.length - 1) : "Les Whazupeurs" + (laCommune() ? " · " + laCommune() : "");
    d.querySelector("h1").textContent = { quoi: "Que veux-tu faire découvrir ?", nom: t === "affiche" ? "C’est dans quelle commune ?" : "Son nom, et où ?", quand: { evenement: "C’est quand ?", lieu: "C’est gratuit ?", activite: "C’est quand ?", adresse: "Juste une question" }[t], raconte: t === "affiche" ? "Montre-nous l’affiche" : "Donne envie d’y aller", toi: "Et toi ?" }[e];
    d.querySelector("#wzp-i-titre").placeholder = { evenement: "Ex. Fête de la soupe", lieu: "Ex. Le vieux lavoir", activite: "Ex. Pétanque du mardi", adresse: "Ex. Le café de la place" }[t] || "";
    d.querySelector(".wzp-tp").innerHTML = t === "affiche" ? "La photo de l’affiche" : "Ta photo <i>(facultatif)</i>";
    d.querySelector(".wzp-er").hidden = true; var g = d.querySelector("form>.wzp-go"); g.hidden = e === "quoi"; g.textContent = e === "toi" ? "Envoyer" : "Continuer";
    d.scrollTop = 0; d.querySelector("h1").focus({ preventScroll: true }); if (window.__wzNavSync) window.__wzNavSync();
  }
  window.__wzpEtapes = { combien: function () { var d = document.getElementById("wzp-form"); return d && d.dataset.etape ? chemin(d.querySelector("[name=type]").value).indexOf(d.dataset.etape) : 0; }, retour: function () { return precedente(document.getElementById("wzp-form")); } };   // nav-back.js
  function precedente(d) { var c = chemin(d.querySelector("[name=type]").value), n = c.indexOf(d.dataset.etape); if (n < 1) return false; aller(d, c[n - 1]); return true; }
  // commune tapée en entier sans toucher la liste : acceptée s'il n'y en a qu'une de ce nom
  function completer(d, v) { return choisie || v.saisie.length < 2 ? Promise.resolve() : communes().then(function (l) { var x = l.filter(function (c) { return c.p === plat(v.saisie); }); if (x.length === 1) { choisir(d, x[0]); v.commune = x[0]; } }).catch(function () {}); }
  function suivant(d) {
    var v = lire(d), c = chemin(v.type), n = c.indexOf(d.dataset.etape);
    // sur cet écran seulement : les questions suivantes n'ont pas encore été posées
    return (d.dataset.etape === "nom" ? completer(d, v) : Promise.resolve()).then(function () {
      var essaiV = Object.assign({}, v), bad;
      if (v.type === "affiche" && !essaiV.commune && d.dataset.etape === "raconte") essaiV.commune = { nom: PILOTE };
      bad = verifier(essaiV, iso(new Date())); if (bad && c.indexOf(ETAPE[bad[0]] || "toi") <= n) return erreur(d, bad);
      aller(d, c[n + 1]);
    });
  }
  function proposer(d, q) {
    var z = d.querySelector(".wzp-sg"); if (plat(q).length < 2) { z.hidden = true; return; }
    communes().then(function (l) {
      if (d.querySelector("#wzp-i-commune").value !== q || choisie) return;
      var r = chercher(q, l); z.hidden = false; z.innerHTML = r.length ? "" : "<p>Aucune commune trouvée. Vérifie l’orthographe.</p>";
      r.forEach(function (c) { var b = document.createElement("button"); b.type = "button"; b.textContent = c.nom + " (" + c.dep + ")"; b.addEventListener("click", function () { choisir(d, c); }); z.appendChild(b); });
    }, function () { z.hidden = false; z.innerHTML = "<p>La liste des communes ne répond pas. Vérifie ta connexion et réessaie.</p>"; });
  }
  function choisir(d, c) { choisie = c; var i = d.querySelector("#wzp-i-commune"); i.value = c.nom + " (" + c.dep + ")"; i.removeAttribute("aria-invalid"); d.querySelector(".wzp-sg").hidden = true; }
  // la photo est redessinée puis réduite sur le téléphone : la position GPS et le reste du fichier d'origine ne sont jamais envoyés,
  // un fichier qui n'est pas une vraie image est refusé, et elle tient dans la fiche en attente (1 Mo au plus par fiche dans la base)
  var POIDS = 700000;
  function reduire(f) {
    return new Promise(function (ok, ko) {
      if (/svg/i.test(f.type) || f.size > 30e6) return ko();
      var u = URL.createObjectURL(f), i = new Image();
      i.onload = function () {
        try {
          for (var cote = 1200, q = 0.82, t = ""; ; cote = Math.round(cote * 0.85), q = 0.75) {
            var k = Math.min(1, cote / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement("canvas"); c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k);
            var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height);
            t = c.toDataURL("image/jpeg", q); if (t.length <= POIDS || cote < 300) break;
          }
          URL.revokeObjectURL(u); if (/^data:image\/jpeg;base64,/.test(t) && t.length <= POIDS) ok({ url: t }); else ko();
        } catch (e) { ko(e); }
      };
      i.onerror = function () { URL.revokeObjectURL(u); ko(); }; i.src = u;
    });
  }
  function montrerPhoto(d) {
    var z = d.querySelector(".wzp-ph > :first-child"), n;
    if (image) { n = document.createElement("img"); n.alt = "Ta photo"; n.src = image.url; } else { n = document.createElement("span"); n.textContent = "+ Ajouter une photo"; }
    z.replaceWith(n); d.querySelector(".wzp-dp").hidden = !image; if (image) d.querySelector(".wzp-er").hidden = true;
  }
  function erreur(d, e) {
    if (d.id === "wzp-form" && ETAPE[e[0]] && ETAPE[e[0]] !== d.dataset.etape) aller(d, ETAPE[e[0]]);
    var p = d.querySelector(".wzp-er"); p.textContent = e[1]; p.hidden = false;
    var c = d.querySelector('[name="' + e[0] + '"]') || d.querySelector("#wzp-i-" + e[0]); if (!c) return p.scrollIntoView({ block: "center" });
    c.setAttribute("aria-invalid", "true"); c.focus({ preventScroll: true });
    (c.closest("fieldset") || c.closest(".wzp-k") || c).insertAdjacentElement("afterend", p); c.scrollIntoView({ block: "center" });
  }

  function envoyer(d) {
    if (envoi) return;
    if (envoisDuJour() >= PAR_JOUR) return erreur(d, ["", "Tu as déjà envoyé " + PAR_JOUR + " propositions aujourd’hui. Reviens demain pour celle-ci."]);   // formulaire resté ouvert dans un autre onglet
    var b = d.querySelector("form>.wzp-go"), v = lire(d), bad = null, u = null;
    d.querySelector(".wzp-er").hidden = true;
    var fin = function (e) { envoi = false; b.disabled = false; b.textContent = "Envoyer"; if (e) erreur(d, e); };
    var pret = completer(d, v);
    envoi = true; b.disabled = true; b.textContent = "Envoi…";
    return pret.then(function () {
      if ((bad = verifier(v, iso(new Date())))) return fin(bad);
      try { u = auth.currentUser; } catch (e) {}
      if (!u) return fin(["", "Un instant, la connexion n’est pas encore prête. Réessaie dans quelques secondes."]);
      return (v.type === "affiche" ? Promise.resolve({ lat: v.commune.lat, lng: v.commune.lng, trouvee: false }) : situer(v.lieu, v.commune)).then(function (pos) {
        var x = v.type === "affiche" ? null : deja(v, pos), cle = v.titre + v.date;
        if (x && vuDeja !== cle) { vuDeja = cle; return fin(["", "« " + net(x.title, 70) + " » est déjà sur Whazup" + (sansDate(v.type) ? "" : " ce jour-là") + ". Si c’est autre chose, touche encore « Envoyer »."]); }
        var id = PRE + Date.now(), essai = false, f = fiche(id, v, pos, u);
        return db.collection("communityEvents").doc(id).set(f)
          .catch(function (e) { if (e && e.code === "essai/lecture-seule") essai = true; else throw e; })
          .then(function () { mesure("s-wzenvoi"); noter("wzp_fait", v.commune.nom); if (essai) garderEssai(f); else compterEnvoi(); fin(); brouillon = null; image = null; choisie = null; d.remove(); delete retourA["wzp-form"]; merci(v, essai); });
      });
    }).catch(function (e) { console.error(e); fin(["", "L’envoi a échoué. Rien n’est perdu : réessaie dans un instant."]); });
  }
  function fiche(id, v, pos, u) {
    var fixe = sansDate(v.type), affiche = v.type === "affiche", f = { id: id, city: villeProche(v.commune), category: v.type === "adresse" ? "Bons plans" : fixe ? "À voir" : v.genre || "Divers", scene: fixe ? "expo" : (typeof CATEGORY_SCENE !== "undefined" && CATEGORY_SCENE[v.genre]) || "village", title: affiche ? "Affiche à lire" : v.titre, isPlace: fixe, date: fixe || affiche ? null : v.date, time: fixe || affiche ? "" : v.heure,
      place: affiche ? v.commune.nom : v.lieu + (plat(v.lieu).indexOf(v.commune.p) >= 0 ? "" : ", " + v.commune.nom), lat: pos.lat, lng: pos.lng, price: v.type === "adresse" || affiche ? "Voir sur place" : prixTexte(v), thumb: "alt", photo: null,
      description: !affiche && v.texte || ({ lieu: "Lieu proposé", activite: "Activité proposée", adresse: "Adresse proposée" }[v.type] || "Sortie proposée") + " par un Whazupeur " + de(v.commune.nom) + ".", status: "pending", authorId: u.uid, authorEmail: v.email || v.contact, createdAt: Date.now(),
      whazupeur: { pseudo: v.pseudo, commune: v.commune.nom, dep: v.commune.dep, role: v.role || "habitant", compte: !!v.email, citer: !!v.pseudo, maPhoto: !affiche && !!v.photo && v.droit === "moi", adresseTrouvee: pos.trouvee, sorte: v.type, lien: v.type === "adresse" && v.lien === "oui" } };
    if (v.type === "activite" && v.quand) f.recurring = v.quand;
    if (v.photo) f.photoAttente = v.photo.url;
    return f;
  }
  // version d'essai : la proposition ne quitte pas le téléphone, mais on peut la suivre et la modérer jusqu'au prochain chargement de la page
  function garderEssai(f) { f.essaiReel = true; [window.__wzpExemplesMiennes, window.__wzpExemplesModeration].forEach(function (l) { if (l) l.unshift(f); }); }
  var dernier = null;
  function merci(v, essai) {
    ici = v.commune; iciPret = Promise.resolve(ici);
    dernier = { type: v.type, role: v.role, pseudo: v.pseudo, contact: v.contact };
    ecran("merci", "Proposition envoyée", (essai ? '<span class="wzp-ex">Version d’essai : rien n’a été envoyé</span>' : "") + '<h1>Merci' + (v.pseudo ? ' ' + esc(v.pseudo) : '') + ' !</h1><p style="font-size:17px">' + (v.type === "affiche" ? "On lit ton affiche et on prépare la fiche. Elle" : "« " + esc(v.titre) + " »") + " sera sur Whazup dès que tout sera vérifié. S’il manque quelque chose, on te posera une question.</p><p>" + (connecte() ? "Dès qu’elle est publiée, tu le verras ici en ouvrant Whazup." : "Dès qu’elle est publiée, tu le verras en ouvrant Whazup sur ce téléphone.") + "</p>" +
      '<button type="button" class="wzp-go" data-wzp="propositions">Voir mes contributions</button><button type="button" class="wzp-back" data-wzp="autre" style="margin:12px 8px 0 0">En proposer une autre</button><button type="button" class="wzp-back" data-wzp="inviter" style="margin:12px 8px 0 0">Inviter quelqu’un d’ici</button><button type="button" class="wzp-back" data-wzp="fin" style="margin:12px 8px 0 0">Revenir à l’accueil</button>' + (essai ? '<button type="button" class="wzp-back" data-wzp="moderation" style="margin:12px 0 0">Pour Eric : la vérifier</button>' : ""));
  }

  // ---------- badge sur la fiche ----------
  function badge(id) {
    var t = document.getElementById("detail-title"), b = document.getElementById("wzp-badge"), e = null; if (!t) return;
    try { e = findEventById(id); } catch (x) {}
    if (!est(e)) { if (b) b.hidden = true; return; }
    habiller(); nettoyer(e);
    if (!b) { b = document.createElement("button"); b.type = "button"; b.id = "wzp-badge"; b.setAttribute("data-wzp", "page"); }
    t.insertAdjacentElement("afterend", b); b.hidden = false;
    b.innerHTML = PIN + "<span>Fait découvrir par " + (e.whazupeur.pseudo ? esc(e.whazupeur.pseudo) + ", " : "un ") + "Whazupeur " + esc(de(e.whazupeur.commune)) + (e.whazupeur.lien ? ", qui y travaille" : "") + "</span>";
  }
  if (typeof openDetail === "function") {
    var baseOuvrir = openDetail, w = function (id) { var r = baseOuvrir.apply(this, arguments); try { badge(id); } catch (e) {} return r; };
    for (var k in baseOuvrir) w[k] = baseOuvrir[k];
    openDetail = w;   // eslint-disable-line no-global-assign
  }

  // ---------- bloc sur la page de la ville : seulement s'il y a des sorties de Whazupeurs à venir, à 30 km au plus ----------
  // un lieu ou une activité de toute l'année passe aussi souvent qu'un événement : sinon huit dates suffiraient à les cacher
  function melanger(l) { var p = l.filter(function (e) { return e.isPlace; }), d = l.filter(function (e) { return !e.isPlace; }), r = []; while (p.length || d.length) { if (d.length) r.push(d.shift()); if (p.length) r.push(p.shift()); } return r; }
  function proches() {
    var c = state.userPos || CITIES[state.city], j = iso(new Date()); if (!c) return [];
    return melanger((state.communityEvents || []).map(nettoyer).concat(exemples()).filter(function (e) { return est(e) && (e.isPlace || e.date >= j) && km(c.lat, c.lng, e.lat, e.lng) <= RAYON; }).sort(function (x, y) { return (x.date || "9") < (y.date || "9") ? -1 : (x.date || "9") > (y.date || "9") ? 1 : 0; })).slice(0, 8);
  }
  var trace = "";
  function bloc() {
    var h = document.getElementById("view-discover"), q = document.getElementById("nv-quick"); if (!h || !q || q.parentNode !== h) return;
    var s = document.getElementById("nv-wzp"), l = document.body.classList.contains("wz-nocity") ? [] : proches(), t = l.map(function (e) { return e.id; }).join() + "|" + state.city;
    if (s && !l.length) s.hidden = true;
    if (!l.length) { trace = ""; return; }
    if (s && t === trace && !s.hidden) return;
    trace = t; habiller();
    if (!s) { s = document.createElement("section"); s.id = "nv-wzp"; s.className = "nv-wzp"; h.insertBefore(s, q); }
    var L = window.__wzLocal, ville = state.userPos ? L && L.label ? String(L.label).replace(/ \(.*$/, "") : "" : CITIES[state.city].name; s.hidden = false;
    s.innerHTML = '<div class="nv-kick">Les Whazupeurs</div><h2>' + (ville && l.every(function (e) { return plat(e.whazupeur.commune) === plat(ville) ; }) ? esc(raconte(ville)) : "Les bons plans des gens d’ici") + '</h2><p class="nv-wzm">Merci à celles et ceux qui font découvrir leur commune.</p><div class="nv-wzr">' + l.map(function (e) {
      var jour = e.isPlace ? "À découvrir" : new Date(e.date + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });
      return '<button type="button" class="nv-wzc" data-ev="' + esc(e.id) + '">' + (e.photo ? '<img alt="" loading="lazy" decoding="async" src="' + esc(e.photo) + '">' : "") + "<em>" + esc(jour.charAt(0).toUpperCase() + jour.slice(1)) + "</em><span><small>" + esc(e.category) + " · " + esc(e.whazupeur.commune) + "</small><b>" + esc(e.title) + "</b>" + (e.whazupeur.pseudo ? "<small>Fait découvrir par " + esc(e.whazupeur.pseudo) + "</small>" : "") + "</span></button>";
    }).join("") + "</div>" + (function () { var o = objectif(publiees(), ville), n = o.lieux + o.evenements, g = o.merci.length + o.autres; return n ? '<button type="button" class="nv-wzl" data-wzp="objectif"><b style="font-weight:600">' + n + (n > 1 ? " découvertes vérifiées " : " découverte vérifiée ") + esc(a(ville)) + (g > 1 ? ", par " + g + " personnes" : "") + "</b><span>Voir →</span></button>" : ""; })() + '<button type="button" class="nv-wzl" data-wzp="form"' + (ville ? ' data-commune="' + esc(ville) + '"' : "") + ">" + (ville ? "Tu connais un lieu ou une sortie " + esc(a(ville)) + " ?" : "Tu connais un lieu ou une sortie ?") + "<span>Proposer →</span></button>";
  }
  // ---------- commune avec peu ou pas de sorties : invitation à devenir Whazupeur (demande d'Eric, 31/12/2026) ----------
  // L'écran des communes peu fournies pose <div data-wz-inviter="Die" data-nb="0">…« Publie ton événement »…</div>.
  // Son contenu reste tel quel tant que la commune n'est pas ouverte aux Whazupeurs : on n'invite jamais quelqu'un pour le refuser ensuite.
  function invitation(nom, nb) {
    nom = net(nom, 80).replace(/ \(.*$/, ""); if (!ouverte(nom)) return "";
    return '<div class="wzp-inv"><h2>' + (nb > 0 ? "Il se passe autre chose " + esc(a(nom)) + "&nbsp;?" : "Tu connais une sortie " + esc(a(nom)) + "&nbsp;?") + "</h2><p>Un marché, une fête, un lieu que tu aimes&nbsp;: fais-le découvrir. On vérifie tout avant de publier.</p>" +
      '<button type="button" class="wzp-go" data-wzp="page" data-commune="' + esc(nom) + '">Devenir Whazupeur</button><small>Gratuit, pour les adultes.</small><button type="button" class="wzp-non" data-wzp="pasmaintenant" data-commune="' + esc(nom) + '">Pas maintenant</button></div>';
  }
  function inviter() {
    [].forEach.call(document.querySelectorAll("[data-wz-inviter]"), function (b) {
      var nom = net(b.getAttribute("data-wz-inviter"), 80).replace(/ \(.*$/, ""), h = ""; if (b.querySelector(".wzp-inv") || !ouverte(nom)) return;
      if (silence(nom, Date.now())) { b.innerHTML = ""; return; }
      if (notes("wzp_fait")[plat(nom)]) h = '<div class="wzp-inv"><p style="margin:0">Merci de faire découvrir ' + esc(nom) + '&nbsp;! <button type="button" class="wzp-non" data-wzp="propositions" style="margin:0;color:var(--coralk)">Voir mes contributions</button></p></div>';
      else h = invitation(nom, +b.getAttribute("data-nb") || 0);
      habiller(); b.innerHTML = h; voir(b, nom);
    });
  }
  // les entrées : une case à côté de « Publie ton événement », une ligne en pied de page, « Mes contributions » dans « Mon compte ».
  // (Sur l'iPhone d'Eric, le 31/12, le petit bouton caché au bout d'une rangée qui glisse était introuvable : la case le remplace.)
  function entrees() {
    var ok = ouverte(affichee()) && !document.body.classList.contains("wz-nocity"), g = document.querySelector("#nv-quick .nv-qg"), pub = g && g.querySelector('[data-nv="suggest"]'), c = document.getElementById("wzp-carte");
    if (pub && ok && !c) {
      habiller(); c = document.createElement("button"); c.type = "button"; c.id = "wzp-carte"; c.className = "nv-qa"; c.setAttribute("data-wzp", "page");
      c.innerHTML = '<span class="nv-qi" style="--c:#C8381F">' + PIN + "</span><b>Les Whazupeurs</b><small>Fais découvrir ta commune : un lieu, une sortie, une bonne adresse.</small>"; pub.insertAdjacentElement("afterend", c);
    }
    if (c) c.hidden = !ok;
    var petit = document.querySelector('.nv-links [data-nv="whazupeurs"]'); if (petit) petit.hidden = !!c && ok;
    var pf = document.querySelector('#nv-foot [data-nv="suggest"]'), lf = document.getElementById("wzp-pied");
    if (pf && ok && !lf) { lf = document.createElement("button"); lf.type = "button"; lf.id = "wzp-pied"; lf.setAttribute("data-wzp", "page"); lf.textContent = "Les Whazupeurs"; pf.insertAdjacentElement("afterend", lf); }
    if (lf) lf.hidden = !ok;
    var am = document.getElementById("btn-open-friends"), mp = document.getElementById("wzp-compte"), vu = ouverte(affichee()) || Object.keys(notes("wzp_fait")).length > 0;
    if (am && vu && !mp) { mp = document.createElement("button"); mp.type = "button"; mp.id = "wzp-compte"; mp.className = "btn-outline btn-block"; mp.style.marginBottom = "8px"; mp.textContent = "📍 Mes contributions"; mp.setAttribute("data-wzp", "propositions"); am.insertAdjacentElement("afterend", mp); }
    if (mp) mp.classList.toggle("hidden", !vu);
  }
  // comptée quand elle est vraiment à l'écran, une fois par commune et par visite
  function voir(b, nom) {
    var c = b.querySelector(".wzp-go"); if (!c || vues[nom] || typeof IntersectionObserver === "undefined") return;
    var o = new IntersectionObserver(function (l) { if (!l.some(function (x) { return x.isIntersecting; })) return; o.disconnect(); if (!vues[nom]) { vues[nom] = 1; mesure("s-wzvue"); } }, { threshold: 0.6 }); o.observe(c);
  }
  window.__wzpInviter = inviter;   // à appeler après avoir posé la place
  var t0 = 0; function plusTard() { clearTimeout(t0); t0 = setTimeout(function () { try { bloc(); } catch (e) {} try { inviter(); } catch (e2) {} try { entrees(); } catch (e3) {} try { nouvelles(); } catch (e4) { console.error(e4); } }, 80); }
  if (typeof renderDiscover === "function") {
    var baseRendu = renderDiscover, r2 = function () { var r = baseRendu.apply(this, arguments); plusTard(); return r; };
    for (var k2 in baseRendu) r2[k2] = baseRendu[k2];
    renderDiscover = r2;   // eslint-disable-line no-global-assign
  }

  // ---------- clics, clavier, lien direct ----------
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-wzp]"); if (!t) return;
    var x = t.getAttribute("data-wzp"), d = t.closest(".wzp"); e.preventDefault();
    if (x === "retour") { if (d.id === "wzp-merci") toutFermer(); else if (d.id === "wzp-form" && precedente(d)) {} else fermer(d); }
    else if (x === "sorte") { d.querySelector("[name=type]").value = t.getAttribute("data-s"); aller(d, chemin(t.getAttribute("data-s"))[1]); }
    else if (x === "pasmaintenant") { noter("wzp_non", t.getAttribute("data-commune")); mesure("s-wzferme"); var pi = t.closest("[data-wz-inviter]"); if (pi) { pi.innerHTML = ""; pi.setAttribute("data-wz-ferme", "1"); } }
    else if (x === "page") { roleLien = ""; if (t.getAttribute("data-commune")) { mesure("s-wzouvre"); situerIci(t.getAttribute("data-commune")); } else ici = null; page(); }
    else if (x === "inviter") inviterQuelquun();
    else if (x === "envoyer") envoyerInvitation(t.getAttribute("data-role"));
    else if (x === "publier") { toutFermer(); showView("publish"); }
    else if (x === "form") { var nomme = t.getAttribute("data-commune"); if (nomme && !ici) situerIci(nomme); formulaire(); }   // le bouton nomme la commune : on ne la redemande pas
    else if (x === "regles") regles();
    else if (x === "objectif") ecranObjectif();
    else if (x === "propositions") { if (d && d.id === "wzp-merci") { d.remove(); delete retourA["wzp-merci"]; } propositions(); }
    else if (x === "repondre") ecranDemande("reponse", t.getAttribute("data-id"));
    else if (x === "retrait") ecranDemande("retrait", t.getAttribute("data-id"));
    else if (x === "sanspseudo") ecranDemande("retrait", t.getAttribute("data-id"), 1);
    else if (x === "partager") partager(t.getAttribute("data-id"));
    else if (x === "vu") { var nv = t.closest("#wzp-nouv"); if (nv) marquer(nv.wzpDites || []); }
    else if (x === "voir") { var nw = t.closest("#wzp-nouv"); if (nw) marquer(nw.wzpDites || []); toutFermer(); openDetail(t.getAttribute("data-id")); window.scrollTo(0, 0); }
    else if (x === "moderation") moderation();
    else if (x === "sansphoto") { image = null; montrerPhoto(d); }
    else if (x === "autre") { d.remove(); delete retourA["wzp-merci"]; formulaire(dernier || {}); }
    else if (x === "fin") toutFermer();
  });
  document.addEventListener("keydown", function (e) {
    var l = document.querySelectorAll(".wzp"), d = l[l.length - 1]; if (!d) return;
    if (e.key === "Escape") { e.preventDefault(); d.querySelector('[data-wzp="retour"]').click(); }
    if (e.key === "Tab") {   // le clavier reste dans la fenêtre du dessus
      var f = [].slice.call(d.querySelectorAll("button,input,select,textarea,a[href]")).filter(function (x) { return x.offsetParent && !x.disabled; }), un = f[0], der = f[f.length - 1];
      if (!d.contains(document.activeElement)) { e.preventDefault(); un.focus(); } else if (e.shiftKey && (document.activeElement === un || document.activeElement.tagName === "H1")) { e.preventDefault(); der.focus(); } else if (!e.shiftKey && document.activeElement === der) { e.preventDefault(); un.focus(); }
    }
  });
  // la modération n'est téléchargée que par la personne qui l'ouvre ; la base refuse de toute façon ses lectures aux autres
  function moderation() {
    if (window.__wzpModeration) return window.__wzpModeration();
    var s = document.createElement("script"); s.src = "whazupeurs-moderation.js"; s.onload = function () { window.__wzpModeration(); }; s.onerror = function () { s.remove(); alerte("La modération ne répond pas. Vérifie ta connexion et réessaie."); }; document.head.appendChild(s);
  }
  function alerte(t, titre) { ecran("alerte", "Information", "<h1>" + (titre || "Un souci") + '</h1><p style="white-space:pre-line;overflow-wrap:anywhere">' + esc(t) + "</p>"); }
  function adresse() {
    var h = /^#whazupeurs(?:\/([a-z0-9-]+-[0-9][0-9ab][0-9]?))?(?:\/(association|mairie|organisateur))?$/i.exec(location.hash); if (!h) return;
    try { history.replaceState(history.state, "", location.pathname + location.search); } catch (e) {}   // tout de suite : sinon le « retour » qui ferme la page la rouvrirait
    if (document.querySelector(".wzp")) return;
    roleLien = h[2] ? h[2].toLowerCase() : "";
    if (h[1]) situerIci("", h[1].toLowerCase()).then(page); else { ici = null; page(); }
  }
  window.addEventListener("hashchange", adresse);
  function entree() { ici = null; roleLien = ""; page(); }
  window.__wzWhazupeurs = entree; entree.pret = true;
  envoisDuJour();   // le compteur d'un autre jour ne reste pas sur le téléphone
  window.__wzpOutils = { raconte: raconte, aDire: aDire, dire: dire, compter: compter, melanger: melanger, genre: genre, PRE: PRE, esc: esc, net: net, est: est, etat: etat, retiree: retiree, objectif: objectif, verifier: verifier, chercher: chercher, invitation: invitation, trouver: trouver, slug: slug, but: but, message: message, chemin: chemin, SORTES: SORTES, silence: silence, prixTexte: prixTexte, fiche: fiche, demande: demande, deja: deja, nettoyer: nettoyer, plat: plat, de: de, quand: quand, ecran: ecran, fermer: fermer, erreur: erreur, EX: EX };   // whazupeurs-moderation.js, tests/whazupeurs.test.js
  window.__wzpRendu = plusTard;
  if (ESSAI && !window.__wzBaseEssai) { var ex = document.createElement("script"); ex.src = "whazupeurs-exemples.js"; document.head.appendChild(ex); }
  adresse(); plusTard();
})();
