// carnet-note.js — « Mon carnet » : noter une sortie faite, sans photo (comme un bloc-notes).
// Un bouton « ✏️ Noter une sortie » en haut du carnet ouvre une petite fenêtre :
//   · « Quelle sortie ? » : on tape quelques mots, les sorties chargées sur le site s'affichent (sans connaître la date) ;
//     un clic remplit le nom, la date et le lieu ;
//   · la date (modifiable), un petit mot ; on enregistre comme un souvenir sans photo (souvenirs.js, mêmes champs).
// Rien n'est chargé à l'ouverture du site : ce fichier ne fait rien tant que le carnet n'est pas ouvert.
// POUR TOUT ANNULER : retirer la ligne <script src="carnet-note.js"> dans index.html.
(function () {
  "use strict";
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function fold(s) { return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); }
  function pad(n) { return n < 10 ? "0" + n : "" + n; }
  function todayIso() { var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function dateFr(iso) {
    try { return new Date(iso + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short", year: "numeric" }); } catch (e) { return iso; }
  }

  // nom de la ville d'une sortie (« Bordeaux »), affiché dans chaque résultat
  function villeDe(ev) {
    try { if (ev && ev.city && typeof CITIES !== "undefined" && CITIES[ev.city]) return CITIES[ev.city].name; } catch (e) {}
    return ev && ev.city ? String(ev.city).charAt(0).toUpperCase() + String(ev.city).slice(1) : "";
  }
  // déc. 2026 : d'abord les sorties de la ville ouverte (ou, en « autour de moi », du rayon choisi),
  // puis les autres de la plus proche à la plus lointaine ; à distance égale, l'ordre des dates ci-dessous
  function rangLieu(ev) {
    var ref = null, d = Infinity;
    try { ref = typeof referencePoint === "function" ? referencePoint() : null; } catch (e) { ref = null; }
    if (ref && ev.lat && ev.lng && typeof haversineKm === "function") d = haversineKm(ref.lat, ref.lng, ev.lat, ev.lng);
    var ici = false;
    try { ici = state.userPos ? d <= (state.radiusKm || 20) : ev.city === state.city; } catch (e) {}
    return ici ? -1 : Math.round(d / 10); // par tranches de 10 km
  }
  // sorties chargées sur le site dont le nom (ou le lieu) contient tous les mots tapés — toutes dates confondues,
  // les plus proches d'aujourd'hui d'abord (passées récentes, puis à venir)
  function chercher(q) {
    var mots = fold(q).split(/[^a-z0-9]+/).filter(function (w) { return w.length >= 2; });
    if (!mots.length || typeof allEvents !== "function") return [];
    var auj = todayIso(), vus = {}, res = [];
    var liste = [];
    try { liste = allEvents() || []; } catch (e) { liste = []; }
    for (var i = 0; i < liste.length; i++) {
      var ev = liste[i];
      if (!ev || ev.isPlace || ev.isBar || !ev.title || !ev.date) continue;
      var hay = ev.__wzNote || (ev.__wzNote = fold(ev.title + " " + (ev.place || "")));
      if (!mots.every(function (w) { return hay.indexOf(w) >= 0; })) continue;
      var cle = fold(ev.title) + "|" + ev.date + "|" + ev.city; if (vus[cle]) continue; vus[cle] = 1;
      res.push(ev);
    }
    res.forEach(function (ev) { ev.__wzRang = rangLieu(ev); });
    res.sort(function (a, b) {
      if (a.__wzRang !== b.__wzRang) return a.__wzRang - b.__wzRang;
      var pa = a.date <= auj, pb = b.date <= auj;
      if (pa !== pb) return pa ? -1 : 1;
      return pa ? (a.date < b.date ? 1 : a.date > b.date ? -1 : 0) : (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
    });
    return res.slice(0, 8);
  }
  function categorie(ev) {
    var c = fold(ev && ev.category);
    if (/soiree|concert|musique|club|fete/.test(c)) return "Soirée";
    if (/expo|spectacle|theatre|culture|cinema|musee|visite|festival/.test(c)) return "Culture";
    return "Autre";
  }

  function ouvrir() {
    var old = document.getElementById("wz-note-modal"); if (old) old.remove();
    var auj = todayIso(), choisi = null;
    var o = document.createElement("div");
    o.id = "wz-note-modal";
    o.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:10000;display:flex;align-items:flex-end;justify-content:center;";
    var champ = "width:100%;border:1px solid #ddd;border-radius:12px;padding:11px;font-family:inherit;font-size:16px;box-sizing:border-box;color:#14213D;background:#fff;";
    o.innerHTML =
      '<div role="dialog" aria-modal="true" aria-label="Noter une sortie" style="background:#fff;border-radius:24px 24px 0 0;padding:20px;width:100%;max-width:420px;max-height:90vh;overflow-y:auto;box-sizing:border-box;">' +
      '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">' +
      '<div style="font-size:16px;font-weight:800;color:#14213D;">Noter une sortie</div>' +
      '<button type="button" data-x="1" aria-label="Fermer" style="width:28px;height:28px;border-radius:50%;border:none;background:#f0f0f0;color:#666;font-size:14px;cursor:pointer;">✕</button></div>' +
      '<label style="display:block;font-size:11px;color:#888;font-weight:700;margin-bottom:6px;">Quelle sortie ?</label>' +
      '<input id="wz-note-titre" type="text" maxlength="120" autocomplete="off" placeholder="Ex. concert, expo Picasso, marché de Noël…" style="' + champ + '">' +
      '<div id="wz-note-res" style="display:flex;flex-direction:column;gap:6px;margin:8px 0 4px;"></div>' +
      '<div id="wz-note-aide" style="font-size:12px;color:#888;margin:2px 0 12px;">Tape quelques mots : les sorties du site s\'affichent, même sans connaître la date.</div>' +
      '<label style="display:block;font-size:11px;color:#888;font-weight:700;margin-bottom:6px;">Quand ?</label>' +
      '<input id="wz-note-date" type="date" max="' + auj + '" value="' + auj + '" style="' + champ + 'margin-bottom:12px;">' +
      '<label style="display:block;font-size:11px;color:#888;font-weight:700;margin-bottom:6px;">Mon petit mot</label>' +
      '<textarea id="wz-note-texte" maxlength="2000" placeholder="Avec qui, ce qui t\'a plu…" style="' + champ + 'min-height:90px;margin-bottom:14px;"></textarea>' +
      '<div style="display:flex;gap:10px;">' +
      '<button type="button" data-x="1" style="flex:1;padding:12px;border-radius:999px;border:1px solid #ddd;background:#fff;color:#333;font-size:13px;">Annuler</button>' +
      '<button type="button" id="wz-note-ok" style="flex:2;padding:12px;border-radius:999px;border:none;background:linear-gradient(90deg,#F2864B,#E85D3D);color:#fff;font-size:13px;font-weight:700;">Enregistrer</button>' +
      '</div></div>';
    document.body.appendChild(o);
    // Safari (iPhone) donne aux cases de date une largeur minimale à lui et ignore « width:100% » :
    // la case dépassait à droite. On retire cet habillage natif (le calendrier s'ouvre toujours au toucher).
    if (!document.getElementById("wz-note-css")) {
      var st = document.createElement("style"); st.id = "wz-note-css";
      st.textContent = "#wz-note-date{-webkit-appearance:none;appearance:none;display:block;width:100%;max-width:100%;min-width:0;box-sizing:border-box;min-height:46px;text-align:left}" +
        "#wz-note-date::-webkit-date-and-time-value{text-align:left;margin:0}";
      document.head.appendChild(st);
    }

    var titre = o.querySelector("#wz-note-titre"), res = o.querySelector("#wz-note-res"), dateEl = o.querySelector("#wz-note-date");
    function fermer() { o.remove(); }
    o.addEventListener("click", function (e) { if (e.target === o || (e.target.closest && e.target.closest("[data-x]"))) fermer(); });

    var minuteur = null, trouves = [];
    function afficher() {
      var q = titre.value.trim();
      trouves = q.length >= 3 ? chercher(q) : [];
      res.innerHTML = trouves.map(function (ev, i) {
        return '<button type="button" data-i="' + i + '" style="text-align:left;padding:10px 12px;border-radius:12px;border:1px solid #eadccd;background:#fffaf5;color:#14213D;font-size:14px;cursor:pointer;line-height:1.3;">' +
          '<b>' + esc(ev.title) + '</b><br><span style="font-size:12px;color:#8a4b1f;">' + esc(dateFr(ev.date)) + (ev.place ? " · " + esc(String(ev.place).split(",")[0]) : "") + (villeDe(ev) ? " · <b>" + esc(villeDe(ev)) + "</b>" : "") + '</span></button>';
      }).join("");
    }
    titre.addEventListener("input", function () { choisi = null; clearTimeout(minuteur); minuteur = setTimeout(afficher, 150); });
    res.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest("[data-i]"); if (!b) return;
      var ev = trouves[+b.getAttribute("data-i")]; if (!ev) return;
      choisi = ev;
      titre.value = ev.title;
      // une sortie à venir (ex. une expo encore ouverte) : on propose aujourd'hui, jamais une date future
      dateEl.value = ev.date && ev.date <= auj ? ev.date : auj;
      res.innerHTML = '<div style="font-size:12.5px;color:#2f7d4f;">✓ ' + esc(ev.title) + (ev.place ? " · " + esc(String(ev.place).split(",")[0]) : "") + (villeDe(ev) ? " · " + esc(villeDe(ev)) : "") + '</div>';
      trouves = [];
    });

    var idSouvenir = Math.random().toString(36).slice(2, 10);   // un second essai ne crée pas un second souvenir
    o.querySelector("#wz-note-ok").addEventListener("click", async function () {
      var btn = this, nom = titre.value.replace(/\s+/g, " ").trim().slice(0, 120), mot = o.querySelector("#wz-note-texte").value.trim();
      if (!nom && !mot) { titre.focus(); titre.style.borderColor = "#E85D3D"; return; }
      if (typeof window.__wzSaveSouvenir !== "function") { alert("Le carnet n'est pas encore prêt, réessaie dans un instant."); return; }
      var d = dateEl.value && dateEl.value <= auj ? dateEl.value : auj;
      btn.disabled = true; btn.textContent = "Enregistrement…";
      try {
        var ev = choisi && fold(choisi.title) === fold(nom) ? choisi : null;
        var saved = await window.__wzSaveSouvenir({
          id: idSouvenir,
          text: mot,
          placeName: nom,
          placeId: ev ? ev.id : "",
          lat: ev && ev.lat ? ev.lat : null,
          lng: ev && ev.lng ? ev.lng : null,
          city: ev && ev.city ? ev.city : (typeof state !== "undefined" ? state.city : null),
          category: categorie(ev),
          createdAt: d === auj ? Date.now() : new Date(d + "T12:00:00").getTime(),
          skipWeather: d !== auj // la météo d'aujourd'hui serait fausse pour une sortie passée
        });
        if (!saved) { btn.disabled = false; btn.textContent = "Enregistrer"; return; }
        fermer();
        if (window.__renderSouvenirsScreen && document.getElementById("souvenirs-screen")) window.__renderSouvenirsScreen();
        if (window.__wzCarnetRefresh) window.__wzCarnetRefresh();
      } catch (err) {
        if (o.isConnected) alert(window.__wzSouvenirErreur ? window.__wzSouvenirErreur(err) : "Erreur lors de l'enregistrement, réessaie.");
        btn.disabled = false; btn.textContent = "Enregistrer";
      }
    });
    setTimeout(function () { try { titre.focus(); } catch (e) {} }, 50);
  }
  window.__wzOpenNote = ouvrir;

  // le bouton, en haut du carnet (souvenirs.js recrée l'écran à chaque ouverture)
  function bouton() {
    var sc = document.getElementById("souvenirs-screen");
    if (!sc || sc.querySelector("#wz-note-btn")) return;
    var tabs = sc.querySelector("#souvenirs-city-tabs"); if (!tabs) return;
    var b = document.createElement("button");
    b.type = "button"; b.id = "wz-note-btn";
    b.textContent = "✏️ Noter une sortie (sans photo)";
    b.style.cssText = "display:block;width:100%;margin:0 0 14px;padding:12px 14px;border-radius:14px;border:1px dashed rgba(255,255,255,0.35);background:rgba(255,255,255,0.06);color:#fff;font-size:13.5px;font-weight:700;cursor:pointer;font-family:inherit;text-align:center;";
    b.addEventListener("click", ouvrir);
    tabs.parentNode.insertBefore(b, tabs);
  }
  // on ne surveille que les enfants directs de <body> (là où le carnet s'ajoute) : presque rien à faire
  function go() {
    try { new MutationObserver(bouton).observe(document.body, { childList: true }); } catch (e) {}
    bouton();
  }
  if (document.body) go(); else document.addEventListener("DOMContentLoaded", go);
})();
