// whazupeurs-moderation.js — l'espace de modération des Whazupeurs, chargé seulement quand on l'ouvre (déc. 2026).
//  - « Mon compte », « Modération », « Les Whazupeurs ». Quatre listes : à vérifier, en attente, validées, refusées. Aucune décision n'est automatique.
//  - valider demande une source ; mettre en attente, refuser ou retirer demande un motif et un message, que l'auteur lit dans « Mes propositions ».
//  - la fiche publique ne garde ni email, ni photo en attente, ni message : l'email, la source et l'historique vont dans communityContacts (administrateur seulement).
//  - sur la version d'essai : des exemples en mémoire, rien n'est lu ni écrit dans la base.
(function () {
  "use strict";
  if (window.__wzpModeration) return;
  var O = window.__wzpOutils, esc = O.esc, net = O.net, EFFACE = {};
  var LISTES = [["recue", "À vérifier"], ["attente", "En attente"], ["validee", "Validées"], ["refusee", "Refusées"]];
  var ATTENTE = [["La date ou l’heure", "Il nous manque la date ou l’heure exacte. Peux-tu nous la donner, ou nous dire où la vérifier ?"], ["Le lieu ou l’adresse", "Nous n’avons pas trouvé l’adresse. Peux-tu la préciser ?"], ["Une source qui confirme", "Nous n’avons pas trouvé de confirmation. As-tu un lien, une affiche ou un contact qui l’annonce ?"],
    ["Les droits sur la photo", "Peux-tu nous dire qui a pris la photo, et si son auteur est d’accord pour qu’elle soit affichée sur Whazup ?"], ["Le lien avec l’organisateur", "Tu dis représenter l’organisateur. Peux-tu nous écrire depuis son adresse email officielle ?"]];
  var REFUS = [["Introuvable ou information fausse", "Nous n’avons pas pu confirmer cette proposition."], ["Déjà sur Whazup", "Elle est déjà sur Whazup. Merci d’y avoir pensé !"], ["Soirée privée ou adresse d’un particulier", "Whazup montre seulement ce qui est ouvert à tous, sans adresse de particulier."], ["Publicité", "Cette proposition ressemble à une publicité."],
    ["Photo sans droit, ou enfant reconnaissable", "Nous ne pouvons pas publier cette photo. Tu peux proposer la même chose sans photo."], ["Contenu illégal, haineux, violent ou sexuel", "Le contenu ne respecte pas les règles des Whazupeurs."], ["Pas de réponse après sept jours", "Nous n’avons pas eu ta réponse. Tu peux la proposer de nouveau quand tu veux."]];
  var RETRAIT = [["Annulée ou information fausse", "Elle est annulée, ou une information était fausse."], ["Demande de son auteur", "Elle a été retirée, comme tu l’as demandé."], ["Photo ou contenu contesté", "Une personne a contesté la photo ou le contenu."], ["Ne respecte pas les règles", "Elle ne respecte pas les règles des Whazupeurs."]];
  var fiches = [], contacts = {}, liste = "recue";

  // ---------- la base, ou des exemples en mémoire ----------
  function enBase() {
    var C = function () { return db.collection("communityEvents"); }, P = function () { return db.collection("communityContacts"); }, V = firebase.firestore.FieldValue;
    var brut = function (o) { var r = {}; Object.keys(o).forEach(function (k) { r[k] = o[k] === EFFACE ? V.delete() : o[k]; }); return r; };
    var photo = function (id) { return firebase.storage().ref().child("communityEvents/" + id + ".jpg"); };
    return {
      lire: function () {
        return Promise.all(["pending", "approved", "rejected"].map(function (s) { return C().where("status", "==", s).get(); }).concat(P().get())).then(function (r) {
          var c = {}; r.pop().docs.forEach(function (d) { c[d.id] = d.data(); });
          return { fiches: [].concat.apply([], r.map(function (s) { return s.docs.map(function (d) { return Object.assign({}, d.data(), { id: d.id }); }); })), contacts: c };
        });
      },
      // la fiche et sa partie privée changent ensemble, ou pas du tout ; les réponses déjà traitées partent en même temps
      ecrire: function (id, maj, prive, ligne, finies) {
        var l = db.batch(); l.update(C().doc(id), brut(maj)); l.set(P().doc(id), Object.assign({}, prive, { historique: V.arrayUnion(ligne) }), { merge: true });
        finies.forEach(function (x) { l.delete(C().doc(x)); }); return l.commit();
      },
      effacer: function (ids) { var l = db.batch(); ids.forEach(function (id) { l.delete(C().doc(id)); l.delete(P().doc(id)); }); return l.commit(); },
      envoyerPhoto: function (id, b) { var r = photo(id); return r.put(b, { contentType: "image/jpeg" }).then(function () { return r.getDownloadURL(); }); },
      effacerPhoto: function (id) { return photo(id).delete().catch(function (e) { if (e && e.code === "storage/object-not-found") return; throw e; }); }
    };
  }
  function enMemoire() {
    var F = window.__wzpExemplesModeration || [], P = {}, un = function (id) { return F.filter(function (e) { return e.id === id; })[0]; };
    F.forEach(function (e) { P[e.id] = { historique: [] }; });
    return {
      lire: function () { return Promise.resolve({ fiches: F.slice(), contacts: P }); },
      ecrire: function (id, maj, prive, ligne, finies) {
        var e = un(id); Object.keys(maj).forEach(function (k) { if (maj[k] === EFFACE) delete e[k]; else e[k] = maj[k]; });
        Object.assign(P[id], prive); P[id].historique.push(ligne); F = F.filter(function (x) { return finies.indexOf(x.id) < 0; }); return Promise.resolve();
      },
      effacer: function (ids) { F = F.filter(function (x) { return ids.indexOf(x.id) < 0; }); return Promise.resolve(); },
      envoyerPhoto: function (id, b, texte) { return Promise.resolve(texte); }, effacerPhoto: function () { return Promise.resolve(); }
    };
  }
  var essai = !!(window.__wzpExemples || []).length, B = essai ? enMemoire() : enBase();

  // ---------- décisions (sans écran) ----------
  function ligne(etat, motif, message, source) { var l = { le: Date.now(), etat: etat, motif: motif || "" }; if (message) l.message = message; if (source) l.source = source; return l; }
  function reponses(id) { return fiches.filter(function (f) { return f.demande && f.demande.pour === id && f.authorId === (une(id) || {}).authorId; }); }   // seulement celles de l'auteur : personne ne répond ni ne retire à sa place
  function une(id) { return fiches.filter(function (f) { return f.id === id && O.est(f); })[0]; }
  function photoSure(t) { return /^data:image\/(jpeg;base64,[A-Za-z0-9+\/]+=*|svg\+xml,[^"'<> ]*)$/.test(t || "") && (essai || t.indexOf("data:image/jpeg") === 0) ? t : ""; }
  // redessinée une seconde fois avant d'être publiée : la fiche a pu être fabriquée hors du formulaire
  function redessiner(t) {
    return new Promise(function (ok, ko) { var i = new Image(); i.onerror = function () { ko(new Error("photo illisible")); }; i.onload = function () { var c = document.createElement("canvas"); c.width = i.naturalWidth; c.height = i.naturalHeight; c.getContext("2d").drawImage(i, 0, 0); c.toBlob(function (b) { if (b) ok(b); else ko(new Error("photo illisible")); }, "image/jpeg", 0.86); }; i.src = t; });
  }
  function valider(id, source, corrige, avecPhoto) {
    var e = une(id), t = avecPhoto ? photoSure(e.photoAttente) : "", p = t ? redessiner(t).then(function (b) { return B.envoyerPhoto(id, b, t); }) : Promise.resolve(null);
    return p.then(function (url) {
      var maj = Object.assign({}, corrige, { status: "approved", photo: url }), prive = { source: source };
      ["authorEmail", "contact"].forEach(function (k) { if (k in e) { if (e[k]) prive[k] = e[k]; maj[k] = EFFACE; } });
      ["photoAttente", "suivi"].forEach(function (k) { if (k in e) maj[k] = EFFACE; });
      return B.ecrire(id, maj, prive, ligne("validee", "", "", source), reponses(id).map(function (f) { return f.id; }));
    });
  }
  function attendre(id, motif, message) { return B.ecrire(id, { suivi: { etat: "attente", motif: motif, message: message, le: Date.now() } }, {}, ligne("attente", motif, message), reponses(id).filter(function (f) { return f.demande.quoi === "reponse"; }).map(function (f) { return f.id; })); }
  function refuser(id, motif, message) {   // refuser, ou retirer du site ; la photo est effacée dans les deux cas
    var e = une(id), maj = { status: "rejected", photo: null, suivi: { etat: "refusee", motif: motif, message: message, le: Date.now() } }; if ("photoAttente" in e) maj.photoAttente = EFFACE;
    return B.ecrire(id, maj, {}, ligne(e.status === "approved" ? "retiree" : "refusee", motif, message), reponses(id).map(function (f) { return f.id; })).then(function () { return e.photo ? B.effacerPhoto(id) : null; });
  }
  // effacement définitif : les photos d'abord ; si l'une résiste, la fiche reste, pour ne pas perdre sa trace
  function effacer(ids) { return Promise.all(ids.map(function (id) { var e = fiches.filter(function (f) { return f.id === id; })[0]; return e && e.photo && !/^data:/.test(e.photo) ? B.effacerPhoto(id) : null; })).then(function () { return B.effacer(ids); }); }
  function duCompte(uid) { return fiches.filter(function (f) { return f.authorId === uid; }).map(function (f) { return f.id; }); }

  // ---------- contrôles ----------
  function semblables(e) {
    var l = function (f) { return fetch("data/events/" + e.city + f).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (j) { return Array.isArray(j) ? j : []; }); };
    return l(".json").then(function (a) {
      var autres = fiches.filter(function (f) { return O.est(f) && f.id !== e.id && f.status !== "rejected"; }), ici = []; try { ici = allEvents().filter(function (f) { return f.id !== e.id; }); } catch (x) {}
      return O.deja({ titre: e.title, type: e.isPlace ? "lieu" : "evenement", date: e.date }, e, a.concat(ici, autres));
    });
  }

  // ---------- écrans ----------
  var h = function (t) { return "<h2>" + t + "</h2>"; }, bouton = function (k, t, plein, id) { return '<button type="button" class="' + (plein ? "wzp-go" : "wzp-back") + '" data-wzm="' + k + '"' + (id ? ' data-id="' + esc(id) + '"' : "") + ' style="margin:10px 8px 0 0">' + t + "</button>"; };
  var jour = function (t) { return new Date(t).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); };
  function ouvrir() {
    var d = O.ecran("moderation", "Modération des Whazupeurs", '<h1>Les Whazupeurs</h1>' + (essai ? '<p class="m">Essaie les boutons : ce sont des exemples, rien n’est enregistré.</p>' : "") + '<div class="wzm" aria-live="polite"><p class="m">Un instant…</p></div>');
    return recharger().then(function () { montrer(d); }, function (e) { console.error(e); d.querySelector(".wzm").innerHTML = "<p>La base refuse la lecture ou ne répond pas. La modération est réservée au compte de l’administrateur.</p>"; });
  }
  function recharger() { return B.lire().then(function (r) { fiches = r.fiches.filter(function (f) { return f.id.indexOf(O.PRE) === 0 || essai; }); toutes = r.fiches; contacts = r.contacts; }); }
  var toutes = [];
  function montrer(d) {
    var z = d && d.querySelector(".wzm"); if (!z) return;
    var par = {}; LISTES.forEach(function (x) { par[x[0]] = []; }); fiches.filter(O.est).forEach(function (e) { par[O.etat(e)].push(e); });
    var dem = fiches.filter(function (f) { return f.demande && f.status === "pending"; }), l = par[liste].sort(function (x, y) { return liste === "recue" ? x.createdAt - y.createdAt : y.createdAt - x.createdAt; });
    var speciales = dem.map(function (f) {
      if (f.demande.quoi === "compte") { var n = toutes.filter(function (t) { return t.authorId === f.authorId && t.id !== f.id; }).length; return '<div class="wzp-c wzp-p"><b>Compte supprimé</b><p class="s" style="margin:6px 0 0">Cette personne a supprimé son compte. ' + (n ? n + (n > 1 ? " fiches restent" : " fiche reste") + " à effacer." : "Il ne reste rien à effacer.") + "</p>" + bouton("compte", n ? "Tout effacer" : "Terminé", 0, f.id) + "</div>"; }
      var e = une(f.demande.pour); if (!e || e.authorId !== f.authorId || f.demande.quoi !== "retrait") return "";
      return '<div class="wzp-c wzp-p"><b>Demande de retrait</b><small>' + esc(net(e.title, 90)) + '</small><p class="wzp-ms">' + esc(net(f.demande.texte, 600)) + "</p>" + bouton("fiche", "Ouvrir la proposition", 0, e.id) + "</div>";
    }).join("");
    z.innerHTML = speciales + '<div class="wzp-ch" style="margin:14px 0">' + LISTES.map(function (x) { return '<button type="button" class="wzp-back" data-wzm="liste" data-l="' + x[0] + '" aria-pressed="' + (x[0] === liste) + '" style="margin:0;' + (x[0] === liste ? "background:var(--ink);color:var(--bg)" : "") + '">' + x[1] + " " + par[x[0]].length + "</button>"; }).join("") + "</div>" +
      (l.length ? '<div class="wzp-c">' + l.map(function (e) { return '<button type="button" class="wzp-l" data-wzm="fiche" data-id="' + esc(e.id) + '"><span hidden></span><span><b>' + esc(net(e.title, 90)) + "</b><small>" + esc(O.quand(e)) + " · " + esc(net(e.whazupeur.commune, 60)) + (reponses(e.id).length ? "<br><b>Nouvelle réponse</b>" : "") + '</small></span><span class="wzp-f">Ouvrir →</span></button>'; }).join("") + "</div>" : "<p>Rien ici pour le moment.</p>");
  }
  function fiche(id) {
    var e = une(id); if (!e) return;
    var k = O.etat(e), w = e.whazupeur, c = contacts[id] || {}, mail = e.authorEmail || e.contact || c.authorEmail || c.contact || "", ph = photoSure(e.photoAttente) || (/^https:\/\//.test(e.photo || "") || essai ? e.photo : ""), rep = reponses(id);
    var x = function (a, b) { return "<b>" + a + "</b><span>" + b + "</span>"; }, L = function (ok, t) { return '<div class="wzp-l"><span class="wzp-n" aria-hidden="true">' + (ok ? "✓" : "!") + "</span><span>" + t + "</span></div>"; }, I = function (n, t, v, type) { return '<label class="t" for="wzp-i-m' + n + '">' + t + '</label><input id="wzp-i-m' + n + '" name="m-' + n + '" type="' + (type || "text") + '" maxlength="200" value="' + esc(v || "") + '">'; };
    var roles = { association: "une association", mairie: "une mairie ou un office", organisateur: "l’organisateur" }, aDecider = k === "recue" || k === "attente";
    var d = O.ecran("fiche", "Une proposition", '<div><span class="wzp-et ' + k + '">' + LISTES.filter(function (y) { return y[0] === k; })[0][1].replace("À vérifier", "Reçue").replace(/ées$/, "ée") + '</span></div><h1 style="margin-top:10px">' + esc(net(e.title, 90)) + "</h1>" + (essai ? O.EX() : "") + (ph ? '<img alt="Photo envoyée" src="' + esc(ph) + '" style="display:block;width:100%;border-radius:16px;margin:0 0 14px">' : "") +
      rep.map(function (f) { return '<p class="wzp-ms"><b>' + (f.demande.quoi === "retrait" ? "Demande de retrait : " : "Sa réponse : ") + "</b>" + esc(net(f.demande.texte, 600)) + "</p>"; }).join("") +
      '<div class="wzm-d">' + x(e.isPlace ? "Type" : "Quand", esc(O.quand(e))) + x("Où", esc(net(e.place, 200)) + " (" + esc(net(w.dep, 3)) + ")") + x("Prix", esc(e.price === "Voir sur place" ? "non connu" : net(e.price, 40))) + x("Description", esc(net(e.description, 700))) + x("Pseudo", esc(net(w.pseudo, 20)) + (w.citer ? "" : " (ne veut pas être cité)")) + x("Email", mail ? esc(net(mail, 120)) : essai ? "visible par toi seul" : "aucun") + x("Reçue", esc(jour(e.createdAt))) + (c.source ? x("Source", esc(net(c.source, 300))) : "") + "</div>" +
      (aDecider ? h("Contrôles") + '<div class="wzp-c">' + L(w.adresseTrouvee, w.adresseTrouvee ? "Adresse trouvée dans la commune" : "Adresse non trouvée : placée au centre de la commune") + '<div class="wzm-s">' + L(0, "Recherche de doublons…") + "</div>" + (e.isPlace || e.time ? "" : L(0, "Heure non connue")) + (/^(Voir sur place|Payant)$/.test(e.price) ? L(0, "Prix non connu") : "") + (roles[w.role] ? L(0, "Dit représenter " + roles[w.role] + " : demande une preuve") : "") + (ph ? L(0, (w.maPhoto ? "Photo prise par la personne, dit-elle." : "Photo avec l’accord écrit de l’auteur, dit la personne.") + " Regarde : enfant, visage reconnaissable, image de presse ?") : "") + "</div>" : "") +
      (aDecider || k === "refusee" ? '<details class="wzp-c" style="margin-top:14px;padding:4px 16px 14px"><summary style="cursor:pointer;padding:12px 0;font-weight:600">Corriger avant de publier</summary>' + I("title", "Titre", e.title) + (e.isPlace ? "" : I("date", "Date", e.date, "date") + I("time", "Heure", e.time, "time")) + I("place", "Lieu", e.place) + I("price", "Prix", e.price) + '<label class="t" for="wzp-i-mdescription">Description</label><textarea id="wzp-i-mdescription" name="m-description" rows="4" maxlength="700">' + esc(e.description || "") + "</textarea></details>" +
        (ph ? '<label class="wzp-k"><input type="checkbox" name="m-photo"><span>J’ai regardé la photo : je la publie aussi. Sinon, elle est effacée.</span></label>' : "") +
        '<label class="t" for="wzp-i-msource">Ta source</label><input id="wzp-i-msource" name="m-source" maxlength="300" placeholder="Un lien, une affiche, la mairie…" value="' + esc(c.source || "") + '"><p class="wzp-er" role="alert" hidden></p>' + '<button type="button" class="wzp-go" data-wzm="valider" data-id="' + esc(id) + '" style="margin-top:14px">Valider et publier</button>' : '<p class="wzp-er" role="alert" hidden></p>') +
      (aDecider ? bouton("attente", "Mettre en attente", 0, id) + bouton("refus", "Refuser", 0, id) : k === "validee" ? bouton("retirer", "Retirer du site", 0, id) : bouton("effacer", "Effacer définitivement", 0, id)) +
      h("Historique") + '<div class="wzp-c s" style="padding:12px 16px">' + [{ le: e.createdAt, etat: "recue" }].concat(c.historique || []).map(function (y) { return "<div>" + esc(jour(y.le)) + " : " + ({ recue: "reçue", attente: "en attente", validee: "validée", refusee: "refusée", retiree: "retirée du site" }[y.etat] || "") + (y.motif ? ", " + esc(net(y.motif, 80)) : "") + (y.source ? " (source : " + esc(net(y.source, 300)) + ")" : "") + "</div>"; }).join("") + '</div><p class="m s" style="margin-top:10px">L’email, la source et l’historique sont visibles par toi seul.</p>');
    if (aDecider) semblables(e).then(function (s) { return L(!s, s ? "Peut-être déjà sur Whazup : « " + esc(net(s.title, 80)) + " »" : "Rien de semblable sur Whazup"); }, function () { return L(0, "Doublons non vérifiés : cherche toi-même sur Whazup"); }).then(function (t) { var z = d.querySelector(".wzm-s"); if (z) z.innerHTML = t; });
  }
  function decision(quoi, id) {
    var e = une(id), M = quoi === "attente" ? ATTENTE : quoi === "refus" ? REFUS : RETRAIT, c = contacts[id] || {}, mail = e.authorEmail || e.contact || c.authorEmail || c.contact || "", titre = { attente: "Que manque-t-il ?", refus: "Pourquoi refuser ?", retirer: "Pourquoi retirer ?" }[quoi];
    var d = O.ecran("decision", titre, "<h1>" + titre + '</h1><p class="m">' + esc(net(e.title, 90)) + " · " + esc(net(e.whazupeur.pseudo, 20)) + '</p><fieldset><legend>Motif</legend><div class="wzp-c">' + M.map(function (x, i) { return '<label class="wzp-k"><input type="radio" name="motif" value="' + i + '"><span>' + x[0] + "</span></label>"; }).join("") + '</div></fieldset><label class="t" for="wzp-i-msg">Message, lu par son auteur dans « Mes propositions »</label><textarea id="wzp-i-msg" name="message" rows="4" maxlength="600"></textarea><p class="wzp-er" role="alert" hidden></p>' +
      '<button type="button" class="wzp-go" data-wzm="decider" data-q="' + quoi + '" data-id="' + esc(id) + '" style="margin-top:14px">' + { attente: "Mettre en attente", refus: "Refuser", retirer: "Retirer du site" }[quoi] + "</button>" + (/^[^\s@?&]+@[^\s@?&]+$/.test(mail) ? '<a class="wzp-back" data-mail="' + esc(mail) + '" href="#" style="display:inline-flex;align-items:center;margin:12px 0 0;text-decoration:none">Préparer aussi l’email</a>' : "") + (quoi === "attente" ? "" : '<p class="m s" style="margin-top:12px">La photo sera effacée.</p>'));
    var auto = "", t = d.querySelector("textarea");
    d.addEventListener("change", function (x) { if (x.target.name === "motif" && (!t.value || t.value === auto)) t.value = auto = M[+x.target.value][1]; });
    var m = d.querySelector("[data-mail]"); if (m) m.addEventListener("click", function () { m.href = "mailto:" + encodeURIComponent(mail).replace("%40", "@") + "?subject=" + encodeURIComponent("Ta proposition sur Whazup : " + net(e.title, 90)) + "&body=" + encodeURIComponent("Bonjour " + net(e.whazupeur.pseudo, 20) + ",\n\n" + t.value + "\n\nMerci,\nWhazup"); });
  }
  function deux(b, texte) { if (b.dataset.sur) return true; var avant = b.textContent; b.dataset.sur = "1"; b.textContent = texte; setTimeout(function () { if (b.isConnected && !b.disabled) { delete b.dataset.sur; b.textContent = avant; } }, 5000); return false; }
  function fini(b, travail) {   // après une décision : on revient à la liste, à jour
    var d = b.closest(".wzp"), t = b.textContent; b.disabled = true; b.textContent = "Un instant…";
    var rafraichir = function () { return recharger().then(function () { if (!essai) try { state.communityEvents = toutes.filter(function (e) { return e.status === "approved"; }); renderDiscover(); } catch (e) { console.error(e); } }); };
    return travail().then(rafraichir).then(function () { ["decision", "fiche"].forEach(function (n) { O.fermer(document.getElementById("wzp-" + n)); }); montrer(document.getElementById("wzp-moderation")); }, function (e) {
      console.error("Modération :", e); b.disabled = false; b.textContent = t; delete b.dataset.sur;
      var m = e && e.code && e.code.indexOf("storage/") === 0 ? "La photo n’a pas pu être rangée ou effacée. Vérifie l’état de la proposition avant de recommencer." : "Échec : rien n’a changé. Réessaie dans un instant.";
      if (d.querySelector(".wzp-er")) O.erreur(d, ["", m]); else b.insertAdjacentHTML("afterend", '<p class="wzp-er">' + m + "</p>");
      return rafraichir().catch(function () {});
    });
  }
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest && ev.target.closest("[data-wzm]"); if (!b) return;
    var k = b.getAttribute("data-wzm"), id = b.getAttribute("data-id"), d = b.closest(".wzp"), q = function (n) { var x = d.querySelector('[name="' + n + '"]'); return x ? net(x.value, x.maxLength > 0 ? x.maxLength : 200) : ""; };
    if (k === "liste") { liste = b.getAttribute("data-l"); montrer(d); var a = d.querySelector('[aria-pressed="true"]'); if (a) a.focus(); }
    else if (k === "fiche") fiche(id);
    else if (k === "attente" || k === "refus" || k === "retirer") decision(k, id);
    else if (k === "decider") {
      var x = b.getAttribute("data-q"), r = d.querySelector("[name=motif]:checked"), m = q("message"); if (!r) return O.erreur(d, ["", "Choisis un motif."]); if (m.length < 5) return O.erreur(d, ["message", "Écris un message pour son auteur."]);
      var motif = (x === "attente" ? ATTENTE : x === "refus" ? REFUS : RETRAIT)[+r.value][0]; fini(b, function () { return x === "attente" ? attendre(id, motif, m) : refuser(id, motif, m); });
    } else if (k === "valider") {
      var e = une(id), c = {}, bon = true; if (q("m-source").length < 3) return O.erreur(d, ["m-source", "Indique ce qui confirme cette proposition : un lien, une affiche, la mairie…"]);
      ["title", "place", "price", "description"].concat(e.isPlace ? [] : ["date", "time"]).forEach(function (n) { var v = q("m-" + n); if (v !== net(e[n], 700)) c[n] = v; if (/title|place|date/.test(n) && !v) bon = false; });
      if (!bon) return O.erreur(d, ["m-title", "Le titre, la date et le lieu ne peuvent pas être vides."]);
      if (c.title) c.title = c.title.slice(0, 90); var p = d.querySelector("[name=m-photo]"); fini(b, function () { return valider(id, q("m-source"), c, !!(p && p.checked)); });
    } else if (k === "effacer") { if (deux(b, "Sûr ? C’est définitif")) fini(b, function () { return effacer([id]); }); }
    else if (k === "compte") { if (deux(b, "Sûr ? C’est définitif")) { var f = fiches.filter(function (y) { return y.id === id; })[0]; fini(b, function () { var avant = fiches; fiches = toutes; return effacer(duCompte(f.authorId)).then(function () {}, function (y) { fiches = avant; throw y; }); }); } }
  });
  var s = document.createElement("style"); s.textContent = ".wzm-d{display:grid;grid-template-columns:96px minmax(0,1fr);gap:7px 10px;font-size:15px;margin-top:12px}.wzm-d b{font-weight:500;color:var(--muted)}.wzm-d span{overflow-wrap:anywhere}.wzm-s{border-top:1px solid var(--line)}.wzm-s+.wzp-l{border-top:1px solid var(--line)}"; document.head.appendChild(s);
  window.__wzpModeration = ouvrir;
  window.__wzpModerationOutils = { recharger: recharger, valider: valider, attendre: attendre, refuser: refuser, effacer: effacer, duCompte: duCompte, reponses: reponses, photoSure: photoSure };   // tests/whazupeurs.test.js
})();
