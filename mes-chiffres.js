// ---- « Mes chiffres » : visites et inscrits, pour l'administrateur seulement (bouton sous « Mes validations ») ----
// Le site n'a aucune clé : il envoie le jeton de connexion au programme Cloudflare (mes-chiffres-worker.js), qui vérifie et répond.
// Cet écran n'ajoute aucune mesure : les visiteurs qui reviennent, les partages et les clics vers les billetteries sont comptés par retours.js. POUR ANNULER : retirer sa ligne dans index.html.
(function () {
  "use strict";
  var ADRESSE = "https://whazup-chiffres.ericbrunebarbe.workers.dev/";
  var MOIS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
  if (typeof renderAccountState !== "function") return;
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }   // une source ou une page peut contenir n'importe quel texte
  function nb(n) { return Number(n || 0).toLocaleString("fr-FR"); }
  function jour(j, i) { return i === 0 ? "Aujourd’hui" : i === 1 ? "Hier" : new Date(j + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric" }); }
  function tuile(n, t) { return '<div class="mc-t"><b>' + nb(n) + "</b><span>" + t + "</span></div>"; }
  function liste(titre, l) { return l && l.length ? "<h3>" + titre + "</h3><ul>" + l.map(function (x) { return "<li><span>" + esc(x[0]) + "</span><b>" + nb(x[1]) + "</b></li>"; }).join("") + "</ul>" : ""; }
  function panne(t, m) { return '<p class="mc-e">' + t + " : pas disponible. " + esc(m) + "</p>"; }

  // les visiteurs qui reviennent (retours.js) : rien tant que la base n'est pas branchée dans Cloudflare
  function revenus(r) {
    if (!r) return "";
    var h = "<h2>Visiteurs qui reviennent</h2>"; if (r.erreur) return h + panne("Retours", r.erreur);
    if (!r.debut) return h + "<p>Le compteur est prêt, il attend son premier visiteur.</p>";
    function pc(x) { return x.part == null ? "pas encore" : "environ " + x.part + " %"; }
    function quand(n) { return new Date(Date.parse(r.debut + "T12:00:00Z") + n * 864e5).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }); }
    function ligne(t, x) { return "<li><span>" + t + "</span><b>" + pc(x) + "</b></li>"; }
    h += "<h3>Revenus sous 7 jours</h3><ul>" + ligne("Tous les visiteurs", r.tous.sous7) + ligne("Arrivés par une page Nouvel An", r.nouvelAn.sous7) + ligne("Arrivés ailleurs", r.autres.sous7) + "</ul>" +
      "<h3>Revenus sous 30 jours</h3><ul>" + ligne("Tous les visiteurs", r.tous.sous30) + ligne("Arrivés par une page Nouvel An", r.nouvelAn.sous30) + ligne("Arrivés ailleurs", r.autres.sous30) + "</ul>";
    return h + "<p>" + (r.tous.sous7.part == null ? "Premiers résultats à partir du " + quand(14) + " (7 jours) et du " + quand(37) + " (30 jours), s’il y a au moins 50 nouveaux visiteurs. " : "Calculé sur environ " + nb(r.tous.sous7.nouveaux) + " nouveaux visiteurs. ") +
      "Compté par appareil et par navigateur. Un iPhone peut oublier un visiteur après 7 jours sans passage : le vrai chiffre est sans doute un peu plus haut.</p>";
  }

  // partages et clics vers les billetteries (retours.js) : rien tant que le nouveau programme n'est pas collé dans Cloudflare
  var SORTES = { accueil: "Dans l’appli", ville: "Pages de villes", fiche: "Pages de sorties", "nouvel-an": "Pages Nouvel An" };
  var BILLETTERIES = { "b-shotgun": "Shotgun", "b-ticketmaster": "Ticketmaster", "b-fnac": "Fnac Spectacles", "b-autre": "Les autres" };
  function parBilletterie(l) {   // rien tant que le programme Cloudflare n'est pas recollé, ou qu'aucun clic n'est arrivé
    return l ? "<h3>Par billetterie, sur 4 semaines</h3><ul>" + l.map(function (x) { return "<li><span>" + BILLETTERIES[x[0]] + "</span><b>" + nb(x[3]) + "</b></li>"; }).join("") + "</ul><p>Cette semaine : " + l.map(function (x) { return BILLETTERIES[x[0]] + " " + nb(x[1]); }).join(", ") + ". Ce compte a commencé plus tard que le total.</p>" : "";
  }
  function gestes(g) {
    if (!g) return "";
    var h = "<h2>Partages et billetteries</h2>"; if (g.erreur) return h + panne("Partages et billetteries", g.erreur);
    function bloc(t, x) { return "<h3>" + t + "</h3><ul><li><span>Cette semaine</span><b>" + nb(x.cette) + "</b></li><li><span>La semaine d’avant</span><b>" + nb(x.avant) + "</b></li></ul>" + (x.pages.length ? "<p>Sur 4 semaines : " + x.pages.map(function (p) { return SORTES[p[0]] + " " + nb(p[1]); }).join(", ") + ".</p>" : ""); }
    return h + bloc("Boutons « partager » touchés", g.partage) + bloc("Clics vers une billetterie", g.billet) + parBilletterie(g.billetteries) + "<p>Un partage ouvert n’est pas toujours envoyé, et un clic n’est pas un achat. Les semaines vont du lundi au dimanche.</p>";
  }

  // « Surprends-moi » : rien tant qu'aucun geste n'est arrivé
  var SURPRISE = { "s-ouverte": "Ouvertures de Surprends-moi", "s-revelee": "Enveloppes ouvertes", "s-jyvais": "« J’y vais » touchés", "s-fiche": "Autres fiches ouvertes", "s-partage": "Envois à un ami", "s-coeur": "Sorties gardées avec le cœur", "s-reponse": "Réponses à « Alors, cette surprise ? »", "s-souvenir": "Souvenirs gardés" };
  function surprise(g) {
    if (!g || !g.surprise) return ""; function v(n) { return (g.surprise.filter(function (x) { return x[0] === n; })[0] || [0, 0, 0]); }
    return "<h2>Surprends-moi</h2>" + [["Cette semaine", 1], ["La semaine d’avant", 2]].map(function (s) {
      var o = v("s-revelee")[s[1]], j = v("s-jyvais")[s[1]];
      return "<h3>" + s[0] + "</h3><ul>" + g.surprise.map(function (x) { return "<li><span>" + (SURPRISE[x[0]] || esc(x[0])) + "</span><b>" + nb(x[s[1]]) + "</b></li>"; }).join("") + "</ul>" + (o >= 30 ? "<p>Environ " + Math.round(j / o * 100) + " « J’y vais » pour 100 enveloppes ouvertes.</p>" : "");
    }).join("") + "<p>Ce sont des gestes, pas des personnes. « J’y vais » ne prouve pas que la personne y est allée.</p>";
  }

  // Les Whazupeurs : rien tant qu'aucun geste n'est arrivé
  var WHAZUPEURS = { "s-wzvue": "Invitations vues", "s-wzouvre": "« Devenir Whazupeur » touché", "s-wzferme": "« Pas maintenant »", "s-wzform": "Formulaires ouverts", "s-wzenvoi": "Propositions envoyées", "s-wzinvite": "Messages préparés pour quelqu’un" };
  function whazupeurs(g) {
    if (!g || !g.whazupeurs) return "";
    return "<h2>Les Whazupeurs</h2>" + [["Cette semaine", 1], ["La semaine d’avant", 2]].map(function (s) { return "<h3>" + s[0] + "</h3><ul>" + g.whazupeurs.map(function (x) { return "<li><span>" + (WHAZUPEURS[x[0]] || esc(x[0])) + "</span><b>" + nb(x[s[1]]) + "</b></li>"; }).join("") + "</ul>"; }).join("") + "<p>Ce sont des gestes, pas des personnes. Les contributeurs et les propositions validées sont dans « Modération », « Les Whazupeurs », « Les chiffres ».</p>";
  }

  function corps(d) {
    var v = d.visites || {}, i = d.inscrits || {}, h = "<h2>Visites</h2>";
    if (v.erreur) h += panne("Visites", v.erreur);
    else {
      var e = v.semaine - v.semaineAvant, p = v.semaineAvant >= 20 ? " (" + (e < 0 ? "−" : "+") + Math.abs(Math.round(e / v.semaineAvant * 100)) + " %)" : "";
      h += '<div class="mc-g">' + tuile(v.aujourdhui, "aujourd’hui") + tuile(v.hier, "hier") + tuile(v.semaine, "sur 7 jours") + tuile(v.semaineAvant, "les 7 jours d’avant") + "</div>" +
        "<p>" + (e === 0 ? "Autant que les 7 jours d’avant." : nb(Math.abs(e)) + (Math.abs(e) > 1 ? " visites" : " visite") + (e > 0 ? " de plus" : " de moins") + " que les 7 jours d’avant" + p + ".") + "</p>" +
        liste("Jour par jour", v.jours.map(function (x, k) { return [jour(x[0], k), x[1]]; })) + liste("D’où viennent les visiteurs (7 jours)", v.sources) + liste("Pages les plus visitées (7 jours)", v.pages.map(function (x) { return [x[0] === "/" ? "Page d’accueil" : x[0], x[1]]; }));
    }
    h += "<h2>Inscrits</h2>";
    if (i.erreur) h += panne("Inscrits", i.erreur);
    else h += '<div class="mc-g">' + tuile(i.vrais, i.vrais > 1 ? "personnes inscrites" : "personne inscrite") + tuile(i.ceMois, "ce mois-ci") + "</div>" +
      liste("Nouveaux inscrits par mois", i.mois.map(function (x) { var m = x[0].split("-"); return [MOIS[m[1] - 1] + " " + m[0], x[1]]; })) +
      "<p>Non comptés : " + nb(i.anonymes) + " visiteurs anonymes et " + nb(i.essais) + " comptes d’essai." + (i.partiel ? " Attention : liste trop longue, total incomplet." : "") + "</p>";
    return h + surprise(d.gestes) + whazupeurs(d.gestes) + revenus(d.retours) + gestes(d.gestes) + '<p>Relevé à ' + new Date(d.le).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) + ". Les visites sont une estimation de Cloudflare.</p>";
  }

  var fen, tour = 0;
  function charger() {
    var z = fen.querySelector(".mc-z"), moi = ++tour, u = typeof auth !== "undefined" && auth.currentUser;
    z.innerHTML = '<p role="status">Chargement…</p>';
    function fin(h) { if (moi === tour) z.innerHTML = h; }
    if (!u) return fin('<p class="mc-e">Connecte-toi d’abord à ton compte.</p>');
    var stop = typeof AbortController === "function" ? new AbortController() : null, minuterie = setTimeout(function () { if (stop) stop.abort(); }, 20000);
    u.getIdToken().then(function (t) { return fetch(ADRESSE, { headers: { Authorization: "Bearer " + t }, signal: stop ? stop.signal : undefined }); })
      .then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error(d.erreur || "refusé"); fin(corps(d)); }); })
      .catch(function (e) { fin('<p class="mc-e">' + (/^(Réservé|Vérification)/.test(e.message) ? esc(e.message) : "Impossible de lire les chiffres : pas de connexion, ou programme pas encore installé dans Cloudflare.") + "</p>"); })
      .then(function () { clearTimeout(minuterie); });
  }
  function fermer() { fen.classList.add("hidden"); tour++; }
  function ouvrir() {
    if (!fen) {
      var st = document.createElement("style");
      st.textContent = "#mes-chiffres .mc-g{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:8px 0}#mes-chiffres .mc-t{background:#F5F6FA;border-radius:14px;padding:12px;text-align:center}#mes-chiffres .mc-t b{display:block;font-size:26px;color:#0b0d21}#mes-chiffres .mc-t span{font-size:13px;color:#5b6075}#mes-chiffres h2{margin:18px 0 4px;font-size:20px}#mes-chiffres h3{margin:16px 0 4px;font-size:15px}#mes-chiffres ul{list-style:none;margin:0;padding:0}#mes-chiffres li{display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-top:1px solid #e0e0e0;font-size:14px}#mes-chiffres li span{overflow-wrap:anywhere}#mes-chiffres p{font-size:13px;color:#5b6075;margin:8px 0}#mes-chiffres .mc-e{color:#B3261E}";
      document.head.appendChild(st);
      fen = document.createElement("div"); fen.id = "mes-chiffres"; fen.className = "modal hidden"; fen.setAttribute("role", "dialog"); fen.setAttribute("aria-label", "Mes chiffres");
      fen.innerHTML = '<div class="modal-content"><button type="button" class="modal-close" aria-label="Fermer">✕</button><h2 style="margin-top:0">📊 Mes chiffres</h2><div class="mc-z"></div><button type="button" class="btn-outline btn-block mc-a" style="min-height:44px">Actualiser</button></div>';
      document.body.appendChild(fen);
      fen.onclick = function (e) { if (e.target === fen || e.target.closest(".modal-close")) fermer(); else if (e.target.closest(".mc-a")) charger(); };
    }
    var c = document.getElementById("account-modal"); if (c) c.classList.add("hidden");
    fen.classList.remove("hidden"); charger();
  }

  // le bouton suit « Mes validations » : visible seulement quand celui-ci l'est (compte de l'administrateur)
  function bouton() {
    var v = document.getElementById("btn-mes-validations"), b = document.getElementById("btn-mes-chiffres"); if (!v) return;
    if (!b) { b = document.createElement("button"); b.type = "button"; b.id = "btn-mes-chiffres"; b.style.cssText = "margin-bottom:8px;"; b.textContent = "📊 Mes chiffres"; b.onclick = ouvrir; v.after(b); }
    b.className = v.className;
  }
  var base = renderAccountState;
  renderAccountState = function (u) {   // eslint-disable-line no-global-assign
    var r = base.apply(this, arguments);
    try { bouton(); if (!u || u.isAnonymous) { var b = document.getElementById("btn-mes-chiffres"); if (b) b.classList.add("hidden"); if (fen) { fermer(); fen.querySelector(".mc-z").innerHTML = ""; } } } catch (e) {}
    return r;
  };
  try { bouton(); } catch (e) {}
})();
