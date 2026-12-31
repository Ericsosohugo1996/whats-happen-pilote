// ---- « Tu as un bar ? » : le patron inscrit SON BAR (fiche permanente), en plus de ses soirées (bars-publish.js) ----
// - icône « Tu as un bar ? » en bas de l'accueil et dans « Mon compte » ; lien direct à envoyer : whazup.fr/#inscrire-bar
// - la demande suit le même circuit que les soirées des bars (collection communityEvents, statut "pending") : elle arrive dans
//   « Modération » et n'est visible qu'après validation. Aucune règle Firebase, aucun cookie, aucune mesure en plus.
// - l'enregistrement garde exactement le format des soirées ; c'est son identifiant (community-lieu-bar-…) qui dit « ceci est un lieu ».
// Le bouton « Vous gérez un bar, un lieu ou une association ? » de « Mon compte » passe aussi par ici : ses demandes partaient dans une
// collection (place_requests) que personne ne lisait. Un lieu à visiter a le même bulletin (community-lieu-visite-…, rubrique « À voir »).
// Réutilise la page et les styles de bars-publish.js (à placer APRÈS lui). POUR ANNULER : retirer sa ligne dans index.html.
(function () {
  "use strict";
  var LIEN = "https://whazup.fr/#inscrire-bar";
  var STYLES = [["cocktail", "🍸", "Bar à cocktails"], ["vin", "🍷", "Bar à vins"], ["biere", "🍺", "Bières / pub"], ["cafe", "☕", "Café, bistrot"], ["resto", "🍽️", "Bar-restaurant"], ["rooftop", "🌆", "Rooftop"],
    ["dansant", "💃", "Bar dansant"], ["live", "🎵", "Musique live"], ["jeux", "🎮", "Bar à jeux"]];
  // les deux bulletins : même page, même circuit, mots différents
  var MODES = {
    bar: { pre: "community-lieu-bar-", cat: "Bar", scene: "bar", tete: "✓ Fiche proposée par le bar · ", styles: STYLES, h: "Inscrire mon bar", nom: "Nom du bar", exNom: "Ex. Le Comptoir des Amis", quoi: "Style",
      sympa: "Ce qui rend ton bar sympa", exSympa: "L’ambiance, la spécialité de la maison, la terrasse…", exH: "Ex. mardi à samedi, 18 h - 2 h", exWeb: "Ex. @lecomptoir", photo: "Une photo du bar (facultatif)", contact: "E-mail ou Instagram du bar",
      gere: "gérer ce bar (ou avoir l’accord du patron)", bouton: "Envoyer mon bar", ok: "Ton bar est envoyé !", suite: '<button type="button" class="wb-cta" data-wb="form">Publier une soirée dans mon bar</button>' },
    visite: { pre: "community-lieu-visite-", cat: "À voir", scene: "expo", tete: "✓ Fiche proposée par le lieu · ", h: "Inscrire mon lieu", nom: "Nom du lieu", exNom: "Ex. La Galerie du Port", quoi: "Type de lieu",
      styles: [["musee", "🏛️", "Musée"], ["galerie", "🖼️", "Galerie, atelier d’artiste"], ["monument", "🏰", "Monument, patrimoine"], ["jardin", "🌳", "Jardin, parc"], ["animaux", "🐾", "Ferme, parc animalier"], ["loisirs", "🎡", "Lieu de loisirs"], ["autre", "📍", "Autre lieu à visiter"]],
      sympa: "Ce qu’on y découvre", exSympa: "Les collections, l’histoire du lieu, les activités…", exH: "Ex. mercredi à dimanche, 10 h - 18 h", exWeb: "Ex. www.monlieu.fr", photo: "Une photo du lieu (facultatif)", contact: "E-mail ou Instagram du lieu",
      gere: "gérer ce lieu (ou avoir l’accord de son responsable)", bouton: "Envoyer mon lieu", ok: "Ton lieu est envoyé !", suite: '<button type="button" class="wb-cta" data-wi="evenement">Annoncer un événement dans mon lieu</button>' }
  }, M = MODES.bar;

  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function cle(t) { return String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/^(le|la|les|l|bar|cafe|musee)[\s'’]+/, "").replace(/[^a-z0-9]+/g, ""); }

  // ---------- 1) une fiche validée devient un lieu de la rubrique « Bar » ----------
  function enLieu(e) {
    var id = String(e && e.id || ""), m = id.indexOf(MODES.bar.pre) === 0 ? MODES.bar : id.indexOf(MODES.visite.pre) === 0 ? MODES.visite : null;
    if (!m || e.__wzBar) return false;
    e.__wzBar = 1; e.isPlace = true; e.category = m.cat; e.scene = m.scene; e.date = null; e.time = "";
    ["title", "place", "description", "price"].forEach(function (k) { if (e[k]) e[k] = String(e[k]).replace(/</g, "‹").replace(/>/g, "›"); });   // jamais de code dans un texte envoyé par le public
    var d = e.description || "";
    if (m === MODES.bar) STYLES.forEach(function (s) { if (d.indexOf(m.tete + s[2]) === 0) e.style = s[0]; });
    return true;
  }
  if (typeof allEvents === "function") {
    var baseAll = allEvents;
    allEvents = function () {   // eslint-disable-line no-global-assign
      var all = baseAll.apply(this, arguments);
      try {
        var B = ((typeof state !== "undefined" && state.communityEvents) || []).filter(function (e) { enLieu(e); return e && e.__wzBar; });
        if (!B.length) return all;
        // le même lieu déjà connu (OpenStreetMap, offices de tourisme), à moins de 300 m : on garde la fiche du patron
        var noms = {}; B.forEach(function (b) { (noms[cle(b.title)] = noms[cle(b.title)] || []).push(b); });
        return all.filter(function (e) {
          if (e.__wzBar || !e.isPlace || (e.category !== "Bar" && e.category !== "À voir")) return true;
          var l = noms[cle(e.title)];
          return !l || !l.some(function (b) { return b.category === e.category && haversineKm(b.lat, b.lng, e.lat, e.lng) < 0.3; });
        });
      } catch (x) { return all; }
    };
  }

  // rubrique « Bar » : la liste montre d'abord 30 fiches et une grande ville a des milliers de bars. Les bars inscrits par leur patron
  // passent donc devant (du plus proche au plus loin), après les vraies sorties. Tri « Mieux notés » : inchangé.
  function devant(l) {
    try {
      var C = state.selectedCategories; if (!(C.has("Bar") && !(typeof __barSortMode !== "undefined" && __barSortMode !== "distance")) && !C.has("À voir") || !l.some(function (e) { return e.__wzBar; })) return l;
      var a = [], b = [], c = [];
      l.forEach(function (e) { (e.__wzBar ? b : e.isPlace ? c : a).push(e); });
      return a.concat(b, c);
    } catch (x) { return l; }
  }
  function brancher() {
    var f = window.__wzSortiesAvant; if (typeof f !== "function" || f.__wzBar) return;
    window.__wzSortiesAvant = function (l) { return devant(f.apply(this, arguments)); }; window.__wzSortiesAvant.__wzBar = true;
  }
  brancher(); window.addEventListener("load", brancher);

  // ---------- 2) le bulletin d'inscription ----------
  var TOP = '<div class="wb-top"><button type="button" class="wb-back" data-wb="close">← Retour</button></div>', photo = null, essai = "";
  function page() { window.__wzBarsOpen(); return document.getElementById("wz-bars"); }   // ouvre la page « Pour les bars », dont on remplace le contenu
  function bulletin(mode) {
    M = MODES[mode] || MODES.bar;
    var r = page(); photo = null; essai = "";
    r.innerHTML = '<div class="wb-in">' + TOP + '<h1 class="wb-ft">' + M.h + '</h1><div class="wb-fs">Gratuit, 2 minutes. Ta fiche reste sur Whazup toute l’année.</div>' +
      '<form id="wi-form" novalidate>' +
      '<label class="wb-l" for="wi-bar">' + M.nom + '</label><input id="wi-bar" name="bar" placeholder="' + M.exNom + '" maxlength="80" autocomplete="organization">' +
      '<label class="wb-l">' + M.quoi + '</label><div class="wb-chips">' + M.styles.map(function (s, i) { return '<button type="button" class="wb-chip' + (i ? "" : " on") + '" data-style="' + s[0] + '">' + s[1] + " " + s[2] + "</button>"; }).join("") + "</div>" +
      '<label class="wb-l" for="wi-rue">Numéro et rue</label><input id="wi-rue" name="rue" placeholder="Ex. 12 rue Oberkampf" maxlength="110" autocomplete="address-line1">' +
      '<div class="wb-two"><div><label class="wb-l" for="wi-cp">Code postal</label><input id="wi-cp" name="cp" inputmode="numeric" placeholder="75011" maxlength="5" autocomplete="postal-code"></div>' +
      '<div><label class="wb-l" for="wi-ville">Ville</label><input id="wi-ville" name="ville" placeholder="Paris" maxlength="60" autocomplete="address-level2"></div></div>' +
      '<label class="wb-l" for="wi-desc">' + M.sympa + '</label><textarea id="wi-desc" name="desc" rows="3" maxlength="400" placeholder="' + M.exSympa + '"></textarea>' +
      '<label class="wb-l" for="wi-h">Jours et horaires</label><input id="wi-h" name="heures" placeholder="' + M.exH + '" maxlength="120">' +
      '<label class="wb-l" for="wi-web">Site ou Instagram (facultatif)</label><input id="wi-web" name="web" placeholder="' + M.exWeb + '" maxlength="120">' +
      '<label class="wb-l" for="wi-photo">' + M.photo + '</label><input type="file" id="wi-photo" accept="image/*" style="padding:9px 10px"><div class="wb-prev" id="wi-prev"></div>' +
      '<label class="wb-l" for="wi-contact">' + M.contact + '</label><input id="wi-contact" name="contact" placeholder="Pour te répondre" maxlength="100">' +
      '<div class="wb-note">Le contact n’est pas affiché sur la fiche ; mets un contact professionnel. En envoyant, tu confirmes ' + M.gere + ' et avoir les droits sur la photo. La fiche est vérifiée avant d’apparaître.</div>' +
      '<div class="wb-err" id="wi-err" role="alert"></div></form></div><button type="button" class="wb-cta" data-wi="envoyer">' + M.bouton + '</button>';
    r.scrollTop = 0;
    r.querySelector("#wi-photo").addEventListener("change", function () {
      photo = this.files[0] || null; var u = photo ? URL.createObjectURL(photo) : "";
      r.querySelector("#wi-prev").innerHTML = u ? '<img alt="" src="' + u + '">' : "";
    });
  }
  function erreur(m) { var e = document.getElementById("wi-err"); if (e) { e.textContent = m; e.style.display = "block"; e.scrollIntoView({ block: "center" }); } }

  async function situer(q) {   // même service que pour les soirées des bars
    try {
      var r = await fetch("https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=fr,gp,mq,gf,re,yt&q=" + encodeURIComponent(q), { headers: { "Accept-Language": "fr" } }), d = await r.json();
      return d && d[0] ? { lat: parseFloat(d[0].lat), lng: parseFloat(d[0].lon) } : null;
    } catch (e) { return null; }
  }
  function villeProche(p) {
    var best = "", bd = 1e9;
    Object.keys(CITIES).forEach(function (k) { var c = CITIES[k], d = haversineKm(p.lat, p.lng, c.lat, c.lng); if (d < bd) { bd = d; best = k; } });
    return best;
  }

  async function envoyer(btn) {
    var f = document.getElementById("wi-form"); if (!f) return;
    var v = function (n) { return String(f.elements[n].value || "").replace(/\s+/g, " ").trim(); };
    var bar = v("bar"), rue = v("rue"), cp = v("cp"), ville = v("ville"), desc = v("desc"), heures = v("heures"), web = v("web"), contact = v("contact");
    if (!bar || !rue || !ville || !desc || !contact) return erreur("Il manque une information : nom, rue, ville, présentation et contact sont nécessaires.");
    if (!/^\d{5}$/.test(cp)) return erreur("Le code postal doit avoir 5 chiffres.");
    var user = typeof auth !== "undefined" && auth.currentUser;
    if (!user) return erreur("Un instant, la connexion n’est pas encore prête. Réessaie dans quelques secondes.");
    btn.disabled = true; btn.textContent = "Envoi…";
    var fini = function (m) { btn.disabled = false; btn.textContent = M.bouton; erreur(m); };
    try {
      var adresse = rue + ", " + cp + " " + ville, pos = await situer(adresse);
      if (!pos) {   // jamais un bar placé au hasard : on fait d'abord vérifier l'adresse, puis on le place au centre de sa commune
        if (essai !== adresse) { essai = adresse; return fini("Adresse introuvable. Vérifie la rue et le code postal. Si tout est juste, touche encore « " + M.bouton + " »."); }
        pos = await situer(cp + " " + ville);
        if (!pos) return fini("Ville introuvable. Vérifie le code postal et la ville.");
      }
      var id = M.pre + Date.now(), url = "", rate = false;
      if (photo) {
        try { url = await window.__wzPhotoFiche.reduire(photo); }   // gardée dans la fiche en attente, voir publier-evenement.js
        catch (e) { rate = true; console.error("Photo illisible :", e); }
      }
      var s = M.styles.filter(function (x) { var on = f.querySelector(".wb-chip.on"); return on && x[0] === on.getAttribute("data-style"); })[0] || M.styles[0], n = new Date();
      var fiche = {
        id: id, city: villeProche(pos), category: "Soirée", scene: "village", title: bar, isPlace: false,
        date: n.getFullYear() + "-" + ("0" + (n.getMonth() + 1)).slice(-2) + "-" + ("0" + n.getDate()).slice(-2), time: "20:00",
        place: bar + ", " + adresse, lat: pos.lat, lng: pos.lng, price: "Voir sur place", thumb: "alt", photo: null,
        description: M.tete + s[2] + "\n" + desc + (heures ? "\n🕒 " + heures : "") + (web ? "\n🔗 " + web : ""),
        status: "pending", authorId: user.uid, authorEmail: user.email || contact, createdAt: Date.now()
      };
      if (url) fiche.photoAttente = url;
      if (user.email && user.email !== contact) fiche.authorEmail = contact;
      await db.collection("communityEvents").doc(id).set(fiche);
      page().innerHTML = '<div class="wb-in">' + TOP + '<div class="wb-ok"><div class="wb-big">🎉</div><h3>' + M.ok + '</h3><p style="color:#6B7280;font-size:14px;line-height:1.5">Sa fiche sera visible sur Whazup après vérification.' +
        (rate ? "<br>La photo n’a pas pu partir : tu pourras nous l’envoyer plus tard." : "") + "</p></div></div>" + M.suite;
    } catch (e) { console.error(e); fini("L’envoi a échoué. Réessaie dans un instant."); }
  }

  // envoyer le bulletin à un patron : partage du téléphone, sinon lien copié
  function partager(b) {
    var t = "Inscris ton bar gratuitement sur Whazup :";
    if (navigator.share) { navigator.share({ title: "Inscris ton bar sur Whazup", text: t, url: LIEN }).catch(function () {}); return; }
    (navigator.clipboard ? navigator.clipboard.writeText(t + " " + LIEN) : Promise.reject()).then(function () { b.textContent = "✓ Lien copié, colle-le dans ton message"; }).catch(function () { b.textContent = LIEN; });
  }

  // ---------- 3) la page « Pour les bars » : deux boutons, et l'envoi du bulletin ----------
  function completer() {
    var r = document.getElementById("wz-bars"), c = r && r.querySelector('.wb-hero') && r.querySelector('.wb-cta[data-wb="form"]');
    if (!c || r.querySelector("[data-wi]")) return;
    var d = document.createElement("div");
    d.innerHTML = '<button type="button" class="wz-bars-link" data-wi="soiree">🎤 Publier une soirée (quiz, concert, DJ…) →</button><button type="button" class="wz-bars-link" data-wi="partager">📤 Envoyer le bulletin à un patron de bar</button>';
    var h = r.querySelector(".wb-hero"); d.style.marginTop = "14px"; h.parentNode.insertBefore(d, h.nextSibling);
    c.setAttribute("data-wi", "bulletin"); c.removeAttribute("data-wb"); c.textContent = "Inscrire mon bar gratuitement";
    h.querySelector("h2").innerHTML = "Tu as un bar ?<br>Mets-le sur <em>Whazup</em>.";
    h.querySelector("p").textContent = "Inscris ton bar une fois : il a sa fiche toute l’année. Puis publie tes soirées quand tu veux.";
  }
  // « Vous gérez un bar, un lieu ou une association ? » : trois choix clairs
  function choix() {
    page().innerHTML = '<div class="wb-in">' + TOP + '<h1 class="wb-ft">Qu’est-ce que tu gères ?</h1><div class="wb-fs">C’est gratuit. Ta demande est vérifiée avant d’apparaître.</div>' +
      [["bulletin", "🍸", "Un bar, un café", "Une fiche toute l’année, puis tes soirées"], ["lieu", "🏛️", "Un lieu à visiter", "Musée, galerie, jardin, monument…"], ["evenement", "🎟️", "Une association, une salle", "Annonce tes concerts, fêtes, ateliers…"]]
        .map(function (c) { return '<button type="button" class="wb-ben wi-choix" data-wi="' + c[0] + '"><span class="wb-ic" aria-hidden="true">' + c[1] + "</span><span><b>" + c[2] + "</b><small>" + c[3] + "</small></span></button>"; }).join("") + "</div>";
  }
  function fermer() { var m = document.getElementById("account-modal"); if (m) m.classList.add("hidden"); }
  var ouvrir = window.__wzBarsOpen;
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-wi],.wz-bars-link,.wz-bars-band,#propose-place-btn"); if (!t) return;
    var a = t.id === "propose-place-btn" ? "choix" : t.getAttribute("data-wi");
    if (!a) { setTimeout(completer, 0); return; }
    e.preventDefault(); e.stopImmediatePropagation();
    if (a === "ouvrir") { fermer(); ouvrir(); completer(); }
    else if (a === "choix") { fermer(); choix(); }
    else if (a === "bulletin") bulletin("bar");
    else if (a === "lieu") bulletin("visite");
    else if (a === "evenement") { var q = document.querySelector('#wz-bars [data-wb="close"]'); if (q) q.click(); showView("publish"); window.scrollTo(0, 0); }
    else if (a === "envoyer") envoyer(t);
    else if (a === "partager") partager(t);
    else if (a === "soiree") { var x = document.createElement("i"); x.setAttribute("data-wb", "form"); document.getElementById("wz-bars").appendChild(x); x.click(); }
  }, true);
  function adresse() { if (location.hash === "#inscrire-bar") bulletin("bar"); else if (location.hash === "#inscrire-lieu") bulletin("visite"); else if (location.hash === "#bars") setTimeout(completer, 0); }
  window.addEventListener("hashchange", adresse);
  // « Retour » : l'adresse redevient normale (bars-publish.js ne connaît que #bars)
  document.addEventListener("click", function (e) { if (/^#inscrire-(bar|lieu)$/.test(location.hash) && e.target.closest && e.target.closest('[data-wb="close"]')) { try { history.replaceState(null, "", location.pathname + location.search); } catch (x) {} } });

  // ---------- 4) l'icône ----------
  function icone(id) {
    var b = document.createElement("button"); b.type = "button"; b.id = id; b.className = "wi-ico"; b.setAttribute("data-wi", "ouvrir");
    b.innerHTML = '<span class="wi-rond" aria-hidden="true"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3h14l-7 9Z"/><path d="M12 12v8M8 21h8"/></svg></span><span><b>Tu as un bar ?</b><small>Inscris-le gratuitement sur Whazup</small></span><span class="wi-go" aria-hidden="true">→</span>';
    return b;
  }
  function poser() {
    if (!document.getElementById("wi-css")) {
      var st = document.createElement("style"); st.id = "wi-css";
      st.textContent = ".wi-ico{display:flex;align-items:center;gap:14px;width:100%;box-sizing:border-box;padding:14px 16px;border:1px solid #E3E2EE;border-radius:18px;background:#fff;color:#0B0D24;text-align:left;font-family:inherit;cursor:pointer}" +
        ".wi-rond{width:48px;height:48px;flex:0 0 auto;border-radius:50%;display:flex;align-items:center;justify-content:center;background:#0B0D24;color:#FF8A5B}.wi-ico b{display:block;font-size:17px}.wi-ico small{display:block;font-size:14px;color:#5A5C7A;margin-top:2px}.wi-go{margin-left:auto;font-size:20px;color:#C2371E}" +
        "html body.wz-v2.nv.nv #view-discover > #wi-accueil{order:21!important;margin-top:40px!important}html body.nv.wz-nocity #view-discover > #wi-accueil{order:98!important}body.wz-nocity #view-discover > #wi-accueil{width:calc(100% - 64px)!important;max-width:460px;margin-left:auto!important;margin-right:auto!important}#wi-compte{margin-bottom:12px}#wz-bars .wi-choix{width:100%;border:1px solid transparent;text-align:left;font-family:inherit;color:inherit;cursor:pointer;padding:18px 14px}";
      document.head.appendChild(st);
    }
    var h = document.getElementById("view-discover"), c = document.getElementById("propose-place-block");
    if (h && !document.getElementById("wi-accueil")) h.appendChild(icone("wi-accueil"));
    if (c && !document.getElementById("wi-compte")) c.insertBefore(icone("wi-compte"), c.firstChild);
  }
  function demarrer() { poser(); setTimeout(adresse, 350); }   // après checkHash() de bars-publish.js
  if (document.readyState === "complete") setTimeout(demarrer, 300); else window.addEventListener("load", function () { setTimeout(demarrer, 300); });
})();
