// Bouton « Supprimer mon compte » dans la fenêtre « Mon compte » (exigé par l'App Store et Google Play).
// Efface les données de l'utilisateur (favoris, souvenirs + photos, amis, demandes, propositions, profil)
// puis son compte. Pour tout annuler : retirer la ligne <script src="delete-account.js"> dans index.html.
(function () {
  "use strict";

  var CSS =
    "#wz-del-open{display:block;margin:14px auto 2px;background:none;border:0;color:#9BA5C2;font:inherit;font-size:12.5px;text-decoration:underline;cursor:pointer;padding:6px 10px}" +
    "#wz-del-panel{margin-top:12px;padding:14px;border:1px solid #F1C9C2;background:#FFF5F3;border-radius:16px;font-size:13px;color:#14213D;line-height:1.45}" +
    "#wz-del-panel.hidden{display:none}" +
    "#wz-del-panel b{display:block;margin-bottom:6px;font-size:14px}" +
    "#wz-del-pass{width:100%;box-sizing:border-box;margin:10px 0 0;border:1px solid #DCE3E6;border-radius:999px;padding:10px 14px;font:inherit;font-size:13px}" +
    "#wz-del-msg{margin:10px 0 0;font-size:12.5px;color:#c0392b;min-height:1em}" +
    "#wz-del-msg.ok{color:#1d7a46}" +
    "#wz-del-go{display:block;width:100%;margin-top:12px;border:0;border-radius:999px;padding:12px;background:#c0392b;color:#fff;font:inherit;font-weight:700;font-size:14px;cursor:pointer}" +
    "#wz-del-go:disabled{opacity:.55;cursor:default}" +
    "#wz-del-cancel{display:block;width:100%;margin-top:8px;border:1px solid #DCE3E6;border-radius:999px;padding:11px;background:#fff;color:#14213D;font:inherit;font-weight:600;font-size:13.5px;cursor:pointer}";

  function $(id) { return document.getElementById(id); }

  function setMsg(text, ok) {
    var m = $("wz-del-msg");
    if (!m) return;
    m.textContent = text || "";
    m.className = ok ? "ok" : "";
  }

  // Supprime tous les documents d'une requête, par lots, sans jamais faire échouer l'ensemble.
  function delQuery(q, failures, label) {
    return q.get().then(function (snap) {
      var jobs = [];
      snap.forEach(function (d) {
        jobs.push(d.ref.delete().catch(function (e) { failures.push(label + " : " + (e && e.code || e)); }));
      });
      return Promise.all(jobs);
    }).catch(function (e) { failures.push(label + " (lecture) : " + (e && e.code || e)); });
  }

  function delDoc(ref, failures, label) {
    return ref.delete().catch(function (e) { failures.push(label + " : " + (e && e.code || e)); });
  }

  function reauth(user, password) {
    var providers = (user.providerData || []).map(function (p) { return p.providerId; });
    if (providers.indexOf("password") !== -1) {
      if (!password) return Promise.reject({ code: "wz/need-password" });
      var cred = firebase.auth.EmailAuthProvider.credential(user.email, password);
      return user.reauthenticateWithCredential(cred);
    }
    if (window.__wzNative && window.__wzNative.on && (providers.indexOf("apple.com") !== -1 || providers.indexOf("google.com") !== -1)) {
      return window.__wzNative.credential(providers.indexOf("apple.com") !== -1 ? "apple.com" : "google.com").then(function (c) { return user.reauthenticateWithCredential(c); });
    }
    if (providers.indexOf("google.com") !== -1) {
      return user.reauthenticateWithPopup(new firebase.auth.GoogleAuthProvider());
    }
    return Promise.resolve(); // compte anonyme : pas de ré-authentification possible
  }

  // Soirées partagées : photos de l'utilisateur supprimées ; il quitte la soirée ; s'il en était
  // l'organisateur et qu'il reste du monde, la soirée passe au membre suivant ; s'il était seul, elle disparaît.
  function delSoirees(db, storage, uid, failures) {
    return db.collection("soirees").where("members", "array-contains", uid).get().then(function (snap) {
      var chain = Promise.resolve();
      snap.forEach(function (sd) {
        chain = chain.then(function () {
          var s = sd.data(), sref = sd.ref;
          var others = (s.members || []).filter(function (m) { return m !== uid; });
          // Sa réponse (oui / peut-être / non + prénom) est effacée avant qu'il quitte l'événement.
          return sref.collection("reponses").doc(uid).delete().catch(function (e) {
            failures.push("soirée réponse : " + (e && e.code || e));
          }).then(function () { return sref.collection("photos").get(); }).then(function (ps) {
            var jobs = [];
            ps.forEach(function (pd) {
              var d = pd.data();
              if (d.ownerUid === uid || others.length === 0) {
                jobs.push(pd.ref.delete().then(function () {
                  if (d.photoUrl) return storage.refFromURL(d.photoUrl).delete().catch(function () {});
                }).catch(function (e) { failures.push("soirée photo : " + (e && e.code || e)); }));
              }
            });
            return Promise.all(jobs);
          }).then(function () {
            if (others.length === 0) return sref.delete().catch(function (e) { failures.push("soirée : " + (e && e.code || e)); });
            var upd = { members: firebase.firestore.FieldValue.arrayRemove(uid) };
            if (s.ownerUid === uid) { upd.ownerUid = others[0]; upd.ownerName = "un ami"; }
            return sref.update(upd).catch(function (e) { failures.push("soirée (départ) : " + (e && e.code || e)); });
          });
        }).catch(function (e) { failures.push("soirée (lecture) : " + (e && e.code || e)); });
      });
      return chain;
    }).catch(function (e) { failures.push("soirées (lecture) : " + (e && e.code || e)); });
  }

  // Fiches proposées pour le site (Whazupeurs, événements, bars) : la base réserve leur effacement à l'administrateur.
  // Une demande lui est envoyée avec le choix de la personne : tout effacer, ou garder ce qui est publié sans elle.
  // Si elle ne part pas, le compte est conservé.
  function propositions(db, uid) { return db.collection("communityEvents").where("authorId", "==", uid).get(); }
  function demanderRetrait(db, uid, failures) {
    return propositions(db, uid).then(function (snap) {
      if (snap.empty) return;
      var t = Date.now(), id = "community-whazupeur-demande-" + t;
      return db.collection("communityEvents").doc(id).set({ id: id, status: "pending", authorId: uid, createdAt: t, demande: { quoi: "compte", pour: "", texte: choix() } });
    }).catch(function (e) { failures.push("propositions : " + (e && e.code || e)); });
  }
  function choix() { var c = document.querySelector("[name=wz-del-choix]:checked"); return c ? c.value : ""; }
  // Rien n'est coché d'avance : un bar ne disparaît pas du site parce que la personne qui l'a inscrit n'a pas été prévenue.
  function montrerPublies(user) {
    var z = $("wz-del-publies"); if (!z) return; z.innerHTML = "";
    propositions(firebase.firestore(), user.uid).then(function (snap) {
      var l = []; snap.forEach(function (d) { var e = d.data(); if (e.status === "approved" && !e.demande) l.push(e); });
      if (!l.length) return;
      var b = document.createElement("div"), p = document.createElement("p"), o = function (v, t) { return '<label style="display:flex;gap:8px;align-items:flex-start;padding:8px 0;min-height:28px"><input type="radio" name="wz-del-choix" value="' + v + '" style="margin-top:2px"><span>' + t + "</span></label>"; };
      b.style.cssText = "margin:10px 0 0;padding:10px 12px;background:#fff;border:1px solid #DCE3E6;border-radius:12px";
      p.style.margin = "0 0 4px"; p.textContent = "Publié sur Whazup grâce à toi : " + l.slice(0, 5).map(function (e) { return "« " + String(e.title || "").slice(0, 60) + " »"; }).join(", ") + (l.length > 5 ? " et " + (l.length - 5) + " de plus" : "") + ".";
      b.appendChild(p); b.insertAdjacentHTML("beforeend", o("garder", "Laisser ces fiches sur Whazup, sans mon pseudo, mon email ni ma photo") + o("effacer", "Les retirer aussi du site"));
      z.appendChild(b);
    }).catch(function (e) { console.error("propositions :", e); });
  }

  function deleteEverything(user) {
    var db = firebase.firestore();
    var storage = firebase.storage();
    var uid = user.uid;
    var failures = [];
    var me = db.collection("users").doc(uid);

    // 1) Souvenirs : photos (Storage) puis documents
    return me.collection("souvenirs").get().then(function (snap) {
      var jobs = [];
      snap.forEach(function (d) {
        jobs.push(storage.ref().child("souvenirs/" + uid + "/" + d.id + ".jpg").delete().catch(function () {}));
        jobs.push(d.ref.delete().catch(function (e) { failures.push("souvenirs : " + (e && e.code || e)); }));
      });
      return Promise.all(jobs);
    }).catch(function (e) { failures.push("souvenirs (lecture) : " + (e && e.code || e)); })
      // 1b) Photo choisie pour le haut du carnet : son adresse est dans le compte (le stockage refuse de lister un dossier)
      .then(function () {
        return me.get().then(function (d) {
          var c = d.exists && d.data().carnetPhoto;
          if (c && c.url) return storage.refFromURL(c.url).delete().catch(function (e) {
            if (!e || e.code !== "storage/object-not-found") failures.push("photo du carnet : " + (e && e.code || e));
          });
        }).catch(function (e) { failures.push("compte (lecture) : " + (e && e.code || e)); });
      })
      // 2) Sous-collection « interests » de l'utilisateur
      .then(function () { return delQuery(me.collection("interests"), failures, "interests"); })
      // 3) Partages, amis, demandes, propositions
      .then(function () { return delQuery(db.collection("sharedPhotos").where("ownerUid", "==", uid), failures, "sharedPhotos"); })
      .then(function () { return delQuery(db.collection("friendships").where("members", "array-contains", uid), failures, "friendships"); })
      .then(function () { return delQuery(db.collection("friendRequests").where("fromUid", "==", uid), failures, "friendRequests(envoyées)"); })
      .then(function () { return delQuery(db.collection("friendRequests").where("toUid", "==", uid), failures, "friendRequests(reçues)"); })
      .then(function () { return delQuery(db.collection("pendingFriendInvites").where("fromUid", "==", uid), failures, "pendingFriendInvites"); })
      .then(function () { return delQuery(db.collection("outingProposals").where("fromUid", "==", uid), failures, "outingProposals"); })
      .then(function () { return delSoirees(db, storage, uid, failures); })
      .then(function () { return demanderRetrait(db, uid, failures); })
      // 4) Profils puis document principal
      .then(function () { return delDoc(db.collection("publicProfiles").doc(uid), failures, "publicProfiles"); })
      .then(function () {   // absente si le compte n'est jamais repassé depuis sa création : ce n'est pas un échec
        if (!user.email || !window.__wzEmpreinteEmail) return;
        return db.collection("emailIndex").doc(window.__wzEmpreinteEmail(user.email)).delete().catch(function (e) { console.error("emailIndex :", e); });
      })
      .then(function () { return delDoc(db.collection("profilePhotos").doc(uid), failures, "profilePhotos"); })
      .then(function () { return delDoc(me, failures, "users"); })
      .then(function () { return failures; });
  }

  function run() {
    var user = firebase.auth().currentUser;
    if (!user) { setMsg("Tu n'es pas connecté."); return; }
    if (document.querySelector("[name=wz-del-choix]") && !choix()) { setMsg("Choisis ce que deviennent tes fiches publiées."); return; }
    var go = $("wz-del-go");
    var passEl = $("wz-del-pass");
    var password = passEl ? passEl.value : "";
    go.disabled = true;
    setMsg("Vérification…");
    reauth(user, password).then(function () {
      setMsg("Suppression en cours, ne ferme pas la page…");
      return deleteEverything(user);
    }).then(function (failures) {
      if (failures && failures.length) {
        // On n'efface pas le compte si une donnée n'a pas pu être supprimée : on prévient plutôt.
        console.error("Suppression incomplète :", failures);
        setMsg("Certaines données n'ont pas pu être effacées. Ton compte est conservé : écris-nous à whazup.contact@gmail.com et nous terminerons la suppression.");
        go.disabled = false;
        return null;
      }
      return firebase.auth().currentUser.delete().then(function () {
        setMsg("Ton compte et tes données ont été supprimés.", true);
        try {   // restent : « Ne pas me compter », et sur la version d'essai le choix de la base de test
          var garde = ["wz_pas_compter", "wz_base"].map(function (k) { return [k, localStorage.getItem(k)]; }); localStorage.clear();
          garde.forEach(function (x) { if (x[1]) localStorage.setItem(x[0], x[1]); });
        } catch (e) {}
        setTimeout(function () { location.reload(); }, 1800);
      });
    }).catch(function (e) {
      go.disabled = false;
      var c = e && e.code;
      if (c === "wz/need-password") setMsg("Saisis ton mot de passe pour confirmer.");
      else if (c === "auth/wrong-password" || c === "auth/invalid-credential" || c === "auth/invalid-login-credentials") setMsg("Mot de passe incorrect.");
      else if (c === "auth/popup-closed-by-user" || c === "auth/cancelled-popup-request") setMsg("Confirmation annulée.");
      else if (c === "auth/requires-recent-login") setMsg("Par sécurité, déconnecte-toi, reconnecte-toi, puis recommence.");
      else { console.error(e); setMsg("La suppression a échoué. Réessaie, ou écris-nous à whazup.contact@gmail.com."); }
    });
  }

  function build() {
    var logout = $("btn-account-logout");
    if (!logout || $("wz-del-open")) return !!$("wz-del-open");
    if (!$("wz-del-css")) {
      var st = document.createElement("style");
      st.id = "wz-del-css";
      st.textContent = CSS;
      document.head.appendChild(st);
    }
    var open = document.createElement("button");
    open.type = "button";
    open.id = "wz-del-open";
    open.textContent = "Supprimer mon compte";

    var panel = document.createElement("div");
    panel.id = "wz-del-panel";
    panel.className = "hidden";
    panel.innerHTML =
      "<b>Supprimer définitivement ton compte ?</b>" +
      "Tes favoris, souvenirs (photos comprises), photos de soirées partagées, amis et demandes seront effacés. Cette action est irréversible. Tes propositions pour le site sont ensuite effacées par Whazup, au plus tard sous un mois, sauf ce que tu choisis de laisser. Pour la lettre d’information, utilise le lien de désinscription en bas de l’email." +
      '<div id="wz-del-publies"></div>' +
      '<input type="password" id="wz-del-pass" placeholder="Ton mot de passe" autocomplete="current-password" style="display:none">' +
      '<div id="wz-del-msg" role="status"></div>' +
      '<button type="button" id="wz-del-go">Supprimer mon compte</button>' +
      '<button type="button" id="wz-del-cancel">Annuler</button>';

    logout.insertAdjacentElement("afterend", open);
    open.insertAdjacentElement("afterend", panel);

    open.onclick = function () {
      var user = firebase.auth().currentUser;
      var isPwd = user && (user.providerData || []).some(function (p) { return p.providerId === "password"; });
      $("wz-del-pass").style.display = isPwd ? "block" : "none";
      $("wz-del-pass").value = "";
      setMsg("");
      $("wz-del-go").disabled = false;
      if (user) montrerPublies(user);
      panel.classList.remove("hidden");
      open.style.display = "none";
    };
    $("wz-del-cancel").onclick = function () {
      panel.classList.add("hidden");
      open.style.display = "block";
      setMsg("");
    };
    $("wz-del-go").onclick = run;
    return true;
  }

  function init() {
    try {
      if (build()) return;
      var tries = 0;
      var t = setInterval(function () {
        tries++;
        if (build() || tries > 40) clearInterval(t);
      }, 500);
    } catch (e) { console.error("delete-account.js", e); }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
