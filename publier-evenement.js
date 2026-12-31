// publier-evenement.js — formulaire « Publie ton événement » : petites communes, prix facultatif, lien direct (30 déc. 2026).
//  - une commune absente de la liste des villes se cherche par son nom (même liste que la recherche du site, local-areas.js) ;
//    l'événement est rangé près de sa vraie commune ; à plus de 30 km de nos villes, « loin » : même règle que tourisme-loin.js ;
//  - le prix n'est jamais deviné : case vide = « Voir sur place », que la fiche écrit « Prix à vérifier avec l'organisateur » ;
//  - https://whazup.fr/#evenement ouvre directement le formulaire (à envoyer à un ami, aussi par « Envoyer le formulaire », dans le compte et en haut de la page).
// Pour tout annuler : retirer ce fichier de plus-tard.js, et le bouton « Ta commune n'est pas dans la liste ? » d'index.html.
(function () {
  "use strict";
  var LOIN_KM = 30, choisie = null, communeActive = false;
  function $(id) { return document.getElementById(id); }

  // ---------- lu par app.js au moment de l'envoi ----------
  window.__wzPublier = {
    commune: function () { return communeActive ? choisie : null; },
    // « 5 » devient « 5 € », « 0 » devient « Gratuit » ; tout autre texte est gardé tel quel
    prix: function (texte) {
      var t = String(texte || "").replace(/\s+/g, " ").trim();
      if (!t) return "Voir sur place";
      if (/^0+(?:[.,]0+)?\s*(?:€|euros?)?$/i.test(t)) return "Gratuit";
      return /^\d+(?:[.,]\d{1,2})?$/.test(t) ? t.replace(".", ",") + " €" : t;
    },
    remettre: function () { liste(); }   // après l'envoi : le formulaire repart de la liste des villes
  };

  // ---------- photo jointe à une fiche proposée (événement, lieu, soirée d'un bar) ----------
  // Le stockage n'accepte une photo que dans le dossier de la personne connectée. Avant (31/12/2026), elle partait dans « communityEvents/ », refusé :
  // elle se perdait sans un mot. Elle est maintenant redessinée et réduite sur le téléphone (sans position GPS), gardée dans la fiche en attente
  // (« photoAttente », lue seulement par son auteur et par l'administrateur), et rangée avec les photos publiques à la validation. Même méthode que whazupeurs.js.
  var POIDS = 700000;   // une fiche fait 1 Mo au plus dans la base
  function sure(t) { return /^data:image\/jpeg;base64,[A-Za-z0-9+\/]+=*$/.test(t || "") && t.length <= POIDS ? t : ""; }
  function dessiner(i, cote) {
    var k = Math.min(1, cote / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement("canvas"); c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k);
    var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height); return c;
  }
  function charger(u) { return new Promise(function (ok, ko) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { ko(new Error("photo illisible")); }; i.src = u; }); }
  window.__wzPhotoFiche = {
    sure: sure,
    reduire: function (f) {
      if (/svg/i.test(f.type) || f.size > 30e6) return Promise.reject(new Error("photo refusée"));
      var u = URL.createObjectURL(f), fin = function () { URL.revokeObjectURL(u); };
      return charger(u).then(function (i) {
        for (var cote = 1200, q = 0.82, t = ""; cote >= 300; cote = Math.round(cote * 0.85), q = 0.75) { t = sure(dessiner(i, cote).toDataURL("image/jpeg", q)); if (t) break; }
        if (!t) throw new Error("photo illisible"); return t;
      }).then(function (t) { fin(); return t; }, function (e) { fin(); throw e; });
    },
    // à la validation : la photo est redessinée, puis rangée dans le dossier de l'administrateur connecté ; renvoie son adresse publique.
    // Même nom que dans whazupeurs-moderation.js, qui sait l'effacer.
    // la fiche n'a pas pu être validée : la photo déjà rangée ne reste pas publique
    effacer: function (id) { return firebase.storage().ref().child("souvenirs/" + firebase.auth().currentUser.uid + "/whazupeur-" + id + ".jpg").delete(); },
    ranger: function (id, t) {
      return charger(sure(t)).then(function (i) { return new Promise(function (ok, ko) { dessiner(i, 1200).toBlob(function (b) { if (b) ok(b); else ko(new Error("photo illisible")); }, "image/jpeg", 0.85); }); })
        .then(function (b) { var ref = firebase.storage().ref().child("souvenirs/" + firebase.auth().currentUser.uid + "/whazupeur-" + id + ".jpg"); return ref.put(b, { contentType: "image/jpeg" }).then(function () { return ref.getDownloadURL(); }); });
    }
  };

  // la ville Whazup la plus proche de la commune, et si elle est loin
  function rattacher(c) {
    var k = "", d = Infinity;
    Object.keys(CITIES).forEach(function (x) { var e = haversineKm(c[2], c[3], CITIES[x].lat, CITIES[x].lng); if (e < d) { d = e; k = x; } });
    return { nom: c[0], dep: c[1], lat: c[2], lng: c[3], ville: k, loin: d > LOIN_KM };
  }

  // ---------- liste des villes, ou commune cherchée par son nom ----------
  function montrer(oui) {
    var champ = $("publish-commune-input"), select = $("publish-city-select");
    communeActive = oui;
    $("publish-city-field").classList.toggle("hidden", oui); $("publish-commune-field").classList.toggle("hidden", !oui);
    select.required = !oui; champ.required = oui;
    $("publish-commune-btn").textContent = t(oui ? "Choisir dans la liste des villes" : "Ta commune n'est pas dans la liste ?");
  }
  function liste() { choisie = null; var c = $("publish-commune-input"); c.value = ""; c.setCustomValidity(""); $("publish-commune-res").innerHTML = ""; montrer(false); }
  function simple(x) { return String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[-'’\s]+/g, " ").trim(); }
  function chercher() {
    var champ = $("publish-commune-input"), res = $("publish-commune-res"), q = champ.value.trim(), C = window.__wzCommunes;
    choisie = null; champ.setCustomValidity(q ? "Touche ta commune dans la liste sous la case." : "");
    res.innerHTML = ""; if (q.length < 2 || !C) return;
    C.charger(function () {
      if (champ.value.trim() !== q || choisie) return;
      res.innerHTML = "";
      var l = C.chercher(q), cle = simple(q);
      // une ville de la liste (Lyon, Ramatuelle…) n'est pas dans les communes proposées : on la choisit d'ici aussi
      Object.keys(CITIES).filter(function (k) { return simple(CITIES[k].name).indexOf(cle) === 0; }).slice(0, 4).forEach(function (k) {
        var v = document.createElement("button"); v.type = "button"; v.className = "wz-com-b"; v.textContent = "📍 " + CITIES[k].name;
        v.onclick = function () { liste(); var s = $("publish-city-select"); s.value = k; s.dispatchEvent(new Event("change", { bubbles: true })); };
        res.appendChild(v);
      });
      if (!l.length && res.firstChild) return;
      if (!l.length) { var p = document.createElement("p"); p.className = "wz-com-off"; p.textContent = C.echec() ? "La liste des communes n'a pas pu se charger. Vérifie ta connexion et réessaie." : "Aucune commune de ce nom ici. Vérifie l'orthographe, ou regarde dans la liste des villes."; res.appendChild(p); return; }
      l.forEach(function (c) {
        var b = document.createElement("button"); b.type = "button"; b.className = "wz-com-b"; b.textContent = "📍 " + c[0] + " (" + c[1] + ")";
        b.onclick = function () { choisie = rattacher(c); champ.value = c[0] + " (" + c[1] + ")"; champ.setCustomValidity(""); res.innerHTML = ""; };
        res.appendChild(b);
      });
    });
  }

  // ---------- lien direct ----------
  function adresse() {
    if (location.hash !== "#evenement") return;
    // le visiteur vient pour le formulaire : pas d'écran d'accueil par-dessus
    try { localStorage.setItem("wz_onboarded_v1", "1"); } catch (e) {}
    ["wz-ob", "wz-intro", "splash-screen"].forEach(function (id) { var e = $(id); if (e) e.remove(); });
    try { hideBrandIntroScreen(); } catch (e) {}
    var c = $("choice-screen"); if (c) c.classList.add("hidden");
    showView("publish");
    try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
  }

  // « Envoyer le formulaire », dans le compte et en haut du formulaire (pour qui n'a pas de compte) : le menu de partage du téléphone ; sur ordinateur, message et lien copiés.
  // Le lien reste dans le texte, comme pour une sortie : voir share-event.js.
  function envoyer() {
    var texte = "Tu peux ajouter ton événement sur Whazup, c'est gratuit et sans compte :\n\nhttps://whazup.fr/#evenement";
    function copier() {
      (navigator.clipboard ? navigator.clipboard.writeText(texte) : Promise.reject()).then(function () { showShareToast("✓ Message copié, colle-le où tu veux"); })
        .catch(function () { showShareToast("Lien à envoyer : whazup.fr/#evenement"); });
    }
    if (!navigator.share) return copier();
    navigator.share({ title: "Publie ton événement sur Whazup", text: texte }).catch(function (e) { if (!e || e.name !== "AbortError") copier(); });
  }

  function installer() {
    var b = $("publish-commune-btn"), champ = $("publish-commune-input"), date = document.querySelector('#publish-form input[name="date"]');
    if (!b || !champ) return;
    b.addEventListener("click", function () { if (communeActive) liste(); else { montrer(true); champ.focus(); } });
    champ.addEventListener("input", chercher);
    ["btn-envoyer-formulaire", "publish-envoyer"].forEach(function (id) { var e = $(id); if (e) e.addEventListener("click", envoyer); });
    if (date && typeof parisIsoDate === "function") date.min = parisIsoDate(0);   // une sortie déjà passée ne s'afficherait jamais
    window.addEventListener("hashchange", adresse);
    adresse();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", installer); else installer();
})();
