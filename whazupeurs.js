// whazupeurs.js — « Les Whazupeurs » : des habitants, associations et mairies proposent les sorties de leur commune (déc. 2026).
//  - quatre écrans : la page, le formulaire court, le classement du mois, les règles. Lien direct : whazup.fr/#whazupeurs
//  - même circuit que « Suggérer un événement » : collection communityEvents, statut « pending », rien n'est visible avant la validation dans « Modération ».
//    Aucune règle Firebase, aucun cookie, aucune mesure en plus. L'identifiant commence par « community-whazupeur- » et la fiche porte { whazupeur: { pseudo, commune, … } }.
//  - une fois la sortie validée : badge sur la fiche, bloc « Les bons plans des gens d'ici » sur la page de la ville, points au classement.
//  - classement calculé ici, à partir des seules sorties validées : pas de compteur à truquer. Mois = mois où la sortie a été proposée.
//  - sur la version d'essai, whazupeurs-exemples.js ajoute des sorties d'exemple, et l'envoi est simulé.
// Pour tout annuler : retirer ce fichier de plus-tard.js et remettre « suggest » dans nouveau/nouveau.js.
(function () {
  "use strict";
  if (window.__wzWhazupeurs && window.__wzWhazupeurs.pret) return;
  var PRE = "community-whazupeur-", MAX_MOIS = 10, RAYON = 30;
  var GENRES = ["Marché", "Brocante", "Festival", "Musique", "Spectacles", "Expo", "Sport", "Famille", "Soirée", "Divers"];
  var MOIS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];

  // ---------- petits outils ----------
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
  function net(t, n) { return String(t == null ? "" : t).replace(/</g, "‹").replace(/>/g, "›").replace(/[ \t\r\f\v\u00a0]+/g, " ").trim().slice(0, n || 200); }
  function plat(t) { return String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/œ/g, "oe").replace(/[^a-z0-9]+/g, " ").trim().replace(/\b(st|ste)(?= )/g, function (m) { return m === "st" ? "saint" : "sainte"; }); }
  function iso(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function de(n) { return /^Le /.test(n) ? "du " + n.slice(3) : /^Les /.test(n) ? "des " + n.slice(4) : /^[aeiouyhâàéèêëîïôœ]/i.test(n) ? "d’" + n : "de " + n; }
  function a(n) { return /^Le /.test(n) ? "au " + n.slice(3) : /^Les /.test(n) ? "aux " + n.slice(4) : "à " + n; }
  function est(e) { return !!(e && e.whazupeur && String(e.id || "").indexOf(PRE) === 0); }
  function connecte() { try { var u = auth.currentUser; return u && !u.isAnonymous && u.email ? u : null; } catch (e) { return null; } }

  // textes envoyés par le public : jamais de code, même si une fiche a été fabriquée hors du formulaire
  function nettoyer(e) {
    if (!est(e) || e.__wzp) return e;
    e.__wzp = 1;
    ["title", "place", "description", "price", "time"].forEach(function (k) { if (e[k]) e[k] = net(e[k], k === "description" ? 700 : 200); });
    e.whazupeur = { pseudo: net(e.whazupeur.pseudo, 20) || "un habitant", commune: net(e.whazupeur.commune, 60), dep: net(e.whazupeur.dep, 3), compte: e.whazupeur.compte === true, maPhoto: e.whazupeur.maPhoto === true, adresseTrouvee: e.whazupeur.adresseTrouvee === true };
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

  // ---------- classement ----------
  function points(e) {
    var w = e.whazupeur, connu = e.price && !/^(voir sur place|payant)$/i.test(e.price);
    return 10 + (e.time && connu && w.adresseTrouvee ? 5 : 0) + (e.photo && w.maPhoto ? 5 : 0);
  }
  function rangs(l) { l.sort(function (x, y) { return y.pts - x.pts || x.nom.localeCompare(y.nom, "fr"); }); l.forEach(function (x, i) { x.rang = i && l[i - 1].pts === x.pts ? l[i - 1].rang : i + 1; }); return l; }
  // seulement les sorties validées, proposées ce mois-ci avec un compte ; au plus 10 par personne
  function classement(fiches, quand) {
    var m = iso(quand || new Date()).slice(0, 7), P = {}, C = {};
    fiches.filter(function (e) { return est(e) && e.status === "approved" && e.whazupeur.compte && e.createdAt && iso(new Date(e.createdAt)).slice(0, 7) === m; })
      .sort(function (x, y) { return x.createdAt - y.createdAt; }).forEach(function (e) {
        var w = e.whazupeur, p = P[e.authorId] = P[e.authorId] || { nom: "", pts: 0, n: 0, lieux: {} };
        if (p.n >= MAX_MOIS) return;
        var k = w.commune + "|" + w.dep, c = C[k] = C[k] || { nom: w.commune, dep: w.dep, pts: 0, n: 0, qui: {} }, x = points(e);
        p.nom = w.pseudo; p.pts += x; p.n++; p.lieux[w.commune] = (p.lieux[w.commune] || 0) + 1;
        c.pts += x; c.n++; c.qui[e.authorId] = 1;
      });
    return {
      personnes: rangs(Object.keys(P).map(function (k) { var p = P[k]; p.commune = Object.keys(p.lieux).sort(function (x, y) { return p.lieux[y] - p.lieux[x]; })[0]; return p; })),
      communes: rangs(Object.keys(C).map(function (k) { C[k].gens = Object.keys(C[k].qui).length; return C[k]; }))
    };
  }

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
  function verifier(v, auj) {
    if (v.titre.length < 4) return ["titre", "Écris le nom de la sortie."];
    if (!v.commune) return ["commune", "Choisis ta commune dans la liste."];
    if (v.lieu.length < 3) return ["lieu", "Indique le lieu : une salle, une place ou une adresse."];
    if (!/^\d{4}-\d\d-\d\d$/.test(v.date)) return ["date", "Choisis le jour."];
    if (v.date < auj) return ["date", "Cette date est déjà passée."];
    if (v.date > (+auj.slice(0, 4) + 1) + auj.slice(4)) return ["date", "Cette date est dans plus d’un an."];
    if (v.prix === "payant" && v.montant && !(parseFloat(v.montant.replace(",", ".")) > 0 && /^\d{1,4}([.,]\d{1,2})?$/.test(v.montant))) return ["montant", "Écris seulement le prix, par exemple 5 ou 7,50."];
    if (!v.prix) return ["prix", "Dis-nous si c’est gratuit ou payant."];
    if (v.photo && !v.droit) return ["droit", "Dis-nous d’où vient la photo."];
    if (v.photo && !v.gens) return ["gens", "Confirme que les personnes visibles sont d’accord et qu’aucun enfant n’est reconnaissable."];
    if (v.pseudo.length < 2) return ["pseudo", "Choisis un pseudo d’au moins 2 lettres."];
    if (/@|https?:|www\.|\d{6}/.test(v.pseudo.replace(/[ .]/g, "")) || /\.(fr|com|net|org)\b/i.test(v.pseudo)) return ["pseudo", "Pas d’email, de numéro ni de site dans le pseudo : il est visible par tout le monde."];
    if (!v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.contact)) return ["contact", "Écris un email valable, pour qu’on puisse te poser une question."];
    if (!v.majeur) return ["majeur", "Cet essai est réservé aux personnes de 18 ans ou plus."];
    return null;
  }
  function prixTexte(v) { return v.prix === "gratuit" ? "Gratuit" : v.prix === "payant" ? (v.montant ? v.montant.replace(".", ",") + " €" : "Payant") : "Voir sur place"; }
  // la même sortie est peut-être déjà sur Whazup : même jour, à moins de 5 km, titre proche (parmi les sorties déjà chargées)
  function deja(v, pos) {
    var mots = plat(v.titre).split(" ").filter(function (m) { return m.length > 3; }), l = []; if (!mots.length) return null;
    try { l = allEvents(); } catch (e) {}
    return l.filter(function (e) {
      if (e.isPlace || e.date !== v.date || !(km(pos.lat, pos.lng, e.lat, e.lng) < 5)) return false;
      var t = " " + plat(e.title) + " ", n = mots.filter(function (m) { return t.indexOf(" " + m + " ") >= 0; }).length; return n / mots.length >= 0.6;
    })[0] || null;
  }

  // ---------- écrans : une fenêtre par écran, pour que le « retour » du téléphone ferme seulement le dernier (nav-back.js) ----------
  var CSS = ".wzp{position:fixed;inset:0;z-index:100000;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;background:var(--bg);color:var(--ink);font:400 16px/1.5 var(--txt);text-align:left}" +
    ".wzp *{box-sizing:border-box}.wzp-in{position:relative;max-width:560px;margin:0 auto;padding:calc(16px + env(safe-area-inset-top,0px)) 18px calc(44px + env(safe-area-inset-bottom,0px))}" +
    ".wzp:before{content:'';position:absolute;inset:0 0 auto;height:420px;pointer-events:none;background:radial-gradient(420px 300px at 0 0,var(--h2),transparent),radial-gradient(460px 340px at 100% 8%,var(--h1),transparent)}" +
    ".wzp h1{font:800 34px/1.08 var(--disp);letter-spacing:-.035em;margin:0 0 10px;color:var(--ink);text-wrap:balance}.wzp h1:focus{outline:0}.wzp h2{font:800 22px/1.15 var(--disp);letter-spacing:-.03em;margin:28px 0 10px;color:var(--ink)}" +
    ".wzp p{margin:0 0 14px}.wzp .m{color:var(--muted)}.wzp .k,.nv-wzp .nv-kick{font-size:14px;font-weight:600;color:var(--coralk)}.wzp .k{margin:0 0 5px}.wzp small,.wzp .s{font-size:14px;line-height:1.45}" +
    ".wzp button{font-family:inherit;cursor:pointer}.wzp-back{min-height:44px;padding:0 15px;margin:0 0 22px;border:1px solid var(--line);border-radius:12px;background:var(--card);color:var(--ink);font-weight:600;font-size:14.5px}" +
    ".wzp-go{display:block;width:100%;min-height:54px;border:0;border-radius:16px;padding:12px 18px;background:linear-gradient(95deg,#FF6B57,#FF8A5B);color:#0B0D24;font-weight:600;font-size:16.5px;box-shadow:0 14px 28px -14px rgba(255,107,87,.8)}.wzp-go[disabled]{opacity:.6}" +
    ".wzp-c{border:1px solid var(--line);border-radius:18px;background:var(--card);padding:4px 16px}.wzp-l{display:flex;gap:13px;align-items:center;padding:12px 0;width:100%;border:0;background:none;color:inherit;text-align:left;font-size:16px}.wzp-l+.wzp-l{border-top:1px solid var(--line)}.wzp-l b,.wzp-l small{display:block}.wzp-l small{color:var(--muted)}.wzp-l>span:nth-child(2){flex:1;min-width:0;overflow-wrap:anywhere}" +
    ".wzp-n{flex:none;width:34px;height:34px;border-radius:11px;display:grid;place-items:center;background:color-mix(in srgb,var(--coral) 13%,var(--card));color:var(--coralk);font-weight:800}.wzp-f{color:var(--coralk);font-weight:700;white-space:nowrap}" +
    ".wzp label.t,.wzp legend{display:block;font-weight:600;font-size:14.5px;margin:16px 0 6px;padding:0}.wzp legend{margin-top:0}.wzp fieldset{border:0;margin:16px 0 0;padding:0;min-width:0}.wzp i{font-style:normal;font-weight:400;color:var(--muted)}" +
    ".wzp :is(input:not([type=checkbox],[type=radio],[type=file]),select,textarea){width:100%;min-height:50px;border:1px solid var(--line);border-radius:14px;padding:11px 14px;background:var(--card);color:var(--ink);font:400 16px/1.4 var(--txt);-webkit-appearance:none;appearance:none}.wzp select{padding-right:42px;background-image:linear-gradient(45deg,transparent 50%,var(--muted) 50%),linear-gradient(135deg,var(--muted) 50%,transparent 50%);background-position:calc(100% - 22px) 22px,calc(100% - 17px) 22px;background-size:5px 5px;background-repeat:no-repeat}.wzp ::placeholder{color:var(--muted);opacity:1}" +
    ".wzp :is(input,select,textarea,button):focus-visible,.wzp label:has(input:focus-visible){outline:2px solid var(--indigo);outline-offset:2px}.wzp [aria-invalid=true]{border-color:var(--coralk)!important}" +
    ".wzp-2{display:grid;grid-template-columns:1fr 1fr;gap:10px}.wzp-2>div{min-width:0}.wzp-ch{display:flex;flex-wrap:wrap;gap:8px}.wzp-ch label{position:relative;min-height:44px;display:inline-flex;align-items:center;padding:0 16px;border:1px solid var(--line);border-radius:22px;background:var(--card);font-weight:600;font-size:14.5px;cursor:pointer}.wzp-ch input{position:absolute;opacity:0;inset:0;margin:0}.wzp-ch label:has(:checked){background:var(--ink);color:var(--bg);border-color:var(--ink)}" +
    ".wzp-k{display:flex;gap:11px;align-items:flex-start;padding:10px 0;font-size:14.5px;line-height:1.45;cursor:pointer}.wzp-k input{flex:none;width:24px;height:24px;margin:0;accent-color:#C8381F}" +
    ".wzp-ph{position:relative;display:grid;place-items:center;min-height:76px;border:1.5px dashed var(--line);border-radius:16px;background:var(--card);font-weight:600;overflow:hidden;cursor:pointer}.wzp-ph input{position:absolute;inset:0;opacity:0;width:100%;height:100%;cursor:pointer}.wzp-ph img{display:block;width:100%;max-height:220px;object-fit:cover}" +
    ".wzp-sg{border:1px solid var(--line);border-radius:14px;background:var(--card);margin-top:6px;overflow:hidden}.wzp-sg button{display:block;width:100%;min-height:46px;padding:0 14px;border:0;background:none;color:var(--ink);text-align:left;font-size:15.5px}.wzp-sg button+button{border-top:1px solid var(--line)}.wzp-sg p{margin:0;padding:12px 14px;font-size:14px;color:var(--muted)}" +
    ".wzp-er{margin:16px 0 0!important;padding:12px 14px;border-radius:14px;background:color-mix(in srgb,var(--coral) 13%,var(--card));font-weight:600;font-size:14.5px}.wzp [hidden]{display:none!important}" +
    ".wzp-sq{display:grid;grid-template-columns:1fr 1fr;border:1px solid var(--line);background:var(--bg2);border-radius:15px;padding:4px;margin:16px 0 8px}.wzp-sq button{min-height:44px;border:0;border-radius:11px;background:none;color:var(--muted);font-weight:600;font-size:14.5px}.wzp-sq [aria-pressed=true]{background:var(--ink);color:var(--bg)}.wzp-rg{flex:none;width:28px;text-align:center;font:800 18px var(--disp)}.wzp-pt{font:800 18px var(--disp);white-space:nowrap}.wzp-pt small{display:inline;font:500 13px var(--txt)}" +
    ".wzp ul{margin:0 0 6px;padding-left:20px}.wzp li{margin:7px 0}.wzp-ex{display:inline-block;margin:0 0 14px;padding:6px 12px;border-radius:10px;background:#FFD23F;color:#14213D;font-weight:700;font-size:13.5px}" +
    "#wzp-badge{display:flex;width:fit-content;max-width:100%;align-items:center;gap:8px;box-sizing:border-box;margin:0 0 14px;padding:7px 14px 7px 8px;border:0;border-radius:18px;background:color-mix(in srgb,var(--coral) 13%,var(--card));color:var(--coralk);font:600 14px/1.35 var(--txt);text-align:left;cursor:pointer}#wzp-badge svg{flex:none}#wzp-badge[hidden]{display:none}" +
    "html body.wz-v2.nv.nv #view-discover>.nv-wzp{order:12;margin:34px 0 6px}body.wz-nocity #view-discover>.nv-wzp,.nv-wzp[hidden]{display:none!important}.nv-wzp h2{margin:4px 0 14px!important}.nv-wzr{display:flex;gap:12px;overflow-x:auto;scroll-snap-type:x proximity;scrollbar-width:none;margin:0 -24px;padding:0 24px 4px}.nv-wzr::-webkit-scrollbar{display:none}@media(max-width:760px){.nv-wzr{margin:0 -16px;padding:0 16px 4px}}" +
    "#view-discover .nv-wzc{flex:none;scroll-snap-align:center;width:250px;height:262px;padding:0;border:0;border-radius:22px;position:relative;overflow:hidden;color:#fff;background:linear-gradient(140deg,#5B5CF0,#E84393);text-align:left;font-family:var(--txt);cursor:pointer}.nv-wzc img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.nv-wzc:after{content:'';position:absolute;inset:0;background:linear-gradient(transparent 22%,rgba(11,13,36,.9) 74%)}.nv-wzc em{position:absolute;z-index:1;left:12px;top:12px;padding:6px 12px;border-radius:15px;background:#fff;color:#0B0D24;font:600 13px/1.4 var(--txt)}.nv-wzc>span{position:absolute;z-index:1;inset:auto 15px 14px}.nv-wzc b{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;font:800 19px/1.14 var(--disp);letter-spacing:-.03em;margin:3px 0 7px}.nv-wzc small{display:block;font-size:13px}.nv-wzc small:first-child{color:#FFC9C0;font-weight:600}" +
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
    if (d.id === "wzp-form") brouillon = lire(d);   // un « retour » par erreur ne fait pas tout perdre
    d.remove(); var r = retourA[d.id]; delete retourA[d.id]; if (r && r.isConnected) try { r.focus({ preventScroll: true }); } catch (e) {}
    if (!document.querySelector(".wzp")) {
      document.documentElement.style.overflow = "";
    }
  }
  function toutFermer() { [].slice.call(document.querySelectorAll(".wzp")).reverse().forEach(fermer); }
  var EX = function () { return exemples().length ? '<span class="wzp-ex">Données d’exemple</span>' : ""; };

  function page() {
    var e = function (n, t, s) { return '<div class="wzp-l"><span class="wzp-n">' + n + "</span><span><b>" + t + "</b><small>" + s + "</small></span></div>"; };
    var l = function (k, t, s) { return '<button type="button" class="wzp-l" data-wzp="' + k + '"><span hidden></span><span><b>' + t + "</b><small>" + s + '</small></span><span class="wzp-f">Voir →</span></button>'; };
    ecran("page", "Les Whazupeurs", '<p class="k">Les Whazupeurs</p><h1>Fais découvrir ta commune.</h1><p class="m" style="font-size:17px">Une fête, un marché, un concert au village ? Si personne n’en parle, personne n’y va. Toi, tu le sais.</p>' +
      '<button type="button" class="wzp-go" data-wzp="form">Proposer une sortie</button>' +
      '<h2>Comment ça marche</h2><div class="wzp-c">' + e(1, "Tu proposes", "Quoi, où, quand, le prix et ta photo.") + e(2, "On vérifie", "Rien n’est publié sans vérification.") + e(3, "Ta commune en profite", "La sortie s’affiche avec ton pseudo.") + "</div>" +
      '<div class="wzp-c" style="margin-top:12px">' + l("classement", "Le classement du mois", "Les Whazupeurs et les communes") + l("regles", "Les règles", "Photos, enfants, vérification") + "</div>" +
      '<p class="m s" style="margin-top:16px">Gratuit. Réservé aux adultes pendant l’essai. Habitants, associations et mairies bienvenus.</p>');
  }

  function regles() {
    var u = function (t, l) { return "<h2>" + t + "</h2><ul>" + l.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul>"; };
    ecran("regles", "Les règles des Whazupeurs", '<h1>Les règles</h1><p class="m">Courtes, pour que tout le monde puisse s’y fier.</p>' +
      u("Ce que tu peux proposer", ["Une vraie sortie, ouverte à tous, avec un lieu et une date.", "Dans n’importe quelle commune de France, même toute petite.", "Tu ne connais pas l’heure ou le prix ? Dis-le. N’invente rien."]) +
      u("Ce qu’on refuse", ["Les soirées privées et les adresses de particuliers sans leur accord.", "La publicité, les arnaques, les contenus illégaux, haineux, violents ou sexuels.", "Se faire passer pour une mairie, une association ou quelqu’un d’autre."]) +
      u("Les photos", ["Tu as pris la photo, ou son auteur t’a donné son accord. Une image trouvée sur Internet ne convient pas.", "Les personnes qu’on reconnaît sont d’accord.", "Aucun enfant reconnaissable.", "Tu gardes tes droits : tu autorises seulement Whazup à l’afficher avec ta sortie."]) +
      u("La vérification", ["Chaque sortie est vérifiée avant d’apparaître. Elle peut être corrigée ou refusée.", "Une erreur, une annulation ? Écris-nous et on corrige."]) +
      u("Le classement", ["10 points par sortie validée.", "5 de plus si l’heure, le prix et l’adresse sont complets.", "5 de plus avec une photo prise par toi.", MAX_MOIS + " sorties comptées par mois au maximum, puis tout repart à zéro.", "Il faut un compte Whazup pour y figurer. Il n’y a rien à gagner, à part la fierté."]) +
      u("Ton pseudo et ton email", ["Seul ton pseudo est affiché. Évite ton nom de famille.", "Ton email sert à te poser une question sur ta sortie. Il n’est jamais affiché.", "Pour retirer une sortie, une photo ou ton pseudo, écris à <a href=\"mailto:whazup.contact@gmail.com\" style=\"color:var(--coralk)\">whazup.contact@gmail.com</a>."]) +
      '<p class="m s" style="margin-top:18px">L’essai est réservé aux personnes de 18 ans ou plus.</p>');
  }

  var onglet = "personnes";
  function ecranClassement(garder) {
    if (!garder) onglet = "personnes";
    var j = new Date(), l = []; try { l = (state.communityEvents || []).map(nettoyer).concat(exemples()); } catch (e) {}
    var c = classement(l, j)[onglet].slice(0, 20), s = function (n, m) { return n + " " + m + (n > 1 ? "s" : ""); };
    var B = function (k, t) { return '<button type="button" data-wzp="onglet" data-o="' + k + '" aria-pressed="' + (onglet === k) + '">' + t + "</button>"; };
    var d = ecran("classement", "Le classement du mois", '<p class="k">' + MOIS[j.getMonth()] + " · remis à zéro chaque mois</p><h1>Le classement</h1>" + EX() + '<div class="wzp-sq">' + B("personnes", "Les Whazupeurs") + B("communes", "Les communes") + "</div>" +
      (c.length ? c.map(function (x) {
        return '<div class="wzp-l"><span class="wzp-rg"' + (x.rang < 4 ? ' style="color:var(--coralk)"' : "") + ">" + x.rang + "</span><span><b>" + esc(x.nom) + (x.dep ? " (" + esc(x.dep) + ")" : "") + "</b><small>" +
          (onglet === "communes" ? s(x.gens, "Whazupeur") + " · " + s(x.n, "sortie") : esc(x.commune) + " · " + x.n + (x.n > 1 ? " sorties validées" : " sortie validée")) + '</small></span><span class="wzp-pt">' + x.pts + " <small>pts</small></span></div>";
      }).join("") : '<div class="wzp-c" style="padding:18px 16px"><b>La première place est libre.</b><p class="m s" style="margin:4px 0 0">Personne n’a encore de points ce mois-ci.</p></div>') +
      '<div class="wzp-c s" style="margin:18px 0;padding:14px 16px;background:var(--bg2)"><b>Comment gagner des points</b><br>Sortie validée : 10 points<br>Heure, prix et adresse complets : + 5<br>Photo prise par toi : + 5<br><span class="m">' + MAX_MOIS + " sorties comptées par mois au maximum. Il faut un compte pour y figurer.</span></div>" +
      '<button type="button" class="wzp-go" data-wzp="form">Proposer une sortie</button>');
    if (garder) { var b = d.querySelector('[aria-pressed="true"]'); if (b) b.focus(); }
  }

  // ---------- formulaire ----------
  var brouillon = null, choisie = null, image = null, vuDeja = "", envoi = false;
  function lire(d) {
    var q = function (n) { var x = d.querySelector('[name="' + n + '"]'); return x ? net(x.value, x.maxLength > 0 ? x.maxLength : 200) : ""; }, r = function (n) { var x = d.querySelector('[name="' + n + '"]:checked'); return x ? x.value : ""; }, u = connecte();
    return { titre: q("titre"), genre: q("genre"), saisie: q("commune"), commune: choisie, lieu: q("lieu"), date: q("date"), heure: q("heure"), prix: r("prix"), montant: q("montant").replace(/\s*(€|euros?)\s*$/i, ""), texte: q("texte"),
      photo: image, droit: r("droit"), gens: !!r("gens"), pseudo: q("pseudo"), contact: q("contact"), majeur: !!r("majeur"), email: u ? u.email : "" };
  }
  function formulaire(neuf) {
    if (neuf || !brouillon) {
      if (neuf) brouillon = null; choisie = null; image = null;
    }
    vuDeja = "";
    var b = brouillon || { genre: "", prix: "", pseudo: neuf && neuf.pseudo || "", contact: neuf && neuf.contact || "" }, j = new Date(), max = new Date(j.getFullYear() + 1, j.getMonth(), j.getDate()), u = connecte();
    var v = function (n) { return ' name="' + n + '" id="wzp-i-' + n + '" value="' + esc(b[n] || "") + '"'; }, L = function (n, t) { return '<label class="t" for="wzp-i-' + n + '">' + t + "</label>"; };
    var R = function (n, k, t) { return '<label><input type="radio" name="' + n + '" value="' + k + '"' + (b[n] === k ? " checked" : "") + ">" + t + "</label>"; }, K = function (n, t) { return '<label class="wzp-k"><input type="checkbox" name="' + n + '" value="1"' + (b[n] ? " checked" : "") + "><span>" + t + "</span></label>"; };
    var d = ecran("form", "Proposer une sortie", '<h1>Propose une sortie</h1><p class="m">On la vérifie avant de la publier.</p><form novalidate>' +
      L("titre", "Quoi ?") + "<input" + v("titre") + ' maxlength="90" placeholder="Ex. Fête de la soupe" autocomplete="off">' +
      L("genre", "Quel genre ?") + '<select name="genre" id="wzp-i-genre"><option value="">Choisir (facultatif)</option>' + GENRES.map(function (g) { return "<option" + (g === b.genre ? " selected" : "") + ' value="' + g + '">' + (g === "Divers" ? "Autre" : g) + "</option>"; }).join("") + "</select>" +
      L("commune", "Ta commune") + '<input name="commune" id="wzp-i-commune" value="' + esc(b.saisie || "") + '" maxlength="60" placeholder="Tape les premières lettres" autocomplete="off"><div class="wzp-sg" aria-live="polite" hidden></div>' +
      L("lieu", "Le lieu") + "<input" + v("lieu") + ' maxlength="110" placeholder="Ex. Salle des fêtes, 2 place de l’Église" autocomplete="off">' +
      '<div class="wzp-2"><div>' + L("date", "Quel jour ?") + "<input" + v("date") + ' type="date" min="' + iso(j) + '" max="' + iso(max) + '"></div><div>' + L("heure", "À quelle heure ?") + "<input" + v("heure") + ' type="time"></div></div><p class="m s" style="margin:6px 0 0">Tu ne connais pas l’heure ? Laisse vide.</p>' +
      '<fieldset><legend>Combien ça coûte ?</legend><div class="wzp-ch">' + R("prix", "gratuit", "Gratuit") + R("prix", "payant", "Payant") + R("prix", "inconnu", "Je ne sais pas") + "</div></fieldset>" +
      '<div class="wzp-mt"' + (b.prix === "payant" ? "" : " hidden") + ">" + L("montant", "Le prix en euros <i>(si tu le connais)</i>") + "<input" + v("montant") + ' inputmode="decimal" maxlength="12" placeholder="Ex. 5"></div>' +
      L("texte", "Raconte en deux phrases <i>(facultatif)</i>") + '<textarea name="texte" id="wzp-i-texte" rows="3" maxlength="400" placeholder="Pourquoi il faut y aller ?">' + esc(b.texte || "") + "</textarea>" +
      '<label class="t" for="wzp-i-photo">Ta photo <i>(facultatif)</i></label><div class="wzp-ph"><span>+ Ajouter une photo</span><input type="file" id="wzp-i-photo" accept="image/*"></div>' +
      '<div class="wzp-dp" hidden><button type="button" class="wzp-back" data-wzp="sansphoto" style="margin:8px 0 0">Retirer la photo</button><fieldset><legend>D’où vient cette photo ?</legend><div class="wzp-ch">' + R("droit", "moi", "Je l’ai prise") + R("droit", "accord", "J’ai l’accord de son auteur") + "</div></fieldset>" + K("gens", "Les personnes reconnaissables sont d’accord. Aucun enfant n’est reconnaissable.") + "</div>" +
      L("pseudo", "Ton pseudo") + "<input" + v("pseudo") + ' maxlength="20" placeholder="Il sera affiché sur la sortie" autocomplete="nickname">' +
      (u ? '<p class="m s" style="margin:8px 0 0">Tu es connecté : tes points compteront au classement.</p>' : L("contact", "Ton email <i>(jamais affiché)</i>") + "<input" + v("contact") + ' type="email" maxlength="100" placeholder="Pour te poser une question" autocomplete="email"><p class="m s" style="margin:8px 0 0">Sans compte, ta sortie est acceptée mais ne compte pas au classement.</p>') +
      '<div style="margin-top:10px">' + K("majeur", "J’ai 18 ans ou plus et j’accepte les règles.") + '</div><button type="button" class="wzp-back" data-wzp="regles" style="margin:0 0 4px">Lire les règles</button>' +
      '<p class="wzp-er" role="alert" hidden></p><button type="submit" class="wzp-go" style="margin-top:16px">Envoyer ma sortie</button></form>');
    if (image) montrerPhoto(d);
    d.addEventListener("input", function (e) {
      var n = e.target.name; e.target.removeAttribute("aria-invalid");
      if (n === "commune") { choisie = null; proposer(d, e.target.value); }
      if (n === "prix") d.querySelector(".wzp-mt").hidden = e.target.value !== "payant";
    });
    d.querySelector("#wzp-i-commune").addEventListener("focus", function () { communes().catch(function () {}); }, { once: true });
    d.querySelector("#wzp-i-photo").addEventListener("change", function () { var f = this.files[0]; this.value = ""; if (f) reduire(f).then(function (x) { image = x; montrerPhoto(d); }, function () { erreur(d, ["photo", "Cette photo ne peut pas être lue. Essaie avec une autre."]); }); });
    d.querySelector("form").addEventListener("submit", function (e) { e.preventDefault(); envoyer(d); });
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
  // la photo est réduite sur le téléphone : envoi rapide, et la position GPS cachée dans le fichier d'origine n'est jamais envoyée
  function reduire(f) {
    return new Promise(function (ok, ko) {
      var u = URL.createObjectURL(f), i = new Image();
      i.onload = function () {
        try {
          var k = Math.min(1, 1600 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement("canvas"); c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k);
          var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
          c.toBlob(function (b) { if (b) ok({ blob: b, url: URL.createObjectURL(b) }); else ko(); }, "image/jpeg", 0.85);
        } catch (e) { ko(e); }
      };
      i.onerror = function () { URL.revokeObjectURL(u); ko(); }; i.src = u;
    });
  }
  function montrerPhoto(d) {
    var z = d.querySelector(".wzp-ph > :first-child"), n;
    if (image) { n = document.createElement("img"); n.alt = "Ta photo"; n.src = image.url; } else { n = document.createElement("span"); n.textContent = "+ Ajouter une photo"; }
    z.replaceWith(n); d.querySelector(".wzp-dp").hidden = !image;
  }
  function erreur(d, e) {
    var p = d.querySelector(".wzp-er"); p.textContent = e[1]; p.hidden = false;
    var c = d.querySelector('[name="' + e[0] + '"]') || d.querySelector("#wzp-i-" + e[0]); if (!c) return p.scrollIntoView({ block: "center" });
    c.setAttribute("aria-invalid", "true"); c.focus({ preventScroll: true });
    (c.closest("fieldset") || c.closest(".wzp-k") || c).insertAdjacentElement("afterend", p); c.scrollIntoView({ block: "center" });
  }

  function envoyer(d) {
    if (envoi) return;
    var b = d.querySelector(".wzp-go"), v = lire(d), bad = null, u = null;
    d.querySelector(".wzp-er").hidden = true;
    var fin = function (e) { envoi = false; b.disabled = false; b.textContent = "Envoyer ma sortie"; if (e) erreur(d, e); };
    // commune tapée en entier sans toucher la liste : acceptée s'il n'y en a qu'une de ce nom
    var pret = choisie || v.saisie.length < 2 ? Promise.resolve() : communes().then(function (l) { var x = l.filter(function (c) { return c.p === plat(v.saisie); }); if (x.length === 1) { choisir(d, x[0]); v.commune = x[0]; } }).catch(function () {});
    envoi = true; b.disabled = true; b.textContent = "Envoi…";
    return pret.then(function () {
      if ((bad = verifier(v, iso(new Date())))) return fin(bad);
      try { u = auth.currentUser; } catch (e) {}
      if (!u) return fin(["", "Un instant, la connexion n’est pas encore prête. Réessaie dans quelques secondes."]);
      return situer(v.lieu, v.commune).then(function (pos) {
        var x = deja(v, pos), cle = v.titre + v.date;
        if (x && vuDeja !== cle) { vuDeja = cle; return fin(["titre", "« " + net(x.title, 70) + " » est déjà sur Whazup ce jour-là. Si c’est une autre sortie, touche encore « Envoyer »."]); }
        var id = PRE + Date.now(), essai = false, sansPhoto = false, envoiPhoto = Promise.resolve("");
        if (v.photo) envoiPhoto = Promise.resolve().then(function () { var ref = firebase.storage().ref().child("communityEvents/" + id + ".jpg"); return ref.put(v.photo.blob, { contentType: "image/jpeg" }).then(function () { return ref.getDownloadURL(); }); })
          .catch(function (e) { if (!e || e.code !== "essai/lecture-seule") sansPhoto = true; return ""; });
        return envoiPhoto.then(function (url) { return db.collection("communityEvents").doc(id).set(fiche(id, v, pos, url, u)); })
          .catch(function (e) { if (e && e.code === "essai/lecture-seule") essai = true; else throw e; })
          .then(function () { fin(); brouillon = null; image = null; choisie = null; d.remove(); delete retourA["wzp-form"]; merci(v, essai, sansPhoto); });
      });
    }).catch(function (e) { console.error(e); fin(["", "L’envoi a échoué. Rien n’est perdu : réessaie dans un instant."]); });
  }
  function fiche(id, v, pos, url, u) {
    return { id: id, city: villeProche(v.commune), category: v.genre || "Divers", scene: (typeof CATEGORY_SCENE !== "undefined" && CATEGORY_SCENE[v.genre]) || "village", title: v.titre, isPlace: false, date: v.date, time: v.heure,
      place: v.lieu + (plat(v.lieu).indexOf(v.commune.p) >= 0 ? "" : ", " + v.commune.nom), lat: pos.lat, lng: pos.lng, price: prixTexte(v), thumb: "alt", photo: url || null,
      description: v.texte || "Sortie proposée par un Whazupeur " + de(v.commune.nom) + ".", status: "pending", authorId: u.uid, authorEmail: v.email || v.contact, createdAt: Date.now(),
      whazupeur: { pseudo: v.pseudo, commune: v.commune.nom, dep: v.commune.dep, compte: !!v.email, maPhoto: !!url && v.droit === "moi", adresseTrouvee: pos.trouvee } };
  }
  var dernier = null;
  function merci(v, essai, sansPhoto) {
    dernier = { pseudo: v.pseudo, contact: v.contact };
    ecran("merci", "Sortie envoyée", (essai ? '<span class="wzp-ex">Version d’essai : rien n’a été envoyé</span>' : "") + '<h1>Merci ' + esc(v.pseudo) + ' !</h1><p style="font-size:17px">« ' + esc(v.titre) + " » sera visible sur Whazup dès qu’elle sera vérifiée.</p>" +
      (sansPhoto ? '<p class="m">La photo n’a pas pu partir. Ta sortie, elle, est bien arrivée.</p>' : "") + '<button type="button" class="wzp-go" data-wzp="autre">Proposer une autre sortie</button><button type="button" class="wzp-back" data-wzp="fin" style="margin:12px 0 0">Revenir à l’accueil</button>');
  }

  // ---------- badge sur la fiche ----------
  function badge(id) {
    var t = document.getElementById("detail-title"), b = document.getElementById("wzp-badge"), e = null; if (!t) return;
    try { e = findEventById(id); } catch (x) {}
    if (!est(e)) { if (b) b.hidden = true; return; }
    habiller(); nettoyer(e);
    if (!b) { b = document.createElement("button"); b.type = "button"; b.id = "wzp-badge"; b.setAttribute("data-wzp", "page"); }
    t.insertAdjacentElement("afterend", b); b.hidden = false;
    b.innerHTML = PIN + "<span>Proposé par " + esc(e.whazupeur.pseudo) + ", Whazupeur " + esc(de(e.whazupeur.commune)) + "</span>";
  }
  if (typeof openDetail === "function") {
    var baseOuvrir = openDetail, w = function (id) { var r = baseOuvrir.apply(this, arguments); try { badge(id); } catch (e) {} return r; };
    for (var k in baseOuvrir) w[k] = baseOuvrir[k];
    openDetail = w;   // eslint-disable-line no-global-assign
  }

  // ---------- bloc sur la page de la ville : seulement s'il y a des sorties de Whazupeurs à venir, à 30 km au plus ----------
  function proches() {
    var c = state.userPos || CITIES[state.city], j = iso(new Date()); if (!c) return [];
    return (state.communityEvents || []).map(nettoyer).concat(exemples()).filter(function (e) { return est(e) && e.date >= j && km(c.lat, c.lng, e.lat, e.lng) <= RAYON; }).sort(function (x, y) { return x.date < y.date ? -1 : x.date > y.date ? 1 : 0; }).slice(0, 8);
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
    s.innerHTML = '<div class="nv-kick">Les Whazupeurs</div><h2>Les bons plans des gens d’ici</h2><div class="nv-wzr">' + l.map(function (e) {
      var jour = new Date(e.date + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });
      return '<button type="button" class="nv-wzc" data-ev="' + esc(e.id) + '">' + (e.photo ? '<img alt="" loading="lazy" decoding="async" src="' + esc(e.photo) + '">' : "") + "<em>" + esc(jour.charAt(0).toUpperCase() + jour.slice(1)) + "</em><span><small>" + esc(e.category) + " · " + esc(e.whazupeur.commune) + "</small><b>" + esc(e.title) + "</b><small>Par " + esc(e.whazupeur.pseudo) + ", Whazupeur</small></span></button>";
    }).join("") + '</div><button type="button" class="nv-wzl" data-wzp="form">' + (ville ? "Une sortie " + esc(a(ville)) + " ?" : "Tu connais une sortie ?") + "<span>Proposer →</span></button>";
  }
  var t0 = 0; function plusTard() { clearTimeout(t0); t0 = setTimeout(function () { try { bloc(); } catch (e) {} }, 80); }
  if (typeof renderDiscover === "function") {
    var baseRendu = renderDiscover, r2 = function () { var r = baseRendu.apply(this, arguments); plusTard(); return r; };
    for (var k2 in baseRendu) r2[k2] = baseRendu[k2];
    renderDiscover = r2;   // eslint-disable-line no-global-assign
  }

  // ---------- clics, clavier, lien direct ----------
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-wzp]"); if (!t) return;
    var x = t.getAttribute("data-wzp"), d = t.closest(".wzp"); e.preventDefault();
    if (x === "retour") { if (d.id === "wzp-merci") toutFermer(); else fermer(d); }
    else if (x === "page") page();
    else if (x === "form") formulaire();
    else if (x === "regles") regles();
    else if (x === "classement") ecranClassement();
    else if (x === "onglet") { onglet = t.getAttribute("data-o"); ecranClassement(true); }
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
  function adresse() {
    if (location.hash !== "#whazupeurs") return;
    try { history.replaceState(history.state, "", location.pathname + location.search); } catch (e) {}   // tout de suite : sinon le « retour » qui ferme la page la rouvrirait
    if (!document.querySelector(".wzp")) page();
  }
  window.addEventListener("hashchange", adresse);
  window.__wzWhazupeurs = page; page.pret = true;
  window.__wzpOutils = { classement: classement, points: points, verifier: verifier, chercher: chercher, prixTexte: prixTexte, fiche: fiche, nettoyer: nettoyer, plat: plat, de: de };   // tests/whazupeurs.test.js
  window.__wzpRendu = plusTard;
  if (/^whazup-essai\.|^(localhost|127\.0\.0\.1)$/.test(location.hostname)) { var ex = document.createElement("script"); ex.src = "whazupeurs-exemples.js"; document.head.appendChild(ex); }
  adresse(); plusTard();
})();
