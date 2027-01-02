// souvenirs.js — Carnet de souvenirs Whazup
(function () {
  "use strict";

  const storage = firebase.storage();

  function souvenirsCollection() {
    const user = auth.currentUser;
    if (!user) return null;
    return db.collection("users").doc(user.uid).collection("souvenirs");
  }

  function uid4() {
    return Math.random().toString(36).slice(2, 10);
  }

  // ---- détecte automatiquement le lieu où l'on se trouve (bar, salle, événement à proximité) ----
  // ---- ville la plus proche de coordonnées données ----
  function nearestCityForCoords(lat, lng) {
    let closest = null;
    let closestDist = Infinity;
    Object.keys(CITIES).forEach(function (key) {
      const c = CITIES[key];
      const d = haversineKm(lat, lng, c.lat, c.lng);
      if (d < closestDist) { closestDist = d; closest = key; }
    });
    return closest;
  }

  // ---- détecte automatiquement le lieu où l'on se trouve (bar, salle, événement à proximité) ----
  function findNearestPlace(lat, lng) {
    if (!window.allEvents || typeof haversineKm !== "function") return null;
    let closest = null;
    let closestKm = Infinity;
    allEvents().forEach(function (ev) {
      if (!ev.lat || !ev.lng) return;
      const d = haversineKm(lat, lng, ev.lat, ev.lng);
      if (d < closestKm) { closestKm = d; closest = ev; }
    });
    if (closest && closestKm <= 0.12) {
      return { placeName: closest.title, placeId: closest.id };
    }
    return null;
  }
  // ---- réduction des photos avant envoi (comme WhatsApp : ~1600 px, JPEG léger) ----
  // Si quoi que ce soit échoue, on renvoie la photo d'origine : l'envoi ne doit jamais être bloqué.
  async function compressImage(file, maxSide, quality) {
    maxSide = maxSide || 1600; quality = quality || 0.72;
    try {
      if (!file || !file.type || file.type.indexOf("image/") !== 0) return file;
      if (file.type === "image/gif") return file;
      var bmp = null;
      if (typeof createImageBitmap === "function") {
        try { bmp = await createImageBitmap(file, { imageOrientation: "from-image" }); } catch (e) { bmp = null; }
      }
      var w, h, src;
      if (bmp) { w = bmp.width; h = bmp.height; src = bmp; }
      else {
        src = await new Promise(function (resolve, reject) {
          var url = URL.createObjectURL(file);
          var img = new Image();
          img.onload = function () { URL.revokeObjectURL(url); resolve(img); };
          img.onerror = function () { URL.revokeObjectURL(url); reject(new Error("img")); };
          img.src = url;
        });
        w = src.naturalWidth; h = src.naturalHeight;
      }
      if (!w || !h) return file;
      var ratio = Math.min(1, maxSide / Math.max(w, h));
      var tw = Math.max(1, Math.round(w * ratio)), th = Math.max(1, Math.round(h * ratio));
      var canvas = document.createElement("canvas");
      canvas.width = tw; canvas.height = th;
      var ctx = canvas.getContext("2d");
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, tw, th);
      ctx.drawImage(src, 0, 0, tw, th);
      if (bmp && bmp.close) bmp.close();
      var blob = await new Promise(function (resolve) { canvas.toBlob(resolve, "image/jpeg", quality); });
      if (!blob) return file;
      // toujours la copie : la photo d'origine peut contenir l'endroit exact où elle a été prise
      return blob;
    } catch (e) {
      console.error("Réduction de la photo impossible, envoi de l'original :", e);
      return file;
    }
  }
  window.__compressImage = compressImage;

  // réseau trop faible : on le dit, au lieu de laisser « Enregistrement… » sans fin
  function horsReseau() { const e = new Error("pas de réponse du réseau"); e.code = "wz-reseau"; return e; }
  function auPlus(promesse, ms) {
    let t;
    return Promise.race([promesse, new Promise(function (_, non) { t = setTimeout(function () { non(horsReseau()); }, ms); })]).finally(function () { clearTimeout(t); });
  }
  // une photo peut être longue à envoyer : on n'abandonne que si plus rien n'avance pendant une minute
  function envoyerPhoto(ref, file) {
    return new Promise(function (ok, non) {
      const envoi = ref.put(file, { contentType: "image/jpeg" });
      let t, vu = -1;
      function relance() { clearTimeout(t); t = setTimeout(function () { non(horsReseau()); try { envoi.cancel(); } catch (e) {} }, 60000); }
      relance();
      if (envoi.on) envoi.on("state_changed", function (s) { if (s.bytesTransferred > vu) { vu = s.bytesTransferred; relance(); } }, function () {});
      envoi.then(function () { clearTimeout(t); ok(); }, function (e) { clearTimeout(t); non(e); });
    });
  }
  function messageErreur(e) {
    return (e && e.code === "wz-reseau") || navigator.onLine === false
      ? "Le réseau est trop faible. Rien de ce que tu as écrit n'est perdu : laisse cette fenêtre ouverte, et touche « Enregistrer » dans un moment."
      : "Erreur lors de l'enregistrement, réessaie.";
  }
  window.__wzSouvenirErreur = messageErreur;   // carnet-note.js

  // « id » : le même à chaque essai d'une même fenêtre, pour qu'un second essai ne crée pas un second souvenir
  async function saveSouvenir({ id, file, text, placeName, placeId, lat, lng, category, city, createdAt, skipWeather, importKey, sharedFrom, ville, lieu, maxSide }) {
    // carnet à peine ouvert : le compte se rétablit encore, on l'attend au lieu de demander de se connecter
    if (!auth.currentUser && window.__authReady) await auPlus(window.__authReady, 8000).catch(function () {});
    const user = auth.currentUser;
    if (!user) {
      alert(messageErreur(horsReseau()));   // sans compte aussi, le carnet marche : s'il n'y en a aucun ici, c'est le réseau
      return null;
    }
    const col = souvenirsCollection();
    id = id || uid4();
    let photoUrl = "";
    if (file) {
      file = await compressImage(file, maxSide);
      const ref = storage.ref().child("souvenirs/" + user.uid + "/" + id + ".jpg");
      await envoyerPhoto(ref, file);
      photoUrl = await auPlus(ref.getDownloadURL(), 20000);
    }
    const resolvedCity = (lat && lng) ? nearestCityForCoords(lat, lng) : (city || null);
    // Instantané météo automatique : coordonnées précises si connues, sinon coordonnées de la
    // ville sélectionnée. Best-effort — un souvenir se sauvegarde même si la météo échoue.
    let weatherIcon = null, weatherTemp = null;
    try {
      const weatherCoords = (lat && lng) ? { lat: lat, lng: lng } : (resolvedCity && CITIES[resolvedCity] ? CITIES[resolvedCity] : null);
      // skipWeather : photos importées après coup — la météo « actuelle » serait fausse pour ce jour-là.
      if (weatherCoords && !skipWeather && typeof fetchWeatherSnapshot === "function") {
        const snap = await auPlus(fetchWeatherSnapshot(weatherCoords.lat, weatherCoords.lng), 4000);
        if (snap) { weatherIcon = snap.icon; weatherTemp = snap.temp; }
      }
    } catch (e) { /* météo indisponible, on continue sans */ }
    const data = {
      id: id,
      text: text || "",
      placeName: placeName || "",
      placeId: placeId || "",
      lat: lat || null,
      lng: lng || null,
      city: resolvedCity,
      photoUrl: photoUrl,
      category: category || "",
      weatherIcon: weatherIcon,
      weatherTemp: weatherTemp,
      createdAt: createdAt || Date.now(),
    };
    if (ville) data.ville = ville; // commune hors des villes du site
    if (lieu) data.lieu = lieu; // la salle ou le musée d'une sortie choisie avec « Surprends-moi » (placeName est le nom de la sortie)
    if (sharedFrom) data.sharedFrom = sharedFrom; // prénom de l'invité qui a pris la photo
    if (importKey) data.importKey = importKey; // évite d'importer deux fois la même photo
    await auPlus(col.doc(id).set(data), 20000);
    nbARelire();
    return data;
  }

  // ---- migration des anciennes photos locales (IndexedDB, pré-"Mon carnet") ----
  function dataUrlToBlob(dataUrl) {
    const parts = dataUrl.split(",");
    const mimeMatch = parts[0].match(/:(.*?);/);
    const mime = mimeMatch ? mimeMatch[1] : "image/jpeg";
    const bin = atob(parts[1]);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime });
  }

  async function migrateLegacyPhotosForCity(cityKey) {
    if (typeof getPhotosForCity !== "function") return [];
    let legacyPhotos = [];
    try { legacyPhotos = await getPhotosForCity(cityKey); } catch (e) { return []; }
    if (!legacyPhotos.length) return [];
    const imported = [];
    for (const p of legacyPhotos) {
      try {
        const blob = dataUrlToBlob(p.dataUrl);
        const saved = await saveSouvenir({ file: blob, text: "", placeName: "Photo importée", category: "Autre", city: cityKey });
        if (saved) {
          imported.push(saved);
          if (typeof deletePhotoById === "function") await deletePhotoById(p.id);
        }
      } catch (e) {
        console.error("Erreur migration photo:", e);
      }
    }
    return imported;
  }

   // Renvoie la liste des souvenirs, [] si l'utilisateur n'a vraiment aucun souvenir,
  // ou null si le chargement a échoué (typiquement : pas de connexion internet) — pour que
  // l'écran affiche "vérifie ta connexion" plutôt qu'un carnet vide à tort.
  async function loadSouvenirs() {
    if (window.__authReady) {
      await Promise.race([
        window.__authReady,
        new Promise(function (resolve) { setTimeout(resolve, 6000); }),
      ]);
    }
    // Le compte peut mettre quelques secondes à se rétablir au démarrage : on l'attend
    // plutôt que d'afficher à tort "Aucun souvenir".
    if (!auth.currentUser) {
      await new Promise(function (resolve) {
        var unsub = function () {};
        var timer = setTimeout(function () { try { unsub(); } catch (e) {} resolve(); }, 8000);
        try {
          unsub = auth.onAuthStateChanged(function (u) {
            if (u) { clearTimeout(timer); try { unsub(); } catch (e) {} resolve(); }
          });
        } catch (e) { clearTimeout(timer); resolve(); }
      });
    }
    const col = souvenirsCollection();
    if (!col) return null;
    try {
      // liaison muette : __wzLire (firebase-apres.js) redemande par un second chemin après 3 s. Réseau trop faible : après 15 s, « Réessayer » plutôt que des cases grises sans fin
      const q = col.orderBy("createdAt", "desc");
      const snap = await Promise.race([window.__wzLire ? window.__wzLire(q, "users/" + auth.currentUser.uid, { from: [{ collectionId: "souvenirs" }], orderBy: [{ field: { fieldPath: "createdAt" }, direction: "DESCENDING" }] }) : q.get(), new Promise(function (_, non) { setTimeout(function () { non(new Error("souvenirs : pas de réponse après 15 s")); }, 15000); })]);
      try { console.info("[carnet] uid=" + auth.currentUser.uid + " anonyme=" + auth.currentUser.isAnonymous + " souvenirs=" + snap.size); } catch (e) {}
      // sans réseau, Firebase rend une liste vide « de mémoire » au lieu d'une erreur : ce n'est pas un carnet vide
      if (snap.empty && snap.metadata && snap.metadata.fromCache) return null;
      return snap.docs.map(function (d) { return d.data(); });
    } catch (err) {
      console.error("Erreur de chargement des souvenirs :", err);
      return null;
    }
  }

  async function deleteSouvenir(s) {
    const user = auth.currentUser;
    if (!user) return;
    await db.collection("users").doc(user.uid).collection("souvenirs").doc(s.id).delete();
    nbARelire();
    if (s.photoUrl) try {   // montrée aux amis (7 jours) : retirée chez eux aussi
      const p = await db.collection("sharedPhotos").where("ownerUid", "==", user.uid).get(), l = [];
      p.forEach(function (d) { if (d.data().photoUrl === s.photoUrl) l.push(d.ref.delete()); });
      await Promise.all(l);
    } catch (e) { console.error("Photo montrée aux amis non retirée :", e); }
    if (s.photoUrl) {
      try {
        await storage.refFromURL(s.photoUrl).delete();
      } catch (e) {
        console.error("Erreur suppression photo:", e);
      }
    }
  }

  const SOUVENIR_CATEGORIES = [
    { key: "Visite / Monument", label: "🏛️ Visite / Monument" },
    { key: "Restaurant / Bar", label: "🍸 Restaurant / Bar" },
    { key: "Plage", label: "🏖️ Plage" },
    { key: "Soirée", label: "🎉 Soirée" },
    { key: "Culture", label: "🎭 Culture" },
    { key: "Autre", label: "📍 Autre" },
  ];

  function openAddSouvenirModal(prefill) {
    prefill = prefill || {};
    const existing = document.getElementById("souvenir-modal");
    if (existing) existing.remove();

    const cityKey = prefill.lat && prefill.lng ? nearestCityForCoords(prefill.lat, prefill.lng) : (state.userPos ? nearestCityKey() : state.city);
    const cityName = (cityKey && typeof CITIES !== "undefined" && CITIES[cityKey]) ? CITIES[cityKey].name : "";
    const quand = prefill.createdAt ? new Date(prefill.createdAt) : new Date(); // sortie passée (« Surprends-moi ») : sa vraie date
    const nowStr = quand.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) + " · " + quand.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

    // une sortie choisie avec « Surprends-moi » est en cours : on propose de relier la photo, sans jamais le décider à la place du visiteur
    const suivi = window.__wzSurpriseSuivi, surPlace = !prefill.importKey && !prefill.createdAt && suivi ? suivi.prochaines().filter(suivi.commencee)[0] : null;

    const overlay = document.createElement("div");
    overlay.id = "souvenir-modal";
    overlay.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:9999;display:flex;align-items:flex-end;justify-content:center;";
    overlay.innerHTML =
      '<div style="background:#fff;border-radius:24px 24px 0 0;padding:20px;width:100%;max-width:420px;max-height:88vh;overflow-y:auto;">' +
      '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;">' +
      '<div style="font-size:16px;font-weight:800;color:#14213D;">' + (prefill.importKey ? "Garde ce moment" : "Ajouter un souvenir") + '</div>' +
      '<button id="souvenir-modal-close" style="width:28px;height:28px;border-radius:50%;border:none;background:#f0f0f0;color:#666;font-size:14px;cursor:pointer;">✕</button>' +
      '</div>' +
      (surPlace ? '<button type="button" id="souvenir-relier">✉️ <span>Tu es à «&nbsp;' + esc(surPlace.titre) + '&nbsp;»&nbsp;? <u>Relier ce souvenir</u></span></button>' : '') +
      '<input type="file" id="souvenir-photo-input" accept="image/*" style="display:none;" />' +
      '<div id="souvenir-photo-preview" style="position:relative;width:100%;height:clamp(140px,22vh,200px);border-radius:16px;overflow:hidden;background:#fafafa;border:2px dashed #ddd;display:flex;align-items:center;justify-content:center;cursor:pointer;margin-bottom:14px;">' +
      '<div id="souvenir-photo-placeholder" style="text-align:center;color:#999;">' +
      '<div style="font-size:28px;margin-bottom:4px;">📷</div>' +
      '<div style="font-size:12px;">Ajouter une photo</div>' +
      '</div>' +
      '</div>' +
      (prefill.deuxPhotos ? '<input type="file" id="souvenir-photo2-input" accept="image/*" style="display:none;" /><button type="button" id="souvenir-photo2" hidden style="width:100%;min-height:44px;margin:-4px 0 14px;border:1px solid #ddd;border-radius:12px;background:#fff;color:#14213D;font-size:13px;font-weight:700;">📷 Ajouter une 2e photo (facultatif)</button>' : '') +
      '<div style="display:flex;flex-direction:column;gap:6px;padding:10px 12px;background:#f7f7f9;border-radius:12px;margin-bottom:14px;">' +
      '<div style="display:flex;align-items:center;gap:8px;font-size:13px;color:#333;">📍 <span id="souvenir-place-label" style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"></span><input id="souvenir-place-input" type="text" maxlength="80" placeholder="Nom du lieu (ex. Chez Paul)" style="display:none;flex:1;min-width:0;border:1px solid #ddd;border-radius:10px;padding:7px 9px;font-size:13px;font-family:inherit;box-sizing:border-box;" /><button id="souvenir-place-edit" type="button" style="border:none;background:none;color:#E85D3D;font-size:12px;font-weight:700;cursor:pointer;padding:2px 4px;">Changer</button></div>' +
      (prefill.ville || cityName ? '<div id="souvenir-ville" style="display:flex;align-items:center;gap:8px;font-size:12px;color:#888;padding-left:24px;">' + esc((prefill.lieu ? prefill.lieu + ", " : "") + (prefill.ville || cityName)) + '</div>' : '') +
      '<div style="display:flex;align-items:center;gap:8px;font-size:12px;color:#888;">📅 <span id="souvenir-date-label">' + nowStr + '</span></div>' +
      '</div>' +
      '<textarea id="souvenir-text-input" placeholder="Écris ta pensée du moment..." style="width:100%;min-height:80px;border:1px solid #ddd;border-radius:12px;padding:10px;font-family:inherit;font-size:14px;margin-bottom:12px;box-sizing:border-box;"></textarea>' +
      '<details id="souvenir-cat"' + (prefill.category ? "" : " open") + '><summary>Catégorie</summary>' +
      '<select id="souvenir-category-input" style="width:100%;padding:11px;border-radius:12px;border:1px solid #ddd;font-size:13px;color:#333;margin-bottom:16px;background:#fff;">' +
      SOUVENIR_CATEGORIES.map(function (c) { return '<option value="' + c.key + '">' + c.label + '</option>'; }).join("") +
      '</select></details>' +
      '<div style="font-size:11px;color:#888;font-weight:700;margin-bottom:6px;">QUI PEUT VOIR LA PHOTO ?</div>' +
      '<div style="display:flex;gap:8px;margin-bottom:16px;">' +
      '<label style="flex:1;display:flex;align-items:center;gap:6px;padding:10px;border:1px solid #ddd;border-radius:12px;font-size:12.5px;color:#333;"><input type="radio" name="souvenir-visib" value="me" checked> 🔒 Moi seul</label>' +
      '<label style="flex:1;display:flex;align-items:center;gap:6px;padding:10px;border:1px solid #ddd;border-radius:12px;font-size:12.5px;color:#333;"><input type="radio" name="souvenir-visib" value="amis"> 👥 Mes amis · 7 j</label>' +
      '</div>' +
      '<div class="sm-bas" style="display:flex;gap:10px;">' +
      '<button id="souvenir-cancel-btn" style="flex:1;padding:12px;border-radius:999px;border:1px solid #ddd;background:#fff;color:#333;font-size:13px;">Annuler</button>' +
      '<button id="souvenir-save-btn" style="flex:2;padding:12px;border-radius:999px;border:none;background:linear-gradient(90deg,#F2864B,#E85D3D);color:#fff;font-size:13px;font-weight:700;">Enregistrer</button>' +
      '</div></div>';
    document.body.appendChild(overlay);
    if (prefill.category) document.getElementById("souvenir-category-input").value = prefill.category;
    const relier = document.getElementById("souvenir-relier");
    if (relier) relier.addEventListener("click", function () { suivi.garder(surPlace.id); }); // la même fenêtre, déjà remplie

    // lieu : affiché, avec un bouton "Changer" pour en écrire un autre (ou l'effacer)
    let chosenPlace = prefill.placeName || "";
    let placeEdited = false;
    const placeLabel = document.getElementById("souvenir-place-label");
    const placeInput = document.getElementById("souvenir-place-input");
    const placeBtn = document.getElementById("souvenir-place-edit");
    function showPlaceLabel() { placeLabel.textContent = chosenPlace || "Souvenir libre"; }
    showPlaceLabel();
    placeBtn.addEventListener("click", function () {
      if (placeInput.style.display === "none") {
        placeInput.value = chosenPlace;
        placeLabel.style.display = "none";
        placeInput.style.display = "block";
        placeBtn.textContent = "OK";
        placeInput.focus();
      } else {
        const v = placeInput.value.replace(/\s+/g, " ").trim().slice(0, 80);
        if (v !== chosenPlace) placeEdited = true;
        chosenPlace = v;
        placeInput.style.display = "none";
        placeLabel.style.display = "";
        placeBtn.textContent = "Changer";
        showPlaceLabel();
      }
    });
    placeInput.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); placeBtn.click(); } });

    const photoInput = document.getElementById("souvenir-photo-input");
    const photoPreview = document.getElementById("souvenir-photo-preview");
    let selectedFile = null;
    let photoDate = null; // date de prise de vue si la photo vient de la galerie
    photoPreview.addEventListener("click", function () {
      photoInput.click();
    });
    photoInput.addEventListener("change", function () {
      selectedFile = photoInput.files[0] || null;
      if (relier) relier.hidden = !!selectedFile; // la photo choisie serait perdue
      photoDate = null;
      if (selectedFile && selectedFile.lastModified && Date.now() - selectedFile.lastModified > 10 * 60 * 1000) {
        photoDate = selectedFile.lastModified; // photo plus ancienne : on garde sa vraie date
      }
      const dl = document.getElementById("souvenir-date-label");
      if (dl && !prefill.createdAt) {
        const dd = new Date(photoDate || Date.now());
        dl.textContent = dd.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) + " · " + dd.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
      }
      if (selectedFile) {
        const url = URL.createObjectURL(selectedFile);
        photoPreview.style.border = "none";
        photoPreview.innerHTML =
          '<img src="' + url + '" style="width:100%;height:100%;object-fit:cover;" />' +
          '<button id="souvenir-photo-remove" type="button" style="position:absolute;top:8px;right:8px;width:28px;height:28px;border-radius:50%;border:none;background:rgba(0,0,0,0.55);color:#fff;font-size:13px;cursor:pointer;">✕</button>';
        document.getElementById("souvenir-photo-remove").addEventListener("click", function (e) {
          e.stopPropagation();
          selectedFile = null;
          if (relier) relier.hidden = false;
          photoInput.value = "";
          photoPreview.style.border = "2px dashed #ddd";
          photoPreview.innerHTML =
            '<div id="souvenir-photo-placeholder" style="text-align:center;color:#999;"><div style="font-size:28px;margin-bottom:4px;">📷</div><div style="font-size:12px;">Ajouter une photo</div></div>';
        });
      }
    });

    // deuxième photo, facultative (« Surprends-moi ») : un second souvenir du même nom et du même jour, donc rangé dans le même dossier
    let file2 = null, premier = null;
    const idSouvenir = uid4(), idSeconde = uid4();
    const btn2 = document.getElementById("souvenir-photo2"), input2 = document.getElementById("souvenir-photo2-input");
    if (btn2) {
      photoInput.addEventListener("change", function () { btn2.hidden = !selectedFile; });
      photoPreview.addEventListener("click", function () { setTimeout(function () { btn2.hidden = !selectedFile; }, 0); }, true); // première photo retirée
      btn2.addEventListener("click", function () { if (file2) { file2 = null; input2.value = ""; btn2.textContent = "📷 Ajouter une 2e photo (facultatif)"; } else input2.click(); });
      input2.addEventListener("change", function () { file2 = input2.files[0] || null; if (file2) btn2.textContent = "✓ 2e photo ajoutée · Retirer"; });
    }

    document.getElementById("souvenir-modal-close").addEventListener("click", function () {
      overlay.remove();
    });
    document.getElementById("souvenir-cancel-btn").addEventListener("click", function () {
      overlay.remove();
    });

    document.getElementById("souvenir-save-btn").addEventListener("click", async function () {
      const btn = document.getElementById("souvenir-save-btn");
      btn.textContent = "Enregistrement...";
      btn.disabled = true;
      if (placeInput.style.display !== "none") placeBtn.click(); // lieu en cours de saisie : on le valide
      const text = document.getElementById("souvenir-text-input").value;
      const category = document.getElementById("souvenir-category-input").value;
      try {
        const saved = premier || await saveSouvenir({ id: idSouvenir,   // « premier » : déjà enregistré, seule la 2e photo avait échoué
          file: selectedFile,
          text: text,
          placeName: chosenPlace,
          placeId: placeEdited ? "" : prefill.placeId,
          lat: prefill.lat,
          lng: prefill.lng,
          category: category,
          createdAt: prefill.createdAt || photoDate || undefined,
          skipWeather: !!(prefill.createdAt || photoDate),
          importKey: prefill.importKey,
          ville: prefill.ville,
          lieu: prefill.lieu,
        });
        if (!saved) { btn.textContent = "Enregistrer"; btn.disabled = false; return; } // pas connecté : rien de ce qui est écrit n'est perdu
        if (saved !== premier) { premier = saved; if (prefill.onSaved) prefill.onSaved(saved); } // même si la 2e photo échoue : pas de second souvenir plus tard
        const seconde = file2 && selectedFile ? await saveSouvenir({ id: idSeconde, file: file2, placeName: chosenPlace, placeId: placeEdited ? "" : prefill.placeId, lat: prefill.lat, lng: prefill.lng, category: category, createdAt: saved.createdAt - 1, skipWeather: true, importKey: prefill.importKey + "-2", ville: prefill.ville, lieu: prefill.lieu }) : null;

        const vis = overlay.querySelector('input[name="souvenir-visib"]:checked');
        if (saved && saved.photoUrl && vis && vis.value === "amis" && window.__wzSharePhoto) { await window.__wzSharePhoto(saved); if (seconde) await window.__wzSharePhoto(seconde); }
        overlay.remove();
        vientDeGarder = true;
        if (window.__renderSouvenirsScreen) window.__renderSouvenirsScreen();
      } catch (err) {
        console.error("Erreur souvenir:", err);
        btn.textContent = "Enregistrer";
        if (overlay.isConnected) alert(messageErreur(err));   // fenêtre déjà fermée : plus rien à dire
        btn.disabled = false;
      }
    });

    // position trouvée après l'ouverture : complète le souvenir, sans toucher au lieu que le visiteur a écrit ni à une fenêtre fermée ou en cours d'enregistrement
    return function situer(ou) {
      if (!overlay.isConnected || prefill.lat || document.getElementById("souvenir-save-btn").disabled) return;
      prefill.lat = ou.lat; prefill.lng = ou.lng;
      const cle = nearestCityForCoords(ou.lat, ou.lng), ville = document.getElementById("souvenir-ville");
      if (ville && cle && CITIES[cle]) ville.textContent = CITIES[cle].name;
      if (placeEdited || placeInput.style.display !== "none" || !ou.placeName) return;
      chosenPlace = ou.placeName; prefill.placeId = ou.placeId; showPlaceLabel();
    };
  }

  function lieuProche(lat, lng) {
    const place = findNearestPlace(lat, lng) || {};
    return { lat: lat, lng: lng, placeName: place.placeName, placeId: place.placeId };
  }

 function ensureFloatingButton() {
    if (!document.getElementById("souvenir-fab")) {
      const btn = document.createElement("button");
      btn.id = "souvenir-fab";
      btn.textContent = "📸";
          btn.style.cssText = "position:fixed;right:18px;bottom:108px;width:54px;height:54px;border-radius:999px;background:#E85D3D;color:#fff;font-size:22px;border:none;box-shadow:0 4px 14px rgba(0,0,0,0.3);z-index:500;display:none;"; // jamais montré (la barre du bas a son bouton photo) : il apparaissait un instant par-dessus le bonhomme
      // la fenêtre s'ouvre tout de suite ; le lieu s'y ajoute quand le téléphone l'a trouvé. Avant, rien ne bougeait pendant cette recherche, jusqu'à 6 s (janvier 2027)
      btn.addEventListener("click", function () {
        if (state.userPos) return openAddSouvenirModal(lieuProche(state.userPos.lat, state.userPos.lng));
        const situer = openAddSouvenirModal({});
        if (navigator.geolocation) navigator.geolocation.getCurrentPosition(
          function (pos) { situer(lieuProche(pos.coords.latitude, pos.coords.longitude)); },
          function () {},
          { enableHighAccuracy: true, timeout: 5000 }
        );
      });
          document.body.appendChild(btn);
    }
    const oldCarnetFab = document.getElementById("souvenir-carnet-fab");
    if (oldCarnetFab) oldCarnetFab.remove();
  }
  const GRADIENTS = [
    "linear-gradient(135deg,#F4A261,#E85D3D)",
    "linear-gradient(135deg,#457B9D,#1D3557)",
    "linear-gradient(135deg,#2f8a90,#1c5f66)",
    "linear-gradient(135deg,#9D4EDD,#5A189A)",
    "linear-gradient(135deg,#E76F51,#BC6C25)",
  ];

  function gradientFor(id) {
    id = id || "x";
    let hash = 0;
    for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
    return GRADIENTS[hash % GRADIENTS.length];
  }

  function groupByMonth(list) {
    const groups = {};
    list.forEach(function (s) {
      const d = new Date(s.createdAt);
      const key = d.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
      if (!groups[key]) groups[key] = [];
      groups[key].push(s);
    });
    return groups;
  }

  // la place de la photo est gardée avant son arrivée, sinon les boutons descendent sous le doigt : sa vraie forme si elle est déjà à l'écran (la vignette touchée), un carré en attendant sinon
  function formeConnue(url) {
    const im = Array.from(document.images).find(function (x) { return x.getAttribute("src") === url && x.naturalWidth; });
    return im ? im.naturalWidth + " / " + im.naturalHeight : "auto 1 / 1";
  }

  function openSouvenirDetail(s) {
    const existing = document.getElementById("souvenir-detail-modal");
    if (existing) existing.remove();
    const dateStr = new Date(s.createdAt).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
    const shareLink = "https://whazup.fr/index.html?souvenir=" + (auth.currentUser ? auth.currentUser.uid : "") + "_" + s.id;
    const shareText = (s.placeName || "Un souvenir") + " sur Whazup";
    const overlay = document.createElement("div");
    overlay.id = "souvenir-detail-modal";
    overlay.style.cssText = "position:fixed;inset:0;background:rgba(10,14,26,0.85);z-index:10000;display:flex;align-items:center;justify-content:center;padding:20px;";
    overlay.innerHTML =
      '<div style="width:100%;max-width:380px;max-height:88vh;overflow-y:auto;">' +
      '<div style="display:flex;justify-content:flex-end;margin-bottom:8px;">' +
      '<button id="souvenir-detail-close" style="width:30px;height:30px;border-radius:50%;border:none;background:rgba(255,255,255,0.15);color:#fff;font-size:14px;cursor:pointer;">✕</button>' +
      '</div>' +
      '<div style="background:#fff;border-radius:16px;padding:14px 14px 18px;box-shadow:0 20px 40px -12px rgba(0,0,0,0.5);">' +
      (s.photoUrl ? '<img data-prive src="' + esc(s.photoUrl) + '" style="width:100%;aspect-ratio:' + formeConnue(s.photoUrl) + ';background:#F1ECE4;border-radius:10px;max-height:280px;object-fit:cover;display:block;" />' : '') +
      (s.text ? '<div style="font-family:\'Fraunces\', Georgia, serif; font-style:italic; font-size:14.5px; color:#333; margin-top:14px; line-height:1.5;">' + esc(s.text) + '</div>' : '') +
      '<div style="display:flex;align-items:center;gap:6px;margin-top:10px;font-size:11.5px;color:#999;">' + (s.placeName ? '📍 ' + esc(s.placeName) + ' · ' : '') + (s.lieu ? esc(s.lieu) + ' · ' : '') + (villeDe(s) ? esc(villeDe(s)) + ' · ' : '') + dateStr + (s.weatherIcon ? ' · ' + s.weatherIcon + ' ' + s.weatherTemp + '°C' : '') + '</div>' +
      (trouveeParSurprise(s) ? '<div style="margin-top:6px;font-size:12.5px;color:#666;">✉️ Trouvée avec Surprends-moi</div>' : '') +
      (photoDunInvite(s) ? '<div style="margin-top:6px;font-size:12.5px;color:#666;">📷 Photo de ' + esc(s.sharedFrom) + ', visible par toi seul</div>' : '') +
      '</div>' +
      (s.photoUrl ? '<button id="souvenir-detail-nom" style="width:100%;margin-top:14px;padding:13px;border-radius:999px;border:1px solid rgba(255,255,255,0.35);background:rgba(255,255,255,0.08);color:#fff;font-size:14px;font-weight:700;cursor:pointer;">' + (evenementDe(s) ? (villeDe(s) ? "📍 Changer la ville" : "📍 Ajouter la ville") : s.placeName ? "✏️ Changer le nom ou la ville" : "📁 Donner un nom, ranger dans un dossier") + '</button>' : '') +
      '<div class="sd-part" style="display:flex;justify-content:space-around;margin-top:20px;">' +
      '<button class="souvenir-share-opt" data-net="whatsapp" style="background:none;border:none;display:flex;flex-direction:column;align-items:center;gap:6px;cursor:pointer;color:#fff;"><span style="width:46px;height:46px;border-radius:50%;background:#25D366;display:flex;align-items:center;justify-content:center;font-size:20px;">💬</span><span style="font-size:10px;">WhatsApp</span></button>' +
      '<button class="souvenir-share-opt" data-net="instagram" style="background:none;border:none;display:flex;flex-direction:column;align-items:center;gap:6px;cursor:pointer;color:#fff;"><span style="width:46px;height:46px;border-radius:50%;background:linear-gradient(135deg,#F58529,#DD2A7B,#8134AF);display:flex;align-items:center;justify-content:center;font-size:20px;">📷</span><span style="font-size:10px;">Instagram</span></button>' +
      '<button class="souvenir-share-opt" data-net="facebook" style="background:none;border:none;display:flex;flex-direction:column;align-items:center;gap:6px;cursor:pointer;color:#fff;"><span style="width:46px;height:46px;border-radius:50%;background:#1877F2;display:flex;align-items:center;justify-content:center;font-size:20px;">f</span><span style="font-size:10px;">Facebook</span></button>' +
      '<button class="souvenir-share-opt" data-net="link" style="background:none;border:none;display:flex;flex-direction:column;align-items:center;gap:6px;cursor:pointer;color:#fff;"><span style="width:46px;height:46px;border-radius:50%;background:rgba(255,255,255,0.15);display:flex;align-items:center;justify-content:center;font-size:20px;">🔗</span><span style="font-size:10px;">Lien</span></button>' +
      '</div>' +
      (s.photoUrl ? '<button id="souvenir-detail-sendphoto" style="width:100%;margin-top:18px;padding:13px;border-radius:999px;border:none;background:linear-gradient(90deg,#F2864B,#E85D3D);color:#fff;font-size:14px;font-weight:700;cursor:pointer;">📤 Envoyer la photo à un ami</button>' : '') +
      (s.photoUrl ? '<button id="souvenir-detail-shareamis" style="width:100%;margin-top:10px;padding:13px;border-radius:999px;border:1px solid rgba(255,255,255,0.35);background:rgba(255,255,255,0.08);color:#fff;font-size:14px;font-weight:700;cursor:pointer;">👥 Montrer à mes amis (7 jours)</button>' : '') +
      '<button id="souvenir-detail-share" style="width:100%;margin-top:' + (s.photoUrl ? '10' : '18') + 'px;padding:13px;border-radius:999px;cursor:pointer;font-size:14px;font-weight:700;color:#fff;' + (s.photoUrl ? 'border:1px solid rgba(255,255,255,0.35);background:rgba(255,255,255,0.08);">🔗 Partager un lien' : 'border:none;background:linear-gradient(90deg,#F2864B,#E85D3D);">Partager') + '</button>' +
      '<button id="souvenir-detail-delete" style="width:100%;margin-top:10px;padding:10px;border-radius:999px;border:none;background:none;color:rgba(255,255,255,0.6);font-size:12px;cursor:pointer;">🗑️ Supprimer ce souvenir</button>' +
      '</div>';
    document.body.appendChild(overlay);
    const photo = overlay.querySelector("img[data-prive]");
    if (photo) photo.addEventListener("error", function () { photo.style.aspectRatio = "auto"; });
    document.getElementById("souvenir-detail-close").addEventListener("click", function () { overlay.remove(); });
    overlay.addEventListener("click", function (e) { if (e.target === overlay) overlay.remove(); });

    async function doShare() {
      if (navigator.share) {
        try { await navigator.share({ title: "Un souvenir Whazup", text: shareText, url: shareLink }); return; } catch (e) { if (e && e.name === "AbortError") return; }   // menu refermé : rien d'autre à demander
      }
      try {
        await navigator.clipboard.writeText(shareLink);
        if (typeof showShareToast === "function") showShareToast("✓ Lien copié ! Colle-le où tu veux.");
        else alert("Lien copié ! Colle-le où tu veux le partager.");
      } catch (e) {
        prompt("Copie ce lien :", shareLink);
      }
    }

    document.getElementById("souvenir-detail-share").addEventListener("click", doShare);
    // le menu de partage du téléphone contient déjà WhatsApp, Instagram… : les ronds ne servent que là où il n'existe pas
    overlay.querySelector(navigator.share ? ".sd-part" : "#souvenir-detail-share").remove();
    // photo prise par un autre invité : elle reste dans ce carnet, on ne propose pas de la partager
    if (photoDunInvite(s)) overlay.querySelectorAll("#souvenir-detail-share,#souvenir-detail-shareamis,#souvenir-detail-sendphoto,.sd-part").forEach(function (el) { el.remove(); });
    const nomBtn = document.getElementById("souvenir-detail-nom");
    if (nomBtn) nomBtn.addEventListener("click", function () { openNom(s, function () { overlay.remove(); renderSouvenirsScreen(); }); });
    const amisBtn = document.getElementById("souvenir-detail-shareamis");
    if (amisBtn) amisBtn.addEventListener("click", async function () {
      amisBtn.disabled = true;
      const ok = await window.__wzSharePhoto(s);
      amisBtn.disabled = false;
      if (ok) amisBtn.textContent = "✓ Partagé avec tes amis";
    });

    // Envoi de la vraie photo (comme dans la galerie) via le menu de partage du téléphone.
    // Si le navigateur ne sait pas envoyer un fichier, ou ne peut pas le lire, on retombe sur le lien.
    const sendBtn = document.getElementById("souvenir-detail-sendphoto");
    if (sendBtn) {
      // sur un réseau lent, la photo arrive trop longtemps après le toucher : le téléphone refuse alors d'ouvrir son menu (2 janvier 2027).
      // Elle est gardée, et le bouton demande un second toucher, sans attente
      let prete = null;
      sendBtn.addEventListener("click", async function () {
        const label = "📤 Envoyer la photo à un ami", deja = !!prete;
        sendBtn.textContent = "Préparation de la photo…";
        sendBtn.disabled = true;
        try {
          if (!prete) {
            const resp = await fetch(s.photoUrl);
            if (!resp.ok) throw new Error("http " + resp.status);
            const blob = await resp.blob();
            prete = new File([blob], "whazup-souvenir.jpg", { type: blob.type || "image/jpeg" });
          }
          const file = prete;
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({ files: [file], text: (s.placeName ? s.placeName + " · " : "") + "whazup.fr" });
            sendBtn.textContent = label; sendBtn.disabled = false;
            return;
          }
        } catch (e) {
          if (e && e.name === "AbortError") { sendBtn.textContent = label; sendBtn.disabled = false; return; }
          if (e && e.name === "NotAllowedError" && prete && !deja) { sendBtn.textContent = "📤 Photo prête, touche pour l’envoyer"; sendBtn.disabled = false; return; }
          console.error("Envoi de la photo impossible, on partage le lien :", e);
        }
        sendBtn.textContent = label; sendBtn.disabled = false;
        doShare();
      });
    }
    overlay.querySelectorAll(".souvenir-share-opt").forEach(function (btn) {
      btn.addEventListener("click", async function () {
        const net = btn.dataset.net;
        if (net === "whatsapp") {
          window.open("https://wa.me/?text=" + encodeURIComponent(shareText + " " + shareLink), "_blank");
        } else if (net === "facebook") {
          window.open("https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent(shareLink), "_blank");
        } else if (net === "instagram") {
          try {
            await navigator.clipboard.writeText(shareLink);
            if (typeof showShareToast === "function") showShareToast("✓ Lien copié ! Colle-le dans ta story Instagram.");
            else alert("Lien copié ! Colle-le dans ta story Instagram.");
          } catch (e) {}
        } else if (net === "link") {
          try {
            await navigator.clipboard.writeText(shareLink);
            if (typeof showShareToast === "function") showShareToast("✓ Lien copié !");
            else alert("Lien copié !");
          } catch (e) {}
        }
      });
    });

    document.getElementById("souvenir-detail-delete").addEventListener("click", async function () {
      if (!confirm("Supprimer ce souvenir définitivement ?")) return;
      const btn = document.getElementById("souvenir-detail-delete");
      btn.textContent = "Suppression...";
      btn.disabled = true;
      try {
        await deleteSouvenir(s);
        overlay.remove();
        renderSouvenirsScreen();
      } catch (err) {
        console.error("Erreur suppression:", err);
        alert("Erreur lors de la suppression, réessaie.");
        btn.textContent = "🗑️ Supprimer ce souvenir";
        btn.disabled = false;
      }
    });
  }

  function renderTripMap(cityKey, items) {
    const withCoords = items.filter(function (s) { return s.lat && s.lng; }).sort(function (a, b) { return a.createdAt - b.createdAt; });
    if (!withCoords.length) return;

    const overlay = document.createElement("div");
    overlay.id = "souvenirs-map-overlay";
    overlay.style.cssText = "position:fixed;inset:0;background:#fff;z-index:10001;display:flex;flex-direction:column;";
    const titre = cityKey && cityKey !== "autre" ? "Mon voyage à " + cityLabel(cityKey) : "Mes sorties sur la carte";
    overlay.innerHTML =
      '<div style="display:flex;align-items:center;gap:10px;padding:16px;border-bottom:1px solid #eee;">' +
      '<button id="trip-map-close" style="border:none;background:#f0f0f0;border-radius:999px;padding:8px 14px;font-size:12px;">← Retour</button>' +
      '<div style="font-size:15px;font-weight:800;color:#14213D;">🗺️ ' + titre + '</div>' +
      '</div>' +
      '<div id="trip-map-canvas" style="flex:1;"></div>' +
      '<div id="trip-map-list" style="max-height:160px;overflow-y:auto;padding:12px 16px;border-top:1px solid #eee;"></div>';
    document.body.appendChild(overlay);

    document.getElementById("trip-map-close").addEventListener("click", function () {
      overlay.remove();
    });

    const map = L.map("trip-map-canvas").setView([withCoords[0].lat, withCoords[0].lng], 13);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "© OpenStreetMap" }).addTo(map);

    const latlngs = [];
    withCoords.forEach(function (s) {
      const marker = L.circleMarker([s.lat, s.lng], { radius: 10, fillColor: "#E85D3D", color: "#fff", weight: 2, fillOpacity: 1 }).addTo(map);
      marker.bindPopup("<b>" + esc(s.placeName || "Souvenir") + "</b>");
      latlngs.push([s.lat, s.lng]);
    });
    if (latlngs.length > 1) {
      L.polyline(latlngs, { color: "#E85D3D", weight: 2, dashArray: "6,6" }).addTo(map);
      map.fitBounds(latlngs, { padding: [40, 40] });
    }

    const listEl = document.getElementById("trip-map-list");
    listEl.innerHTML = withCoords.map(function (s) {
      const dateStr = new Date(s.createdAt).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
      return '<div style="display:flex;gap:8px;align-items:center;padding:8px 0;border-bottom:1px solid #f5f5f5;">' +
        '<div style="width:8px;height:8px;border-radius:999px;background:#E85D3D;flex-shrink:0;"></div>' +
        '<div><div style="font-size:12px;font-weight:700;color:#14213D;">' + esc(s.placeName || "Souvenir libre") + '</div><div style="font-size:10px;color:#888;">' + dateStr + '</div></div>' +
        '</div>';
    }).join("");
  }

  // tout ce qui a été écrit (par soi ou par la personne qui partage) passe par ici avant l'affichage
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function cityLabel(key) { return /^v:/.test(key || "") ? key.slice(2) : (key && key !== "autre" && CITIES[key]) ? CITIES[key].name : "Autre"; }
  // ---- la ville d'un souvenir : « city » = une des villes du site, « ville » = le nom écrit par la personne (toute commune) ----
  function sansAccent(t) { return String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }
  function cleVille(nom) { const n = sansAccent(nom); return n ? Object.keys(CITIES).find(function (k) { return sansAccent(CITIES[k].name) === n; }) || null : null; }
  function villeDe(s) { return s.ville || (s.city && s.city !== "autre" && CITIES[s.city] ? CITIES[s.city].name : ""); }
  function groupeVille(s) { return s.city && s.city !== "autre" ? s.city : s.ville ? "v:" + s.ville : "autre"; }
  // une photo sans ville prend celle de son dossier (à l'affichage seulement, rien n'est écrit)
  function avecVille(list) {
    const connues = {};
    list.forEach(function (s) { const k = dossierDe(s); if (k && !connues[k] && villeDe(s)) connues[k] = { city: s.city || null, ville: s.ville || "" }; });
    return list.map(function (s) { const v = !villeDe(s) && connues[dossierDe(s)]; return v ? Object.assign({}, s, v) : s; });
  }
  function plural(n, mot) { return n + " " + mot + (n > 1 ? "s" : ""); }

  // le bonhomme en photo souvenir (même image que la visite de bienvenue ; le bonnet s'en va le 1er janvier)
  function bonhommePhoto() {
    const noel = new Date() < new Date(2027, 0, 1);
    const img = function (f, x, y, w, h) { return '<img alt="" src="nouveau/bonhomme/' + f + '.webp" style="left:' + (x - 110) / 4 + "%;top:" + (y - 115) / 5.3 + "%;width:" + w / 4 + "%;height:" + h / 5.3 + '%">'; };
    return '<div class="cn-pola" aria-hidden="true"><div><span>' + img(noel ? "body-noel" : "body", 138, 260, 263, 374) +
      img("eye", 199, 370, 47, 52) + img("eye", 295, 370, 47, 52) + img("pupil", 208, 382, 28, 35) + img("pupil", 304, 382, 28, 35) + img("mouth", 226, 453, 88, 30) +
      (noel ? img("pom", 408, 254, 100, 99) + img("hat", 120, 125, 353, 265) : "") + "</span></div><em>J’y étais !</em></div>";
  }

  // ---- un dossier par événement ----
  // Les photos gardées depuis l'album d'un événement (soirees.js) portent « soiree-<événement>-<photo> » : elles se
  // rangent sous une seule carte. Les autres photos se rangent ensemble si elles ont le même nom et le même jour.
  function jourDe(t) { return new Date(t).toLocaleDateString("fr-FR"); }
  function evenementDe(s) { const m = /^soiree-(.+)-[^-]+$/.exec(s.importKey || ""); return m ? m[1] : ""; }
  function trouveeParSurprise(s) { return /^surprise-/.test(s.importKey || ""); } // gardée depuis « Surprends-moi » (nouveau/surprise.js)
  function photoDunInvite(s) { return !!(s.sharedFrom && evenementDe(s)); }
  function dossierDe(s) {
    const nom = String(s.placeName || "").replace(/\s+/g, " ").trim().toLowerCase();
    if (evenementDe(s)) return evenementDe(s);
    return s.photoUrl && nom && nom !== "photo importée" ? jourDe(s.createdAt) + " " + nom : "";
  }
  // Renvoie les cartes dans l'ordre de la liste : un souvenir seul, ou { dossier, photos } à partir de deux photos.
  function parDossier(list) {
    const vus = {}, out = [];
    list.forEach(function (s) {
      const k = dossierDe(s);
      if (!k) { out.push(s); return; }
      if (!vus[k]) { vus[k] = { dossier: k, photos: [], createdAt: s.createdAt }; out.push(vus[k]); }
      vus[k].photos.push(s);
    });
    return out.map(function (x) { return x.dossier && x.photos.length === 1 ? x.photos[0] : x; });
  }
  // un souvenir du même jour, une autre année (à 3 jours près), sinon il y a six mois ou un mois (à 1 jour près) ; avec photo de préférence
  function ilYA(list, now) {
    function pres(mois, marge) {
      const d = new Date(now), j = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() - mois);
      d.setDate(Math.min(j, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); d.setHours(12, 0, 0, 0);
      const ok = list.filter(function (s) { return Math.abs(new Date(s.createdAt).setHours(12, 0, 0, 0) - d) <= marge * 864e5 + 36e5; });
      return ok.filter(function (s) { return s.photoUrl; })[0] || ok[0];
    }
    for (let a = 1; a <= 10; a++) { const s = pres(12 * a, 3); if (s) return { s: s, texte: a === 1 ? "Il y a un an" : "Il y a " + a + " ans" }; }
    const six = pres(6, 1); if (six) return { s: six, texte: "Il y a six mois" };
    const un = pres(1, 1); return un ? { s: un, texte: "Il y a un mois" } : null;
  }
  // « Surprends-moi » depuis le carnet : on revient d'abord à l'accueil, comme avec son bouton
  let vientDeGarder = false;
  function ouvrirSurprise(screen) {
    screen.remove();
    try { showView("discover"); } catch (e) {}
    if (window.__wzSurpriseOpen) return window.__wzSurpriseOpen();
    const b = document.querySelector('[data-nv="surprise"]'); if (b) b.click();
  }
  // une sortie retirée d'un toucher peut l'être par erreur : elle se remet tout de suite
  function retiree(suivi, s) {
    const b = document.createElement("div");
    b.className = "cn-info"; b.setAttribute("role", "status");
    b.innerHTML = "<span>Sortie retirée&nbsp;: " + esc(s.titre) + '</span><button type="button">Annuler</button>';
    b.querySelector("button").addEventListener("click", function () { suivi.remettre(s); renderSouvenirsScreen(); });
    return b;
  }
  // les sorties choisies avec « J'y vais », pas encore passées : le carnet commence avant la sortie
  function carteProchaines(screen, suivi) {
    const l = suivi.prochaines(); if (!l.length) return null;
    const box = document.createElement("div");
    box.className = "cn-info cn-surp cn-next";
    box.innerHTML = "<h3>" + (l.length > 1 ? "Tes prochaines sorties" : suivi.commencee(l[0]) ? "Ta sortie du jour" : "Ta prochaine sortie") + "</h3>" + l.map(function (s) {
      const fiche = typeof findEventById === "function" && findEventById(s.id), en = suivi.commencee(s);
      return '<section data-id="' + esc(s.id) + '"><span>✉️ ' + esc(suivi.quand(s)) + "<b>" + esc(s.titre) + "</b>" + (s.lieu ? "<small>" + esc(suivi.ou(s)) + "</small>" : "") + "</span><div>" +
        (en ? '<button type="button" data-photo>📸 Garder ce moment</button>' : "") + (fiche ? '<button type="button" data-fiche' + (en ? ' class="clair"' : "") + ">Revoir la sortie</button>" : "") +
        '<button type="button" class="clair" data-plus>Je n’y vais plus</button></div></section>';
    }).join("");
    box.addEventListener("click", function (e) {
      const b = e.target.closest("button"), sec = b && b.closest("section"); if (!sec) return;
      const id = sec.dataset.id;
      if ("photo" in b.dataset) suivi.garder(id);
      else if ("fiche" in b.dataset) { screen.remove(); openDetail(id); }
      else { const note = retiree(suivi, suivi.retirer(id)), n = carteProchaines(screen, suivi); if (n) box.replaceWith(note, n); else box.replaceWith(note); }
    });
    return box;
  }
  function openDossier(key, list) {
    const old = document.getElementById("souvenir-dossier");
    const photos = list.filter(function (s) { return dossierDe(s) === key; });
    if (!photos.length) { if (old) old.remove(); return; }
    const box = document.createElement("div"), s0 = photos[0], y = old ? old.scrollTop : 0;
    box.id = "souvenir-dossier"; box.dataset.k = key;
    box.style.cssText = "position:fixed;inset:0;z-index:9999;overflow-y:auto;background:#F6F7FB;";
    box.innerHTML = '<div class="cn-top"><button type="button" class="cd-retour">← Retour</button><div></div></div><h2>' + esc(s0.placeName || "Souvenir") + "</h2><p>" +
      new Date(s0.createdAt).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) +
      " · " + plural(photos.length, "photo") + '</p><button type="button" class="cd-ville">📍 ' + (villeDe(s0) ? esc(villeDe(s0)) + " <u>Modifier</u>" : "<u>Ajouter la ville</u>") + '</button><div class="cd-g"></div>';
    box.querySelector(".cd-ville").addEventListener("click", function () { openNom(s0, function () { renderSouvenirsScreen(); }); });
    const g = box.querySelector(".cd-g");
    photos.forEach(function (s, i) {
      const b = document.createElement("button"), im = document.createElement("img");
      b.type = "button"; b.setAttribute("aria-label", "Ouvrir la photo " + (i + 1) + " sur " + photos.length);
      im.setAttribute("data-prive", ""); im.alt = ""; im.loading = "lazy"; im.decoding = "async"; im.src = s.photoUrl;
      im.addEventListener("error", function () { b.style.background = gradientFor(s.id); im.remove(); });
      b.appendChild(im); b.addEventListener("click", function () { openSouvenirDetail(s); }); g.appendChild(b);
    });
    box.querySelector(".cd-retour").addEventListener("click", function () { box.remove(); });
    if (old) old.replaceWith(box); else document.body.appendChild(box);
    box.scrollTop = y;
  }

  // ---- donner un nom à une photo ; les autres photos sans nom du même jour peuvent la suivre dans le dossier ----
  function sansNomDuJour(s, list) {
    return (list || []).filter(function (x) { return x.id !== s.id && x.photoUrl && !x.placeName && !evenementDe(x) && jourDe(x.createdAt) === jourDe(s.createdAt); });
  }
  function openNom(s, fini) {
    const old = document.getElementById("souvenir-nom"); if (old) old.remove();
    const tout = window.__souvenirsList || [], evt = !!evenementDe(s), k = dossierDe(s);
    const dossier = k ? tout.filter(function (x) { return dossierDe(x) === k; }) : [s];
    const autres = evt ? [] : sansNomDuJour(s, tout), n = autres.length;
    const jour = new Date(s.createdAt).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
    const villes = Array.from(new Set(tout.map(villeDe).filter(Boolean).concat(Object.keys(CITIES).map(function (c) { return CITIES[c].name; }))));
    const box = document.createElement("div");
    box.id = "souvenir-nom";
    box.innerHTML = '<form><button type="button" class="sn-x" aria-label="Fermer">✕</button><h3>' + (evt ? "Dans quelle ville ?" : "Quel nom lui donner ?") + "</h3>" +
      (evt ? "" : '<input type="text" class="sn-nom" maxlength="80" aria-label="Nom" placeholder="Ex. Anniversaire de Léa">') +
      '<input type="text" class="sn-ville" maxlength="60" aria-label="Ville" autocomplete="off" list="sn-villes" placeholder="📍 Ville (facultatif)"><datalist id="sn-villes">' + villes.map(function (v) { return '<option value="' + esc(v) + '">'; }).join("") + "</datalist>" +
      (n ? '<label><input type="checkbox"' + (s.placeName ? "" : " checked") + '><span>Ranger aussi ' + (n > 1 ? "les " + n + " autres photos" : "l’autre photo") + " sans nom du " + jour + '</span></label><div class="sn-v">' +
        autres.slice(0, 5).map(function (x) { return '<img data-prive alt="" src="' + esc(x.photoUrl) + '">'; }).join("") + "</div>" : "") +
      "<p>" + (evt ? "" : "Les photos du même jour qui portent le même nom vont dans un seul dossier. ") + (dossier.length > 1 ? "La ville s’applique aux " + dossier.length + " photos du dossier." : "") + '</p><button type="submit" class="sn-ok">Enregistrer</button></form>';
    document.body.appendChild(box);
    const champ = box.querySelector(".sn-nom"), lieu = box.querySelector(".sn-ville"), ok = box.querySelector(".sn-ok"), coche = box.querySelector("input[type=checkbox]");
    const villeAvant = villeDe(s), nomAvant = s.placeName || "";
    if (champ) champ.value = nomAvant;
    lieu.value = villeAvant;
    (champ && !nomAvant ? champ : lieu).focus();
    box.querySelector(".sn-x").addEventListener("click", function () { box.remove(); });
    box.querySelector("form").addEventListener("submit", async function (e) {
      e.preventDefault();
      const propre = function (t) { return t.replace(/\s+/g, " ").trim(); };
      const nom = champ ? propre(champ.value) : nomAvant, ville = propre(lieu.value), col = souvenirsCollection();
      const nomChange = nom !== nomAvant, villeChange = ville !== villeAvant;
      if (!nom && (nomAvant || !villeChange)) { (champ || lieu).focus(); return; }
      if (!col || ok.disabled) return;
      if (!nomChange && !villeChange && !(coche && coche.checked && nom)) { box.remove(); return; }
      ok.disabled = true; ok.textContent = "Enregistrement…";
      // nouveau nom : cette photo et celles qui la suivent ; ville seule : tout le dossier, en une fois
      const suivent = nom && coche && coche.checked ? autres : [];
      const tous = (nomChange ? [s] : dossier).concat(suivent);
      const enPlus = !nomChange && villeChange ? dossier.length : 0;
      try {
        for (let i = 0; i < tous.length; i += 400) { // la base accepte 500 changements à la fois
          const lot = db.batch();
          tous.slice(i, i + 400).forEach(function (x) {
            const v = {};
            if (!evt && nom && nom !== x.placeName) { v.placeName = nom; v.placeId = ""; }
            if (villeChange || (ville && !villeDe(x)) || (nomChange && ville)) { v.city = cleVille(ville); v.ville = ville; }
            if (Object.keys(v).length) lot.update(col.doc(x.id), v);
          });
          await lot.commit();
        }
        box.remove(); fini();
        wzToast(suivent.length ? "✓ " + tous.length + " photos rangées dans « " + nom + " »" : enPlus > 1 ? (ville ? "✓ " + ville + " : " + enPlus + " photos" : "✓ Ville retirée du dossier") : "✓ Enregistré");
      } catch (err) {
        console.error("Nom ou ville non enregistrés :", err);
        ok.disabled = false; ok.textContent = "Enregistrer";
        wzToast("Impossible d’enregistrer. Réessaie dans un instant.");
      }
    });
  }

  let souvenirsCurrentCity = ""; // "" = toutes les villes

  // ---- la photo en haut du carnet, choisie par la personne ----
  // Rangée dans sa fiche privée users/<uid>, champ carnetPhoto : { souvenir: id } ou { url } (photo du téléphone) ; vide = la dernière photo.
  let couverture = { uid: "", v: null };
  async function lireCouverture() {
    const u = auth.currentUser;
    if (!u) return null;
    if (couverture.uid !== u.uid) {
      const f = db.collection("users").doc(u.uid), d = await (window.__wzLire ? window.__wzLire(f, "users/" + u.uid) : f.get());
      couverture = { uid: u.uid, v: (d.exists && d.data().carnetPhoto) || null };
    }
    return couverture.v;
  }
  async function ecrireCouverture(v) {
    const u = auth.currentUser, avant = await lireCouverture();
    // les deux champs à chaque fois : « merge » garderait sinon l'ancien à côté du nouveau
    if (v) v = { souvenir: v.souvenir || "", url: v.url || "" };
    await db.collection("users").doc(u.uid).set({ carnetPhoto: v }, { merge: true });
    couverture = { uid: u.uid, v: v };
    // l'ancienne photo prise dans le téléphone ne servait qu'ici ; un souvenir, lui, n'est jamais touché
    if (avant && avant.url && (!v || v.url !== avant.url)) storage.refFromURL(avant.url).delete().catch(function (e) { console.warn("Ancienne photo du carnet non effacée :", e); });
  }
  function photoDuHaut(list, v) {
    const photos = (list || []).filter(function (s) { return s.photoUrl; });
    if (v && v.url) return { photoUrl: v.url, choisie: true };
    const s = v && v.souvenir && photos.find(function (x) { return x.id === v.souvenir; });
    return s ? { photoUrl: s.photoUrl, nom: s.placeName, choisie: true } : photos[0] ? { photoUrl: photos[0].photoUrl, nom: photos[0].placeName || villeDe(photos[0]) || "Autre" } : null;
  }
  function openChoixPhoto(list, fini) {
    const old = document.getElementById("carnet-choix"); if (old) old.remove();
    const box = document.createElement("div"), v = couverture.v;
    box.id = "carnet-choix";
    box.innerHTML = '<div class="cn-top"><button type="button" class="cd-retour">← Retour</button><div></div></div><h2>La photo de ton carnet</h2><p>Touche celle que tu veux voir en haut.</p>' +
      '<div class="cc-b"><button type="button" class="cc-tel">📷 Une photo de mon téléphone</button>' + (v ? '<button type="button" class="cc-auto">↺ Toujours ma dernière photo</button>' : "") +
      '</div><input type="file" accept="image/*" hidden><div class="cd-g"></div>';
    const g = box.querySelector(".cd-g"), fichier = box.querySelector("input");
    let occupe = false;
    async function garder(btn, faire) {
      if (occupe) return; occupe = true; box.classList.add("occupe"); btn.classList.add("on");
      try { await ecrireCouverture(await faire()); box.remove(); fini(); wzToast("✓ C’est la photo de ton carnet"); }
      catch (e) { console.error("Photo du carnet :", e); occupe = false; box.classList.remove("occupe"); btn.classList.remove("on"); wzToast("Impossible de changer la photo. Réessaie dans un instant."); }
    }
    list.filter(function (s) { return s.photoUrl; }).forEach(function (s, i) {
      const b = document.createElement("button"), im = document.createElement("img");
      b.type = "button"; b.setAttribute("aria-label", "Choisir la photo " + (i + 1) + (s.placeName ? ", " + s.placeName : ""));
      if (v && v.souvenir === s.id) b.className = "on";
      im.setAttribute("data-prive", ""); im.alt = ""; im.loading = "lazy"; im.decoding = "async"; im.src = s.photoUrl;
      im.addEventListener("error", function () { b.remove(); });
      b.appendChild(im); b.addEventListener("click", function () { garder(b, async function () { return { souvenir: s.id }; }); }); g.appendChild(b);
    });
    const tel = box.querySelector(".cc-tel"), auto = box.querySelector(".cc-auto");
    tel.addEventListener("click", function () { if (!occupe) fichier.click(); });
    fichier.addEventListener("change", function () {
      const f = fichier.files[0]; fichier.value = "";
      if (f) garder(tel, async function () {
        const ref = storage.ref().child("souvenirs/" + auth.currentUser.uid + "/couverture-" + uid4() + ".jpg");
        await ref.put(await compressImage(f), { contentType: "image/jpeg" });
        return { url: await ref.getDownloadURL() };
      });
    });
    if (auto) auto.addEventListener("click", function () { garder(auto, async function () { return null; }); });
    box.querySelector(".cd-retour").addEventListener("click", function () { box.remove(); });
    document.body.appendChild(box);
  }

  // Haut du carnet : la photo choisie, sinon le dernier souvenir, en grand, le prénom et les chiffres (jamais de chiffre inventé pendant le chargement).
  function renderHero(box, list, choix) {
    const nom = window.__wzCarnetNom ? window.__wzCarnetNom() : "";
    const de = /^[aeiouàâäéèêëîïôöùûü]/i.test(nom) ? "d’" : "de ";
    const photo = photoDuHaut(list, choix);
    const villes = new Set((list || []).map(groupeVille).filter(function (c) { return c !== "autre"; })).size;
    box.className = photo ? "cn-hero photo" : "cn-hero";
    box.innerHTML = (photo ? '<img data-prive src="' + esc(photo.photoUrl) + '" alt="">' : "") +
      '<div class="cn-h-t"><small>' + (photo && !photo.choisie ? "Dernière photo · " + esc(photo.nom) : photo && photo.nom ? esc(photo.nom) : "Si j’avais su, j’y serais allé. J’y étais !") + "</small><h2>" +
      (nom ? "Le carnet " + de + esc(nom) : "Mon carnet") + "</h2>" +
      (list && list.length ? "<p><b>" + list.length + "</b> souvenir" + (list.length > 1 ? "s" : "") + (villes ? " <i></i> <b>" + villes + "</b> ville" + (villes > 1 ? "s" : "") : "") + "</p>" : "") + "</div>" +
      (list && list.length ? '<button type="button" class="cn-h-p">🖼️ ' + (photo ? "Changer la photo" : "Mettre une photo") + "</button>" : "");
    const chg = box.querySelector(".cn-h-p");
    if (chg) chg.addEventListener("click", function () { openChoixPhoto(list, function () { renderHero(box, list, couverture.v); }); });
    const im = box.querySelector("img");
    if (im) im.addEventListener("error", function () { im.remove(); box.className = "cn-hero"; });
  }

  async function renderSouvenirsScreen(preferredCityKey) {
    const existing = document.getElementById("souvenirs-screen");
    if (existing) existing.remove();

    const screen = document.createElement("div");
    screen.id = "souvenirs-screen";
    screen.style.cssText = "position:fixed;inset:0;background:linear-gradient(165deg, #0E1526 0%, #141C36 55%, #1B1440 100%);z-index:9998;overflow-y:auto;padding:16px 16px 84px;";
    screen.innerHTML =
      '<div class="cn-top"><button type="button" id="souvenirs-close-btn">← Retour</button><div>Mon carnet</div>' +
      '<button type="button" id="souvenirs-recap-btn" hidden>✨ Récap</button></div>' +
      '<div id="wz-prof" class="cn-hero"></div>' +
      '<div class="cn-act"><button type="button" id="cn-photo">📸 Ajouter une photo</button><button type="button" id="wz-note-btn">✏️ Noter sans photo</button></div>' +
      '<div id="souvenirs-city-tabs"></div>' +
      '<div id="souvenirs-list" aria-live="polite" aria-busy="true"><span class="cn-sr">Chargement de ton carnet…</span><div class="cn-g" aria-hidden="true"><i class="cn-sq"></i><i class="cn-sq"></i><i class="cn-sq"></i><i class="cn-sq"></i></div></div>' +
      '<div id="cn-bas"></div>' +
      wzNavbarHtml("memorise");
    document.body.appendChild(screen);
    const listEl = screen.querySelector("#souvenirs-list");
    const tabsEl = screen.querySelector("#souvenirs-city-tabs");
    const heroEl = screen.querySelector("#wz-prof");
    renderHero(heroEl, null);

    screen.querySelector("#souvenirs-close-btn").addEventListener("click", function () {
      screen.remove();
      // le bouton « Souvenirs » de la barre du bas masque tous les écrans : à la fermeture du carnet, on réaffiche l'accueil
      try {
        var anyView = ["discover", "detail", "publish", "confirm", "favorites", "photos"].some(function (v) { var el = document.getElementById("view-" + v); return el && !el.classList.contains("hidden"); });
        if (!anyView && typeof showView === "function") showView("discover");
      } catch (e) {}
      if (window.__arrivalShow && document.body.classList.contains("wz-nocity")) __arrivalShow();
    });

    wzNavbarBind(screen, function () { screen.remove(); });
    screen.querySelector("#souvenirs-recap-btn").addEventListener("click", function () {
      if (window.__openRecap) __openRecap();
    });
    // même chemin que le bouton photo de l'accueil (il propose le lieu où l'on se trouve)
    function addPhoto() {
      const fab = document.getElementById("souvenir-fab");
      if (fab) fab.click(); else openAddSouvenirModal({});
    }
    function addNote() { if (window.__wzOpenNote) window.__wzOpenNote(); }
    screen.querySelector("#cn-photo").addEventListener("click", addPhoto);
    screen.querySelector("#wz-note-btn").addEventListener("click", addNote);

    // les sorties choisies sont sur le téléphone : montrées tout de suite, sans attendre les souvenirs
    const suivi = window.__wzSurpriseSuivi, prochaine = suivi && suivi.prochaines && carteProchaines(screen, suivi);
    if (prochaine) screen.insertBefore(prochaine, tabsEl);

    // une surprise choisie avec « Surprends-moi », passée et pas encore gardée : une seule à la fois. Elle est sur le téléphone, elle n'attend pas non plus :
    // sur un réseau faible, « tu y étais ? » menait à des cases grises, puis à « Ton carnet ne répond pas », sans la question (2 janvier 2027)
    const passee = suivi && suivi.passees()[0];
    if (passee) {
      const b = document.createElement("div");
      b.className = "cn-info cn-surp";
      b.innerHTML = "<span>✉️ Ta " + (passee.fiche ? "sortie" : "surprise") + ", " + esc(suivi.jour(passee)) + "<b>" + esc(passee.titre) + '</b></span><div><button type="button" data-oui>J’y étais, je la garde</button><button type="button" data-non>Je n’y étais pas</button></div>';
      screen.insertBefore(b, prochaine && prochaine.isConnected ? prochaine : tabsEl);
      b.querySelector("[data-oui]").addEventListener("click", function () { suivi.garder(passee.id); });
      b.querySelector("[data-non]").addEventListener("click", function () { b.replaceWith(retiree(suivi, suivi.retirer(passee.id))); });
    }

    const lus = await loadSouvenirs(), list = lus && avecVille(lus);
    if (!screen.isConnected) return; // carnet refermé ou rouvert entre-temps
    window.__souvenirsList = list;
    listEl.removeAttribute("aria-busy");
    lireCouverture().catch(function (e) { console.warn("Photo du carnet illisible :", e); return null; }).then(function (v) { if (screen.isConnected) renderHero(heroEl, list, v); });
    // dossier ouvert par-dessus (une photo vient d'y être supprimée) : il se met à jour aussi
    const ouvert = document.getElementById("souvenir-dossier");
    if (ouvert && list) openDossier(ouvert.dataset.k, list);

    // Sans vrai compte (juste connecté anonymement), le carnet est lié à cet appareil/navigateur
    // seul : il peut sembler "vide" ailleurs. On le signale clairement, avec une action directe.
    if (auth.currentUser && auth.currentUser.isAnonymous) {
      const accountBanner = document.createElement("div");
      accountBanner.className = "cn-info";
      accountBanner.innerHTML =
        "<span>" + (list && list.length ? "Connecte-toi pour ne jamais perdre ton carnet, même si tu changes d’appareil." : "Tu as déjà un carnet ? Connecte-toi : tes souvenirs sont sur ton compte.") + "</span>" +
        '<button type="button" id="souvenirs-connect-btn">Se connecter</button>';
      if (list && list.length) screen.insertBefore(accountBanner, tabsEl);
      else screen.querySelector("#cn-bas").prepend(accountBanner);
      accountBanner.querySelector("button").addEventListener("click", function () {
        const accountModal = document.getElementById("account-modal");
        if (accountModal) accountModal.classList.remove("hidden");
      });
    }

    const garde = vientDeGarder; vientDeGarder = false;
    if (garde && list && list.length && !passee && !prochaine) {   // la boucle : une sortie gardée, on cherche la suivante
      const b = document.createElement("div");
      b.className = "cn-info"; b.setAttribute("role", "status");
      b.innerHTML = '<span>C’est dans ton carnet. Et la prochaine&nbsp;?</span><button type="button">Surprends-moi</button>';
      b.querySelector("button").addEventListener("click", function () { ouvrirSurprise(screen); });
      screen.insertBefore(b, tabsEl);
    }

    // Ancien album de photos locales (IndexedDB) pour la ville demandée : on propose
    // de l'importer dans "Mon carnet" pour n'avoir plus qu'un seul système.
    if (preferredCityKey) {
      let legacyCount = 0;
      try {
        const legacyPhotos = (typeof getPhotosForCity === "function") ? await getPhotosForCity(preferredCityKey) : [];
        legacyCount = legacyPhotos.length;
      } catch (e) { legacyCount = 0; }
      if (legacyCount > 0) {
        const nomVille = (preferredCityKey !== "autre" && CITIES[preferredCityKey]) ? CITIES[preferredCityKey].name : "cette ville";
        const banner = document.createElement("div");
        banner.className = "cn-info";
        banner.innerHTML =
          '<span>' + legacyCount + ' ancienne' + (legacyCount > 1 ? "s photo" + "s" : " photo") + ' de ' + nomVille + ' trouvée' + (legacyCount > 1 ? "s" : "") + ' sur cet appareil, hors de Mon carnet.</span>' +
          '<button type="button" id="souvenirs-migrate-btn">Importer</button>';
        screen.insertBefore(banner, tabsEl);
        screen.querySelector("#souvenirs-migrate-btn").addEventListener("click", async function () {
          const btn = screen.querySelector("#souvenirs-migrate-btn");
          btn.textContent = "Import en cours...";
          btn.disabled = true;
          await migrateLegacyPhotosForCity(preferredCityKey);
          renderSouvenirsScreen(preferredCityKey);
        });
      }
    }

    if (list === null) {
      tabsEl.style.display = "none";
      listEl.innerHTML = '<div class="cn-vide"><h3>Ton carnet ne répond pas</h3><p>Rien n’est perdu. Vérifie ta connexion, puis réessaie.</p><button type="button" class="cn-go">Réessayer</button></div>';
      listEl.querySelector("button").addEventListener("click", function () { renderSouvenirsScreen(preferredCityKey); });
      return;
    }

    if (!list.length) {
      tabsEl.style.display = "none";
      screen.classList.add("cn-debut");
      listEl.innerHTML = '<div class="cn-vide">' + bonhommePhoto() + "<h3>Ta première page t’attend</h3><p>Une photo de ta prochaine sortie, ou juste deux mots sur la dernière.</p>" + (prochaine || passee ? "" : '<button type="button" class="cn-go">Trouver ma prochaine sortie</button>') + "</div>";
      const go = listEl.querySelector(".cn-go"); if (go) go.addEventListener("click", function () { ouvrirSurprise(screen); });
      return;
    }
    screen.querySelector("#souvenirs-recap-btn").hidden = false;
    const jadis = ilYA(list, Date.now());
    if (jadis) {
      const b = document.createElement("button"), s = jadis.s;
      b.type = "button"; b.className = "cn-info cn-jadis";
      b.innerHTML = (s.photoUrl ? '<img data-prive src="' + esc(s.photoUrl) + '" alt="" decoding="async">' : "") + "<span><small>" + jadis.texte + "</small><b>" + esc(s.placeName || "Souvenir") + "</b>" + (s.text ? "<q>" + esc(s.text) + "</q>" : "") + "</span>";
      const im = b.querySelector("img"); if (im) im.addEventListener("error", function () { im.remove(); });
      b.addEventListener("click", function () { openSouvenirDetail(s); });
      screen.insertBefore(b, tabsEl);
    }

    const cityGroups = {};
    list.forEach(function (s) {
      const key = groupeVille(s);
      if (!cityGroups[key]) cityGroups[key] = [];
      cityGroups[key].push(s);
    });
    const cityKeys = Object.keys(cityGroups).sort(function (a, b) { return cityGroups[b].length - cityGroups[a].length; });
    if (preferredCityKey && cityGroups[preferredCityKey]) souvenirsCurrentCity = preferredCityKey;
    else if (!cityGroups[souvenirsCurrentCity]) souvenirsCurrentCity = "";

    tabsEl.innerHTML = "";
    tabsEl.style.display = cityKeys.length > 1 ? "" : "none";
    if (cityKeys.length === 1) souvenirsCurrentCity = "";
    [""].concat(cityKeys).forEach(function (key) {
      const tab = document.createElement("button");
      tab.type = "button";
      tab.dataset.k = key;
      tab.textContent = key ? cityLabel(key) + " " + cityGroups[key].length : "Tout";
      tab.addEventListener("click", function () {
        souvenirsCurrentCity = key;
        renderCityMemories();
      });
      tabsEl.appendChild(tab);
    });

    function carte(s) {
      if (s.dossier) {
        const p = s.photos[0], jour = new Date(p.createdAt).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
        return '<button type="button" class="cn-c cn-dos" data-id="' + esc(p.id) + '" data-dossier="' + esc(s.dossier) + '"><span class="cn-p"><img data-prive src="' + esc(p.photoUrl) + '" alt="" loading="lazy" decoding="async"><span class="cn-m">' + plural(s.photos.length, "photo") + "</span></span><b>" +
          esc(p.placeName || "Souvenir") + "</b><small>" + jour + (villeDe(p) ? " · " + esc(villeDe(p)) : "") + "</small></button>";
      }
      const date = new Date(s.createdAt).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
      const nom = esc(s.placeName || (s.text && !s.photoUrl ? "Petit mot" : "Souvenir")), sous = date + (villeDe(s) ? " · " + esc(villeDe(s)) : "") + (trouveeParSurprise(s) ? ' · <span title="Trouvée avec Surprends-moi">✉️</span>' : "");
      const meteo = s.weatherIcon && s.weatherTemp != null ? '<span class="cn-m">' + esc(s.weatherIcon) + " " + esc(s.weatherTemp) + "°</span>" : "";
      if (!s.photoUrl) return '<button type="button" class="cn-c mot" data-id="' + esc(s.id) + '"><q>' + esc(s.text || "J’y étais !") + "</q><b>" + nom + "</b><small>" + sous + "</small></button>";
      return '<button type="button" class="cn-c" data-id="' + esc(s.id) + '"><span class="cn-p"><img data-prive src="' + esc(s.photoUrl) + '" alt="" loading="lazy" decoding="async">' + meteo + "</span><b>" + nom + "</b><small>" + sous + (s.text ? " · ✏️" : "") + "</small></button>";
    }

    function renderCityMemories() {
      const items = souvenirsCurrentCity ? cityGroups[souvenirsCurrentCity] : list;
      Array.from(tabsEl.children).forEach(function (tab) {
        const on = tab.dataset.k === souvenirsCurrentCity;
        tab.classList.toggle("on", on);
        tab.setAttribute("aria-pressed", on);
      });

      const groups = groupByMonth(parDossier(items));
      const seule = souvenirsCurrentCity || (cityKeys.length === 1 ? cityKeys[0] : ""); // une seule ville à l'écran
      // plusieurs années : un accès direct à chacune
      const annees = Object.keys(groups).map(function (m) { return m.slice(-4); }).filter(function (a, i, l) { return l.indexOf(a) === i; });
      let html = annees.length > 1 ? '<div class="cn-ans" role="group" aria-label="Aller à une année">' + annees.map(function (a) { return '<button type="button" data-an="' + a + '">' + a + "</button>"; }).join("") + "</div>" : "";
      Object.keys(groups).forEach(function (monthKey) {
        html += '<div class="cn-mois" data-mois="' + monthKey.slice(-4) + '"><h3>' + monthKey + "</h3><span>" + plural(groups[monthKey].reduce(function (n, x) { return n + (x.dossier ? x.photos.length : 1); }, 0), "souvenir") + '</span></div><div class="cn-g">' + groups[monthKey].map(carte).join("") + "</div>";
      });
      html += '<div class="cn-plus">' +
        (items.some(function (s) { return s.lat && s.lng; }) ? '<button type="button" id="souvenirs-map-btn">🗺️ Voir sur la carte</button>' : "") +
        (seule ? '<button type="button" id="souvenirs-ai-btn">✨ Raconte-moi mon voyage</button>' : "") +
        '</div><div id="souvenirs-ai-result" class="cn-ai" hidden></div>';
      listEl.innerHTML = html;
      listEl.querySelectorAll(".cn-ans button").forEach(function (b) {
        b.addEventListener("click", function () { listEl.querySelector('[data-mois="' + b.dataset.an + '"]').scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" }); });
      });
      listEl.querySelectorAll(".cn-c").forEach(function (card) {
        card.addEventListener("click", function () {
          if (card.dataset.dossier) { openDossier(card.dataset.dossier, items); return; }
          const s = items.find(function (x) { return x.id === card.dataset.id; });
          if (s) openSouvenirDetail(s);
        });
      });
      // photo illisible (hors connexion, fichier effacé) : un fond de couleur, jamais une image cassée
      listEl.querySelectorAll(".cn-p img").forEach(function (im) {
        im.addEventListener("error", function () { im.parentNode.style.background = gradientFor(im.closest(".cn-c").dataset.id); im.remove(); });
      });
      const mapBtn = listEl.querySelector("#souvenirs-map-btn");
      if (mapBtn) mapBtn.addEventListener("click", function () { renderTripMap(seule, items); });
      const aiBtn = listEl.querySelector("#souvenirs-ai-btn");
      if (aiBtn) {
        aiBtn.addEventListener("click", function () {
          const resultBox = listEl.querySelector("#souvenirs-ai-result");
          // ce récit est écrit par un service en ligne : on le dit avant le premier envoi, et rien ne part sans un oui
          let accord = false; try { accord = localStorage.getItem("wz-recit") === "oui"; } catch (e) {}
          if (!accord && !aiBtn.dataset.oui) {
            resultBox.hidden = false;
            resultBox.innerHTML = "<b>Avant de commencer</b><div>Une intelligence artificielle écrit ce récit. Elle reçoit le nom, la date et le texte de 10 souvenirs au plus, avec la ville. Tes photos ne partent pas.</div>" +
              '<div class="cn-plus"><button type="button" class="cn-go">D’accord, écris-le</button><button type="button" class="clair">Non merci</button></div>';
            const oui = resultBox.querySelector(".cn-go");
            oui.addEventListener("click", function () { try { localStorage.setItem("wz-recit", "oui"); } catch (e) {} aiBtn.dataset.oui = "1"; resultBox.hidden = true; aiBtn.click(); });
            resultBox.querySelector(".clair").addEventListener("click", function () { resultBox.hidden = true; });
            resultBox.scrollIntoView({ block: "nearest" });
            return;
          }
          aiBtn.textContent = "✨ Rédaction en cours...";
          aiBtn.disabled = true;
          const cityName = seule !== "autre" ? cityLabel(seule) : "cette ville";
          const sortedItems = items.slice().sort(function (a, b) { return a.createdAt - b.createdAt; });
          const aiItems = sortedItems.slice(0, 10).map(function (s) {
            const d = new Date(s.createdAt);
            return {
              title: (s.placeName || "Souvenir libre") + (s.text ? " — " + s.text : ""),
              category: "Souvenir",
              date: d.toISOString().slice(0, 10),
              time: null,
              place: cityName,
              distanceMin: 0,
            };
          });
          fetch("https://tight-hill-1359.ericbrunebarbe.workers.dev/enrich", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              items: aiItems,
              question: "résume mes souvenirs et visites à " + cityName + " de façon chaleureuse, comme un petit récapitulatif de voyage",
              context: { cityName: cityName, time: "" },
            }),
          })
            .then(function (r) { return r.json(); })
            .then(function (data) {
              if (!data.text) throw new Error("réponse vide");
              resultBox.hidden = false;
              resultBox.innerHTML = "<b>Raconté par Whazup</b><div>" + whazupEnrichiToHtml(data.text) + "</div>";
              aiBtn.remove();
            })
            .catch(function () {
              resultBox.hidden = false;
              resultBox.textContent = "Le récit n’a pas pu être écrit. Réessaie dans un instant.";
              aiBtn.textContent = "✨ Raconte-moi mon voyage";
              aiBtn.disabled = false;
            });
        });
      }
    }

    renderCityMemories();
  }

  async function renderPassportScreen() {
    const existing = document.getElementById("passport-screen");
    if (existing) existing.remove();

    const screen = document.createElement("div");
    screen.id = "passport-screen";
    screen.style.cssText = "position:fixed;inset:0;z-index:9998;overflow-y:auto;background:linear-gradient(165deg, #0E1526 0%, #141C36 55%, #1B1440 100%);padding:20px 16px 40px;";
       screen.innerHTML =
    '<div style="display:flex;align-items:center;gap:10px;margin-bottom:6px;">' +
      '<button id="passport-close-btn" style="border:none;background:rgba(255,255,255,0.1);color:#fff;border-radius:999px;padding:8px 14px;font-size:12px;">← Retour</button>' +
      '<div style="font-size:16px;font-weight:800;color:#fff;flex:1;">Mon passeport</div>' +
      '<button id="passport-share-btn" style="border:none;background:linear-gradient(90deg,#F2864B,#E85D3D);color:#fff;border-radius:999px;padding:8px 12px;font-size:12px;font-weight:700;">Partager</button>' +
      '</div>' +
      '<div id="passport-progress" style="color:rgba(255,255,255,0.6);font-size:12px;margin:4px 0 18px;"></div>' +
      '<div id="passport-grid" style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">Chargement...</div>';
    document.body.appendChild(screen);

    document.getElementById("passport-close-btn").addEventListener("click", function () {
      screen.remove();
    });

      const list = await loadSouvenirs();
    if (list === null) {
      document.getElementById("passport-grid").innerHTML =
        '<div style="grid-column:1/-1;text-align:center;color:rgba(255,255,255,0.6);padding:40px 0;">Connexion impossible pour l\'instant.<br>Vérifie ta connexion internet et réessaie.</div>';
      return;
    }
    const cityGroups = {};
    list.forEach(function (s) {
      const key = s.city;
      if (!key) return;
      if (!cityGroups[key]) cityGroups[key] = [];
      cityGroups[key].push(s);
    });

    const visitedKeys = Object.keys(cityGroups).filter(function (k) { return CITIES[k]; });
    document.getElementById("passport-progress").textContent =
      visitedKeys.length + " ville" + (visitedKeys.length > 1 ? "s" : "") + " découverte" + (visitedKeys.length > 1 ? "s" : "");

    document.getElementById("passport-share-btn").addEventListener("click", function () {
      const cityNames = visitedKeys.map(function (k) { return CITIES[k] ? CITIES[k].name : null; }).filter(Boolean);
      const totalSouvenirs = list.length;
      let text;
      if (!visitedKeys.length) {
        text = "Je découvre plein d'événements et de bonnes adresses avec Whazup ! ✨ https://whazup.fr";
      } else {
        text = "🛂 Mon passeport Whazup : " + visitedKeys.length + " ville" + (visitedKeys.length > 1 ? "s" : "") +
          " découverte" + (visitedKeys.length > 1 ? "s" : "") + " (" + cityNames.join(", ") + ") et " +
          totalSouvenirs + " souvenir" + (totalSouvenirs > 1 ? "s" : "") + " ! ✨ https://whazup.fr";
      }
      if (navigator.share) {
        navigator.share({ title: "Whazup", text: text }).catch(function () {});
      } else if (navigator.clipboard) {
        navigator.clipboard.writeText(text).then(function () {
          if (typeof showShareToast === "function") showShareToast("✓ Lien copié ! Colle-le dans ton message.");
        }).catch(function () {});
      }
    });

    const sortedKeys = visitedKeys.slice().sort(function (a, b) {
      const aFirst = Math.min.apply(null, cityGroups[a].map(function (s) { return s.createdAt; }));
      const bFirst = Math.min.apply(null, cityGroups[b].map(function (s) { return s.createdAt; }));
      return aFirst - bFirst;
    });

    const gridEl = document.getElementById("passport-grid");
    if (!sortedKeys.length) {
      gridEl.style.display = "block";
      gridEl.innerHTML = '<div style="text-align:center;color:rgba(255,255,255,0.6);padding:40px 0;">Ton passeport est encore vide.<br>Ajoute un souvenir pour obtenir ton premier tampon !</div>';
      return;
    }
    gridEl.innerHTML = sortedKeys.map(function (key) {
      const cityName = CITIES[key].name;
      const items = cityGroups[key];
      const firstDate = new Date(Math.min.apply(null, items.map(function (s) { return s.createdAt; })));
      const dateStr = firstDate.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
      const cityPhoto = (typeof CITY_PHOTOS !== "undefined" && CITY_PHOTOS[key]) || "";
      const voile = "linear-gradient(to top,rgba(7,9,28,.88),rgba(7,9,28,.12))";
      return '<div class="cn-ps" style="background-image:' + voile + "," + (cityPhoto ? "url('" + cityPhoto + "')" : gradientFor(key)) + '"><i aria-hidden="true">VISITÉ</i>' +
        "<b>" + cityName + "</b><small>" + plural(items.length, "souvenir") + "<br>depuis le " + dateStr + "</small></div>";
    }).join("");
  }

  // Le nombre n'est relu dans la base que si le bouton est visible, pour un nouveau compte, après un ajout ou une
  // suppression, ou au bout de 5 minutes. (Avant : tout le carnet était relu toutes les 3 secondes, sans arrêt.)
  let nbVu = { uid: "", t: 0 };
  function nbARelire() { nbVu.t = 0; }
  async function updateSouvenirsCount() {
    const btn = document.getElementById("btn-open-souvenirs");
    if (!btn) return;
    const ecrire = function (t) { if (btn.textContent !== t) btn.textContent = t; };
    const user = auth.currentUser;
    if (!user) { nbVu = { uid: "", t: 0 }; ecrire("📖 Mes souvenirs"); return; }
    if (!btn.offsetParent) return;
    if (nbVu.uid === user.uid && Date.now() - nbVu.t < 5 * 60 * 1000) return;
    const vu = nbVu = { uid: user.uid, t: Date.now() };
    try {
      const snap = await souvenirsCollection().get();
      if (nbVu === vu) ecrire(snap.size > 0 ? "📖 Mes souvenirs (" + snap.size + ")" : "📖 Mes souvenirs");
    } catch (e) {
      if (nbVu === vu) ecrire("📖 Mes souvenirs");
    }
  }

  function ensureDetailLink() {
    const btn = document.getElementById("btn-add-souvenir-detail");
    if (btn && !btn.dataset.bound) {
      btn.dataset.bound = "1";
      btn.addEventListener("click", function () {
        const ev = window.allEvents ? allEvents().find(function (e) { return e.id === state.currentEventId; }) : null;
        if (ev) {
          openAddSouvenirModal({ placeName: ev.title, placeId: ev.id, lat: ev.lat, lng: ev.lng });
        } else {
          openAddSouvenirModal({});
        }
      });
    }
  }

    function ensureNavCarnetLink() {
    const btn = document.getElementById("nav-carnet-btn");
    if (btn && !btn.dataset.bound) {
      btn.dataset.bound = "1";
      btn.addEventListener("click", function () {
        renderSouvenirsScreen();
      });
    }
  }

  function ensureAccountLink() {
    const link = document.getElementById("btn-open-souvenirs");
    if (link && !link.dataset.bound) {
      link.dataset.bound = "1";
      link.addEventListener("click", function () {
        const closeBtn = document.getElementById("btn-account-close");
        if (closeBtn) closeBtn.click();
        renderSouvenirsScreen();
      });
    }
  }
  async function checkSharedSouvenirLink() {
    const params = new URLSearchParams(window.location.search);
    const shareParam = params.get("souvenir");
    if (!shareParam) return;
    const parts = shareParam.split("_");
    const ownerUid = parts[0];
    const souvenirId = parts.slice(1).join("_");
    try {
      const doc = await db.collection("users").doc(ownerUid).collection("souvenirs").doc(souvenirId).get();
      if (!doc.exists) return;
      const s = doc.data();
      const dateStr = new Date(s.createdAt).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
      const overlay = document.createElement("div");
      overlay.id = "souvenir-partage"; overlay.setAttribute("role", "dialog"); overlay.setAttribute("aria-label", "Souvenir partagé");   // le retour du téléphone le ferme (nav-back.js) au lieu de quitter le site
      overlay.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px;";
      overlay.innerHTML = '<div style="background:#fff;border-radius:20px;padding:20px;max-width:380px;width:100%;">' +
        '<div style="font-size:10px;color:#E85D3D;font-weight:700;margin-bottom:10px;">✨ SOUVENIR PARTAGÉ SUR WHAZUP</div>' +
        (s.photoUrl ? '<img data-prive src="' + esc(s.photoUrl) + '" style="width:100%;border-radius:14px;margin-bottom:12px;max-height:260px;object-fit:cover;" />' : '<div style="width:100%;height:140px;border-radius:14px;margin-bottom:12px;background:' + gradientFor(s.id) + ';"></div>') +
        '<div style="font-size:11px;color:#aaa;margin-bottom:6px;">' + dateStr + (s.placeName ? " · " + esc(s.placeName) : "") + '</div>' +
        (s.text ? '<div style="font-size:14px;color:#333;font-style:italic;line-height:1.5;">"' + esc(s.text) + '"</div>' : '') +
        '<button id="shared-souvenir-close" style="width:100%;margin-top:16px;padding:12px;border-radius:999px;border:none;background:#14213D;color:#fff;font-size:13px;font-weight:600;">Découvrir Whazup</button>' +
        '</div>';
      document.body.appendChild(overlay);
      document.getElementById("shared-souvenir-close").addEventListener("click", function () {
        overlay.remove();
        history.replaceState({}, "", window.location.pathname);
      });
    } catch (e) {
      console.error("Erreur souvenir partagé:", e);
    }
  }

  function initSouvenirs() {
    ensureFloatingButton();
      ensureAccountLink();
    setInterval(ensureAccountLink, 800);
    ensureNavCarnetLink();
    setInterval(ensureNavCarnetLink, 800);
    ensureDetailLink();
    setInterval(ensureDetailLink, 800);
       updateSouvenirsCount();
    setInterval(updateSouvenirsCount, 3000);
    checkSharedSouvenirLink();
  }
  if (document.readyState !== "loading") {
    initSouvenirs();
  } else {
    document.addEventListener("DOMContentLoaded", initSouvenirs);
  }

    window.__openAddSouvenirModal = openAddSouvenirModal;
    window.__wzSaveSouvenir = saveSouvenir; // utilisé par carnet-note.js (noter une sortie sans photo)
  // Si le compte est reconnu (ou change) pendant que le carnet est ouvert, on le recharge :
  // ça évite un carnet vide à tort quand on l'ouvre juste après le démarrage.
  (function () {
    var lastUid = auth.currentUser ? auth.currentUser.uid : null;
    try {
      auth.onAuthStateChanged(function (u) {
        var uid = u ? u.uid : null;
        if (uid && uid !== lastUid) {
          lastUid = uid;
          if (document.getElementById("souvenirs-screen")) { try { renderSouvenirsScreen(); } catch (e) {} }
        } else if (uid) {
          lastUid = uid;
        }
      });
    } catch (e) {}
  })();

  // ---- photos partagées avec les amis ("Hier soir", 7 jours) ----
  function wzToast(m) { if (typeof showShareToast === "function") showShareToast(m); else alert(m); }
  window.__wzSharePhoto = async function (s) {
    const user = auth.currentUser;
    if (!user || user.isAnonymous) { wzToast("Connecte-toi avec ton compte pour partager avec tes amis."); return false; }
    if (!s || !s.photoUrl) { wzToast("Ce souvenir n'a pas de photo."); return false; }
    const friends = window.__loadFriendsList ? await window.__loadFriendsList() : [];
    if (!friends || !friends.length) { wzToast("Ajoute d'abord un ami dans l'onglet Amis."); return false; }
    const now = Date.now();
    try {
      await db.collection("sharedPhotos").add({
        ownerUid: user.uid,
        ownerName: (window.__niceName && window.__niceName(user, user.email)) || (user.email || "Un ami").split("@")[0],
        audience: friends.map(function (f) { return f.uid; }),
        photoUrl: s.photoUrl,
        placeName: s.placeName || "",
        city: s.city || "",
        souvenirId: s.id || "",
        createdAt: now,
        expiresAt: now + 7 * 24 * 3600 * 1000
      });
      wzToast("✓ Partagé avec tes amis pendant 7 jours.");
      return true;
    } catch (e) { console.error(e); wzToast("Partage impossible pour le moment."); return false; }
  };
  // Renvoie les photos visibles (amis + les miennes), ou null si pas connecté.
  window.__wzLoadFriendPhotos = async function () {
    const user = auth.currentUser;
    if (!user || user.isAnonymous) return null;
    const now = Date.now();
    const out = [];
    try {
      const snap = await db.collection("sharedPhotos").where("audience", "array-contains", user.uid).get();
      snap.forEach(function (d) {
        const x = d.data(); x._id = d.id;
        if (x.expiresAt > now) out.push(x);
      });
      const mine = await db.collection("sharedPhotos").where("ownerUid", "==", user.uid).get();
      mine.forEach(function (d) {
        const x = d.data(); x._id = d.id;
        if (x.expiresAt > now) out.push(x);
        else d.ref.delete().catch(function () {});
      });
    } catch (e) { console.error(e); return []; }
    out.sort(function (a, b) { return b.createdAt - a.createdAt; });
    return out;
  };
  window.__wzUnshare = async function (id) {
    try { await db.collection("sharedPhotos").doc(id).delete(); return true; } catch (e) { return false; }
  };
  // Garder la photo d'un ami : même photoUrl, aucune copie.
  window.__wzKeepPhoto = async function (p) {
    const col = souvenirsCollection();
    if (!col) return false;
    const id = uid4();
    try {
      await col.doc(id).set({
        id: id, text: "", placeName: p.placeName || "", placeId: "", lat: null, lng: null,
        city: p.city || null, photoUrl: p.photoUrl, category: "", weatherIcon: null, weatherTemp: null,
        createdAt: Date.now(), sharedFrom: p.ownerName || ""
      });
      nbARelire();
      wzToast("✓ Gardée dans ton carnet.");
      return true;
    } catch (e) { console.error(e); wzToast("Impossible de garder la photo."); return false; }
  };

  window.__renderSouvenirsScreen = renderSouvenirsScreen;
  window.__saveSouvenir = saveSouvenir;                 // utilisé par photo-import.js
  window.__findNearestPlace = findNearestPlace;
  window.__nearestCityForCoords = nearestCityForCoords;
  window.__renderPassportScreen = renderPassportScreen;
  window.__loadSouvenirs = loadSouvenirs;
})();
