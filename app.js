// ---- écran de choix (localiser ou visiter une ville) ----
function initChoiceScreen(show){
  const screen = document.getElementById("choice-screen");
  if (!screen) return;
  if (show !== false) screen.classList.remove("hidden");
 
  const colors = ["#E8604C","#F2C879","#7FA8D9","#ffffff","#C64A38"];
  function makeConfetti(burstEl){
    if (burstEl.children.length > 0) return;
    for (let i = 0; i < 18; i++){
      const el = document.createElement("div");
      el.className = "choice-confetti";
      const angle = (Math.PI*2/18)*i + (Math.random()*0.4);
      const dist = 70 + Math.random()*50;
      el.style.setProperty("--tx", (Math.cos(angle)*dist)+"px");
      el.style.setProperty("--ty", (Math.sin(angle)*dist)+"px");
      el.style.setProperty("--rot", (Math.random()*360)+"deg");
      el.style.background = colors[i % colors.length];
      el.style.borderRadius = ["50%","2px","0"][i % 3];
      burstEl.appendChild(el);
    }
  }
  makeConfetti(document.getElementById("choiceBurst1"));
  makeConfetti(document.getElementById("choiceBurst2"));
 
  function proceedAfterClick(card, callback){
    card.classList.add("clicked");
    setTimeout(() => {
      screen.classList.add("hidden");
      callback();
    }, 550);
  }
 
document.getElementById("choice-locate").onclick = function(){
    proceedAfterClick(this, () => {
      function showArrivalScreen(){
        if (window.__arrivalShow) __arrivalShow();
        else document.getElementById("btn-geoloc").click();
      }
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            state.userPos = { lat: pos.coords.latitude, lng: pos.coords.longitude };
            showArrivalScreen();
          },
          () => { showArrivalScreen(); },
          { timeout: 8000 }
        );
      } else {
        showArrivalScreen();
      }
    });
  };
  document.getElementById("choice-visit").onclick = function(){
    proceedAfterClick(this, () => {
      state.userPos = null;
      if (typeof __hasPickedCity !== "undefined") __hasPickedCity = false;
      renderDiscover();
    });
  };
  const carnetLink = document.getElementById("choice-carnet-link");
  if (carnetLink) {
    carnetLink.onclick = function(){
      screen.classList.add("hidden");
       if (window.__renderSouvenirsScreen) __renderSouvenirsScreen();
    };
  }
}
initChoiceScreen(false);
// What's happen — pilote web (Phase 1)    
// Aucune dépendance externe : tout est en JavaScript natif.
// What's happen — pilote web (Phase 1)
// Aucune dépendance externe : tout est en JavaScript natif.
 
// ---- activation du service worker (PWA) ----
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/service-worker.js").catch(err => {
      console.error("Erreur d'enregistrement du service worker :", err);
    });
  });
}
 
// ---- écran de démarrage animé ----
(function(){
  const colors = ["#E8604C","#F2C879","#7FA8D9","#ffffff","#C64A38"];
  const burst = document.getElementById("splashConfettiBurst");
  if (!burst) return;
  for (let i = 0; i < 26; i++){
    const el = document.createElement("div");
    el.className = "splash-confetti";
    const angle = (Math.PI*2/26)*i + (Math.random()*0.4);
    const dist = 260 + Math.random()*160;
    el.style.setProperty("--tx", (Math.cos(angle)*dist) + "px");
    el.style.setProperty("--ty", (Math.sin(angle)*dist) + "px");
    el.style.setProperty("--rot", (Math.random()*360) + "deg");
    el.style.background = colors[i % colors.length];
    el.style.borderRadius = ["50%","2px","0"][i % 3];
    burst.appendChild(el);
  }
  const finSplash = () => {
    const splash = document.getElementById("splash-screen");
    if (!splash) return;
    splash.remove();
    showBrandIntroScreen();
  };
  // déc. 2026 : quand le bonhomme 3D joue (nouveau/ouverture-3d.js, il couvre tout l'écran jusqu'à la fin de son animation),
  // l'accueil se prépare derrière lui dès que tous les scripts sont prêts, au lieu d'attendre 3,4 s de plus.
  // __wzPrem : accueil rapide (nouveau/premier-ecran.js), le bonhomme est déjà reparti quand ce fichier arrive ; sans cela, les boutons attendaient 3,4 s de trop (2 janvier 2027).
  if (document.getElementById("wz-veil-mascot") || window.__wzPrem) {
    if (document.readyState === "complete") setTimeout(finSplash, 60);
    else document.addEventListener("DOMContentLoaded", () => setTimeout(finSplash, 60));
  } else setTimeout(finSplash, 3400);
})();
 
// ---- écran de bienvenue (photo de ville + accroche + choix) ----
const BRAND_INTRO_PHOTO_CITIES = ["paris","marseille","bordeaux","strasbourg","lille","avignon","nantes","aix"];
let __brandIntroTimer = null;

function showBrandIntroScreen(){
  const screen = document.getElementById("brand-intro-screen");
  if (!screen) { initChoiceScreen(); return; }
  // cet écran est presque toujours passé tout de suite, caché derrière le bonhomme : ses grandes photos (176 Ko la première)
  // retardaient les sorties. On ne les demande que s'il est vraiment resté devant le visiteur.
  setTimeout(() => { if (screen.isConnected && !screen.classList.contains("hidden") && screen.getClientRects().length && !document.getElementById("wz-veil-mascot")) startBrandIntroCarousel(); }, 1500);
  screen.classList.remove("hidden");
}

function hideBrandIntroScreen(){
  const screen = document.getElementById("brand-intro-screen");
  if (!screen) return;
  stopBrandIntroCarousel();
  screen.remove();
}

function updateBrandIntroToday(cityKey){
  const todayEl = document.getElementById("brand-intro-today");
  if (todayEl && typeof CITIES !== "undefined" && CITIES[cityKey]) {
    todayEl.textContent = "Aujourd'hui, à " + CITIES[cityKey].name + "…";
  }
}

function startBrandIntroCarousel(){
  stopBrandIntroCarousel();
  const wrap = document.getElementById("brand-intro-photo");
  if (!wrap || typeof CITY_PHOTOS === "undefined") return;
  const cities = BRAND_INTRO_PHOTO_CITIES.filter(function(k){ return !!CITY_PHOTOS[k]; });
  if (!cities.length) return;
  wrap.innerHTML =
    '<div class="brand-intro-photo-layer" id="brand-intro-layer-0"></div>' +
    '<div class="brand-intro-photo-layer" id="brand-intro-layer-1"></div>' +
    '<div class="brand-intro-beacon" id="brand-intro-beacon"></div>' +
    '<div class="brand-intro-sparkles" id="brand-intro-sparkles">' +
      '<span style="left:48%;top:22%;animation-delay:.1s;"></span>' +
      '<span style="left:53%;top:30%;animation-delay:.5s;"></span>' +
      '<span style="left:44%;top:35%;animation-delay:.2s;"></span>' +
      '<span style="left:58%;top:40%;animation-delay:.7s;"></span>' +
      '<span style="left:40%;top:46%;animation-delay:.35s;"></span>' +
      '<span style="left:61%;top:50%;animation-delay:.05s;"></span>' +
      '<span style="left:46%;top:55%;animation-delay:.6s;"></span>' +
      '<span style="left:56%;top:60%;animation-delay:.25s;"></span>' +
    '</div>';
  const layer0 = document.getElementById("brand-intro-layer-0");
  const layer1 = document.getElementById("brand-intro-layer-1");
   layer0.style.backgroundImage = 'url("' + CITY_PHOTOS[cities[0]] + '")';
  updateBrandIntroToday(cities[0]);
  requestAnimationFrame(function(){
    requestAnimationFrame(function(){ layer0.classList.add("show"); });
  });

  if (cities[0] === "paris") {
    const beacon = document.getElementById("brand-intro-beacon");
    const sparks = document.getElementById("brand-intro-sparkles");
    if (beacon) beacon.classList.add("active");
    if (sparks) sparks.classList.add("active");
    setTimeout(function(){
      if (beacon) beacon.classList.remove("active");
      if (sparks) sparks.classList.remove("active");
    }, 4000);
  }

  let idx = 0;
  __brandIntroTimer = setInterval(function(){
    idx = (idx + 1) % cities.length;
    const showLayer1 = (idx % 2) === 1;
    const back = showLayer1 ? layer1 : layer0;
    const frontEl = showLayer1 ? layer0 : layer1;
       back.style.backgroundImage = 'url("' + CITY_PHOTOS[cities[idx]] + '")';
    back.classList.add("show");
    frontEl.classList.remove("show");
    updateBrandIntroToday(cities[idx]);
  }, 5000);
}

function stopBrandIntroCarousel(){
  if (__brandIntroTimer) { clearInterval(__brandIntroTimer); __brandIntroTimer = null; }
}

// ---- boutons de choix directement sur l'écran de bienvenue ----
function initBrandChoice(){
  const locBtn = document.getElementById("brand-choice-locate");
  const visitBtn = document.getElementById("brand-choice-visit");
  if (locBtn) {
    locBtn.onclick = function(){
      hideBrandIntroScreen();
      navigator.geolocation.getCurrentPosition(
        (pos) => { state.userPos = { lat: pos.coords.latitude, lng: pos.coords.longitude }; },
        () => {}
      );
      if (window.__arrivalShowSearching) {
        __arrivalShowSearching();
        let waited = 0;
        const iv = setInterval(function(){
          waited += 200;
          if (state.userPos || waited >= 8000) {
            clearInterval(iv);
            const ov = document.getElementById("arrival-searching-overlay");
            if (ov) ov.remove();
            if (window.__arrivalShow) __arrivalShow();
          }
        }, 200);
      } else if (window.__arrivalShow) {
        __arrivalShow();
      }
    };
  }
    if (visitBtn) {
    visitBtn.onclick = function(){
      hideBrandIntroScreen();
      state.userPos = null;
      if (typeof __hasPickedCity !== "undefined") __hasPickedCity = false;
      renderDiscover();
    };
  }
}
initBrandChoice();

// ---- sélecteur de langue sur l'écran de bienvenue (avant même "Autour de moi") ----
function initBrandIntroLang(){
  const toggleBtn = document.getElementById("brand-intro-lang-toggle");
  const panel = document.getElementById("brand-intro-flags-row");
  if (!toggleBtn || !panel) return;
  const screen = document.getElementById("brand-intro-screen");
  // Note : à cet instant (chargement initial de la page), la constante `currentLang` plus
  // bas dans ce fichier n'est pas encore déclarée (zone morte temporelle) — on lit donc la
  // langue directement dans localStorage plutôt que via `currentLang.value` pour éviter un
  // ReferenceError qui bloquerait l'exécution du reste du script.
  const storedLang = localStorage.getItem("wh_lang") || "fr";
  panel.querySelectorAll(".flag-btn[data-lang]").forEach(function (btn) {
    if (btn.dataset.lang === storedLang) {
      btn.classList.add("active");
    }
    btn.addEventListener("click", function () {
      if (typeof setLang === "function") setLang(btn.dataset.lang);
      panel.querySelectorAll(".flag-btn[data-lang]").forEach(function (b) {
        b.classList.toggle("active", b === btn);
      });
      panel.style.display = "none";
    });
  });
  toggleBtn.addEventListener("click", function (e) {
    e.stopPropagation();
    panel.style.display = panel.style.display === "none" ? "flex" : "none";
  });
  if (screen) {
    screen.addEventListener("click", function (e) {
      if (panel.style.display !== "none" && !panel.contains(e.target) && e.target !== toggleBtn) {
        panel.style.display = "none";
      }
    });
  }
}
initBrandIntroLang(); 

// ---- écran intro (souvenirs ou découvrir) ----
function initIntroScreen(){
  const intro = document.getElementById("intro-screen");
  if (!intro) { initChoiceScreen(); return; }
  intro.classList.remove("hidden");
  const btnSouvenirs = document.getElementById("intro-btn-souvenirs");
  const btnDiscover = document.getElementById("intro-btn-discover");
  if (btnSouvenirs) {
    btnSouvenirs.onclick = function(){
      intro.classList.add("hidden");
      if (window.__renderSouvenirsScreen) __renderSouvenirsScreen();
      else initChoiceScreen();
    };
  }
  if (btnDiscover) {
    btnDiscover.onclick = function(){
      intro.classList.add("hidden");
      initChoiceScreen();
    };
  }
}
 
// ---- Firebase Authentication ----
// ---- Firebase Authentication ----
const firebaseConfig = {
  apiKey: "AIzaSyCBF51BEU354GbcIAcDVoTSwQHrZ7xHCWQ",
  authDomain: "whazup-46bb4.firebaseapp.com",
  projectId: "whazup-46bb4",
  storageBucket: "whazup-46bb4.firebasestorage.app",
  messagingSenderId: "371962234007",
  appId: "1:371962234007:web:037414d1d756c6b66c15d2"
};
// déc. 2026 : Firebase arrive après l'affichage de l'accueil, voir firebase-apres.js ; auth et db s'utilisent comme avant
const { auth, db } = window.__wzFirebase(firebaseConfig);
// Pas de Google Analytics : les visites sont comptées sans cookie par Cloudflare (home-v2.js).
// Résolu une seule fois, dès qu'un utilisateur (même anonyme) est vraiment disponible sur
// auth.currentUser — sert à éviter qu'un écran lisant Firestore juste après le chargement
// (ex. "Mon carnet"/passeport) ne conclue à tort que l'utilisateur n'a aucune donnée.
window.__authReady = new Promise(function (resolve) { window.__authReadyResolve = resolve; });
function showAccountError(message, bonneNouvelle){
  const el = document.getElementById("account-error");
  el.textContent = message;
  el.style.color = bonneNouvelle ? "#2e7d32" : "#c0392b";   // avant, le vert de « Email envoyé » restait sur les erreurs suivantes
  el.style.display = "block";
}
function hideAccountError(){
  document.getElementById("account-error").style.display = "none";
}
// case vide : on dit laquelle, et on y place le curseur (1er janvier 2027 : des points gris d'exemple faisaient croire que le mot de passe était écrit)
function champManquant(email, password, creation){
  if (email && password) return false;
  document.getElementById(email ? "account-password" : "account-email").focus();
  showAccountError(!email ? "Écris ton email dans la case « Email »."
    : creation ? "Choisis un mot de passe (6 caractères au moins) et écris-le dans la case « Mot de passe »."
    : "Écris ton mot de passe dans la case « Mot de passe » : elle est vide. Compte créé avec Google ? Touche « Continuer avec Google ».");
  return true;
}
function translateAuthError(err){
  const code = err && err.code;
  if (code === "auth/invalid-credential" || code === "auth/wrong-password" || code === "auth/user-not-found") {
    return "Cet email et ce mot de passe ne vont pas ensemble. Compte créé avec Google ? Touche « Continuer avec Google ». Mot de passe perdu ? Touche « Mot de passe oublié ? ». Pas encore de compte ? Touche « Créer un compte ».";
  }
  if (code === "auth/email-already-in-use") {
    return "Un compte existe déjà avec cet email. Touche « Se connecter » avec ton mot de passe, ou « Continuer avec Google » s'il a été créé avec Google.";
  }
  if (code === "auth/weak-password") {
    return "Le mot de passe doit faire au moins 6 caractères.";
  }
  if (code === "auth/invalid-email") {
    return "Cette adresse email n'est pas valide.";
  }
  return (err && err.message) || "Une erreur est survenue, réessaie.";
}
function closeAccountModalAndResume(){
  document.getElementById("account-modal").classList.add("hidden");
  const gateMsg = document.getElementById("account-gate-msg");
  if (gateMsg) gateMsg.classList.add("hidden");
  if (window.__pendingFriendInviteUid) {
    const inviteUid = window.__pendingFriendInviteUid;
    const inviteEmail = window.__pendingFriendInviteEmail;
    window.__pendingFriendInviteUid = null;
    window.__pendingFriendInviteEmail = null;
    if (typeof window.__createFriendship === "function") {
      window.__createFriendship(inviteUid, inviteEmail).then(function(ok){
        if (ok && typeof showShareToast === "function") showShareToast("✓ Ami ajouté !");
      });
    }
  }
  if (state.pendingEventId) {
    const id = state.pendingEventId;
    state.pendingEventId = null;
    openDetail(id);
  }
}

// ---- barre de navigation inférieure partagée entre les écrans (Découvre/Explore/Visite/Mémorise/Partage) ----
// Évite de dupliquer ce bloc HTML + sa logique de clic dans chaque écran (arrival-screen.js,
// souvenirs.js, guided-quest.js) : un seul endroit à corriger si on ajoute/modifie un onglet.
function wzNavbarHtml(activeKey) {
  const items = [
    { key: "decouvre", icon: "🧭", label: "Découvre" },
    { key: "explore", icon: "🗺️", label: "Explore" },
    { key: "visite", icon: "🏙️", label: "Visite" },
       { key: "memorise", icon: "📖", label: "Souvenirs" },
    { key: "partage", icon: "🔗", label: "Partage" },
  ];
  return '<div class="wz-navbar" style="position:fixed; left:0; right:0; bottom:0; display:flex; align-items:center; justify-content:space-around; padding:12px 10px calc(12px + env(safe-area-inset-bottom, 0px)); background:rgba(9,13,26,0.85); backdrop-filter:blur(6px); border-top:1px solid rgba(255,255,255,0.08); z-index:2;">' +
    items.map(function (it) {
      const active = it.key === activeKey;
      const color = active ? "#F2864B" : "#5C6690";
      const weight = active ? 700 : 600;
      return '<div class="wz-navbar-item" data-nav="' + it.key + '" role="button" tabindex="0" aria-label="' + it.label + '"' + (active ? ' aria-current="page"' : "") + ' style="display:flex; flex-direction:column; align-items:center; gap:4px; color:' + color + '; cursor:pointer;"><span style="font-size:16px;" aria-hidden="true">' + it.icon + '</span><span style="font-size:9.5px; font-weight:' + weight + ';">' + it.label + '</span></div>';
    }).join("") +
    "</div>";
}

// container : élément DOM qui contient les .wz-navbar-item (l'overlay/écran lui-même).
// onLeave : fonction appelée pour fermer cet écran avant de naviguer (pas appelée pour "partage",
// qui ne quitte pas l'écran courant).
function wzNavbarBind(container, onLeave) {
  container.querySelectorAll(".wz-navbar-item").forEach(function (item) {
    function activate() {
      const nav = item.dataset.nav;
      if (nav === "partage") { if (window.__arrivalShareCity) __arrivalShareCity(); return; }
      if (typeof onLeave === "function") onLeave();
      if (nav === "decouvre") { if (window.__arrivalShow) __arrivalShow(); }
      else if (nav === "explore") { if (window.__exploreOpen) __exploreOpen(); }
      else if (nav === "visite") { if (window.__arrivalShowCityView) __arrivalShowCityView(); }
      else if (nav === "memorise") { if (window.__renderSouvenirsScreen) __renderSouvenirsScreen(); }
    }
    item.addEventListener("click", activate);
    // accessibilité clavier : ces onglets sont des <div role="button">, pas de vrais <button>,
    // donc Entrée/Espace ne les déclenchent pas nativement.
    item.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); activate(); }
    });
  });
}

// ---- met en forme le texte renvoyé par "✨ Whazup enrichi" (qui contient du Markdown simple) ----
// pour affichage HTML sûr : échappe le HTML puis convertit gras/titres/listes en vraies balises.
function whazupEnrichiToHtml(text){
  if (!text) return "";
  let out = String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  out = out.replace(/^#{1,3}\s+(.+)$/gm, '<div style="font-weight:800; font-size:1.08em; margin:6px 0 2px;">$1</div>');
  out = out.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/^[-•]\s+(.+)$/gm, "• $1");
  out = out.replace(/\n/g, "<br>");
  return out;
}
// Déjà connecté sur ce téléphone : Firebase met de 1 à 4 s à retrouver le compte. En attendant, « On retrouve ton compte… » au lieu du formulaire de connexion.
// Sans réponse après 12 s (réseau perdu), le formulaire revient. Seule trace gardée sur le téléphone : « un compte était ouvert » (ni email, ni nom).
let compteAttente = null;
function compteCherche(oui){
  const mot = document.getElementById("account-cherche"), form = document.getElementById("account-logged-out");
  clearTimeout(compteAttente);
  if (!mot || !form) return;
  mot.classList.toggle("hidden", !oui); form.classList.toggle("hidden", oui);
  if (oui) compteAttente = setTimeout(() => compteCherche(false), 12000);
}
function renderAccountState(user){
  const loggedOut = document.getElementById("account-logged-out");
  const loggedIn = document.getElementById("account-logged-in");
  const accountBtn = document.getElementById("btn-account");
  compteCherche(false);
  try { if (user && !user.isAnonymous) localStorage.setItem("wz_compte", "1"); else localStorage.removeItem("wz_compte"); } catch (e) {}
  if (user && !user.isAnonymous){
    loggedOut.classList.add("hidden");
    loggedIn.classList.remove("hidden");
    document.getElementById("account-user-email").textContent = user.email;
    if (accountBtn) accountBtn.textContent = "👤✓";
    const modBtn = document.getElementById("btn-open-moderation");
    if (modBtn) modBtn.classList.toggle("hidden", user.email !== "ericbrunebarbe@gmail.com");
    // administrateur : nombre de demandes en attente, sur le bouton « Modération »
    if (modBtn && user.email === "ericbrunebarbe@gmail.com") db.collection("communityEvents").where("status", "==", "pending").get().then(s => { modBtn.textContent = "🛡️ Modération" + (s.size ? " (" + s.size + ")" : ""); }).catch(() => {});
    // raccourci « Mes validations » (administrateur seulement) : ouvre la Modération directement sur ce qui a été validé
    let mv = document.getElementById("btn-mes-validations");
    if (modBtn && !mv){ mv = document.createElement("button"); mv.type = "button"; mv.id = "btn-mes-validations"; mv.className = modBtn.className; mv.style.cssText = "margin-bottom:8px;"; mv.textContent = "✅ Mes validations"; modBtn.after(mv); mv.onclick = () => window.__wzMesValidations && window.__wzMesValidations(); }
    if (mv) mv.classList.toggle("hidden", user.email !== "ericbrunebarbe@gmail.com");
    renderProfileStats();
   } else {
    loggedOut.classList.remove("hidden");
    loggedIn.classList.add("hidden");
    if (accountBtn) accountBtn.textContent = "👤";
  }
}

// ---- "Mon profil" : quelques compteurs agrégés à partir de données déjà en base (aucune
// nouvelle donnée à saisir ni à maintenir), affichés dans la fenêtre "Mon compte". ----
// favoris et lieux visités : réécrits à chaque changement (ceux du compte arrivent après l'ouverture de la fenêtre, qui restait à « 0 favoris »)
function majCompteurs(){
  const lieuxEl = document.getElementById("account-stat-lieux"), favorisEl = document.getElementById("account-stat-favoris");
  const ecrire = (el, n) => { if (el && el.textContent !== String(n)) el.textContent = String(n); };
  ecrire(lieuxEl, state.visitedEvents.size);
  ecrire(favorisEl, window.__nvFavN ? window.__nvFavN() : state.favorites.size);   // __nvFavN : sans les sorties passées ou retirées (nouveau/favoris.js)
}
async function renderProfileStats(){
  const villesEl = document.getElementById("account-stat-villes");
  const souvenirsEl = document.getElementById("account-stat-souvenirs");
  if (!villesEl) return;
  majCompteurs();
  if (typeof window.__loadSouvenirs === "function") {
    try {
      const list = await window.__loadSouvenirs();
      if (list) {
        souvenirsEl.textContent = list.length;
        const villesSet = new Set(list.map(function (s) { return s.city; }).filter(Boolean));
        villesEl.textContent = villesSet.size;
      }
    } catch (e) {
      // Pas bloquant : les compteurs restent affichés avec leur valeur précédente ("–" au pire).
    }
  }
}
// ---- synchronisation avec le compte (Firestore) ----
function syncToCloud(){
  const user = auth.currentUser;
  if (!user) return;
  db.collection("users").doc(user.uid).set({
    favorites: [...state.favorites],
    loyalty: state.loyalty,
    visitedEvents: [...state.visitedEvents],
  }, { merge: true }).catch(err => console.error("Erreur de synchronisation :", err));
}
 
// fusionner : la personne vient de se connecter après avoir gardé des sorties sans compte -> on ajoute ses favoris de l'appareil à ceux du compte
// (sauf « deja » : ceux d'un compte quitté juste avant, qui ne doivent pas passer dans un autre compte)
function loadFromCloud(user, fusionner, deja){
  db.collection("users").doc(user.uid).get().then(doc => {
    if (doc.exists){
      const data = doc.data();
      if (Array.isArray(data.favorites)) state.favorites = new Set(fusionner ? data.favorites.concat([...state.favorites].filter(id => !(deja && deja.has(id)))) : data.favorites);
      if (Array.isArray(data.visitedEvents)) state.visitedEvents = new Set(data.visitedEvents);
      if (data.loyalty && typeof data.loyalty.points === "number") state.loyalty = data.loyalty;
      saveFavorites();
      saveVisitedEvents();
      saveLoyalty();
    } else {
      syncToCloud();
    }
    renderDiscover();
    renderLoyalty();
    if (!document.getElementById("view-favorites").classList.contains("hidden")) renderFavorites();
   }).catch(err => console.error("Erreur de chargement cloud :", err));
}
// ---- traduction FR/EN de l'interface (pas du contenu des événements) ----
const TRANSLATIONS = {
  en: {
    "＋ Publier": "＋ Post",
    "＋ Publie ton événement": "＋ Publish an event",
    "Publier": "Post",
    "Explorer": "Explore",
    "Favoris": "Favorites",
    "📍 Ma position": "📍 My location",
    "Ville sélectionnée": "Selected city",
    "Position détectée": "Location detected",
    "📸 Mes photos de": "📸 My photos of",
    "Je suis intéressé(e)": "I'm interested",
    "✓ Tu es intéressé(e)": "✓ You're interested",
    "✅ J'y étais (+3 pts)": "✅ I was there (+3 pts)",
    "✅ Confirmé — merci !": "✅ Confirmed — thanks!",
    "📤 Inviter un ami (il reçoit 10 pts de bienvenue)": "📤 Invite a friend (they get 10 welcome pts)",
    "❤️ Mes favoris": "❤️ My favorites",
    "Tu n'as pas encore de favoris. Ouvre un événement et appuie sur le cœur pour l'ajouter ici.": "You don't have any favorites yet. Open an event and tap the heart to add it here.",
    "Publie ton événement": "Publish an event",
    "Publier l'événement": "Publish event",
    "📩 Recevoir les nouveaux événements par email": "📩 Get new events by email",
    "Événement envoyé !": "Event submitted!",
    "Retour à l'accueil": "Back to home",
    "⚙️ Filtres": "⚙️ Filters",
    "Catégories :": "Categories:",
    "Rayon rapide :": "Quick radius:",
    "Rayon précis :": "Precise radius:",
    "Tous": "All",
    "Arrondissement :": "District:",
    "Aucun événement ne correspond à ces filtres pour le moment. Essaie d'élargir le rayon ou les catégories.": "No events match these filters right now. Try widening the radius or categories.",
    "📸 Ajouter une photo": "📸 Add a photo",
    "＋ Ajouter une photo": "＋ Add a photo",
    "Pas encore de souvenir ici. Ajoute une photo pour commencer !": "No memories here yet. Add a photo to get started!",
    "☰ Voir la liste": "☰ See the list",
    "Changer de ville": "Change city",
    "🗺️ Carte": "🗺️ Map",
    "☰ Liste": "☰ List",
    "← Retour aux choix": "← Back to choices",
    "← Retour": "← Back",
    "Favori": "Favorite",
    "J'y étais": "I was there",
    "Confirmé !": "Confirmed!",
    "Souvenir": "Memory",
    "Ton événement sera visible par tous les utilisateurs de Whazup après une validation rapide (généralement sous 24h).": "Your event will be visible to all Whazup users after a quick review (usually within 24h).",
    "Titre": "Title",
    "Catégorie": "Category",
    "Date": "Date",
    "Heure": "Time",
    "Ville": "City",
    "Lieu précis": "Exact location",
    "Description": "Description",
    "Photo (optionnel)": "Photo (optional)",
    "Ex. Marché nocturne provençal": "E.g. Provençal night market",
    "Adresse ou nom du lieu": "Address or venue name",
    "Quelques mots sur l'événement…": "A few words about the event…",
    "Il sera visible par tous après validation (généralement sous 24h). Merci pour ta contribution !": "It will be visible to everyone after review (usually within 24h). Thanks for your contribution!",
    "Souvenirs": "Memories",
    "📸 Mes photos": "📸 My photos",
    "Ces photos restent sur cet appareil, dans ce navigateur — elles ne sont pas partagées avec les autres utilisateurs pour le moment.": "These photos stay on this device, in this browser — they are not shared with other users for now.",
     "🗑️ Supprimer cette photo": "🗑️ Delete this photo",
    "🔍 Rechercher un événement...": "🔍 Search for an event...",
    "📍 Tu es à": "📍 You are in",
    "Ta position actuelle": "Your current location",
    "← glissez pour voir plus loin →": "← swipe to see further →",
    "Une nouvelle journée commence à {city}. Par quoi on démarre ?": "A new day is starting in {city}. What should we start with?",
    "Il est {time} à {city}. Qu'est-ce qu'on fait de cet après-midi ?": "It's {time} in {city}. What are we doing this afternoon?",
    "Le soleil décline sur {city}. Qu'est-ce qu'on fait de cette soirée ?": "The sun is setting over {city}. What are we doing tonight?",
    "{city} s'anime pour la nuit. Qu'est-ce qui te tente ?": "{city} comes alive at night. What are you in the mood for?",
    "Envie de découvrir {city} ce matin ?": "Feel like exploring {city} this morning?",
    "Envie de découvrir {city} cet après-midi ?": "Feel like exploring {city} this afternoon?",
    "Envie de découvrir {city} ce soir ?": "Feel like exploring {city} tonight?",
    "Envie de découvrir {city} cette nuit ?": "Feel like exploring {city} right now?",
    "📍 Changer de ville": "📍 Change city",
    "Autour de moi": "Nearby",
    "Surprends-moi": "Surprise me",
    "Tout voir": "See all",
        "Mon carnet": "My journal",
    "Nouveautés": "New finds",
    "⭐ À LA UNE": "⭐ FEATURED",
    "← Retour aux 3 choix": "← Back to the 3 choices",
    "Accepter": "Accept",
    "Ajoute des amis pour pouvoir leur proposer cette sortie.": "Add friends so you can invite them to this outing.",
    "Ajouter un ami par email": "Add a friend by email",
    "Ami Whazup": "Whazup friend",
    "Annuler": "Cancel",
    "Aucun utilisateur Whazup avec cet email (il doit s'être connecté au moins une fois avec un compte).": "No Whazup user with that email (they must have signed in at least once with an account).",
    "Aucune proposition pour l'instant.": "No proposals yet.",
    "C'est ton propre email !": "That's your own email!",
    "Changer": "Change",
    "Chargement...": "Loading...",
    "Cherche un email ci-dessus, ou envoie ton lien d'invitation !": "Search an email above, or send your invite link!",
    "Chercher": "Search",
    "Connecte-toi avec un vrai compte pour devenir ami, puis rouvre ce lien.": "Sign in with a real account to become friends, then reopen this link.",
    "Connecte-toi avec un vrai compte pour inviter des amis.": "Sign in with a real account to invite friends.",
    "Connecte-toi avec un vrai compte pour proposer une sortie à tes amis.": "Sign in with a real account to propose an outing to your friends.",
    "Connexion impossible pour l'instant.": "Can't connect right now.",
    "Demandes reçues": "Requests received",
    "Déjà ami": "Already friends",
    "En attente": "Pending",
    "Envoi...": "Sending...",
    "Envoyer": "Send",
    "Fermer": "Close",
    "Impossible d'ajouter cet ami pour le moment.": "Can't add this friend right now.",
    "Impossible d'envoyer la demande pour le moment.": "Can't send the request right now.",
    "Impossible d'envoyer la proposition pour le moment.": "Can't send the proposal right now.",
    "Lien": "Link",
    "Mes amis": "My friends",
    "Non": "No",
    "On te propose": "You've been invited",
    "Oui": "Yes",
    "Pas encore d'amis sur Whazup": "No friends on Whazup yet",
    "Peut-être": "Maybe",
    "Plus tard": "Later",
    "Proposer": "Propose",
    "Proposer à mes amis": "Propose to my friends",
    "Proposé par": "Proposed by",
    "Recherche...": "Searching...",
    "Refuser": "Decline",
    "Rejoins-moi sur Whazup pour qu'on organise nos sorties ensemble ! ": "Join me on Whazup so we can plan outings together! ",
    "Retirer": "Remove",
    "Retirer cet ami ?": "Remove this friend?",
    "Sortie": "Outing",
    "Ta réponse :": "Your answer:",
    "Tes propositions": "Your proposals",
    "Tu n'as pas encore d'amis sur Whazup.": "You don't have any friends on Whazup yet.",
    "Un utilisateur Whazup": "A Whazup user",
    "Vérifie ta connexion internet et réessaie.": "Check your internet connection and try again.",
    "ami(s) !": "friend(s)!",
    "email@exemple.com": "email@example.com",
    "ont répondu": "have answered",
    "souhaite devenir ton ami sur Whazup, pour organiser des sorties ensemble.": "wants to be your friend on Whazup, to plan outings together.",
    "un ami": "a friend",
    "✓ Ami ajouté !": "✓ Friend added!",
    "✓ Envoyée": "✓ Sent",
    "✓ Lien copié ! Envoie-le à un ami.": "✓ Link copied! Send it to a friend.",
    "✓ Proposition envoyée à": "✓ Proposal sent to",
  }, 
  es: {
    "＋ Publier": "＋ Publicar",
    "＋ Publie ton événement": "＋ Publicar un evento",
    "Publier": "Publicar",
    "Explorer": "Explorar",
    "Favoris": "Favoritos",
    "📍 Ma position": "📍 Mi ubicación",
    "Ville sélectionnée": "Ciudad seleccionada",
    "Position détectée": "Ubicación detectada",
    "📸 Mes photos de": "📸 Mis fotos de",
    "Je suis intéressé(e)": "Me interesa",
    "✓ Tu es intéressé(e)": "✓ Te interesa",
    "✅ J'y étais (+3 pts)": "✅ Estuve allí (+3 pts)",
    "✅ Confirmé — merci !": "✅ Confirmado — ¡gracias!",
    "📤 Inviter un ami (il reçoit 10 pts de bienvenue)": "📤 Invitar a un amigo (recibe 10 pts de bienvenida)",
    "❤️ Mes favoris": "❤️ Mis favoritos",
    "Tu n'as pas encore de favoris. Ouvre un événement et appuie sur le cœur pour l'ajouter ici.": "Aún no tienes favoritos. Abre un evento y pulsa el corazón para añadirlo aquí.",
    "Publie ton événement": "Publicar un evento",
    "Publier l'événement": "Publicar el evento",
    "📩 Recevoir les nouveaux événements par email": "📩 Recibir nuevos eventos por email",
    "Événement envoyé !": "¡Evento enviado!",
    "Retour à l'accueil": "Volver al inicio",
    "⚙️ Filtres": "⚙️ Filtros",
    "Catégories :": "Categorías:",
    "Rayon rapide :": "Radio rápido:",
    "Rayon précis :": "Radio preciso:",
    "Tous": "Todos",
    "Arrondissement :": "Distrito:",
    "Aucun événement ne correspond à ces filtres pour le moment. Essaie d'élargir le rayon ou les catégories.": "Ningún evento coincide con estos filtros por ahora. Prueba a ampliar el radio o las categorías.",
    "📸 Ajouter une photo": "📸 Añadir una foto",
    "＋ Ajouter une photo": "＋ Añadir una foto",
    "Pas encore de souvenir ici. Ajoute une photo pour commencer !": "Aún no hay recuerdos aquí. ¡Añade una foto para empezar!",
    "☰ Voir la liste": "☰ Ver la lista",
    "Changer de ville": "Cambiar de ciudad",
    "🗺️ Carte": "🗺️ Mapa",
    "☰ Liste": "☰ Lista",
    "← Retour aux choix": "← Volver a las opciones",
    "← Retour": "← Atrás",
    "Favori": "Favorito",
    "J'y étais": "Estuve allí",
    "Confirmé !": "¡Confirmado!",
    "Souvenir": "Recuerdo",
    "Ton événement sera visible par tous les utilisateurs de Whazup après une validation rapide (généralement sous 24h).": "Tu evento será visible para todos los usuarios de Whazup tras una validación rápida (normalmente en menos de 24h).",
    "Titre": "Título",
    "Catégorie": "Categoría",
    "Date": "Fecha",
    "Heure": "Hora",
    "Ville": "Ciudad",
    "Lieu précis": "Ubicación exacta",
    "Description": "Descripción",
    "Photo (optionnel)": "Foto (opcional)",
    "Ex. Marché nocturne provençal": "Ej. Mercado nocturno provenzal",
    "Adresse ou nom du lieu": "Dirección o nombre del lugar",
    "Quelques mots sur l'événement…": "Unas palabras sobre el evento…",
    "Il sera visible par tous après validation (généralement sous 24h). Merci pour ta contribution !": "Será visible para todos tras la validación (normalmente en menos de 24h). ¡Gracias por tu contribución!",
    "Souvenirs": "Recuerdos",
    "📸 Mes photos": "📸 Mis fotos",
    "Ces photos restent sur cet appareil, dans ce navigateur — elles ne sont pas partagées avec les autres utilisateurs pour le moment.": "Estas fotos permanecen en este dispositivo, en este navegador — no se comparten con otros usuarios por ahora.",
    "🗑️ Supprimer cette photo": "🗑️ Eliminar esta foto",
    "🔍 Rechercher un événement...": "🔍 Buscar un evento...",
    "📍 Tu es à": "📍 Estás en",
    "Ta position actuelle": "Tu ubicación actual",
    "← glissez pour voir plus loin →": "← desliza para ver más →",
    "Accepter": "Aceptar",
    "Ajoute des amis pour pouvoir leur proposer cette sortie.": "Añade amigos para poder proponerles esta salida.",
    "Ajouter un ami par email": "Añadir un amigo por email",
    "Ami Whazup": "Amigo de Whazup",
    "Annuler": "Cancelar",
    "Aucun utilisateur Whazup avec cet email (il doit s'être connecté au moins une fois avec un compte).": "Ningún usuario de Whazup con ese email (debe haber iniciado sesión al menos una vez con una cuenta).",
    "Aucune proposition pour l'instant.": "Ninguna propuesta por ahora.",
    "C'est ton propre email !": "¡Es tu propio email!",
    "Changer": "Cambiar",
    "Chargement...": "Cargando...",
    "Cherche un email ci-dessus, ou envoie ton lien d'invitation !": "Busca un email arriba, ¡o envía tu enlace de invitación!",
    "Chercher": "Buscar",
    "Connecte-toi avec un vrai compte pour devenir ami, puis rouvre ce lien.": "Inicia sesión con una cuenta real para haceros amigos, luego vuelve a abrir este enlace.",
    "Connecte-toi avec un vrai compte pour inviter des amis.": "Inicia sesión con una cuenta real para invitar amigos.",
    "Connecte-toi avec un vrai compte pour proposer une sortie à tes amis.": "Inicia sesión con una cuenta real para proponer una salida a tus amigos.",
    "Connexion impossible pour l'instant.": "No se puede conectar por ahora.",
    "Demandes reçues": "Solicitudes recibidas",
    "Déjà ami": "Ya sois amigos",
    "En attente": "Pendiente",
    "Envoi...": "Enviando...",
    "Envoyer": "Enviar",
    "Fermer": "Cerrar",
    "Impossible d'ajouter cet ami pour le moment.": "No se puede añadir a este amigo por ahora.",
    "Impossible d'envoyer la demande pour le moment.": "No se puede enviar la solicitud por ahora.",
    "Impossible d'envoyer la proposition pour le moment.": "No se puede enviar la propuesta por ahora.",
    "Lien": "Enlace",
    "Mes amis": "Mis amigos",
    "Non": "No",
    "On te propose": "Te proponen",
    "Oui": "Sí",
    "Pas encore d'amis sur Whazup": "Aún no tienes amigos en Whazup",
    "Peut-être": "Quizás",
    "Plus tard": "Más tarde",
    "Proposer": "Proponer",
    "Proposer à mes amis": "Proponer a mis amigos",
    "Proposé par": "Propuesto por",
    "Recherche...": "Buscando...",
    "Refuser": "Rechazar",
    "Rejoins-moi sur Whazup pour qu'on organise nos sorties ensemble ! ": "¡Únete a mí en Whazup para organizar nuestras salidas juntos! ",
    "Retirer": "Eliminar",
    "Retirer cet ami ?": "¿Eliminar a este amigo?",
    "Sortie": "Salida",
    "Ta réponse :": "Tu respuesta:",
    "Tes propositions": "Tus propuestas",
    "Tu n'as pas encore d'amis sur Whazup.": "Aún no tienes amigos en Whazup.",
    "Un utilisateur Whazup": "Un usuario de Whazup",
    "Vérifie ta connexion internet et réessaie.": "Comprueba tu conexión a internet e inténtalo de nuevo.",
    "ami(s) !": "¡amigo(s)!",
    "email@exemple.com": "email@ejemplo.com",
    "ont répondu": "han respondido",
    "souhaite devenir ton ami sur Whazup, pour organiser des sorties ensemble.": "quiere ser tu amigo en Whazup, para organizar salidas juntos.",
    "un ami": "un amigo",
    "✓ Ami ajouté !": "✓ ¡Amigo añadido!",
    "✓ Envoyée": "✓ Enviada",
    "✓ Lien copié ! Envoie-le à un ami.": "✓ ¡Enlace copiado! Envíaselo a un amigo.",
    "✓ Proposition envoyée à": "✓ Propuesta enviada a",
  },
  de: {
    "＋ Publier": "＋ Veröffentlichen",
    "＋ Publie ton événement": "＋ Event veröffentlichen",
    "Publier": "Veröffentlichen",
    "Explorer": "Entdecken",
    "Favoris": "Favoriten",
    "📍 Ma position": "📍 Mein Standort",
    "Ville sélectionnée": "Ausgewählte Stadt",
    "Position détectée": "Standort erkannt",
    "📸 Mes photos de": "📸 Meine Fotos von",
    "Je suis intéressé(e)": "Ich bin interessiert",
    "✓ Tu es intéressé(e)": "✓ Du bist interessiert",
    "✅ J'y étais (+3 pts)": "✅ Ich war dort (+3 Pkt.)",
    "✅ Confirmé — merci !": "✅ Bestätigt — danke!",
    "📤 Inviter un ami (il reçoit 10 pts de bienvenue)": "📤 Freund einladen (erhält 10 Willkommenspunkte)",
    "❤️ Mes favoris": "❤️ Meine Favoriten",
    "Tu n'as pas encore de favoris. Ouvre un événement et appuie sur le cœur pour l'ajouter ici.": "Du hast noch keine Favoriten. Öffne ein Event und tippe auf das Herz, um es hier hinzuzufügen.",
    "Publie ton événement": "Event veröffentlichen",
    "Publier l'événement": "Event veröffentlichen",
    "📩 Recevoir les nouveaux événements par email": "📩 Neue Events per E-Mail erhalten",
    "Événement envoyé !": "Event gesendet!",
    "Retour à l'accueil": "Zurück zur Startseite",
    "⚙️ Filtres": "⚙️ Filter",
    "Catégories :": "Kategorien:",
    "Rayon rapide :": "Schneller Radius:",
    "Rayon précis :": "Genauer Radius:",
    "Tous": "Alle",
    "Arrondissement :": "Bezirk:",
    "Aucun événement ne correspond à ces filtres pour le moment. Essaie d'élargir le rayon ou les catégories.": "Derzeit passt kein Event zu diesen Filtern. Versuche, den Radius oder die Kategorien zu erweitern.",
    "📸 Ajouter une photo": "📸 Foto hinzufügen",
    "＋ Ajouter une photo": "＋ Foto hinzufügen",
     "Pas encore de souvenir ici. Ajoute une photo pour commencer !": "Noch keine Erinnerungen hier. Füge ein Foto hinzu, um zu starten!",
    "☰ Voir la liste": "☰ Liste anzeigen",
    "Changer de ville": "Stadt wechseln",
    "🗺️ Carte": "🗺️ Karte",
    "☰ Liste": "☰ Liste",
    "← Retour aux choix": "← Zurück zur Auswahl",
    "← Retour": "← Zurück",
    "Favori": "Favorit",
    "J'y étais": "Ich war dort",
    "Confirmé !": "Bestätigt!",
    "Souvenir": "Erinnerung",
    "Ton événement sera visible par tous les utilisateurs de Whazup après une validation rapide (généralement sous 24h).": "Dein Event wird nach einer schnellen Prüfung (meist innerhalb von 24 Std.) für alle Whazup-Nutzer sichtbar.",
    "Titre": "Titel",
    "Catégorie": "Kategorie",
    "Date": "Datum",
    "Heure": "Uhrzeit",
    "Ville": "Stadt",
    "Lieu précis": "Genauer Ort",
    "Description": "Beschreibung",
    "Photo (optionnel)": "Foto (optional)",
    "Ex. Marché nocturne provençal": "Z. B. Provenzalischer Nachtmarkt",
    "Adresse ou nom du lieu": "Adresse oder Name des Orts",
    "Quelques mots sur l'événement…": "Ein paar Worte zum Event…",
    "Il sera visible par tous après validation (généralement sous 24h). Merci pour ta contribution !": "Es wird nach der Prüfung (meist innerhalb von 24 Std.) für alle sichtbar sein. Danke für deinen Beitrag!",
    "Souvenirs": "Erinnerungen",
    "📸 Mes photos": "📸 Meine Fotos",
    "Ces photos restent sur cet appareil, dans ce navigateur — elles ne sont pas partagées avec les autres utilisateurs pour le moment.": "Diese Fotos bleiben auf diesem Gerät, in diesem Browser — sie werden derzeit nicht mit anderen Nutzern geteilt.",
    "🗑️ Supprimer cette photo": "🗑️ Dieses Foto löschen",
    "🔍 Rechercher un événement...": "🔍 Nach einem Event suchen...",
    "📍 Tu es à": "📍 Du bist in",
    "Ta position actuelle": "Dein aktueller Standort",
      "← glissez pour voir plus loin →": "← wischen, um mehr zu sehen →",
    "Accepter": "Annehmen",
    "Ajoute des amis pour pouvoir leur proposer cette sortie.": "Füge Freunde hinzu, um ihnen diesen Ausflug vorzuschlagen.",
    "Ajouter un ami par email": "Freund per E-Mail hinzufügen",
    "Ami Whazup": "Whazup-Freund",
    "Annuler": "Abbrechen",
    "Aucun utilisateur Whazup avec cet email (il doit s'être connecté au moins une fois avec un compte).": "Kein Whazup-Nutzer mit dieser E-Mail-Adresse (er muss sich mindestens einmal mit einem Konto angemeldet haben).",
    "Aucune proposition pour l'instant.": "Noch keine Vorschläge.",
    "C'est ton propre email !": "Das ist deine eigene E-Mail-Adresse!",
    "Changer": "Ändern",
    "Chargement...": "Wird geladen...",
    "Cherche un email ci-dessus, ou envoie ton lien d'invitation !": "Suche oben nach einer E-Mail-Adresse oder sende deinen Einladungslink!",
    "Chercher": "Suchen",
    "Connecte-toi avec un vrai compte pour devenir ami, puis rouvre ce lien.": "Melde dich mit einem echten Konto an, um Freunde zu werden, und öffne diesen Link dann erneut.",
    "Connecte-toi avec un vrai compte pour inviter des amis.": "Melde dich mit einem echten Konto an, um Freunde einzuladen.",
    "Connecte-toi avec un vrai compte pour proposer une sortie à tes amis.": "Melde dich mit einem echten Konto an, um deinen Freunden einen Ausflug vorzuschlagen.",
    "Connexion impossible pour l'instant.": "Momentan keine Verbindung möglich.",
    "Demandes reçues": "Erhaltene Anfragen",
    "Déjà ami": "Bereits befreundet",
    "En attente": "Ausstehend",
    "Envoi...": "Wird gesendet...",
    "Envoyer": "Senden",
    "Fermer": "Schließen",
    "Impossible d'ajouter cet ami pour le moment.": "Dieser Freund kann derzeit nicht hinzugefügt werden.",
    "Impossible d'envoyer la demande pour le moment.": "Die Anfrage kann derzeit nicht gesendet werden.",
    "Impossible d'envoyer la proposition pour le moment.": "Der Vorschlag kann derzeit nicht gesendet werden.",
    "Lien": "Link",
    "Mes amis": "Meine Freunde",
    "Non": "Nein",
    "On te propose": "Dir wird vorgeschlagen",
    "Oui": "Ja",
    "Pas encore d'amis sur Whazup": "Noch keine Freunde auf Whazup",
    "Peut-être": "Vielleicht",
    "Plus tard": "Später",
    "Proposer": "Vorschlagen",
    "Proposer à mes amis": "Meinen Freunden vorschlagen",
    "Proposé par": "Vorgeschlagen von",
    "Recherche...": "Suche läuft...",
    "Refuser": "Ablehnen",
    "Rejoins-moi sur Whazup pour qu'on organise nos sorties ensemble ! ": "Komm zu mir auf Whazup, damit wir unsere Ausflüge gemeinsam planen können! ",
    "Retirer": "Entfernen",
    "Retirer cet ami ?": "Diesen Freund entfernen?",
    "Sortie": "Ausflug",
    "Ta réponse :": "Deine Antwort:",
    "Tes propositions": "Deine Vorschläge",
    "Tu n'as pas encore d'amis sur Whazup.": "Du hast noch keine Freunde auf Whazup.",
    "Un utilisateur Whazup": "Ein Whazup-Nutzer",
    "Vérifie ta connexion internet et réessaie.": "Überprüfe deine Internetverbindung und versuche es erneut.",
    "ami(s) !": "Freund(e)!",
    "email@exemple.com": "email@beispiel.com",
    "ont répondu": "haben geantwortet",
    "souhaite devenir ton ami sur Whazup, pour organiser des sorties ensemble.": "möchte auf Whazup mit dir befreundet sein, um gemeinsam Ausflüge zu planen.",
    "un ami": "ein Freund",
    "✓ Ami ajouté !": "✓ Freund hinzugefügt!",
    "✓ Envoyée": "✓ Gesendet",
    "✓ Lien copié ! Envoie-le à un ami.": "✓ Link kopiert! Sende ihn an einen Freund.",
    "✓ Proposition envoyée à": "✓ Vorschlag gesendet an",
  },
  it: {  
    "＋ Publier": "＋ Pubblica",
    "＋ Publie ton événement": "＋ Pubblica un evento",
    "Publier": "Pubblica",
    "Explorer": "Esplora",
    "Favoris": "Preferiti",
    "📍 Ma position": "📍 La mia posizione",
    "Ville sélectionnée": "Città selezionata",
    "Position détectée": "Posizione rilevata",
    "📸 Mes photos de": "📸 Le mie foto di",
    "Je suis intéressé(e)": "Sono interessato/a",
    "✓ Tu es intéressé(e)": "✓ Sei interessato/a",
    "✅ J'y étais (+3 pts)": "✅ Ero presente (+3 pt)",
    "✅ Confirmé — merci !": "✅ Confermato — grazie!",
    "📤 Inviter un ami (il reçoit 10 pts de bienvenue)": "📤 Invita un amico (riceve 10 pt di benvenuto)",
    "❤️ Mes favoris": "❤️ I miei preferiti",
    "Tu n'as pas encore de favoris. Ouvre un événement et appuie sur le cœur pour l'ajouter ici.": "Non hai ancora preferiti. Apri un evento e tocca il cuore per aggiungerlo qui.",
    "Publie ton événement": "Pubblica un evento",
    "Publier l'événement": "Pubblica l'evento",
    "📩 Recevoir les nouveaux événements par email": "📩 Ricevi i nuovi eventi via email",
    "Événement envoyé !": "Evento inviato!",
    "Retour à l'accueil": "Torna alla home",
    "⚙️ Filtres": "⚙️ Filtri",
    "Catégories :": "Categorie:",
    "Rayon rapide :": "Raggio rapido:",
    "Rayon précis :": "Raggio preciso:",
    "Tous": "Tutti",
    "Arrondissement :": "Distretto:",
    "Aucun événement ne correspond à ces filtres pour le moment. Essaie d'élargir le rayon ou les catégories.": "Nessun evento corrisponde a questi filtri al momento. Prova ad ampliare il raggio o le categorie.",
    "📸 Ajouter une photo": "📸 Aggiungi una foto",
    "＋ Ajouter une photo": "＋ Aggiungi una foto",
    "Pas encore de souvenir ici. Ajoute une photo pour commencer !": "Ancora nessun ricordo qui. Aggiungi una foto per iniziare!",
    "☰ Voir la liste": "☰ Vedi la lista",
    "Changer de ville": "Cambia città",
    "🗺️ Carte": "🗺️ Mappa",
    "☰ Liste": "☰ Lista",
    "← Retour aux choix": "← Torna alle scelte",
    "← Retour": "← Indietro",
    "Favori": "Preferito",
    "J'y étais": "C'ero",
    "Confirmé !": "Confermato!",
    "Souvenir": "Ricordo",
    "Ton événement sera visible par tous les utilisateurs de Whazup après une validation rapide (généralement sous 24h).": "Il tuo evento sarà visibile a tutti gli utenti di Whazup dopo una rapida convalida (di solito entro 24h).",
    "Titre": "Titolo",
    "Catégorie": "Categoria",
    "Date": "Data",
    "Heure": "Ora",
    "Ville": "Città",
    "Lieu précis": "Luogo preciso",
    "Description": "Descrizione",
    "Photo (optionnel)": "Foto (facoltativa)",
    "Ex. Marché nocturne provençal": "Es. Mercato notturno provenzale",
    "Adresse ou nom du lieu": "Indirizzo o nome del luogo",
    "Quelques mots sur l'événement…": "Qualche parola sull'evento…",
    "Il sera visible par tous après validation (généralement sous 24h). Merci pour ta contribution !": "Sarà visibile a tutti dopo la convalida (di solito entro 24h). Grazie per il tuo contributo!",
    "Souvenirs": "Ricordi",
    "📸 Mes photos": "📸 Le mie foto",
    "Ces photos restent sur cet appareil, dans ce navigateur — elles ne sont pas partagées avec les autres utilisateurs pour le moment.": "Queste foto restano su questo dispositivo, in questo browser — per ora non sono condivise con altri utenti.",
    "🗑️ Supprimer cette photo": "🗑️ Elimina questa foto",
    "🔍 Rechercher un événement...": "🔍 Cerca un evento...",
    "📍 Tu es à": "📍 Ti trovi a",
    "Ta position actuelle": "La tua posizione attuale",
      "← glissez pour voir plus loin →": "← scorri per vedere di più →",
    "Accepter": "Accetta",
    "Ajoute des amis pour pouvoir leur proposer cette sortie.": "Aggiungi amici per poter proporre loro questa uscita.",
    "Ajouter un ami par email": "Aggiungi un amico via email",
    "Ami Whazup": "Amico Whazup",
    "Annuler": "Annulla",
    "Aucun utilisateur Whazup avec cet email (il doit s'être connecté au moins une fois avec un compte).": "Nessun utente Whazup con questa email (deve essersi collegato almeno una volta con un account).",
    "Aucune proposition pour l'instant.": "Nessuna proposta per ora.",
    "C'est ton propre email !": "È la tua email!",
    "Changer": "Cambia",
    "Chargement...": "Caricamento...",
    "Cherche un email ci-dessus, ou envoie ton lien d'invitation !": "Cerca un'email qui sopra, oppure invia il tuo link di invito!",
    "Chercher": "Cerca",
    "Connecte-toi avec un vrai compte pour devenir ami, puis rouvre ce lien.": "Accedi con un account reale per diventare amici, poi riapri questo link.",
    "Connecte-toi avec un vrai compte pour inviter des amis.": "Accedi con un account reale per invitare amici.",
    "Connecte-toi avec un vrai compte pour proposer une sortie à tes amis.": "Accedi con un account reale per proporre un'uscita ai tuoi amici.",
    "Connexion impossible pour l'instant.": "Connessione non disponibile al momento.",
    "Demandes reçues": "Richieste ricevute",
    "Déjà ami": "Già amici",
    "En attente": "In attesa",
    "Envoi...": "Invio...",
    "Envoyer": "Invia",
    "Fermer": "Chiudi",
    "Impossible d'ajouter cet ami pour le moment.": "Impossibile aggiungere questo amico al momento.",
    "Impossible d'envoyer la demande pour le moment.": "Impossibile inviare la richiesta al momento.",
    "Impossible d'envoyer la proposition pour le moment.": "Impossibile inviare la proposta al momento.",
    "Lien": "Link",
    "Mes amis": "I miei amici",
    "Non": "No",
    "On te propose": "Ti propongono",
    "Oui": "Sì",
    "Pas encore d'amis sur Whazup": "Ancora nessun amico su Whazup",
    "Peut-être": "Forse",
    "Plus tard": "Più tardi",
    "Proposer": "Proponi",
    "Proposer à mes amis": "Proponi ai miei amici",
    "Proposé par": "Proposto da",
    "Recherche...": "Ricerca...",
    "Refuser": "Rifiuta",
    "Rejoins-moi sur Whazup pour qu'on organise nos sorties ensemble ! ": "Unisciti a me su Whazup per organizzare le nostre uscite insieme! ",
    "Retirer": "Rimuovi",
    "Retirer cet ami ?": "Rimuovere questo amico?",
    "Sortie": "Uscita",
    "Ta réponse :": "La tua risposta:",
    "Tes propositions": "Le tue proposte",
    "Tu n'as pas encore d'amis sur Whazup.": "Non hai ancora amici su Whazup.",
    "Un utilisateur Whazup": "Un utente Whazup",
    "Vérifie ta connexion internet et réessaie.": "Controlla la tua connessione internet e riprova.",
    "ami(s) !": "amico/i!",
    "email@exemple.com": "email@esempio.com",
    "ont répondu": "hanno risposto",
    "souhaite devenir ton ami sur Whazup, pour organiser des sorties ensemble.": "vuole diventare tuo amico su Whazup, per organizzare uscite insieme.",
    "un ami": "un amico",
    "✓ Ami ajouté !": "✓ Amico aggiunto!",
    "✓ Envoyée": "✓ Inviata",
    "✓ Lien copié ! Envoie-le à un ami.": "✓ Link copiato! Inviarlo a un amico.",
    "✓ Proposition envoyée à": "✓ Proposta inviata a",
  },
  ja: {
    "＋ Publier": "＋ 投稿",
    "＋ Publie ton événement": "＋ イベントを公開",
    "Publier": "投稿",
    "Explorer": "探す",
    "Favoris": "お気に入り",
    "📍 Ma position": "📍 現在地",
    "Ville sélectionnée": "選択した都市",
    "Position détectée": "位置情報を検出しました",
    "📸 Mes photos de": "📸 マイフォト：",
    "Je suis intéressé(e)": "興味あり",
    "✓ Tu es intéressé(e)": "✓ 興味ありに設定済み",
    "✅ J'y étais (+3 pts)": "✅ 参加しました（+3 pt）",
    "✅ Confirmé — merci !": "✅ 確認しました。ありがとう！",
    "📤 Inviter un ami (il reçoit 10 pts de bienvenue)": "📤 友達を招待（10ポイント進呈）",
    "❤️ Mes favoris": "❤️ お気に入り",
    "Tu n'as pas encore de favoris. Ouvre un événement et appuie sur le cœur pour l'ajouter ici.": "まだお気に入りがありません。イベントを開いてハートをタップすると追加されます。",
    "Publie ton événement": "イベントを公開",
    "Publier l'événement": "イベントを投稿",
    "📩 Recevoir les nouveaux événements par email": "📩 新着イベントをメールで受け取る",
    "Événement envoyé !": "イベントを送信しました！",
    "Retour à l'accueil": "ホームに戻る",
    "⚙️ Filtres": "⚙️ フィルター",
    "Catégories :": "カテゴリー：",
    "Rayon rapide :": "簡易範囲：",
    "Rayon précis :": "詳細な範囲：",
    "Tous": "すべて",
    "Arrondissement :": "地区：",
    "Aucun événement ne correspond à ces filtres pour le moment. Essaie d'élargir le rayon ou les catégories.": "現在、この条件に一致するイベントはありません。範囲やカテゴリーを広げてみてください。",
    "📸 Ajouter une photo": "📸 写真を追加",
    "＋ Ajouter une photo": "＋ 写真を追加",
    "Pas encore de souvenir ici. Ajoute une photo pour commencer !": "まだ思い出がありません。写真を追加して始めましょう！",
    "☰ Voir la liste": "☰ リストを見る",
    "Changer de ville": "都市を変更",
    "🗺️ Carte": "🗺️ 地図",
    "☰ Liste": "☰ リスト",
    "← Retour aux choix": "← 選択に戻る",
    "← Retour": "← 戻る",
    "Favori": "お気に入り",
    "J'y étais": "参加した",
    "Confirmé !": "確認済み！",
    "Souvenir": "思い出",
    "Ton événement sera visible par tous les utilisateurs de Whazup après une validation rapide (généralement sous 24h).": "あなたのイベントは簡単な確認（通常24時間以内）の後、すべてのWhazupユーザーに公開されます。",
    "Titre": "タイトル",
    "Catégorie": "カテゴリー",
    "Date": "日付",
    "Heure": "時間",
    "Ville": "都市",
    "Lieu précis": "詳しい場所",
    "Description": "説明",
    "Photo (optionnel)": "写真(任意)",
    "Ex. Marché nocturne provençal": "例：プロヴァンスのナイトマーケット",
    "Adresse ou nom du lieu": "住所または会場名",
    "Quelques mots sur l'événement…": "イベントについて一言…",
    "Il sera visible par tous après validation (généralement sous 24h). Merci pour ta contribution !": "確認後（通常24時間以内）に全員に公開されます。ご協力ありがとうございます！",
    "Souvenirs": "思い出",
    "📸 Mes photos": "📸 マイフォト",
    "Ces photos restent sur cet appareil, dans ce navigateur — elles ne sont pas partagées avec les autres utilisateurs pour le moment.": "これらの写真はこの端末・このブラウザにのみ保存され、現在は他のユーザーと共有されません。",
    "🗑️ Supprimer cette photo": "🗑️ この写真を削除",
    "🔍 Rechercher un événement...": "🔍 イベントを検索...",
    "📍 Tu es à": "📍 現在地：",
    "Ta position actuelle": "現在の位置",
        "← glissez pour voir plus loin →": "← スワイプしてもっと見る →",
    "Accepter": "承諾",
    "Ajoute des amis pour pouvoir leur proposer cette sortie.": "この予定を提案できるように、友達を追加してください。",
    "Ajouter un ami par email": "メールで友達を追加",
    "Ami Whazup": "Whazupの友達",
    "Annuler": "キャンセル",
    "Aucun utilisateur Whazup avec cet email (il doit s'être connecté au moins une fois avec un compte).": "そのメールアドレスのWhazupユーザーは見つかりません（アカウントで一度はログインしている必要があります）。",
    "Aucune proposition pour l'instant.": "現在、提案はありません。",
    "C'est ton propre email !": "それはあなた自身のメールアドレスです！",
    "Changer": "変更",
    "Chargement...": "読み込み中...",
    "Cherche un email ci-dessus, ou envoie ton lien d'invitation !": "上でメールアドレスを検索するか、招待リンクを送りましょう！",
    "Chercher": "検索",
    "Connecte-toi avec un vrai compte pour devenir ami, puis rouvre ce lien.": "友達になるには本アカウントでログインしてから、このリンクをもう一度開いてください。",
    "Connecte-toi avec un vrai compte pour inviter des amis.": "友達を招待するには本アカウントでログインしてください。",
    "Connecte-toi avec un vrai compte pour proposer une sortie à tes amis.": "友達に予定を提案するには本アカウントでログインしてください。",
    "Connexion impossible pour l'instant.": "現在接続できません。",
    "Demandes reçues": "受信したリクエスト",
    "Déjà ami": "すでに友達です",
    "En attente": "保留中",
    "Envoi...": "送信中...",
    "Envoyer": "送信",
    "Fermer": "閉じる",
    "Impossible d'ajouter cet ami pour le moment.": "現在この友達を追加できません。",
    "Impossible d'envoyer la demande pour le moment.": "現在リクエストを送信できません。",
    "Impossible d'envoyer la proposition pour le moment.": "現在提案を送信できません。",
    "Lien": "リンク",
    "Mes amis": "友達",
    "Non": "いいえ",
    "On te propose": "提案が届いています",
    "Oui": "はい",
    "Pas encore d'amis sur Whazup": "まだWhazupに友達がいません",
    "Peut-être": "未定",
    "Plus tard": "後で",
    "Proposer": "提案する",
    "Proposer à mes amis": "友達に提案する",
    "Proposé par": "提案者：",
    "Recherche...": "検索中...",
    "Refuser": "拒否",
    "Rejoins-moi sur Whazup pour qu'on organise nos sorties ensemble ! ": "一緒に予定を立てられるように、Whazupで友達になろう！",
    "Retirer": "削除",
    "Retirer cet ami ?": "この友達を削除しますか？",
    "Sortie": "おでかけ",
    "Ta réponse :": "あなたの回答：",
    "Tes propositions": "あなたの提案",
    "Tu n'as pas encore d'amis sur Whazup.": "まだWhazupに友達がいません。",
    "Un utilisateur Whazup": "Whazupユーザー",
    "Vérifie ta connexion internet et réessaie.": "インターネット接続を確認してもう一度お試しください。",
    "ami(s) !": "人の友達！",
    "email@exemple.com": "email@example.com",
    "ont répondu": "人が回答済み",
    "souhaite devenir ton ami sur Whazup, pour organiser des sorties ensemble.": "一緒に予定を立てるために、Whazupで友達になりたいと思っています。",
    "un ami": "友達",
    "✓ Ami ajouté !": "✓ 友達を追加しました！",
    "✓ Envoyée": "✓ 送信済み",
    "✓ Lien copié ! Envoie-le à un ami.": "✓ リンクをコピーしました！友達に送りましょう。",
    "✓ Proposition envoyée à": "✓ 提案を送信しました：",
  },
  zh: {
    "＋ Publier": "＋ 发布",
    "＋ Publie ton événement": "＋ 发布活动",
    "Publier": "发布",
    "Explorer": "探索",
    "Favoris": "收藏",
    "📍 Ma position": "📍 我的位置",
    "Ville sélectionnée": "已选城市",
    "Position détectée": "已检测到位置",
    "📸 Mes photos de": "📸 我的照片：",
    "Je suis intéressé(e)": "我感兴趣",
    "✓ Tu es intéressé(e)": "✓ 你感兴趣",
    "✅ J'y étais (+3 pts)": "✅ 我去过（+3 分）",
    "✅ Confirmé — merci !": "✅ 已确认，谢谢！",
    "📤 Inviter un ami (il reçoit 10 pts de bienvenue)": "📤 邀请好友（可获得10欢迎积分）",
    "❤️ Mes favoris": "❤️ 我的收藏",
    "Tu n'as pas encore de favoris. Ouvre un événement et appuie sur le cœur pour l'ajouter ici.": "你还没有收藏。打开一个活动并点击爱心即可添加到这里。",
    "Publie ton événement": "发布活动",
    "Publier l'événement": "发布活动",
    "📩 Recevoir les nouveaux événements par email": "📩 通过邮件接收新活动",
    "Événement envoyé !": "活动已提交！",
    "Retour à l'accueil": "返回首页",
    "⚙️ Filtres": "⚙️ 筛选",
    "Catégories :": "类别：",
    "Rayon rapide :": "快速范围：",
    "Rayon précis :": "精确范围：",
    "Tous": "全部",
    "Arrondissement :": "区：",
    "Aucun événement ne correspond à ces filtres pour le moment. Essaie d'élargir le rayon ou les catégories.": "目前没有符合这些筛选条件的活动。请尝试扩大范围或类别。",
    "📸 Ajouter une photo": "📸 添加照片",
    "＋ Ajouter une photo": "＋ 添加照片",
    "Pas encore de souvenir ici. Ajoute une photo pour commencer !": "这里还没有回忆。添加一张照片开始吧！",
    "☰ Voir la liste": "☰ 查看列表",
    "Changer de ville": "更改城市",
    "🗺️ Carte": "🗺️ 地图",
    "☰ Liste": "☰ 列表",
    "← Retour aux choix": "← 返回选择",
    "← Retour": "← 返回",
    "Favori": "收藏",
    "J'y étais": "我去过",
    "Confirmé !": "已确认！",
    "Souvenir": "回忆",
    "Ton événement sera visible par tous les utilisateurs de Whazup après une validation rapide (généralement sous 24h).": "您的活动经过快速审核后（通常在24小时内）将对所有Whazup用户可见。",
    "Titre": "标题",
    "Catégorie": "类别",
    "Date": "日期",
    "Heure": "时间",
    "Ville": "城市",
    "Lieu précis": "详细地点",
    "Description": "描述",
    "Photo (optionnel)": "照片(可选)",
    "Ex. Marché nocturne provençal": "例：普罗旺斯夜市",
    "Adresse ou nom du lieu": "地址或场地名称",
    "Quelques mots sur l'événement…": "简单描述一下活动…",
    "Il sera visible par tous après validation (généralement sous 24h). Merci pour ta contribution !": "审核后（通常在24小时内）将对所有人可见。感谢您的贡献！",
    "Souvenirs": "回忆",
    "📸 Mes photos": "📸 我的照片",
    "Ces photos restent sur cet appareil, dans ce navigateur — elles ne sont pas partagées avec les autres utilisateurs pour le moment.": "这些照片仅保存在此设备的此浏览器中——目前不会与其他用户共享。",
    "🗑️ Supprimer cette photo": "🗑️ 删除这张照片",
    "🔍 Rechercher un événement...": "🔍 搜索活动...",
    "📍 Tu es à": "📍 您在：",
    "Ta position actuelle": "您当前的位置",
    "← glissez pour voir plus loin →": "← 滑动查看更多 →",
    "Accepter": "接受",
    "Ajoute des amis pour pouvoir leur proposer cette sortie.": "添加好友后即可向他们发出此邀约。",
    "Ajouter un ami par email": "通过邮箱添加好友",
    "Ami Whazup": "Whazup好友",
    "Annuler": "取消",
    "Aucun utilisateur Whazup avec cet email (il doit s'être connecté au moins une fois avec un compte).": "没有使用该邮箱的Whazup用户（该用户必须至少用账户登录过一次）。",
    "Aucune proposition pour l'instant.": "目前还没有提议。",
    "C'est ton propre email !": "这是您自己的邮箱！",
    "Changer": "更改",
    "Chargement...": "加载中...",
    "Cherche un email ci-dessus, ou envoie ton lien d'invitation !": "在上方搜索邮箱，或发送你的邀请链接！",
    "Chercher": "搜索",
    "Connecte-toi avec un vrai compte pour devenir ami, puis rouvre ce lien.": "请使用真实账户登录以成为好友，然后重新打开此链接。",
    "Connecte-toi avec un vrai compte pour inviter des amis.": "请使用真实账户登录以邀请好友。",
    "Connecte-toi avec un vrai compte pour proposer une sortie à tes amis.": "请使用真实账户登录以向好友发出邀约。",
    "Connexion impossible pour l'instant.": "目前无法连接。",
    "Demandes reçues": "收到的请求",
    "Déjà ami": "已是好友",
    "En attente": "待处理",
    "Envoi...": "发送中...",
    "Envoyer": "发送",
    "Fermer": "关闭",
    "Impossible d'ajouter cet ami pour le moment.": "目前无法添加此好友。",
    "Impossible d'envoyer la demande pour le moment.": "目前无法发送请求。",
    "Impossible d'envoyer la proposition pour le moment.": "目前无法发送提议。",
    "Lien": "链接",
    "Mes amis": "我的好友",
    "Non": "不去",
    "On te propose": "有人向你发出邀约",
    "Oui": "去",
    "Pas encore d'amis sur Whazup": "还没有Whazup好友",
    "Peut-être": "待定",
    "Plus tard": "稍后",
    "Proposer": "提议",
    "Proposer à mes amis": "向好友发出邀约",
    "Proposé par": "发起人：",
    "Recherche...": "搜索中...",
    "Refuser": "拒绝",
    "Rejoins-moi sur Whazup pour qu'on organise nos sorties ensemble ! ": "加入Whazup，一起策划我们的活动吧！",
    "Retirer": "移除",
    "Retirer cet ami ?": "要移除此好友吗？",
    "Sortie": "活动",
    "Ta réponse :": "你的回复：",
    "Tes propositions": "你的邀约",
    "Tu n'as pas encore d'amis sur Whazup.": "你还没有Whazup好友。",
    "Un utilisateur Whazup": "一位Whazup用户",
    "Vérifie ta connexion internet et réessaie.": "请检查网络连接后重试。",
    "ami(s) !": "位好友！",
    "email@exemple.com": "email@example.com",
    "ont répondu": "人已回复",
    "souhaite devenir ton ami sur Whazup, pour organiser des sorties ensemble.": "想在Whazup上添加你为好友，一起策划活动。",
    "un ami": "一位好友",
    "✓ Ami ajouté !": "✓ 已添加好友！",
    "✓ Envoyée": "✓ 已发送",
    "✓ Lien copié ! Envoie-le à un ami.": "✓ 链接已复制！发送给好友吧。",
    "✓ Proposition envoyée à": "✓ 已发送邀约给",
  },
};   
const currentLang = { value: localStorage.getItem("wh_lang") || "fr" };
 
function applyTranslation(){
  const lang = currentLang.value;
  const dict = TRANSLATIONS[lang] || {};
  document.querySelectorAll("[data-i18n]").forEach(el => {
    const key = el.dataset.i18n;
    el.textContent = lang !== "fr" && dict[key] ? dict[key] : key;
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach(el => {
    const key = el.dataset.i18nPlaceholder;
    el.placeholder = lang !== "fr" && dict[key] ? dict[key] : key;
  });
  document.querySelectorAll(".flag-btn[data-lang]").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.lang === lang);
  });
}

function t(key){
  const lang = currentLang.value;
  const dict = TRANSLATIONS[lang] || {};
  return (lang !== "fr" && dict[key]) ? dict[key] : key;
}

function setLang(lang){
  currentLang.value = lang;
  localStorage.setItem("wh_lang", lang);
  applyTranslation();
  renderDiscover();
}
const R_PACA = "Provence-Alpes-Côte d'Azur", R_IDF = "Île-de-France", R_BFC = "Bourgogne-Franche-Comté",
  R_BRE = "Bretagne", R_NAQ = "Nouvelle-Aquitaine", R_OCC = "Occitanie", R_PDL = "Pays de la Loire",
  R_HDF = "Hauts-de-France", R_ARA = "Auvergne-Rhône-Alpes", R_NOR = "Normandie", R_GES = "Grand Est",
  R_CVL = "Centre-Val de Loire", R_COR = "Corse", R_GUA = "Guadeloupe", R_MTQ = "Martinique",
  R_GUY = "Guyane", R_REU = "La Réunion", R_MAY = "Mayotte";
const CITY_REGIONS_ORDER = [R_PACA, R_IDF, R_ARA, R_NAQ, R_OCC, R_BRE, R_PDL, R_GES, R_HDF, R_NOR, R_BFC, R_CVL, R_COR, R_GUA, R_MTQ, R_GUY, R_REU, R_MAY];
const CITIES = {
  // ---- villes pilotes historiques (contenu déjà saisi à la main) ----
  aix:  { name: "Aix-en-Provence", lat: 43.5297, lng: 5.4474, region: R_PACA },
  st:   { name: "Saint-Tropez",    lat: 43.2677, lng: 6.6407, region: R_PACA },
  ram:  { name: "Ramatuelle",      lat: 43.2135, lng: 6.6155, region: R_PACA },
  ste:  { name: "Sainte-Maxime",   lat: 43.3097, lng: 6.6390, region: R_PACA },
  lcv:  { name: "La Croix-Valmer", lat: 43.2076, lng: 6.5729, region: R_PACA },
  sens: { name: "Sens",            lat: 48.1975, lng: 3.2823, region: R_BFC },
  drag: { name: "Draguignan",      lat: 43.5375, lng: 6.4627, region: R_PACA },
  moug: { name: "Mougins",         lat: 43.6008, lng: 6.9956, region: R_PACA },
  mart: { name: "Martigues",       lat: 43.4056, lng: 5.0487, region: R_PACA },
  paris: { name: "Paris",          lat: 48.8566, lng: 2.3522, region: R_IDF },
  nantes: { name: "Nantes",        lat: 47.2184, lng: -1.5536, region: R_PDL },
  rennes: { name: "Rennes",        lat: 48.1173, lng: -1.6778, region: R_BRE },
  brest: { name: "Brest",          lat: 48.3904, lng: -4.4861, region: R_BRE },
  bordeaux: { name: "Bordeaux",    lat: 44.8378, lng: -0.5792, region: R_NAQ },
  toulouse: { name: "Toulouse",    lat: 43.6047, lng: 1.4442, region: R_OCC },
  marseille: { name: "Marseille", lat: 43.2965, lng: 5.3698, region: R_PACA },
  montgeron: { name: "Montgeron", lat: 48.7039, lng: 2.4605, region: R_IDF },
  lille: { name: "Lille", lat: 50.6292, lng: 3.0573, region: R_HDF },
  dijon: { name: "Dijon", lat: 47.3220, lng: 5.0415, region: R_BFC },
  chambery: { name: "Chambéry", lat: 45.5646, lng: 5.9178, region: R_ARA },
  rouen: { name: "Rouen", lat: 49.4432, lng: 1.0999, region: R_NOR },
  reims: { name: "Reims", lat: 49.2583, lng: 4.0317, region: R_GES },
  montpellier: { name: "Montpellier", lat: 43.6108, lng: 3.8767, region: R_OCC },
  angers: { name: "Angers", lat: 47.4784, lng: -0.5632, region: R_PDL },
  avignon: { name: "Avignon", lat: 43.9493, lng: 4.8055, region: R_PACA },
  strasbourg: { name: "Strasbourg", lat: 48.5734, lng: 7.7521, region: R_GES },
  metz: { name: "Metz", lat: 49.1193, lng: 6.1757, region: R_GES },
  caen: { name: "Caen", lat: 49.1829, lng: -0.3707, region: R_NOR },
  // ---- extension : une ville au moins par département français (préfectures), pour couvrir
  // progressivement toute la France. Le contenu événementiel de ces villes se remplit au fur et
  // à mesure (voir OPENAGENDA_SOURCES) — en attendant, elles s'affichent avec un état "bientôt". ----
  bourgenbresse: { name: "Bourg-en-Bresse", lat: 46.2059, lng: 5.2265, region: R_ARA },
  laon: { name: "Laon", lat: 49.5642, lng: 3.6222, region: R_HDF },
  moulins: { name: "Moulins", lat: 46.5654, lng: 3.3328, region: R_ARA },
  digne: { name: "Digne-les-Bains", lat: 44.0916, lng: 6.2354, region: R_PACA },
  gap: { name: "Gap", lat: 44.5594, lng: 6.0679, region: R_PACA },
  nice: { name: "Nice", lat: 43.7102, lng: 7.2620, region: R_PACA },
  privas: { name: "Privas", lat: 44.7355, lng: 4.5987, region: R_ARA },
  charleville: { name: "Charleville-Mézières", lat: 49.7739, lng: 4.7196, region: R_GES },
  foix: { name: "Foix", lat: 42.9647, lng: 1.6053, region: R_OCC },
  troyes: { name: "Troyes", lat: 48.2973, lng: 4.0744, region: R_GES },
  carcassonne: { name: "Carcassonne", lat: 43.2130, lng: 2.3491, region: R_OCC },
  rodez: { name: "Rodez", lat: 44.3506, lng: 2.5730, region: R_OCC },
  aurillac: { name: "Aurillac", lat: 44.9276, lng: 2.4434, region: R_ARA },
  angouleme: { name: "Angoulême", lat: 45.6484, lng: 0.1560, region: R_NAQ },
  larochelle: { name: "La Rochelle", lat: 46.1603, lng: -1.1511, region: R_NAQ },
  bourges: { name: "Bourges", lat: 47.0833, lng: 2.3986, region: R_CVL },
  tulle: { name: "Tulle", lat: 45.2667, lng: 1.7714, region: R_NAQ },
  ajaccio: { name: "Ajaccio", lat: 41.9272, lng: 8.7369, region: R_COR },
  bastia: { name: "Bastia", lat: 42.7028, lng: 9.4500, region: R_COR },
  stbrieuc: { name: "Saint-Brieuc", lat: 48.5142, lng: -2.7652, region: R_BRE },
  gueret: { name: "Guéret", lat: 46.1667, lng: 1.8667, region: R_NAQ },
  perigueux: { name: "Périgueux", lat: 45.1848, lng: 0.7218, region: R_NAQ },
  besancon: { name: "Besançon", lat: 47.2380, lng: 6.0243, region: R_BFC },
  valence: { name: "Valence", lat: 44.9334, lng: 4.8924, region: R_ARA },
  evreux: { name: "Évreux", lat: 49.0270, lng: 1.1511, region: R_NOR },
  chartres: { name: "Chartres", lat: 48.4439, lng: 1.4894, region: R_CVL },
  quimper: { name: "Quimper", lat: 47.9960, lng: -4.0972, region: R_BRE },
  nimes: { name: "Nîmes", lat: 43.8367, lng: 4.3601, region: R_OCC },
  auch: { name: "Auch", lat: 43.6459, lng: 0.5860, region: R_OCC },
  chateauroux: { name: "Châteauroux", lat: 46.8106, lng: 1.6947, region: R_CVL },
  tours: { name: "Tours", lat: 47.3941, lng: 0.6848, region: R_CVL },
  grenoble: { name: "Grenoble", lat: 45.1885, lng: 5.7245, region: R_ARA },
  lons: { name: "Lons-le-Saunier", lat: 46.6739, lng: 5.5500, region: R_BFC },
  montdemarsan: { name: "Mont-de-Marsan", lat: 43.8905, lng: -0.4995, region: R_NAQ },
  blois: { name: "Blois", lat: 47.5861, lng: 1.3359, region: R_CVL },
  stetienne: { name: "Saint-Étienne", lat: 45.4397, lng: 4.3872, region: R_ARA },
  lepuy: { name: "Le Puy-en-Velay", lat: 45.0430, lng: 3.8850, region: R_ARA },
  orleans: { name: "Orléans", lat: 47.9029, lng: 1.9093, region: R_CVL },
  cahors: { name: "Cahors", lat: 44.4478, lng: 1.4370, region: R_OCC },
  agen: { name: "Agen", lat: 44.2049, lng: 0.6212, region: R_NAQ },
  mende: { name: "Mende", lat: 44.5183, lng: 3.5003, region: R_OCC },
  stlo: { name: "Saint-Lô", lat: 49.1147, lng: -1.0900, region: R_NOR },
  chalons: { name: "Châlons-en-Champagne", lat: 48.9566, lng: 4.3634, region: R_GES },
  chaumont: { name: "Chaumont", lat: 48.1113, lng: 5.1394, region: R_GES },
  laval: { name: "Laval", lat: 48.0698, lng: -0.7700, region: R_PDL },
  nancy: { name: "Nancy", lat: 48.6921, lng: 6.1844, region: R_GES },
  barleduc: { name: "Bar-le-Duc", lat: 48.7706, lng: 5.1613, region: R_GES },
  vannes: { name: "Vannes", lat: 47.6582, lng: -2.7602, region: R_BRE },
  nevers: { name: "Nevers", lat: 46.9896, lng: 3.1590, region: R_BFC },
  beauvais: { name: "Beauvais", lat: 49.4295, lng: 2.0807, region: R_HDF },
  alencon: { name: "Alençon", lat: 48.4322, lng: 0.0925, region: R_NOR },
  arras: { name: "Arras", lat: 50.2916, lng: 2.7773, region: R_HDF },
  clermont: { name: "Clermont-Ferrand", lat: 45.7772, lng: 3.0870, region: R_ARA },
  pau: { name: "Pau", lat: 43.2951, lng: -0.3708, region: R_NAQ },
  tarbes: { name: "Tarbes", lat: 43.2328, lng: 0.0781, region: R_OCC },
  perpignan: { name: "Perpignan", lat: 42.6886, lng: 2.8948, region: R_OCC },
  colmar: { name: "Colmar", lat: 48.0794, lng: 7.3585, region: R_GES },
  lyon: { name: "Lyon", lat: 45.7640, lng: 4.8357, region: R_ARA },
  vesoul: { name: "Vesoul", lat: 47.6167, lng: 6.1500, region: R_BFC },
  macon: { name: "Mâcon", lat: 46.3067, lng: 4.8283, region: R_BFC },
  lemans: { name: "Le Mans", lat: 48.0061, lng: 0.1996, region: R_PDL },
  annecy: { name: "Annecy", lat: 45.8992, lng: 6.1294, region: R_ARA },
  melun: { name: "Melun", lat: 48.5399, lng: 2.6597, region: R_IDF },
  versailles: { name: "Versailles", lat: 48.8049, lng: 2.1204, region: R_IDF },
  niort: { name: "Niort", lat: 46.3239, lng: -0.4587, region: R_NAQ },
  amiens: { name: "Amiens", lat: 49.8942, lng: 2.2957, region: R_HDF },
  albi: { name: "Albi", lat: 43.9298, lng: 2.1480, region: R_OCC },
  montauban: { name: "Montauban", lat: 44.0181, lng: 1.3550, region: R_OCC },
  toulon: { name: "Toulon", lat: 43.1242, lng: 5.9280, region: R_PACA },
  laroche: { name: "La Roche-sur-Yon", lat: 46.6705, lng: -1.4266, region: R_PDL },
  poitiers: { name: "Poitiers", lat: 46.5802, lng: 0.3404, region: R_NAQ },
  limoges: { name: "Limoges", lat: 45.8336, lng: 1.2611, region: R_NAQ },
  epinal: { name: "Épinal", lat: 48.1742, lng: 6.4460, region: R_GES },
  auxerre: { name: "Auxerre", lat: 47.7982, lng: 3.5730, region: R_BFC },
  belfort: { name: "Belfort", lat: 47.6386, lng: 6.8631, region: R_BFC },
  evry: { name: "Évry-Courcouronnes", lat: 48.6300, lng: 2.4400, region: R_IDF },
  nanterre: { name: "Nanterre", lat: 48.8924, lng: 2.2065, region: R_IDF },
  bobigny: { name: "Bobigny", lat: 48.9075, lng: 2.4392, region: R_IDF },
  creteil: { name: "Créteil", lat: 48.7904, lng: 2.4556, region: R_IDF },
  cergy: { name: "Cergy", lat: 49.0367, lng: 2.0761, region: R_IDF },
  basseterre: { name: "Basse-Terre", lat: 15.9958, lng: -61.7296, region: R_GUA },
  fortdefrance: { name: "Fort-de-France", lat: 14.6161, lng: -61.0588, region: R_MTQ },
  cayenne: { name: "Cayenne", lat: 4.9333, lng: -52.3333, region: R_GUY },
  stdenisreunion: { name: "Saint-Denis (La Réunion)", lat: -20.8823, lng: 55.4504, region: R_REU },
  mamoudzou: { name: "Mamoudzou", lat: -12.7806, lng: 45.2278, region: R_MAY },
  // ---- villes moyennes / sous-préfectures, chantier "Territoires" (lot 1) ----
  saintmalo: { name: "Saint-Malo", lat: 48.6493, lng: -2.0257, region: R_BRE },
  lorient: { name: "Lorient", lat: 47.7482, lng: -3.3660, region: R_BRE },
  stnazaire: { name: "Saint-Nazaire", lat: 47.2734, lng: -2.2137, region: R_PDL },
  cherbourg: { name: "Cherbourg-en-Cotentin", lat: 49.6337, lng: -1.6222, region: R_NOR },
  dieppe: { name: "Dieppe", lat: 49.9219, lng: 1.0790, region: R_NOR },
  deauville: { name: "Deauville", lat: 49.3592, lng: 0.0754, region: R_NOR },
  dunkerque: { name: "Dunkerque", lat: 51.0343, lng: 2.3768, region: R_HDF },
  calais: { name: "Calais", lat: 50.9513, lng: 1.8587, region: R_HDF },
  boulognesurmer: { name: "Boulogne-sur-Mer", lat: 50.7264, lng: 1.6147, region: R_HDF },
  compiegne: { name: "Compiègne", lat: 49.4180, lng: 2.8260, region: R_HDF },
  mulhouse: { name: "Mulhouse", lat: 47.7508, lng: 7.3359, region: R_GES },
  verdun: { name: "Verdun", lat: 49.1593, lng: 5.3844, region: R_GES },
  epernay: { name: "Épernay", lat: 49.0417, lng: 3.9600, region: R_GES },
  chalonsursaone: { name: "Chalon-sur-Saône", lat: 46.7806, lng: 4.8528, region: R_BFC },
  beaune: { name: "Beaune", lat: 47.0245, lng: 4.8397, region: R_BFC },
  roanne: { name: "Roanne", lat: 46.0333, lng: 4.0667, region: R_ARA },
  vichy: { name: "Vichy", lat: 46.1279, lng: 3.4265, region: R_ARA },
  annemasse: { name: "Annemasse", lat: 46.1936, lng: 6.2358, region: R_ARA },
  cannes: { name: "Cannes", lat: 43.5528, lng: 7.0174, region: R_PACA },
  antibes: { name: "Antibes", lat: 43.5808, lng: 7.1251, region: R_PACA },
  hyeres: { name: "Hyères", lat: 43.1204, lng: 6.1286, region: R_PACA },
  arles: { name: "Arles", lat: 43.6766, lng: 4.6278, region: R_PACA },
  bayonne: { name: "Bayonne", lat: 43.4929, lng: -1.4749, region: R_NAQ },
  arcachon: { name: "Arcachon", lat: 44.6586, lng: -1.1689, region: R_NAQ },
  beziers: { name: "Béziers", lat: 43.3444, lng: 3.2158, region: R_OCC },
  sete: { name: "Sète", lat: 43.4021, lng: 3.6976, region: R_OCC },
};
 
// Événements réels d'août-septembre 2026, reformulés à partir des agendas officiels (offices de
// tourisme d'Aix-en-Provence, de Saint-Tropez, de Ramatuelle, de Sainte-Maxime et de La Croix-Valmer)
// — dates et lieux vérifiés le 21/08/2026. Quelques événements génériques (marchés) complètent la
// liste pour la démonstration.
const SEED_EVENTS = [
  // ===== Idées pour Paris, janvier 2027 (4 sorties, sites des organisateurs, absentes des robots) =====
  {
    id: "paris-traversee-hivernale-2027-01-10",
    scene: "festif",
    city: "paris",
    category: "Divers",
    title: "Traversée de Paris hivernale en véhicules anciens",
    date: "2027-01-10",
    dateDebut: "2027-01-10", dateFin: "2027-01-10", horaires: { debut: "07:15", fin: "17:00" },
    time: "07:15",
    place: "Départ : parvis sud du château de Vincennes, 94300 Vincennes",
    lat: 48.842681, lng: 2.435792,
    price: "Gratuit",
    thumb: "",
    description: "Voitures, motos et autocars d'autrefois défilent dans les rues de Paris. Premiers départs à 7h15, passages estimés vers 9h au pont Mirabeau et 9h30 à l'Étoile. Gratuit depuis le trottoir. Source : Vincennes en Anciennes, organisateur.",
  },
  {
    id: "paris-vieux-le-festival-2027-01-15",
    scene: "festival",
    city: "paris",
    category: "Festival",
    title: "VIEUX, le festival",
    date: "2027-01-15",
    dateDebut: "2027-01-15", dateFin: "2027-01-15", horaires: { debut: "17:00", fin: "23:00" },
    time: "17:00",
    place: "Grande Halle de la Villette, 211 avenue Jean-Jaurès, 75019 Paris",
    lat: 48.888952, lng: 2.392454,
    price: "12 € la journée, 19 € les 2 jours, 25 € les 3 jours",
    thumb: "",
    description: "Rencontres, débats et concerts pour bien vivre après 50 ans. Vendredi, de 17h à 23h. Source : site du festival.",
  },
  {
    id: "paris-vieux-le-festival-2027-01-16",
    scene: "festival",
    city: "paris",
    category: "Festival",
    title: "VIEUX, le festival",
    date: "2027-01-16",
    dateDebut: "2027-01-16", dateFin: "2027-01-16", horaires: { debut: "10:00", fin: "22:00" },
    time: "10:00",
    place: "Grande Halle de la Villette, 211 avenue Jean-Jaurès, 75019 Paris",
    lat: 48.888952, lng: 2.392454,
    price: "12 € la journée, 19 € les 2 jours, 25 € les 3 jours",
    thumb: "",
    description: "Rencontres, débats et concerts pour bien vivre après 50 ans. Samedi, de 10h à 22h. Source : site du festival.",
  },
  {
    id: "paris-vieux-le-festival-2027-01-17",
    scene: "festival",
    city: "paris",
    category: "Festival",
    title: "VIEUX, le festival",
    date: "2027-01-17",
    dateDebut: "2027-01-17", dateFin: "2027-01-17", horaires: { debut: "10:00", fin: "20:00" },
    time: "10:00",
    place: "Grande Halle de la Villette, 211 avenue Jean-Jaurès, 75019 Paris",
    lat: 48.888952, lng: 2.392454,
    price: "12 € la journée, 19 € les 2 jours, 25 € les 3 jours",
    thumb: "",
    description: "Rencontres, débats et concerts pour bien vivre après 50 ans. Dimanche, de 10h à 20h. Source : site du festival.",
  },
  {
    id: "fortdefrance-bwadjak-show-2027-01-09",
    scene: "festif",
    city: "fortdefrance",
    category: "Divers",
    title: "Bwadjak Show : voitures décorées à La Savane",
    date: "2027-01-09",
    time: "10:00",
    place: "La Savane, 97200 Fort-de-France",
    lat: 14.603771, lng: -61.066646,
    price: "Gratuit",
    thumb: "",
    description: "Les vieilles voitures repeintes et décorées pour le carnaval, à voir de 10h à 16h. Source : agenda culturel de Martinique.",
  },
  {
    id: "fortdefrance-bet-a-fe-2027-01-30",
    scene: "festif",
    city: "fortdefrance",
    category: "Divers",
    title: "Bèt a Fé : parade de nuit du carnaval",
    date: "2027-01-30",
    time: "18:00",
    place: "La Savane, 97200 Fort-de-France",
    lat: 14.603771, lng: -61.066646,
    price: "Prix à vérifier",
    thumb: "",
    description: "Parade lumineuse dans le centre-ville, autour de La Savane, de 18h à 22h. Source : Carnaval Martinique.",
  },
  // ===== Villes peu fournies, lot 6 — 30 déc. 2026 (38 sorties, sources officielles ou agendas locaux, absentes des robots) =====
  {
    id: "fortdefrance-le-premier-homme-2027-01-07",
    scene: "spectacle",
    city: "fortdefrance",
    category: "Théâtre",
    title: "Le Premier Homme",
    date: "2027-01-07",
    time: "19:30",
    place: "Théâtre Aimé Césaire, rue Victor Sévère, 97200 Fort-de-France",
    lat: 14.606168, lng: -61.070015,
    price: "Dès 12 €",
    thumb: "",
    description: "Comédie : la conjointe d'un professeur de philosophie devient ministre, et leur couple vacille. Source : agenda culturel de Martinique.",
  },
  {
    id: "fortdefrance-le-premier-homme-2027-01-08",
    scene: "spectacle",
    city: "fortdefrance",
    category: "Théâtre",
    title: "Le Premier Homme",
    date: "2027-01-08",
    time: "19:30",
    place: "Théâtre Aimé Césaire, rue Victor Sévère, 97200 Fort-de-France",
    lat: 14.606168, lng: -61.070015,
    price: "Dès 12 €",
    thumb: "",
    description: "Comédie : la conjointe d'un professeur de philosophie devient ministre, et leur couple vacille. Source : agenda culturel de Martinique.",
  },
  {
    id: "fortdefrance-le-premier-homme-2027-01-09",
    scene: "spectacle",
    city: "fortdefrance",
    category: "Théâtre",
    title: "Le Premier Homme",
    date: "2027-01-09",
    time: "19:30",
    place: "Théâtre Aimé Césaire, rue Victor Sévère, 97200 Fort-de-France",
    lat: 14.606168, lng: -61.070015,
    price: "Dès 12 €",
    thumb: "",
    description: "Comédie : la conjointe d'un professeur de philosophie devient ministre, et leur couple vacille. Source : agenda culturel de Martinique.",
  },
  {
    id: "fortdefrance-margot-asphe-ce-que-vos-yeux-enten-2027-01-30",
    scene: "expo",
    city: "fortdefrance",
    category: "Expo",
    title: "Margot Asphe : Ce que vos yeux entendent",
    date: "2027-01-05",
    dateDebut: "2027-01-05", dateFin: "2027-01-30", jours: [1, 2, 3, 4, 5, 6],
    time: "",
    place: "Bibliothèque Schœlcher, rue de la Liberté, 97200 Fort-de-France",
    lat: 14.603707, lng: -61.068463,
    price: "Gratuit",
    thumb: "",
    description: "Peintures autour de la couleur et du geste. Heures d'ouverture à vérifier auprès de la bibliothèque. Source : Bizouk.",
  },
  {
    id: "fortdefrance-voltige-2027-01-21",
    scene: "spectacle",
    city: "fortdefrance",
    category: "Théâtre",
    title: "Voltige",
    date: "2027-01-21",
    time: "19:30",
    place: "Théâtre Aimé Césaire, rue Victor Sévère, 97200 Fort-de-France",
    lat: 14.606168, lng: -61.070015,
    price: "Dès 12 €",
    thumb: "",
    description: "L'histoire de Dorine Bourneton, pilote de voltige paraplégique. Théâtre et danse, dès 12 ans, suivi d'un échange avec le public. Source : agenda culturel de Martinique.",
  },
  {
    id: "fortdefrance-voltige-2027-01-22",
    scene: "spectacle",
    city: "fortdefrance",
    category: "Théâtre",
    title: "Voltige",
    date: "2027-01-22",
    time: "19:30",
    place: "Théâtre Aimé Césaire, rue Victor Sévère, 97200 Fort-de-France",
    lat: 14.606168, lng: -61.070015,
    price: "Dès 12 €",
    thumb: "",
    description: "L'histoire de Dorine Bourneton, pilote de voltige paraplégique. Théâtre et danse, dès 12 ans, suivi d'un échange avec le public. Source : agenda culturel de Martinique.",
  },
  {
    id: "fortdefrance-voltige-2027-01-23",
    scene: "spectacle",
    city: "fortdefrance",
    category: "Théâtre",
    title: "Voltige",
    date: "2027-01-23",
    time: "19:30",
    place: "Théâtre Aimé Césaire, rue Victor Sévère, 97200 Fort-de-France",
    lat: 14.606168, lng: -61.070015,
    price: "Dès 12 €",
    thumb: "",
    description: "L'histoire de Dorine Bourneton, pilote de voltige paraplégique. Théâtre et danse, dès 12 ans, suivi d'un échange avec le public. Source : agenda culturel de Martinique.",
  },
  {
    id: "fortdefrance-un-bruissement-de-fourmilieres-2027-01-26",
    scene: "spectacle",
    city: "fortdefrance",
    category: "Théâtre",
    title: "Un bruissement de fourmilières",
    date: "2027-01-26",
    time: "19:00",
    place: "Tropiques Atrium, 6 rue Jacques Cazotte, 97200 Fort-de-France",
    lat: 14.605586, lng: -61.067299,
    price: "Dès 7 €",
    thumb: "",
    description: "Une vieille dame qui perd la mémoire et son aide-soignant martiniquais. Dès 12 ans. Source : agenda culturel de Martinique.",
  },
  {
    id: "fortdefrance-beethova-obas-40-ans-de-scene-2027-01-30",
    scene: "musique",
    city: "fortdefrance",
    category: "Musique",
    title: "Beethova Obas : 40 ans de scène",
    date: "2027-01-30",
    time: "19:30",
    place: "Tropiques Atrium, 6 rue Jacques Cazotte, 97200 Fort-de-France",
    lat: 14.605586, lng: -61.067299,
    price: "15 à 35 €",
    thumb: "",
    description: "Le chanteur et guitariste haïtien, entre rythmes d'Haïti, jazz et bossa nova. Durée 1h30. Source : agenda culturel de Martinique.",
  },
  {
    id: "evry-a-la-recherche-de-qui-soc-2027-01-09",
    scene: "spectacle",
    city: "evry",
    category: "Spectacle",
    title: "À la recherche de Qui Soc ?",
    date: "2027-01-09",
    time: "15:00",
    place: "Théâtre de l'Agora, place de l'Agora, 91000 Évry-Courcouronnes",
    lat: 48.629005, lng: 2.429401,
    price: "7 à 18 €",
    thumb: "",
    description: "Cirque et danse, avec Blaï Mateu Trias (Baro d'evel) et Linda Hayford. Environ 1h, deuxième séance à 18h. Source : Scène nationale de l'Essonne.",
  },
  {
    id: "evry-pyykki-lost-in-laundryland-2027-01-12",
    scene: "spectacle",
    city: "evry",
    category: "Spectacle jeune public",
    title: "Pyykki, Lost in Laundryland",
    date: "2027-01-12",
    time: "10:00",
    place: "Centre culturel Robert Desnos, 3 allée Jean Ferrat, 91130 Ris-Orangis",
    lat: 48.646622, lng: 2.402859,
    price: "7 à 18 €",
    thumb: "",
    description: "Des vêtements deviennent des personnages. Théâtre visuel, 55 minutes, dès 4 ans. Le 12, aussi à 14h30. Source : Scène nationale de l'Essonne.",
  },
  {
    id: "evry-pyykki-lost-in-laundryland-2027-01-13",
    scene: "spectacle",
    city: "evry",
    category: "Spectacle jeune public",
    title: "Pyykki, Lost in Laundryland",
    date: "2027-01-13",
    time: "10:00",
    place: "Centre culturel Robert Desnos, 3 allée Jean Ferrat, 91130 Ris-Orangis",
    lat: 48.646622, lng: 2.402859,
    price: "7 à 18 €",
    thumb: "",
    description: "Des vêtements deviennent des personnages. Théâtre visuel, 55 minutes, dès 4 ans. Le 12, aussi à 14h30. Source : Scène nationale de l'Essonne.",
  },
  {
    id: "evry-si-ca-ne-tenait-qu-a-moi-je-racont-2027-01-14",
    scene: "spectacle",
    city: "evry",
    category: "Théâtre",
    title: "Si ça ne tenait qu'à moi, je raconterais d'autres histoires",
    date: "2027-01-14",
    time: "14:30",
    place: "Théâtre de l'Agora, place de l'Agora, 91000 Évry-Courcouronnes",
    lat: 48.629005, lng: 2.429401,
    price: "7 à 18 €",
    thumb: "",
    description: "Seule en scène d'Aurore Déon, entre poésie, voix et lumière. Dès 16 ans, 1h30. Source : Scène nationale de l'Essonne.",
  },
  {
    id: "evry-si-ca-ne-tenait-qu-a-moi-je-racont-2027-01-15",
    scene: "spectacle",
    city: "evry",
    category: "Théâtre",
    title: "Si ça ne tenait qu'à moi, je raconterais d'autres histoires",
    date: "2027-01-15",
    time: "20:00",
    place: "Théâtre de l'Agora, place de l'Agora, 91000 Évry-Courcouronnes",
    lat: 48.629005, lng: 2.429401,
    price: "7 à 18 €",
    thumb: "",
    description: "Seule en scène d'Aurore Déon, entre poésie, voix et lumière. Dès 16 ans, 1h30. Source : Scène nationale de l'Essonne.",
  },
  {
    id: "evry-si-ca-ne-tenait-qu-a-moi-je-racont-2027-01-16",
    scene: "spectacle",
    city: "evry",
    category: "Théâtre",
    title: "Si ça ne tenait qu'à moi, je raconterais d'autres histoires",
    date: "2027-01-16",
    time: "18:00",
    place: "Théâtre de l'Agora, place de l'Agora, 91000 Évry-Courcouronnes",
    lat: 48.629005, lng: 2.429401,
    price: "7 à 18 €",
    thumb: "",
    description: "Seule en scène d'Aurore Déon, entre poésie, voix et lumière. Dès 16 ans, 1h30, suivi d'un débat à 20h. Source : Scène nationale de l'Essonne.",
  },
  {
    id: "evry-white-washing-2027-01-20",
    scene: "spectacle",
    city: "evry",
    category: "Théâtre",
    title: "White Washing",
    date: "2027-01-20",
    time: "19:30",
    place: "Théâtre de l'Agora, place de l'Agora, 91000 Évry-Courcouronnes",
    lat: 48.629005, lng: 2.429401,
    price: "7 à 18 €",
    thumb: "",
    description: "Spectacle de Rébecca Chaillon et Aurore Déon sur la condition des femmes noires en France. Dès 14 ans, 1h30. Source : Scène nationale de l'Essonne.",
  },
  {
    id: "evry-strano-cirque-sous-chapiteau-2027-01-23",
    scene: "spectacle",
    city: "evry",
    category: "Spectacle",
    title: "Strano : cirque sous chapiteau",
    date: "2027-01-23",
    time: "18:00",
    place: "Ferme du Bois Briard, 91080 Évry-Courcouronnes",
    lat: 48.620832, lng: 2.417153,
    price: "7 à 18 €",
    thumb: "",
    description: "Acrobaties, burlesque et musique en direct, avec Bonaventure Gacon et Titoune. Dès 10 ans, 1h30. Source : Scène nationale de l'Essonne.",
  },
  {
    id: "evry-strano-cirque-sous-chapiteau-2027-02-06",
    scene: "spectacle",
    city: "evry",
    category: "Spectacle",
    title: "Strano : cirque sous chapiteau",
    date: "2027-02-06",
    time: "18:00",
    place: "Ferme du Bois Briard, 91080 Évry-Courcouronnes",
    lat: 48.620832, lng: 2.417153,
    price: "7 à 18 €",
    thumb: "",
    description: "Acrobaties, burlesque et musique en direct, avec Bonaventure Gacon et Titoune. Dès 10 ans, 1h30. Source : Scène nationale de l'Essonne.",
  },
  {
    id: "evry-strano-cirque-sous-chapiteau-2027-01-25",
    scene: "spectacle",
    city: "evry",
    category: "Spectacle",
    title: "Strano : cirque sous chapiteau",
    date: "2027-01-25",
    time: "19:30",
    place: "Ferme du Bois Briard, 91080 Évry-Courcouronnes",
    lat: 48.620832, lng: 2.417153,
    price: "7 à 18 €",
    thumb: "",
    description: "Acrobaties, burlesque et musique en direct, avec Bonaventure Gacon et Titoune. Dès 10 ans, 1h30. Source : Scène nationale de l'Essonne.",
  },
  {
    id: "evry-strano-cirque-sous-chapiteau-2027-02-01",
    scene: "spectacle",
    city: "evry",
    category: "Spectacle",
    title: "Strano : cirque sous chapiteau",
    date: "2027-02-01",
    time: "19:30",
    place: "Ferme du Bois Briard, 91080 Évry-Courcouronnes",
    lat: 48.620832, lng: 2.417153,
    price: "7 à 18 €",
    thumb: "",
    description: "Acrobaties, burlesque et musique en direct, avec Bonaventure Gacon et Titoune. Dès 10 ans, 1h30. Source : Scène nationale de l'Essonne.",
  },
  {
    id: "evry-strano-cirque-sous-chapiteau-2027-02-02",
    scene: "spectacle",
    city: "evry",
    category: "Spectacle",
    title: "Strano : cirque sous chapiteau",
    date: "2027-02-02",
    time: "19:30",
    place: "Ferme du Bois Briard, 91080 Évry-Courcouronnes",
    lat: 48.620832, lng: 2.417153,
    price: "7 à 18 €",
    thumb: "",
    description: "Acrobaties, burlesque et musique en direct, avec Bonaventure Gacon et Titoune. Dès 10 ans, 1h30. Source : Scène nationale de l'Essonne.",
  },
  {
    id: "evry-strano-cirque-sous-chapiteau-2027-02-05",
    scene: "spectacle",
    city: "evry",
    category: "Spectacle",
    title: "Strano : cirque sous chapiteau",
    date: "2027-02-05",
    time: "20:00",
    place: "Ferme du Bois Briard, 91080 Évry-Courcouronnes",
    lat: 48.620832, lng: 2.417153,
    price: "7 à 18 €",
    thumb: "",
    description: "Acrobaties, burlesque et musique en direct, avec Bonaventure Gacon et Titoune. Dès 10 ans, 1h30. Source : Scène nationale de l'Essonne.",
  },
  {
    id: "evry-balsam-concert-des-sens-2027-01-28",
    scene: "musique",
    city: "evry",
    category: "Musique",
    title: "Balsam : concert des sens",
    date: "2027-01-28",
    time: "19:30",
    place: "Centre culturel Robert Desnos, 3 allée Jean Ferrat, 91130 Ris-Orangis",
    lat: 48.646622, lng: 2.402859,
    price: "7 à 18 €",
    thumb: "",
    description: "Musique ancienne en direct, parfums et dégustations, par Laïka et Zefiro Torna. 1h15. Source : Scène nationale de l'Essonne.",
  },
  {
    id: "evry-balsam-concert-des-sens-2027-01-29",
    scene: "musique",
    city: "evry",
    category: "Musique",
    title: "Balsam : concert des sens",
    date: "2027-01-29",
    time: "20:00",
    place: "Centre culturel Robert Desnos, 3 allée Jean Ferrat, 91130 Ris-Orangis",
    lat: 48.646622, lng: 2.402859,
    price: "7 à 18 €",
    thumb: "",
    description: "Musique ancienne en direct, parfums et dégustations, par Laïka et Zefiro Torna. 1h15. Source : Scène nationale de l'Essonne.",
  },
  {
    id: "cayenne-les-lundis-du-cafe-de-la-gare-2027-01-04",
    scene: "festif",
    city: "cayenne",
    category: "Soirée",
    title: "Les lundis du Café de la Gare",
    date: "2027-01-04",
    time: "20:00",
    place: "Café de la Gare, avenue Léopold Héder, 97300 Cayenne",
    lat: 4.941803, lng: -52.330369,
    price: "Prix à vérifier",
    thumb: "",
    description: "Soirée de carnaval sans masque, de 20h à 2h. Source : Carnaval de Guyane.",
  },
  {
    id: "cayenne-les-lundis-du-cafe-de-la-gare-2027-01-11",
    scene: "festif",
    city: "cayenne",
    category: "Soirée",
    title: "Les lundis du Café de la Gare",
    date: "2027-01-11",
    time: "20:00",
    place: "Café de la Gare, avenue Léopold Héder, 97300 Cayenne",
    lat: 4.941803, lng: -52.330369,
    price: "Prix à vérifier",
    thumb: "",
    description: "Soirée de carnaval sans masque, de 20h à 2h. Source : Carnaval de Guyane.",
  },
  {
    id: "cayenne-les-lundis-du-cafe-de-la-gare-2027-01-18",
    scene: "festif",
    city: "cayenne",
    category: "Soirée",
    title: "Les lundis du Café de la Gare",
    date: "2027-01-18",
    time: "20:00",
    place: "Café de la Gare, avenue Léopold Héder, 97300 Cayenne",
    lat: 4.941803, lng: -52.330369,
    price: "Prix à vérifier",
    thumb: "",
    description: "Soirée de carnaval sans masque, de 20h à 2h. Source : Carnaval de Guyane.",
  },
  {
    id: "cayenne-les-lundis-du-cafe-de-la-gare-2027-01-25",
    scene: "festif",
    city: "cayenne",
    category: "Soirée",
    title: "Les lundis du Café de la Gare",
    date: "2027-01-25",
    time: "20:00",
    place: "Café de la Gare, avenue Léopold Héder, 97300 Cayenne",
    lat: 4.941803, lng: -52.330369,
    price: "Prix à vérifier",
    thumb: "",
    description: "Soirée de carnaval sans masque, de 20h à 2h. Source : Carnaval de Guyane.",
  },
  {
    id: "cayenne-les-lundis-du-cafe-de-la-gare-2027-02-01",
    scene: "festif",
    city: "cayenne",
    category: "Soirée",
    title: "Les lundis du Café de la Gare",
    date: "2027-02-01",
    time: "20:00",
    place: "Café de la Gare, avenue Léopold Héder, 97300 Cayenne",
    lat: 4.941803, lng: -52.330369,
    price: "Prix à vérifier",
    thumb: "",
    description: "Soirée de carnaval sans masque, de 20h à 2h. Source : Carnaval de Guyane.",
  },
  {
    id: "moug-louisa-gagliardi-in-plain-sight-2027-04-04",
    scene: "expo",
    city: "moug",
    category: "Expo",
    title: "Louisa Gagliardi : In Plain Sight",
    date: "2026-12-30",
    dateDebut: "2026-11-06", dateFin: "2027-04-04", periodes: [["2026-11-06", "2026-12-24"], ["2026-12-26", "2026-12-31"], ["2027-01-02", "2027-04-04"]], horaires: { debut: "11:00", fin: "17:00" },
    time: "11:00",
    place: "Centre d'art, 1 place du Commandant Lamy, 06250 Mougins",
    lat: 43.600321, lng: 6.994477,
    price: "10 €, 5 € pour les Mouginois",
    thumb: "",
    description: "Peintures et sculptures de l'artiste suisse. Tous les jours, de 11h à 13h et de 14h à 17h. Source : FAMM.",
  },
  {
    id: "moug-ce-que-le-jour-doit-a-la-nuit-comp-2027-01-23",
    scene: "spectacle",
    city: "moug",
    category: "Danse",
    title: "Ce que le jour doit à la nuit, compagnie Hervé Koubi",
    date: "2027-01-23",
    time: "20:30",
    place: "Le Minotaure, Espace Francis Huger, 06220 Vallauris",
    lat: 43.580898, lng: 7.053883,
    price: "10 à 12 €",
    thumb: "",
    description: "Spectacle de danse, 1h15. Source : office de tourisme de Vallauris Golfe-Juan.",
  },
  {
    id: "auch-visite-guidee-auch-a-l-epoque-de-d-2027-01-03",
    scene: "expo",
    city: "auch",
    category: "Visite guidée",
    title: "Visite guidée : Auch à l'époque de d'Artagnan",
    date: "2027-01-03",
    time: "15:00",
    place: "Devant l'office de tourisme, 3 place de la République, 32000 Auch",
    lat: 43.64663, lng: 0.585251,
    price: "6 €, réduit 3 €, gratuit moins de 18 ans",
    thumb: "",
    description: "La ville au temps du mousquetaire, 1h30 environ. Réservation en ligne possible. Source : office de tourisme.",
  },
  {
    id: "auch-couleurs-d-empreintes-2027-01-27",
    scene: "expo",
    city: "auch",
    category: "Expo",
    title: "Couleurs d'empreintes",
    date: "2027-01-04",
    dateDebut: "2027-01-04", dateFin: "2027-01-27",
    time: "",
    place: "CIRCa, Dôme de Gascogne, 32000 Auch",
    lat: 43.6524, lng: 0.59321,
    price: "Gratuit",
    thumb: "",
    description: "Photos et art urbain, par Pauline Thollet et Pandaman avec des jeunes de la maison d'enfants Rimedo. Heures à vérifier auprès de CIRCa. Source : agenda culturel du Gers.",
  },
  {
    id: "auch-extras-terrestres-ou-nos-petites-m-2027-01-21",
    scene: "spectacle",
    city: "auch",
    category: "Spectacle",
    title: "Extras terrestres ou Nos petites métamorphoses",
    date: "2027-01-21",
    time: "19:00",
    place: "CIRCa, salle Bernard Turin, 32000 Auch",
    lat: 43.6524, lng: 0.59321,
    price: "Gratuit",
    thumb: "",
    description: "Cirque et théâtre participatif sur notre lien avec la nature, par la compagnie La Sensitive. Source : CIRCa.",
  },
  {
    id: "auch-derriere-2027-01-20",
    scene: "spectacle",
    city: "auch",
    category: "Danse",
    title: "Derrière",
    date: "2027-01-20",
    time: "20:00",
    place: "CIRCa, Dôme de Gascogne, 32000 Auch",
    lat: 43.6524, lng: 0.59321,
    price: "16 €, réduit 12 €",
    thumb: "",
    description: "Deux danseurs enchaînent les numéros ratés. Danse et humour, dès 10 ans, 1h10. Source : CIRCa.",
  },
  {
    id: "auch-la-toute-petite-vague-2027-01-27",
    scene: "spectacle",
    city: "auch",
    category: "Spectacle jeune public",
    title: "La toute petite vague",
    date: "2027-01-27",
    time: "16:00",
    place: "CIRCa, salle Bernard Turin, 32000 Auch",
    lat: 43.6524, lng: 0.59321,
    price: "8 €",
    thumb: "",
    description: "Danse au bord de la mer, dès 2 ans, puis improvisation avec le public. Source : CIRCa.",
  },
  {
    id: "auch-abysses-2027-02-04",
    scene: "spectacle",
    city: "auch",
    category: "Théâtre",
    title: "Abysses",
    date: "2027-02-04",
    time: "20:00",
    place: "CIRCa, salle Bernard Turin, 32000 Auch",
    lat: 43.6524, lng: 0.59321,
    price: "16 €, réduit 12 €",
    thumb: "",
    description: "Théâtre contemporain, dès 15 ans, 1h20. Source : CIRCa.",
  },
  {
    id: "stdenisreunion-traite-de-bave-et-d-eternite-2027-01-30",
    scene: "expo",
    city: "stdenisreunion",
    category: "Expo",
    title: "Traité de bave et d'éternité",
    date: "2026-12-30",
    dateDebut: "2026-09-26", dateFin: "2027-01-30", periodes: [["2026-09-26", "2026-12-31"], ["2027-01-02", "2027-01-30"]], jours: [2, 3, 4, 5, 6], horaires: { debut: "10:00", fin: "18:00" },
    time: "10:00",
    place: "Cité des Arts, Le Fanal, 23 rue Léopold Rambaud, 97490 Saint-Denis (La Réunion)",
    lat: -20.885389, lng: 55.46901,
    price: "Gratuit",
    thumb: "",
    description: "Sculptures, vidéos, peintures et photos. Du mardi au samedi, de 10h à 12h30 et de 13h30 à 18h. Source : agenda culturel de La Réunion.",
  },
  {
    id: "cannes-marion-charlet-felicita-2027-01-10",
    scene: "expo",
    city: "cannes",
    category: "Expo",
    title: "Marion Charlet : Felicità",
    date: "2027-01-02",
    dateDebut: "2027-01-02", dateFin: "2027-01-10", jours: [0, 2, 3, 4, 5, 6], horaires: { debut: "14:00", fin: "18:00" },
    time: "14:00",
    place: "Suquet des Artistes, 7 rue Saint-Dizier, 06400 Cannes",
    lat: 43.551162, lng: 7.008766,
    price: "4,50 €, gratuit le dimanche 3 janvier",
    thumb: "",
    description: "Derniers jours, jusqu'au 10 janvier. Fermé le lundi. Ouvert dès 10h le week-end et pendant les vacances. Source : ville de Cannes.",
  },
  {
    id: "cannes-picabia-mediterranee-l-atelier-azu-2027-04-25",
    scene: "expo",
    city: "cannes",
    category: "Expo",
    title: "Picabia Méditerranée, l'atelier azuréen",
    date: "2026-12-30",
    dateDebut: "2026-12-05", dateFin: "2027-04-25", periodes: [["2026-12-05", "2026-12-31"], ["2027-01-02", "2027-04-25"]], jours: [0, 2, 3, 4, 5, 6], horaires: { debut: "10:00", fin: "18:00" },
    time: "10:00",
    place: "La Malmaison, 47 boulevard de la Croisette, 06400 Cannes",
    lat: 43.550017, lng: 7.024767,
    price: "6,50 €, réduit 3,50 €",
    thumb: "",
    description: "Francis Picabia et la Côte d'Azur, sur trois niveaux. De 10h à 13h et de 14h à 18h, fermé le lundi. Source : ville de Cannes.",
  },
  {
    id: "cannes-alexandre-roubtzoff-sous-le-soleil-2027-03-31",
    scene: "expo",
    city: "cannes",
    category: "Expo",
    title: "Alexandre Roubtzoff : sous le soleil de Carthage",
    date: "2026-12-30",
    dateDebut: "2026-12-12", dateFin: "2027-03-31", periodes: [["2026-12-12", "2026-12-31"], ["2027-01-02", "2027-03-31"]], jours: [0, 2, 3, 4, 5, 6], horaires: { debut: "10:00", fin: "17:00" },
    time: "10:00",
    place: "Musée des explorations du monde, place de la Castre, 06400 Cannes",
    lat: 43.550167, lng: 7.009917,
    price: "Dès 3,50 €",
    thumb: "",
    description: "Une centaine d'œuvres du peintre de la Tunisie. De 10h à 13h et de 14h à 17h, fermé le lundi. Prolongée jusqu'au 27 juin, heures d'été à vérifier. Source : ville de Cannes.",
  },
  {
    id: "cannes-les-oublies-du-fort-royal-2027-01-31",
    scene: "expo",
    city: "cannes",
    category: "Expo",
    title: "Les oubliés du Fort Royal",
    date: "2027-01-02",
    dateDebut: "2027-01-02", dateFin: "2027-01-31",
    time: "10:30",
    place: "Musée du Masque de fer et du Fort Royal, île Sainte-Marguerite, 06400 Cannes",
    lat: 43.523889, lng: 7.045452,
    price: "Dès 3,50 €",
    thumb: "",
    description: "Les civils internés sur l'île pendant la Première Guerre mondiale. Bateau à prévoir, non compris. Visible jusqu'au 30 mai, heures à vérifier après janvier. Source : agenda culturel des Alpes-Maritimes.",
  },
  {
    id: "cannes-cannes-a-l-affiche-2027-01-29",
    scene: "expo",
    city: "cannes",
    category: "Expo",
    title: "Cannes à l'affiche",
    date: "2027-01-04",
    dateDebut: "2027-01-04", dateFin: "2027-01-29", jours: [1, 2, 3, 4, 5],
    time: "13:30",
    place: "Archives municipales, Espace Calmette, 18 rue du Docteur Calmette, 06400 Cannes",
    lat: 43.55698, lng: 7.02122,
    price: "Gratuit",
    thumb: "",
    description: "Les affiches des collections de la ville, en semaine. Visible jusqu'au 11 juin, heures à vérifier après janvier. Source : agenda culturel des Alpes-Maritimes.",
  },
  {
    id: "hyeres-visite-des-reserves-de-la-mediathe-2027-01-07",
    scene: "expo",
    city: "hyeres",
    category: "Visite guidée",
    title: "Visite des réserves de la médiathèque",
    date: "2027-01-07",
    time: "10:00",
    place: "Médiathèque, place Théodore Lefèvre, 83400 Hyères",
    lat: 43.116732, lng: 6.13139,
    price: "Gratuit",
    thumb: "",
    description: "Une heure parmi les livres anciens, par groupe de 3 personnes. Réservation obligatoire. Source : ville d'Hyères.",
  },
  {
    id: "hyeres-conference-peut-on-tout-dire-sans-2027-01-08",
    scene: "festif",
    city: "hyeres",
    category: "Divers",
    title: "Conférence : peut-on tout dire sans risque ?",
    date: "2027-01-08",
    time: "18:00",
    place: "Park Hôtel, salle Benoîte Groult, 16 avenue de Belgique, 83400 Hyères",
    lat: 43.119968, lng: 6.130999,
    price: "5 €",
    thumb: "",
    description: "Débat sur la liberté de la presse avec Dominique Dabin, 1h30. Visite de l'exposition Marc Ash comprise, de 16h à 18h. Source : ville d'Hyères.",
  },
  {
    id: "hyeres-basket-elite-2-hyeres-toulon-chalo-2027-01-08",
    scene: "sport",
    city: "hyeres",
    category: "Sport",
    title: "Basket Élite 2 : Hyères-Toulon / Châlons-Reims",
    date: "2027-01-08",
    time: "20:00",
    place: "Espace 3000, 83400 Hyères",
    lat: 43.105, lng: 6.129,
    price: "Prix à vérifier",
    thumb: "",
    description: "Match du HTV Basket à domicile. Source : ville d'Hyères.",
  },
  {
    id: "hyeres-visite-du-domaine-de-san-salvadour-2027-01-09",
    scene: "expo",
    city: "hyeres",
    category: "Visite guidée",
    title: "Visite du domaine de San Salvadour",
    date: "2027-01-09",
    time: "09:30",
    place: "Parking du stade, hôpital San Salvadour, 4312 route de l'Almanarre, 83400 Hyères",
    lat: 43.084566, lng: 6.111594,
    price: "8 €, gratuit moins de 18 ans",
    thumb: "",
    description: "Deux heures dans un ancien domaine classé monument historique. Réservation obligatoire, chaussures fermées. Source : ville d'Hyères.",
  },
  {
    id: "hyeres-observation-des-oiseaux-a-la-lieur-2027-01-09",
    scene: "festif",
    city: "hyeres",
    category: "Divers",
    title: "Observation des oiseaux à la Lieurette",
    date: "2027-01-09",
    time: "09:00",
    place: "Bout de l'impasse des Cardamines, 83400 Hyères",
    lat: 43.104184, lng: 6.148158,
    price: "Prix à vérifier",
    thumb: "",
    description: "Sortie de 2 heures avec la LPO, 12 personnes au plus. Réservation obligatoire auprès de la LPO. Source : ville d'Hyères.",
  },
  {
    id: "hyeres-basket-elite-2-hyeres-toulon-quimp-2027-01-22",
    scene: "sport",
    city: "hyeres",
    category: "Sport",
    title: "Basket Élite 2 : Hyères-Toulon / Quimper",
    date: "2027-01-22",
    time: "20:00",
    place: "Espace 3000, 83400 Hyères",
    lat: 43.105, lng: 6.129,
    price: "Prix à vérifier",
    thumb: "",
    description: "Match du HTV Basket à domicile. Source : ville d'Hyères.",
  },
  {
    id: "hyeres-rugby-hyeres-carqueiranne-la-crau-2027-01-24",
    scene: "sport",
    city: "hyeres",
    category: "Sport",
    title: "Rugby : Hyères Carqueiranne La Crau / Fos-sur-Mer",
    date: "2027-01-24",
    time: "15:15",
    place: "Stade André Véran, 83400 Hyères",
    lat: 43.120213, lng: 6.149801,
    price: "Prix à vérifier",
    thumb: "",
    description: "Match à domicile, réserve à 13h30. Buvette sur place. Source : ville d'Hyères.",
  },
  // ===== Villes peu fournies, lot 5 — 30 déc. 2026 (14 sorties, sources officielles ou agendas locaux, absentes des robots) =====
  {
    id: "cherbourg-visite-guidee-la-formation-des-art-2027-01-06",
    scene: "expo",
    city: "cherbourg",
    category: "Visite guidée",
    title: "Visite guidée : la formation des artistes au XIXe siècle",
    date: "2027-01-06",
    time: "15:00",
    place: "Musée Thomas Henry, esplanade de la Laïcité, 50100 Cherbourg-en-Cotentin",
    lat: 49.637222, lng: -1.623056,
    price: "8 €, gratuit moins de 26 ans",
    thumb: "",
    description: "Comment devenait-on artiste au XIXe siècle ? Visite d'une heure. Sur réservation. Source : ville de Cherbourg-en-Cotentin.",
  },
  {
    id: "cherbourg-arty-babies-au-musee-thomas-henry-2027-01-10",
    scene: "festif",
    city: "cherbourg",
    category: "Famille",
    title: "Arty Babies au musée Thomas Henry",
    date: "2027-01-10",
    time: "11:00",
    place: "Musée Thomas Henry, esplanade de la Laïcité, 50100 Cherbourg-en-Cotentin",
    lat: 49.637222, lng: -1.623056,
    price: "4 € par enfant",
    thumb: "",
    description: "Visite sensorielle de 30 minutes pour les 2 à 4 ans, accompagnés d'un adulte (gratuit pour lui). Sur réservation. Source : ville de Cherbourg-en-Cotentin.",
  },
  {
    id: "cherbourg-visite-guidee-de-la-salle-jean-fra-2027-01-10",
    scene: "expo",
    city: "cherbourg",
    category: "Visite guidée",
    title: "Visite guidée de la salle Jean-François Millet",
    date: "2027-01-10",
    time: "15:00",
    place: "Musée Thomas Henry, esplanade de la Laïcité, 50100 Cherbourg-en-Cotentin",
    lat: 49.637222, lng: -1.623056,
    price: "8 €, gratuit moins de 26 ans",
    thumb: "",
    description: "Une heure devant les œuvres de Millet. Sur réservation. Source : ville de Cherbourg-en-Cotentin.",
  },
  {
    id: "cherbourg-cafe-musee-les-portraits-de-millet-2027-01-10",
    scene: "festif",
    city: "cherbourg",
    category: "Divers",
    title: "Café-musée : les portraits de Millet",
    date: "2027-01-10",
    time: "16:30",
    place: "Musée Thomas Henry, esplanade de la Laïcité, 50100 Cherbourg-en-Cotentin",
    lat: 49.637222, lng: -1.623056,
    price: "8 €, gratuit moins de 26 ans",
    thumb: "",
    description: "Discussion d'une heure autour des portraits de Millet, avec un thé ou un café. Sur réservation. Source : ville de Cherbourg-en-Cotentin.",
  },
  {
    id: "cherbourg-atelier-enfants-la-mer-2027-01-20",
    scene: "festif",
    city: "cherbourg",
    category: "Famille",
    title: "Atelier enfants : la mer",
    date: "2027-01-20",
    time: "15:00",
    place: "Musée Thomas Henry, esplanade de la Laïcité, 50100 Cherbourg-en-Cotentin",
    lat: 49.637222, lng: -1.623056,
    price: "4 € par enfant",
    thumb: "",
    description: "Visite et atelier pour les 4 à 7 ans, 1h15, avec un adulte. Sur réservation. Source : ville de Cherbourg-en-Cotentin.",
  },
  {
    id: "cherbourg-visite-guidee-les-artistes-femmes-2027-01-27",
    scene: "expo",
    city: "cherbourg",
    category: "Visite guidée",
    title: "Visite guidée : les artistes femmes du musée",
    date: "2027-01-27",
    time: "15:00",
    place: "Musée Thomas Henry, esplanade de la Laïcité, 50100 Cherbourg-en-Cotentin",
    lat: 49.637222, lng: -1.623056,
    price: "8 €, gratuit moins de 26 ans",
    thumb: "",
    description: "Les artistes femmes du musée Thomas Henry, visite d'une heure. Sur réservation. Source : ville de Cherbourg-en-Cotentin.",
  },
  {
    id: "basseterre-filles-de-l-inde-femmes-de-guadelo-2027-06-25",
    scene: "expo",
    city: "basseterre",
    category: "Expo",
    title: "Filles de l'Inde, femmes de Guadeloupe",
    date: "2026-12-30",
    dateDebut: "2026-12-04", dateFin: "2027-06-25", periodes: [["2026-12-04", "2026-12-31"], ["2027-01-04", "2027-06-25"]], jours: [1, 2, 3, 4, 5], horaires: { debut: "08:00", fin: "13:00" },
    time: "08:00",
    place: "Archives départementales de la Guadeloupe, 97113 Gourbeyre",
    lat: 15.989125, lng: -61.710192,
    price: "Gratuit",
    thumb: "",
    description: "L'histoire des familles d'origine indienne depuis 1854. Du lundi au vendredi dès 8h ; lundi, mardi et jeudi aussi de 14h à 17h. Source : Archives départementales.",
  },
  {
    id: "basseterre-formn-val-ouverture-du-carnaval-2027-01-09",
    scene: "festif",
    city: "basseterre",
    category: "Divers",
    title: "FormN'VAL : ouverture du carnaval",
    date: "2027-01-09",
    time: "18:00",
    place: "Champ d'Arbaud, 97100 Basse-Terre",
    lat: 15.9948, lng: -61.7261,
    price: "Gratuit",
    thumb: "",
    description: "Zumba, groupes Phoenix et K'Mawon, spectacle. Bar à maquillage dès 16h30, 5 €. Source : agenda France-Antilles.",
  },
  {
    id: "basseterre-sibylline-compagnie-zimarel-2027-01-16",
    scene: "spectacle",
    city: "basseterre",
    category: "Danse",
    title: "Sibylline : compagnie Zimarèl",
    date: "2027-01-16",
    time: "18:00",
    place: "L'Artchipel, boulevard Félix Eboué, 97100 Basse-Terre",
    lat: 15.9944, lng: -61.7275,
    price: "8 €",
    thumb: "",
    description: "Neuf danseurs dirigés par Léo Lérus, entre gwoka et léwòz. Présentation de fin de résidence. Source : L'Artchipel.",
  },
  {
    id: "basseterre-ti-bwa-au-cur-2027-02-05",
    scene: "spectacle",
    city: "basseterre",
    category: "Spectacle jeune public",
    title: "Ti Bwa au cœur",
    date: "2027-02-05",
    time: "19:00",
    place: "L'Artchipel, boulevard Félix Eboué, 97100 Basse-Terre",
    lat: 15.9944, lng: -61.7275,
    price: "6 à 12 €",
    thumb: "",
    description: "Spectacle du temps fort jeunesse, salle Jenny Alpha. Source : L'Artchipel.",
  },
  {
    id: "mamoudzou-soiree-karaoke-au-5-5-2027-01-07",
    scene: "festif",
    city: "mamoudzou",
    category: "Soirée",
    title: "Soirée karaoké au 5/5",
    date: "2027-01-07",
    time: "19:00",
    place: "5/5, 97600 Mamoudzou",
    lat: -12.778335, lng: 45.231786,
    price: "Gratuit",
    thumb: "",
    description: "Karaoké chaque jeudi, de 19h à 22h, entrée gratuite. Source : Sortir à Mayotte.",
  },
  {
    id: "mamoudzou-soiree-karaoke-au-5-5-2027-01-14",
    scene: "festif",
    city: "mamoudzou",
    category: "Soirée",
    title: "Soirée karaoké au 5/5",
    date: "2027-01-14",
    time: "19:00",
    place: "5/5, 97600 Mamoudzou",
    lat: -12.778335, lng: 45.231786,
    price: "Gratuit",
    thumb: "",
    description: "Karaoké chaque jeudi, de 19h à 22h, entrée gratuite. Source : Sortir à Mayotte.",
  },
  {
    id: "mamoudzou-soiree-karaoke-au-5-5-2027-01-21",
    scene: "festif",
    city: "mamoudzou",
    category: "Soirée",
    title: "Soirée karaoké au 5/5",
    date: "2027-01-21",
    time: "19:00",
    place: "5/5, 97600 Mamoudzou",
    lat: -12.778335, lng: 45.231786,
    price: "Gratuit",
    thumb: "",
    description: "Karaoké chaque jeudi, de 19h à 22h, entrée gratuite. Source : Sortir à Mayotte.",
  },
  {
    id: "mamoudzou-soiree-karaoke-au-5-5-2027-01-28",
    scene: "festif",
    city: "mamoudzou",
    category: "Soirée",
    title: "Soirée karaoké au 5/5",
    date: "2027-01-28",
    time: "19:00",
    place: "5/5, 97600 Mamoudzou",
    lat: -12.778335, lng: 45.231786,
    price: "Gratuit",
    thumb: "",
    description: "Karaoké chaque jeudi, de 19h à 22h, entrée gratuite. Source : Sortir à Mayotte.",
  },
  {
    id: "mamoudzou-battle-happy-break-day-2027-01-16",
    scene: "festif",
    city: "mamoudzou",
    category: "Divers",
    title: "Battle Happy Break Day",
    date: "2027-01-16",
    time: "12:00",
    place: "City stade de Hapandzo, 97670 Ouangani",
    lat: -12.835211, lng: 45.131719,
    price: "Gratuit",
    thumb: "",
    description: "Après-midi hip-hop, de 12h à 17h : battles de breakdance et concours de rap, avec l'association Feedback Crew. Source : Sortir à Mayotte.",
  },
  {
    id: "verdun-the-folk-en-meuse-2027-01-10",
    scene: "festif",
    city: "verdun",
    category: "Divers",
    title: "Thé folk en Meuse",
    date: "2027-01-10",
    time: "14:30",
    place: "Centre socio-culturel, 26 rue du Général de Gaulle, 55300 Lacroix-sur-Meuse",
    lat: 48.973054, lng: 5.511973,
    price: "Dès 6 €",
    thumb: "",
    description: "Bal de danses traditionnelles, avec initiation pour les débutants, de 14h30 à 18h. Source : OpenAgenda, Tradlor.",
  },
  {
    id: "verdun-salga-la-luna-lassina-a-etain-2027-01-22",
    scene: "musique",
    city: "verdun",
    category: "Musique",
    title: "Salga la luna : Lassina, à Étain",
    date: "2027-01-22",
    time: "20:30",
    place: "La Halle d'Étain, 2 rue des Casernes, 55400 Étain",
    lat: 49.207403, lng: 5.641291,
    price: "8 €",
    thumb: "",
    description: "Concert entre jazz et musiques du monde, 1h15, réservation auprès de La Halle. Source : agenda local Oazis.",
  },
  // ===== Villes peu fournies, lot 4 — 30 déc. 2026 (40 sorties, sources officielles ou agendas locaux, absentes des robots) =====
  {
    id: "gap-hockey-gap-contre-nice-2027-01-08",
    scene: "sport",
    city: "gap",
    category: "Sport",
    title: "Hockey : Gap contre Nice",
    date: "2027-01-08",
    time: "20:00",
    place: "Alp'Arena, boulevard Pierre et Marie Curie, 05000 Gap",
    lat: 44.560487, lng: 6.085631,
    price: "Dès 20 €",
    thumb: "",
    description: "Match des Rapaces de Gap à la patinoire Alp'Arena. Source : office de tourisme Gap Tallard Durance.",
  },
  {
    id: "gap-hockey-gap-contre-bordeaux-2027-01-12",
    scene: "sport",
    city: "gap",
    category: "Sport",
    title: "Hockey : Gap contre Bordeaux",
    date: "2027-01-12",
    time: "20:00",
    place: "Alp'Arena, boulevard Pierre et Marie Curie, 05000 Gap",
    lat: 44.560487, lng: 6.085631,
    price: "Dès 20 €",
    thumb: "",
    description: "Match des Rapaces de Gap à la patinoire Alp'Arena. Source : office de tourisme Gap Tallard Durance.",
  },
  {
    id: "gap-hockey-gap-contre-briancon-2027-01-19",
    scene: "sport",
    city: "gap",
    category: "Sport",
    title: "Hockey : Gap contre Briançon",
    date: "2027-01-19",
    time: "20:00",
    place: "Alp'Arena, boulevard Pierre et Marie Curie, 05000 Gap",
    lat: 44.560487, lng: 6.085631,
    price: "Dès 20 €",
    thumb: "",
    description: "Match des Rapaces de Gap à la patinoire Alp'Arena. Source : office de tourisme Gap Tallard Durance.",
  },
  {
    id: "gap-hockey-gap-contre-amiens-2027-01-26",
    scene: "sport",
    city: "gap",
    category: "Sport",
    title: "Hockey : Gap contre Amiens",
    date: "2027-01-26",
    time: "20:00",
    place: "Alp'Arena, boulevard Pierre et Marie Curie, 05000 Gap",
    lat: 44.560487, lng: 6.085631,
    price: "Dès 20 €",
    thumb: "",
    description: "Match des Rapaces de Gap à la patinoire Alp'Arena. Source : office de tourisme Gap Tallard Durance.",
  },
  {
    id: "gap-hockey-gap-contre-anglet-2027-01-31",
    scene: "sport",
    city: "gap",
    category: "Sport",
    title: "Hockey : Gap contre Anglet",
    date: "2027-01-31",
    time: "18:30",
    place: "Alp'Arena, boulevard Pierre et Marie Curie, 05000 Gap",
    lat: 44.560487, lng: 6.085631,
    price: "Dès 20 €",
    thumb: "",
    description: "Match des Rapaces de Gap à la patinoire Alp'Arena. Source : office de tourisme Gap Tallard Durance.",
  },
  {
    id: "gap-les-secrets-des-escartons-2027-01-06",
    scene: "spectacle",
    city: "gap",
    category: "Cinéma",
    title: "Les secrets des Escartons",
    date: "2027-01-06",
    time: "14:30",
    place: "Cinémathèque d'images de montagne, 7 bis rue du Forest d'Entrais, 05000 Gap",
    lat: 44.569342, lng: 6.090285,
    price: "6 €, réduit 4 €",
    thumb: "",
    description: "Film de Michel Fauré sur l'histoire d'une communauté des Alpes, née en 1343 entre France et Italie. Source : office de tourisme Gap Tallard Durance.",
  },
  {
    id: "gap-les-secrets-des-escartons-2027-01-16",
    scene: "spectacle",
    city: "gap",
    category: "Cinéma",
    title: "Les secrets des Escartons",
    date: "2027-01-16",
    time: "17:00",
    place: "Cinémathèque d'images de montagne, 7 bis rue du Forest d'Entrais, 05000 Gap",
    lat: 44.569342, lng: 6.090285,
    price: "6 €, réduit 4 €",
    thumb: "",
    description: "Film de Michel Fauré sur l'histoire d'une communauté des Alpes, née en 1343 entre France et Italie. Source : office de tourisme Gap Tallard Durance.",
  },
  {
    id: "gap-les-secrets-des-escartons-2027-01-23",
    scene: "spectacle",
    city: "gap",
    category: "Cinéma",
    title: "Les secrets des Escartons",
    date: "2027-01-23",
    time: "14:30",
    place: "Cinémathèque d'images de montagne, 7 bis rue du Forest d'Entrais, 05000 Gap",
    lat: 44.569342, lng: 6.090285,
    price: "6 €, réduit 4 €",
    thumb: "",
    description: "Film de Michel Fauré sur l'histoire d'une communauté des Alpes, née en 1343 entre France et Italie. Source : office de tourisme Gap Tallard Durance.",
  },
  {
    id: "gap-les-secrets-des-escartons-2027-01-29",
    scene: "spectacle",
    city: "gap",
    category: "Cinéma",
    title: "Les secrets des Escartons",
    date: "2027-01-29",
    time: "18:00",
    place: "Cinémathèque d'images de montagne, 7 bis rue du Forest d'Entrais, 05000 Gap",
    lat: 44.569342, lng: 6.090285,
    price: "6 €, réduit 4 €",
    thumb: "",
    description: "Film de Michel Fauré sur l'histoire d'une communauté des Alpes, née en 1343 entre France et Italie. Source : office de tourisme Gap Tallard Durance.",
  },
  {
    id: "gap-echoes-of-ceuse-2027-01-06",
    scene: "spectacle",
    city: "gap",
    category: "Cinéma",
    title: "Echoes of Céüse",
    date: "2027-01-06",
    time: "20:00",
    place: "Cinémathèque d'images de montagne, 7 bis rue du Forest d'Entrais, 05000 Gap",
    lat: 44.569342, lng: 6.090285,
    price: "6 €, réduit 4 €",
    thumb: "",
    description: "Film de Benoit Regord, 52 minutes, sur l'histoire de la falaise de Céüse et de ses grimpeurs. Source : office de tourisme Gap Tallard Durance.",
  },
  {
    id: "gap-echoes-of-ceuse-2027-01-15",
    scene: "spectacle",
    city: "gap",
    category: "Cinéma",
    title: "Echoes of Céüse",
    date: "2027-01-15",
    time: "18:00",
    place: "Cinémathèque d'images de montagne, 7 bis rue du Forest d'Entrais, 05000 Gap",
    lat: 44.569342, lng: 6.090285,
    price: "6 €, réduit 4 €",
    thumb: "",
    description: "Film de Benoit Regord, 52 minutes, sur l'histoire de la falaise de Céüse et de ses grimpeurs. Source : office de tourisme Gap Tallard Durance.",
  },
  {
    id: "gap-echoes-of-ceuse-2027-01-23",
    scene: "spectacle",
    city: "gap",
    category: "Cinéma",
    title: "Echoes of Céüse",
    date: "2027-01-23",
    time: "17:00",
    place: "Cinémathèque d'images de montagne, 7 bis rue du Forest d'Entrais, 05000 Gap",
    lat: 44.569342, lng: 6.090285,
    price: "6 €, réduit 4 €",
    thumb: "",
    description: "Film de Benoit Regord, 52 minutes, sur l'histoire de la falaise de Céüse et de ses grimpeurs. Source : office de tourisme Gap Tallard Durance.",
  },
  {
    id: "gap-peuples-en-sursis-2027-01-09",
    scene: "spectacle",
    city: "gap",
    category: "Cinéma",
    title: "Peuples en sursis",
    date: "2027-01-09",
    time: "14:30",
    place: "Cinémathèque d'images de montagne, 7 bis rue du Forest d'Entrais, 05000 Gap",
    lat: 44.569342, lng: 6.090285,
    price: "6 €, réduit 4 €",
    thumb: "",
    description: "Film de Cédric Tassan, à vélo en Afghanistan à la rencontre des Hazaras et des Wakhis. Version originale sous-titrée. Source : office de tourisme Gap Tallard Durance.",
  },
  {
    id: "gap-peuples-en-sursis-2027-01-13",
    scene: "spectacle",
    city: "gap",
    category: "Cinéma",
    title: "Peuples en sursis",
    date: "2027-01-13",
    time: "14:30",
    place: "Cinémathèque d'images de montagne, 7 bis rue du Forest d'Entrais, 05000 Gap",
    lat: 44.569342, lng: 6.090285,
    price: "6 €, réduit 4 €",
    thumb: "",
    description: "Film de Cédric Tassan, à vélo en Afghanistan à la rencontre des Hazaras et des Wakhis. Version originale sous-titrée. Source : office de tourisme Gap Tallard Durance.",
  },
  {
    id: "gap-peuples-en-sursis-2027-01-20",
    scene: "spectacle",
    city: "gap",
    category: "Cinéma",
    title: "Peuples en sursis",
    date: "2027-01-20",
    time: "20:00",
    place: "Cinémathèque d'images de montagne, 7 bis rue du Forest d'Entrais, 05000 Gap",
    lat: 44.569342, lng: 6.090285,
    price: "6 €, réduit 4 €",
    thumb: "",
    description: "Film de Cédric Tassan, à vélo en Afghanistan à la rencontre des Hazaras et des Wakhis. Version originale sous-titrée. Source : office de tourisme Gap Tallard Durance.",
  },
  {
    id: "gap-femmes-les-plus-hautes-du-monde-2027-01-09",
    scene: "spectacle",
    city: "gap",
    category: "Cinéma",
    title: "Femmes les plus hautes du monde",
    date: "2027-01-09",
    time: "17:00",
    place: "Cinémathèque d'images de montagne, 7 bis rue du Forest d'Entrais, 05000 Gap",
    lat: 44.569342, lng: 6.090285,
    price: "6 €, réduit 4 €",
    thumb: "",
    description: "Film d'Isabelle Hautefeuille, 52 minutes : en 1959, douze femmes tentent un sommet de plus de 8 000 mètres. Source : office de tourisme Gap Tallard Durance.",
  },
  {
    id: "gap-femmes-les-plus-hautes-du-monde-2027-01-16",
    scene: "spectacle",
    city: "gap",
    category: "Cinéma",
    title: "Femmes les plus hautes du monde",
    date: "2027-01-16",
    time: "14:30",
    place: "Cinémathèque d'images de montagne, 7 bis rue du Forest d'Entrais, 05000 Gap",
    lat: 44.569342, lng: 6.090285,
    price: "6 €, réduit 4 €",
    thumb: "",
    description: "Film d'Isabelle Hautefeuille, 52 minutes : en 1959, douze femmes tentent un sommet de plus de 8 000 mètres. Source : office de tourisme Gap Tallard Durance.",
  },
  {
    id: "gap-femmes-les-plus-hautes-du-monde-2027-01-27",
    scene: "spectacle",
    city: "gap",
    category: "Cinéma",
    title: "Femmes les plus hautes du monde",
    date: "2027-01-27",
    time: "20:00",
    place: "Cinémathèque d'images de montagne, 7 bis rue du Forest d'Entrais, 05000 Gap",
    lat: 44.569342, lng: 6.090285,
    price: "6 €, réduit 4 €",
    thumb: "",
    description: "Film d'Isabelle Hautefeuille, 52 minutes : en 1959, douze femmes tentent un sommet de plus de 8 000 mètres. Source : office de tourisme Gap Tallard Durance.",
  },
  {
    id: "gap-the-dansant-avec-caroline-romance-2027-01-17",
    scene: "festif",
    city: "gap",
    category: "Divers",
    title: "Thé dansant avec Caroline Romance",
    date: "2027-01-17",
    time: "14:30",
    place: "Le Quattro, 56 avenue Émile Didier, 05000 Gap",
    lat: 44.565329, lng: 6.092083,
    price: "14 €",
    thumb: "",
    description: "Après-midi dansant, de 14h30 à 19h. Source : office de tourisme Gap Tallard Durance.",
  },
  {
    id: "gap-the-dansant-avec-amandine-musichin-2027-01-31",
    scene: "festif",
    city: "gap",
    category: "Divers",
    title: "Thé dansant avec Amandine Musichini",
    date: "2027-01-31",
    time: "14:30",
    place: "Le Quattro, 56 avenue Émile Didier, 05000 Gap",
    lat: 44.565329, lng: 6.092083,
    price: "14 €",
    thumb: "",
    description: "Après-midi dansant, de 14h30 à 19h. Source : ville de Gap.",
  },
  {
    id: "gap-coup-d-il-sur-le-monde-de-mauzan-2027-05-23",
    scene: "expo",
    city: "gap",
    category: "Expo",
    title: "Coup d'œil sur le monde de Mauzan",
    date: "2026-12-30",
    dateDebut: "2026-06-19", dateFin: "2027-05-23", periodes: [["2026-06-19", "2026-12-31"], ["2027-01-02", "2027-05-23"]], jours: [0, 2, 3, 4, 5, 6], horaires: { debut: "14:00", fin: "16:45" },
    time: "14:00",
    place: "Musée muséum départemental des Hautes-Alpes, 6 avenue Maréchal Foch, 05000 Gap",
    lat: 44.562502, lng: 6.085519,
    price: "Gratuit",
    thumb: "",
    description: "Affiches, gravures et dessins de Lucien Achille Mauzan, né à Gap en 1883. Du mardi au vendredi de 14h à 16h45, samedi et dimanche jusqu'à 17h45. Source : musée des Hautes-Alpes.",
  },
  {
    id: "gap-comar-trait-naturel-2027-05-23",
    scene: "expo",
    city: "gap",
    category: "Expo",
    title: "Comar : trait naturel ?",
    date: "2026-12-30",
    dateDebut: "2026-06-19", dateFin: "2027-05-23", periodes: [["2026-06-19", "2026-12-31"], ["2027-01-02", "2027-05-23"]], jours: [0, 2, 3, 4, 5, 6], horaires: { debut: "14:00", fin: "16:45" },
    time: "14:00",
    place: "Musée muséum départemental des Hautes-Alpes, 6 avenue Maréchal Foch, 05000 Gap",
    lat: 44.562502, lng: 6.085519,
    price: "Gratuit",
    thumb: "",
    description: "Dessins de Philippe Comar face aux collections du muséum. Du mardi au vendredi de 14h à 16h45, samedi et dimanche jusqu'à 17h45. Source : musée des Hautes-Alpes.",
  },
  {
    id: "gap-en-foret-2027-01-29",
    scene: "expo",
    city: "gap",
    category: "Expo",
    title: "En forêt",
    date: "2027-01-19",
    dateDebut: "2027-01-19", dateFin: "2027-01-29", jours: [2, 3, 4, 5, 6], horaires: { debut: "13:00", fin: "19:00" },
    time: "13:00",
    place: "Galerie La Grange, La Placette, 05000 Gap",
    lat: 44.560391, lng: 6.079441,
    price: "Gratuit",
    thumb: "",
    description: "Les artistes des ateliers du Tempo imaginent leur forêt. Du mardi au vendredi de 13h à 19h, le mercredi aussi de 10h à 12h, le samedi de 10h à 19h. Source : office de tourisme Gap Tallard Durance.",
  },
  {
    id: "gap-la-nuit-des-conservatoires-2027-01-29",
    scene: "musique",
    city: "gap",
    category: "Musique classique",
    title: "La Nuit des conservatoires",
    date: "2027-01-29",
    time: "18:00",
    place: "Conservatoire, 10 avenue Maréchal Foch, 05000 Gap",
    lat: 44.563168, lng: 6.087142,
    price: "Gratuit",
    thumb: "",
    description: "Soirée ouverte à tous, de 18h à 21h. Source : office de tourisme Gap Tallard Durance.",
  },
  {
    id: "aurillac-pentes-2027-02-07",
    scene: "expo",
    city: "aurillac",
    category: "Expo",
    title: "Pentes",
    date: "2026-12-30",
    dateDebut: "2026-12-30", dateFin: "2027-02-27", periodes: [["2026-12-30", "2026-12-31"], ["2027-01-02", "2027-02-27"]], jours: [2, 3, 4, 5, 6], horaires: { debut: "14:00", fin: "18:00" },
    time: "14:00",
    place: "Les Écuries, jardin des Carmes, 35 rue des Carmes, 15000 Aurillac",
    lat: 44.925836, lng: 2.442468,
    price: "Gratuit",
    thumb: "",
    description: "Une découverte scientifique et sensible des pentes du Cantal. Du mardi au samedi, de 14h à 18h. Source : office de tourisme du Pays d'Aurillac.",
  },
  {
    id: "aurillac-aurillac-photographies-de-joseph-b-2027-02-13",
    scene: "expo",
    city: "aurillac",
    category: "Expo",
    title: "Aurillac : photographies de Joseph Borghese",
    date: "2027-01-05",
    dateDebut: "2027-01-05", dateFin: "2027-02-13", jours: [2, 4, 5, 6],
    time: "",
    place: "Théâtre d'Aurillac, 4 rue de la Coste, 15000 Aurillac",
    lat: 44.930749, lng: 2.444188,
    price: "Gratuit",
    thumb: "",
    description: "Aurillac photographiée le dimanche, quand les rues sont vides. Ouvert aux heures de la billetterie, à vérifier avant de venir. Source : Théâtre d'Aurillac.",
  },
  {
    id: "aurillac-le-livre-ancien-sous-toutes-ses-co-2027-01-04",
    scene: "festif",
    city: "aurillac",
    category: "Divers",
    title: "Le livre ancien sous toutes ses coutures",
    date: "2027-01-04",
    time: "15:15",
    place: "Archives départementales du Cantal, 42 bis rue Paul Doumer, 15000 Aurillac",
    lat: 44.924486, lng: 2.444294,
    price: "Gratuit",
    thumb: "",
    description: "Conférence de Marion Sanchez sur la fabrication des livres, du parchemin au papier, environ 1h. Source : agenda local Oazis.",
  },
  {
    id: "aurillac-canot-comedy-club-2027-01-09",
    scene: "spectacle",
    city: "aurillac",
    category: "Humour",
    title: "Canot'Comedy Club",
    date: "2027-01-09",
    time: "20:00",
    place: "Le Canotier, 18 rue du Buis, 15000 Aurillac",
    lat: 44.930702, lng: 2.448731,
    price: "5 €",
    thumb: "",
    description: "Soirée d'humour et de stand-up. Ouverture des portes à 18h30, formules avec repas en plus. Source : office de tourisme du Pays d'Aurillac.",
  },
  {
    id: "stlo-blanc-comme-neige-2027-01-11",
    scene: "expo",
    city: "stlo",
    category: "Expo",
    title: "Blanc comme neige",
    date: "2026-12-30",
    dateDebut: "2026-12-14", dateFin: "2027-01-11", periodes: [["2026-12-14", "2026-12-24"], ["2026-12-28", "2026-12-31"], ["2027-01-04", "2027-01-11"]], jours: [1, 2, 3, 4, 5], horaires: { debut: "11:00", fin: "19:00" },
    time: "11:00",
    place: "Centre social Mersier, 45 avenue des Tilleuls, 50000 Saint-Lô",
    lat: 49.111357, lng: -1.069994,
    price: "Gratuit",
    thumb: "",
    description: "Exposition de Noël des ateliers créatifs, de 11h à 19h. Source : office de tourisme de Saint-Lô.",
  },
  {
    id: "stlo-visites-flash-du-musee-d-art-et-d-2027-01-03",
    scene: "expo",
    city: "stlo",
    category: "Visite guidée",
    title: "Visites flash du musée d'Art et d'Histoire",
    date: "2027-01-03",
    time: "15:00",
    place: "Musée d'Art et d'Histoire, place du Champ de Mars, 50000 Saint-Lô",
    lat: 49.116634, lng: -1.087441,
    price: "Gratuit",
    thumb: "",
    description: "Trois visites d'une demi-heure, à 15h, 16h et 17h. Source : office de tourisme de Saint-Lô.",
  },
  {
    id: "stlo-les-saisons-hanabi-festival-du-fil-2027-01-06",
    scene: "spectacle",
    city: "stlo",
    category: "Cinéma",
    title: "Les Saisons Hanabi : festival du film japonais",
    date: "2027-01-06",
    time: "20:30",
    place: "CinéMoViking, esplanade Jean Grémillon, 50000 Saint-Lô",
    lat: 49.118321, lng: -1.098321,
    price: "Prix à vérifier",
    thumb: "",
    description: "Ouverture du festival : sept films japonais en avant-première, jusqu'au 12 janvier. Source : agenda local Oazis.",
  },
  {
    id: "stlo-in-limbo-compagnie-anapnoi-2027-01-05",
    scene: "spectacle",
    city: "stlo",
    category: "Théâtre",
    title: "In Limbo : compagnie Anapnoi",
    date: "2027-01-05",
    time: "20:30",
    place: "Espace Louis Costel, rue Chesnée, 50490 Saint-Sauveur-Villages",
    lat: 49.128356, lng: -1.414503,
    price: "5 à 10 €",
    thumb: "",
    description: "Théâtre et musique en direct sur l'adolescence, 1h20, dès 10 ans. Source : Tourisme Coutances.",
  },
  {
    id: "bastia-tic-tac-tectonique-quand-la-terre-2027-07-17",
    scene: "expo",
    city: "bastia",
    category: "Expo",
    title: "Tic tac tectonique, quand la Terre tremble",
    date: "2027-01-05",
    dateDebut: "2027-01-05", dateFin: "2027-07-17", jours: [2, 3, 4, 5, 6], horaires: { debut: "14:00", fin: "17:00" },
    time: "14:00",
    place: "A Casa di e Scenze, rue Pierre et Marie Curie, 20600 Bastia",
    lat: 42.679069, lng: 9.440033,
    price: "5 €, réduit 2,50 €",
    thumb: "",
    description: "Les séismes expliqués par l'expérience, dès 5 ans. Du mardi au samedi de 14h à 17h, mercredi et samedi aussi de 9h à 12h et jusqu'à 18h. Source : A Casa di e Scenze.",
  },
  {
    id: "bastia-bestiaire-bizarre-et-burlesque-2027-02-05",
    scene: "expo",
    city: "bastia",
    category: "Expo",
    title: "Bestiaire bizarre et burlesque",
    date: "2027-01-07",
    dateDebut: "2027-01-07", dateFin: "2027-02-05", jours: [1, 2, 3, 4, 5], horaires: { debut: "14:00", fin: "18:00" },
    time: "14:00",
    place: "Galerie Una Volta, arcades du théâtre, rue César Campinchi, 20200 Bastia",
    lat: 42.700387, lng: 9.449263,
    price: "Gratuit",
    thumb: "",
    description: "Œuvres de la collection du FRAC Corsica. Du lundi au vendredi. Inauguration le 7 janvier à 18h. Source : centre culturel Una Volta.",
  },
  {
    id: "bastia-conference-le-fantome-de-l-opera-2027-01-14",
    scene: "festif",
    city: "bastia",
    category: "Divers",
    title: "Conférence : Le Fantôme de l'Opéra",
    date: "2027-01-14",
    time: "17:30",
    place: "Médiathèque Centru Cità, rue Favalelli, 20200 Bastia",
    lat: 42.697676, lng: 9.447886,
    price: "Gratuit",
    thumb: "",
    description: "Conférence à la médiathèque du centre-ville. Source : agenda de la ville de Bastia.",
  },
  {
    id: "bastia-mai-pesce-et-alain-gherardi-2027-01-29",
    scene: "musique",
    city: "bastia",
    category: "Musique",
    title: "Maì Pesce et Alain Gherardi",
    date: "2027-01-29",
    time: "20:30",
    place: "Centre culturel Alb'Oru, 13 rue Saint-Exupéry, 20600 Bastia",
    lat: 42.677297, lng: 9.439836,
    price: "Prix à vérifier",
    thumb: "",
    description: "Concert au centre culturel Alb'Oru. Source : agenda culturel corse.",
  },
  {
    id: "cherbourg-picture-fictions-robert-cumming-2027-02-14",
    scene: "expo",
    city: "cherbourg",
    category: "Expo",
    title: "Picture Fictions : Robert Cumming",
    date: "2026-12-30",
    dateDebut: "2026-11-08", dateFin: "2027-02-14", periodes: [["2026-11-08", "2026-12-31"], ["2027-01-02", "2027-02-14"]], jours: [0, 3, 4, 5, 6],
    time: "",
    place: "Le Point du Jour, 109 avenue de Paris, 50100 Cherbourg-en-Cotentin",
    lat: 49.632506, lng: -1.61739,
    price: "Gratuit",
    thumb: "",
    description: "Les photographies de Robert Cumming. Entrée libre du mercredi au dimanche, heures à vérifier. Source : agenda local Oazis.",
  },
  {
    id: "cherbourg-les-puces-de-cherbourg-2027-01-02",
    scene: "marche",
    city: "cherbourg",
    category: "Brocante",
    title: "Les puces de Cherbourg",
    date: "2027-01-02",
    time: "",
    place: "Place de la Trinité, 50100 Cherbourg-en-Cotentin",
    lat: 49.642087, lng: -1.623295,
    price: "Gratuit",
    thumb: "",
    description: "Le rendez-vous des chineurs, le premier samedi du mois. Heures à vérifier. Source : Brocabrac.",
  },
  {
    id: "verdun-concert-du-nouvel-an-a-ancemont-2027-01-09",
    scene: "musique",
    city: "verdun",
    category: "Musique classique",
    title: "Concert du Nouvel An à Ancemont",
    date: "2027-01-09",
    time: "18:30",
    place: "Église, rue de l'Église, 55320 Ancemont",
    lat: 49.069779, lng: 5.406942,
    price: "Gratuit",
    thumb: "",
    description: "Par le chœur Haut les Chœurs de Verdun, entrée libre. Source : Meuse Attractivité.",
  },
  {
    id: "verdun-brocante-et-foire-aux-puces-de-ver-2027-01-31",
    scene: "marche",
    city: "verdun",
    category: "Brocante",
    title: "Brocante et foire aux puces de Verdun",
    date: "2027-01-31",
    time: "06:00",
    place: "Salle Cassin, Pré l'Évêque, 55100 Verdun",
    lat: 49.154732, lng: 5.379283,
    price: "1,50 €",
    thumb: "",
    description: "Vide-grenier de 6h à 17h, petite restauration sur place. Source : Brocabrac.",
  },
  // ===== Villes peu fournies, lot 3 — 30 déc. 2026 (21 sorties, sources officielles ou agendas locaux, absentes des robots) =====
  {
    id: "cherbourg-mauvais-soleil-clement-vuillier-2027-01-16",
    scene: "expo",
    city: "cherbourg",
    category: "Expo",
    title: "Mauvais soleil : Clément Vuillier",
    date: "2026-12-30",
    dateDebut: "2026-12-30", dateFin: "2027-01-16", periodes: [["2026-12-30", "2026-12-31"], ["2027-01-02", "2027-01-16"]], jours: [3, 4, 5, 6], horaires: { debut: "13:30", fin: "18:00" },
    time: "13:30",
    place: "Artothèque, place du Général de Gaulle, 50100 Cherbourg-en-Cotentin",
    lat: 49.637815, lng: -1.62293,
    price: "Gratuit",
    thumb: "",
    description: "Les illustrations du nouveau livre de Clément Vuillier, un monde après les humains. Du mercredi au samedi, de 13h30 à 18h, fermé les jours fériés. Source : Normandie Tourisme.",
  },
  {
    id: "cherbourg-didou-je-vous-aime-mes-amours-2027-01-12",
    scene: "spectacle",
    city: "cherbourg",
    category: "Humour",
    title: "Didou : Je vous aime, mes amours",
    date: "2027-01-12",
    time: "20:30",
    place: "Théâtre des Miroirs, rue Martin Luther King, La Glacerie, 50470 Cherbourg-en-Cotentin",
    lat: 49.621395, lng: -1.621492,
    price: "19,90 €",
    thumb: "",
    description: "Seul-en-scène de Didou sur l'amour, la famille et le temps qui passe, 1h15. Source : agenda culturel de la Manche.",
  },
  {
    id: "cherbourg-okilele-2027-01-14",
    scene: "spectacle",
    city: "cherbourg",
    category: "Spectacle jeune public",
    title: "Okilélé",
    date: "2027-01-14",
    time: "19:00",
    place: "Théâtre des Miroirs, rue Martin Luther King, La Glacerie, 50470 Cherbourg-en-Cotentin",
    lat: 49.621395, lng: -1.621492,
    price: "7 €",
    thumb: "",
    description: "D'après l'album de Claude Ponti, théâtre d'objets et marionnettes, 40 minutes, dès 6 ans. Source : agenda culturel de la Manche.",
  },
  {
    id: "stlo-david-bowie-au-pied-des-remparts-2027-01-10",
    scene: "expo",
    city: "stlo",
    category: "Expo",
    title: "David Bowie au pied des remparts",
    date: "2026-12-30",
    dateDebut: "2026-11-06", dateFin: "2027-01-10",
    time: "",
    place: "Pied des remparts, rue Torteron, 50000 Saint-Lô",
    lat: 49.114445, lng: -1.09591,
    price: "Gratuit",
    thumb: "",
    description: "31 grandes photos de David Bowie par Philippe Auliac, exposées en plein air. Source : Normandie Tourisme.",
  },
  {
    id: "stlo-pulsations-2027-01-23",
    scene: "expo",
    city: "stlo",
    category: "Expo",
    title: "Pulsations",
    date: "2026-12-30",
    dateDebut: "2026-12-12", dateFin: "2027-01-23", periodes: [["2026-12-12", "2026-12-31"], ["2027-01-05", "2027-01-23"]], jours: [2, 3, 4, 5, 6],
    time: "",
    place: "Centre culturel La Source, place du Champ de Mars, 50000 Saint-Lô",
    lat: 49.116634, lng: -1.087441,
    price: "Prix à vérifier",
    thumb: "",
    description: "Exposition d'arts visuels et de musique au centre culturel La Source. Du mardi au samedi, dès 10h le mercredi et le samedi, dès 11h les autres jours. Source : Normandie Tourisme.",
  },
  {
    id: "ajaccio-peindre-ajaccio-peindre-la-corse-2027-04-30",
    scene: "expo",
    city: "ajaccio",
    category: "Expo",
    title: "Peindre Ajaccio, peindre la Corse",
    date: "2026-12-30",
    dateDebut: "2026-12-30", dateFin: "2027-04-30", periodes: [["2026-12-30", "2026-12-31"], ["2027-01-17", "2027-04-30"]],
    time: "09:00",
    place: "Palais Fesch, musée des Beaux-Arts, 50-52 rue Cardinal Fesch, 20000 Ajaccio",
    lat: 41.922297, lng: 8.738457,
    price: "10 €, réduit 6 €",
    thumb: "",
    description: "Peintures, dessins et aquarelles de la Corse, dans les collections du musée. Musée fermé du 1er au 16 janvier. Source : agenda culturel de Corse.",
  },
  {
    id: "ajaccio-affunda-l-expedition-2027-02-14",
    scene: "expo",
    city: "ajaccio",
    category: "Expo",
    title: "Affundà, l'expédition",
    date: "2026-12-30",
    dateDebut: "2026-12-30", dateFin: "2027-02-14", periodes: [["2026-12-30", "2026-12-31"], ["2027-01-17", "2027-02-14"]],
    time: "09:00",
    place: "Palais Fesch, musée des Beaux-Arts, 50-52 rue Cardinal Fesch, 20000 Ajaccio",
    lat: 41.922297, lng: 8.738457,
    price: "10 €, réduit 6 €",
    thumb: "",
    description: "Un voyage imaginaire vers un continent englouti, à travers des œuvres d'art. Musée fermé du 1er au 16 janvier. Source : agenda culturel de Corse.",
  },
  {
    id: "ajaccio-creches-a-la-chapelle-sainte-lucie-2027-01-06",
    scene: "expo",
    city: "ajaccio",
    category: "Expo",
    title: "Crèches à la chapelle Sainte-Lucie",
    date: "2026-12-30",
    dateDebut: "2026-12-30", dateFin: "2027-01-06", periodes: [["2026-12-30", "2026-12-31"], ["2027-01-02", "2027-01-06"]],
    time: "14:00",
    place: "Chapelle Sainte-Lucie, 79 cours Napoléon, 20000 Ajaccio",
    lat: 41.927689, lng: 8.738525,
    price: "Gratuit",
    thumb: "",
    description: "Crèches artisanales, à voir à partir de 14h. Source : agenda culturel de Corse.",
  },
  {
    id: "aurillac-pareidolie-quand-les-arbres-nous-m-2027-01-27",
    scene: "expo",
    city: "aurillac",
    category: "Expo",
    title: "Paréidolie, quand les arbres nous murmurent",
    date: "2026-12-30",
    dateDebut: "2026-09-20", dateFin: "2027-01-27", periodes: [["2026-09-20", "2026-12-31"], ["2027-01-04", "2027-01-27"]], jours: [1, 2, 3, 4, 5], horaires: { debut: "10:00", fin: "18:00" },
    time: "10:00",
    place: "Ostal del Telh, 1 rue Jean Moulin, 15000 Aurillac",
    lat: 44.917798, lng: 2.426578,
    price: "Gratuit",
    thumb: "",
    description: "Sculptures en bois de Michel Belda et gravures de la Société artistique du Cantal. Du lundi au vendredi, de 10h à 13h et de 14h à 18h. Source : agenda culturel du Cantal.",
  },
  {
    id: "aurillac-conference-musicale-pierre-biron-2027-01-14",
    scene: "festif",
    city: "aurillac",
    category: "Divers",
    title: "Conférence musicale : Pierre Biron",
    date: "2027-01-14",
    time: "18:00",
    place: "Ostal del Telh, 1 rue Jean Moulin, 15000 Aurillac",
    lat: 44.917798, lng: 2.426578,
    price: "Prix à vérifier",
    thumb: "",
    description: "La vie et l'œuvre de ce poète paysan, par Yves Cassan et Dominique Manchon. Source : Aurillac Agglo.",
  },
  {
    id: "calais-le-bain-decalais-bain-du-nouvel-an-2027-01-01",
    scene: "festif",
    city: "calais",
    category: "Divers",
    title: "Le Bain Décalais : bain du Nouvel An",
    date: "2027-01-01",
    time: "11:47",
    place: "Plage de Calais, digue Gaston Berthe, 62100 Calais",
    lat: 50.963075, lng: 1.834676,
    price: "Gratuit",
    thumb: "",
    description: "Échauffement en musique à 11h47, bain à 12h02. Inscription sur place de 11h02 à 11h30. Vent fort annoncé : vérifier que le bain est maintenu avant de partir. Source : Opale News, Horizon.",
  },
  {
    id: "calais-visite-guidee-maurizio-galante-et-2027-01-03",
    scene: "expo",
    city: "calais",
    category: "Expo",
    title: "Visite guidée : Maurizio Galante et Tal Lancman",
    date: "2027-01-03",
    time: "15:30",
    place: "Musée des Beaux-Arts, 25 rue Richelieu, 62100 Calais",
    lat: 50.956724, lng: 1.851871,
    price: "Prix à vérifier",
    thumb: "",
    description: "Visite guidée de l'exposition le dernier jour, environ 1h30, réservation conseillée. Source : Opale News.",
  },
  {
    id: "calais-jouons-ensemble-2027-01-05",
    scene: "festif",
    city: "calais",
    category: "Famille",
    title: "Jouons ensemble !",
    date: "2027-01-05",
    time: "16:00",
    place: "Médiathèque Louis Aragon, 16 rue du Pont Lottin, 62100 Calais",
    lat: 50.950056, lng: 1.856844,
    price: "Prix à vérifier",
    thumb: "",
    description: "Jeux à la médiathèque, de 16h à 18h. Source : Opale News.",
  },
  {
    id: "calais-musicalines-2027-01-06",
    scene: "festif",
    city: "calais",
    category: "Famille",
    title: "Musicâlines",
    date: "2027-01-06",
    time: "10:30",
    place: "Médiathèque Louis Aragon, 16 rue du Pont Lottin, 62100 Calais",
    lat: 50.950056, lng: 1.856844,
    price: "Prix à vérifier",
    thumb: "",
    description: "Éveil musical à la médiathèque, de 10h30 à 11h. Source : Opale News.",
  },
  {
    id: "bastia-patinoire-de-bastia-2027-01-03",
    scene: "festif",
    city: "bastia",
    category: "Famille",
    title: "Patinoire de Bastia",
    date: "2026-12-30",
    dateDebut: "2026-11-30", dateFin: "2027-01-03",
    time: "",
    place: "Place Saint-Nicolas, 20200 Bastia",
    lat: 42.700427, lng: 9.45099,
    price: "Prix à vérifier",
    thumb: "",
    description: "La patinoire de Noël, sur la place Saint-Nicolas. Heures d'ouverture à vérifier. Source : Bastia Tourisme.",
  },
  {
    id: "bastia-grande-roue-de-bastia-2027-01-03",
    scene: "festif",
    city: "bastia",
    category: "Famille",
    title: "Grande roue de Bastia",
    date: "2026-12-30",
    dateDebut: "2026-12-05", dateFin: "2027-01-03",
    time: "",
    place: "Place Saint-Nicolas, 20200 Bastia",
    lat: 42.700427, lng: 9.45099,
    price: "Prix à vérifier",
    thumb: "",
    description: "La grande roue de Noël, sur la place Saint-Nicolas. Heures d'ouverture à vérifier. Source : Bastia Tourisme.",
  },
  {
    id: "bastia-candlelight-hommage-a-charles-azna-2027-01-16",
    scene: "musique",
    city: "bastia",
    category: "Musique classique",
    title: "Candlelight : hommage à Charles Aznavour",
    date: "2027-01-16",
    time: "19:30",
    place: "Église Saint-Charles-Borromée, rue Jean-Baptiste Caraffa, 20200 Bastia",
    lat: 42.695198, lng: 9.447744,
    price: "Dès 19,50 €",
    thumb: "",
    description: "Concert à la lueur des bougies, dès 8 ans. Source : agenda culturel de Corse.",
  },
  {
    id: "bastia-candlelight-le-meilleur-de-hans-zi-2027-01-16",
    scene: "musique",
    city: "bastia",
    category: "Musique classique",
    title: "Candlelight : le meilleur de Hans Zimmer",
    date: "2027-01-16",
    time: "21:30",
    place: "Église Saint-Charles-Borromée, rue Jean-Baptiste Caraffa, 20200 Bastia",
    lat: 42.695198, lng: 9.447744,
    price: "Dès 24,50 €",
    thumb: "",
    description: "Concert à la lueur des bougies. Source : agenda culturel de Corse.",
  },
  {
    id: "cayenne-nouvel-an-au-casino-avec-dj-pat-2026-12-31",
    scene: "festif",
    city: "cayenne",
    category: "Soirée",
    title: "Nouvel An au Casino avec DJ Pat",
    date: "2026-12-31",
    time: "22:00",
    place: "Casino de Cayenne, 140 chemin Grant, 97300 Cayenne",
    lat: 4.945297, lng: -52.309067,
    price: "Gratuit",
    thumb: "",
    description: "Soirée du 31 décembre, dès 18 ans. Source : agenda culturel de Guyane.",
  },
  {
    id: "cayenne-the-sneakers-new-year-2026-12-31",
    scene: "festif",
    city: "cayenne",
    category: "Soirée",
    title: "The Sneakers New Year",
    date: "2026-12-31",
    time: "21:00",
    place: "L'Entrepôt Bar Billards, 6 rue des Guêpes, 97300 Cayenne",
    lat: 4.901125, lng: -52.322329,
    price: "90 €",
    thumb: "",
    description: "Soirée du 31 décembre, de 21h à 5h, tenue chic en baskets, avec Creeks MX. Le prix comprend un cocktail et 50 € à dépenser sur place. Source : agenda culturel de Guyane.",
  },
  {
    id: "cayenne-les-jeudis-du-carnaval-avec-les-bl-2027-01-07",
    scene: "festif",
    city: "cayenne",
    category: "Soirée",
    title: "Les jeudis du carnaval avec les Blue Stars",
    date: "2027-01-07",
    time: "",
    place: "Vibes Club, 127 route du Tigre, 97300 Cayenne",
    lat: 4.917327, lng: -52.310418,
    price: "Dès 18 €",
    thumb: "",
    description: "L'orchestre Blue Stars en concert chaque jeudi du carnaval. Entrée gratuite avant 23h le 7 janvier. Début à 21h ou 22h selon les agendas, à vérifier avant de venir. Source : agenda culturel de Guyane.",
  },
  {
    id: "cayenne-les-jeudis-du-carnaval-avec-les-bl-2027-01-14",
    scene: "festif",
    city: "cayenne",
    category: "Soirée",
    title: "Les jeudis du carnaval avec les Blue Stars",
    date: "2027-01-14",
    time: "",
    place: "Vibes Club, 127 route du Tigre, 97300 Cayenne",
    lat: 4.917327, lng: -52.310418,
    price: "Dès 18 €",
    thumb: "",
    description: "L'orchestre Blue Stars en concert chaque jeudi du carnaval. Entrée gratuite avant 23h le 7 janvier. Début à 21h ou 22h selon les agendas, à vérifier avant de venir. Source : agenda culturel de Guyane.",
  },
  {
    id: "cayenne-les-jeudis-du-carnaval-avec-les-bl-2027-01-21",
    scene: "festif",
    city: "cayenne",
    category: "Soirée",
    title: "Les jeudis du carnaval avec les Blue Stars",
    date: "2027-01-21",
    time: "",
    place: "Vibes Club, 127 route du Tigre, 97300 Cayenne",
    lat: 4.917327, lng: -52.310418,
    price: "Dès 18 €",
    thumb: "",
    description: "L'orchestre Blue Stars en concert chaque jeudi du carnaval. Entrée gratuite avant 23h le 7 janvier. Début à 21h ou 22h selon les agendas, à vérifier avant de venir. Source : agenda culturel de Guyane.",
  },
  {
    id: "cayenne-les-jeudis-du-carnaval-avec-les-bl-2027-01-28",
    scene: "festif",
    city: "cayenne",
    category: "Soirée",
    title: "Les jeudis du carnaval avec les Blue Stars",
    date: "2027-01-28",
    time: "",
    place: "Vibes Club, 127 route du Tigre, 97300 Cayenne",
    lat: 4.917327, lng: -52.310418,
    price: "Dès 18 €",
    thumb: "",
    description: "L'orchestre Blue Stars en concert chaque jeudi du carnaval. Entrée gratuite avant 23h le 7 janvier. Début à 21h ou 22h selon les agendas, à vérifier avant de venir. Source : agenda culturel de Guyane.",
  },
  {
    id: "cayenne-les-jeudis-du-carnaval-avec-les-bl-2027-02-04",
    scene: "festif",
    city: "cayenne",
    category: "Soirée",
    title: "Les jeudis du carnaval avec les Blue Stars",
    date: "2027-02-04",
    time: "",
    place: "Vibes Club, 127 route du Tigre, 97300 Cayenne",
    lat: 4.917327, lng: -52.310418,
    price: "Dès 18 €",
    thumb: "",
    description: "L'orchestre Blue Stars en concert chaque jeudi du carnaval. Entrée gratuite avant 23h le 7 janvier. Début à 21h ou 22h selon les agendas, à vérifier avant de venir. Source : agenda culturel de Guyane.",
  },
  // ===== Villes peu fournies, suite — 28 déc. 2026 (64 sorties, sources officielles ou billetteries, absentes des robots) =====
  {
    id: "bastia-l-avare-theatre-de-la-tempete-2027-01-05",
    scene: "spectacle",
    city: "bastia",
    category: "Théâtre",
    title: "L'Avare : Théâtre de la Tempête",
    date: "2027-01-05",
    time: "20:30",
    place: "Centre culturel Alb'Oru, 13 rue Saint-Exupéry, 20600 Bastia",
    lat: 42.677297, lng: 9.439836,
    price: "Payant",
    thumb: "",
    description: "La comédie de Molière, 2h30 avec entracte, dès 10 ans. Source : agenda de la ville de Bastia.",
  },
  {
    id: "ajaccio-spartimu-concert-de-noel-2026-12-30",
    scene: "musique",
    city: "ajaccio",
    category: "Musique",
    title: "Spartimu : concert de Noël",
    date: "2026-12-30",
    time: "19:30",
    place: "Église Saint-Roch, Ajaccio",
    lat: 41.922235, lng: 8.737193,
    price: "Dès 8 €",
    thumb: "",
    description: "Le groupe Spartimu en concert à l'église Saint-Roch. Source : agenda.corsica.",
  },
  {
    id: "ajaccio-crescendo-scene-ouverte-2027-01-08",
    scene: "musique",
    city: "ajaccio",
    category: "Musique",
    title: "Crescendo : scène ouverte",
    date: "2027-01-08",
    time: "20:00",
    place: "L'Aghja, 6 chemin de Biancarello, 20090 Ajaccio",
    lat: 41.932955, lng: 8.731524,
    price: "Prix à vérifier",
    thumb: "",
    description: "Scène ouverte proposée par l'APEC. Source : agenda.corsica.",
  },
  {
    id: "ajaccio-the-buttshakers-2027-01-09",
    scene: "musique",
    city: "ajaccio",
    category: "Musique",
    title: "The Buttshakers",
    date: "2027-01-09",
    time: "21:00",
    place: "L'Aghja, 6 chemin de Biancarello, 20090 Ajaccio",
    lat: 41.932955, lng: 8.731524,
    price: "Dès 7,25 €",
    thumb: "",
    description: "The Buttshakers en concert à L'Aghja. Source : agenda.corsica.",
  },
  {
    id: "ajaccio-o-2027-01-15",
    scene: "spectacle",
    city: "ajaccio",
    category: "Spectacle jeune public",
    title: "Ô",
    date: "2027-01-15",
    time: "18:30",
    place: "L'Aghja, 6 chemin de Biancarello, 20090 Ajaccio",
    lat: 41.932955, lng: 8.731524,
    price: "Prix à vérifier",
    thumb: "",
    description: "Théâtre jeune public à L'Aghja. Source : agenda.corsica.",
  },
  {
    id: "ajaccio-candlelight-coldplay-et-imagine-dr-2027-01-15",
    scene: "musique",
    city: "ajaccio",
    category: "Musique",
    title: "Candlelight : Coldplay et Imagine Dragons",
    date: "2027-01-15",
    time: "19:30",
    place: "Cathédrale Santa Maria Assunta, Ajaccio",
    lat: 41.917381, lng: 8.737849,
    price: "Dès 33 €",
    thumb: "",
    description: "Concert à la bougie dans la cathédrale, dès 8 ans. Source : agenda.corsica.",
  },
  {
    id: "ajaccio-candlelight-hommage-a-queen-2027-01-15",
    scene: "musique",
    city: "ajaccio",
    category: "Musique",
    title: "Candlelight : hommage à Queen",
    date: "2027-01-15",
    time: "21:30",
    place: "Cathédrale Santa Maria Assunta, Ajaccio",
    lat: 41.917381, lng: 8.737849,
    price: "Dès 39,50 €",
    thumb: "",
    description: "Concert à la bougie dans la cathédrale, dès 8 ans. Source : agenda.corsica.",
  },
  {
    id: "ajaccio-fouad-reeves-delicieuse-insolence-2027-01-16",
    scene: "spectacle",
    city: "ajaccio",
    category: "Humour",
    title: "Fouad Reeves : Délicieuse insolence",
    date: "2027-01-16",
    time: "20:30",
    place: "Espace Diamant, boulevard Pascal Rossini, 20000 Ajaccio",
    lat: 41.915921, lng: 8.730903,
    price: "Dès 18 €",
    thumb: "",
    description: "Seul-en-scène de Fouad Reeves. Source : agenda.corsica.",
  },
  {
    id: "ajaccio-bouillabaisse-et-figatelli-2027-01-16",
    scene: "spectacle",
    city: "ajaccio",
    category: "Théâtre",
    title: "Bouillabaisse et figatelli",
    date: "2027-01-16",
    time: "20:30",
    place: "Palais des congrès, Ajaccio",
    lat: 41.92071, lng: 8.739814,
    price: "25 €",
    thumb: "",
    description: "Pièce de théâtre au Palais des congrès. Source : agenda.corsica.",
  },
  {
    id: "ajaccio-le-clown-comme-un-poeme-2027-01-19",
    scene: "spectacle",
    city: "ajaccio",
    category: "Spectacle",
    title: "Le clown comme un poème",
    date: "2027-01-19",
    time: "20:30",
    place: "L'Aghja, 6 chemin de Biancarello, 20090 Ajaccio",
    lat: 41.932955, lng: 8.731524,
    price: "Dès 7,25 €",
    thumb: "",
    description: "Spectacle de clown à L'Aghja. Source : agenda.corsica.",
  },
  {
    id: "ajaccio-mai-pesce-feli-et-alain-gherardi-2027-01-22",
    scene: "musique",
    city: "ajaccio",
    category: "Musique",
    title: "Maì Pesce, Felì et Alain Gherardi",
    date: "2027-01-22",
    time: "20:00",
    place: "Théâtre l'Empire, 30 cours Napoléon, 20000 Ajaccio",
    lat: 41.921443, lng: 8.737444,
    price: "Dès 30 €",
    thumb: "",
    description: "Trois voix corses réunies sur la scène de l'Empire. Source : agenda.corsica.",
  },
  {
    id: "ajaccio-jose-cruz-portugal-voyage-au-centr-2027-01-23",
    scene: "spectacle",
    city: "ajaccio",
    category: "Humour",
    title: "José Cruz : Portugal, voyage au centre du monde",
    date: "2027-01-23",
    time: "20:00",
    place: "Théâtre l'Empire, 30 cours Napoléon, 20000 Ajaccio",
    lat: 41.921443, lng: 8.737444,
    price: "33 €",
    thumb: "",
    description: "Le spectacle d'humour de José Cruz sur le Portugal. Source : agenda.corsica.",
  },
  {
    id: "ajaccio-noelle-perna-mado-fait-son-cabaret-2027-01-29",
    scene: "spectacle",
    city: "ajaccio",
    category: "Humour",
    title: "Noëlle Perna : Mado fait son cabaret",
    date: "2027-01-29",
    time: "20:00",
    place: "Théâtre l'Empire, 30 cours Napoléon, 20000 Ajaccio",
    lat: 41.921443, lng: 8.737444,
    price: "Dès 36 €",
    thumb: "",
    description: "Noëlle Perna retrouve son personnage de Mado. Source : agenda.corsica.",
  },
  {
    id: "ajaccio-radiche-2027-01-30",
    scene: "musique",
    city: "ajaccio",
    category: "Musique",
    title: "Radiche",
    date: "2027-01-30",
    time: "21:00",
    place: "L'Aghja, 6 chemin de Biancarello, 20090 Ajaccio",
    lat: 41.932955, lng: 8.731524,
    price: "Dès 7,25 €",
    thumb: "",
    description: "Radiche en concert à L'Aghja. Source : agenda.corsica.",
  },
  {
    id: "ajaccio-slim-paul-trio-2027-02-06",
    scene: "musique",
    city: "ajaccio",
    category: "Musique",
    title: "Slim Paul Trio",
    date: "2027-02-06",
    time: "21:00",
    place: "L'Aghja, 6 chemin de Biancarello, 20090 Ajaccio",
    lat: 41.932955, lng: 8.731524,
    price: "Dès 7,25 €",
    thumb: "",
    description: "Slim Paul Trio en concert à L'Aghja. Source : agenda.corsica.",
  },
  {
    id: "ajaccio-geometrie-variable-2027-02-09",
    scene: "spectacle",
    city: "ajaccio",
    category: "Spectacle",
    title: "Géométrie variable",
    date: "2027-02-09",
    time: "20:30",
    place: "L'Aghja, 6 chemin de Biancarello, 20090 Ajaccio",
    lat: 41.932955, lng: 8.731524,
    price: "Dès 7,25 €",
    thumb: "",
    description: "Spectacle de magie à L'Aghja. Source : agenda.corsica.",
  },
  {
    id: "antibes-etienne-daho-2027-01-05",
    scene: "musique",
    city: "antibes",
    category: "Musique",
    title: "Étienne Daho",
    date: "2027-01-05",
    time: "20:00",
    place: "Anthéa, Théâtre d'Antibes, 260 avenue Jules Grec, 06600 Antibes",
    lat: 43.594867, lng: 7.115161,
    price: "Payant",
    thumb: "",
    description: "Étienne Daho en concert, les 5 et 6 janvier. Source : programme d'Anthéa.",
  },
  {
    id: "antibes-etienne-daho-2027-01-06",
    scene: "musique",
    city: "antibes",
    category: "Musique",
    title: "Étienne Daho",
    date: "2027-01-06",
    time: "20:30",
    place: "Anthéa, Théâtre d'Antibes, 260 avenue Jules Grec, 06600 Antibes",
    lat: 43.594867, lng: 7.115161,
    price: "Payant",
    thumb: "",
    description: "Étienne Daho en concert, les 5 et 6 janvier. Source : programme d'Anthéa.",
  },
  {
    id: "antibes-rimbaud-2027-01-05",
    scene: "spectacle",
    city: "antibes",
    category: "Théâtre",
    title: "Rimbaud",
    date: "2027-01-05",
    time: "20:30",
    place: "Anthéa, Théâtre d'Antibes, 260 avenue Jules Grec, 06600 Antibes",
    lat: 43.594867, lng: 7.115161,
    price: "31 €, réduit 20 €",
    thumb: "",
    description: "Pièce jouée salle Pierre Vaneck, du 5 au 15 janvier. Source : programme d'Anthéa.",
  },
  {
    id: "antibes-rimbaud-2027-01-06",
    scene: "spectacle",
    city: "antibes",
    category: "Théâtre",
    title: "Rimbaud",
    date: "2027-01-06",
    time: "21:00",
    place: "Anthéa, Théâtre d'Antibes, 260 avenue Jules Grec, 06600 Antibes",
    lat: 43.594867, lng: 7.115161,
    price: "31 €, réduit 20 €",
    thumb: "",
    description: "Pièce jouée salle Pierre Vaneck, du 5 au 15 janvier. Source : programme d'Anthéa.",
  },
  {
    id: "antibes-rimbaud-2027-01-08",
    scene: "spectacle",
    city: "antibes",
    category: "Théâtre",
    title: "Rimbaud",
    date: "2027-01-08",
    time: "21:00",
    place: "Anthéa, Théâtre d'Antibes, 260 avenue Jules Grec, 06600 Antibes",
    lat: 43.594867, lng: 7.115161,
    price: "31 €, réduit 20 €",
    thumb: "",
    description: "Pièce jouée salle Pierre Vaneck, du 5 au 15 janvier. Source : programme d'Anthéa.",
  },
  {
    id: "antibes-rimbaud-2027-01-09",
    scene: "spectacle",
    city: "antibes",
    category: "Théâtre",
    title: "Rimbaud",
    date: "2027-01-09",
    time: "21:00",
    place: "Anthéa, Théâtre d'Antibes, 260 avenue Jules Grec, 06600 Antibes",
    lat: 43.594867, lng: 7.115161,
    price: "31 €, réduit 20 €",
    thumb: "",
    description: "Pièce jouée salle Pierre Vaneck, du 5 au 15 janvier. Source : programme d'Anthéa.",
  },
  {
    id: "antibes-rimbaud-2027-01-13",
    scene: "spectacle",
    city: "antibes",
    category: "Théâtre",
    title: "Rimbaud",
    date: "2027-01-13",
    time: "21:00",
    place: "Anthéa, Théâtre d'Antibes, 260 avenue Jules Grec, 06600 Antibes",
    lat: 43.594867, lng: 7.115161,
    price: "31 €, réduit 20 €",
    thumb: "",
    description: "Pièce jouée salle Pierre Vaneck, du 5 au 15 janvier. Source : programme d'Anthéa.",
  },
  {
    id: "antibes-rimbaud-2027-01-15",
    scene: "spectacle",
    city: "antibes",
    category: "Théâtre",
    title: "Rimbaud",
    date: "2027-01-15",
    time: "21:00",
    place: "Anthéa, Théâtre d'Antibes, 260 avenue Jules Grec, 06600 Antibes",
    lat: 43.594867, lng: 7.115161,
    price: "31 €, réduit 20 €",
    thumb: "",
    description: "Pièce jouée salle Pierre Vaneck, du 5 au 15 janvier. Source : programme d'Anthéa.",
  },
  {
    id: "antibes-tibo-buat-eldorado-2027-01-07",
    scene: "spectacle",
    city: "antibes",
    category: "Humour",
    title: "Tibo Buat : Eldorado",
    date: "2027-01-07",
    time: "20:30",
    place: "Théâtre Le Tribunal, 5 place Amiral Barnaud, 06600 Antibes",
    lat: 43.579704, lng: 7.123741,
    price: "Dès 12,95 €",
    thumb: "",
    description: "Spectacle joué du 7 au 9 janvier. Source : agenda culturel des Alpes-Maritimes.",
  },
  {
    id: "antibes-le-sens-cache-des-comptines-2027-01-14",
    scene: "spectacle",
    city: "antibes",
    category: "Théâtre",
    title: "Le sens caché des comptines",
    date: "2027-01-14",
    time: "20:30",
    place: "Théâtre Le Tribunal, 5 place Amiral Barnaud, 06600 Antibes",
    lat: 43.579704, lng: 7.123741,
    price: "Dès 12,95 €",
    thumb: "",
    description: "Spectacle joué du 14 au 16 janvier. Source : agenda culturel des Alpes-Maritimes.",
  },
  {
    id: "antibes-duos-sur-canape-2027-01-15",
    scene: "spectacle",
    city: "antibes",
    category: "Théâtre",
    title: "Duos sur canapé",
    date: "2027-01-15",
    time: "20:30",
    place: "Théâtre Antibéa, 15 rue Georges Clemenceau, 06600 Antibes",
    lat: 43.581555, lng: 7.126697,
    price: "Prix à vérifier",
    thumb: "",
    description: "Comédie jouée jusqu'au 24 janvier. Source : agenda culturel des Alpes-Maritimes.",
  },
  {
    id: "antibes-didier-gustin-je-recommence-2027-01-21",
    scene: "spectacle",
    city: "antibes",
    category: "Humour",
    title: "Didier Gustin : Je recommence",
    date: "2027-01-21",
    time: "20:30",
    place: "Théâtre Le Tribunal, 5 place Amiral Barnaud, 06600 Antibes",
    lat: 43.579704, lng: 7.123741,
    price: "22 €",
    thumb: "",
    description: "Spectacle joué du 21 au 23 janvier. Source : agenda culturel des Alpes-Maritimes.",
  },
  {
    id: "antibes-dans-le-couloir-2027-01-23",
    scene: "spectacle",
    city: "antibes",
    category: "Théâtre",
    title: "Dans le couloir",
    date: "2027-01-23",
    time: "20:30",
    place: "Anthéa, Théâtre d'Antibes, 260 avenue Jules Grec, 06600 Antibes",
    lat: 43.594867, lng: 7.115161,
    price: "27 à 44 €",
    thumb: "",
    description: "Pièce de Jean-Claude Grumberg avec Christine Murillo et Jean-Pierre Darroussin, 1h20. Source : programme d'Anthéa.",
  },
  {
    id: "antibes-dans-le-couloir-2027-01-24",
    scene: "spectacle",
    city: "antibes",
    category: "Théâtre",
    title: "Dans le couloir",
    date: "2027-01-24",
    time: "16:30",
    place: "Anthéa, Théâtre d'Antibes, 260 avenue Jules Grec, 06600 Antibes",
    lat: 43.594867, lng: 7.115161,
    price: "27 à 44 €",
    thumb: "",
    description: "Pièce de Jean-Claude Grumberg avec Christine Murillo et Jean-Pierre Darroussin, 1h20. Source : programme d'Anthéa.",
  },
  {
    id: "antibes-solstice-2027-01-27",
    scene: "spectacle",
    city: "antibes",
    category: "Théâtre",
    title: "Solstice",
    date: "2027-01-27",
    time: "21:00",
    place: "Anthéa, Théâtre d'Antibes, 260 avenue Jules Grec, 06600 Antibes",
    lat: 43.594867, lng: 7.115161,
    price: "31 €, réduit 20 €",
    thumb: "",
    description: "Pièce jouée salle Pierre Vaneck. Source : programme d'Anthéa.",
  },
  {
    id: "antibes-solstice-2027-01-29",
    scene: "spectacle",
    city: "antibes",
    category: "Théâtre",
    title: "Solstice",
    date: "2027-01-29",
    time: "21:00",
    place: "Anthéa, Théâtre d'Antibes, 260 avenue Jules Grec, 06600 Antibes",
    lat: 43.594867, lng: 7.115161,
    price: "31 €, réduit 20 €",
    thumb: "",
    description: "Pièce jouée salle Pierre Vaneck. Source : programme d'Anthéa.",
  },
  {
    id: "antibes-solstice-2027-01-30",
    scene: "spectacle",
    city: "antibes",
    category: "Théâtre",
    title: "Solstice",
    date: "2027-01-30",
    time: "21:00",
    place: "Anthéa, Théâtre d'Antibes, 260 avenue Jules Grec, 06600 Antibes",
    lat: 43.594867, lng: 7.115161,
    price: "31 €, réduit 20 €",
    thumb: "",
    description: "Pièce jouée salle Pierre Vaneck. Source : programme d'Anthéa.",
  },
  {
    id: "antibes-nos-lendemains-2027-01-28",
    scene: "spectacle",
    city: "antibes",
    category: "Théâtre",
    title: "Nos lendemains",
    date: "2027-01-28",
    time: "20:30",
    place: "Théâtre Le Tribunal, 5 place Amiral Barnaud, 06600 Antibes",
    lat: 43.579704, lng: 7.123741,
    price: "Dès 12,95 €",
    thumb: "",
    description: "Spectacle joué du 28 au 30 janvier. Source : agenda culturel des Alpes-Maritimes.",
  },
  {
    id: "antibes-le-pere-2027-01-28",
    scene: "spectacle",
    city: "antibes",
    category: "Théâtre",
    title: "Le Père",
    date: "2027-01-28",
    time: "20:00",
    place: "Anthéa, Théâtre d'Antibes, 260 avenue Jules Grec, 06600 Antibes",
    lat: 43.594867, lng: 7.115161,
    price: "49 à 71 €",
    thumb: "",
    description: "La pièce de Florian Zeller avec Pierre Arditi, 1h30. Source : programme d'Anthéa.",
  },
  {
    id: "antibes-le-pere-2027-01-29",
    scene: "spectacle",
    city: "antibes",
    category: "Théâtre",
    title: "Le Père",
    date: "2027-01-29",
    time: "20:30",
    place: "Anthéa, Théâtre d'Antibes, 260 avenue Jules Grec, 06600 Antibes",
    lat: 43.594867, lng: 7.115161,
    price: "49 à 71 €",
    thumb: "",
    description: "La pièce de Florian Zeller avec Pierre Arditi, 1h30. Source : programme d'Anthéa.",
  },
  {
    id: "antibes-le-pere-2027-01-30",
    scene: "spectacle",
    city: "antibes",
    category: "Théâtre",
    title: "Le Père",
    date: "2027-01-30",
    time: "20:30",
    place: "Anthéa, Théâtre d'Antibes, 260 avenue Jules Grec, 06600 Antibes",
    lat: 43.594867, lng: 7.115161,
    price: "49 à 71 €",
    thumb: "",
    description: "La pièce de Florian Zeller avec Pierre Arditi, 1h30. Source : programme d'Anthéa.",
  },
  {
    id: "antibes-le-malentendu-2027-01-29",
    scene: "spectacle",
    city: "antibes",
    category: "Théâtre",
    title: "Le Malentendu",
    date: "2027-01-29",
    time: "20:30",
    place: "Théâtre Antibéa, 15 rue Georges Clemenceau, 06600 Antibes",
    lat: 43.581555, lng: 7.126697,
    price: "Dès 17,50 €",
    thumb: "",
    description: "Pièce jouée jusqu'au 15 février. Source : agenda culturel des Alpes-Maritimes.",
  },
  {
    id: "antibes-les-bonnes-2027-02-02",
    scene: "spectacle",
    city: "antibes",
    category: "Théâtre",
    title: "Les Bonnes",
    date: "2027-02-02",
    time: "20:30",
    place: "Anthéa, Théâtre d'Antibes, 260 avenue Jules Grec, 06600 Antibes",
    lat: 43.594867, lng: 7.115161,
    price: "27 à 44 €",
    thumb: "",
    description: "La pièce de Jean Genet par la Comédie-Française. Source : programme d'Anthéa.",
  },
  {
    id: "antibes-les-bonnes-2027-02-03",
    scene: "spectacle",
    city: "antibes",
    category: "Théâtre",
    title: "Les Bonnes",
    date: "2027-02-03",
    time: "20:30",
    place: "Anthéa, Théâtre d'Antibes, 260 avenue Jules Grec, 06600 Antibes",
    lat: 43.594867, lng: 7.115161,
    price: "27 à 44 €",
    thumb: "",
    description: "La pièce de Jean Genet par la Comédie-Française. Source : programme d'Anthéa.",
  },
  {
    id: "antibes-nicolas-s-affirme-2027-02-04",
    scene: "spectacle",
    city: "antibes",
    category: "Humour",
    title: "Nicolas s'affirme",
    date: "2027-02-04",
    time: "20:30",
    place: "Théâtre Le Tribunal, 5 place Amiral Barnaud, 06600 Antibes",
    lat: 43.579704, lng: 7.123741,
    price: "Dès 12,95 €",
    thumb: "",
    description: "Spectacle joué du 4 au 6 février. Source : agenda culturel des Alpes-Maritimes.",
  },
  {
    id: "antibes-la-lettre-a-franco-2027-02-19",
    scene: "spectacle",
    city: "antibes",
    category: "Théâtre",
    title: "La Lettre à Franco",
    date: "2027-02-19",
    time: "20:30",
    place: "Théâtre Antibéa, 15 rue Georges Clemenceau, 06600 Antibes",
    lat: 43.581555, lng: 7.126697,
    price: "Dès 17,50 €",
    thumb: "",
    description: "Pièce jouée du 19 au 21 février. Source : agenda culturel des Alpes-Maritimes.",
  },
  {
    id: "antibes-le-secret-du-maitre-des-masques-2027-02-23",
    scene: "spectacle",
    city: "antibes",
    category: "Spectacle jeune public",
    title: "Le secret du maître des masques",
    date: "2027-02-23",
    time: "15:00",
    place: "Théâtre Antibéa, 15 rue Georges Clemenceau, 06600 Antibes",
    lat: 43.581555, lng: 7.126697,
    price: "Dès 8 €",
    thumb: "",
    description: "Spectacle jeune public en pleine journée. Source : agenda culturel des Alpes-Maritimes.",
  },
  {
    id: "gap-bientot-le-jour-2027-01-08",
    scene: "spectacle",
    city: "gap",
    category: "Théâtre",
    title: "Bientôt le jour",
    date: "2027-01-08",
    time: "20:30",
    place: "Théâtre La Passerelle, 137 boulevard Georges Pompidou, 05000 Gap",
    lat: 44.555545, lng: 6.078166,
    price: "25 €, réduit 21 €",
    thumb: "",
    description: "Une création de théâtre à La Passerelle. Source : Théâtre La Passerelle.",
  },
  {
    id: "gap-le-syndrome-de-cassandre-2027-01-14",
    scene: "spectacle",
    city: "gap",
    category: "Spectacle",
    title: "Le Syndrome de Cassandre",
    date: "2027-01-14",
    time: "20:30",
    place: "Théâtre La Passerelle, 137 boulevard Georges Pompidou, 05000 Gap",
    lat: 44.555545, lng: 6.078166,
    price: "25 €, réduit 21 €",
    thumb: "",
    description: "Clown et magie, deux soirs de suite. Source : Théâtre La Passerelle.",
  },
  {
    id: "gap-le-syndrome-de-cassandre-2027-01-15",
    scene: "spectacle",
    city: "gap",
    category: "Spectacle",
    title: "Le Syndrome de Cassandre",
    date: "2027-01-15",
    time: "20:30",
    place: "Théâtre La Passerelle, 137 boulevard Georges Pompidou, 05000 Gap",
    lat: 44.555545, lng: 6.078166,
    price: "25 €, réduit 21 €",
    thumb: "",
    description: "Clown et magie, deux soirs de suite. Source : Théâtre La Passerelle.",
  },
  {
    id: "gap-le-scarabee-et-l-ocean-2027-01-20",
    scene: "spectacle",
    city: "gap",
    category: "Théâtre",
    title: "Le Scarabée et l'océan",
    date: "2027-01-20",
    time: "18:30",
    place: "Théâtre La Passerelle, 137 boulevard Georges Pompidou, 05000 Gap",
    lat: 44.555545, lng: 6.078166,
    price: "18 €, réduit 14 €",
    thumb: "",
    description: "Théâtre à La Passerelle. Source : Théâtre La Passerelle.",
  },
  {
    id: "gap-wakan-un-souffle-2027-01-26",
    scene: "spectacle",
    city: "gap",
    category: "Danse",
    title: "Wakan, un souffle",
    date: "2027-01-26",
    time: "20:30",
    place: "Théâtre La Passerelle, 137 boulevard Georges Pompidou, 05000 Gap",
    lat: 44.555545, lng: 6.078166,
    price: "25 €, réduit 21 €",
    thumb: "",
    description: "Spectacle de danse à La Passerelle. Source : Théâtre La Passerelle.",
  },
  {
    id: "aurillac-concert-du-nouvel-an-2027-01-16",
    scene: "musique",
    city: "aurillac",
    category: "Musique classique",
    title: "Concert du Nouvel An",
    date: "2027-01-16",
    time: "20:30",
    place: "Théâtre d'Aurillac, 4 rue de la Coste, 15000 Aurillac",
    lat: 44.930749, lng: 2.444188,
    price: "5 €",
    thumb: "",
    description: "Deux concerts : samedi soir et dimanche matin. Source : billetterie du Théâtre d'Aurillac.",
  },
  {
    id: "aurillac-concert-du-nouvel-an-2027-01-17",
    scene: "musique",
    city: "aurillac",
    category: "Musique classique",
    title: "Concert du Nouvel An",
    date: "2027-01-17",
    time: "11:00",
    place: "Théâtre d'Aurillac, 4 rue de la Coste, 15000 Aurillac",
    lat: 44.930749, lng: 2.444188,
    price: "5 €",
    thumb: "",
    description: "Deux concerts : samedi soir et dimanche matin. Source : billetterie du Théâtre d'Aurillac.",
  },
  {
    id: "aurillac-pom-pom-pidou-petits-formats-amate-2027-01-23",
    scene: "spectacle",
    city: "aurillac",
    category: "Théâtre",
    title: "PoM PoM Pidou : petits formats amateurs",
    date: "2027-01-23",
    time: "20:15",
    place: "Théâtre d'Aurillac, 4 rue de la Coste, 15000 Aurillac",
    lat: 44.930749, lng: 2.444188,
    price: "Gratuit",
    thumb: "",
    description: "Soirée de petits formats joués par des amateurs. Source : billetterie du Théâtre d'Aurillac.",
  },
  {
    id: "aurillac-la-vie-nouvelle-2027-01-29",
    scene: "spectacle",
    city: "aurillac",
    category: "Danse",
    title: "La vie nouvelle",
    date: "2027-01-29",
    time: "20:30",
    place: "Théâtre d'Aurillac, 4 rue de la Coste, 15000 Aurillac",
    lat: 44.930749, lng: 2.444188,
    price: "10 à 16 €",
    thumb: "",
    description: "Spectacle de danse au Théâtre d'Aurillac. Source : billetterie du Théâtre d'Aurillac.",
  },
  {
    id: "aurillac-fluoplasma-2027-02-04",
    scene: "spectacle",
    city: "aurillac",
    category: "Spectacle",
    title: "Fluoplasma",
    date: "2027-02-04",
    time: "20:30",
    place: "Théâtre d'Aurillac, 4 rue de la Coste, 15000 Aurillac",
    lat: 44.930749, lng: 2.444188,
    price: "10 à 16 €",
    thumb: "",
    description: "Spectacle au Théâtre d'Aurillac. Source : billetterie du Théâtre d'Aurillac.",
  },
  {
    id: "aurillac-accorps-2027-02-07",
    scene: "spectacle",
    city: "aurillac",
    category: "Spectacle",
    title: "Accorps",
    date: "2027-02-07",
    time: "15:00",
    place: "Théâtre d'Aurillac, 4 rue de la Coste, 15000 Aurillac",
    lat: 44.930749, lng: 2.444188,
    price: "Gratuit",
    thumb: "",
    description: "Spectacle du dimanche après-midi. Source : billetterie du Théâtre d'Aurillac.",
  },
  {
    id: "aurillac-il-etait-une-nuit-2027-02-09",
    scene: "spectacle",
    city: "aurillac",
    category: "Spectacle jeune public",
    title: "Il était une nuit",
    date: "2027-02-09",
    time: "18:00",
    place: "Théâtre d'Aurillac, 4 rue de la Coste, 15000 Aurillac",
    lat: 44.930749, lng: 2.444188,
    price: "5 €",
    thumb: "",
    description: "Spectacle au Théâtre d'Aurillac. Source : billetterie du Théâtre d'Aurillac.",
  },
  {
    id: "auch-le-ticket-gagnant-2027-02-27",
    scene: "spectacle",
    city: "auch",
    category: "Théâtre",
    title: "Le ticket gagnant",
    date: "2027-02-27",
    time: "20:30",
    place: "Théâtre de la Ville, place de la Libération, 32000 Auch",
    lat: 43.646913, lng: 0.583719,
    price: "25 €",
    thumb: "",
    description: "Comédie au Théâtre de la Ville. Source : agenda culturel du Gers.",
  },
  {
    id: "cayenne-jazz-on-band-duo-2027-01-01",
    scene: "musique",
    city: "cayenne",
    category: "Jazz",
    title: "Jazz'On Band Duo",
    date: "2027-01-01",
    time: "22:00",
    place: "Théâtre du Casino, 140 chemin Grant, 97300 Cayenne",
    lat: 4.945297, lng: -52.309067,
    price: "Gratuit",
    thumb: "",
    description: "Concert de jazz le soir du Nouvel An. Source : agenda culturel de Guyane.",
  },
  {
    id: "cayenne-les-jeudis-du-moonlight-2027-01-07",
    scene: "festif",
    city: "cayenne",
    category: "Soirée",
    title: "Les Mécènes au Moonlight",
    date: "2027-01-07",
    time: "21:00",
    place: "Moonlight, 464 chemin Grant, 97300 Cayenne",
    lat: 4.925248, lng: -52.311583,
    price: "Gratuit",
    thumb: "",
    description: "L'orchestre Les Mécènes ouvre la saison du carnaval, entrée gratuite, dès 21 ans. Source : agenda culturel de Guyane.",
  },
  {
    id: "cayenne-les-jeudis-du-moonlight-2027-01-14",
    scene: "festif",
    city: "cayenne",
    category: "Soirée",
    title: "Les jeudis du Moonlight",
    date: "2027-01-14",
    time: "22:00",
    place: "Moonlight, 464 chemin Grant, 97300 Cayenne",
    lat: 4.925248, lng: -52.311583,
    price: "Prix à vérifier",
    thumb: "",
    description: "Soirée de carnaval, chaque jeudi de 22h à 2h. Source : agenda du carnaval de Guyane.",
  },
  {
    id: "cayenne-les-jeudis-du-moonlight-2027-01-21",
    scene: "festif",
    city: "cayenne",
    category: "Soirée",
    title: "Les jeudis du Moonlight",
    date: "2027-01-21",
    time: "22:00",
    place: "Moonlight, 464 chemin Grant, 97300 Cayenne",
    lat: 4.925248, lng: -52.311583,
    price: "Prix à vérifier",
    thumb: "",
    description: "Soirée de carnaval, chaque jeudi de 22h à 2h. Source : agenda du carnaval de Guyane.",
  },
  {
    id: "cayenne-les-jeudis-du-moonlight-2027-01-28",
    scene: "festif",
    city: "cayenne",
    category: "Soirée",
    title: "Les jeudis du Moonlight",
    date: "2027-01-28",
    time: "22:00",
    place: "Moonlight, 464 chemin Grant, 97300 Cayenne",
    lat: 4.925248, lng: -52.311583,
    price: "Prix à vérifier",
    thumb: "",
    description: "Soirée de carnaval, chaque jeudi de 22h à 2h. Source : agenda du carnaval de Guyane.",
  },
  {
    id: "cayenne-les-jeudis-du-moonlight-2027-02-04",
    scene: "festif",
    city: "cayenne",
    category: "Soirée",
    title: "Les jeudis du Moonlight",
    date: "2027-02-04",
    time: "22:00",
    place: "Moonlight, 464 chemin Grant, 97300 Cayenne",
    lat: 4.925248, lng: -52.311583,
    price: "Prix à vérifier",
    thumb: "",
    description: "Soirée de carnaval, chaque jeudi de 22h à 2h. Source : agenda du carnaval de Guyane.",
  },
  {
    id: "cayenne-guitar-guyane-quartet-2027-01-09",
    scene: "musique",
    city: "cayenne",
    category: "Musique classique",
    title: "Guitar Guyane Quartet",
    date: "2027-01-09",
    time: "20:00",
    place: "L'EnCRe, auditorium, route de Montabo, 97300 Cayenne",
    lat: 4.938379, lng: -52.300226,
    price: "20 €, moins de 12 ans 15 €",
    thumb: "",
    description: "Quatre professeurs de guitare, du baroque au contemporain. Source : Les Trois Fleuves.",
  },
  {
    id: "cayenne-election-des-mini-roi-et-mini-rein-2027-01-16",
    scene: "festif",
    city: "cayenne",
    category: "Festival",
    title: "Élection des Mini Roi et Mini Reine du carnaval",
    date: "2027-01-16",
    time: "09:00",
    place: "Chez Nana, 35 rue du 14 et 22 juin, 97300 Cayenne",
    lat: 4.934239, lng: -52.326997,
    price: "Prix à vérifier",
    thumb: "",
    description: "Le concours des enfants pour le carnaval, de 9h à 14h. Source : agenda du carnaval de Guyane.",
  },
  {
    id: "cayenne-express-yourself-2027-01-20",
    scene: "spectacle",
    city: "cayenne",
    category: "Danse",
    title: "Express Yourself",
    date: "2027-01-20",
    time: "19:00",
    place: "L'EnCRe, auditorium, route de Montabo, 97300 Cayenne",
    lat: 4.938379, lng: -52.300226,
    price: "Gratuit",
    thumb: "",
    description: "9e édition de cette soirée de danse. Réservation obligatoire. Source : Les Trois Fleuves.",
  },
  {
    id: "cayenne-entendez-nous-2027-01-23",
    scene: "spectacle",
    city: "cayenne",
    category: "Théâtre",
    title: "Entendez-nous",
    date: "2027-01-23",
    time: "20:00",
    place: "L'EnCRe, auditorium, route de Montabo, 97300 Cayenne",
    lat: 4.938379, lng: -52.300226,
    price: "20 €, moins de 12 ans 15 €",
    thumb: "",
    description: "Pièce de théâtre à L'EnCRe. Source : Les Trois Fleuves.",
  },
  {
    id: "cayenne-live-therapy-2027-01-26",
    scene: "festif",
    city: "cayenne",
    category: "Soirée",
    title: "Live Therapy",
    date: "2027-01-26",
    time: "21:00",
    place: "YUMA Space, 559 avenue Justin Catayée, 97300 Cayenne",
    lat: 4.927441, lng: -52.324798,
    price: "Prix à vérifier",
    thumb: "",
    description: "Soirée de carnaval, de 21h à 2h. Source : agenda du carnaval de Guyane.",
  },
  {
    id: "cayenne-un-deux-trois-et-plie-2027-02-03",
    scene: "spectacle",
    city: "cayenne",
    category: "Danse",
    title: "Un, deux, trois… et plié !",
    date: "2027-02-03",
    time: "17:00",
    place: "L'EnCRe, auditorium, route de Montabo, 97300 Cayenne",
    lat: 4.938379, lng: -52.300226,
    price: "Gratuit",
    thumb: "",
    description: "Spectacle de danse en entrée libre. Réservation obligatoire. Source : Les Trois Fleuves.",
  },
  {
    id: "cayenne-nordine-ganso-dr-love-2027-02-19",
    scene: "spectacle",
    city: "cayenne",
    category: "Humour",
    title: "Nordine Ganso : Dr Love",
    date: "2027-02-19",
    time: "20:00",
    place: "Zéphir, route de Montabo, 97300 Cayenne",
    lat: 4.938379, lng: -52.300226,
    price: "Dès 36,23 €",
    thumb: "",
    description: "Le spectacle de Nordine Ganso. Source : agenda culturel de Guyane.",
  },
  {
    id: "fortdefrance-raul-paz-guajiro-chic-2027-01-09",
    scene: "musique",
    city: "fortdefrance",
    category: "Musique",
    title: "Raúl Paz : Guajiro Chic",
    date: "2027-01-09",
    time: "19:30",
    place: "Tropiques Atrium, 6 rue Jacques Cazotte, 97200 Fort-de-France",
    lat: 14.605586, lng: -61.067299,
    price: "20 à 40 €",
    thumb: "",
    description: "Raúl Paz en concert à Tropiques Atrium. Source : Tropiques Atrium.",
  },
  {
    id: "fortdefrance-vide-ko-w-parade-autour-de-la-sava-2027-01-10",
    scene: "festif",
    city: "fortdefrance",
    category: "Festival",
    title: "Vidé Ko'w : parade autour de La Savane",
    date: "2027-01-10",
    time: "15:00",
    place: "La Savane, 97200 Fort-de-France",
    lat: 14.603771, lng: -61.066646,
    price: "Prix à vérifier",
    thumb: "",
    description: "Les groupes de carnaval défilent à pied, au son des percussions, de 15h à 19h. Source : agenda culturel de Martinique.",
  },
  {
    id: "fortdefrance-fary-friends-2027-01-18",
    scene: "spectacle",
    city: "fortdefrance",
    category: "Humour",
    title: "Fary & Friends",
    date: "2027-01-18",
    time: "20:00",
    place: "Grand Carbet, parc culturel Aimé Césaire, place José-Marti, 97200 Fort-de-France",
    lat: 14.60898, lng: -61.07268,
    price: "Dès 41,40 €",
    thumb: "",
    description: "Soirée d'humour avec Fary et ses invités. Source : agenda culturel de Martinique.",
  },
  {
    id: "fortdefrance-la-politesse-2027-01-21",
    scene: "spectacle",
    city: "fortdefrance",
    category: "Danse",
    title: "La Politesse",
    date: "2027-01-21",
    time: "19:30",
    place: "Tropiques Atrium, 6 rue Jacques Cazotte, 97200 Fort-de-France",
    lat: 14.605586, lng: -61.067299,
    price: "7 à 15 €",
    thumb: "",
    description: "Solo de Cindy Emélie, entre danse et théâtre, dès 12 ans. Source : agenda culturel de Martinique.",
  },
  {
    id: "fortdefrance-chimen-chyen-2027-01-23",
    scene: "spectacle",
    city: "fortdefrance",
    category: "Danse",
    title: "Chimen Chyen",
    date: "2027-01-23",
    time: "19:30",
    place: "Tropiques Atrium, 6 rue Jacques Cazotte, 97200 Fort-de-France",
    lat: 14.605586, lng: -61.067299,
    price: "10 à 25 €",
    thumb: "",
    description: "Solo de Jean-Hugues Miredin sur la mémoire et l'exil, 50 minutes, dès 12 ans. Source : agenda culturel de Martinique.",
  },
  {
    id: "fortdefrance-malavoi-2027-01-23",
    scene: "musique",
    city: "fortdefrance",
    category: "Musique",
    title: "Malavoi",
    date: "2027-01-23",
    time: "20:00",
    place: "Grand Carbet, parc culturel Aimé Césaire, place José-Marti, 97200 Fort-de-France",
    lat: 14.60898, lng: -61.07268,
    price: "Dès 41,40 €",
    thumb: "",
    description: "Malavoi en concert au Grand Carbet. Source : Sa ki ka fèt.",
  },
  {
    id: "fortdefrance-nordine-ganso-dr-love-2027-02-16",
    scene: "spectacle",
    city: "fortdefrance",
    category: "Humour",
    title: "Nordine Ganso : Dr Love",
    date: "2027-02-16",
    time: "20:00",
    place: "Grand Carbet, parc culturel Aimé Césaire, place José-Marti, 97200 Fort-de-France",
    lat: 14.60898, lng: -61.07268,
    price: "Dès 40,37 €",
    thumb: "",
    description: "Le spectacle de Nordine Ganso. Source : agenda culturel de Martinique.",
  },
  {
    id: "fortdefrance-pv-nouveau-spectacle-2027-02-25",
    scene: "spectacle",
    city: "fortdefrance",
    category: "Humour",
    title: "PV : nouveau spectacle",
    date: "2027-02-25",
    time: "20:00",
    place: "Grand Carbet, parc culturel Aimé Césaire, place José-Marti, 97200 Fort-de-France",
    lat: 14.60898, lng: -61.07268,
    price: "Dès 28 €",
    thumb: "",
    description: "Seul-en-scène de Pierre-Vitor, entre improvisation et textes écrits. Source : agenda culturel de Martinique.",
  },
  {
    id: "stdenisreunion-stem-collectif-cirke-crake-2027-02-12",
    scene: "spectacle",
    city: "stdenisreunion",
    category: "Spectacle",
    title: "STEM : collectif Cirké Craké",
    date: "2027-02-12",
    time: "19:00",
    place: "Cité des Arts, Le Fanal, 23 rue Léopold Rambaud, 97490 Saint-Denis (La Réunion)",
    lat: -20.885389, lng: 55.46901,
    price: "Gratuit",
    thumb: "",
    description: "Cirque et danse, dès 5 ans. Source : agenda culturel de La Réunion.",
  },
  {
    id: "stdenisreunion-face-aux-murs-2027-02-12",
    scene: "spectacle",
    city: "stdenisreunion",
    category: "Spectacle",
    title: "Face aux murs",
    date: "2027-02-12",
    time: "20:00",
    place: "Téat Champ Fleuri, 2 rue du Théâtre, 97490 Saint-Denis (La Réunion)",
    lat: -20.888601, lng: 55.465883,
    price: "Dès 16 €",
    thumb: "",
    description: "Spectacle au Téat Champ Fleuri, dès 7 ans. Source : agenda culturel de La Réunion.",
  },
  {
    id: "cherbourg-le-portrait-de-dorian-gray-2027-01-06",
    scene: "spectacle",
    city: "cherbourg",
    category: "Théâtre",
    title: "Le Portrait de Dorian Gray",
    date: "2027-01-06",
    time: "20:30",
    place: "Théâtre des Miroirs, rue Martin Luther King, La Glacerie, 50470 Cherbourg-en-Cotentin",
    lat: 49.621395, lng: -1.621492,
    price: "16 €, réduit 13 €",
    thumb: "",
    description: "La pièce d'après Oscar Wilde, les 6 et 7 janvier. Source : ville de Cherbourg-en-Cotentin.",
  },
  {
    id: "cherbourg-le-portrait-de-dorian-gray-2027-01-07",
    scene: "spectacle",
    city: "cherbourg",
    category: "Théâtre",
    title: "Le Portrait de Dorian Gray",
    date: "2027-01-07",
    time: "19:30",
    place: "Théâtre des Miroirs, rue Martin Luther King, La Glacerie, 50470 Cherbourg-en-Cotentin",
    lat: 49.621395, lng: -1.621492,
    price: "16 €, réduit 13 €",
    thumb: "",
    description: "La pièce d'après Oscar Wilde, les 6 et 7 janvier. Source : ville de Cherbourg-en-Cotentin.",
  },
  {
    id: "stlo-numero-deux-2027-01-27",
    scene: "spectacle",
    city: "stlo",
    category: "Théâtre",
    title: "Numéro Deux",
    date: "2027-01-27",
    time: "20:30",
    place: "Théâtre Roger Ferdinand, rue Octave Feuillet, 50000 Saint-Lô",
    lat: 49.114414, lng: -1.090331,
    price: "28 €, réduit 18 €",
    thumb: "",
    description: "D'après le roman de David Foenkinos, mise en scène de Sophie Accard, 1h30, dès 11 ans. Source : agenda culturel de la Manche.",
  },
  {
    id: "stlo-cleophene-compagnie-crescite-2027-01-30",
    scene: "spectacle",
    city: "stlo",
    category: "Théâtre",
    title: "Cléophène : compagnie Crescite",
    date: "2027-01-30",
    time: "20:30",
    place: "Théâtre Roger Ferdinand, rue Octave Feuillet, 50000 Saint-Lô",
    lat: 49.114414, lng: -1.090331,
    price: "18 €, réduit 12 €",
    thumb: "",
    description: "Drame familial adapté de Rodogune, de Corneille, dès 12 ans. Source : agenda culturel de la Manche.",
  },
  // ===== Villes peu fournies — 28 déc. 2026 (50 sorties, sources officielles ou billetteries, absentes des robots) =====
  {
    id: "st-noces-de-rouille-les-debuts-de-l-e-2027-01-02",
    scene: "spectacle",
    city: "st",
    category: "Humour",
    title: "Noces de rouille, les débuts de l'embrouille",
    date: "2027-01-02",
    time: "19:00",
    place: "Salle Jean-Despas, 16 boulevard Vasserot, 83990 Saint-Tropez",
    lat: 43.270203, lng: 6.64048,
    price: "20 € ; 10 € moins de 16 ans",
    thumb: "",
    description: "Humour à Despas : comédie avec Ghyslaine Lesept et Fabrice Schwingrouber. Source : office de tourisme de Saint-Tropez.",
  },
  {
    id: "st-les-decafeines-les-deux-derniers-a-2027-01-03",
    scene: "spectacle",
    city: "st",
    category: "Humour",
    title: "Les Décaféinés : Les deux derniers amis du monde",
    date: "2027-01-03",
    time: "17:00",
    place: "Salle Jean-Despas, 16 boulevard Vasserot, 83990 Saint-Tropez",
    lat: 43.270203, lng: 6.64048,
    price: "20 € ; 10 € moins de 16 ans",
    thumb: "",
    description: "Humour à Despas : le duo Les Décaféinés sur scène. Source : office de tourisme de Saint-Tropez.",
  },
  {
    id: "st-la-therapie-de-la-connerie-2027-01-10",
    scene: "spectacle",
    city: "st",
    category: "Théâtre",
    title: "La thérapie de la connerie",
    date: "2027-01-10",
    time: "15:00",
    place: "Salle Jean-Despas, 16 boulevard Vasserot, 83990 Saint-Tropez",
    lat: 43.270203, lng: 6.64048,
    price: "Gratuit",
    thumb: "",
    description: "Pièce de Xavier Matte, en entrée libre. Source : office de tourisme de Saint-Tropez.",
  },
  {
    id: "st-jean-sebastien-bach-sa-vie-sa-musi-2027-01-10",
    scene: "musique",
    city: "st",
    category: "Musique classique",
    title: "Jean-Sébastien Bach : sa vie, sa musique",
    date: "2027-01-10",
    time: "17:15",
    place: "Salle Jean-Despas, 16 boulevard Vasserot, 83990 Saint-Tropez",
    lat: 43.270203, lng: 6.64048,
    price: "35 € ; 25 € adhérents ; gratuit moins de 18 ans accompagnés",
    thumb: "",
    description: "Violon et violoncelle autour de Bach, de 17h15 à 19h15. Le concert commence vers 18h. Source : office de tourisme de Saint-Tropez.",
  },
  {
    id: "st-une-heure-avec-l-orgue-nicola-bern-2027-01-31",
    scene: "musique",
    city: "st",
    category: "Musique classique",
    title: "Une heure avec l'orgue : Nicola Berndt",
    date: "2027-01-31",
    time: "17:00",
    place: "Église Notre-Dame-de-l'Assomption, rue du Commandant Guichard, 83990 Saint-Tropez",
    lat: 43.272916, lng: 6.639822,
    price: "Gratuit",
    thumb: "",
    description: "Récital d'orgue de Nicola Berndt, venu de Weimar, en entrée libre. Source : office de tourisme de Saint-Tropez.",
  },
  {
    id: "st-leo-briere-le-secret-2027-02-07",
    scene: "spectacle",
    city: "st",
    category: "Spectacle",
    title: "Léo Brière : Le Secret",
    date: "2027-02-07",
    time: "17:00",
    place: "Salle Jean-Despas, 16 boulevard Vasserot, 83990 Saint-Tropez",
    lat: 43.270203, lng: 6.64048,
    price: "25 €, moins de 16 ans 10 €",
    thumb: "",
    description: "Spectacle de mentalisme de Léo Brière. Source : office de tourisme de Saint-Tropez.",
  },
  {
    id: "st-clarissa-bevilacqua-et-elise-bertr-2027-02-11",
    scene: "musique",
    city: "st",
    category: "Musique classique",
    title: "Clarissa Bevilacqua et Elise Bertrand : récital de violon",
    date: "2027-02-11",
    time: "20:00",
    place: "Église Notre-Dame-de-l'Assomption, rue du Commandant Guichard, 83990 Saint-Tropez",
    lat: 43.272916, lng: 6.639822,
    price: "20 €, moins de 16 ans 10 €",
    thumb: "",
    description: "Récital de violon de la saison La Renaissance hors les murs. Source : billetterie de la saison.",
  },
  {
    id: "st-le-cid-2027-02-19",
    scene: "spectacle",
    city: "st",
    category: "Théâtre",
    title: "Le Cid",
    date: "2027-02-19",
    time: "19:00",
    place: "Salle Jean-Despas, 16 boulevard Vasserot, 83990 Saint-Tropez",
    lat: 43.270203, lng: 6.64048,
    price: "20 €, moins de 16 ans 10 €",
    thumb: "",
    description: "La pièce de Corneille, dans la saison La Renaissance hors les murs. Source : office de tourisme de Saint-Tropez.",
  },
  {
    id: "bastia-marguerite-en-concert-2027-01-08",
    scene: "musique",
    city: "bastia",
    category: "Musique",
    title: "Marguerite en concert",
    date: "2027-01-08",
    time: "20:30",
    place: "Centre culturel Alb'Oru, 13 rue Saint-Exupéry, 20600 Bastia",
    lat: 42.677297, lng: 9.439836,
    price: "Dès 5 €",
    thumb: "",
    description: "Concert de Marguerite au centre culturel Alb'Oru. Source : agenda de la ville de Bastia.",
  },
  {
    id: "bastia-a-torta-pifania-2027-01-10",
    scene: "festif",
    city: "bastia",
    category: "Festival",
    title: "A Torta Pifania",
    date: "2027-01-10",
    time: "14:00",
    place: "Salle polyvalente de Lupinu, 20600 Bastia",
    lat: 42.677297, lng: 9.439836,
    price: "Gratuit",
    thumb: "",
    description: "Rendez-vous de l'Épiphanie à Lupinu, en entrée libre. Source : agenda de la ville de Bastia.",
  },
  {
    id: "bastia-anouk-langaney-la-doctrine-volpagg-2027-01-12",
    scene: "expo",
    city: "bastia",
    category: "Littérature",
    title: "Anouk Langaney : La doctrine Volpaggi",
    date: "2027-01-12",
    time: "18:00",
    place: "Médiathèque Centru Cità, rue Favalelli, place du Théâtre, 20200 Bastia",
    lat: 42.697676, lng: 9.447886,
    price: "Gratuit",
    thumb: "",
    description: "Rencontre autour du livre d'Anouk Langaney à la médiathèque. Source : agenda de la ville de Bastia.",
  },
  {
    id: "bastia-tirrenu-chants-de-corse-et-d-itali-2027-01-19",
    scene: "musique",
    city: "bastia",
    category: "Musique",
    title: "Tirrenu : chants de Corse et d'Italie",
    date: "2027-01-19",
    time: "18:00",
    place: "Médiathèque Centru Cità, rue Favalelli, place du Théâtre, 20200 Bastia",
    lat: 42.697676, lng: 9.447886,
    price: "Gratuit",
    thumb: "",
    description: "Chants de Corse et d'Italie à la médiathèque du centre-ville. Source : agenda de la ville de Bastia.",
  },
  {
    id: "bastia-una-fiara-nova-2027-01-22",
    scene: "musique",
    city: "bastia",
    category: "Musique",
    title: "Una Fiara Nova",
    date: "2027-01-22",
    time: "20:30",
    place: "Centre culturel Alb'Oru, 13 rue Saint-Exupéry, 20600 Bastia",
    lat: 42.677297, lng: 9.439836,
    price: "Payant",
    thumb: "",
    description: "Una Fiara Nova en concert deux soirs de suite, les 22 et 23 janvier. Source : agenda de la ville de Bastia.",
  },
  {
    id: "bastia-una-fiara-nova-2027-01-23",
    scene: "musique",
    city: "bastia",
    category: "Musique",
    title: "Una Fiara Nova",
    date: "2027-01-23",
    time: "20:30",
    place: "Centre culturel Alb'Oru, 13 rue Saint-Exupéry, 20600 Bastia",
    lat: 42.677297, lng: 9.439836,
    price: "Payant",
    thumb: "",
    description: "Una Fiara Nova en concert deux soirs de suite, les 22 et 23 janvier. Source : agenda de la ville de Bastia.",
  },
  {
    id: "bastia-adieu-mochi-2027-01-27",
    scene: "spectacle",
    city: "bastia",
    category: "Spectacle jeune public",
    title: "Adieu Mochi",
    date: "2027-01-27",
    time: "17:00",
    place: "Centre culturel Alb'Oru, 13 rue Saint-Exupéry, 20600 Bastia",
    lat: 42.677297, lng: 9.439836,
    price: "Payant",
    thumb: "",
    description: "Spectacle de la compagnie de la Casquette, dès 6 ans. Source : agenda de la ville de Bastia.",
  },
  {
    id: "bastia-un-contre-un-compagnie-l-oublie-e-2027-02-12",
    scene: "spectacle",
    city: "bastia",
    category: "Spectacle",
    title: "Un contre un : compagnie L'Oublié(e)",
    date: "2027-02-12",
    time: "20:30",
    place: "Centre culturel Alb'Oru, 13 rue Saint-Exupéry, 20600 Bastia",
    lat: 42.677297, lng: 9.439836,
    price: "Payant",
    thumb: "",
    description: "Spectacle de la compagnie L'Oublié(e). Source : agenda de la ville de Bastia.",
  },
  {
    id: "bastia-tavagna-in-cuncertu-2027-02-13",
    scene: "musique",
    city: "bastia",
    category: "Musique",
    title: "Tavagna in cuncertu",
    date: "2027-02-13",
    time: "20:30",
    place: "Cathédrale Sainte-Marie, 20200 Bastia",
    lat: 42.692385, lng: 9.451908,
    price: "Payant",
    thumb: "",
    description: "Le groupe Tavagna en concert à la cathédrale. Source : agenda de la ville de Bastia.",
  },
  {
    id: "bastia-balagna-panteone-2027-02-26",
    scene: "spectacle",
    city: "bastia",
    category: "Spectacle",
    title: "Balagna : Panteone",
    date: "2027-02-26",
    time: "20:30",
    place: "Centre culturel Alb'Oru, 13 rue Saint-Exupéry, 20600 Bastia",
    lat: 42.677297, lng: 9.439836,
    price: "Payant",
    thumb: "",
    description: "Balagna présente « Panteone » au centre culturel Alb'Oru. Source : agenda de la ville de Bastia.",
  },
  {
    id: "ajaccio-l-avare-theatre-de-la-tempete-2027-01-07",
    scene: "spectacle",
    city: "ajaccio",
    category: "Théâtre",
    title: "L'Avare : Théâtre de la Tempête",
    date: "2027-01-07",
    time: "20:00",
    place: "Théâtre l'Empire, 30 cours Napoléon, 20000 Ajaccio",
    lat: 41.921443, lng: 8.737444,
    price: "43 à 55 €",
    thumb: "",
    description: "La comédie de Molière par le Théâtre de la Tempête. Source : programme de l'Espace Diamant.",
  },
  {
    id: "ajaccio-ubu-roi-2027-01-12",
    scene: "spectacle",
    city: "ajaccio",
    category: "Spectacle jeune public",
    title: "Ubu Roi",
    date: "2027-01-12",
    time: "18:30",
    place: "Espace Diamant, boulevard Pascal Rossini, 20000 Ajaccio",
    lat: 41.915921, lng: 8.730903,
    price: "7 €, jeune public 3 €",
    thumb: "",
    description: "La pièce d'Alfred Jarry pour le jeune public, dès 7 ans. Source : programme de l'Espace Diamant.",
  },
  {
    id: "ajaccio-fast-2027-01-21",
    scene: "spectacle",
    city: "ajaccio",
    category: "Spectacle jeune public",
    title: "FAST",
    date: "2027-01-21",
    time: "18:30",
    place: "Conservatoire Henri Tomasi, Ajaccio",
    lat: 41.937086, lng: 8.743618,
    price: "7 €, jeune public 3 €",
    thumb: "",
    description: "Spectacle de l'INTI Théâtre, dès 13 ans, 1h15. Source : programme de l'Espace Diamant.",
  },
  {
    id: "ajaccio-chicos-mambo-a4-comme-la-feuille-2027-02-04",
    scene: "spectacle",
    city: "ajaccio",
    category: "Danse",
    title: "Chicos Mambo : A4, comme la feuille",
    date: "2027-02-04",
    time: "20:00",
    place: "Théâtre l'Empire, 30 cours Napoléon, 20000 Ajaccio",
    lat: 41.921443, lng: 8.737444,
    price: "30 à 45 €",
    thumb: "",
    description: "La compagnie Chicos Mambo au Théâtre l'Empire. Source : programme de l'Espace Diamant.",
  },
  {
    id: "ajaccio-les-aventuriers-de-minuit-2027-02-11",
    scene: "spectacle",
    city: "ajaccio",
    category: "Théâtre",
    title: "Les Aventuriers de minuit",
    date: "2027-02-11",
    time: "20:00",
    place: "Théâtre l'Empire, 30 cours Napoléon, 20000 Ajaccio",
    lat: 41.921443, lng: 8.737444,
    price: "43 à 55 €",
    thumb: "",
    description: "Jules Verne et Arthur Conan Doyle réunis dans une même aventure. Source : programme de l'Espace Diamant.",
  },
  {
    id: "ajaccio-kareen-guiock-thuram-hommage-a-nin-2027-02-25",
    scene: "musique",
    city: "ajaccio",
    category: "Musique",
    title: "Kareen Guiock Thuram : hommage à Nina Simone",
    date: "2027-02-25",
    time: "20:00",
    place: "Espace Diamant, boulevard Pascal Rossini, 20000 Ajaccio",
    lat: 41.915921, lng: 8.730903,
    price: "33 €",
    thumb: "",
    description: "Kareen Guiock Thuram chante Nina Simone. Source : programme de l'Espace Diamant.",
  },
  {
    id: "cherbourg-pyykki-2027-01-08",
    scene: "spectacle",
    city: "cherbourg",
    category: "Spectacle",
    title: "Pyykki",
    date: "2027-01-08",
    time: "19:30",
    place: "Le Trident, Théâtre à l'italienne, place du Général de Gaulle, 50100 Cherbourg-en-Cotentin",
    lat: 49.637815, lng: -1.62293,
    price: "Dès 5 €",
    thumb: "",
    description: "Cirque, danse, marionnette et magie, sans paroles, par la compagnie Portmanteau. Source : Le Trident.",
  },
  {
    id: "cherbourg-lacrima-caroline-guiela-nguyen-2027-01-13",
    scene: "spectacle",
    city: "cherbourg",
    category: "Théâtre",
    title: "Lacrima : Caroline Guiela Nguyen",
    date: "2027-01-13",
    time: "20:00",
    place: "La Brèche, rue de la Chasse Verte, 50100 Cherbourg-en-Cotentin",
    lat: 49.631341, lng: -1.603348,
    price: "Dès 10 €",
    thumb: "",
    description: "Une pièce de Caroline Guiela Nguyen, conseillée dès 14 ans. Trois soirs, du 13 au 15 janvier. Source : Le Trident.",
  },
  {
    id: "cherbourg-lacrima-caroline-guiela-nguyen-2027-01-14",
    scene: "spectacle",
    city: "cherbourg",
    category: "Théâtre",
    title: "Lacrima : Caroline Guiela Nguyen",
    date: "2027-01-14",
    time: "20:00",
    place: "La Brèche, rue de la Chasse Verte, 50100 Cherbourg-en-Cotentin",
    lat: 49.631341, lng: -1.603348,
    price: "Dès 10 €",
    thumb: "",
    description: "Une pièce de Caroline Guiela Nguyen, conseillée dès 14 ans. Trois soirs, du 13 au 15 janvier. Source : Le Trident.",
  },
  {
    id: "cherbourg-lacrima-caroline-guiela-nguyen-2027-01-15",
    scene: "spectacle",
    city: "cherbourg",
    category: "Théâtre",
    title: "Lacrima : Caroline Guiela Nguyen",
    date: "2027-01-15",
    time: "20:00",
    place: "La Brèche, rue de la Chasse Verte, 50100 Cherbourg-en-Cotentin",
    lat: 49.631341, lng: -1.603348,
    price: "Dès 10 €",
    thumb: "",
    description: "Une pièce de Caroline Guiela Nguyen, conseillée dès 14 ans. Trois soirs, du 13 au 15 janvier. Source : Le Trident.",
  },
  {
    id: "cherbourg-secrets-de-beatmaker-photograph-2027-01-19",
    scene: "musique",
    city: "cherbourg",
    category: "Musique",
    title: "Secrets de beatmaker : Photøgraph",
    date: "2027-01-19",
    time: "19:00",
    place: "Espace culturel Buisson, 73 rue Ferdinand Buisson, 50110 Cherbourg-en-Cotentin",
    lat: 49.640108, lng: -1.602964,
    price: "7 €",
    thumb: "",
    description: "Le trio électro-pop Photøgraph raconte son parcours en musique. Concert debout d'une heure, dès 5 ans. Source : ville de Cherbourg-en-Cotentin.",
  },
  {
    id: "cherbourg-entranas-el-patio-teatro-2027-01-20",
    scene: "spectacle",
    city: "cherbourg",
    category: "Spectacle",
    title: "Entrañas : El Patio Teatro",
    date: "2027-01-20",
    time: "20:30",
    place: "Le Vox, Cherbourg-en-Cotentin",
    lat: 49.63066, lng: -1.61752,
    price: "10 à 23 €",
    thumb: "",
    description: "Théâtre d'objets sur le corps humain, en espagnol surtitré en français. Trois soirs, du 20 au 22 janvier. Source : Le Trident.",
  },
  {
    id: "cherbourg-entranas-el-patio-teatro-2027-01-21",
    scene: "spectacle",
    city: "cherbourg",
    category: "Spectacle",
    title: "Entrañas : El Patio Teatro",
    date: "2027-01-21",
    time: "19:30",
    place: "Le Vox, Cherbourg-en-Cotentin",
    lat: 49.63066, lng: -1.61752,
    price: "10 à 23 €",
    thumb: "",
    description: "Théâtre d'objets sur le corps humain, en espagnol surtitré en français. Trois soirs, du 20 au 22 janvier. Source : Le Trident.",
  },
  {
    id: "cherbourg-entranas-el-patio-teatro-2027-01-22",
    scene: "spectacle",
    city: "cherbourg",
    category: "Spectacle",
    title: "Entrañas : El Patio Teatro",
    date: "2027-01-22",
    time: "20:30",
    place: "Le Vox, Cherbourg-en-Cotentin",
    lat: 49.63066, lng: -1.61752,
    price: "10 à 23 €",
    thumb: "",
    description: "Théâtre d'objets sur le corps humain, en espagnol surtitré en français. Trois soirs, du 20 au 22 janvier. Source : Le Trident.",
  },
  {
    id: "cherbourg-tendre-colere-2027-01-25",
    scene: "spectacle",
    city: "cherbourg",
    category: "Danse",
    title: "Tendre colère",
    date: "2027-01-25",
    time: "20:30",
    place: "Le Trident, Théâtre à l'italienne, place du Général de Gaulle, 50100 Cherbourg-en-Cotentin",
    lat: 49.637815, lng: -1.62293,
    price: "Dès 8,50 €",
    thumb: "",
    description: "Danse contemporaine de Christian et François Ben Aïm, dès 9 ans. Source : Le Trident.",
  },
  {
    id: "cherbourg-dans-ma-cuisine-un-desert-2027-01-29",
    scene: "spectacle",
    city: "cherbourg",
    category: "Spectacle jeune public",
    title: "Dans ma cuisine, un désert ?",
    date: "2027-01-29",
    time: "19:30",
    place: "Le Trident, Théâtre à l'italienne, place du Général de Gaulle, 50100 Cherbourg-en-Cotentin",
    lat: 49.637815, lng: -1.62293,
    price: "Dès 5 €",
    thumb: "",
    description: "Spectacle de danse jeune public de Christian et François Ben Aïm. Source : Le Trident.",
  },
  {
    id: "cherbourg-le-sentier-des-papillons-2027-02-02",
    scene: "spectacle",
    city: "cherbourg",
    category: "Spectacle jeune public",
    title: "Le Sentier des papillons",
    date: "2027-02-02",
    time: "19:00",
    place: "Espace culturel Buisson, 73 rue Ferdinand Buisson, 50110 Cherbourg-en-Cotentin",
    lat: 49.640108, lng: -1.602964,
    price: "7 €",
    thumb: "",
    description: "Balade musicale en famille avec trois musiciens, dès 4 ans, 45 minutes. Source : ville de Cherbourg-en-Cotentin.",
  },
  {
    id: "cherbourg-les-contes-de-la-fee-quignette-2027-02-03",
    scene: "spectacle",
    city: "cherbourg",
    category: "Spectacle jeune public",
    title: "Les Contes de la fée Quignette",
    date: "2027-02-03",
    time: "15:30",
    place: "Centre social Flora Tristan, 33 rue de Bougainville, 50130 Cherbourg-en-Cotentin",
    lat: 49.640798, lng: -1.645702,
    price: "7 €",
    thumb: "",
    description: "Histoires amérindiennes, des Andes à l'Amazonie, dès 4 ans, 40 minutes. Source : ville de Cherbourg-en-Cotentin.",
  },
  {
    id: "cherbourg-mahabharata-une-histoire-de-la-vio-2027-02-03",
    scene: "spectacle",
    city: "cherbourg",
    category: "Théâtre",
    title: "Mahabharata, une histoire de la violence",
    date: "2027-02-03",
    time: "20:00",
    place: "Le Trident, Théâtre à l'italienne, place du Général de Gaulle, 50100 Cherbourg-en-Cotentin",
    lat: 49.637815, lng: -1.62293,
    price: "Dès 8,50 €",
    thumb: "",
    description: "Pièce de Pauline Bayle, trois soirs du 3 au 5 février. Source : Le Trident.",
  },
  {
    id: "cherbourg-mahabharata-une-histoire-de-la-vio-2027-02-04",
    scene: "spectacle",
    city: "cherbourg",
    category: "Théâtre",
    title: "Mahabharata, une histoire de la violence",
    date: "2027-02-04",
    time: "20:00",
    place: "Le Trident, Théâtre à l'italienne, place du Général de Gaulle, 50100 Cherbourg-en-Cotentin",
    lat: 49.637815, lng: -1.62293,
    price: "Dès 8,50 €",
    thumb: "",
    description: "Pièce de Pauline Bayle, trois soirs du 3 au 5 février. Source : Le Trident.",
  },
  {
    id: "cherbourg-mahabharata-une-histoire-de-la-vio-2027-02-05",
    scene: "spectacle",
    city: "cherbourg",
    category: "Théâtre",
    title: "Mahabharata, une histoire de la violence",
    date: "2027-02-05",
    time: "20:00",
    place: "Le Trident, Théâtre à l'italienne, place du Général de Gaulle, 50100 Cherbourg-en-Cotentin",
    lat: 49.637815, lng: -1.62293,
    price: "Dès 8,50 €",
    thumb: "",
    description: "Pièce de Pauline Bayle, trois soirs du 3 au 5 février. Source : Le Trident.",
  },
  {
    id: "cherbourg-quatuor-agate-2027-02-12",
    scene: "musique",
    city: "cherbourg",
    category: "Musique classique",
    title: "Quatuor Agate",
    date: "2027-02-12",
    time: "20:30",
    place: "Le Trident, Théâtre à l'italienne, place du Général de Gaulle, 50100 Cherbourg-en-Cotentin",
    lat: 49.637815, lng: -1.62293,
    price: "Dès 8,50 €",
    thumb: "",
    description: "Concert du Quatuor Agate au Théâtre à l'italienne. Source : Le Trident.",
  },
  {
    id: "cherbourg-pierre-thevenoux-life-coach-2027-02-17",
    scene: "spectacle",
    city: "cherbourg",
    category: "Humour",
    title: "Pierre Thévenoux : Life Coach",
    date: "2027-02-17",
    time: "20:30",
    place: "Agora, avenue du Thivet, 50120 Cherbourg-en-Cotentin",
    lat: 49.635134, lng: -1.656639,
    price: "21 € ; 17 € réduit",
    thumb: "",
    description: "Un faux coach donne des conseils de vie tout en peinant à réussir la sienne. Dès 14 ans, 1h20. Source : ville de Cherbourg-en-Cotentin.",
  },
  {
    id: "cherbourg-la-fabuleuse-histoire-de-l-opera-c-2027-02-18",
    scene: "spectacle",
    city: "cherbourg",
    category: "Théâtre",
    title: "La fabuleuse histoire de l'Opéra-Comique",
    date: "2027-02-18",
    time: "19:30",
    place: "Le Trident, Théâtre à l'italienne, place du Général de Gaulle, 50100 Cherbourg-en-Cotentin",
    lat: 49.637815, lng: -1.62293,
    price: "Dès 8,50 €",
    thumb: "",
    description: "Spectacle de Léo Cohen-Paperman et Émilien Diard-Detœuf, les 18 et 19 février. Source : Le Trident.",
  },
  {
    id: "cherbourg-la-fabuleuse-histoire-de-l-opera-c-2027-02-19",
    scene: "spectacle",
    city: "cherbourg",
    category: "Théâtre",
    title: "La fabuleuse histoire de l'Opéra-Comique",
    date: "2027-02-19",
    time: "20:30",
    place: "Le Trident, Théâtre à l'italienne, place du Général de Gaulle, 50100 Cherbourg-en-Cotentin",
    lat: 49.637815, lng: -1.62293,
    price: "Dès 8,50 €",
    thumb: "",
    description: "Spectacle de Léo Cohen-Paperman et Émilien Diard-Detœuf, les 18 et 19 février. Source : Le Trident.",
  },
  {
    id: "stlo-soprane-compagnie-l-unijambiste-2027-01-09",
    scene: "spectacle",
    city: "stlo",
    category: "Théâtre",
    title: "Soprane : compagnie L'Unijambiste",
    date: "2027-01-09",
    time: "19:00",
    place: "Théâtre Roger Ferdinand, rue Octave Feuillet, 50000 Saint-Lô",
    lat: 49.114414, lng: -1.090331,
    price: "18 €, réduit 12 €",
    thumb: "",
    description: "La compagnie L'Unijambiste au théâtre de Saint-Lô. Source : agenda culturel de la Manche.",
  },
  {
    id: "stlo-barbara-marie-claude-pietragalla-2027-01-16",
    scene: "spectacle",
    city: "stlo",
    category: "Danse",
    title: "Barbara : Marie-Claude Pietragalla",
    date: "2027-01-16",
    time: "19:00",
    place: "Théâtre Roger Ferdinand, rue Octave Feuillet, 50000 Saint-Lô",
    lat: 49.114414, lng: -1.090331,
    price: "28 €, réduit 18 €",
    thumb: "",
    description: "Spectacle de danse de Marie-Claude Pietragalla autour de Barbara. Source : agenda culturel de la Manche.",
  },
  {
    id: "stlo-le-mystere-du-gant-2027-01-20",
    scene: "spectacle",
    city: "stlo",
    category: "Théâtre",
    title: "Le mystère du gant",
    date: "2027-01-20",
    time: "20:30",
    place: "Théâtre Roger Ferdinand, rue Octave Feuillet, 50000 Saint-Lô",
    lat: 49.114414, lng: -1.090331,
    price: "18 €, réduit 12 €",
    thumb: "",
    description: "Pièce avec Roger Dupré et Léonard Berthet-Rivière. Source : agenda culturel de la Manche.",
  },
  {
    id: "verdun-ghetto-compagnie-dissociee-2027-01-14",
    scene: "spectacle",
    city: "verdun",
    category: "Spectacle",
    title: "Ghetto : compagnie Dissociée",
    date: "2027-01-14",
    time: "20:30",
    place: "Église Jeanne d'Arc, 6 place Georges Guérin, 55100 Verdun",
    lat: 49.160969, lng: 5.371739,
    price: "17 €, réduit 14 €",
    thumb: "",
    description: "Cirque de Marcelo Nunes, 50 minutes, suivi d'une rencontre avec les artistes. Source : programme de Transversales.",
  },
  {
    id: "verdun-salga-la-luna-lassina-2027-01-19",
    scene: "musique",
    city: "verdun",
    category: "Musique",
    title: "Salga la luna : Lassina",
    date: "2027-01-19",
    time: "20:30",
    place: "Centre social Cité Verte, 1 rue Georges Brassens, 55100 Verdun",
    lat: 49.160031, lng: 5.369301,
    price: "15 €, réduit 6 €",
    thumb: "",
    description: "Concert de Salga la luna à la Cité Verte. Source : programme de Transversales.",
  },
  {
    id: "verdun-mathias-levy-chant-song-2027-01-21",
    scene: "musique",
    city: "verdun",
    category: "Jazz",
    title: "Mathias Lévy : Chant Song",
    date: "2027-01-21",
    time: "20:30",
    place: "Église Jeanne d'Arc, 6 place Georges Guérin, 55100 Verdun",
    lat: 49.160969, lng: 5.371739,
    price: "17 €, réduit 14 €",
    thumb: "",
    description: "Mathias Lévy en concert. Source : programme de Transversales.",
  },
  {
    id: "verdun-article-353-du-code-penal-2027-01-28",
    scene: "spectacle",
    city: "verdun",
    category: "Théâtre",
    title: "Article 353 du Code pénal",
    date: "2027-01-28",
    time: "20:30",
    place: "Église Jeanne d'Arc, 6 place Georges Guérin, 55100 Verdun",
    lat: 49.160969, lng: 5.371739,
    price: "17 €, réduit 14 €",
    thumb: "",
    description: "D'après le roman de Tanguy Viel, avec Emmanuel Noblet et Vincent Garanger. Source : programme de Transversales.",
  },
  {
    id: "verdun-voyage-au-bout-de-l-ennui-compagni-2027-02-07",
    scene: "spectacle",
    city: "verdun",
    category: "Danse",
    title: "Voyage au bout de l'ennui : compagnie Lamento",
    date: "2027-02-07",
    time: "15:30",
    place: "Église Jeanne d'Arc, 6 place Georges Guérin, 55100 Verdun",
    lat: 49.160969, lng: 5.371739,
    price: "17 €, réduit 14 €",
    thumb: "",
    description: "Danse de Sylvère Lamotte. Source : programme de Transversales.",
  },
  {
    id: "verdun-au-secours-la-realite-2027-02-11",
    scene: "spectacle",
    city: "verdun",
    category: "Théâtre",
    title: "Au secours la réalité",
    date: "2027-02-11",
    time: "20:30",
    place: "Église Jeanne d'Arc, 6 place Georges Guérin, 55100 Verdun",
    lat: 49.160969, lng: 5.371739,
    price: "17 €, réduit 14 €",
    thumb: "",
    description: "Pièce du Théâtre de la Manufacture, mise en scène par Julia Vidit. Source : programme de Transversales.",
  },
  {
    id: "verdun-una-bestia-romain-dubois-2027-02-18",
    scene: "musique",
    city: "verdun",
    category: "Musique",
    title: "Una Bestia : Romain Dubois",
    date: "2027-02-18",
    time: "20:30",
    place: "Église Jeanne d'Arc, 6 place Georges Guérin, 55100 Verdun",
    lat: 49.160969, lng: 5.371739,
    price: "17 €, réduit 14 €",
    thumb: "",
    description: "Romain Dubois en concert. Source : programme de Transversales.",
  },
  {
    id: "basseterre-l-auditheatre-2027-01-30",
    scene: "spectacle",
    city: "basseterre",
    category: "Spectacle",
    title: "L'Audithéâtre",
    date: "2027-01-30",
    time: "20:00",
    place: "L'Artchipel, boulevard Félix Eboué, 97100 Basse-Terre",
    lat: 15.9944, lng: -61.7275,
    price: "Prix à vérifier",
    thumb: "",
    description: "Soirée à L'Artchipel, salle Anacaona. Source : programme de L'Artchipel sur guadeloupe.net.",
  },
  {
    id: "basseterre-booboo-manta-sortie-de-residence-2027-02-20",
    scene: "spectacle",
    city: "basseterre",
    category: "Spectacle",
    title: "Booboo Manta : sortie de résidence",
    date: "2027-02-20",
    time: "18:00",
    place: "L'Artchipel, boulevard Félix Eboué, 97100 Basse-Terre",
    lat: 15.9944, lng: -61.7275,
    price: "Prix à vérifier",
    thumb: "",
    description: "Sortie de résidence à L'Artchipel, salle Jenny Alpha. Source : programme de L'Artchipel sur guadeloupe.net.",
  },
  {
    id: "basseterre-les-noctambules-2027-02-26",
    scene: "spectacle",
    city: "basseterre",
    category: "Spectacle",
    title: "Les Noctambules",
    date: "2027-02-26",
    time: "20:00",
    place: "L'Artchipel, boulevard Félix Eboué, 97100 Basse-Terre",
    lat: 15.9944, lng: -61.7275,
    price: "Prix à vérifier",
    thumb: "",
    description: "Séance à confirmer par L'Artchipel, vérifier avant de venir. Celle du 27 février est annoncée. Source : programme de L'Artchipel sur guadeloupe.net.",
  },
  {
    id: "basseterre-les-noctambules-2027-02-27",
    scene: "spectacle",
    city: "basseterre",
    category: "Spectacle",
    title: "Les Noctambules",
    date: "2027-02-27",
    time: "20:00",
    place: "L'Artchipel, boulevard Félix Eboué, 97100 Basse-Terre",
    lat: 15.9944, lng: -61.7275,
    price: "Prix à vérifier",
    thumb: "",
    description: "Théâtre, salle Anacaona. Source : programme de L'Artchipel sur guadeloupe.net.",
  },
  {
    id: "stdenisreunion-kabary-sur-les-routes-du-maloya-2027-02-06",
    scene: "musique",
    city: "stdenisreunion",
    category: "Musique",
    title: "Kabary, sur les routes du maloya",
    date: "2027-02-06",
    time: "20:00",
    place: "Cité des Arts, Le Fanal, 23 rue Léopold Rambaud, 97490 Saint-Denis (La Réunion)",
    lat: -20.885389, lng: 55.46901,
    price: "Dès 14 €",
    thumb: "",
    description: "Soirée maloya avec Danyèl Waro et Remanindry. Source : MonTicket.",
  },
  {
    id: "stdenisreunion-pop-kabar-tine-poppy-2027-02-12",
    scene: "musique",
    city: "stdenisreunion",
    category: "Musique",
    title: "Pop Kabar : Tine Poppy",
    date: "2027-02-12",
    time: "20:00",
    place: "Cité des Arts, Le Fanal, 23 rue Léopold Rambaud, 97490 Saint-Denis (La Réunion)",
    lat: -20.885389, lng: 55.46901,
    price: "Dès 14 €",
    thumb: "",
    description: "Tine Poppy en concert à la Cité des Arts. Source : MonTicket.",
  },
  // ===== Cayenne et Mayotte — 23 déc. 2026 (14 dates, villes vides, absentes des robots) =====
  {
    id: "cayenne-zouk-fire-2026-12-26",
    scene: "village",
    city: "cayenne",
    category: "Soirée",
    title: "Zouk & Fire",
    date: "2026-12-26",
    time: "22:00",
    place: "Moonlight, 464 Chemin Grant, 97300 Cayenne",
    lat: 4.925248, lng: -52.311583,
    price: "Dès 10 €",
    thumb: "",
    description: "Soirée zouk au Moonlight, de 22h à 5h, avec Bryan et Xaxou. Source : Yanaways, d'après Bizouk.",
  },
  {
    id: "cayenne-new-step-in-white-2026-12-31",
    scene: "village",
    city: "cayenne",
    category: "Soirée",
    title: "New Step In White : soirée du 31 décembre",
    date: "2026-12-31",
    time: "22:00",
    place: "Moonlight, 464 Chemin Grant, 97300 Cayenne",
    lat: 4.925248, lng: -52.311583,
    price: "Dès 10,99 €",
    thumb: "",
    description: "Soirée du 31 décembre au Moonlight, zouk et dancehall, de 22h à 5h, avec Deep, Landy et Travis. Source : Yanaways, d'après Bizouk.",
  },
  {
    id: "cayenne-elysium-2026-12-31",
    scene: "village",
    city: "cayenne",
    category: "Soirée",
    title: "Elysium : soirée du 31 décembre",
    date: "2026-12-31",
    time: "21:00",
    place: "Le Château Restaurant & Bar, 44 Rue Raoul Tanon de Pelissier, 97300 Cayenne",
    lat: 4.904943, lng: -52.325355,
    price: "Dès 25,99 €",
    thumb: "",
    description: "Soirée du 31 décembre au Château, de 21h à 5h, avec Pixou, Xaxou, Wall-Ice, Bryan et Helpy. Source : Yanaways, d'après Bizouk.",
  },
  {
    id: "cayenne-obsession-2027-01-01",
    scene: "village",
    city: "cayenne",
    category: "Soirée",
    title: "Obsession, chapitre II",
    date: "2027-01-01",
    time: "22:00",
    place: "Moonlight, 464 Chemin Grant, 97300 Cayenne",
    lat: 4.925248, lng: -52.311583,
    price: "Dès 15,99 €",
    thumb: "",
    description: "Première soirée de l'année au Moonlight, de 22h à 5h, avec PHK, Lil Vin et Helpy. Tenue blanche demandée. Source : Yanaways, d'après Bizouk.",
  },
  {
    id: "cayenne-la-premiere-mecenes-2027-01-06",
    scene: "musique",
    city: "cayenne",
    category: "Musique",
    title: "Les Mécènes : La Première, Number One",
    date: "2027-01-06",
    time: "20:30",
    place: "Casino Groupe Cogit, 140 Chemin Sadecki, 97300 Cayenne",
    lat: 4.945297, lng: -52.309067,
    price: "Dès 20,99 €",
    thumb: "",
    description: "Le groupe Les Mécènes présente en concert son nouvel album, Mécènes Number One, et fête ses 50 ans. De 20h30 à 2h. Source : Yanaways, d'après Bizouk.",
  },
  {
    id: "cayenne-banda-jankler-2027-01-07",
    scene: "musique",
    city: "cayenne",
    category: "Musique",
    title: "La Banda Jankler Chez Nana",
    date: "2027-01-07",
    time: "20:00",
    place: "Chez Nana, 35 rue du 14 et 22 juin 1962, 97300 Cayenne",
    lat: 4.934239, lng: -52.326997,
    price: "Dès 15 €",
    thumb: "",
    description: "Le groupe La Banda Jankler anime les jeudis du carnaval Chez Nana, de 20h à minuit, du 7 janvier au 4 février 2027. Source : Yanaways, d'après Sabouj.",
  },
  {
    id: "cayenne-banda-jankler-2027-01-14",
    scene: "musique",
    city: "cayenne",
    category: "Musique",
    title: "La Banda Jankler Chez Nana",
    date: "2027-01-14",
    time: "20:00",
    place: "Chez Nana, 35 rue du 14 et 22 juin 1962, 97300 Cayenne",
    lat: 4.934239, lng: -52.326997,
    price: "Dès 15 €",
    thumb: "",
    description: "Le groupe La Banda Jankler anime les jeudis du carnaval Chez Nana, de 20h à minuit, du 7 janvier au 4 février 2027. Source : Yanaways, d'après Sabouj.",
  },
  {
    id: "cayenne-fary-friends-2027-01-16",
    scene: "spectacle",
    city: "cayenne",
    category: "Spectacles",
    title: "Fary & Friends : l'humour aux éclats",
    date: "2027-01-16",
    time: "20:00",
    place: "Zéphir, Route de Montabo, 97300 Cayenne",
    lat: 4.938379, lng: -52.300226,
    price: "Dès 51,75 €",
    thumb: "",
    description: "Plateau d'humour avec Fary, Jean-Jean et Paul Dechavanne, de 20h à 21h30. Source : Yanaways, d'après Bizouk.",
  },
  {
    id: "cayenne-banda-jankler-2027-01-21",
    scene: "musique",
    city: "cayenne",
    category: "Musique",
    title: "La Banda Jankler Chez Nana",
    date: "2027-01-21",
    time: "20:00",
    place: "Chez Nana, 35 rue du 14 et 22 juin 1962, 97300 Cayenne",
    lat: 4.934239, lng: -52.326997,
    price: "Dès 15 €",
    thumb: "",
    description: "Le groupe La Banda Jankler anime les jeudis du carnaval Chez Nana, de 20h à minuit, du 7 janvier au 4 février 2027. Source : Yanaways, d'après Sabouj.",
  },
  {
    id: "cayenne-banda-jankler-2027-01-28",
    scene: "musique",
    city: "cayenne",
    category: "Musique",
    title: "La Banda Jankler Chez Nana",
    date: "2027-01-28",
    time: "20:00",
    place: "Chez Nana, 35 rue du 14 et 22 juin 1962, 97300 Cayenne",
    lat: 4.934239, lng: -52.326997,
    price: "Dès 15 €",
    thumb: "",
    description: "Le groupe La Banda Jankler anime les jeudis du carnaval Chez Nana, de 20h à minuit, du 7 janvier au 4 février 2027. Source : Yanaways, d'après Sabouj.",
  },
  {
    id: "cayenne-willem-2027-01-23",
    scene: "spectacle",
    city: "cayenne",
    category: "Spectacles",
    title: "Willem Fait Le Comique",
    date: "2027-01-23",
    time: "20:00",
    place: "Zéphir, Route de Montabo, 97300 Cayenne",
    lat: 4.938379, lng: -52.300226,
    price: "Dès 36,23 €",
    thumb: "",
    description: "L'humoriste Willem revient à Cayenne avec son spectacle, de 20h à 22h. Source : Yanaways, d'après Bizouk.",
  },
  // ===== La Réunion, février 2027 (billetteries officielles, absentes des robots) =====
  {
    id: "stdenisreunion-kabary-waro-remanindry-2027-02-10",
    scene: "musique",
    city: "stdenisreunion",
    category: "Musique",
    title: "Kabary : Danyèl Waro et Remanindry",
    date: "2027-02-10",
    time: "19:00",
    place: "Léspas culturel Leconte de Lisle, 5 rue Eugène Dayot, 97460 Saint-Paul",
    lat: -21.0072, lng: 55.272668,
    price: "13 € en prévente, réduit 11 €, guichet 16 €",
    thumb: "",
    description: "Danyèl Waro et Remanindry, patriarche antandroy, partagent la scène : huit musiciens entre maloya et chants du sud de Madagascar. Source : Monticket.",
  },
  {
    id: "stdenisreunion-kabary-waro-remanindry-2027-02-12",
    scene: "musique",
    city: "stdenisreunion",
    category: "Musique",
    title: "Kabary : Danyèl Waro et Remanindry",
    date: "2027-02-12",
    time: "19:30",
    place: "Théâtre Luc Donat, 20 rue Victor le Vigoureux, 97430 Le Tampon",
    lat: -21.280149, lng: 55.520279,
    price: "10 €",
    thumb: "",
    description: "Danyèl Waro et Remanindry, patriarche antandroy, partagent la scène : huit musiciens entre maloya et chants du sud de Madagascar. Source : Monticket.",
  },
  {
    id: "stdenisreunion-kabary-waro-remanindry-2027-02-13",
    scene: "musique",
    city: "stdenisreunion",
    category: "Musique",
    title: "Kabary : Danyèl Waro et Remanindry",
    date: "2027-02-13",
    time: "19:00",
    place: "Salle Gramoun Lélé, conservatoire, 97470 Saint-Benoît",
    lat: -21.048214, lng: 55.715827,
    price: "15 €",
    thumb: "",
    description: "Danyèl Waro et Remanindry, patriarche antandroy, partagent la scène : huit musiciens entre maloya et chants du sud de Madagascar. Source : Monticket.",
  },
  {
    id: "stdenisreunion-petits-chanteurs-croix-de-bois-2027-02-10",
    scene: "musique",
    city: "stdenisreunion",
    category: "Musique classique",
    title: "Les Petits Chanteurs à la Croix de Bois",
    date: "2027-02-10",
    time: "19:30",
    place: "Église de la Trinité, 97400 Saint-Denis",
    lat: -20.894868, lng: 55.467217,
    price: "23 €, de 3 à 18 ans 8 €",
    thumb: "",
    description: "Le célèbre chœur de garçons en tournée à La Réunion. Placement libre. Source : Monticket.",
  },
  {
    id: "stdenisreunion-petits-chanteurs-croix-de-bois-2027-02-11",
    scene: "musique",
    city: "stdenisreunion",
    category: "Musique classique",
    title: "Les Petits Chanteurs à la Croix de Bois",
    date: "2027-02-11",
    time: "19:30",
    place: "Église Saint-Jean-Baptiste, 97412 Bras-Panon",
    lat: -20.994949, lng: 55.675513,
    price: "23 €, de 3 à 18 ans 8 €",
    thumb: "",
    description: "Le célèbre chœur de garçons en tournée à La Réunion. Placement libre. Source : Monticket.",
  },
  {
    id: "stdenisreunion-petits-chanteurs-croix-de-bois-2027-02-12",
    scene: "musique",
    city: "stdenisreunion",
    category: "Musique classique",
    title: "Les Petits Chanteurs à la Croix de Bois",
    date: "2027-02-12",
    time: "19:30",
    place: "Église Sainte-Rose-de-Lima, 97439 Sainte-Rose",
    lat: -21.127584, lng: 55.791911,
    price: "23 €, de 3 à 18 ans 8 €",
    thumb: "",
    description: "Le célèbre chœur de garçons en tournée à La Réunion. Placement libre. Source : Monticket.",
  },
  {
    id: "stdenisreunion-petits-chanteurs-croix-de-bois-2027-02-13",
    scene: "musique",
    city: "stdenisreunion",
    category: "Musique classique",
    title: "Les Petits Chanteurs à la Croix de Bois",
    date: "2027-02-13",
    time: "19:30",
    place: "Église Saint-François-de-Sales, 97430 Le Tampon",
    lat: -21.281887, lng: 55.519491,
    price: "23 €, de 3 à 18 ans 8 €",
    thumb: "",
    description: "Le célèbre chœur de garçons en tournée à La Réunion. Placement libre. Source : Monticket.",
  },
  {
    id: "stdenisreunion-petits-chanteurs-croix-de-bois-2027-02-14",
    scene: "musique",
    city: "stdenisreunion",
    category: "Musique classique",
    title: "Les Petits Chanteurs à la Croix de Bois",
    date: "2027-02-14",
    time: "17:30",
    place: "Église Saint-Augustin, Ravine des Cabris, 97410 Saint-Pierre",
    lat: -21.286419, lng: 55.46986,
    price: "23 €, de 3 à 18 ans 8 €",
    thumb: "",
    description: "Le célèbre chœur de garçons en tournée à La Réunion. Placement libre. Source : Monticket.",
  },
  {
    id: "stdenisreunion-petits-chanteurs-croix-de-bois-2027-02-17",
    scene: "musique",
    city: "stdenisreunion",
    category: "Musique classique",
    title: "Les Petits Chanteurs à la Croix de Bois",
    date: "2027-02-17",
    time: "19:30",
    place: "Église Notre-Dame-de-la-Salette, 97436 Saint-Leu",
    lat: -21.167073, lng: 55.288217,
    price: "23 €, de 3 à 18 ans 8 €",
    thumb: "",
    description: "Le célèbre chœur de garçons en tournée à La Réunion. Placement libre. Source : Monticket.",
  },
  {
    id: "stdenisreunion-petits-chanteurs-croix-de-bois-2027-02-19",
    scene: "musique",
    city: "stdenisreunion",
    category: "Musique classique",
    title: "Les Petits Chanteurs à la Croix de Bois",
    date: "2027-02-19",
    time: "19:30",
    place: "Église de la Conversion, 97460 Saint-Paul",
    lat: -21.014051, lng: 55.270715,
    price: "23 €, de 3 à 18 ans 8 €",
    thumb: "",
    description: "Le célèbre chœur de garçons en tournée à La Réunion. Placement libre. Source : Monticket.",
  },
  {
    id: "stdenisreunion-petits-chanteurs-croix-de-bois-2027-02-20",
    scene: "musique",
    city: "stdenisreunion",
    category: "Musique classique",
    title: "Les Petits Chanteurs à la Croix de Bois",
    date: "2027-02-20",
    time: "19:30",
    place: "Église Sainte-Thérèse-d'Avila, 97419 La Possession",
    lat: -20.952005, lng: 55.340631,
    price: "23 €, de 3 à 18 ans 8 €",
    thumb: "",
    description: "Le célèbre chœur de garçons en tournée à La Réunion. Placement libre. Source : Monticket.",
  },
  {
    id: "stdenisreunion-petits-chanteurs-croix-de-bois-2027-02-21",
    scene: "musique",
    city: "stdenisreunion",
    category: "Musique classique",
    title: "Les Petits Chanteurs à la Croix de Bois",
    date: "2027-02-21",
    time: "17:30",
    place: "Église de la Trinité, 97400 Saint-Denis",
    lat: -20.894868, lng: 55.467217,
    price: "23 €, de 3 à 18 ans 8 €",
    thumb: "",
    description: "Le célèbre chœur de garçons en tournée à La Réunion. Placement libre. Source : Monticket.",
  },
  {
    id: "stdenisreunion-willem-fait-le-comique-2027-02-13",
    scene: "spectacle",
    city: "stdenisreunion",
    category: "Humour",
    title: "Willem fait le comique",
    date: "2027-02-13",
    time: "20:00",
    place: "Auditorium du musée Stella Matutina, 97436 Saint-Leu",
    lat: -21.202588, lng: 55.295082,
    price: "Dès 35 €",
    thumb: "",
    description: "L'humoriste raconte sa vie et les contradictions du quotidien. Déconseillé aux moins de 14 ans. Source : Monticket.",
  },
  {
    id: "stdenisreunion-christophe-mae-2027-02-20",
    scene: "musique",
    city: "stdenisreunion",
    category: "Musique",
    title: "Christophe Maé",
    date: "2027-02-20",
    time: "20:00",
    place: "Petit Stade de l'Est, 97490 Saint-Denis",
    lat: -20.89503, lng: 55.50148,
    price: "De 42 € à 73,50 €",
    thumb: "",
    description: "Le chanteur est en concert à Saint-Denis, environ deux heures. Dernières places annoncées. Source : Monticket.",
  },
  {
    id: "stdenisreunion-anne-roumanoff-2027-02-22",
    scene: "spectacle",
    city: "stdenisreunion",
    category: "Humour",
    title: "Anne Roumanoff : L'âge libre",
    date: "2027-02-22",
    time: "20:00",
    place: "Théâtre Luc Donat, 20 rue Victor le Vigoureux, 97430 Le Tampon",
    lat: -21.280149, lng: 55.520279,
    price: "46,50 €",
    thumb: "",
    description: "Le nouveau spectacle d'humour d'Anne Roumanoff, pendant le Réunion Comedy Fest. Source : Théâtre Luc Donat.",
  },
  {
    id: "stdenisreunion-troupe-jamel-comedy-club-2027-02-26",
    scene: "spectacle",
    city: "stdenisreunion",
    category: "Humour",
    title: "La troupe du Jamel Comedy Club",
    date: "2027-02-26",
    time: "20:00",
    place: "Théâtre Luc Donat, 20 rue Victor le Vigoureux, 97430 Le Tampon",
    lat: -21.280149, lng: 55.520279,
    price: "46,50 €",
    thumb: "",
    description: "Une soirée de stand-up pendant le Réunion Comedy Fest. Source : Monticket.",
  },
  {
    id: "stdenisreunion-apolonia-koudzok-2027-02-26",
    scene: "musique",
    city: "stdenisreunion",
    category: "Musique",
    title: "Apolonia : 35 ans de séga",
    date: "2027-02-26",
    time: "20:00",
    place: "Espace culturel Guy Agénor, rue de la République, 97431 La Plaine-des-Palmistes",
    lat: -21.135338, lng: 55.626434,
    price: "Dès 12 €",
    thumb: "",
    description: "Le groupe fête ses 35 ans avec le spectacle Koudzok. Source : Monticket.",
  },
  {
    id: "stdenisreunion-kali-cine-concert-2027-02-26",
    scene: "musique",
    city: "stdenisreunion",
    category: "Musique",
    title: "Kali : ciné-concert",
    date: "2027-02-26",
    time: "19:00",
    place: "Léspas culturel Leconte de Lisle, 5 rue Eugène Dayot, 97460 Saint-Paul",
    lat: -21.0072, lng: 55.272668,
    price: "3,50 €",
    thumb: "",
    description: "Quarante minutes de musique et d'images entre Lituanie, La Réunion et Inde. Source : Monticket.",
  },
  // ===== Outre-mer et Ramatuelle, janvier 2027 (sites des organisateurs et billetteries, absentes des robots) =====
  {
    id: "stdenisreunion-miel-vert-2027-01-08",
    scene: "festival",
    city: "stdenisreunion",
    category: "Festival",
    title: "Miel Vert 2027",
    date: "2027-01-08",
    dateDebut: "2027-01-08", dateFin: "2027-01-17", jours: [0, 1, 2, 3, 4, 5, 6], horaires: { debut: "09:00", fin: "22:30" },
    time: "09:00",
    place: "Site de Miel Vert, 23e km, 97418 La Plaine des Cafres",
    lat: -21.224642, lng: 55.552283,
    price: "5 € maximum le soir, gratuit le lundi 11 janvier",
    thumb: "",
    description: "La grande fête agricole du Tampon, 43e édition : animaux de la ferme, producteurs, animations de rue et concerts le soir, tous les jours de 9h à 22h30. Journée des enfants le mercredi 13, week-end du chien les 16 et 17 janvier. Le programme détaillé des soirées est à vérifier auprès de la ville. Source : ville du Tampon.",
  },
  {
    id: "stdenisreunion-festi-saint-paul-2027-01-08",
    scene: "festival",
    city: "stdenisreunion",
    category: "Festival",
    title: "Festi' Saint-Paul 2027",
    date: "2027-01-08",
    dateDebut: "2027-01-08", dateFin: "2027-01-17", jours: [0, 1, 2, 3, 4, 5, 6], horaires: { debut: "13:00", fin: "23:59" },
    time: "13:00",
    place: "Parc Expobat, 97460 Saint-Paul",
    lat: -20.982948, lng: 55.291309,
    price: "6 € en prévente, gratuit de 13h à 14h",
    thumb: "",
    description: "Dix jours de manèges, de spectacles pour enfants et de concerts, tous les jours de 13h à minuit. Comédie musicale pour les enfants chaque soir à 18h. Sur place, l'entrée se paie en espèces. Source : Monticket.",
  },
  {
    id: "stdenisreunion-grand-bal-2e-3e-jeunesse-2027-01-10",
    scene: "festif",
    city: "stdenisreunion",
    category: "Danse",
    title: "Grand bal de la 2e et 3e jeunesse",
    date: "2027-01-10",
    time: "08:30",
    place: "Parc Expobat, 97460 Saint-Paul",
    lat: -20.982948, lng: 55.291309,
    price: "6 € en prévente",
    thumb: "",
    description: "Une journée de danse pour les seniors pendant Festi' Saint-Paul, avec l'orchestre Tropikadance, de 8h30 à 17h. Source : Monticket.",
  },
  {
    id: "stdenisreunion-nuit-de-la-street-2027-01-15",
    scene: "musique",
    city: "stdenisreunion",
    category: "Musique",
    title: "La Nuit de la Street",
    date: "2027-01-15",
    time: "19:00",
    place: "Parc Expobat, 97460 Saint-Paul",
    lat: -20.982948, lng: 55.291309,
    price: "6 € en prévente",
    thumb: "",
    description: "Soirée rap pendant Festi' Saint-Paul, avec treize artistes de l'île dont K-Rim, TLK et Saiyan, et DJ Sebb aux platines. Source : Monticket.",
  },
  {
    id: "stdenisreunion-bout-show-2027-01-17",
    scene: "spectacle",
    city: "stdenisreunion",
    category: "Spectacle jeune public",
    title: "Le Bout'Show : compagnie Zag Zag Zag",
    date: "2027-01-17",
    time: "15:00",
    place: "Cité du Volcan, RN3, Bourg-Murat, 97418 La Plaine des Cafres",
    lat: -21.202859, lng: 55.574419,
    price: "10 €, 14 € avec la visite du musée",
    thumb: "",
    description: "Spectacle de clown de 40 minutes pour les enfants de 2 à 6 ans. Source : Monticket.",
  },
  {
    id: "stdenisreunion-kafouyaz-2027-01-22",
    scene: "spectacle",
    city: "stdenisreunion",
    category: "Spectacle jeune public",
    title: "Kafouyaz : compagnie Ola Kala",
    date: "2027-01-22",
    time: "14:00",
    place: "Quartier Araucarias, 41 boulevard Michel Debré, 97430 Le Tampon",
    lat: -21.267004, lng: 55.516995,
    price: "Gratuit",
    thumb: "",
    description: "Duo de cirque en plein air, 50 minutes, dès 2 ans. Entrée libre. Source : Théâtre Luc Donat.",
  },
  {
    id: "stdenisreunion-kafouyaz-2027-01-29",
    scene: "spectacle",
    city: "stdenisreunion",
    category: "Spectacle jeune public",
    title: "Kafouyaz : compagnie Ola Kala",
    date: "2027-01-29",
    time: "14:00",
    place: "Quartier La Chatoire, 2 rue d'Autriche, 97430 Le Tampon",
    lat: -21.277433, lng: 55.505388,
    price: "Gratuit",
    thumb: "",
    description: "Duo de cirque en plein air, 50 minutes, dès 2 ans. Entrée libre. Source : Théâtre Luc Donat.",
  },
  {
    id: "stdenisreunion-il-etait-une-fois-madore-2027-01-30",
    scene: "spectacle",
    city: "stdenisreunion",
    category: "Spectacle",
    title: "Il était une fois Madoré",
    date: "2027-01-30",
    time: "20:00",
    place: "Salle Gramoun Lélé, conservatoire, 97470 Saint-Benoît",
    lat: -21.048214, lng: 55.715827,
    price: "20 €",
    thumb: "",
    description: "Nicole Dambreville rend hommage à Henri Madoré, dernier chanteur de rue réunionnais. Huitième édition du Bourbon All Stars. Source : Monticket.",
  },
  {
    id: "stdenisreunion-ballet-jazz-art-45-ans-2027-02-05",
    scene: "spectacle",
    city: "stdenisreunion",
    category: "Danse",
    title: "Ballet Jazz Art : 45 ans de danse et de passion",
    date: "2027-02-05",
    time: "20:00",
    place: "Centre Ismaël Aboudou, 8 rue de la Fraternité, 97490 Sainte-Clotilde",
    lat: -20.901695, lng: 55.500787,
    price: "28 €, réduit 18 €, enfant 15 €",
    thumb: "",
    description: "L'école de danse de Sainte-Clotilde fête ses 45 ans sur scène. Placement libre, dès 3 ans. Source : Monticket.",
  },
  {
    id: "stdenisreunion-ballet-jazz-art-45-ans-2027-02-06",
    scene: "spectacle",
    city: "stdenisreunion",
    category: "Danse",
    title: "Ballet Jazz Art : 45 ans de danse et de passion",
    date: "2027-02-06",
    time: "20:00",
    place: "Centre Ismaël Aboudou, 8 rue de la Fraternité, 97490 Sainte-Clotilde",
    lat: -20.901695, lng: 55.500787,
    price: "28 €, réduit 18 €, enfant 15 €",
    thumb: "",
    description: "L'école de danse de Sainte-Clotilde fête ses 45 ans sur scène. Placement libre, dès 3 ans. Source : Monticket.",
  },
  {
    id: "stdenisreunion-ballet-jazz-art-45-ans-2027-02-07",
    scene: "spectacle",
    city: "stdenisreunion",
    category: "Danse",
    title: "Ballet Jazz Art : 45 ans de danse et de passion",
    date: "2027-02-07",
    time: "17:00",
    place: "Centre Ismaël Aboudou, 8 rue de la Fraternité, 97490 Sainte-Clotilde",
    lat: -20.901695, lng: 55.500787,
    price: "28 €, réduit 18 €, enfant 15 €",
    thumb: "",
    description: "L'école de danse de Sainte-Clotilde fête ses 45 ans sur scène. Placement libre, dès 3 ans. Source : Monticket.",
  },
  {
    id: "stdenisreunion-ballet-jazz-art-45-ans-2027-02-10",
    scene: "spectacle",
    city: "stdenisreunion",
    category: "Danse",
    title: "Ballet Jazz Art : 45 ans de danse et de passion",
    date: "2027-02-10",
    time: "20:00",
    place: "Centre Ismaël Aboudou, 8 rue de la Fraternité, 97490 Sainte-Clotilde",
    lat: -20.901695, lng: 55.500787,
    price: "28 €, réduit 18 €, enfant 15 €",
    thumb: "",
    description: "L'école de danse de Sainte-Clotilde fête ses 45 ans sur scène. Placement libre, dès 3 ans. Source : Monticket.",
  },
  {
    id: "stdenisreunion-femmes-cent-cibles-2027-02-07",
    scene: "spectacle",
    city: "stdenisreunion",
    category: "Spectacle",
    title: "Les Femmes Cent Cibles : Johny Guichard",
    date: "2027-02-07",
    time: "15:00",
    place: "Cité du Volcan, RN3, Bourg-Murat, 97418 La Plaine des Cafres",
    lat: -21.202859, lng: 55.574419,
    price: "19 €, 22 € avec la visite du musée",
    thumb: "",
    description: "Spectacle d'environ 1h15, placement libre. Source : Monticket.",
  },
  {
    id: "fortdefrance-capit-all-show-2027-01-09",
    scene: "festif",
    city: "fortdefrance",
    category: "Festival",
    title: "Capit All Show : parade de nuit du Robert",
    date: "2027-01-09",
    time: "19:00",
    place: "Centre-ville, 97231 Le Robert",
    lat: 14.677633, lng: -60.939161,
    price: "Gratuit",
    thumb: "",
    description: "Les groupes de carnaval défilent de nuit dans le centre-ville, de 19h à 22h. Source : Carnaval Martinique.",
  },
  {
    id: "fortdefrance-parade-sainte-anne-2027-01-16",
    scene: "festif",
    city: "fortdefrance",
    category: "Festival",
    title: "Parade de Sainte-Anne",
    date: "2027-01-16",
    time: "15:00",
    place: "Centre-ville, 97227 Sainte-Anne",
    lat: 14.435011, lng: -60.881205,
    price: "Gratuit",
    thumb: "",
    description: "Les groupes de carnaval défilent dans le centre-ville, de 15h à 18h. Source : Carnaval Martinique.",
  },
  {
    id: "fortdefrance-karavel-parade-2027-01-17",
    scene: "festif",
    city: "fortdefrance",
    category: "Festival",
    title: "Karavel Parade de La Trinité",
    date: "2027-01-17",
    time: "15:00",
    place: "Centre-ville, 97220 La Trinité",
    lat: 14.738629, lng: -60.963159,
    price: "Gratuit",
    thumb: "",
    description: "Les groupes à pied défilent dans les rues de la ville, de 15h à 18h. Lieu de départ à vérifier. Source : Carnaval Martinique.",
  },
  {
    id: "fortdefrance-soley-sud-show-2027-01-23",
    scene: "festif",
    city: "fortdefrance",
    category: "Festival",
    title: "Carnival Soley Sud Show by Night",
    date: "2027-01-23",
    time: "20:00",
    place: "Centre-ville, 97211 Rivière-Pilote",
    lat: 14.486676, lng: -60.903311,
    price: "Gratuit",
    thumb: "",
    description: "Parade de nuit du carnaval dans le centre-ville, de 20h à 22h. Source : Carnaval Martinique.",
  },
  {
    id: "fortdefrance-parade-du-marin-2027-01-24",
    scene: "festif",
    city: "fortdefrance",
    category: "Festival",
    title: "Parade du Marin",
    date: "2027-01-24",
    time: "15:00",
    place: "Centre-ville, 97290 Le Marin",
    lat: 14.471358, lng: -60.870666,
    price: "Gratuit",
    thumb: "",
    description: "Les groupes de carnaval défilent dans le centre-ville, de 15h à 18h. Source : Carnaval Martinique.",
  },
  {
    id: "fortdefrance-noctan-vibes-parade-2027-01-29",
    scene: "festif",
    city: "fortdefrance",
    category: "Festival",
    title: "Noctan Vibes Parade du Vauclin",
    date: "2027-01-29",
    time: "19:30",
    place: "Centre-ville, 97280 Le Vauclin",
    lat: 14.545072, lng: -60.840045,
    price: "Gratuit",
    thumb: "",
    description: "Parade de nuit du carnaval dans le centre-ville, de 19h30 à 22h. Source : Carnaval Martinique.",
  },
  {
    id: "fortdefrance-tikadans-kreol-2027-01-30",
    scene: "festif",
    city: "fortdefrance",
    category: "Festival",
    title: "Tour de chauffe de TiKadans Kreol",
    date: "2027-01-30",
    time: "16:00",
    place: "Lotissement Place d'Armes, 97232 Le Lamentin",
    lat: 14.616934, lng: -60.991604,
    price: "Gratuit",
    thumb: "",
    description: "Le groupe de carnaval défile dans le quartier, de 16h à 18h30. Source : Carnaval Martinique.",
  },
  {
    id: "fortdefrance-grande-parade-lorrain-2027-01-31",
    scene: "festif",
    city: "fortdefrance",
    category: "Festival",
    title: "La Grande Parade du Lorrain",
    date: "2027-01-31",
    time: "14:00",
    place: "Centre-ville, 97214 Le Lorrain",
    lat: 14.832729, lng: -61.055638,
    price: "Gratuit",
    thumb: "",
    description: "Les groupes de carnaval du nord défilent dans le centre-ville, de 14h à 18h. Source : Carnaval Martinique.",
  },
  {
    id: "basseterre-edgar-yves-vigilance-2027-01-05",
    scene: "spectacle",
    city: "basseterre",
    category: "Humour",
    title: "Edgar-Yves : Vigilance",
    date: "2027-01-05",
    time: "20:00",
    place: "Palais des Sports du Gosier, 97190 Le Gosier",
    lat: 16.219417, lng: -61.520085,
    price: "Dès 46,58 €",
    thumb: "",
    description: "L'humoriste est de passage en Guadeloupe. Ouverture des portes à 18h30. Source : Bizouk.",
  },
  {
    id: "basseterre-masanblaj-2027-01-10",
    scene: "festif",
    city: "basseterre",
    category: "Festival",
    title: "Masanblaj : parade de Sainte-Anne",
    date: "2027-01-10",
    time: "15:00",
    place: "Centre-ville, 97180 Sainte-Anne",
    lat: 16.22546, lng: -61.385962,
    price: "Gratuit",
    thumb: "",
    description: "Parade du carnaval de Guadeloupe à Sainte-Anne. Départ et parcours à vérifier auprès de la ville. Source : agenda culturel de Guadeloupe.",
  },
  {
    id: "basseterre-mario-canonge-trio-2027-01-22",
    scene: "musique",
    city: "basseterre",
    category: "Musique",
    title: "Mario Canonge Trio : Caldeira",
    date: "2027-01-22",
    time: "20:00",
    place: "Ciné-Théâtre, cité Jean Jaurès, 97129 Lamentin",
    lat: 16.2714, lng: -61.6369,
    price: "25 €",
    thumb: "",
    description: "Le pianiste Mario Canonge joue avec Michel Alibo à la basse et Arnaud Dolmen à la batterie. Source : Bizouk.",
  },
  {
    id: "cayenne-miremonde-concert-silencieux-2027-01-08",
    scene: "musique",
    city: "cayenne",
    category: "Musique",
    title: "Miremonde : concert silencieux",
    date: "2027-01-08",
    time: "19:30",
    place: "Espace Pluri'Ailes, avenue Saint-Ange Méthon, 97354 Rémire-Montjoly",
    lat: 4.912367, lng: -52.278793,
    price: "25 €, moins de 16 ans 10 €",
    thumb: "",
    description: "La chanteuse Miremonde avec Aymerick Létard au piano, et Chris Combette parmi les invités. Source : Bizouk.",
  },
  {
    id: "cayenne-defile-prince-armire-2027-01-23",
    scene: "festif",
    city: "cayenne",
    category: "Festival",
    title: "Défilé du Prince Armire",
    date: "2027-01-23",
    time: "17:00",
    place: "Gymnase du collège Auguste-Dédé, 97354 Rémire-Montjoly",
    lat: 4.907328, lng: -52.280113,
    price: "Prix à vérifier",
    thumb: "",
    description: "Défilé de carnaval sur le thème « An tan lontan ». Départ à 17h du gymnase du collège, jusqu'à 21h. Source : France-Guyane.",
  },
  {
    id: "cayenne-jiji-dans-ma-tete-2027-01-30",
    scene: "spectacle",
    city: "cayenne",
    category: "Humour",
    title: "JiJi : Dans ma tête",
    date: "2027-01-30",
    time: "20:00",
    place: "Espace culturel Joseph Ho-Ten-You, rue du Vieux Chemin, 97354 Rémire-Montjoly",
    lat: 4.911465, lng: -52.275537,
    price: "Dès 15 €",
    thumb: "",
    description: "Le premier spectacle de l'humoriste JiJi, environ 1h30, pour toute la famille. Ouverture des portes à 19h30. Source : Bizouk.",
  },
  {
    id: "ram-soiree-jeux-guilde-des-plaisirs-2027-01-23",
    scene: "village",
    city: "ram",
    category: "Divers",
    title: "Soirée jeux de société : la Guilde des plaisirs",
    date: "2027-01-23",
    time: "20:00",
    place: "Espace culturel Albert-Raphaël, 11 chemin de la Calade, 83350 Ramatuelle",
    lat: 43.214688, lng: 6.614466,
    price: "4 €",
    thumb: "",
    description: "Jeux de société entre joueurs, à partir de 16 ans, de 20h à minuit. Source : office de tourisme.",
  },
  {
    id: "ram-soiree-jeux-guilde-des-plaisirs-2027-02-06",
    scene: "village",
    city: "ram",
    category: "Divers",
    title: "Soirée jeux de société : la Guilde des plaisirs",
    date: "2027-02-06",
    time: "20:00",
    place: "Espace culturel Albert-Raphaël, 11 chemin de la Calade, 83350 Ramatuelle",
    lat: 43.214688, lng: 6.614466,
    price: "4 €",
    thumb: "",
    description: "Jeux de société entre joueurs, à partir de 16 ans, de 20h à minuit. Source : office de tourisme.",
  },
  {
    id: "ram-soiree-jeux-guilde-des-plaisirs-2027-02-20",
    scene: "village",
    city: "ram",
    category: "Divers",
    title: "Soirée jeux de société : la Guilde des plaisirs",
    date: "2027-02-20",
    time: "20:00",
    place: "Espace culturel Albert-Raphaël, 11 chemin de la Calade, 83350 Ramatuelle",
    lat: 43.214688, lng: 6.614466,
    price: "4 €",
    thumb: "",
    description: "Jeux de société entre joueurs, à partir de 16 ans, de 20h à minuit. Source : office de tourisme.",
  },
  {
    id: "ram-soiree-jeux-guilde-des-plaisirs-2027-03-06",
    scene: "village",
    city: "ram",
    category: "Divers",
    title: "Soirée jeux de société : la Guilde des plaisirs",
    date: "2027-03-06",
    time: "20:00",
    place: "Espace culturel Albert-Raphaël, 11 chemin de la Calade, 83350 Ramatuelle",
    lat: 43.214688, lng: 6.614466,
    price: "4 €",
    thumb: "",
    description: "Jeux de société entre joueurs, à partir de 16 ans, de 20h à minuit. Source : office de tourisme.",
  },
  {
    id: "ram-soiree-jeux-guilde-des-plaisirs-2027-03-20",
    scene: "village",
    city: "ram",
    category: "Divers",
    title: "Soirée jeux de société : la Guilde des plaisirs",
    date: "2027-03-20",
    time: "20:00",
    place: "Espace culturel Albert-Raphaël, 11 chemin de la Calade, 83350 Ramatuelle",
    lat: 43.214688, lng: 6.614466,
    price: "4 €",
    thumb: "",
    description: "Jeux de société entre joueurs, à partir de 16 ans, de 20h à minuit. Source : office de tourisme.",
  },
  {
    id: "mamoudzou-concours-mbiwi-2026-12-26",
    scene: "musique",
    city: "mamoudzou",
    category: "Musique",
    title: "Concours de mbiwi",
    date: "2026-12-26",
    time: "14:00",
    place: "MJC de Combani, 7 Rue du Commerce, 97680 Tsingoni",
    lat: -12.789836, lng: 45.1350352,
    price: "Gratuit",
    thumb: "",
    description: "Première édition d'un concours de mbiwi, chants et danses de Mayotte, de 14h à 18h. Entrée gratuite. Source : Sortir à Mayotte.",
  },
  {
    id: "mamoudzou-aquarelle-nyora-2027-01-23",
    scene: "festif",
    city: "mamoudzou",
    category: "Divers",
    title: "Atelier d'initiation à l'aquarelle",
    date: "2027-01-23",
    time: "09:30",
    place: "Ateliers Nyora, 788 Bd Moida Said, 97660 Bandrélé",
    lat: -12.9087896, lng: 45.1924219,
    price: "45 €",
    thumb: "",
    description: "Atelier d'aquarelle pour débutants, à partir de 16 ans, matériel fourni. 6 places, sur réservation. Source : Sortir à Mayotte.",
  },
  {
    id: "mamoudzou-noche-latina-2027-01-23",
    scene: "village",
    city: "mamoudzou",
    category: "Soirée",
    title: "Noche Latina : Cuba et Caraïbes",
    date: "2027-01-23",
    time: "20:00",
    place: "La Table du Viking, rond-point du Mékong, Pamandzi",
    lat: -12.7975, lng: 45.2792,
    price: "Gratuit",
    thumb: "",
    description: "Soirée salsa et rythmes cubains avec le Yelewa Salsa Club, de 20h à minuit. Entrée gratuite. Source : Sortir à Mayotte.",
  },
  {
    id: "mamoudzou-ngouvou-challenge-2027-01-24",
    scene: "sport",
    city: "mamoudzou",
    category: "Sport",
    title: "Ngouvou Challenge : course d'obstacles en binôme",
    date: "2027-01-24",
    time: "13:00",
    place: "Domaine Badja, Combani, 97680 Tsingoni",
    lat: -12.7793563, lng: 45.1419213,
    price: "20 €",
    thumb: "",
    description: "Course d'obstacles à deux, niveaux débutant et élite. Matinée pour les enfants, après-midi pour les adultes. Source : Sortir à Mayotte.",
  },
   // ===== Contrôle de fraîcheur hebdomadaire — 13 déc. 2026 (8 événements, villes phantom/à risque, absents des robots) =====
  {
    id: "mamoudzou-commemoration-chido-2026-12-14",
    scene: "village",
    city: "mamoudzou",
    category: "Famille",
    title: "Commémoration du cyclone Chido",
    date: "2026-12-14",
    time: "08:15",
    place: "Place de la République, Mamoudzou",
    lat: -12.7806, lng: 45.2278,
    price: "Gratuit",
    thumb: "",
    description: "Cérémonie commémorative en hommage aux victimes du cyclone Chido, deux ans après son passage sur Mayotte. Rassemblement de 8h15 à 9h00, Place de la République. Source : site officiel de la ville de Mamoudzou.",
  },
  {
    id: "ram-castagnade-2026-12-20",
    scene: "village",
    city: "ram",
    category: "Famille",
    title: "Castagnade à Ramatuelle",
    date: "2026-12-20",
    time: "16:00",
    place: "Place de l'Ormeau, 83350 Ramatuelle",
    lat: 43.215327, lng: 6.612171,
    price: "Gratuit",
    thumb: "",
    description: "Châtaignes grillées offertes à tous, tous les dimanches de décembre (6, 13, 20 et 27), Place de l'Ormeau, de 16h à 18h. Sous réserve de conditions météo favorables.",
  },
  {
    id: "ram-noel-village-2026-12-27",
    scene: "festif",
    city: "ram",
    category: "Marché",
    title: "Village de Noël à Ramatuelle",
    date: "2026-12-27",
    time: "16:00",
    place: "Place de l'Ormeau, 83350 Ramatuelle",
    lat: 43.215327, lng: 6.612171,
    price: "Gratuit",
    thumb: "",
    description: "Chalets gourmands, crèche provençale, balades en calèche et petit train de Noël, du 4 décembre 2026 au 3 janvier 2027, tous les jours de 16h à 21h30 (sous réserve météo).",
  },
  {
    id: "ram-fetons-lan-neuf-2027-01-01",
    scene: "festif",
    city: "ram",
    category: "Soirée",
    title: "Fêtons l'an neuf à Ramatuelle",
    date: "2027-01-01",
    time: "17:00",
    place: "Place de l'Ormeau, en centre du village (devant la fontaine), 83350 Ramatuelle",
    lat: 43.215327, lng: 6.612171,
    price: "Gratuit",
    thumb: "",
    description: "Rassemblement convivial pour fêter la nouvelle année en musique, vin chaud et chocolat chaud offerts, ambiance provençale. Accès parking à proximité.",
  },
  {
    id: "st-noel-festivites-2026-12-24",
    scene: "festif",
    city: "st",
    category: "Marché",
    title: "Festivités de Noël à Saint-Tropez",
    date: "2026-12-24",
    time: "11:00",
    place: "Port de Saint-Tropez, 83990 Saint-Tropez",
    lat: 43.2677, lng: 6.6407,
    price: "Gratuit",
    thumb: "",
    description: "Village de Noël animé au port : chalets gourmands, décors « Santa's Delights » et crèche provençale, calèches, petit train, patinoire et spectacle son et lumière en soirée sur les façades du port. Du 5 décembre 2026 au 3 janvier 2027, de 11h à 21h.",
  },
  {
    id: "st-anchoiade-fin-annee-2026-12-31",
    scene: "festif",
    city: "st",
    category: "Soirée",
    title: "Anchoïade de fin d'année",
    date: "2026-12-31",
    time: "12:00",
    place: "Quai du Bailli de Suffren (Quai Suffren), 83990 Saint-Tropez",
    lat: 43.2677, lng: 6.6407,
    price: "Gratuit",
    thumb: "",
    description: "Apéritif traditionnel offert sur le quai pour clôturer l'année, autour d'une anchoïade conviviale. Entrée libre.",
  },
  {
    id: "stdenisreunion-reveillon-comedie-2026-12-31",
    scene: "festif",
    city: "stdenisreunion",
    category: "Soirée",
    title: "Dîner de réveillon avec DJ à La Comédie",
    date: "2026-12-31",
    time: "",
    place: "La Comédie, Barachois, 1 bis rue Jean-Chatel, Saint-Denis",
    lat: -20.8823, lng: 55.4504,
    price: "109 € menu adulte (coupe de champagne incluse) / 25 € menu enfant",
    thumb: "",
    description: "Dîner de réveillon dansant avec DJ au Barachois. Réservation et règlement à l'avance obligatoires (02 62 97 50 00). Aucun feu d'artifice municipal annoncé cette nuit-là.",
  },
  {
    id: "stdenisreunion-promenade-jardin-etat-2027-01-01",
    scene: "nature",
    city: "stdenisreunion",
    category: "Famille",
    title: "Promenade du Nouvel An au Jardin de l'État",
    date: "2027-01-01",
    time: "06:45",
    place: "Jardin de l'État, entrée Place de Metz, Saint-Denis",
    lat: -20.8823, lng: 55.4504,
    price: "Gratuit",
    thumb: "",
    description: "Le jardin botanique ouvre comme chaque jour (6h45-19h) pour démarrer l'année en douceur ; jeux d'eau ouverts de 9h à 17h pour les moins de 12 ans accompagnés (vacances d'été austral).",
  },
 
  // ===== Idées repérées sur Paris Friendly — semaine du 10 déc. 2026 (6 événements, absents des robots) =====
  {
    id: "paris-champs-sur-marne-feu-artifice-2026-12-19",
    scene: "festif",
    city: "paris",
    category: "Spectacle",
    title: "Feu d'artifice d'hiver au château de Champs-sur-Marne",
    date: "2026-12-19",
    time: "18:30",
    place: "Château de Champs-sur-Marne, 31 rue de Paris, Champs-sur-Marne",
    lat: 48.8536, lng: 2.6025,
    price: "Gratuit",
    thumb: "",
    description: "Premier feu d'artifice tiré dans les jardins du château pour lancer les fêtes d'hiver, à admirer depuis les terrasses. Idée repérée sur Paris Friendly.",
  },
  {
    id: "paris-deuil-la-lagune-origami-2026-12-12",
    scene: "expo",
    city: "paris",
    category: "Exposition",
    title: "« La Lagune », origami géant de Junior Fritz Jacquet",
    date: "2026-12-12",
    time: "10:00",
    place: "Maison des Arts, 9 rue du Château, Deuil-la-Barre",
    lat: 48.9705, lng: 2.3270,
    price: "Gratuit",
    thumb: "",
    description: "Créatures aquatiques et paysages imaginaires entièrement pliés en papier. Exposition jusqu'au 13 mars 2027. Idée repérée sur Paris Friendly.",
  },
  {
    id: "paris-deuil-la-lagune-origami-2026-12-19",
    scene: "expo",
    city: "paris",
    category: "Exposition",
    title: "« La Lagune », origami géant de Junior Fritz Jacquet",
    date: "2026-12-19",
    time: "10:00",
    place: "Maison des Arts, 9 rue du Château, Deuil-la-Barre",
    lat: 48.9705, lng: 2.3270,
    price: "Gratuit",
    thumb: "",
    description: "Créatures aquatiques et paysages imaginaires entièrement pliés en papier. Exposition jusqu'au 13 mars 2027. Idée repérée sur Paris Friendly.",
  },
  {
    id: "paris-saint-maur-sens-dessus-dessous-2026-12-16",
    scene: "expo",
    city: "paris",
    category: "Exposition",
    title: "« Sens dessus dessous », des grottes en papier",
    date: "2026-12-16",
    time: "14:00",
    place: "Villa Médicis, 5 rue Saint-Hilaire, Saint-Maur-des-Fossés",
    lat: 48.7962, lng: 2.5175,
    price: "Gratuit",
    thumb: "",
    description: "Du papier de récupération transformé en grottes dans lesquelles on entre, par l'artiste Junior Fritz Jacquet. Jusqu'au 21 février 2027. Idée repérée sur Paris Friendly.",
  },
  {
    id: "paris-saint-maur-sens-dessus-dessous-2026-12-23",
    scene: "expo",
    city: "paris",
    category: "Exposition",
    title: "« Sens dessus dessous », des grottes en papier",
    date: "2026-12-23",
    time: "14:00",
    place: "Villa Médicis, 5 rue Saint-Hilaire, Saint-Maur-des-Fossés",
    lat: 48.7962, lng: 2.5175,
    price: "Gratuit",
    thumb: "",
    description: "Du papier de récupération transformé en grottes dans lesquelles on entre, par l'artiste Junior Fritz Jacquet. Jusqu'au 21 février 2027. Idée repérée sur Paris Friendly.",
  },
  {
    id: "paris-enghien-projections-noel-2026-12-12",
    scene: "festif",
    city: "paris",
    category: "Spectacle",
    title: "Projections de Noël d'Enghien-les-Bains",
    date: "2026-12-12",
    time: "17:30",
    place: "Mairie et église Saint-Joseph, Enghien-les-Bains",
    lat: 48.9697, lng: 2.3092,
    price: "Gratuit",
    thumb: "",
    description: "Un spectacle son et lumière projeté chaque soir sur les monuments du centre-ville, jusqu'au 3 janvier. Idée repérée sur Paris Friendly.",
  },
  {
    id: "paris-enghien-projections-noel-2026-12-19",
    scene: "festif",
    city: "paris",
    category: "Spectacle",
    title: "Projections de Noël d'Enghien-les-Bains",
    date: "2026-12-19",
    time: "17:30",
    place: "Mairie et église Saint-Joseph, Enghien-les-Bains",
    lat: 48.9697, lng: 2.3092,
    price: "Gratuit",
    thumb: "",
    description: "Un spectacle son et lumière projeté chaque soir sur les monuments du centre-ville, jusqu'au 3 janvier. Idée repérée sur Paris Friendly.",
  },
  {
    id: "paris-cirque-pinder-heritage-2026-12-12",
    scene: "spectacle",
    city: "paris",
    category: "Spectacle",
    title: "Cirque Pinder « Héritage »",
    date: "2026-12-12",
    time: "",
    place: "Pelouse de Reuilly, Paris 12e",
    lat: 48.8336, lng: 2.4053,
    price: "28-56€",
    thumb: "",
    description: "Trapèze volant, globe des motos et clowns sous un chapiteau chauffé, 1h40 de spectacle. Jusqu'au 24 janvier. Idée repérée sur Paris Friendly.",
  },
  {
    id: "paris-cirque-pinder-heritage-2026-12-19",
    scene: "spectacle",
    city: "paris",
    category: "Spectacle",
    title: "Cirque Pinder « Héritage »",
    date: "2026-12-19",
    time: "",
    place: "Pelouse de Reuilly, Paris 12e",
    lat: 48.8336, lng: 2.4053,
    price: "28-56€",
    thumb: "",
    description: "Trapèze volant, globe des motos et clowns sous un chapiteau chauffé, 1h40 de spectacle. Jusqu'au 24 janvier. Idée repérée sur Paris Friendly.",
  },
  {
    id: "paris-chantilly-noel-oublie-2026-12-19",
    scene: "chateau",
    city: "paris",
    category: "Spectacle jeune public",
    title: "Le Noël oublié, spectacle équestre",
    date: "2026-12-19",
    time: "14:30",
    place: "Grandes Écuries du Château de Chantilly, Chantilly",
    lat: 49.1925, lng: 2.4830,
    price: "24€",
    thumb: "",
    description: "Un conte de Noël joué à cheval sous le dôme des Grandes Écuries, avec fées et lutins. Une heure de spectacle. Idée repérée sur Paris Friendly.",
  },
  {
    id: "paris-chantilly-noel-oublie-2026-12-20",
    scene: "chateau",
    city: "paris",
    category: "Spectacle jeune public",
    title: "Le Noël oublié, spectacle équestre",
    date: "2026-12-20",
    time: "14:30",
    place: "Grandes Écuries du Château de Chantilly, Chantilly",
    lat: 49.1925, lng: 2.4830,
    price: "24€",
    thumb: "",
    description: "Un conte de Noël joué à cheval sous le dôme des Grandes Écuries, avec fées et lutins. Une heure de spectacle. Idée repérée sur Paris Friendly.",
  },
  // ===== fin des idées repérées =====
  {
    id: "grenoble-sarah-schwab-2027-03",
    scene: "spectacle",
    city: "grenoble",
    category: "Spectacle",
    title: "Sarah Schwab — Elles & Moi",
    date: "2027-03-31",
    time: "20:00",
    place: "Alpexpo, Grenoble",
    lat: 45.1546344,
    lng: 5.7352277,
    price: "38 à 42 €",
    thumb: "",
    description: "One-woman-show de Sarah Schwab, à Alpexpo Grenoble."
  },
  {
    id: "ajaccio-porto-vecchio-marguerite-2027-01-07",
    scene: "musique",
    city: "ajaccio",
    category: "Musique",
    title: "Marguerite en concert, à Porto-Vecchio",
    date: "2027-01-07",
    time: "20:00",
    place: "La Salle Rouge, rue Fred Scamaroni, 20137 Porto-Vecchio",
    lat: 41.591482,
    lng: 9.278383,
    price: "Dès 15 €",
    thumb: "",
    description: "La chanteuse Marguerite en concert à Porto-Vecchio. Source : ville de Porto-Vecchio, et agendaculturel.fr pour le prix."
  },
  {
    id: "ajaccio-sartene-andaghjina-rose-2027-01-08",
    scene: "musique",
    city: "ajaccio",
    category: "Musique",
    title: "L'Andaghjina di l'Artisti invite Rose, à Sartène",
    date: "2027-01-08",
    time: "21:00",
    place: "Auditorium du Centre d'art polyphonique, rue Antoine Croce, 20100 Sartène",
    lat: 41.620431,
    lng: 8.973102,
    price: "Prix à vérifier",
    thumb: "",
    description: "Concert de Rose : reprises et compositions. Source : Agenda culturel corse."
  },
  {
    id: "ajaccio-propriano-mai-pesce-2027-01-09",
    scene: "musique",
    city: "ajaccio",
    category: "Musique",
    title: "Maì Pesce, Felì et Alain Gherardi, à Propriano",
    date: "2027-01-09",
    time: "21:00",
    place: "Théâtre de Propriano, 20110 Propriano",
    lat: 41.671182,
    lng: 8.915792,
    price: "35 €",
    thumb: "",
    description: "Trois voix corses réunies sur scène. Source : agendaculturel.fr, Corse-du-Sud."
  },
  {
    id: "ajaccio-porto-vecchio-l-avare-2027-01-09",
    scene: "spectacle",
    city: "ajaccio",
    category: "Théâtre",
    title: "L'Avare : Théâtre de la Tempête, à Porto-Vecchio",
    date: "2027-01-09",
    time: "20:00",
    place: "La Salle Rouge, rue Fred Scamaroni, 20137 Porto-Vecchio",
    lat: 41.591482,
    lng: 9.278383,
    price: "Dès 10 €",
    thumb: "",
    description: "La pièce de Molière dans une mise en scène participative de Clément Poirée. Source : ville de Porto-Vecchio, et agendaculturel.fr pour le prix."
  },
  {
    id: "ajaccio-jakez-orkeztra-2027-01-09",
    scene: "musique",
    city: "ajaccio",
    category: "Musique",
    title: "Jakez Orkeztra",
    date: "2027-01-09",
    time: "21:00",
    place: "Le Temple, 2 avenue de la Grande Armée, 20000 Ajaccio",
    lat: 41.9272,
    lng: 8.735036,
    price: "Prix libre",
    thumb: "",
    description: "Groupe corse de folk, de rock et de java, avec accordéon, violon et clarinette. Jusqu'à 1 h du matin. Réservation au 06 18 47 39 02. Source : Scena Corsa."
  },
  {
    id: "bastia-scopre-musica-musique-de-l-ombre-2027-01-09",
    scene: "musique",
    city: "bastia",
    category: "Musique",
    title: "Scopre Musica : la musique de l'ombre",
    date: "2027-01-09",
    time: "10:00",
    place: "Médiathèque Barberine Duriani, 13 rue Saint-Exupéry, 20600 Bastia",
    lat: 42.677297,
    lng: 9.439836,
    price: "Prix à vérifier",
    thumb: "",
    description: "Conférence musicale d'Emmanuelle Mariini. Renseignements au 04 95 47 47 00. Source : Scena Corsa."
  },
  {
    id: "bastia-monticello-cantu-imaginariu-2027-01-09",
    scene: "spectacle",
    city: "bastia",
    category: "Divers",
    title: "Cantu e imaginariu isulanu, à Monticello",
    date: "2027-01-09",
    time: "17:00",
    place: "Monticello (salle à vérifier), 20220 Monticello",
    lat: 42.623326,
    lng: 8.953604,
    price: "Prix à vérifier",
    thumb: "",
    description: "Conférence de Patrizia Gattacecca sur le chant et l'imaginaire de l'île, dans le cycle I Scontri di U Monticellu. Source : Agenda de Balagne."
  },
  {
    id: "bastia-corte-felures-2027-01-14",
    scene: "spectacle",
    city: "bastia",
    category: "Théâtre",
    title: "Fêlures, à Corte",
    date: "2027-01-14",
    time: "18:30",
    place: "Spaziu Natale Luciani, université de Corse, 7 avenue Jean Nicoli, 20250 Corte",
    lat: 42.306578,
    lng: 9.1521,
    price: "Prix à vérifier",
    thumb: "",
    description: "Pièce de Vanina Marchetti : quatre femmes se retrouvent dans un espace clos. Source : Agenda culturel corse."
  },
  {
    id: "ajaccio-cargese-diana-di-l-alba-2027-01-15",
    scene: "musique",
    city: "ajaccio",
    category: "Musique",
    title: "Diana di l'Alba, à Cargèse",
    date: "2027-01-15",
    time: "20:00",
    place: "Spaziu culturale Natale Rochiccioli, chemin de la Sarra, 20130 Cargèse",
    lat: 42.1354478,
    lng: 8.5941546,
    price: "Prix à vérifier",
    thumb: "",
    description: "Concert de la tournée d'hiver du groupe corse. Source : Scena Corsa et Agenda culturel corse."
  },
  {
    id: "bastia-calvi-mai-pesce-2027-01-15",
    scene: "musique",
    city: "bastia",
    category: "Musique",
    title: "Maì Pesce et Alain Gherardi, à Calvi",
    date: "2027-01-15",
    time: "20:30",
    place: "Salle de spectacle Calvi-Balagne, lieu-dit L'Oasis, 20260 Calvi",
    lat: 42.550023,
    lng: 8.7666,
    price: "Prix à vérifier",
    thumb: "",
    description: "Deux voix corses sur la même scène. Source : Agenda de Balagne et Agenda culturel corse."
  },
  {
    id: "bastia-corte-echo-des-iles-canaries-2027-01-19",
    scene: "spectacle",
    city: "bastia",
    category: "Danse",
    title: "Écho des îles Canaries, à Corte",
    date: "2027-01-19",
    time: "18:30",
    place: "Spaziu Natale Luciani, université de Corse, 7 avenue Jean Nicoli, 20250 Corte",
    lat: 42.306578,
    lng: 9.1521,
    price: "Prix à vérifier",
    thumb: "",
    description: "Spectacle de danse-théâtre à l'université de Corse. Source : Agenda culturel corse."
  },
  {
    id: "bastia-corte-nous-sommes-la-somme-de-nous-2027-01-21",
    scene: "musique",
    city: "bastia",
    category: "Musique",
    title: "Nous sommes la somme de nous : Cora Laba, à Corte",
    date: "2027-01-21",
    time: "18:30",
    place: "Spaziu Natale Luciani, université de Corse, 7 avenue Jean Nicoli, 20250 Corte",
    lat: 42.306578,
    lng: 9.1521,
    price: "Prix à vérifier",
    thumb: "",
    description: "La chanteuse Cora Laba, partie de Kyiv en 2022, et son trio. Source : Agenda culturel corse."
  },
  {
    id: "bastia-calvi-i-messageri-2027-01-21",
    scene: "musique",
    city: "bastia",
    category: "Musique",
    title: "I Messageri, à Calvi",
    date: "2027-01-21",
    time: "20:30",
    place: "Salle de spectacle Calvi-Balagne, lieu-dit L'Oasis, 20260 Calvi",
    lat: 42.550023,
    lng: 8.7666,
    price: "Prix à vérifier",
    thumb: "",
    description: "Concert du groupe corse I Messageri. Source : Agenda de Balagne et Agenda culturel corse."
  },
  {
    id: "bastia-pigna-cora-laba-2027-01-23",
    scene: "musique",
    city: "bastia",
    category: "Musique",
    title: "Cora Laba & The Modern Cats, à Pigna",
    date: "2027-01-23",
    time: "18:30",
    place: "Auditorium de Pigna, centre Voce, 20220 Pigna",
    lat: 42.602176,
    lng: 8.890758,
    price: "Gratuit",
    thumb: "",
    description: "Concert d'environ 1 h 15 au centre national de création musicale Voce. Source : Agenda de Balagne."
  },
  {
    id: "bastia-biguglia-joe-hisaishi-2027-01-23",
    scene: "musique",
    city: "bastia",
    category: "Musique",
    title: "Rêver avec Joe Hisaishi, à Biguglia",
    date: "2027-01-23",
    time: "10:30",
    place: "Spaziu Carlu Rocchi, piazza di l'Albore, 20620 Biguglia",
    lat: 42.618822,
    lng: 9.436137,
    price: "Gratuit",
    thumb: "",
    description: "Conférence musicale d'Emmanuelle Mariini, pour les adultes. Source : Agenda culturel corse."
  },
  {
    id: "bastia-corte-spartera-2027-01-28",
    scene: "musique",
    city: "bastia",
    category: "Musique",
    title: "Spartera : Purtà u cantu, à Corte",
    date: "2027-01-28",
    time: "18:30",
    place: "Spaziu Natale Luciani, université de Corse, 7 avenue Jean Nicoli, 20250 Corte",
    lat: 42.306578,
    lng: 9.1521,
    price: "Prix à vérifier",
    thumb: "",
    description: "Cinq chanteurs et musiciens corses, polyphonies et guitares. Source : Agenda culturel corse."
  },
  {
    id: "ajaccio-porto-vecchio-atelier-theatre-2027-01-30",
    scene: "spectacle",
    city: "ajaccio",
    category: "Famille",
    title: "Atelier théâtre parents-enfants, à Porto-Vecchio",
    date: "2027-01-30",
    time: "10:30",
    place: "La Salle Rouge, rue Fred Scamaroni, 20137 Porto-Vecchio",
    lat: 41.591482,
    lng: 9.278383,
    price: "Gratuit",
    thumb: "",
    description: "Des jeux de théâtre à faire ensemble, à partir de 7 ans, autour de « Je suis trop vert ». Source : ville de Porto-Vecchio."
  },
  {
    id: "ajaccio-porto-vecchio-the-dansant-2027-01-31",
    scene: "festif",
    city: "ajaccio",
    category: "Divers",
    title: "Thé dansant à Porto-Vecchio",
    date: "2027-01-31",
    time: "14:30",
    place: "Salle polyvalente de la Marine, 20137 Porto-Vecchio",
    lat: 41.582755,
    lng: 9.263941,
    price: "Prix à vérifier",
    thumb: "",
    description: "Après-midi dansant du CCAS, jusqu'à 18 h. Renseignements au 04 95 70 37 49. Source : ville de Porto-Vecchio."
  },
  {
    id: "ajaccio-porto-vecchio-cuscenza-2027-02-12",
    scene: "musique",
    city: "ajaccio",
    category: "Musique",
    title: "Cuscenza en concert, à Porto-Vecchio",
    date: "2027-02-12",
    time: "20:00",
    place: "La Salle Rouge, rue Fred Scamaroni, 20137 Porto-Vecchio",
    lat: 41.591482,
    lng: 9.278383,
    price: "Dès 15 €",
    thumb: "",
    description: "Concert du groupe corse Cuscenza. Source : ville de Porto-Vecchio, et agendaculturel.fr pour le prix."
  },
  {
    id: "stlo-avranches-concert-d-hiver-evib-2027-01-09",
    scene: "musique",
    city: "stlo",
    category: "Musique",
    title: "Concert d'hiver de l'EVIB, à Avranches",
    date: "2027-01-09",
    time: "20:30",
    place: "Basilique Saint-Gervais, place Saint-Gervais, 50300 Avranches",
    lat: 48.686549,
    lng: -1.359115,
    price: "Dès 8 €",
    thumb: "",
    description: "Réservation au 06 83 38 88 92. Source : agendaculturel.fr, Manche."
  },
  {
    id: "stlo-avranches-salikorn-2027-01-09",
    scene: "musique",
    city: "stlo",
    category: "Musique",
    title: "Salikorn en concert, à Avranches",
    date: "2027-01-09",
    time: "21:00",
    place: "Café solidaire Le Ti'Boussa, 3 rue de la Liberté, 50300 Avranches",
    lat: 48.689622,
    lng: -1.359528,
    price: "Prix à vérifier",
    thumb: "",
    description: "Concert au café solidaire Le Ti'Boussa. Source : agendaculturel.fr, Manche."
  },
  {
    id: "stlo-avranches-soiree-brassens-2027-01-16",
    scene: "musique",
    city: "stlo",
    category: "Musique",
    title: "Soirée Brassens, à Avranches",
    date: "2027-01-16",
    time: "21:00",
    place: "Café solidaire Le Ti'Boussa, 3 rue de la Liberté, 50300 Avranches",
    lat: 48.689622,
    lng: -1.359528,
    price: "Prix à vérifier",
    thumb: "",
    description: "Une soirée autour des chansons de Georges Brassens. Source : agendaculturel.fr, Manche."
  },
  {
    id: "cherbourg-valognes-sieste-acoustique-2027-01-16",
    scene: "musique",
    city: "cherbourg",
    category: "Musique",
    title: "La Sieste acoustique de Bastien Lallemant, à Valognes",
    date: "2027-01-16",
    time: "15:00",
    place: "Espace culturel de l'Hôtel-Dieu, rue de l'Hôtel-Dieu, 50700 Valognes",
    lat: 49.5059,
    lng: -1.476099,
    price: "Dès 6,20 €",
    thumb: "",
    description: "Concert à écouter au calme, un samedi après-midi. Source : agendaculturel.fr, Manche."
  },
  {
    id: "stlo-granville-frederic-zeitoun-2027-01-16",
    scene: "musique",
    city: "stlo",
    category: "Musique",
    title: "Frédéric Zeitoun en concert, à Granville",
    date: "2027-01-16",
    time: "15:00",
    place: "Théâtre de l'Archipel, place Maréchal Foch, 50400 Granville",
    lat: 48.83901,
    lng: -1.598452,
    price: "10 €",
    thumb: "",
    description: "Le chanteur et chroniqueur Frédéric Zeitoun à l'Archipel. Source : agendaculturel.fr, Manche."
  },
  {
    id: "stlo-saint-jean-le-thomas-acoustic-session-2027-01-17",
    scene: "musique",
    city: "stlo",
    category: "Musique",
    title: "Acoustic Session, à Saint-Jean-le-Thomas",
    date: "2027-01-17",
    time: "15:00",
    place: "Salle de convivialité, 56 rue du Général de Gaulle, 50530 Saint-Jean-le-Thomas",
    lat: 48.730122,
    lng: -1.514719,
    price: "Prix à vérifier",
    thumb: "",
    description: "La nouvelle année en chansons. Source : agendaculturel.fr, Manche."
  },
  {
    id: "cherbourg-valognes-benoit-doremus-2027-01-29",
    scene: "musique",
    city: "cherbourg",
    category: "Musique",
    title: "Benoît Dorémus, à Valognes",
    date: "2027-01-29",
    time: "20:45",
    place: "Espace culturel de l'Hôtel-Dieu, rue de l'Hôtel-Dieu, 50700 Valognes",
    lat: 49.5059,
    lng: -1.476099,
    price: "Dès 8,30 €",
    thumb: "",
    description: "Réservation au 02 33 21 62 70. Source : agendaculturel.fr, Manche."
  },
  {
    id: "stlo-brehal-alma-rechtman-tom-poisson-2027-01-29",
    scene: "musique",
    city: "stlo",
    category: "Musique",
    title: "Alma Rechtman et Tom Poisson, à Bréhal",
    date: "2027-01-29",
    time: "21:00",
    place: "Halle au Blé, 50290 Bréhal",
    lat: 48.89907,
    lng: -1.512127,
    price: "Prix à vérifier",
    thumb: "",
    description: "Le concert du mois à la Halle au Blé. Source : agendaculturel.fr, Manche."
  },
  {
    id: "stlo-granville-nuit-des-conservatoires-2027-01-30",
    scene: "musique",
    city: "stlo",
    category: "Musique",
    title: "La Nuit des conservatoires, à Granville",
    date: "2027-01-30",
    time: "14:30",
    place: "Théâtre de l'Archipel, place Maréchal Foch, 50400 Granville",
    lat: 48.83901,
    lng: -1.598452,
    price: "Gratuit",
    thumb: "",
    description: "Les élèves et les professeurs du conservatoire à l'Archipel. Source : agendaculturel.fr, Manche."
  },
  {
    id: "stlo-agon-cine-concert-robocop-2027-01-30",
    scene: "cinema",
    city: "stlo",
    category: "Cinéma",
    title: "Ciné-concert Robocop, à Agon-Coutainville",
    date: "2027-01-30",
    time: "20:30",
    place: "Espace culturel, 2 avenue du Président Roosevelt, 50230 Agon-Coutainville",
    lat: 49.048427,
    lng: -1.5963,
    price: "Prix à vérifier",
    thumb: "",
    description: "Le film accompagné par des musiciens, dans le cycle Après la vague. Source : agendaculturel.fr, Manche."
  },
  {
    id: "basseterre-goyave-mouvman-kalite-2027-01-09",
    scene: "musique",
    city: "basseterre",
    category: "Musique",
    title: "Mouvman Kalité, à Goyave",
    date: "2027-01-09",
    time: "19:00",
    place: "Brasserie Lékouz, route de l'Habitation, Sainte-Claire, 97128 Goyave",
    lat: 16.12519,
    lng: -61.58182,
    price: "Entrée libre, consommation obligatoire",
    thumb: "",
    description: "Un groupe à po ouvre la saison du carnaval à la brasserie, jusqu'à 22 h. Source : Bizouk."
  },
  {
    id: "basseterre-goyave-imperial-2027-01-16",
    scene: "musique",
    city: "basseterre",
    category: "Musique",
    title: "Impérial, à Goyave",
    date: "2027-01-16",
    time: "19:00",
    place: "Brasserie Lékouz, route de l'Habitation, Sainte-Claire, 97128 Goyave",
    lat: 16.12519,
    lng: -61.58182,
    price: "Entrée libre, consommation obligatoire",
    thumb: "",
    description: "Un groupe à caisse claire joue à la brasserie, jusqu'à 22 h. Source : Bizouk."
  },
  {
    id: "basseterre-goyave-guimbo-all-star-2027-01-23",
    scene: "musique",
    city: "basseterre",
    category: "Musique",
    title: "Guimbo All Star, à Goyave",
    date: "2027-01-23",
    time: "19:00",
    place: "Brasserie Lékouz, route de l'Habitation, Sainte-Claire, 97128 Goyave",
    lat: 16.12519,
    lng: -61.58182,
    price: "Entrée libre, consommation obligatoire",
    thumb: "",
    description: "Tambours et caisses claires du carnaval à la brasserie, jusqu'à 22 h. Source : Bizouk."
  },
  {
    id: "basseterre-goyave-chenn-la-2027-01-30",
    scene: "musique",
    city: "basseterre",
    category: "Musique",
    title: "Chenn La, à Goyave",
    date: "2027-01-30",
    time: "19:00",
    place: "Brasserie Lékouz, route de l'Habitation, Sainte-Claire, 97128 Goyave",
    lat: 16.12519,
    lng: -61.58182,
    price: "Entrée libre, consommation obligatoire",
    thumb: "",
    description: "Un groupe à po joue à la brasserie, jusqu'à 22 h. Source : Bizouk."
  },
  {
    id: "basseterre-lamentin-escales-manioka-2027-01-17",
    scene: "musique",
    city: "basseterre",
    category: "Musique",
    title: "Escales Manioka, au Lamentin",
    date: "2027-01-17",
    time: "17:00",
    place: "Pineapple, Castel-Faugas, 97129 Lamentin",
    lat: 16.258783,
    lng: -61.672392,
    price: "10,99 € en prévente, 15 € sur place",
    thumb: "",
    description: "Concert à 17 h avec Gwladys Mathély, Blunt Aya, Majad et Backtoroots. Village d'artisans gratuit de 9 h à 15 h. Source : Bizouk."
  },
  {
    id: "basseterre-baie-mahault-dejeuner-musical-2027-01-30",
    scene: "festif",
    city: "basseterre",
    category: "Famille",
    title: "Grand déjeuner musical intergénérationnel, à Baie-Mahault",
    date: "2027-01-30",
    time: "12:30",
    place: "Villa Gold, impasse Roquelaure, Calvaire, 97122 Baie-Mahault",
    lat: 16.240677,
    lng: -61.628702,
    price: "30 € en prévente, enfant 15 €, gratuit avant 4 ans",
    thumb: "",
    description: "Déjeuner avec l'orchestre Kilibibi, Jean-Marc Ferdinand et un DJ, organisé par Les Enfants du Soleil. Frais de réservation en plus. Source : Bizouk."
  },
  {
    id: "grenoble-apero-mix-maldito-latino-2027-01-05",
    scene: "festif",
    city: "grenoble",
    category: "Soirée",
    title: "Apéromix : Maldito Latino",
    date: "2027-01-05",
    time: "20:00",
    place: "La Face B, 42 boulevard Clemenceau, 38100 Grenoble",
    lat: 45.182806,
    lng: 5.736174,
    price: "Gratuit",
    thumb: "",
    description: "DJ sets latins et électroniques (cumbia, reggaeton, baile funk) avec le collectif Maldito Latino, Diego Escobar et Adrian Sage. Source : La Belle Électrique."
  },
  {
    id: "grenoble-ouverture-face-b-2027-01-08",
    scene: "musique",
    city: "grenoble",
    category: "Musique",
    title: "Inauguration de la salle de La Face B, 1er soir",
    date: "2027-01-08",
    time: "19:00",
    place: "La Face B, 42 boulevard Clemenceau, 38100 Grenoble",
    lat: 45.182806,
    lng: 5.736174,
    price: "Gratuit",
    thumb: "",
    description: "Première soirée dans la nouvelle salle de concert : Caos.808, Aziz Konkrite et DJ sets, jusqu'à 2h. Entrée dans la limite des places disponibles. Source : La Belle Électrique et Grenoble Mag."
  },
  {
    id: "grenoble-ouverture-face-b-2027-01-09",
    scene: "musique",
    city: "grenoble",
    category: "Musique",
    title: "Inauguration de la salle de La Face B, 2e soir",
    date: "2027-01-09",
    time: "19:00",
    place: "La Face B, 42 boulevard Clemenceau, 38100 Grenoble",
    lat: 45.182806,
    lng: 5.736174,
    price: "Gratuit",
    thumb: "",
    description: "Deuxième soirée dans la nouvelle salle de concert : The Velvet Brothers, Foncedalle et DJ sets, jusqu'à 2h. Entrée dans la limite des places disponibles. Source : La Belle Électrique et Grenoble Mag."
  },
  {
    id: "grenoble-grabuge-a-la-belle-2027-01-09",
    scene: "festif",
    city: "grenoble",
    category: "Soirée",
    title: "Grabuge à La Belle #2",
    date: "2027-01-09",
    time: "23:00",
    place: "La Belle Électrique, 12 esplanade Andry-Farcy, 38000 Grenoble",
    lat: 45.18747,
    lng: 5.704746,
    price: "De 13 à 18 €",
    thumb: "",
    description: "Nuit hardtrance, hardtechno et hardcore du collectif Grabuge, de 23h à 5h30. Interdit aux moins de 18 ans. Source : La Belle Électrique."
  },
  {
    id: "grenoble-apero-mix-xtra-vision-2027-01-12",
    scene: "festif",
    city: "grenoble",
    category: "Soirée",
    title: "Apéromix : Xtra Vision",
    date: "2027-01-12",
    time: "20:30",
    place: "La Face B, 42 boulevard Clemenceau, 38100 Grenoble",
    lat: 45.182806,
    lng: 5.736174,
    price: "Gratuit",
    thumb: "",
    description: "Soirée de DJ sets afrobeat, hip-hop et électro avec le collectif Xtra Vision. Source : La Belle Électrique."
  },
  {
    id: "grenoble-acidpach-enko-2027-01-23",
    scene: "festif",
    city: "grenoble",
    category: "Soirée",
    title: "Acidpach + Enko vs Ind + GS.Esk + Kateu",
    date: "2027-01-23",
    time: "23:00",
    place: "La Belle Électrique, 12 esplanade Andry-Farcy, 38000 Grenoble",
    lat: 45.18747,
    lng: 5.704746,
    price: "De 13 à 25 €",
    thumb: "",
    description: "Nuit tekno et électro, de 23h à 5h30. Interdit aux moins de 18 ans. Source : La Belle Électrique."
  },
  {
    id: "lille-aero-teenage-tour-2027-01-08",
    scene: "musique",
    city: "lille",
    category: "Musique",
    title: "Aero Teenage Tour : concert de restitution",
    date: "2027-01-08",
    time: "20:00",
    place: "L'Aéronef, 168 avenue Willy Brandt, 59777 Euralille, Lille",
    lat: 50.636908,
    lng: 3.073372,
    price: "Gratuit",
    thumb: "",
    description: "Une vingtaine de lycéens musiciens de sept lycées de la région montent sur scène après une résidence artistique. Source : L'Aéronef."
  },
  {
    id: "lille-takfarinas-2027-01-16",
    scene: "musique",
    city: "lille",
    category: "Musique",
    title: "Takfarinas",
    date: "2027-01-16",
    time: "20:00",
    place: "L'Aéronef, 168 avenue Willy Brandt, 59777 Euralille, Lille",
    lat: 50.636908,
    lng: 3.073372,
    price: "40 €",
    thumb: "",
    description: "Concert du chanteur et musicien algérien de musique kabyle. Source : L'Aéronef."
  },
  {
    id: "lille-inouis-printemps-de-bourges-2027-01-20",
    scene: "musique",
    city: "lille",
    category: "Musique",
    title: "Les iNOUïS du Printemps de Bourges",
    date: "2027-01-20",
    time: "20:00",
    place: "L'Aéronef, 168 avenue Willy Brandt, 59777 Euralille, Lille",
    lat: 50.636908,
    lng: 3.073372,
    price: "Prix à vérifier",
    thumb: "",
    description: "Auditions régionales avec MOMA Elle, OJ Billz, Nûr et Downterra. Source : L'Aéronef."
  },
  {
    id: "lille-johnny-jane-2027-01-23",
    scene: "musique",
    city: "lille",
    category: "Musique",
    title: "Johnny Jane",
    date: "2027-01-23",
    time: "20:00",
    place: "L'Aéronef, 168 avenue Willy Brandt, 59777 Euralille, Lille",
    lat: 50.636908,
    lng: 3.073372,
    price: "Prix à vérifier",
    thumb: "",
    description: "Concert de Johnny Jane, avec une première partie. Source : L'Aéronef."
  },
  {
    id: "marseille-ej-cest-le-s-2027-01-20",
    scene: "musique",
    city: "marseille",
    category: "Musique",
    title: "L'EJ c'est le S : François Virot et Sasha Vaughan",
    date: "2027-01-20",
    time: "20:00",
    place: "Café Julien, 39 cours Julien, 13006 Marseille",
    lat: 43.2942047,
    lng: 5.383522,
    price: "Prix à vérifier",
    thumb: "",
    description: "François Virot présente son deuxième album solo, entre folk et pop ; Sasha Vaughan, autrice et chanteuse rock de Marseille, joue avec son groupe. Concert debout. Source : Espace Julien."
  },
  {
    id: "nancy-inouis-printemps-de-bourges-2027-01-26",
    scene: "musique",
    city: "nancy",
    category: "Musique",
    title: "Les iNOUïS du Printemps de Bourges : audition régionale",
    date: "2027-01-26",
    time: "19:30",
    place: "L'Autre Canal, 45 boulevard d'Austrasie, 54000 Nancy",
    lat: 48.694322,
    lng: 6.198738,
    price: "Gratuit sur réservation",
    thumb: "",
    description: "Cinq groupes de la région : Idées Fatales, Ladies in Tears, Amper, Aibohphobia et April's Fish. Source : L'Autre Canal."
  },
  {
    id: "clermont-inouis-printemps-de-bourges-2027-01-23",
    scene: "musique",
    city: "clermont",
    category: "Musique",
    title: "Les iNOUïS du Printemps de Bourges",
    date: "2027-01-23",
    time: "20:00",
    place: "La Coopérative de Mai, Petite Coopé, rue Serge Gainsbourg, 63100 Clermont-Ferrand",
    lat: 45.788112,
    lng: 3.099416,
    price: "Gratuit sur invitation",
    thumb: "",
    description: "Auditions régionales. Invitations à retirer sur le site de la salle, dans la limite des places disponibles. Source : La Coopérative de Mai."
  },
  {
    id: "toulouse-gayguette-back-to-basic-2027-01-17",
    scene: "festif",
    city: "toulouse",
    category: "Soirée",
    title: "La Gayguette : Back to Basic #3",
    date: "2027-01-17",
    time: "18:00",
    place: "Le Bikini, rue Théodore Monod, 31520 Ramonville-Saint-Agne",
    lat: 43.5491,
    lng: 1.48566,
    price: "10 €, sur place uniquement",
    thumb: "",
    description: "Soirée électro et queer avec Mika Rambar, Louis Louis, Belladonna et Chic Type. Interdit aux moins de 18 ans. Source : Le Bikini."
  },
  {
    id: "angers-open-mic-tour-2027-01-12",
    scene: "musique",
    city: "angers",
    category: "Musique",
    title: "Open Mic Tour",
    date: "2027-01-12",
    time: "19:00",
    place: "Joker's Pub, 32 rue Saint-Laud, 49100 Angers",
    lat: 47.47218,
    lng: -0.552991,
    price: "3 €",
    thumb: "",
    description: "Scène ouverte rap, chant, slam et freestyle, animée par MC Cerbère et DJ Vaness, jusqu'à 22h. Inscription sur place pour prendre le micro. Source : Le Chabada."
  },
  {
    id: "angers-chabada-presentation-saison-2027-01-14",
    scene: "musique",
    city: "angers",
    category: "Musique",
    title: "Le Chabada présente ses concerts d'hiver et de printemps",
    date: "2027-01-14",
    time: "19:00",
    place: "Le Chabada, 56 boulevard du Doyenné, 49100 Angers",
    lat: 47.488403,
    lng: -0.536149,
    price: "Gratuit",
    thumb: "",
    description: "Le programmateur présente les prochains concerts. Tombola et visite des coulisses. Ouverture des portes à 18h30. Source : Le Chabada."
  },
  {
    id: "angers-pony-pony-run-run-2027-01-22",
    scene: "musique",
    city: "angers",
    category: "Musique",
    title: "COMPLET - Pony Pony Run Run",
    date: "2027-01-22",
    time: "20:30",
    place: "Le Chabada, 56 boulevard du Doyenné, 49100 Angers",
    lat: 47.488403,
    lng: -0.536149,
    price: "De 24 à 32 €",
    thumb: "",
    description: "Le groupe électro-pop d'Angers, connu pour « Hey You ». Première partie : 100kiki. Ouverture des portes à 19h45. Source : Le Chabada."
  },
  {
    id: "angers-it-it-anita-la-jungle-2027-01-23",
    scene: "musique",
    city: "angers",
    category: "Musique",
    title: "It It Anita, La Jungle et Arnaud Fournier",
    date: "2027-01-23",
    time: "20:30",
    place: "Le Chabada, 56 boulevard du Doyenné, 49100 Angers",
    lat: 47.488403,
    lng: -0.536149,
    price: "De 17 à 25 €",
    thumb: "",
    description: "Soirée noise rock avec deux groupes belges et le guitariste de Hint, puis DJ set. Ouverture des portes à 19h45. Source : Le Chabada."
  },
  {
    id: "angers-clip-d-ici-wiseband-2027-01-25",
    scene: "musique",
    city: "angers",
    category: "Cinéma",
    title: "Clip d'ici : projection de clips",
    date: "2027-01-25",
    time: "19:45",
    place: "Le Chabada, 56 boulevard du Doyenné, 49100 Angers",
    lat: 47.488403,
    lng: -0.536149,
    price: "Gratuit",
    thumb: "",
    description: "Soirée de projection de clips, avec Wiseband, jusqu'à 21h15. Source : Le Chabada."
  },
  {
    id: "angers-quentin-sauve-2027-01-28",
    scene: "musique",
    city: "angers",
    category: "Musique",
    title: "Quentin Sauvé et Noa Hermosilla",
    date: "2027-01-28",
    time: "20:30",
    place: "Le Chabada, 56 boulevard du Doyenné, 49100 Angers",
    lat: 47.488403,
    lng: -0.536149,
    price: "De 14 à 20 €",
    thumb: "",
    description: "Concert folk du chanteur de Laval, avec trois musiciens. Ouverture des portes à 19h45. Source : Le Chabada."
  },
  {
    id: "angers-misanthrope-monolithe-2027-01-29",
    scene: "musique",
    city: "angers",
    category: "Musique",
    title: "Misanthrope et Monolithe",
    date: "2027-01-29",
    time: "20:30",
    place: "Le Chabada, 56 boulevard du Doyenné, 49100 Angers",
    lat: 47.488403,
    lng: -0.536149,
    price: "De 11 à 17 €",
    thumb: "",
    description: "Soirée metal : le death metal en français de Misanthrope et le doom de Monolithe. Ouverture des portes à 19h45. Source : Le Chabada."
  },
  {
    id: "angers-cloture-premiers-plans-2027-01-30",
    scene: "festif",
    city: "angers",
    category: "Soirée",
    title: "Fête de clôture du festival Premiers Plans",
    date: "2027-01-30",
    time: "23:00",
    place: "Le Chabada, 56 boulevard du Doyenné, 49100 Angers",
    lat: 47.488403,
    lng: -0.536149,
    price: "15 €",
    thumb: "",
    description: "VAPA en live, entouré de DJ sets, jusqu'à 4h. Navettes gratuites depuis le Centre de Congrès. Source : Le Chabada."
  },
  {
    id: "poitiers-chest-nerves-2027-01-21",
    scene: "musique",
    city: "poitiers",
    category: "Musique",
    title: "chest. et Nerves",
    date: "2027-01-21",
    time: "20:30",
    place: "Le Confort Moderne, 185 rue du Faubourg du Pont-Neuf, 86000 Poitiers",
    lat: 46.572721,
    lng: 0.359687,
    price: "15 €, réduit 12 €",
    thumb: "",
    description: "Noise rock et post-punk : un groupe né à Paris et un groupe de Dublin. Source : Le Confort Moderne."
  },
  {
    id: "poitiers-optimal-request-2027-01-22",
    scene: "festif",
    city: "poitiers",
    category: "Soirée",
    title: "Optimal Request invite Maemm et Bagga",
    date: "2027-01-22",
    time: "20:30",
    place: "Le Confort Moderne, 185 rue du Faubourg du Pont-Neuf, 86000 Poitiers",
    lat: 46.572721,
    lng: 0.359687,
    price: "10 €, réduit 7 €",
    thumb: "",
    description: "Soirée techno deep et hypnotique au Club du Confort Moderne. Source : Le Confort Moderne."
  },
  {
    id: "poitiers-vernissage-ludivine-gonthier-2027-01-29",
    scene: "expo",
    city: "poitiers",
    category: "Expo",
    title: "Vernissage de Ludivine Gonthier, avec P3B3 et LEZ4RD",
    date: "2027-01-29",
    time: "18:00",
    place: "Le Confort Moderne, 185 rue du Faubourg du Pont-Neuf, 86000 Poitiers",
    lat: 46.572721,
    lng: 0.359687,
    price: "Gratuit",
    thumb: "",
    description: "Ouverture de l'exposition de peinture « J'habite chez mon chat », suivie de concerts électroniques. L'exposition dure jusqu'au 3 avril. Source : Le Confort Moderne."
  },
  {
    id: "dijon-sebastien-joulie-group-2027-01-21",
    scene: "musique",
    city: "dijon",
    category: "Jazz",
    title: "Sébastien Joulie Group",
    date: "2027-01-21",
    time: "20:15",
    place: "La Vapeur, 42 avenue de Stalingrad, 21000 Dijon",
    lat: 47.34611,
    lng: 5.05938,
    price: "18 €, réduit 13 €",
    thumb: "",
    description: "Jazz moderne autour du guitariste Sébastien Joulie, concert assis au Club. Ouverture des portes à 19h45. Source : La Vapeur."
  },
  {
    id: "dijon-misanthrope-obsession-2027-01-23",
    scene: "musique",
    city: "dijon",
    category: "Musique",
    title: "Misanthrope, Obsession et Slapdown",
    date: "2027-01-23",
    time: "19:45",
    place: "La Vapeur, 42 avenue de Stalingrad, 21000 Dijon",
    lat: 47.34611,
    lng: 5.05938,
    price: "25 €",
    thumb: "",
    description: "Soirée metal avec un groupe de Lons-le-Saunier et un groupe de Dijon en première partie. Ouverture des portes à 19h30. Source : La Vapeur."
  },
  {
    id: "dijon-chimi-churri-2027-01-28",
    scene: "musique",
    city: "dijon",
    category: "Musique",
    title: "Chimi Churri, concert de jour",
    date: "2027-01-28",
    time: "14:30",
    place: "La Vapeur, 42 avenue de Stalingrad, 21000 Dijon",
    lat: 47.34611,
    lng: 5.05938,
    price: "À partir de 5 €",
    thumb: "",
    description: "Basse et guitares pour un concert d'environ 35 minutes, debout ou dans un transat. Source : billetterie Jondi."
  },
  {
    id: "reims-mardi-du-floor-metal-2027-01-12",
    scene: "musique",
    city: "reims",
    category: "Musique",
    title: "Mardi du Floor : Collapsing et Sunless Paradox",
    date: "2027-01-12",
    time: "18:30",
    place: "La Cartonnerie, 84 rue du Docteur Lemoine, 51100 Reims",
    lat: 49.268161,
    lng: 4.035903,
    price: "Gratuit",
    thumb: "",
    description: "Deux groupes de metal de la région, au Floor. Source : La Cartonnerie."
  },
  {
    id: "reims-mardi-du-floor-marie-klock-2027-01-19",
    scene: "musique",
    city: "reims",
    category: "Musique",
    title: "Mardi du Floor : Marie Klock et DJ Poom",
    date: "2027-01-19",
    time: "18:30",
    place: "La Cartonnerie, 84 rue du Docteur Lemoine, 51100 Reims",
    lat: 49.268161,
    lng: 4.035903,
    price: "Gratuit",
    thumb: "",
    description: "Concerts pour le lancement du magazine rémois Mish Mash, au Floor. Source : La Cartonnerie."
  },
  {
    id: "reims-zero-gravity-2027-01-23",
    scene: "musique",
    city: "reims",
    category: "Danse",
    title: "Zero Gravity : battle de danse et concerts hip-hop",
    date: "2027-01-23",
    time: "17:00",
    place: "La Cartonnerie, 84 rue du Docteur Lemoine, 51100 Reims",
    lat: 49.268161,
    lng: 4.035903,
    price: "De 12 à 20 €",
    thumb: "",
    description: "Battle de danse à deux contre deux, showcase de Trankil Trankil, DJ sets et ateliers de rap, jusqu'à 1h. Source : La Cartonnerie."
  },
  {
    id: "reims-mardi-du-floor-wooden-wolf-2027-01-26",
    scene: "musique",
    city: "reims",
    category: "Musique",
    title: "Mardi du Floor : The Wooden Wolf",
    date: "2027-01-26",
    time: "18:30",
    place: "La Cartonnerie, 84 rue du Docteur Lemoine, 51100 Reims",
    lat: 49.268161,
    lng: 4.035903,
    price: "Gratuit",
    thumb: "",
    description: "Concert folk, entre ambiances acoustiques et électriques, au Floor. Source : La Cartonnerie."
  },
  {
    id: "besancon-dj-startup-2027-01-28",
    scene: "musique",
    city: "besancon",
    category: "Musique",
    title: "DJ Startup, concert à 360 degrés",
    date: "2027-01-28",
    time: "20:30",
    place: "La Rodia, 4 avenue de Chardonnet, 25000 Besançon",
    lat: 47.232939,
    lng: 6.037538,
    price: "10 €",
    thumb: "",
    description: "Live électro au milieu du public. Présentation des prochains concerts de la salle à 19h, au bar. Source : La Rodia."
  },
  {
    id: "besancon-rootikaly-yours-2027-01-30",
    scene: "musique",
    city: "besancon",
    category: "Musique",
    title: "Rootikaly Yours #11",
    date: "2027-01-30",
    time: "21:00",
    place: "La Rodia, 4 avenue de Chardonnet, 25000 Besançon",
    lat: 47.232939,
    lng: 6.037538,
    price: "17 € en prévente",
    thumb: "",
    description: "Nuit roots et dub avec Lion's Den, Jonah Dan, Jah Baker et Rootikal Vibes Hi Fi. Source : La Rodia."
  },
  {
    id: "tours-afterwork-traits-libres-2027-01-16",
    scene: "musique",
    city: "tours",
    category: "Musique",
    title: "Afterwork Traits Libres : Alvin Amaïzo et 50 jeunes de l'Aubrière",
    date: "2027-01-16",
    time: "18:30",
    place: "Le Temps Machine, 49 rue des Martyrs, 37300 Joué-lès-Tours",
    lat: 47.352104,
    lng: 0.664995,
    price: "Gratuit",
    thumb: "",
    description: "Vernissage de l'exposition « Caillasse » de Marion Legoff, concert pop et R&B d'Alvin Amaïzo avec 50 jeunes artistes, puis présentation du trimestre. Source : Le Temps Machine."
  },
  {
    id: "tours-dombrance-erna-2027-01-21",
    scene: "musique",
    city: "tours",
    category: "Musique",
    title: "Dombrance et Erna, soirée électro à l'Opéra",
    date: "2027-01-21",
    time: "20:00",
    place: "Grand Théâtre - Opéra de Tours, 34 rue de la Scellerie, 37000 Tours",
    lat: 47.394422,
    lng: 0.689971,
    price: "À partir de 28 €",
    thumb: "",
    description: "Soirée électro où le public danse sur la scène de l'Opéra. Placement libre, debout. Source : Le Temps Machine et Oazis."
  },
  {
    id: "tours-scene-ouverte-temps-machine-2027-01-28",
    scene: "musique",
    city: "tours",
    category: "Musique",
    title: "Scène ouverte au Temps Machine",
    date: "2027-01-28",
    time: "18:30",
    place: "Le Temps Machine, 49 rue des Martyrs, 37300 Joué-lès-Tours",
    lat: 47.352104,
    lng: 0.664995,
    price: "Gratuit",
    thumb: "",
    description: "Dix minutes par personne pour jouer ses morceaux, tous styles, jusqu'à 22h. Inscription à l'avance pour jouer. Source : Le Temps Machine."
  },
  {
    id: "tours-ligue-des-objets-2027-01-29",
    scene: "musique",
    city: "tours",
    category: "Musique",
    title: "La Ligue des Objets, TokChandail et Tribalism3",
    date: "2027-01-29",
    time: "20:00",
    place: "Le Temps Machine, 49 rue des Martyrs, 37300 Joué-lès-Tours",
    lat: 47.352104,
    lng: 0.664995,
    price: "À partir de 8 €",
    thumb: "",
    description: "Trois groupes entre pop, free-funk et musique hypnotique, avec Le Petit Faucheux. Ouverture des portes à 19h30. Source : Le Temps Machine et agendaculturel.fr."
  },
  {
    id: "amiens-basic-partner-2027-01-15",
    scene: "musique",
    city: "amiens",
    category: "Musique",
    title: "Basic Partner et Mega Surf",
    date: "2027-01-15",
    time: "20:00",
    place: "La Lune des Pirates, 17 quai Bélu, 80000 Amiens",
    lat: 49.896299,
    lng: 2.304671,
    price: "10 €, réduit 8 €",
    thumb: "",
    description: "Soirée « Joie de Recevoir » : rock alternatif et post-punk, au Club. Basic Partner joue à 21h30. Source : La Lune des Pirates."
  },
  {
    id: "amiens-vernissage-lou-lamenoise-2027-01-19",
    scene: "expo",
    city: "amiens",
    category: "Expo",
    title: "Vernissage de l'exposition de Lou Lamenoise",
    date: "2027-01-19",
    time: "18:00",
    place: "La Lune des Pirates, 17 quai Bélu, 80000 Amiens",
    lat: 49.896299,
    lng: 2.304671,
    price: "Gratuit",
    thumb: "",
    description: "Peintures, dessins et sculptures d'une artiste d'Amiens, autour des souvenirs d'enfance. Accès libre, au Club. Source : La Lune des Pirates."
  },
  {
    id: "metz-body-horror-2027-01-28",
    scene: "musique",
    city: "metz",
    category: "Musique",
    title: "Body Horror, Guadal Tejaz et Prairie Mairie",
    date: "2027-01-28",
    time: "20:30",
    place: "Les Trinitaires, 12 rue des Trinitaires, 57000 Metz",
    lat: 49.121131,
    lng: 6.179539,
    price: "De 6 à 7 €",
    thumb: "",
    description: "Body Horror, groupe de Londres, mélange post-punk et rythmes industriels. Concert debout, au Caveau. Ouverture des portes à 20h. Source : Cité musicale de Metz."
  },
  {
    id: "orleans-happy-new-prog-2027-01-08",
    scene: "musique",
    city: "orleans",
    category: "Musique",
    title: "Happy New Prog : galette, Soma Exe et DJ sets",
    date: "2027-01-08",
    time: "18:30",
    place: "L'Astrolabe, 1 rue Alexandre Avisse, 45000 Orléans",
    lat: 47.902855,
    lng: 1.893332,
    price: "Prix à vérifier",
    thumb: "",
    description: "Galette des « Queens », présentation des concerts du semestre, concert pop rock de Soma Exe, d'Orléans, et DJ sets. Source : L'Astrolabe."
  },
  {
    id: "orleans-panique-cine-concert-2027-01-24",
    scene: "famille",
    city: "orleans",
    category: "Famille",
    title: "Panique !! Ciné-concert",
    date: "2027-01-24",
    time: "15:30",
    place: "L'Astrolabe, 1 rue Alexandre Avisse, 45000 Orléans",
    lat: 47.902855,
    lng: 1.893332,
    price: "Prévente 10 €, enfant 8 €, sur place 12 €",
    thumb: "",
    description: "Trois courts films de la série « Panique au village », avec musique électro et pop jouée en direct. Environ 45 minutes, dès 6 ans. Ouverture des portes à 15h. Source : L'Astrolabe."
  },
  {
    id: "orleans-hip-hop-old-school-party-2027-01-30",
    scene: "festif",
    city: "orleans",
    category: "Soirée",
    title: "Hip Hop Old School Party, volume 3",
    date: "2027-01-30",
    time: "22:00",
    place: "L'Astrolabe, 1 rue Alexandre Avisse, 45000 Orléans",
    lat: 47.902855,
    lng: 1.893332,
    price: "Prévente 15 €, sur place 18 €",
    thumb: "",
    description: "Deux salles, l'une underground, l'autre de classiques, avec Dirty Swift, Captain Nemo, Drunkenmaster et Doc Jones. Source : L'Astrolabe."
  },
  {
    id: "annecy-open-platines-2027-01-07",
    scene: "festif",
    city: "annecy",
    category: "Soirée",
    title: "Open platines",
    date: "2027-01-07",
    time: "20:00",
    place: "Le Brise Glace, 54 bis rue des Marquisats, 74000 Annecy",
    lat: 45.893031,
    lng: 6.135651,
    price: "Gratuit",
    thumb: "",
    description: "Des DJ amateurs se succèdent, 45 minutes chacun, tous styles. Sans réservation pour le public, candidature en ligne pour mixer. Ouverture des portes à 19h30. Source : Le Brise Glace."
  },
  {
    id: "annecy-marche-illustration-2027-01-09",
    scene: "expo",
    city: "annecy",
    category: "Expo",
    title: "Marché de l'illustration",
    date: "2027-01-09",
    time: "15:00",
    place: "Le Brise Glace, 54 bis rue des Marquisats, 74000 Annecy",
    lat: 45.893031,
    lng: 6.135651,
    price: "Gratuit",
    thumb: "",
    description: "Affiches, fanzines et objets illustrés d'artistes d'Annecy, de 15h à 20h. Tournoi de dessin où le public vote, puis DJ set de 22h à minuit. Source : Le Brise Glace."
  },
  {
    id: "annecy-blind-test-party-2027-01-14",
    scene: "festif",
    city: "annecy",
    category: "Soirée",
    title: "Blind Test Party avec Harry Cover",
    date: "2027-01-14",
    time: "20:00",
    place: "Le Brise Glace, 54 bis rue des Marquisats, 74000 Annecy",
    lat: 45.893031,
    lng: 6.135651,
    price: "Gratuit",
    thumb: "",
    description: "Quiz musical en solo ou en équipe, sur les tubes des 50 dernières années. Sans réservation, à l'espace bar. Source : Le Brise Glace."
  },
  {
    id: "annecy-brunch-sober-dance-party-2027-01-16",
    scene: "festif",
    city: "annecy",
    category: "Soirée",
    title: "Brunch et Sober Dance Party avec Clem",
    date: "2027-01-16",
    time: "10:30",
    place: "Le Brise Glace, 54 bis rue des Marquisats, 74000 Annecy",
    lat: 45.893031,
    lng: 6.135651,
    price: "De 14 à 34 €",
    thumb: "",
    description: "Matinée de danse sans alcool ni téléphone à 10h30, puis brunch à 12h. Ouverture des portes à 10h15. Source : Le Brise Glace."
  },
  {
    id: "annecy-asil-d-ete-2027-01-20",
    scene: "musique",
    city: "annecy",
    category: "Musique",
    title: "Asil d'été et Hanä-he",
    date: "2027-01-20",
    time: "20:30",
    place: "Le Brise Glace, 54 bis rue des Marquisats, 74000 Annecy",
    lat: 45.893031,
    lng: 6.135651,
    price: "Gratuit",
    thumb: "",
    description: "Deux artistes de Haute-Savoie : indie soul en solo, puis pop mêlée de trip hop et d'influences latines. Sans réservation. Ouverture des portes à 20h. Source : Le Brise Glace."
  },
  {
    id: "annecy-kid-francescoli-2027-01-21",
    scene: "musique",
    city: "annecy",
    category: "Musique",
    title: "Kid Francescoli et Loupiot",
    date: "2027-01-21",
    time: "20:30",
    place: "Le Brise Glace, 54 bis rue des Marquisats, 74000 Annecy",
    lat: 45.893031,
    lng: 6.135651,
    price: "De 22 à 28 €",
    thumb: "",
    description: "Électro pop du producteur marseillais, avec Loupiot, projet électro d'Annecy, en première partie. Ouverture des portes à 20h. Source : Le Brise Glace."
  },
  {
    id: "annecy-rap-challenge-2027-01-27",
    scene: "musique",
    city: "annecy",
    category: "Musique",
    title: "Rap Challenge : open mic",
    date: "2027-01-27",
    time: "20:30",
    place: "Le Brise Glace, 54 bis rue des Marquisats, 74000 Annecy",
    lat: 45.893031,
    lng: 6.135651,
    price: "Gratuit",
    thumb: "",
    description: "Scène ouverte rap, étape d'un tremplin. Sans réservation. Inscription des rappeurs sur place dès 20h, 15 places. Source : Le Brise Glace."
  },
  {
    id: "annecy-ekla-2027-01-30",
    scene: "famille",
    city: "annecy",
    category: "Famille",
    title: "EKLA ! par Turnsteak",
    date: "2027-01-30",
    time: "11:00",
    place: "Le Brise Glace, 54 bis rue des Marquisats, 74000 Annecy",
    lat: 45.893031,
    lng: 6.135651,
    price: "8 €",
    thumb: "",
    description: "Concert autour d'un grand livre en relief, avec images projetées et musique électronique en direct. Dès 4 ans, 40 minutes. Ouverture des portes à 10h30. Source : Le Brise Glace."
  },
  {
    id: "stetienne-mpl-2027-01-21",
    scene: "musique",
    city: "stetienne",
    category: "Musique",
    title: "MPL et Lisa Claudie",
    date: "2027-01-21",
    time: "20:30",
    place: "Le Fil, 20 boulevard Thiers, 42000 Saint-Étienne",
    lat: 45.449876,
    lng: 4.390729,
    price: "30 €, réduit 28 €",
    thumb: "",
    description: "Chanson pop du groupe grenoblois MPL, à 21h30, après Lisa Claudie à 20h30. 2 € de plus sur place. Ouverture des portes à 19h30. Source : Le Fil."
  },
  {
    id: "stetienne-zamdane-2027-01-22",
    scene: "musique",
    city: "stetienne",
    category: "Musique",
    title: "Zamdane, le spectacle Rahma",
    date: "2027-01-22",
    time: "20:30",
    place: "Le Fil, 20 boulevard Thiers, 42000 Saint-Étienne",
    lat: 45.449876,
    lng: 4.390729,
    price: "27 €, réduit 25 €",
    thumb: "",
    description: "Le rappeur présente la création autour de son dernier album, à 21h30 après une première partie. Date reportée du 10 avril 2026, les billets restent valables. 2 € de plus sur place. Source : Le Fil."
  },
  {
    id: "stetienne-hacenoba-salsa-2027-01-23",
    scene: "musique",
    city: "stetienne",
    category: "Musique",
    title: "Hacenoba Salsa et DJ Ré Mi",
    date: "2027-01-23",
    time: "20:30",
    place: "Le Fil, 20 boulevard Thiers, 42000 Saint-Étienne",
    lat: 45.449876,
    lng: 4.390729,
    price: "15 €, réduit 13 €",
    thumb: "",
    description: "Cours de salsa à 20h, puis concert avec des écoles de danse de la région sur scène. 2 € de plus sur place. Ouverture des portes à 19h30. Source : Le Fil."
  },
  {
    id: "lorient-forever-pavot-2027-01-29",
    scene: "musique",
    city: "lorient",
    category: "Musique",
    title: "Forever Pavot",
    date: "2027-01-29",
    time: "20:30",
    place: "Hydrophone, 11 rue Honoré d'Estienne d'Orves, 56100 Lorient",
    lat: 47.730937,
    lng: -3.373103,
    price: "Prévente 18 €, réduit 12 €",
    thumb: "",
    description: "Le trio d'Emile Sornin joue avec Melchior, un robot qui chante. Dans le cadre du festival Manipulsations. Source : Hydrophone."
  },
  {
    id: "tours-ekla-2027-01-13",
    scene: "famille",
    city: "tours",
    category: "Famille",
    title: "EKLA ! par Turnsteak",
    date: "2027-01-13",
    time: "11:00",
    place: "Espace musical et vocal Ockeghem, 15 place de Châteauneuf, 37000 Tours",
    lat: 47.393679,
    lng: 0.682562,
    price: "5 €",
    thumb: "",
    description: "Deux séances, à 11h et à 16h. Grand livre en relief, vidéo animée et musique électro jouée en direct. Dès 4 ans, 40 minutes. Source : Le Temps Machine et agendaculturel.fr."
  },
  {
    id: "angers-pomme-2027-02-04",
    scene: "musique",
    city: "angers",
    category: "Musique",
    title: "COMPLET - Pomme et Bells Larsen",
    date: "2027-02-04",
    time: "20:30",
    place: "Le Chabada, 56 boulevard du Doyenné, 49100 Angers",
    lat: 47.488403,
    lng: -0.536149,
    price: "De 34 à 42 €",
    thumb: "",
    description: "Chanson. Concert complet selon la salle. Ouverture des portes à 19h45. Source : Le Chabada."
  },
  {
    id: "angers-loire-valley-calypsos-2027-02-05",
    scene: "musique",
    city: "angers",
    category: "Musique",
    title: "The Loire Valley Calypsos, la dernière",
    date: "2027-02-05",
    time: "20:30",
    place: "Le Chabada, 56 boulevard du Doyenné, 49100 Angers",
    lat: 47.488403,
    lng: -0.536149,
    price: "Prévente 11 €, réduit 9 €, sur place 14 €",
    thumb: "",
    description: "Soirée d'adieu du groupe aux rythmes des Caraïbes, avec des invités, puis DJ set de Rotunda Breaks. Ouverture des portes à 19h45. Source : Le Chabada."
  },
  {
    id: "angers-xavier-belrose-2027-02-10",
    scene: "musique",
    city: "angers",
    category: "Musique",
    title: "Rencontre avec Xavier Belrose, « Le Boulon »",
    date: "2027-02-10",
    time: "18:30",
    place: "Le Chabada, 56 boulevard du Doyenné, 49100 Angers",
    lat: 47.488403,
    lng: -0.536149,
    price: "Gratuit",
    thumb: "",
    description: "Rencontre à La Cohue, l'espace bar du Chabada. Source : Le Chabada."
  },
  {
    id: "angers-1984-rubin-steiner-2027-02-11",
    scene: "musique",
    city: "angers",
    category: "Musique",
    title: "1984, par Rubin Steiner et Nicolas Martel",
    date: "2027-02-11",
    time: "20:30",
    place: "Le Chabada, 56 boulevard du Doyenné, 49100 Angers",
    lat: 47.488403,
    lng: -0.536149,
    price: "Prévente 12 €, réduit 9 €, sur place 15 €",
    thumb: "",
    description: "Le roman de George Orwell adapté en musique électronique. Ouverture des portes à 19h45. Source : Le Chabada."
  },
  {
    id: "angers-lila-may-2027-02-12",
    scene: "musique",
    city: "angers",
    category: "Musique",
    title: "Lila-May et Eva Luna",
    date: "2027-02-12",
    time: "20:30",
    place: "Le Chabada, 56 boulevard du Doyenné, 49100 Angers",
    lat: 47.488403,
    lng: -0.536149,
    price: "Prévente 19 €, réduit 16 €, sur place 22 €",
    thumb: "",
    description: "La jeune chanteuse angevine de soul jazz joue à domicile. Ouverture des portes à 19h45. Source : Le Chabada."
  },
  {
    id: "angers-shred-fest-2027-02-13",
    scene: "musique",
    city: "angers",
    category: "Musique",
    title: "Shred Fest : Obscura, Pestilence, Cryptic Shift, Thus, DVRK",
    date: "2027-02-13",
    time: "18:30",
    place: "Le Chabada, 56 boulevard du Doyenné, 49100 Angers",
    lat: 47.488403,
    lng: -0.536149,
    price: "Prévente 27,50 €, sur place 30,50 €",
    thumb: "",
    description: "Soirée métal avec cinq groupes. Source : Le Chabada."
  },
  {
    id: "angers-dominique-a-2027-02-17",
    scene: "musique",
    city: "angers",
    category: "Musique",
    title: "Dominique A et Lou Leon",
    date: "2027-02-17",
    time: "20:30",
    place: "Le Chabada, 56 boulevard du Doyenné, 49100 Angers",
    lat: 47.488403,
    lng: -0.536149,
    price: "Prévente 32 €, réduit 29 €, sur place 35 €",
    thumb: "",
    description: "Chanson française, avec Lou Leon en première partie. Ouverture des portes à 19h45. Source : Le Chabada."
  },
  {
    id: "angers-apero-chab-2027-02-18",
    scene: "festif",
    city: "angers",
    category: "Soirée",
    title: "L'Apéro Chab : blind test « Les couleurs »",
    date: "2027-02-18",
    time: "18:30",
    place: "Le Chabada, 56 boulevard du Doyenné, 49100 Angers",
    lat: 47.488403,
    lng: -0.536149,
    price: "Gratuit",
    thumb: "",
    description: "Quiz musical au Chabada, en début de soirée. Source : Le Chabada."
  },
  {
    id: "angers-pete-byrd-2027-02-24",
    scene: "musique",
    city: "angers",
    category: "Musique",
    title: "Pete Byrd & The River Sons",
    date: "2027-02-24",
    time: "19:15",
    place: "Le Chabada, 56 boulevard du Doyenné, 49100 Angers",
    lat: 47.488403,
    lng: -0.536149,
    price: "7 €, réduit 4 €, gratuit pour les moins de 12 ans",
    thumb: "",
    description: "Apéro-concert pop et folk pour la sortie du disque du chanteur angevin. Ouverture des portes à 18h30. Source : Le Chabada."
  },
  {
    id: "angers-edemzi-2027-02-25",
    scene: "famille",
    city: "angers",
    category: "Famille",
    title: "Edemzi, « Terre sonore à trois corps »",
    date: "2027-02-25",
    time: "14:30",
    place: "Le Chabada, 56 boulevard du Doyenné, 49100 Angers",
    lat: 47.488403,
    lng: -0.536149,
    price: "9 €",
    thumb: "",
    description: "Spectacle musical jeune public, dès 6 ans. Deux séances, à 14h30 et à 18h. Source : Le Chabada."
  },
  {
    id: "besancon-rodiatheque-winehouse-2027-02-02",
    scene: "musique",
    city: "besancon",
    category: "Musique",
    title: "Rodiathèque : un portrait d'Amy Winehouse",
    date: "2027-02-02",
    time: "18:30",
    place: "La Rodia, 4 avenue de Chardonnet, 25000 Besançon",
    lat: 47.232939,
    lng: 6.037538,
    price: "Gratuit",
    thumb: "",
    description: "Rendez-vous autour de la chanteuse Amy Winehouse. Source : La Rodia."
  },
  {
    id: "besancon-acid-arab-2027-02-04",
    scene: "musique",
    city: "besancon",
    category: "Musique",
    title: "Acid Arab et Mula",
    date: "2027-02-04",
    time: "20:30",
    place: "La Rodia, 4 avenue de Chardonnet, 25000 Besançon",
    lat: 47.232939,
    lng: 6.037538,
    price: "Prévente 25 €",
    thumb: "",
    description: "Musique électronique mêlée d'influences orientales et nord-africaines, avec le DJ Mula. Source : La Rodia."
  },
  {
    id: "besancon-bongeziwe-mabandla-2027-02-05",
    scene: "musique",
    city: "besancon",
    category: "Musique",
    title: "Bongeziwe Mabandla et Nosfell",
    date: "2027-02-05",
    time: "20:30",
    place: "La Rodia, 4 avenue de Chardonnet, 25000 Besançon",
    lat: 47.232939,
    lng: 6.037538,
    price: "Prévente 20 €",
    thumb: "",
    description: "Le chanteur sud-africain partage la soirée avec Nosfell. Source : La Rodia."
  },
  {
    id: "besancon-rodiatheque-punk-2027-02-09",
    scene: "musique",
    city: "besancon",
    category: "Musique",
    title: "Rodiathèque : punk, épisode 3",
    date: "2027-02-09",
    time: "19:00",
    place: "La Rodia, 4 avenue de Chardonnet, 25000 Besançon",
    lat: 47.232939,
    lng: 6.037538,
    price: "Gratuit",
    thumb: "",
    description: "Rendez-vous autour de l'histoire du punk. Source : La Rodia."
  },
  {
    id: "besancon-and-also-the-trees-2027-02-11",
    scene: "musique",
    city: "besancon",
    category: "Musique",
    title: "And Also The Trees et Catherine Graindorge",
    date: "2027-02-11",
    time: "20:30",
    place: "La Rodia, 4 avenue de Chardonnet, 25000 Besançon",
    lat: 47.232939,
    lng: 6.037538,
    price: "Prévente 20 €",
    thumb: "",
    description: "Le groupe de rock coldwave, avec la violoniste belge Catherine Graindorge. Source : La Rodia."
  },
  {
    id: "besancon-piel-2027-02-18",
    scene: "musique",
    city: "besancon",
    category: "Musique",
    title: "COMPLET - Sortie de chantier : Piel",
    date: "2027-02-18",
    time: "19:00",
    place: "La Rodia, 4 avenue de Chardonnet, 25000 Besançon",
    lat: 47.232939,
    lng: 6.037538,
    price: "Gratuit",
    thumb: "",
    description: "Concert gratuit de fin de résidence, complet selon la salle. Source : La Rodia."
  },
  {
    id: "besancon-teddybear-2027-02-19",
    scene: "musique",
    city: "besancon",
    category: "Musique",
    title: "COMPLET - Supernova #4 : TeddyBear",
    date: "2027-02-19",
    time: "20:30",
    place: "La Rodia, 4 avenue de Chardonnet, 25000 Besançon",
    lat: 47.232939,
    lng: 6.037538,
    price: "24 €",
    thumb: "",
    description: "Concert complet selon la salle. Source : La Rodia."
  },
  {
    id: "besancon-messe-bass-2027-02-20",
    scene: "festif",
    city: "besancon",
    category: "Soirée",
    title: "Messe Bass #3",
    date: "2027-02-20",
    time: "22:00",
    place: "La Rodia, 4 avenue de Chardonnet, 25000 Besançon",
    lat: 47.232939,
    lng: 6.037538,
    price: "Prévente 18 €",
    thumb: "",
    description: "Soirée bass music. Source : La Rodia."
  },
  {
    id: "besancon-proudhon-2027-02-26",
    scene: "musique",
    city: "besancon",
    category: "Musique",
    title: "COMPLET - Proudhon, Gravekvlt et In Der Welt",
    date: "2027-02-26",
    time: "20:30",
    place: "La Rodia, 4 avenue de Chardonnet, 25000 Besançon",
    lat: 47.232939,
    lng: 6.037538,
    price: "Prévente 15 €",
    thumb: "",
    description: "Soirée métal pour la sortie du disque de Proudhon, complète selon la salle. Source : La Rodia."
  },
  {
    id: "stetienne-pomme-2027-02-03",
    scene: "musique",
    city: "stetienne",
    category: "Musique",
    title: "Pomme et Bells Larsen",
    date: "2027-02-03",
    time: "20:30",
    place: "Le Fil, 20 boulevard Thiers, 42000 Saint-Étienne",
    lat: 45.449876,
    lng: 4.390729,
    price: "36 €, réduit 34 €",
    thumb: "",
    description: "Chanson, avec Bells Larsen en première partie. 2 € de plus sur place. Ouverture des portes à 19h30. Source : Le Fil."
  },
  {
    id: "stetienne-kepa-2027-02-04",
    scene: "musique",
    city: "stetienne",
    category: "Musique",
    title: "Kēpa : ciné-concert allongé",
    date: "2027-02-04",
    time: "20:00",
    place: "Le Fil, 20 boulevard Thiers, 42000 Saint-Étienne",
    lat: 45.449876,
    lng: 4.390729,
    price: "12 €, réduit 10 €",
    thumb: "",
    description: "Ciné-concert « Soul Wash Services », à écouter allongé. Source : Le Fil."
  },
  {
    id: "stetienne-hld-26keuss-2027-02-05",
    scene: "musique",
    city: "stetienne",
    category: "Musique",
    title: "HLD et 26keuss",
    date: "2027-02-05",
    time: "20:30",
    place: "Le Fil, 20 boulevard Thiers, 42000 Saint-Étienne",
    lat: 45.449876,
    lng: 4.390729,
    price: "20 €, réduit 18 €",
    thumb: "",
    description: "Soirée à deux affiches. Source : Le Fil."
  },
  {
    id: "stetienne-ptite-fumee-2027-02-12",
    scene: "musique",
    city: "stetienne",
    category: "Musique",
    title: "La P'tite Fumée et CT-84",
    date: "2027-02-12",
    time: "20:30",
    place: "Le Fil, 20 boulevard Thiers, 42000 Saint-Étienne",
    lat: 45.449876,
    lng: 4.390729,
    price: "24 €, réduit 22 €",
    thumb: "",
    description: "Transe acoustique aux instruments atypiques. 2 € de plus sur place. Ouverture des portes à 19h30. Source : Le Fil."
  },
  {
    id: "stetienne-lee-fields-2027-02-20",
    scene: "musique",
    city: "stetienne",
    category: "Musique",
    title: "Lee Fields et Indawa",
    date: "2027-02-20",
    time: "20:30",
    place: "Le Fil, 20 boulevard Thiers, 42000 Saint-Étienne",
    lat: 45.449876,
    lng: 4.390729,
    price: "28 €, réduit 26 €",
    thumb: "",
    description: "Le chanteur de soul américain, avec Indawa, entre jazz et soul. 2 € de plus sur place. Ouverture des portes à 19h30. Source : Le Fil."
  },
  {
    id: "stetienne-vulves-assassines-2027-02-27",
    scene: "musique",
    city: "stetienne",
    category: "Musique",
    title: "Vulves Assassines et Monika",
    date: "2027-02-27",
    time: "20:30",
    place: "Le Fil, 20 boulevard Thiers, 42000 Saint-Étienne",
    lat: 45.449876,
    lng: 4.390729,
    price: "20 €, réduit 18 €",
    thumb: "",
    description: "Punk-rap, à 21h30 après la première partie. 2 € de plus sur place. Ouverture des portes à 19h30. Source : Le Fil."
  },
  {
    id: "reims-seb-brun-2027-02-02",
    scene: "musique",
    city: "reims",
    category: "Musique",
    title: "Seb Brun : Murmurations",
    date: "2027-02-02",
    time: "20:00",
    place: "La Cartonnerie, 84 rue du Docteur Lemoine, 51100 Reims",
    lat: 49.268161,
    lng: 4.035903,
    price: "10 €",
    thumb: "",
    description: "Concert-performance entre improvisation, électronique et voix, inspiré du vol des étourneaux. Festival Faraway. Source : La Cartonnerie."
  },
  {
    id: "reims-dj-likorn-2027-02-03",
    scene: "famille",
    city: "reims",
    category: "Famille",
    title: "DJ Likorn",
    date: "2027-02-03",
    time: "18:30",
    place: "La Cartonnerie, 84 rue du Docteur Lemoine, 51100 Reims",
    lat: 49.268161,
    lng: 4.035903,
    price: "8 €, enfant 5 €",
    thumb: "",
    description: "Bal familial, du maloya au rock et à l'électro, dès 4 ans. Festival Faraway. Source : La Cartonnerie."
  },
  {
    id: "reims-inouis-printemps-bourges-2027-02-04",
    scene: "musique",
    city: "reims",
    category: "Musique",
    title: "Les Inouïs du Printemps de Bourges : audition Champagne-Ardenne",
    date: "2027-02-04",
    time: "18:30",
    place: "La Cartonnerie, 84 rue du Docteur Lemoine, 51100 Reims",
    lat: 49.268161,
    lng: 4.035903,
    price: "Gratuit",
    thumb: "",
    description: "Concerts des groupes de la région qui tentent leur chance pour le Printemps de Bourges. Source : La Cartonnerie."
  },
  {
    id: "reims-ateliers-slam-2027-02-09",
    scene: "musique",
    city: "reims",
    category: "Musique",
    title: "Les ateliers slam.com",
    date: "2027-02-09",
    time: "20:00",
    place: "La Cartonnerie, 84 rue du Docteur Lemoine, 51100 Reims",
    lat: 49.268161,
    lng: 4.035903,
    price: "Gratuit",
    thumb: "",
    description: "Atelier d'écriture et de scène autour du slam. Source : La Cartonnerie."
  },
  {
    id: "reims-combuzik-2027-02-20",
    scene: "festif",
    city: "reims",
    category: "Soirée",
    title: "Combuzik",
    date: "2027-02-20",
    time: "21:00",
    place: "La Cartonnerie, 84 rue du Docteur Lemoine, 51100 Reims",
    lat: 49.268161,
    lng: 4.035903,
    price: "Prévente 20 €, réduit 18 €, sur place 22 €",
    thumb: "",
    description: "Nuit hard techno et hard trance, pendant 6 heures. Source : La Cartonnerie."
  },
  {
    id: "tours-tackt-53-2027-02-04",
    scene: "musique",
    city: "tours",
    category: "Musique",
    title: "Tackt #53 : Anne-Sõphie, Carla Simeon et Fanny Perrier Rochas",
    date: "2027-02-04",
    time: "19:30",
    place: "Espace musical et vocal Ockeghem, 15 place de Châteauneuf, 37000 Tours",
    lat: 47.393679,
    lng: 0.682562,
    price: "Prix à vérifier",
    thumb: "",
    description: "Soirée hors les murs du Temps Machine. Source : Le Temps Machine."
  },
  {
    id: "tours-pamela-2027-02-05",
    scene: "musique",
    city: "tours",
    category: "Musique",
    title: "Pamela",
    date: "2027-02-05",
    time: "20:00",
    place: "Le Temps Machine, 49 rue des Martyrs, 37300 Joué-lès-Tours",
    lat: 47.352104,
    lng: 0.664995,
    price: "Dès 8 €",
    thumb: "",
    description: "Pop électro. Ouverture des portes à 19h30, placement libre et debout. Source : Le Temps Machine et agendaculturel.fr."
  },
  {
    id: "tours-camilla-sparksss-2027-02-12",
    scene: "musique",
    city: "tours",
    category: "Musique",
    title: "Camilla Sparksss et Suzanne Landier",
    date: "2027-02-12",
    time: "19:30",
    place: "Le Temps Machine, 49 rue des Martyrs, 37300 Joué-lès-Tours",
    lat: 47.352104,
    lng: 0.664995,
    price: "Dès 8 €",
    thumb: "",
    description: "Soirée de sortie de disque de Suzanne Landier. Source : Le Temps Machine et agendaculturel.fr."
  },
  {
    id: "tours-poupee-triste-2027-02-13",
    scene: "musique",
    city: "tours",
    category: "Musique",
    title: "Poupée Triste et Arkange",
    date: "2027-02-13",
    time: "19:30",
    place: "Le Temps Machine, 49 rue des Martyrs, 37300 Joué-lès-Tours",
    lat: 47.352104,
    lng: 0.664995,
    price: "Dès 5 €",
    thumb: "",
    description: "Soirée de sortie de disque de Poupée Triste. Source : Le Temps Machine et agendaculturel.fr."
  },
  {
    id: "poitiers-la-fabuleuse-histoire-de-l-opera-c-2027-01-07",
    scene: "spectacle",
    city: "poitiers",
    category: "Spectacle",
    title: "La Fabuleuse Histoire de l'Opéra-Comique",
    date: "2027-01-07",
    time: "20:00",
    place: "TAP, Théâtre Auditorium de Poitiers, 6 rue de la Marne, 86000 Poitiers",
    lat: 46.583632,
    lng: 0.338726,
    price: "Dès 13 €",
    thumb: "",
    description: "Spectacle musical sur l'histoire de l'Opéra-Comique, à voir en famille. Source : TAP et agendaculturel.fr."
  },
  {
    id: "poitiers-la-fabuleuse-histoire-de-l-opera-c-2027-01-08",
    scene: "spectacle",
    city: "poitiers",
    category: "Spectacle",
    title: "La Fabuleuse Histoire de l'Opéra-Comique",
    date: "2027-01-08",
    time: "20:00",
    place: "TAP, Théâtre Auditorium de Poitiers, 6 rue de la Marne, 86000 Poitiers",
    lat: 46.583632,
    lng: 0.338726,
    price: "Dès 13 €",
    thumb: "",
    description: "Spectacle musical sur l'histoire de l'Opéra-Comique, à voir en famille. Source : TAP et agendaculturel.fr."
  },
  {
    id: "poitiers-les-vepres-de-monteverdi-2027-01-12",
    scene: "musique",
    city: "poitiers",
    category: "Musique classique",
    title: "Les Vêpres de Monteverdi",
    date: "2027-01-12",
    time: "20:00",
    place: "TAP, Théâtre Auditorium de Poitiers, 6 rue de la Marne, 86000 Poitiers",
    lat: 46.583632,
    lng: 0.338726,
    price: "Dès 13 €",
    thumb: "",
    description: "Les célèbres Vêpres de Claudio Monteverdi, concert de musique baroque au TAP. Source : TAP et agendaculturel.fr."
  },
  {
    id: "poitiers-dual-claire-bergerault-et-christop-2027-01-18",
    scene: "famille",
    city: "poitiers",
    category: "Famille",
    title: "Dual, Claire Bergerault et Christophe Macé",
    date: "2027-01-18",
    time: "19:30",
    place: "TAP, Théâtre Auditorium de Poitiers, 6 rue de la Marne, 86000 Poitiers",
    lat: 46.583632,
    lng: 0.338726,
    price: "Dès 5 €",
    thumb: "",
    description: "Elle chante et joue pendant qu'il construit des sculptures en bois. 30 minutes, dès 6 ans. Source : TAP et agendaculturel.fr."
  },
  {
    id: "poitiers-tambour-de-pan-aurelien-gignoux-2027-01-19",
    scene: "musique",
    city: "poitiers",
    category: "Musique",
    title: "Tambour de Pan, Aurélien Gignoux",
    date: "2027-01-19",
    time: "20:00",
    place: "TAP, Théâtre Auditorium de Poitiers, 6 rue de la Marne, 86000 Poitiers",
    lat: 46.583632,
    lng: 0.338726,
    price: "Dès 10 €",
    thumb: "",
    description: "Solo de percussions autour du monde animal. 1h20 avec entracte, dès 8 ans. Source : TAP et agendaculturel.fr."
  },
  {
    id: "poitiers-herve-x-mazelfreten-2027-01-21",
    scene: "spectacle",
    city: "poitiers",
    category: "Danse",
    title: "Hervé x MazelFreten",
    date: "2027-01-21",
    time: "21:00",
    place: "TAP, Théâtre Auditorium de Poitiers, 6 rue de la Marne, 86000 Poitiers",
    lat: 46.583632,
    lng: 0.338726,
    price: "Dès 15 €",
    thumb: "",
    description: "Concert dansé : le chanteur Hervé et le duo MazelFreten, entre hip-hop et électro. Dès 8 ans. Source : TAP et agendaculturel.fr."
  },
  {
    id: "poitiers-tomber-sans-bruit-2027-01-21",
    scene: "spectacle",
    city: "poitiers",
    category: "Théâtre",
    title: "Tomber sans bruit",
    date: "2027-01-21",
    time: "19:00",
    place: "TAP, Théâtre Auditorium de Poitiers, 6 rue de la Marne, 86000 Poitiers",
    lat: 46.583632,
    lng: 0.338726,
    price: "Dès 5 €",
    thumb: "",
    description: "Des mannequins de magasin racontent des licenciements, d'après la faillite d'un groupe de prêt-à-porter. 55 minutes, dès 12 ans. Source : TAP et agendaculturel.fr."
  },
  {
    id: "poitiers-tomber-sans-bruit-2027-01-22",
    scene: "spectacle",
    city: "poitiers",
    category: "Théâtre",
    title: "Tomber sans bruit",
    date: "2027-01-22",
    time: "19:00",
    place: "TAP, Théâtre Auditorium de Poitiers, 6 rue de la Marne, 86000 Poitiers",
    lat: 46.583632,
    lng: 0.338726,
    price: "Dès 5 €",
    thumb: "",
    description: "Des mannequins de magasin racontent des licenciements, d'après la faillite d'un groupe de prêt-à-porter. 55 minutes, dès 12 ans. Source : TAP et agendaculturel.fr."
  },
  {
    id: "poitiers-les-metamorphoses-bastien-david-et-2027-01-23",
    scene: "musique",
    city: "poitiers",
    category: "Musique",
    title: "Les Métamorphoses, Bastien David et Les Insectes",
    date: "2027-01-23",
    time: "18:00",
    place: "TAP, Théâtre Auditorium de Poitiers, 6 rue de la Marne, 86000 Poitiers",
    lat: 46.583632,
    lng: 0.338726,
    price: "Dès 10 €",
    thumb: "",
    description: "Six percussionnistes sur un clavier circulaire de 216 lames d'acier. 1h, dès 5 ans. Source : TAP et agendaculturel.fr."
  },
  {
    id: "poitiers-cherubini-berlioz-schumann-avec-ve-2027-01-26",
    scene: "musique",
    city: "poitiers",
    category: "Musique classique",
    title: "Cherubini, Berlioz, Schumann, avec Véronique Gens",
    date: "2027-01-26",
    time: "20:00",
    place: "TAP, Théâtre Auditorium de Poitiers, 6 rue de la Marne, 86000 Poitiers",
    lat: 46.583632,
    lng: 0.338726,
    price: "Dès 13 €",
    thumb: "",
    description: "Concert de l'Orchestre de chambre Nouvelle-Aquitaine. Source : TAP et agendaculturel.fr."
  },
  {
    id: "poitiers-la-loi-du-marche-elise-noiraud-2027-01-28",
    scene: "spectacle",
    city: "poitiers",
    category: "Théâtre",
    title: "La Loi du marché, Élise Noiraud",
    date: "2027-01-28",
    time: "19:30",
    place: "TAP, Théâtre Auditorium de Poitiers, 6 rue de la Marne, 86000 Poitiers",
    lat: 46.583632,
    lng: 0.338726,
    price: "Dès 10 €",
    thumb: "",
    description: "Le film de Stéphane Brizé adapté au théâtre : une ancienne ouvrière devient agente de sécurité. Source : agendaculturel.fr."
  },
  {
    id: "poitiers-cantates-de-bach-il-convito-et-mau-2027-02-04",
    scene: "musique",
    city: "poitiers",
    category: "Musique classique",
    title: "Cantates de Bach, Il Convito et Maude Gratton",
    date: "2027-02-04",
    time: "20:00",
    place: "TAP, Théâtre Auditorium de Poitiers, 6 rue de la Marne, 86000 Poitiers",
    lat: 46.583632,
    lng: 0.338726,
    price: "Dès 13 €",
    thumb: "",
    description: "Des cantates de Jean-Sébastien Bach par l'ensemble Il Convito et Maude Gratton, au TAP. Source : agendaculturel.fr."
  },
  {
    id: "poitiers-charlot-s-amuse-cine-concert-2027-02-16",
    scene: "famille",
    city: "poitiers",
    category: "Famille",
    title: "Charlot s'amuse, ciné-concert",
    date: "2027-02-16",
    time: "14:30",
    place: "TAP, Théâtre Auditorium de Poitiers, 6 rue de la Marne, 86000 Poitiers",
    lat: 46.583632,
    lng: 0.338726,
    price: "Dès 5 €",
    thumb: "",
    description: "Trois courts films muets de Charlie Chaplin, avec la musique du collectif Pigments jouée en direct. 1h15, dès 5 ans. Source : agendaculturel.fr."
  },
  {
    id: "poitiers-ben-plg-2027-01-15",
    scene: "musique",
    city: "poitiers",
    category: "Musique",
    title: "BEN plg",
    date: "2027-01-15",
    time: "20:30",
    place: "Le Confort Moderne, 185 rue du Faubourg du Pont-Neuf, 86000 Poitiers",
    lat: 46.572721,
    lng: 0.359687,
    price: "Dès 3,50 €",
    thumb: "",
    description: "Le rappeur BEN plg en concert au Confort Moderne, à Poitiers. Source : agendaculturel.fr."
  },
  {
    id: "poitiers-bibi-club-et-jokari-2027-02-05",
    scene: "musique",
    city: "poitiers",
    category: "Musique",
    title: "Bibi Club et Jokari",
    date: "2027-02-05",
    time: "20:30",
    place: "Le Confort Moderne, 185 rue du Faubourg du Pont-Neuf, 86000 Poitiers",
    lat: 46.572721,
    lng: 0.359687,
    price: "Dès 3,50 €",
    thumb: "",
    description: "Le duo Bibi Club mêle avant-pop et musiques électroniques. Source : agendaculturel.fr."
  },
  {
    id: "poitiers-il-est-vilaine-2027-02-13",
    scene: "musique",
    city: "poitiers",
    category: "Musique",
    title: "Il Est Vilaine",
    date: "2027-02-13",
    time: "20:30",
    place: "Le Confort Moderne, 185 rue du Faubourg du Pont-Neuf, 86000 Poitiers",
    lat: 46.572721,
    lng: 0.359687,
    price: "Dès 3,50 €",
    thumb: "",
    description: "Soirée de musique électronique avec Il Est Vilaine, au Confort Moderne. Source : agendaculturel.fr."
  },
  {
    id: "poitiers-artuan-de-lierree-2027-01-14",
    scene: "musique",
    city: "poitiers",
    category: "Musique",
    title: "Artuan de Lierrée",
    date: "2027-01-14",
    time: "20:30",
    place: "Auditorium Saint-Germain, 5 rue Franklin, 86000 Poitiers",
    lat: 46.586654,
    lng: 0.343305,
    price: "Dès 3,50 €",
    thumb: "",
    description: "Concert d'Artuan de Lierrée à l'auditorium du conservatoire de Poitiers. Source : agendaculturel.fr."
  },
  {
    id: "poitiers-journees-de-la-musique-de-chambre-2027-01-19",
    scene: "musique",
    city: "poitiers",
    category: "Musique classique",
    title: "Journées de la musique de chambre",
    date: "2027-01-19",
    time: "12:30",
    place: "Auditorium Saint-Germain, 5 rue Franklin, 86000 Poitiers",
    lat: 46.586654,
    lng: 0.343305,
    price: "Gratuit",
    thumb: "",
    description: "Jeunes artistes et étudiants jouent la musique de chambre, du XVIIe siècle à aujourd'hui. Concerts à 12h30, 18h30 et 20h, dont certains dans d'autres lieux partenaires : vérifier le lieu de chaque concert. Source : agendaculturel.fr."
  },
  {
    id: "poitiers-journees-de-la-musique-de-chambre-2027-01-21",
    scene: "musique",
    city: "poitiers",
    category: "Musique classique",
    title: "Journées de la musique de chambre",
    date: "2027-01-21",
    time: "12:30",
    place: "Auditorium Saint-Germain, 5 rue Franklin, 86000 Poitiers",
    lat: 46.586654,
    lng: 0.343305,
    price: "Gratuit",
    thumb: "",
    description: "Jeunes artistes et étudiants jouent la musique de chambre, du XVIIe siècle à aujourd'hui. Concerts à 12h30, 18h30 et 20h, dont certains dans d'autres lieux partenaires : vérifier le lieu de chaque concert. Source : agendaculturel.fr."
  },
  {
    id: "poitiers-journees-de-la-musique-de-chambre-2027-01-20",
    scene: "musique",
    city: "poitiers",
    category: "Musique classique",
    title: "Journées de la musique de chambre",
    date: "2027-01-20",
    time: "12:30",
    place: "Auditorium Saint-Germain, 5 rue Franklin, 86000 Poitiers",
    lat: 46.586654,
    lng: 0.343305,
    price: "Gratuit",
    thumb: "",
    description: "Jeunes artistes et étudiants jouent la musique de chambre, du XVIIe siècle à aujourd'hui. Concerts à 12h30, 15h, 17h, 18h30 et 20h, dont certains dans d'autres lieux partenaires : vérifier le lieu de chaque concert. Source : agendaculturel.fr."
  },
  {
    id: "poitiers-nuit-des-chanteuses-seules-2027-01-16",
    scene: "musique",
    city: "poitiers",
    category: "Musique",
    title: "Nuit des chanteuses seules",
    date: "2027-01-16",
    time: "20:30",
    place: "Maison des 3 Quartiers, 23 rue du Général Sarrail, 86000 Poitiers",
    lat: 46.5894,
    lng: 0.342703,
    price: "Dès 3,50 €",
    thumb: "",
    description: "Dixième édition de cette soirée de concerts, à la Maison des 3 Quartiers de Poitiers. Source : agendaculturel.fr."
  },
  {
    id: "poitiers-brume-sieste-musicale-2027-02-07",
    scene: "musique",
    city: "poitiers",
    category: "Musique",
    title: "BruMe, sieste musicale",
    date: "2027-02-07",
    time: "14:00",
    place: "Maison des 3 Quartiers, 23 rue du Général Sarrail, 86000 Poitiers",
    lat: 46.5894,
    lng: 0.342703,
    price: "Dès 3,50 €",
    thumb: "",
    description: "Un trio pour un voyage sonore et un moment de détente. Deux séances : 14h et 16h. Source : agendaculturel.fr."
  },
  {
    id: "perpignan-alive-avec-dimone-2027-01-13",
    scene: "musique",
    city: "perpignan",
    category: "Musique",
    title: "Alive avec Dimoné",
    date: "2027-01-13",
    time: "19:00",
    place: "El Mediator, avenue du Général Leclerc, 66000 Perpignan",
    lat: 42.701006,
    lng: 2.889769,
    price: "Gratuit",
    thumb: "",
    description: "Alive et Dimoné en concert gratuit à El Mediator, à Perpignan. Source : agendaculturel.fr."
  },
  {
    id: "perpignan-blues2men-et-cisco-herzhaft-2027-01-28",
    scene: "musique",
    city: "perpignan",
    category: "Musique",
    title: "Blues2Men et Cisco Herzhaft",
    date: "2027-01-28",
    time: "20:30",
    place: "El Mediator, avenue du Général Leclerc, 66000 Perpignan",
    lat: 42.701006,
    lng: 2.889769,
    price: "2 €",
    thumb: "",
    description: "Soirée blues à 2 € avec Blues2Men et Cisco Herzhaft, à El Mediator. Source : agendaculturel.fr."
  },
  {
    id: "perpignan-mycose-of-you-et-cvlwr-2027-02-04",
    scene: "musique",
    city: "perpignan",
    category: "Musique",
    title: "Mycose Of You et CVLWR",
    date: "2027-02-04",
    time: "20:30",
    place: "El Mediator, avenue du Général Leclerc, 66000 Perpignan",
    lat: 42.701006,
    lng: 2.889769,
    price: "2 €",
    thumb: "",
    description: "Deux groupes pour 2 €, Mycose Of You et CVLWR, sur la scène d'El Mediator. Source : agendaculturel.fr."
  },
  {
    id: "grenoble-moby-dick-plexus-polaire-2027-01-06",
    scene: "spectacle",
    city: "grenoble",
    category: "Théâtre",
    title: "Moby Dick, Plexus Polaire",
    date: "2027-01-06",
    time: "20:00",
    place: "MC2, 4 rue Paul Claudel, 38100 Grenoble",
    lat: 45.171718,
    lng: 5.73364,
    price: "Dès 5 €",
    thumb: "",
    description: "Marionnettes, d'après le roman d'Herman Melville, par Yngvild Aspeli. 1h30. Certaines scènes peuvent heurter. Source : MC2 Grenoble et agendaculturel.fr."
  },
  {
    id: "grenoble-moby-dick-plexus-polaire-2027-01-07",
    scene: "spectacle",
    city: "grenoble",
    category: "Théâtre",
    title: "Moby Dick, Plexus Polaire",
    date: "2027-01-07",
    time: "20:00",
    place: "MC2, 4 rue Paul Claudel, 38100 Grenoble",
    lat: 45.171718,
    lng: 5.73364,
    price: "Dès 5 €",
    thumb: "",
    description: "Marionnettes, d'après le roman d'Herman Melville, par Yngvild Aspeli. 1h30. Certaines scènes peuvent heurter. Source : MC2 Grenoble et agendaculturel.fr."
  },
  {
    id: "grenoble-moby-dick-plexus-polaire-2027-01-08",
    scene: "spectacle",
    city: "grenoble",
    category: "Théâtre",
    title: "Moby Dick, Plexus Polaire",
    date: "2027-01-08",
    time: "20:00",
    place: "MC2, 4 rue Paul Claudel, 38100 Grenoble",
    lat: 45.171718,
    lng: 5.73364,
    price: "Dès 5 €",
    thumb: "",
    description: "Marionnettes, d'après le roman d'Herman Melville, par Yngvild Aspeli. 1h30. Certaines scènes peuvent heurter. Source : MC2 Grenoble et agendaculturel.fr."
  },
  {
    id: "grenoble-entre-ses-mains-2027-01-07",
    scene: "spectacle",
    city: "grenoble",
    category: "Théâtre",
    title: "Entre ses mains",
    date: "2027-01-07",
    time: "20:00",
    place: "MC2, 4 rue Paul Claudel, 38100 Grenoble",
    lat: 45.171718,
    lng: 5.73364,
    price: "Dès 5 €",
    thumb: "",
    description: "Les coulisses du soin à l'hôpital public, avec humour et poésie. 1h40. Source : MC2 Grenoble et agendaculturel.fr."
  },
  {
    id: "grenoble-entre-ses-mains-2027-01-08",
    scene: "spectacle",
    city: "grenoble",
    category: "Théâtre",
    title: "Entre ses mains",
    date: "2027-01-08",
    time: "20:00",
    place: "MC2, 4 rue Paul Claudel, 38100 Grenoble",
    lat: 45.171718,
    lng: 5.73364,
    price: "Dès 5 €",
    thumb: "",
    description: "Les coulisses du soin à l'hôpital public, avec humour et poésie. 1h40. Source : MC2 Grenoble et agendaculturel.fr."
  },
  {
    id: "grenoble-orlando-a-melancholic-portrait-2027-01-13",
    scene: "musique",
    city: "grenoble",
    category: "Musique classique",
    title: "Orlando, A Melancholic Portrait",
    date: "2027-01-13",
    time: "20:00",
    place: "MC2, 4 rue Paul Claudel, 38100 Grenoble",
    lat: 45.171718,
    lng: 5.73364,
    price: "40 €, réduit dès 5 €",
    thumb: "",
    description: "Concert de musique classique à l'Auditorium de la MC2, d'une durée de 1h40. Source : MC2 Grenoble."
  },
  {
    id: "grenoble-stephan-eicher-seul-en-scene-2027-01-20",
    scene: "musique",
    city: "grenoble",
    category: "Musique",
    title: "Stephan Eicher, seul en scène",
    date: "2027-01-20",
    time: "20:00",
    place: "MC2, 4 rue Paul Claudel, 38100 Grenoble",
    lat: 45.171718,
    lng: 5.73364,
    price: "Dès 5 €",
    thumb: "",
    description: "Le chanteur reprend son répertoire et raconte ses souvenirs, dans une mise en scène de François Gremaud. Environ 1h30. Source : MC2 Grenoble et agendaculturel.fr."
  },
  {
    id: "grenoble-stephan-eicher-seul-en-scene-2027-01-21",
    scene: "musique",
    city: "grenoble",
    category: "Musique",
    title: "Stephan Eicher, seul en scène",
    date: "2027-01-21",
    time: "20:00",
    place: "MC2, 4 rue Paul Claudel, 38100 Grenoble",
    lat: 45.171718,
    lng: 5.73364,
    price: "Dès 5 €",
    thumb: "",
    description: "Le chanteur reprend son répertoire et raconte ses souvenirs, dans une mise en scène de François Gremaud. Environ 1h30. Source : MC2 Grenoble et agendaculturel.fr."
  },
  {
    id: "grenoble-stephan-eicher-seul-en-scene-2027-01-22",
    scene: "musique",
    city: "grenoble",
    category: "Musique",
    title: "Stephan Eicher, seul en scène",
    date: "2027-01-22",
    time: "20:00",
    place: "MC2, 4 rue Paul Claudel, 38100 Grenoble",
    lat: 45.171718,
    lng: 5.73364,
    price: "Dès 5 €",
    thumb: "",
    description: "Le chanteur reprend son répertoire et raconte ses souvenirs, dans une mise en scène de François Gremaud. Environ 1h30. Source : MC2 Grenoble et agendaculturel.fr."
  },
  {
    id: "grenoble-tribute-to-philip-glass-vanessa-wa-2027-01-21",
    scene: "musique",
    city: "grenoble",
    category: "Musique classique",
    title: "Tribute to Philip Glass, Vanessa Wagner",
    date: "2027-01-21",
    time: "20:00",
    place: "MC2, 4 rue Paul Claudel, 38100 Grenoble",
    lat: 45.171718,
    lng: 5.73364,
    price: "46 €, jeunes et étudiants 10 €",
    thumb: "",
    description: "La pianiste Vanessa Wagner et l'ensemble Miroirs Étendus fêtent les 90 ans du compositeur. 1h15. Source : MC2 Grenoble."
  },
  {
    id: "grenoble-par-d-autres-voix-ambra-senatore-2027-01-21",
    scene: "spectacle",
    city: "grenoble",
    category: "Danse",
    title: "Par d'autres voix, Ambra Senatore",
    date: "2027-01-21",
    time: "20:00",
    place: "MC2, 4 rue Paul Claudel, 38100 Grenoble",
    lat: 45.171718,
    lng: 5.73364,
    price: "Dès 5 €",
    thumb: "",
    description: "Solo de danse inspiré par plusieurs générations de femmes. 1h, dès 10 ans. Source : MC2 Grenoble et agendaculturel.fr."
  },
  {
    id: "grenoble-par-d-autres-voix-ambra-senatore-2027-01-22",
    scene: "spectacle",
    city: "grenoble",
    category: "Danse",
    title: "Par d'autres voix, Ambra Senatore",
    date: "2027-01-22",
    time: "20:00",
    place: "MC2, 4 rue Paul Claudel, 38100 Grenoble",
    lat: 45.171718,
    lng: 5.73364,
    price: "Dès 5 €",
    thumb: "",
    description: "Solo de danse inspiré par plusieurs générations de femmes. 1h, dès 10 ans. Source : MC2 Grenoble et agendaculturel.fr."
  },
  {
    id: "grenoble-house-et-le-sacre-du-printemps-2027-01-27",
    scene: "spectacle",
    city: "grenoble",
    category: "Danse",
    title: "COMPLET - House et Le Sacre du printemps",
    date: "2027-01-27",
    time: "20:00",
    place: "MC2, 4 rue Paul Claudel, 38100 Grenoble",
    lat: 45.171718,
    lng: 5.73364,
    price: "Dès 5 €",
    thumb: "",
    description: "Le Ballet de l'Opéra de Lyon danse Sharon Eyal et Mats Ek. 1h50 avec entracte. Source : MC2 Grenoble et agendaculturel.fr."
  },
  {
    id: "grenoble-house-et-le-sacre-du-printemps-2027-01-28",
    scene: "spectacle",
    city: "grenoble",
    category: "Danse",
    title: "House et Le Sacre du printemps",
    date: "2027-01-28",
    time: "20:00",
    place: "MC2, 4 rue Paul Claudel, 38100 Grenoble",
    lat: 45.171718,
    lng: 5.73364,
    price: "Dès 5 €",
    thumb: "",
    description: "Le Ballet de l'Opéra de Lyon danse Sharon Eyal et Mats Ek. 1h50 avec entracte. Source : MC2 Grenoble et agendaculturel.fr."
  },
  {
    id: "grenoble-house-et-le-sacre-du-printemps-2027-01-29",
    scene: "spectacle",
    city: "grenoble",
    category: "Danse",
    title: "House et Le Sacre du printemps",
    date: "2027-01-29",
    time: "20:00",
    place: "MC2, 4 rue Paul Claudel, 38100 Grenoble",
    lat: 45.171718,
    lng: 5.73364,
    price: "Dès 5 €",
    thumb: "",
    description: "Le Ballet de l'Opéra de Lyon danse Sharon Eyal et Mats Ek. 1h50 avec entracte. Source : MC2 Grenoble et agendaculturel.fr."
  },
  {
    id: "grenoble-house-et-le-sacre-du-printemps-2027-01-30",
    scene: "spectacle",
    city: "grenoble",
    category: "Danse",
    title: "House et Le Sacre du printemps",
    date: "2027-01-30",
    time: "18:00",
    place: "MC2, 4 rue Paul Claudel, 38100 Grenoble",
    lat: 45.171718,
    lng: 5.73364,
    price: "Dès 5 €",
    thumb: "",
    description: "Le Ballet de l'Opéra de Lyon danse Sharon Eyal et Mats Ek. 1h50 avec entracte. Source : MC2 Grenoble et agendaculturel.fr."
  },
  {
    id: "grenoble-un-chant-qui-nous-eveille-quatuor-2027-01-31",
    scene: "musique",
    city: "grenoble",
    category: "Musique classique",
    title: "Un chant qui nous éveille, Quatuor Debussy",
    date: "2027-01-31",
    time: "11:00",
    place: "MC2, 4 rue Paul Claudel, 38100 Grenoble",
    lat: 45.171718,
    lng: 5.73364,
    price: "13 €, réduit dès 5 €",
    thumb: "",
    description: "Avec la mezzo-soprano Ariana Vafadari, des airs baroques aux œuvres d'aujourd'hui. 1h15, dès 8 ans. Source : MC2 Grenoble."
  },
  {
    id: "angers-minetti-2027-01-13",
    scene: "spectacle",
    city: "angers",
    category: "Théâtre",
    title: "Minetti",
    date: "2027-01-13",
    time: "19:00",
    place: "Le Quai, 17 rue de la Tannerie, 49100 Angers",
    lat: 47.47296,
    lng: -0.564839,
    price: "De 9 à 27 €",
    thumb: "",
    description: "Josse De Pauw seul en scène dans une pièce de Thomas Bernhard sur un vieil acteur. Dès 14 ans. Source : Le Quai et agendaculturel.fr."
  },
  {
    id: "angers-minetti-2027-01-14",
    scene: "spectacle",
    city: "angers",
    category: "Théâtre",
    title: "Minetti",
    date: "2027-01-14",
    time: "20:00",
    place: "Le Quai, 17 rue de la Tannerie, 49100 Angers",
    lat: 47.47296,
    lng: -0.564839,
    price: "De 9 à 27 €",
    thumb: "",
    description: "Josse De Pauw seul en scène dans une pièce de Thomas Bernhard sur un vieil acteur. Dès 14 ans. Source : Le Quai et agendaculturel.fr."
  },
  {
    id: "angers-il-ne-faut-jurer-de-rien-2027-01-20",
    scene: "spectacle",
    city: "angers",
    category: "Théâtre",
    title: "Il ne faut jurer de rien",
    date: "2027-01-20",
    time: "19:00",
    place: "Le Quai, 17 rue de la Tannerie, 49100 Angers",
    lat: 47.47296,
    lng: -0.564839,
    price: "Dès 6 €",
    thumb: "",
    description: "La comédie d'Alfred de Musset mise en scène par Éric Vigner, avec six jeunes comédiens. Source : Le Quai et agendaculturel.fr."
  },
  {
    id: "angers-il-ne-faut-jurer-de-rien-2027-01-21",
    scene: "spectacle",
    city: "angers",
    category: "Théâtre",
    title: "Il ne faut jurer de rien",
    date: "2027-01-21",
    time: "19:00",
    place: "Le Quai, 17 rue de la Tannerie, 49100 Angers",
    lat: 47.47296,
    lng: -0.564839,
    price: "Dès 6 €",
    thumb: "",
    description: "La comédie d'Alfred de Musset mise en scène par Éric Vigner, avec six jeunes comédiens. Source : Le Quai et agendaculturel.fr."
  },
  {
    id: "angers-il-ne-faut-jurer-de-rien-2027-01-22",
    scene: "spectacle",
    city: "angers",
    category: "Théâtre",
    title: "Il ne faut jurer de rien",
    date: "2027-01-22",
    time: "20:00",
    place: "Le Quai, 17 rue de la Tannerie, 49100 Angers",
    lat: 47.47296,
    lng: -0.564839,
    price: "Dès 6 €",
    thumb: "",
    description: "La comédie d'Alfred de Musset mise en scène par Éric Vigner, avec six jeunes comédiens. Source : Le Quai et agendaculturel.fr."
  },
  {
    id: "angers-dance-et-we-need-silence-2027-01-20",
    scene: "spectacle",
    city: "angers",
    category: "Danse",
    title: "Dance et We Need Silence",
    date: "2027-01-20",
    time: "19:00",
    place: "Le Quai, 17 rue de la Tannerie, 49100 Angers",
    lat: 47.47296,
    lng: -0.564839,
    price: "Dès 6 €",
    thumb: "",
    description: "Le Ballet de l'Opéra de Lyon danse Lucinda Childs et Katerina Andreou. Source : Le Quai et agendaculturel.fr."
  },
  {
    id: "angers-dance-et-we-need-silence-2027-01-21",
    scene: "spectacle",
    city: "angers",
    category: "Danse",
    title: "Dance et We Need Silence",
    date: "2027-01-21",
    time: "20:00",
    place: "Le Quai, 17 rue de la Tannerie, 49100 Angers",
    lat: 47.47296,
    lng: -0.564839,
    price: "Dès 6 €",
    thumb: "",
    description: "Le Ballet de l'Opéra de Lyon danse Lucinda Childs et Katerina Andreou. Source : Le Quai et agendaculturel.fr."
  },
  {
    id: "angers-la-guerre-n-a-pas-un-visage-de-fem-2027-01-26",
    scene: "spectacle",
    city: "angers",
    category: "Théâtre",
    title: "La guerre n'a pas un visage de femme",
    date: "2027-01-26",
    time: "19:00",
    place: "Le Quai, 17 rue de la Tannerie, 49100 Angers",
    lat: 47.47296,
    lng: -0.564839,
    price: "Dès 6 €",
    thumb: "",
    description: "D'anciennes combattantes soviétiques racontent leur guerre, d'après Svetlana Alexievitch. Mise en scène de Julie Deliquet, dès 15 ans. Source : Le Quai et agendaculturel.fr."
  },
  {
    id: "angers-la-guerre-n-a-pas-un-visage-de-fem-2027-01-27",
    scene: "spectacle",
    city: "angers",
    category: "Théâtre",
    title: "La guerre n'a pas un visage de femme",
    date: "2027-01-27",
    time: "20:00",
    place: "Le Quai, 17 rue de la Tannerie, 49100 Angers",
    lat: 47.47296,
    lng: -0.564839,
    price: "Dès 6 €",
    thumb: "",
    description: "D'anciennes combattantes soviétiques racontent leur guerre, d'après Svetlana Alexievitch. Mise en scène de Julie Deliquet, dès 15 ans. Source : Le Quai et agendaculturel.fr."
  },
  {
    id: "angers-oiseau-guide-de-survie-2027-01-27",
    scene: "spectacle",
    city: "angers",
    category: "Théâtre",
    title: "Oiseau [guide de survie]",
    date: "2027-01-27",
    time: "18:00",
    place: "Le Quai, 17 rue de la Tannerie, 49100 Angers",
    lat: 47.47296,
    lng: -0.564839,
    price: "Dès 6 €",
    thumb: "",
    description: "Un enfant que personne ne remarque, jusqu'à sa disparition. Mise en scène d'Élise Vigier, dès 10 ans. Heure à confirmer : 18h selon la fiche du théâtre, 19h selon sa billetterie. Source : Le Quai et agendaculturel.fr."
  },
  {
    id: "angers-oiseau-guide-de-survie-2027-01-28",
    scene: "spectacle",
    city: "angers",
    category: "Théâtre",
    title: "Oiseau [guide de survie]",
    date: "2027-01-28",
    time: "18:00",
    place: "Le Quai, 17 rue de la Tannerie, 49100 Angers",
    lat: 47.47296,
    lng: -0.564839,
    price: "Dès 6 €",
    thumb: "",
    description: "Un enfant que personne ne remarque, jusqu'à sa disparition. Mise en scène d'Élise Vigier, dès 10 ans. Heure à confirmer : 18h selon la fiche du théâtre, 19h selon sa billetterie. Source : Le Quai et agendaculturel.fr."
  },
  {
    id: "angers-oiseau-guide-de-survie-2027-01-29",
    scene: "spectacle",
    city: "angers",
    category: "Théâtre",
    title: "Oiseau [guide de survie]",
    date: "2027-01-29",
    time: "18:00",
    place: "Le Quai, 17 rue de la Tannerie, 49100 Angers",
    lat: 47.47296,
    lng: -0.564839,
    price: "Dès 6 €",
    thumb: "",
    description: "Un enfant que personne ne remarque, jusqu'à sa disparition. Mise en scène d'Élise Vigier, dès 10 ans. Heure à confirmer : 18h selon la fiche du théâtre, 19h selon sa billetterie. Source : Le Quai et agendaculturel.fr."
  },
  {
    id: "dunkerque-tadam-2027-01-07",
    scene: "spectacle",
    city: "dunkerque",
    category: "Danse",
    title: "Tadam !",
    date: "2027-01-07",
    time: "19:00",
    place: "Le Bateau Feu, place du Général de Gaulle, 59140 Dunkerque",
    lat: 51.037083,
    lng: 2.3809,
    price: "6 €",
    thumb: "",
    description: "Trois danseurs sur des ouvertures d'opéras, de Rossini à Dukas. Source : agendaculturel.fr."
  },
  {
    id: "dunkerque-tadam-2027-01-09",
    scene: "spectacle",
    city: "dunkerque",
    category: "Danse",
    title: "Tadam !",
    date: "2027-01-09",
    time: "15:00",
    place: "Le Bateau Feu, place du Général de Gaulle, 59140 Dunkerque",
    lat: 51.037083,
    lng: 2.3809,
    price: "6 €",
    thumb: "",
    description: "Trois danseurs sur des ouvertures d'opéras, de Rossini à Dukas. Source : agendaculturel.fr."
  },
  {
    id: "dunkerque-yael-naim-solaire-2027-01-14",
    scene: "musique",
    city: "dunkerque",
    category: "Musique",
    title: "Yaël Naïm, Solaire",
    date: "2027-01-14",
    time: "20:00",
    place: "Le Bateau Feu, place du Général de Gaulle, 59140 Dunkerque",
    lat: 51.037083,
    lng: 2.3809,
    price: "16 €",
    thumb: "",
    description: "Concert d'ouverture du festival Histoires en série : son nouvel album, entre jazz et pop. Source : agendaculturel.fr."
  },
  {
    id: "dunkerque-elle-etait-une-fois-2027-01-19",
    scene: "spectacle",
    city: "dunkerque",
    category: "Théâtre",
    title: "Elle était une fois...",
    date: "2027-01-19",
    time: "20:00",
    place: "Le Bateau Feu, place du Général de Gaulle, 59140 Dunkerque",
    lat: 51.037083,
    lng: 2.3809,
    price: "10 €",
    thumb: "",
    description: "Lecture musicale de Céline Dupuis et Cyril Brisse, d'après Brigitte Giraud, Carole Fives et Alice Zeniter. Source : agendaculturel.fr."
  },
  {
    id: "dunkerque-bientot-le-jour-2027-01-25",
    scene: "spectacle",
    city: "dunkerque",
    category: "Théâtre",
    title: "Bientôt le jour",
    date: "2027-01-25",
    time: "19:00",
    place: "Le Bateau Feu, place du Général de Gaulle, 59140 Dunkerque",
    lat: 51.037083,
    lng: 2.3809,
    price: "10 €",
    thumb: "",
    description: "Sept personnes dont la vie bascule. Mise en scène de Julie Bertin. Source : agendaculturel.fr."
  },
  {
    id: "dunkerque-bientot-le-jour-2027-01-26",
    scene: "spectacle",
    city: "dunkerque",
    category: "Théâtre",
    title: "Bientôt le jour",
    date: "2027-01-26",
    time: "20:00",
    place: "Le Bateau Feu, place du Général de Gaulle, 59140 Dunkerque",
    lat: 51.037083,
    lng: 2.3809,
    price: "10 €",
    thumb: "",
    description: "Sept personnes dont la vie bascule. Mise en scène de Julie Bertin. Source : agendaculturel.fr."
  },
  {
    id: "belfort-la-visite-de-la-vieille-dame-2027-01-14",
    scene: "spectacle",
    city: "belfort",
    category: "Théâtre",
    title: "La Visite de la vieille dame",
    date: "2027-01-14",
    time: "20:00",
    place: "Le Grrranit, 1 faubourg de Montbéliard, 90000 Belfort",
    lat: 47.636558,
    lng: 6.858142,
    price: "Dès 14 €",
    thumb: "",
    description: "Une riche veuve revient dans sa ville ruinée. Par le Teatro Malandro d'Omar Porras, 1h50, dès 12 ans. Source : agendaculturel.fr."
  },
  {
    id: "belfort-mali-futur-live-rimini-protokoll-2027-01-22",
    scene: "spectacle",
    city: "belfort",
    category: "Théâtre",
    title: "Mali futur live, Rimini Protokoll",
    date: "2027-01-22",
    time: "18:30",
    place: "Le Grrranit, 1 faubourg de Montbéliard, 90000 Belfort",
    lat: 47.636558,
    lng: 6.858142,
    price: "Dès 14 €",
    thumb: "",
    description: "Théâtre documentaire : la scène reliée en direct à Bamako, avec un musicien griot. 1h30, dès 12 ans. Source : agendaculturel.fr."
  },
  {
    id: "belfort-mali-futur-live-rimini-protokoll-2027-01-23",
    scene: "spectacle",
    city: "belfort",
    category: "Théâtre",
    title: "Mali futur live, Rimini Protokoll",
    date: "2027-01-23",
    time: "18:30",
    place: "Le Grrranit, 1 faubourg de Montbéliard, 90000 Belfort",
    lat: 47.636558,
    lng: 6.858142,
    price: "Dès 14 €",
    thumb: "",
    description: "Théâtre documentaire : la scène reliée en direct à Bamako, avec un musicien griot. 1h30, dès 12 ans. Source : agendaculturel.fr."
  },
  {
    id: "belfort-asses-masses-2027-01-30",
    scene: "spectacle",
    city: "belfort",
    category: "Théâtre",
    title: "Asses.Masses",
    date: "2027-01-30",
    time: "14:00",
    place: "Le Grrranit, 1 faubourg de Montbéliard, 90000 Belfort",
    lat: 47.636558,
    lng: 6.858142,
    price: "25 €",
    thumb: "",
    description: "Un jeu vidéo joué en direct par le public. De 7 à 8 heures, repas compris, dès 14 ans. Source : agendaculturel.fr."
  },
  {
    id: "amiens-jael-brain-damage-2027-02-04",
    scene: "musique",
    city: "amiens",
    category: "Musique",
    title: "JAEL. et Brain Damage x Sir Jean",
    date: "2027-02-04",
    time: "20:00",
    place: "La Lune des Pirates, 17 quai Bélu, 80000 Amiens",
    lat: 49.896299,
    lng: 2.304671,
    price: "23 €, réduit 19 €",
    thumb: "",
    description: "Dub et bass music : Brain Damage et Sir Jean, puis JAEL. à 21h30. Source : La Lune des Pirates."
  },
  {
    id: "amiens-nes-2027-02-10",
    scene: "musique",
    city: "amiens",
    category: "Musique",
    title: "NeS",
    date: "2027-02-10",
    time: "20:00",
    place: "La Lune des Pirates, 17 quai Bélu, 80000 Amiens",
    lat: 49.896299,
    lng: 2.304671,
    price: "27 €, réduit 23 €",
    thumb: "",
    description: "Le rappeur du Val-de-Marne, vers 21h30 après une première partie. Source : La Lune des Pirates."
  },
  {
    id: "amiens-inouis-printemps-bourges-2027-02-12",
    scene: "musique",
    city: "amiens",
    category: "Musique",
    title: "Les Inouïs du Printemps de Bourges : Deuil, Emanuelle, Mega Surf, Ytef",
    date: "2027-02-12",
    time: "20:00",
    place: "La Lune des Pirates, 17 quai Bélu, 80000 Amiens",
    lat: 49.896299,
    lng: 2.304671,
    price: "Gratuit",
    thumb: "",
    description: "Quatre artistes picards tentent leur chance pour le Printemps de Bourges. Au Club, gratuit sur réservation. Source : La Lune des Pirates."
  },
  {
    id: "amiens-redbirdket-2027-02-17",
    scene: "musique",
    city: "amiens",
    category: "Musique",
    title: "Bruits de Lune : RedBirdKet et Leaf Down",
    date: "2027-02-17",
    time: "18:30",
    place: "La Lune des Pirates, 17 quai Bélu, 80000 Amiens",
    lat: 49.896299,
    lng: 2.304671,
    price: "Gratuit",
    thumb: "",
    description: "La rappeuse de l'Oise à 19h10, puis Leaf Down à 20h. Accès libre. Source : La Lune des Pirates."
  },
  {
    id: "amiens-aloise-sauvage-2027-02-18",
    scene: "musique",
    city: "amiens",
    category: "Musique",
    title: "Aloïse Sauvage et Chéri",
    date: "2027-02-18",
    time: "20:00",
    place: "La Lune des Pirates, 17 quai Bélu, 80000 Amiens",
    lat: 49.896299,
    lng: 2.304671,
    price: "25 €, réduit 21 €",
    thumb: "",
    description: "Chéri à 20h30, puis Aloïse Sauvage à 21h30. Source : La Lune des Pirates."
  },
  {
    id: "orleans-kim-karaoke-2027-02-04",
    scene: "festif",
    city: "orleans",
    category: "Soirée",
    title: "Kim, karaoké international du matrimoine, et DJ La Petite",
    date: "2027-02-04",
    time: "19:00",
    place: "L'Astrolabe, 1 rue Alexandre Avisse, 45000 Orléans",
    lat: 47.902855,
    lng: 1.893332,
    price: "Prix libre",
    thumb: "",
    description: "Soirée karaoké autour des chanteuses de l'histoire de la musique, puis DJ set. Source : L'Astrolabe."
  },
  {
    id: "orleans-lagon-nwar-2027-02-24",
    scene: "famille",
    city: "orleans",
    category: "Famille",
    title: "Goûter-concert de Lagon Nwar",
    date: "2027-02-24",
    time: "14:00",
    place: "L'Astrolabe, 1 rue Alexandre Avisse, 45000 Orléans",
    lat: 47.902855,
    lng: 1.893332,
    price: "Gratuit",
    thumb: "",
    description: "Lagon Nwar présente ses nouveaux morceaux en fin de résidence. Dès 6 ans. Source : L'Astrolabe."
  },
  {
    id: "annecy-glace-pilee-2027-02-10",
    scene: "musique",
    city: "annecy",
    category: "Musique",
    title: "Glace pilée : groupes du Conservatoire",
    date: "2027-02-10",
    time: "20:30",
    place: "Le Brise Glace, 54 bis rue des Marquisats, 74000 Annecy",
    lat: 45.893031,
    lng: 6.135651,
    price: "Gratuit",
    thumb: "",
    description: "Les groupes de musiques actuelles du Conservatoire jouent au Club. Sans réservation. Ouverture des portes à 20h. Source : Le Brise Glace."
  },
  {
    id: "annecy-blind-yeo-2027-02-23",
    scene: "musique",
    city: "annecy",
    category: "Musique",
    title: "Blind Yeo et Fontanarosa",
    date: "2027-02-23",
    time: "18:30",
    place: "L'Étoile Rouge, quai de la Tournette, 74000 Annecy",
    lat: 45.897242,
    lng: 6.132796,
    price: "Gratuit",
    thumb: "",
    description: "Festival Hors Pistes. Soirée d'ouverture, rock psychédélique. Heure à confirmer : 18h30 selon la fiche, 20h selon le programme. Sans réservation. Source : Le Brise Glace."
  },
  {
    id: "annecy-paige-kennedy-2027-02-24",
    scene: "musique",
    city: "annecy",
    category: "Musique",
    title: "Paige Kennedy",
    date: "2027-02-24",
    time: "12:30",
    place: "L'Îlot-S, 7 esplanade Paul Grimault, 74000 Annecy",
    lat: 45.902589,
    lng: 6.124332,
    price: "Gratuit",
    thumb: "",
    description: "Festival Hors Pistes. Concert de midi, pop alternative. Sans réservation. Source : Le Brise Glace."
  },
  {
    id: "annecy-gabriel-kroger-2027-02-24",
    scene: "musique",
    city: "annecy",
    category: "Musique",
    title: "Gabriel Kröger",
    date: "2027-02-24",
    time: "19:00",
    place: "Bistro des Tilleuls, 13 chemin de la Prairie, 74000 Annecy",
    lat: 45.895021,
    lng: 6.121242,
    price: "Gratuit",
    thumb: "",
    description: "Festival Hors Pistes. Chanteur de rock français qui joue masqué. Sans réservation. Source : Le Brise Glace."
  },
  {
    id: "annecy-balladur-2027-02-24",
    scene: "musique",
    city: "annecy",
    category: "Musique",
    title: "Balladur et Désenchantée",
    date: "2027-02-24",
    time: "20:30",
    place: "L'Étoile Rouge, quai de la Tournette, 74000 Annecy",
    lat: 45.897242,
    lng: 6.132796,
    price: "Gratuit",
    thumb: "",
    description: "Festival Hors Pistes. Pop électronique new wave, puis DJ set. Ouverture des portes à 19h30. Sans réservation. Source : Le Brise Glace."
  },
  {
    id: "annecy-pamela-2027-02-24",
    scene: "musique",
    city: "annecy",
    category: "Musique",
    title: "PAMELA, Paige Kennedy et Saint Clair",
    date: "2027-02-24",
    time: "20:30",
    place: "Chapelle des Forges, 72 avenue de la République, 74960 Annecy",
    lat: 45.908501,
    lng: 6.098272,
    price: "Prix à vérifier",
    thumb: "",
    description: "Festival Hors Pistes. Rock indé et électro. Ouverture des portes à 20h. Source : Le Brise Glace."
  },
  {
    id: "annecy-gabriel-kroger-2027-02-25",
    scene: "musique",
    city: "annecy",
    category: "Musique",
    title: "Gabriel Kröger",
    date: "2027-02-25",
    time: "12:30",
    place: "L'Îlot-S, 7 esplanade Paul Grimault, 74000 Annecy",
    lat: 45.902589,
    lng: 6.124332,
    price: "Gratuit",
    thumb: "",
    description: "Festival Hors Pistes. Concert de midi, rock français. Sans réservation. Source : Le Brise Glace."
  },
  {
    id: "annecy-guadal-tejaz-2027-02-25",
    scene: "musique",
    city: "annecy",
    category: "Musique",
    title: "Guadal Tejaz",
    date: "2027-02-25",
    time: "19:00",
    place: "La Coloc, 10 rue Vaugelas, 74000 Annecy",
    lat: 45.901988,
    lng: 6.125906,
    price: "Gratuit",
    thumb: "",
    description: "Festival Hors Pistes. Trio de post-punk aux rythmes répétitifs. Sans réservation. Source : Le Brise Glace."
  },
  {
    id: "annecy-generique-mardi-2027-02-25",
    scene: "musique",
    city: "annecy",
    category: "Musique",
    title: "No Sex Last Night et Générique Mardi",
    date: "2027-02-25",
    time: "20:30",
    place: "L'Étoile Rouge, quai de la Tournette, 74000 Annecy",
    lat: 45.897242,
    lng: 6.132796,
    price: "Gratuit",
    thumb: "",
    description: "Festival Hors Pistes. Deux duos, cold wave et pop lo-fi. Ouverture des portes à 19h30. Sans réservation. Source : Le Brise Glace."
  },
  {
    id: "annecy-girl-in-the-year-above-2027-02-25",
    scene: "musique",
    city: "annecy",
    category: "Musique",
    title: "Girl In The Year Above, chest. et Parsa Sabet",
    date: "2027-02-25",
    time: "20:30",
    place: "Chapelle des Forges, 72 avenue de la République, 74960 Annecy",
    lat: 45.908501,
    lng: 6.098272,
    price: "Prix à vérifier",
    thumb: "",
    description: "Festival Hors Pistes. Rock indé. Ouverture des portes à 20h. Source : Le Brise Glace."
  },
  {
    id: "annecy-louise-charbonnel-2027-02-26",
    scene: "musique",
    city: "annecy",
    category: "Musique",
    title: "Louise Charbonnel",
    date: "2027-02-26",
    time: "12:30",
    place: "L'Îlot-S, 7 esplanade Paul Grimault, 74000 Annecy",
    lat: 45.902589,
    lng: 6.124332,
    price: "Gratuit",
    thumb: "",
    description: "Festival Hors Pistes. Concert de midi en trio, entre pop, classique et jazz. Sans réservation. Source : Le Brise Glace."
  },
  {
    id: "annecy-caos-808-2027-02-26",
    scene: "musique",
    city: "annecy",
    category: "Musique",
    title: "caos.808, No Sex Last Night et Tomate Municipale",
    date: "2027-02-26",
    time: "20:30",
    place: "L'Étoile Rouge, quai de la Tournette, 74000 Annecy",
    lat: 45.897242,
    lng: 6.132796,
    price: "Gratuit",
    thumb: "",
    description: "Festival Hors Pistes. Électro-punk et cold wave. Ouverture des portes à 19h30. Sans réservation. Source : Le Brise Glace."
  },
  {
    id: "annecy-maquina-2027-02-26",
    scene: "musique",
    city: "annecy",
    category: "Musique",
    title: "MAQUINA., Wishy et AFAR",
    date: "2027-02-26",
    time: "20:30",
    place: "Chapelle des Forges, 72 avenue de la République, 74960 Annecy",
    lat: 45.908501,
    lng: 6.098272,
    price: "Prix à vérifier",
    thumb: "",
    description: "Festival Hors Pistes. Noise rock. Ouverture des portes à 20h. Source : Le Brise Glace."
  },
  {
    id: "annecy-olkan-2027-02-27",
    scene: "musique",
    city: "annecy",
    category: "Musique",
    title: "Olkan & La Vipère Rouge et One Sentence* Supervisor",
    date: "2027-02-27",
    time: "20:00",
    place: "L'Étoile Rouge, quai de la Tournette, 74000 Annecy",
    lat: 45.897242,
    lng: 6.132796,
    price: "Gratuit",
    thumb: "",
    description: "Festival Hors Pistes. Électro psychédélique, puis DJ. Ouverture des portes à 19h. Sans réservation. Source : Le Brise Glace."
  },
  {
    id: "annecy-il-est-vilaine-2027-02-27",
    scene: "festif",
    city: "annecy",
    category: "Soirée",
    title: "Il Est Vilaine, Loulou Ferrari et Astrodog",
    date: "2027-02-27",
    time: "22:00",
    place: "Le Brise Glace, 54 bis rue des Marquisats, 74000 Annecy",
    lat: 45.893031,
    lng: 6.135651,
    price: "De 18 à 25 €",
    thumb: "",
    description: "Festival Hors Pistes. Nuit électro. Ouverture des portes à 21h30. Source : Le Brise Glace."
  },
  {
    id: "annecy-they-live-2027-02-28",
    scene: "musique",
    city: "annecy",
    category: "Musique",
    title: "They Live, ciné-concert de Robert le Magnifique",
    date: "2027-02-28",
    time: "17:00",
    place: "L'Auditorium Seynod, 1 place de l'Hôtel de Ville, 74600 Annecy",
    lat: 45.888758,
    lng: 6.10164,
    price: "13 €",
    thumb: "",
    description: "Festival Hors Pistes. Le film « Invasion Los Angeles » de John Carpenter, avec musique en direct. Source : Le Brise Glace et L'Auditorium Seynod."
  },
  {
    id: "metz-jazz-aux-trinitaires-2027-02-04",
    scene: "musique",
    city: "metz",
    category: "Musique",
    title: "Jazz aux Trinitaires : A French Jazz Affair",
    date: "2027-02-04",
    time: "20:30",
    place: "Les Trinitaires, 12 rue des Trinitaires, 57000 Metz",
    lat: 49.121131,
    lng: 6.179539,
    price: "Gratuit",
    thumb: "",
    description: "Soirée jazz. Source : Cité musicale-Metz et agendaculturel.fr."
  },
  {
    id: "caen-sheldon-2027-02-12",
    scene: "musique",
    city: "caen",
    category: "Musique",
    title: "Sheldon",
    date: "2027-02-12",
    time: "20:00",
    place: "Le Cargö, 9 cours Caffarelli, 14000 Caen",
    lat: 49.180859,
    lng: -0.347274,
    price: "Prévente 16 €, sur place 21 €",
    thumb: "",
    description: "Concert de rap. Source : Le Cargö."
  },
  {
    id: "lille-ballet-of-lights-2027-01-03",
    scene: "spectacle",
    city: "lille",
    category: "Spectacles",
    title: "Ballet of Lights : La Belle au bois dormant",
    date: "2027-01-03",
    time: "17:00",
    place: "Théâtre Sébastopol, place Sébastopol, 59000 Lille",
    lat: 50.628846,
    lng: 3.058748,
    price: "De 25 à 44 €",
    thumb: "",
    description: "Ballet classique avec six danseurs, costumes phosphorescents et effets lumineux. Environ une heure, conseillé dès 5 ans. Ouverture des portes une heure avant ; les retardataires ne sont pas admis. Prix relevés en octobre, à vérifier à la réservation. Source : Théâtre Sébastopol et Lille Évasion."
  },
  {
    id: "basseterre-marie-galante-ouverture-carnaval-2027-01-09",
    scene: "festif",
    city: "basseterre",
    category: "Festival",
    title: "Ouverture du carnaval de Marie-Galante",
    date: "2027-01-09",
    time: "19:00",
    place: "Centre-ville, 97140 Capesterre-de-Marie-Galante",
    lat: 15.892296,
    lng: -61.22111,
    price: "Gratuit",
    thumb: "",
    description: "Cérémonie d'ouverture du carnaval à Capesterre-de-Marie-Galante. Sur l'île de Marie-Galante, à rejoindre en bateau. Organisé par le Comité Carnaval de Marie-Galante. Source : Ça bouge à Marie-Galante."
  },
  {
    id: "basseterre-marie-galante-defile-grand-bourg-2027-01-10",
    scene: "festif",
    city: "basseterre",
    category: "Festival",
    title: "Défilé du carnaval à Grand-Bourg de Marie-Galante",
    date: "2027-01-10",
    time: "16:00",
    place: "Centre-ville, 97112 Grand-Bourg, Marie-Galante",
    lat: 15.882648,
    lng: -61.316365,
    price: "Gratuit",
    thumb: "",
    description: "Défilé des groupes de carnaval. Sur l'île de Marie-Galante, à rejoindre en bateau. Organisé par le Comité Carnaval de Marie-Galante. Source : Ça bouge à Marie-Galante."
  },
  {
    id: "basseterre-marie-galante-woy-mi-mas-2027-01-16",
    scene: "festif",
    city: "basseterre",
    category: "Festival",
    title: "Woy Mi Mas : parade de Marie-Galante",
    date: "2027-01-16",
    time: "14:00",
    place: "Centre-ville, 97112 Grand-Bourg, Marie-Galante",
    lat: 15.882648,
    lng: -61.316365,
    price: "Gratuit",
    thumb: "",
    description: "Parade du carnaval à Grand-Bourg, après un village carnaval de 8 h à 11 h. Sur l'île de Marie-Galante, à rejoindre en bateau. Organisé par le Comité Carnaval de Marie-Galante. Source : Ça bouge à Marie-Galante."
  },
  {
    id: "basseterre-marie-galante-defile-capesterre-2027-01-17",
    scene: "festif",
    city: "basseterre",
    category: "Festival",
    title: "Défilé du carnaval à Capesterre-de-Marie-Galante",
    date: "2027-01-17",
    time: "16:00",
    place: "Centre-ville, 97140 Capesterre-de-Marie-Galante",
    lat: 15.892296,
    lng: -61.22111,
    price: "Gratuit",
    thumb: "",
    description: "Défilé des groupes de carnaval. Sur l'île de Marie-Galante, à rejoindre en bateau. Organisé par le Comité Carnaval de Marie-Galante. Source : Ça bouge à Marie-Galante."
  },
  {
    id: "basseterre-marie-galante-defile-saint-louis-2027-01-24",
    scene: "festif",
    city: "basseterre",
    category: "Festival",
    title: "Défilé du carnaval à Saint-Louis de Marie-Galante",
    date: "2027-01-24",
    time: "16:00",
    place: "Place Camille Soprane, 97134 Saint-Louis, Marie-Galante",
    lat: 15.953865,
    lng: -61.318983,
    price: "Gratuit",
    thumb: "",
    description: "Défilé des groupes de carnaval. Sur l'île de Marie-Galante, à rejoindre en bateau. Organisé par le Comité Carnaval de Marie-Galante. Source : Ça bouge à Marie-Galante."
  },
  {
    id: "basseterre-marie-galante-defile-grand-bourg-2027-01-31",
    scene: "festif",
    city: "basseterre",
    category: "Festival",
    title: "Défilé du carnaval à Grand-Bourg de Marie-Galante",
    date: "2027-01-31",
    time: "16:00",
    place: "Centre-ville, 97112 Grand-Bourg, Marie-Galante",
    lat: 15.882648,
    lng: -61.316365,
    price: "Gratuit",
    thumb: "",
    description: "Défilé des groupes de carnaval. Sur l'île de Marie-Galante, à rejoindre en bateau. Organisé par le Comité Carnaval de Marie-Galante. Source : Ça bouge à Marie-Galante."
  },
  {
    id: "cayenne-show-carnaval-as-mo-2027-01-08",
    scene: "spectacle",
    city: "cayenne",
    category: "Spectacle",
    title: "Le Show Carnaval de l'AS MO",
    date: "2027-01-08",
    time: "19:00",
    place: "Espace culturel Joseph Ho-Ten-You, rue du Vieux Chemin, 97354 Rémire-Montjoly",
    lat: 4.911465,
    lng: -52.275537,
    price: "15 €",
    thumb: "",
    description: "Les costumes 2027 de Touloulous et de Tololos, en musique et en danse. Source : Carnaval de Guyane."
  },
  {
    id: "cayenne-atelier-masques-touloulou-2027-01-09",
    scene: "festif",
    city: "cayenne",
    category: "Divers",
    title: "Atelier masques et accessoires de Touloulou",
    date: "2027-01-09",
    time: "08:30",
    place: "La Fabrique du Dégrad, Dégrad des Cannes, 97354 Rémire-Montjoly",
    lat: 4.856418,
    lng: -52.274996,
    price: "12 €, plus l'adhésion",
    thumb: "",
    description: "Atelier de La MAAC jusqu'à 12 h, dès 15 ans, 12 places, sur réservation. Attestation d'assurance demandée. Source : Carnaval de Guyane."
  },
  {
    id: "cayenne-macouria-garden-carnival-2027-01-10",
    scene: "festif",
    city: "cayenne",
    category: "Soirée",
    title: "La Garden Carnival 4, à Macouria",
    date: "2027-01-10",
    time: "18:00",
    place: "La Maison Blanche, 505 rue de l'École de 7ème, 97355 Macouria",
    lat: 4.944817,
    lng: -52.417151,
    price: "20 € en prévente jusqu'au 4 janvier",
    thumb: "",
    description: "Soirée non masquée avec Mécènes, Blue Stars, Karnivor et Alyans sur deux scènes. Source : Carnaval de Guyane."
  },
  {
    id: "cayenne-macouria-blue-garden-2027-01-17",
    scene: "festif",
    city: "cayenne",
    category: "Soirée",
    title: "La Blue Garden, à Macouria",
    date: "2027-01-17",
    time: "17:00",
    place: "La Maison Blanche, 505 rue de l'École de 7ème, 97355 Macouria",
    lat: 4.944817,
    lng: -52.417151,
    price: "25 € en prévente, 30 € sur place",
    thumb: "",
    description: "Soirée non masquée, tenue bleue, avec Blue Stars, Mécènes, Alyans et Ti Coco Ké Lè Blada. Source : Carnaval de Guyane."
  },
  {
    id: "cayenne-macouria-royal-garden-2027-01-24",
    scene: "festif",
    city: "cayenne",
    category: "Soirée",
    title: "La Royal Garden, à Macouria",
    date: "2027-01-24",
    time: "17:00",
    place: "La Maison Blanche, 505 rue de l'École de 7ème, 97355 Macouria",
    lat: 4.944817,
    lng: -52.417151,
    price: "Dès 20,99 €, 30 € sur place",
    thumb: "",
    description: "Soirée non masquée avec Blue Stars, Chwitteurs, Renato Decater, Lexios et DJ Seven. Source : Carnaval de Guyane, et agendaculturel.fr pour le prix."
  },
  {
    id: "cayenne-macouria-yanaval-2027-01-31",
    scene: "festif",
    city: "cayenne",
    category: "Soirée",
    title: "Yanaval, à Macouria",
    date: "2027-01-31",
    time: "16:00",
    place: "Le Grand Blanc, PK22 route nationale 1, 97355 Macouria",
    lat: 4.973375,
    lng: -52.442635,
    price: "Dès 20 €",
    thumb: "",
    description: "Soirée non masquée avec Blue Stars, Karnivor et Mécènes. Entrée côté lac Maillard. Source : Carnaval de Guyane, et agendaculturel.fr pour le prix."
  },
  {
    id: "stlo-brehal-trail-des-vikings-2027-01-10",
    scene: "sport",
    city: "stlo",
    category: "Sport",
    title: "Trail des Vikings, à Bréhal",
    date: "2027-01-10",
    time: "10:00",
    place: "Hippodrome, avenue de l'Hippodrome, 50290 Bréhal",
    lat: 48.899793,
    lng: -1.561595,
    price: "Prix à vérifier",
    thumb: "",
    description: "5,1 km à 10 h, 9,2 km à 11 h, 13,7 km à 11 h 15, randonnée à 10 h 10, courses enfants à 14 h et 14 h 30. Source : commune de Bréhal."
  },
  {
    id: "stlo-granville-petites-cailles-du-president-2027-01-23",
    scene: "spectacle",
    city: "stlo",
    category: "Théâtre",
    title: "Les petites cailles du Président, à Granville",
    date: "2027-01-23",
    time: "20:30",
    place: "Théâtre de l'Archipel, place Maréchal Foch, 50400 Granville",
    lat: 48.83901,
    lng: -1.598452,
    price: "10 €, gratuit avant 12 ans",
    thumb: "",
    description: "Comédie jouée par la troupe amateur Entre Scène et Mer, au profit d'une bonne cause. Source : L'Archipel."
  },
  {
    id: "bastia-pioggiola-dimanches-cirque-2027-01-17",
    scene: "spectacle",
    city: "bastia",
    category: "Famille",
    title: "Les Dimanches cirque, à Pioggiola",
    date: "2027-01-17",
    time: "10:00",
    place: "A Stazzona, 20259 Pioggiola",
    lat: 42.536361,
    lng: 8.996023,
    price: "25 € la séance, 8 € de 2 à 5 ans",
    thumb: "",
    description: "Atelier de cirque de L'Aria jusqu'à 16 h (12 h pour les 2 à 5 ans), débutants compris. Prévoir un pique-nique. Inscription au 04 95 61 93 99. Source : Agenda de Balagne."
  },
  {
    id: "bastia-algajola-l-eau-en-corse-2027-01-24",
    scene: "spectacle",
    city: "bastia",
    category: "Divers",
    title: "L'eau et l'agriculture en Corse, à Algajola",
    date: "2027-01-24",
    time: "10:30",
    place: "Salle de l'AFCA, place de la gare, 20220 Algajola",
    lat: 42.607779,
    lng: 8.859837,
    price: "Gratuit",
    thumb: "",
    description: "Conférence de Pierre-André Cancel, suivie d'une discussion et d'un casse-croûte. Source : Agenda de Balagne."
  },
  {
    id: "amiens-candlelight-noel-2026-12",
    scene: "musique",
    city: "amiens",
    category: "Musique classique",
    title: "Candlelight — Les classiques de Noël",
    date: "2026-12-19",
    time: "19:00",
    place: "Mégacité, Amiens",
    lat: 49.896948,
    lng: 2.269655,
    price: "Payant",
    thumb: "",
    description: "Concert aux chandelles autour des classiques de Noël, à la Mégacité d'Amiens."
  },
  {
    id: "montauban-concert-interstices-mib-2026-12",
    scene: "musique",
    city: "montauban",
    category: "Musique classique",
    title: "Concert « In the Interstices »",
    date: "2026-12-31",
    time: "11:00",
    place: "Musée Ingres Bourdelle, Montauban",
    lat: 44.017091,
    lng: 1.351880,
    price: "Payant",
    thumb: "",
    description: "Concert au musée Ingres Bourdelle (MIB) de Montauban."
  },
  {
    id: "lyon-disney-en-concert-2026-12",
    scene: "musique",
    city: "lyon",
    category: "Musique",
    title: "Disney en concert — Suivez vos rêves",
    date: "2026-12-18",
    time: "20:00",
    place: "Halle Tony Garnier, Lyon",
    lat: 45.7299,
    lng: 4.8276,
    price: "Payant",
    thumb: "",
    description: "Concert symphonique Disney, à la Halle Tony Garnier de Lyon."
  },
   {
    id: "deauville-alain-chamfort-2026",
    scene: "musique",
    city: "deauville",
    category: "Musique",
    title: "Alain Chamfort",
    date: "2026-11-28",
    time: "21:00",
    place: "Théâtre Casino Barrière Deauville, Deauville",
    lat: 49.3592,
    lng: 0.0754,
    price: "Payant",
    thumb: "",
    description: "Alain Chamfort interprète les grandes chansons de sa carrière, au Théâtre Casino Barrière Deauville.",
  },
  {
    id: "boulognesurmer-yaniss-odua-2026",
    scene: "musique",
    city: "boulognesurmer",
    category: "Reggae",
    title: "Yaniss Odua",
    date: "2026-10-15",
    time: "20:30",
    place: "Carré Sam, Boulogne-sur-Mer",
    lat: 50.7264,
    lng: 1.6147,
    price: "16€",
    thumb: "",
    description: "Yaniss Odua fête ses 30 ans de carrière avec de nouveaux titres, au Carré Sam de Boulogne-sur-Mer.",
  },
  {
    id: "boulognesurmer-malik-bentalha-2026",
    scene: "spectacle",
    city: "boulognesurmer",
    category: "Humour",
    title: "Malik Bentalha — Nouveau Monde",
    date: "2026-11-07",
    time: "20:00",
    place: "L'Embarcadère, Boulogne-sur-Mer",
    lat: 50.7264,
    lng: 1.6147,
    price: "44-52€",
    thumb: "",
    description: "Spectacle d'humour Nouveau Monde de Malik Bentalha, à L'Embarcadère de Boulogne-sur-Mer.",
  },
  {
    id: "cergy-lej-2026",
    scene: "musique",
    city: "cergy",
    category: "Musique",
    title: "L.E.J",
    date: "2026-10-03",
    time: "20:30",
    place: "Le Douze, Cergy",
    lat: 49.0367,
    lng: 2.0761,
    price: "33€",
    thumb: "",
    description: "Le trio L.E.J présente l'album S'aimer c'est une galère, au Douze à Cergy.",
  },
  {
    id: "cergy-fff-2026",
    scene: "musique",
    city: "cergy",
    category: "Musique",
    title: "FFF — U Scream",
    date: "2026-11-06",
    time: "20:30",
    place: "Le Douze, Cergy",
    lat: 49.0367,
    lng: 2.0761,
    price: "33€",
    thumb: "",
    description: "Le groupe rock FFF présente son album U Scream, au Douze à Cergy.",
  },
  {
    id: "ajaccio-titoff-2026",
    scene: "spectacle",
    city: "ajaccio",
    category: "Humour",
    title: "Titoff — Showbiz",
    date: "2026-11-13",
    time: "20:00",
    place: "Théâtre l'Empire, Ajaccio",
    lat: 41.9272,
    lng: 8.7369,
    price: "Payant",
    thumb: "",
    description: "One-man show Showbiz de Titoff, au Théâtre l'Empire d'Ajaccio.",
  },
  {
    id: "chateauroux-bourgeois-gentilhomme-2026",
    scene: "spectacle",
    city: "chateauroux",
    category: "Théâtre",
    title: "Le Bourgeois gentilhomme",
    date: "2026-10-10",
    time: "20:30",
    place: "Équinoxe, Scène Nationale, Châteauroux",
    lat: 46.8106,
    lng: 1.6947,
    price: "Payant",
    thumb: "",
    description: "Le classique de Molière Le Bourgeois gentilhomme, à Équinoxe, scène nationale de Châteauroux.",
  },
  {
    id: "chateauroux-wise-rockers-2026",
    scene: "musique",
    city: "chateauroux",
    category: "Musique",
    title: "Wise Rockers + Backyard Sound System",
    date: "2026-10-10",
    time: "20:30",
    place: "Le 9 Cube, 93 Rue Ampère, Châteauroux",
    lat: 46.8106,
    lng: 1.6947,
    price: "12€",
    thumb: "",
    description: "Soirée dub mêlant sonorités oldschool et productions analogiques, au 9 Cube de Châteauroux.",
  },
  {
    id: "angouleme-st-graal-2026",
    scene: "musique",
    city: "angouleme",
    category: "Musique",
    title: "St Graal",
    date: "2026-10-08",
    time: "20:30",
    place: "La Nef, Angoulême",
    lat: 45.6484,
    lng: 0.1560,
    price: "18€",
    thumb: "",
    description: "Concert pop, guitares et électro de St Graal, à La Nef d'Angoulême.",
  },
  {
    id: "angouleme-girls-in-hawaii-2026",
    scene: "musique",
    city: "angouleme",
    category: "Musique",
    title: "Girls in Hawaii",
    date: "2026-11-19",
    time: "19:30",
    place: "La Nef, Angoulême",
    lat: 45.6484,
    lng: 0.1560,
    price: "27€",
    thumb: "",
    description: "Concert du groupe belge de rock indépendant Girls in Hawaii, à La Nef d'Angoulême.",
  },
  {
    id: "agen-patrick-sebastien-2026",
    scene: "spectacle",
    city: "agen",
    category: "Spectacle",
    title: "Patrick Sébastien — Hommages et Dessert",
    date: "2026-10-07",
    time: "20:30",
    place: "Agen Agora, Agen",
    lat: 44.2049,
    lng: 0.6212,
    price: "46€",
    thumb: "",
    description: "One-man show musical de Patrick Sébastien, à Agen Agora.",
  },
  {
    id: "agen-nadau-2026",
    scene: "musique",
    city: "agen",
    category: "Musique",
    title: "Nadau",
    date: "2026-11-07",
    time: "20:30",
    place: "Agen Agora — Centre des Congrès, Agen",
    lat: 44.2049,
    lng: 0.6212,
    price: "37€",
    thumb: "",
    description: "Concert de chansons et poésie occitanes du groupe Nadau, à Agen Agora.",
  },
  {
    id: "quimper-thiefaine-2026",
    scene: "musique",
    city: "quimper",
    category: "Musique",
    title: "Hubert-Félix Thiéfaine — Tournée des Adieux",
    date: "2026-10-04",
    time: "18:00",
    place: "Pavillon de Penvillers, Quimper",
    lat: 47.9960,
    lng: -4.0972,
    price: "52-72€",
    thumb: "",
    description: "Concert de la tournée des adieux d'Hubert-Félix Thiéfaine, célébrant près de 50 ans de carrière, au Pavillon de Penvillers.",
  },
  {
    id: "quimper-julien-clerc-2026",
    scene: "musique",
    city: "quimper",
    category: "Musique",
    title: "Julien Clerc — Une Vie",
    date: "2026-11-13",
    time: "20:00",
    place: "Grande Salle Événementielle, Quimper",
    lat: 47.9960,
    lng: -4.0972,
    price: "50-70€",
    thumb: "",
    description: "Concert Une Vie de Julien Clerc, à la Grande Salle Événementielle de Quimper.",
  },
  {
    id: "annecy-malik-bentalha-2026",
    scene: "spectacle",
    city: "annecy",
    category: "Humour",
    title: "Malik Bentalha — Nouveau Monde",
    date: "2026-10-02",
    time: "20:00",
    place: "Arcadium, Annecy",
    lat: 45.8992,
    lng: 6.1294,
    price: "47-52€",
    thumb: "",
    description: "Spectacle d'humour Nouveau Monde de Malik Bentalha, à l'Arcadium d'Annecy.",
  },
  {
    id: "annecy-couleur-emotions-2026",
    scene: "spectacle",
    city: "annecy",
    category: "Spectacle jeune public",
    title: "La couleur des émotions",
    date: "2026-10-26",
    time: "15:00",
    place: "Salle Pierre Lamy, Annecy",
    lat: 45.8992,
    lng: 6.1294,
    price: "11€",
    thumb: "",
    description: "Spectacle jeune public mêlant théâtre de clown et d'objets, à la Salle Pierre Lamy d'Annecy.",
  },
  {
    id: "saintmalo-quai-des-bulles-2026",
    scene: "festival",
    city: "saintmalo",
    category: "Festival BD",
    title: "Festival Quai des Bulles",
    date: "2026-10-09",
    time: "09:30",
    place: "Palais du Grand Large, Quai Duguay-Trouin, Saint-Malo",
    lat: 48.6493,
    lng: -2.0257,
    price: "14€",
    thumb: "",
    description: "45e édition du festival de bande dessinée Quai des Bulles, du 9 au 11 octobre, au Palais du Grand Large de Saint-Malo.",
  },
  {
    id: "saintmalo-route-du-rhum-2026",
    scene: "port",
    city: "saintmalo",
    category: "Nautisme",
    title: "Départ de la Route du Rhum — Destination Guadeloupe",
    date: "2026-11-01",
    time: "13:02",
    place: "Saint-Malo",
    lat: 48.6493,
    lng: -2.0257,
    price: "Gratuit",
    thumb: "",
    description: "Départ de la course transatlantique en solitaire Route du Rhum — Destination Guadeloupe, au large de Saint-Malo.",
  },
  {
    id: "cahors-la-chica-okali-2026",
    scene: "musique",
    city: "cahors",
    category: "Musique",
    title: "La Chica et Okali",
    date: "2026-10-16",
    time: "21:00",
    place: "Les Docks, Cahors",
    lat: 44.4478,
    lng: 1.4370,
    price: "Payant",
    thumb: "",
    description: "Concert pop-rock aux racines latines et sonorités électroniques, avec La Chica et Okali, aux Docks de Cahors.",
  },
  {
    id: "stetienne-thomas-gt-2026",
    scene: "spectacle",
    city: "stetienne",
    category: "Humour",
    title: "Thomas GT — Artichaut",
    date: "2026-10-03",
    time: "20:30",
    place: "Les Trois Ducs, Saint-Étienne",
    lat: 45.4397,
    lng: 4.3872,
    price: "19-24€",
    thumb: "",
    description: "One-man show Artichaut de Thomas GT, aux Trois Ducs de Saint-Étienne.",
  },
  {
    id: "stdenisreunion-ultra-vomit-2026",
    scene: "musique",
    city: "stdenisreunion",
    category: "Musique",
    title: "Ultra Vomit",
    date: "2026-10-30",
    time: "20:00",
    place: "Palaxa, Saint-Denis (La Réunion)",
    lat: -20.8823,
    lng: 55.4504,
    price: "19-22€",
    thumb: "",
    description: "Concert du groupe metal Ultra Vomit pour ses 25 ans de carrière, au Palaxa de Saint-Denis.",
  },
  {
    id: "beaune-airs-songes-2026",
    scene: "musique",
    city: "beaune",
    category: "Musique classique",
    title: "Airs et songes de la Traversière",
    date: "2026-10-03",
    time: "20:30",
    place: "Salle des Pôvres, Hôtel-Dieu des Hospices de Beaune, Beaune",
    lat: 47.0245,
    lng: 4.8397,
    price: "15-20€",
    thumb: "",
    description: "Soirée de musique baroque à la flûte traversière, salle des Pôvres de l'Hôtel-Dieu des Hospices de Beaune.",
  },
  {
    id: "arras-comedies-musicales-2026",
    scene: "spectacle",
    city: "arras",
    category: "Comédie musicale",
    title: "Les Plus Belles Comédies Musicales",
    date: "2026-10-24",
    time: "20:30",
    place: "Casino d'Arras (La Grand'Scène), Arras",
    lat: 50.2916,
    lng: 2.7773,
    price: "Payant",
    thumb: "",
    description: "Spectacle Les Plus Belles Comédies Musicales, voix puissantes et numéros chorégraphiés, au Casino d'Arras.",
  },
  {
    id: "stnazaire-st-graal-2026",
    scene: "musique",
    city: "stnazaire",
    category: "Musique",
    title: "St Graal + Noée",
    date: "2026-10-10",
    time: "21:00",
    place: "Le VIP, Saint-Nazaire",
    lat: 47.2734,
    lng: -2.2137,
    price: "24€",
    thumb: "",
    description: "Concert pop-rock de St Graal, avec Noée en première partie, au VIP de Saint-Nazaire.",
  },
  {
    id: "calais-calogero-2026",
    scene: "musique",
    city: "calais",
    category: "Musique",
    title: "Calogero — Un soir dans les théâtres",
    date: "2026-10-08",
    time: "20:30",
    place: "Grand Théâtre de Calais, Calais",
    lat: 50.9513,
    lng: 1.8587,
    price: "34€",
    thumb: "",
    description: "Concert intimiste de Calogero, versions revisitées de ses plus grands titres, au Grand Théâtre de Calais.",
  },
  {
    id: "macon-salon-habitat-2026",
    scene: "festif",
    city: "macon",
    category: "Salon",
    title: "Salon Habitat & Déco de Mâcon",
    date: "2026-10-09",
    time: "10:00",
    place: "Parc des Expositions, Mâcon",
    lat: 46.3067,
    lng: 4.8283,
    price: "Gratuit",
    thumb: "",
    description: "Salon Habitat & Déco réunissant plus de 130 professionnels de la construction, rénovation et décoration, au Parc des Expositions de Mâcon.",
  },
  {
    id: "evreux-ben-oncle-soul-2026",
    scene: "musique",
    city: "evreux",
    category: "Musique",
    title: "Ben l'Oncle Soul",
    date: "2026-10-02",
    time: "20:00",
    place: "Le Kubb, Le Tangram, Évreux",
    lat: 49.0270,
    lng: 1.1511,
    price: "30€",
    thumb: "",
    description: "Concert soul/pop de Ben l'Oncle Soul, présentation de l'album Sad Generation, au Kubb du Tangram d'Évreux.",
  },  
  {
    id: "nancy-sisters-of-mercy-2026",
    scene: "musique",
    city: "nancy",
    category: "Musique",
    title: "The Sisters of Mercy",
    date: "2026-10-02",
    time: "20:00",
    place: "L'Autre Canal, Nancy",
    lat: 48.6921,
    lng: 6.1844,
    price: "42€",
    thumb: "",
    description: "Concert de The Sisters of Mercy à L'Autre Canal de Nancy.",
  },
  {
    id: "nevers-diner-de-cons-2026",
    scene: "spectacle",
    city: "nevers",
    category: "Théâtre",
    title: "Le Dîner de Cons",
    date: "2026-10-24",
    time: "18:00",
    place: "Théâtre Municipal de Nevers, Nevers",
    lat: 46.9896,
    lng: 3.1590,
    price: "24€",
    thumb: "",
    description: "Comédie classique Le Dîner de Cons, au Théâtre Municipal de Nevers.",
  },
  {
    id: "beziers-chantal-ladesou-2026",
    scene: "spectacle",
    city: "beziers",
    category: "Humour",
    title: "Chantal Ladesou — Iconique",
    date: "2026-10-17",
    time: "20:30",
    place: "Zinga Zanga, Béziers",
    lat: 43.3444,
    lng: 3.2158,
    price: "39-59€",
    thumb: "",
    description: "One-woman show Iconique de Chantal Ladesou, à Zinga Zanga, Béziers.",
  },
  {
    id: "laval-roi-lear-2026",
    scene: "spectacle",
    city: "laval",
    category: "Théâtre",
    title: "Le Roi Lear",
    date: "2026-10-07",
    time: "20:30",
    place: "Théâtre de Laval (Salle B. Hendricks), Laval",
    lat: 48.0698,
    lng: -0.7700,
    price: "Payant",
    thumb: "",
    description: "Le Roi Lear par le Théâtre Amer, au Théâtre de Laval.",
  },
  {
    id: "poitiers-47ter-2026",
    scene: "musique",
    city: "poitiers",
    category: "Musique",
    title: "47Ter",
    date: "2026-10-03",
    time: "21:00",
    place: "Espace Republic Corner, Poitiers",
    lat: 46.5802,
    lng: 0.3404,
    price: "33€",
    thumb: "",
    description: "Concert de 47Ter à l'Espace Republic Corner de Poitiers.",
  },
  {
    id: "lons-louise-morstan-2026",
    scene: "spectacle",
    city: "lons",
    category: "Théâtre",
    title: "Louise Morstan et la Marmotte Rouge",
    date: "2026-10-09",
    time: "20:30",
    place: "Salle du bœuf sur le toit, Lons-le-Saunier",
    lat: 46.6739,
    lng: 5.5500,
    price: "20-22€",
    thumb: "",
    description: "Comédie policière dans le Paris de 1924, avec la détective Louise Morstan.",
  },
  {
    id: "stbrieuc-benjamin-biolay-2026",
    scene: "musique",
    city: "stbrieuc",
    category: "Musique",
    title: "Benjamin Biolay",
    date: "2026-10-09",
    time: "20:00",
    place: "Salle Hermione, Saint-Brieuc",
    lat: 48.5142,
    lng: -2.7652,
    price: "Payant",
    thumb: "",
    description: "Concert de Benjamin Biolay pour la présentation de l'album Le Disque Bleu, à la Salle Hermione de Saint-Brieuc.",
  },
  {
    id: "auxerre-liszt-confidences-2026",
    scene: "musique",
    city: "auxerre",
    category: "Musique classique",
    title: "Liszt, confidences et passions",
    date: "2026-10-15",
    time: "20:00",
    place: "Théâtre d'Auxerre, Auxerre",
    lat: 47.7982,
    lng: 3.5730,
    price: "Payant",
    thumb: "",
    description: "Concert Liszt, confidences et passions, au Théâtre d'Auxerre.",
  },
  {
    id: "lepuy-nadau-2026",
    scene: "musique",
    city: "lepuy",
    category: "Musique",
    title: "Nadau",
    date: "2026-10-30",
    time: "20:30",
    place: "Théâtre du Puy-en-Velay, Le Puy-en-Velay",
    lat: 45.0430,
    lng: 3.8850,
    price: "Payant",
    thumb: "",
    description: "Deux soirées de concert du groupe Nadau au Théâtre du Puy-en-Velay.",
  },
  {
    id: "nimes-arno-maxx-2026",
    scene: "musique",
    city: "nimes",
    category: "Musique",
    title: "Arno Maxx : Hommage à Sting",
    date: "2026-10-15",
    time: "20:30",
    place: "La Comédie de Nîmes, Nîmes",
    lat: 43.8367,
    lng: 4.3601,
    price: "15€",
    thumb: "",
    description: "Hommage pop-rock à Sting par Arno Maxx, à La Comédie de Nîmes.",
  },
  {
    id: "perpignan-chantal-ladesou-2026",
    scene: "spectacle",
    city: "perpignan",
    category: "Humour",
    title: "Chantal Ladesou — Iconique",
    date: "2026-10-18",
    time: "20:30",
    place: "Palais des Congrès, Perpignan",
    lat: 42.6886,
    lng: 2.8948,
    price: "25-49€",
    thumb: "",
    description: "One-woman show Iconique de Chantal Ladesou, au Palais des Congrès de Perpignan.",
  },
  {
    id: "grenoble-capitaine-frimousse-2026",
    scene: "spectacle",
    city: "grenoble",
    category: "Spectacle jeune public",
    title: "Capitaine Frimousse et le trésor des Océans",
    date: "2026-10-24",
    time: "15:00",
    place: "Comédie de Grenoble, Grenoble",
    lat: 45.1885,
    lng: 5.7245,
    price: "12€",
    thumb: "",
    description: "Comédie musicale jeune public (4-10 ans) suivant la quête d'un capitaine, à la Comédie de Grenoble, du 3 au 27 octobre.",
  },
  {
    id: "evry-as-we-are-2026",
    scene: "spectacle",
    city: "evry",
    category: "Danse",
    title: "As we are",
    date: "2026-10-08",
    time: "20:30",
    place: "Théâtre de l'Agora, scène nationale d'Évry et de l'Essonne, Évry-Courcouronnes",
    lat: 48.6300,
    lng: 2.4400,
    price: "Payant",
    thumb: "",
    description: "Programme double de danse africaine explorant l'héritage, avec des pièces de Gregory Maqoma et un hommage à Joséphine Baker.",
  },
  {
    id: "cherbourg-village-sciences-2026",
    scene: "festif",
    city: "cherbourg",
    category: "Sciences",
    title: "Village des sciences de Cherbourg-en-Cotentin",
    date: "2026-10-02",
    time: "10:00",
    place: "Cherbourg-en-Cotentin",
    lat: 49.6337,
    lng: -1.6222,
    price: "Gratuit",
    thumb: "",
    description: "Village des sciences avec ateliers et animations grand public à Cherbourg-en-Cotentin, du 2 au 4 octobre.",
  },
  {
    id: "rodez-cultivons-tenailles-2026",
    scene: "spectacle",
    city: "rodez",
    category: "Théâtre",
    title: "Cultivons des tenailles",
    date: "2026-10-06",
    time: "20:30",
    place: "MJC de Rodez, Rodez",
    lat: 44.3506,
    lng: 2.5730,
    price: "Payant",
    thumb: "",
    description: "Performance en solo du Collectif du souffleur sur l'exil et la fraternité de cinq personnages, à la MJC de Rodez.",
  },
  {
    id: "annemasse-reverend-peyton-2026",
    scene: "musique",
    city: "annemasse",
    category: "Musique",
    title: "The Reverend Peyton's Big Damn Band",
    date: "2026-10-03",
    time: "20:30",
    place: "Château Rouge, Annemasse",
    lat: 46.1936,
    lng: 6.2358,
    price: "24€",
    thumb: "",
    description: "Blues roots avec fingerpicking guitare et influences jazz/punk, au Château Rouge d'Annemasse.",
  },
  {
    id: "bourgenbresse-sclavis-2026",
    scene: "musique",
    city: "bourgenbresse",
    category: "Jazz",
    title: "Louis Sclavis — Au-dessus de l'Obscurité",
    date: "2026-10-09",
    time: "20:30",
    place: "Amphitorium, Bourg-en-Bresse",
    lat: 46.2059,
    lng: 5.2265,
    price: "8-25€",
    thumb: "",
    description: "Composition jazz mêlant clarinettes, percussions et voix, avec le percussionniste Keyvan Chemirani.",
  },
  {
    id: "tarbes-sofia-belabbes-2026",
    scene: "spectacle",
    city: "tarbes",
    category: "Humour",
    title: "Sofia Belabbes",
    date: "2026-10-14",
    time: "20:30",
    place: "Théâtre des Nouveautés de Tarbes, Tarbes",
    lat: 43.2328,
    lng: 0.0781,
    price: "Payant",
    thumb: "",
    description: "One-woman show humoristique de Sofia Belabbes sur les travers de la société, au Théâtre des Nouveautés de Tarbes.",
  },
  {
    id: "compiegne-truffaz-lizana-2026",
    scene: "musique",
    city: "compiegne",
    category: "Jazz",
    title: "Erik Truffaz et Antonio Lizana",
    date: "2026-10-15",
    time: "20:30",
    place: "Espace Jean Legendre, Compiègne",
    lat: 49.4180,
    lng: 2.8260,
    price: "20-28€",
    thumb: "",
    description: "Concert jazz trompette et saxophone en hommage à Miles Davis, à l'Espace Jean Legendre de Compiègne.",
  },
  {
    id: "foix-vie-est-une-fete-2026",
    scene: "spectacle",
    city: "foix",
    category: "Théâtre",
    title: "La vie est une fête",
    date: "2026-10-07",
    time: "19:30",
    place: "L'Estive, scène nationale de Foix et de l'Ariège, Foix",
    lat: 42.9647,
    lng: 1.6053,
    price: "Payant",
    thumb: "",
    description: "Pièce des Chiens de Navarre explorant la folie du monde, à L'Estive, scène nationale de Foix et de l'Ariège.",
  },
  {
    id: "lyon-capucon-young-2026",
    scene: "musique",
    city: "lyon",
    category: "Musique classique",
    title: "Gautier Capuçon / Simone Young — Ravel / Saint-Saëns",
    date: "2026-10-01",
    time: "20:00",
    place: "Auditorium Maurice Ravel, Lyon",
    lat: 45.7640,
    lng: 4.8357,
    price: "Payant",
    thumb: "",
    description: "Concert symphonique de l'Orchestre National de Lyon avec le violoncelliste Gautier Capuçon sous la direction de Simone Young, programme Ravel / Saint-Saëns.",
  },
  {
    id: "nanterre-heure-exquise-2026",
    scene: "musique",
    city: "nanterre",
    category: "Musique",
    title: "L'Heure exquise — Exquises Barbara",
    date: "2026-10-20",
    time: "19:00",
    place: "Maison de la Musique de Nanterre, Nanterre",
    lat: 48.8924,
    lng: 2.2065,
    price: "Payant",
    thumb: "",
    description: "Cabaret musical hommage à Barbara, voix lyriques, piano et accordéon, à la Maison de la Musique de Nanterre.",
  },
  {
    id: "aurillac-demeter-2026",
    scene: "spectacle",
    city: "aurillac",
    category: "Spectacle",
    title: "DEMETER — L'enlèvement de Koré",
    date: "2026-10-06",
    time: "20:30",
    place: "Théâtre d'Aurillac, Aurillac",
    lat: 44.9276,
    lng: 2.4434,
    price: "Payant",
    thumb: "",
    description: "Spectacle DEMETER — L'enlèvement de Koré au Théâtre d'Aurillac.",
  },
  {
    id: "st-voiles-2026",
    scene: "port",
    city: "st",
    category: "Nautisme",
    title: "Les Voiles de Saint-Tropez",
    date: "2026-10-01",
    time: "10:00",
    place: "Port de Saint-Tropez, Saint-Tropez",
    lat: 43.2677,
    lng: 6.6407,
    price: "Gratuit",
    thumb: "",
    description: "Régates historiques Les Voiles de Saint-Tropez, réunissant environ 250 bateaux dont de nombreux voiliers classiques, du 26 septembre au 4 octobre.",
  },
  {
    id: "ram-belles-soirees-hasard",
    scene: "spectacle",
    city: "ram",
    category: "Spectacle",
    title: "Les Belles Soirées de Ramatuelle — Hasard et Coups Durs",
    date: "2026-10-09",
    time: "20:30",
    place: "Ramatuelle",
    lat: 43.2135,
    lng: 6.6155,
    price: "Gratuit",
    thumb: "",
    description: "Spectacle de magie, comédie et mentalisme, Hasard et Coups Durs, dans le cadre des Belles Soirées de Ramatuelle, entrée libre.",
  },
  {
    id: "ste-tour-carree",
    scene: "festif",
    city: "ste",
    category: "Visite guidée",
    title: "Visite guidée de la Tour Carrée — Maison des Traditions",
    date: "2026-10-08",
    time: "10:00",
    place: "Tour Carrée, Sainte-Maxime",
    lat: 43.3097,
    lng: 6.6390,
    price: "Payant",
    thumb: "",
    description: "Visite guidée de la Tour Carrée, Maison des Traditions de Sainte-Maxime.",
  },
  {
    id: "lcv-octobre-rose",
    scene: "festif",
    city: "lcv",
    category: "Sensibilisation",
    title: "Octobre Rose",
    date: "2026-10-01",
    time: "09:00",
    place: "La Croix-Valmer",
    lat: 43.2076,
    lng: 6.5729,
    price: "Gratuit",
    thumb: "",
    description: "Campagne de sensibilisation Octobre Rose à La Croix-Valmer, du 1er octobre au 2 novembre.",
  },
  {
    id: "sens-salleron-cottin-expo",
    scene: "expo",
    city: "sens",
    category: "Exposition",
    title: "Salleron-Cottin, un album de famille",
    date: "2026-10-20",
    time: "14:00",
    place: "Sens",
    lat: 48.1975,
    lng: 3.2823,
    price: "Gratuit",
    thumb: "",
    description: "Exposition Salleron-Cottin, un album de famille, à Sens, jusqu'au 20 octobre.",
  },
  {
    id: "stdenisreunion-je-suis-trop-vert",
    scene: "spectacle",
    city: "stdenisreunion",
    category: "Théâtre",
    title: "Je suis trop vert — Cie du Kairos",
    date: "2026-10-07",
    time: "18:00",
    place: "CDNOI, 2 rue du Maréchal Leclerc, Saint-Denis (La Réunion)",
    lat: -20.8823,
    lng: 55.4504,
    price: "Payant",
    thumb: "",
    description: "Spectacle Je suis trop vert, par la Compagnie du Kairos, au CDNOI, Centre Dramatique National de l'Océan Indien, à Saint-Denis.",
  },
  {
    id: "evry-1664",
    scene: "spectacle",
    city: "evry",
    category: "Théâtre",
    title: "1664",
    date: "2026-10-01",
    time: "19:30",
    place: "Théâtre de l'Agora, Allée de l'Agora, Évry-Courcouronnes",
    lat: 48.6300,
    lng: 2.4400,
    price: "Payant",
    thumb: "",
    description: "Spectacle 1664, au Théâtre de l'Agora, Scène nationale d'Évry et de l'Essonne.",
  },
  {
    id: "beaune-mariage-force",
    scene: "spectacle",
    city: "beaune",
    category: "Théâtre",
    title: "Le Mariage forcé",
    date: "2026-10-07",
    time: "20:00",
    place: "Théâtre de Beaune, 64 rue de Lorraine, Beaune",
    lat: 47.0245,
    lng: 4.8397,
    price: "Payant",
    thumb: "",
    description: "Pièce de théâtre Le Mariage forcé, au Théâtre municipal de Beaune.",
  }, 
  {
    id: "arras-valentina",
    scene: "spectacle",
    city: "arras",
    category: "Théâtre",
    title: "Valentina — Caroline Guiela Nguyen",
    date: "2026-10-07",
    time: "20:00",
    place: "Tandem, Théâtre d'Arras, 7 place du Théâtre, Arras",
    lat: 50.2916,
    lng: 2.7773,
    price: "Payant",
    thumb: "",
    description: "Création théâtrale Valentina, de Caroline Guiela Nguyen, à Tandem, Scène nationale, Théâtre d'Arras, du 7 au 9 octobre.",
  },
  {
    id: "laon-monte-souris",
    scene: "spectacle",
    city: "laon",
    category: "Spectacle jeune public",
    title: "Monte&souris — Compagnie Racines Carrées",
    date: "2026-10-14",
    time: "15:00",
    place: "Théâtre Guy-Sabatier de la MAL, 2 Place Aubry, Laon",
    lat: 49.5642,
    lng: 3.6222,
    price: "Payant",
    thumb: "",
    description: "Spectacle de danse jeune public Monte&souris, par la Compagnie Racines Carrées, à la Maison des Arts et Loisirs de Laon.",
  },
  {
    id: "calais-calogero",
    scene: "musique",
    city: "calais",
    category: "Musique",
    title: "Calogero",
    date: "2026-10-08",
    time: "20:30",
    place: "Grand Théâtre, Place Albert 1er, Calais",
    lat: 50.9513,
    lng: 1.8587,
    price: "Payant",
    thumb: "",
    description: "Concert de Calogero, au Grand Théâtre de Calais.",
  },
  {
    id: "charleville-affaire-tueur-ombre",
    scene: "spectacle",
    city: "charleville",
    category: "Théâtre",
    title: "L'Affaire du tueur de l'Ombre",
    date: "2026-10-15",
    time: "20:00",
    place: "Théâtre de Charleville-Mézières, Place du Théâtre, Charleville-Mézières",
    lat: 49.7739,
    lng: 4.7196,
    price: "Payant",
    thumb: "",
    description: "Pièce de théâtre L'Affaire du tueur de l'Ombre, au Théâtre de Charleville-Mézières.",
  },
  {
    id: "lons-fin-du-debut",
    scene: "spectacle",
    city: "lons",
    category: "Théâtre",
    title: "La Fin du début — Solal Bouloudnine",
    date: "2026-10-06",
    time: "20:00",
    place: "Théâtre de Lons-le-Saunier, Place de la Liberté, Lons-le-Saunier",
    lat: 46.6739,
    lng: 5.5500,
    price: "Payant",
    thumb: "",
    description: "Spectacle La Fin du début, de et avec Solal Bouloudnine et Olivier Veillon, au Théâtre de Lons-le-Saunier.",
  },
  {
    id: "stbrieuc-123-poquelin",
    scene: "spectacle",
    city: "stbrieuc",
    category: "Théâtre",
    title: "1, 2, 3 Poquelin — Collectif tg STAN",
    date: "2026-10-06",
    time: "20:00",
    place: "La Passerelle, Place de la Résistance, Saint-Brieuc",
    lat: 48.5142,
    lng: -2.7652,
    price: "Payant",
    thumb: "",
    description: "Spectacle théâtral autour de six pièces de Molière, par le collectif belge tg STAN, à La Passerelle, Scène nationale de Saint-Brieuc.",
  },
  {
    id: "montdemarsan-hommage-leonard-cohen",
    scene: "musique",
    city: "montdemarsan",
    category: "Musique",
    title: "Hommage à Léonard Cohen — H-Burns & The Stranger Quartet",
    date: "2026-10-10",
    time: "20:30",
    place: "Le Molière, Place Charles De Gaulle, Mont-de-Marsan",
    lat: 43.8905,
    lng: -0.4995,
    price: "Payant",
    thumb: "",
    description: "Concert hommage à Léonard Cohen par H-Burns et The Stranger Quartet, au Molière, Théâtres de Gascogne à Mont-de-Marsan.",
  }, 
  {
    id: "basseterre-news-de-la-maf",
    scene: "spectacle",
    city: "basseterre",
    category: "Théâtre",
    title: "Les news de la MAF",
    date: "2026-10-10",
    time: "18:00",
    place: "L'Artchipel, Salle Jenny Alpha, Boulevard Félix Eboué, Basse-Terre",
    lat: 15.9958,
    lng: -61.7296,
    price: "Payant",
    thumb: "",
    description: "Pièce de théâtre Les news de la MAF, sur la situation des femmes en prison, à L'Artchipel, Scène nationale de Guadeloupe.",
  },
  {
    id: "fortdefrance-heroines-beatrice-boulaye",
    scene: "spectacle",
    city: "fortdefrance",
    category: "Spectacle",
    title: "Héroïnes — Béatrice de La Boulaye",
    date: "2026-10-13",
    time: "20:00",
    place: "Grand Carbet du Parc Culturel Aimé Césaire, Place José-Marty, Fort-de-France",
    lat: 14.6161,
    lng: -61.0588,
    price: "Payant",
    thumb: "",
    description: "Spectacle Héroïnes de Béatrice de La Boulaye, au Grand Carbet du Parc Culturel Aimé Césaire de Fort-de-France.",
  },
  {
    id: "boulognesurmer-avant-que-joublie",
    scene: "spectacle",
    city: "boulognesurmer",
    category: "Danse",
    title: "Avant que j'oublie",
    date: "2026-10-10",
    time: "20:00",
    place: "L'Embarcadère, 9 Quai Thurot, Boulogne-sur-Mer",
    lat: 50.7264,
    lng: 1.6147,
    price: "Payant",
    thumb: "",
    description: "Spectacle de danse Avant que j'oublie, à L'Embarcadère, Palais des spectacles et des congrès de Boulogne-sur-Mer.",
  },
  {
    id: "gueret-fleurs-pour-algernon",
    scene: "spectacle",
    city: "gueret",
    category: "Théâtre",
    title: "Des fleurs pour Algernon — William Mesguich",
    date: "2026-10-15",
    time: "20:30",
    place: "La Guérétoise de spectacle, Espace Fayolle, 6 avenue Fayolle, Guéret",
    lat: 46.1667,
    lng: 1.8667,
    price: "Payant",
    thumb: "",
    description: "Adaptation théâtrale du roman de Daniel Keyes par William Mesguich, à La Guérétoise de spectacle, Scène conventionnée de Guéret.",
  },
  {
    id: "chaumont-parhelie-ciel-reims",
    scene: "spectacle",
    city: "chaumont",
    category: "Théâtre",
    title: "Un parhélie dans le ciel de Reims",
    date: "2026-10-22",
    time: "19:00",
    place: "Le Nouveau Relax, 15 bis rue Lévy-Alphandéry, Chaumont",
    lat: 48.1113,
    lng: 5.1394,
    price: "Gratuit",
    thumb: "",
    description: "Sortie de résidence Un parhélie dans le ciel de Reims, mêlant théâtre, musique live, marionnettes et magie nouvelle, au Nouveau Relax de Chaumont.",
  },
  {
    id: "mende-maldonne",
    scene: "spectacle",
    city: "mende",
    category: "Danse",
    title: "Maldonne",
    date: "2026-11-25",
    time: "20:30",
    place: "Le Théâtre de Mende, Place du Foirail, Mende",
    lat: 44.5183,
    lng: 3.5003,
    price: "Payant",
    thumb: "",
    description: "Spectacle de danse Maldonne, au Théâtre de Mende, dans le cadre des Scènes Croisées de Lozère.",
  },
  {
    id: "digne-benedicte-bousquet",
    scene: "spectacle",
    city: "digne",
    category: "Spectacle",
    title: "Bénédicte Bousquet",
    date: "2026-10-16",
    time: "20:30",
    place: "Centre Culturel René Char, 45 avenue du 8 mai 1945, Digne-les-Bains",
    lat: 44.0916,
    lng: 6.2354,
    price: "Payant",
    thumb: "",
    description: "Spectacle de Bénédicte Bousquet, au Centre Culturel René Char de Digne-les-Bains.",
  },
  {
    id: "montgeron-julien-lieb",
    scene: "musique",
    city: "montgeron",
    category: "Musique",
    title: "Julien Lieb — Naufragés Tour",
    date: "2026-11-26",
    time: "20:30",
    place: "L'Astral, 121 Avenue de la République, Montgeron",
    lat: 48.7039,
    lng: 2.4605,
    price: "Payant",
    thumb: "",
    description: "Concert de Julien Lieb, Naufragés Tour, à L'Astral de Montgeron.",
  },
  {
    id: "cherbourg-bigre",
    scene: "spectacle",
    city: "cherbourg",
    category: "Théâtre",
    title: "Bigre",
    date: "2026-10-01",
    time: "20:00",
    place: "Le Trident, Théâtre à l'Italienne, Place du Général De Gaulle, Cherbourg-en-Cotentin",
    lat: 49.6337,
    lng: -1.6222,
    price: "Payant",
    thumb: "",
    description: "Spectacle Bigre, au Trident — Théâtre à l'Italienne, Scène nationale de Cherbourg-en-Cotentin, du 1er au 3 octobre.",
  },
  {
    id: "chalons-phedre",
    scene: "spectacle",
    city: "chalons",
    category: "Théâtre",
    title: "Phèdre",
    date: "2026-10-14",
    time: "20:00",
    place: "La Comète, 5 Rue des Fripiers, Châlons-en-Champagne",
    lat: 48.9566,
    lng: 4.3634,
    price: "Payant",
    thumb: "",
    description: "Spectacle Phèdre, à La Comète, Scène nationale de Châlons-en-Champagne.",
  },
  {
    id: "foix-rio-abajo",
    scene: "musique",
    city: "foix",
    category: "Musique",
    title: "Rebecca Roger Cruz — Río Abajo",
    date: "2026-10-03",
    time: "20:30",
    place: "L'Estive, 20 avenue du Général de Gaulle, Foix",
    lat: 42.9647,
    lng: 1.6053,
    price: "Payant",
    thumb: "",
    description: "Concert de musique du monde Río Abajo par Rebecca Roger Cruz, à L'Estive, Scène nationale de Foix et de l'Ariège.",
  },
  {
    id: "rodez-pierre-emmanuel-barre",
    scene: "spectacle",
    city: "rodez",
    category: "Humour",
    title: "Pierre-Emmanuel Barré",
    date: "2026-10-01",
    time: "20:00",
    place: "Amphithéâtre, Boulevard du 122e RI, Rodez",
    lat: 44.3506,
    lng: 2.5730,
    price: "Payant",
    thumb: "",
    description: "One-man-show de Pierre-Emmanuel Barré, à l'Amphithéâtre de Rodez.",
  },
  {
    id: "stlo-cascadeur",
    scene: "musique",
    city: "stlo",
    category: "Musique",
    title: "Cascadeur — Les Rendez-Vous Soniques",
    date: "2026-11-10",
    time: "20:30",
    place: "Théâtre Roger Ferdinand, Rue Octave Feuillet, Saint-Lô",
    lat: 49.1147,
    lng: -1.0900,
    price: "Payant",
    thumb: "",
    description: "Concert de Cascadeur, dans le cadre du festival Les Rendez-Vous Soniques, au Théâtre Roger Ferdinand de Saint-Lô.",
  },
  {
    id: "moulins-michel-jonasz",
    scene: "musique",
    city: "moulins",
    category: "Musique",
    title: "Michel Jonasz",
    date: "2026-10-17",
    time: "20:30",
    place: "Théâtre municipal, 13 rue Candie, Moulins",
    lat: 46.5654,
    lng: 3.3328,
    price: "Payant",
    thumb: "",
    description: "Concert de Michel Jonasz au Théâtre municipal de Moulins.",
  },
  {
    id: "creteil-poussiere-dor-eicher",
    scene: "musique",
    city: "creteil",
    category: "Musique",
    title: "Poussière d'or — Stephan Eicher",
    date: "2026-10-12",
    time: "20:30",
    place: "Maison des Arts de Créteil, Place Salvador Allende, Créteil",
    lat: 48.7904,
    lng: 2.4556,
    price: "Payant",
    thumb: "",
    description: "Concert de Stephan Eicher, Poussière d'or, à la Maison des Arts de Créteil.",
  },
  {
    id: "annemasse-erik-truffaz",
    scene: "musique",
    city: "annemasse",
    category: "Musique",
    title: "Erik Truffaz avec l'Orchestre des Alpes & du Léman",
    date: "2026-10-01",
    time: "20:30",
    place: "Château Rouge, 1 Route de Bonneville, Annemasse",
    lat: 46.1936,
    lng: 6.2358,
    price: "Payant",
    thumb: "",
    description: "Concert d'Erik Truffaz avec l'Orchestre des Alpes et du Léman, à Château Rouge, Scène conventionnée d'Annemasse.",
  }, 
  {
    id: "cergy-pente-raide",
    scene: "spectacle",
    city: "cergy",
    category: "Spectacle",
    title: "Pente raide — Samira Negrouche & Marin Fouqué",
    date: "2026-10-10",
    time: "20:00",
    place: "Théâtre 95, 1 place du Théâtre, Cergy",
    lat: 49.0367,
    lng: 2.0761,
    price: "Payant",
    thumb: "",
    description: "Spectacle Pente raide, de Samira Negrouche et Marin Fouqué, au Théâtre 95 de Cergy, Points Communs.",
  },
  {
    id: "aurillac-cabaret-lip",
    scene: "spectacle",
    city: "aurillac",
    category: "Spectacle",
    title: "Le Cabaret LIP",
    date: "2026-09-29",
    time: "20:30",
    place: "Théâtre d'Aurillac, 4 rue La Coste, Aurillac",
    lat: 44.9276,
    lng: 2.4434,
    price: "Payant",
    thumb: "",
    description: "Spectacle Le Cabaret LIP, au Théâtre d'Aurillac, Scène conventionnée d'intérêt national.",
  },
  {
    id: "hyeres-dal-sasso-africa-brass",
    scene: "musique",
    city: "hyeres",
    category: "Musique",
    title: "Dal Sasso Big Band — Africa Brass Revisited",
    date: "2026-10-23",
    time: "20:30",
    place: "Théâtre Denis, 12 Cours de Strasbourg, Hyères",
    lat: 43.1204,
    lng: 6.1286,
    price: "Payant",
    thumb: "",
    description: "Concert du Dal Sasso Big Band, Africa Brass Revisited, au Théâtre Denis de Hyères.",
  },
  {
    id: "dieppe-phedre",
    scene: "spectacle",
    city: "dieppe",
    category: "Théâtre",
    title: "Phèdre !",
    date: "2026-10-16",
    time: "20:00",
    place: "DSN — Dieppe Scène Nationale, Quai Bérigny, Dieppe",
    lat: 49.9219,
    lng: 1.0790,
    price: "Payant",
    thumb: "",
    description: "Spectacle Phèdre !, à DSN — Dieppe Scène Nationale.",
  },
  {
    id: "auch-regis-mailhot",
    scene: "spectacle",
    city: "auch",
    category: "Humour",
    title: "Régis Mailhot — Nouveaux Ridicules",
    date: "2027-01-31",
    time: "16:00",
    place: "Théâtre de la Ville d'Auch, Place de la Libération, Auch",
    lat: 43.6459,
    lng: 0.5860,
    price: "Payant",
    thumb: "",
    description: "One-man-show Régis Mailhot — Nouveaux Ridicules, au Théâtre de la Ville d'Auch, salle à l'italienne du 18e siècle.",
  },
  {
    id: "lepuy-gauvain-sers",
    scene: "musique",
    city: "lepuy",
    category: "Musique",
    title: "Gauvain Sers",
    date: "2026-10-03",
    time: "20:30",
    place: "Théâtre du Puy-en-Velay, Place du Breuil, Le Puy-en-Velay",
    lat: 45.0430,
    lng: 3.8850,
    price: "Payant",
    thumb: "",
    description: "Concert de Gauvain Sers au Théâtre du Puy-en-Velay.",
  },
  {
    id: "privas-miki",
    scene: "musique",
    city: "privas",
    category: "Musique",
    title: "MIKI + 1ère partie",
    date: "2026-10-10",
    time: "21:00",
    place: "Théâtre de Privas, Place André Malraux, Privas",
    lat: 44.7355,
    lng: 4.5987,
    price: "Payant",
    thumb: "",
    description: "Concert de MIKI, avec 1ère partie, au Théâtre de Privas.",
  },
  {
    id: "bourgenbresse-monde-hostile",
    scene: "spectacle",
    city: "bourgenbresse",
    category: "Humour",
    title: "Un monde hostile — Tanguy Pastureau & Thibault Ameline",
    date: "2026-10-02",
    time: "20:30",
    place: "Théâtre de Bourg-en-Bresse, Esplanade de la Comédie, 9 cours de Verdun, Bourg-en-Bresse",
    lat: 46.2059,
    lng: 5.2265,
    price: "Payant",
    thumb: "",
    description: "Spectacle d'humour Un monde hostile, avec Tanguy Pastureau et Thibault Ameline, au Théâtre de Bourg-en-Bresse.",
  },  
  {
    id: "tarbes-cadavre-exquis",
    scene: "spectacle",
    city: "tarbes",
    category: "Théâtre",
    title: "Cadavre Exquis",
    date: "2026-10-02",
    time: "20:30",
    place: "Théâtre des Nouveautés, 44 Rue Larrey, Tarbes",
    lat: 43.2328,
    lng: 0.0781,
    price: "Payant",
    thumb: "",
    description: "Spectacle Cadavre Exquis au Théâtre des Nouveautés de Tarbes.",
  },
  {
    id: "auxerre-habitant-escalier",
    scene: "spectacle",
    city: "auxerre",
    category: "Théâtre",
    title: "L'Habitant de l'Escalier",
    date: "2026-10-06",
    time: "20:30",
    place: "Le Théâtre d'Auxerre, 54 rue Joubert, Auxerre",
    lat: 47.7982,
    lng: 3.5730,
    price: "Payant",
    thumb: "",
    description: "Spectacle L'Habitant de l'Escalier, au Théâtre d'Auxerre, Scène conventionnée.",
  },
  {
    id: "alencon-si-loin-si-proche",
    scene: "spectacle",
    city: "alencon",
    category: "Théâtre",
    title: "Si loin si proche",
    date: "2026-10-15",
    time: "20:30",
    place: "Scène nationale 61, 2 Avenue de Basingstoke, Alençon",
    lat: 48.4322,
    lng: 0.0925,
    price: "Payant",
    thumb: "",
    description: "Spectacle Si loin si proche à la Scène nationale 61 d'Alençon.",
  },
  {
    id: "perigueux-ground",
    scene: "spectacle",
    city: "perigueux",
    category: "Danse",
    title: "Ground — Mounia Nassangar + Sons of Wind",
    date: "2026-10-10",
    time: "20:30",
    place: "L'Odyssée, Esplanade Robert Badinter, Périgueux",
    lat: 45.1848,
    lng: 0.7218,
    price: "Payant",
    thumb: "",
    description: "Spectacle de danse Ground par Mounia Nassangar et Sons of Wind, à L'Odyssée de Périgueux.",
  },
  {
    id: "barleduc-tres-vrai-actu",
    scene: "spectacle",
    city: "barleduc",
    category: "Théâtre",
    title: "Très Vrai Actu",
    date: "2026-10-15",
    time: "20:30",
    place: "L'acb scène nationale, 20 Rue Theuriet, Bar-le-Duc",
    lat: 48.7706,
    lng: 5.1613,
    price: "Payant",
    thumb: "",
    description: "Spectacle Très Vrai Actu, à L'acb scène nationale de Bar-le-Duc.",
  },
  {
    id: "nanterre-livre-de-k",
    scene: "spectacle",
    city: "nanterre",
    category: "Théâtre",
    title: "Le Livre de K — Simon Falguières",
    date: "2026-09-30",
    time: "20:00",
    place: "Théâtre Nanterre-Amandiers, 7 Avenue Pablo Picasso, Nanterre",
    lat: 48.8924,
    lng: 2.2065,
    price: "Payant",
    thumb: "",
    description: "Création de Simon Falguières, Le Livre de K, au Théâtre Nanterre-Amandiers, du 30 septembre au 17 octobre.",
  },
  {
    id: "lorient-resurrection-cas-conscience",
    scene: "spectacle",
    city: "lorient",
    category: "Théâtre",
    title: "Résurrection — Un cas de conscience",
    date: "2026-10-06",
    time: "20:00",
    place: "Théâtre de Lorient, Salle Marie Dorval, Parvis du Grand Théâtre, Lorient",
    lat: 47.7482,
    lng: -3.3660,
    price: "Payant",
    thumb: "",
    description: "Spectacle Résurrection — Un cas de conscience, Salle Marie Dorval du Théâtre de Lorient, du 6 au 9 octobre.",
  },
  {
    id: "chalonsursaone-mahamat",
    scene: "spectacle",
    city: "chalonsursaone",
    category: "Cirque",
    title: "Mahamat",
    date: "2026-10-12",
    time: "19:00",
    place: "Espace des Arts, 5 bis avenue Nicéphore Niépce, Chalon-sur-Saône",
    lat: 46.7806,
    lng: 4.8528,
    price: "Payant",
    thumb: "",
    description: "Spectacle de cirque Mahamat, à l'Espace des Arts, Scène nationale de Chalon-sur-Saône.",
  },
  {
    id: "roanne-theatre-municipal-saison",
    scene: "spectacle",
    city: "roanne",
    category: "Spectacle",
    title: "Saison 2026-2027 — Théâtre Municipal de Roanne",
    date: "2026-10-16",
    time: "20:00",
    place: "Théâtre Municipal de Roanne, Rue Molière, Roanne",
    lat: 46.0333,
    lng: 4.0667,
    price: "Payant",
    thumb: "",
    description: "Programmation de la saison 2026-2027 du Théâtre Municipal de Roanne, salle à l'italienne classée.",
  },
  {
    id: "agen-dalida-diva-tzigane",
    scene: "musique",
    city: "agen",
    category: "Musique",
    title: "Dalida, Diva Tzigane — Barbara Pravi & Aälma Dili",
    date: "2026-10-10",
    time: "20:00",
    place: "Théâtre Ducourneau, Place du Docteur-Esquirol, Agen",
    lat: 44.2049,
    lng: 0.6212,
    price: "Payant",
    thumb: "",
    description: "Spectacle musical autour de Dalida avec Barbara Pravi et Aälma Dili, au Théâtre Ducourneau d'Agen.",
  },
  {
    id: "albi-a-la-belle-etoile",
    scene: "spectacle",
    city: "albi",
    category: "Spectacle jeune public",
    title: "À la Belle Étoile",
    date: "2026-10-17",
    time: "20:00",
    place: "Scène Nationale d'Albi, Place de l'amitié entre les Peuples, Albi",
    lat: 43.9298,
    lng: 2.1480,
    price: "Payant",
    thumb: "",
    description: "Théâtre, objets et musique pour le jeune public, à la Scène Nationale d'Albi.",
  },
  {
    id: "montauban-journal-dun-fou",
    scene: "spectacle",
    city: "montauban",
    category: "Théâtre",
    title: "Le Journal d'un fou — d'après Gogol",
    date: "2026-12-11",
    time: "20:30",
    place: "Théâtre Olympe de Gouges, 4 Place Lefranc de Pompignan, Montauban",
    lat: 44.0181,
    lng: 1.3550,
    price: "Payant",
    thumb: "",
    description: "Adaptation théâtrale du Journal d'un fou de Nicolas Gogol, au Théâtre Olympe de Gouges de Montauban.",
  },
  {
    id: "belfort-mytho",
    scene: "spectacle",
    city: "belfort",
    category: "Spectacle jeune public",
    title: "Mytho!",
    date: "2026-10-16",
    time: "20:00",
    place: "Théâtre de Marionnettes de Belfort, 30 bis rue Jean de La Fontaine, Belfort",
    lat: 47.6386,
    lng: 6.8631,
    price: "Payant",
    thumb: "",
    description: "Spectacle de marionnettes Mytho! au Théâtre de Marionnettes de Belfort, dès 10 ans.",
  },
  {
    id: "saintmalo-wai-wai-foret-millenaire",
    scene: "spectacle",
    city: "saintmalo",
    category: "Spectacle jeune public",
    title: "Waï Waï — La forêt millénaire",
    date: "2026-10-10",
    time: "20:00",
    place: "Théâtre Chateaubriand, 6 rue Grout de Saint-Georges, Saint-Malo",
    lat: 48.6493,
    lng: -2.0257,
    price: "Payant",
    thumb: "",
    description: "Spectacle Waï Waï — La forêt millénaire au Théâtre Chateaubriand de Saint-Malo.",
  },
  {
    id: "arles-theatre-arles-infos",
    scene: "spectacle",
    city: "arles",
    category: "Spectacle",
    title: "Saison 2026-2027 — Théâtre d'Arles",
    date: "2026-10-16",
    time: "20:00",
    place: "Théâtre d'Arles, 34 boulevard Georges Clemenceau, Arles",
    lat: 43.6766,
    lng: 4.6278,
    price: "Payant",
    thumb: "",
    description: "Ouverture de la saison 2026-2027 du Théâtre d'Arles, boulevard Georges Clemenceau.",
  },
  {
    id: "valence-manouchian-cet-apres-midi",
    scene: "spectacle",
    city: "valence",
    category: "Théâtre",
    title: "Manouchian, cet après-midi à 15h",
    date: "2026-10-16",
    time: "15:00",
    place: "Théâtre de la Ville, Place De La Liberté, Valence",
    lat: 44.9334,
    lng: 4.8924,
    price: "Payant",
    thumb: "",
    description: "Spectacle Manouchian, cet après-midi à 15h, au Théâtre de la Ville de Valence.",
  },
  {
    id: "sete-vous-etes-ici",
    scene: "spectacle",
    city: "sete",
    category: "Théâtre",
    title: "Vous êtes ici",
    date: "2026-10-16",
    time: "20:00",
    place: "Théâtre Molière, Avenue Victor Hugo, Sète",
    lat: 43.4021,
    lng: 3.6976,
    price: "Payant",
    thumb: "",
    description: "Spectacle Vous êtes ici, au Théâtre Molière de Sète, Scène nationale archipel de Thau.",
  },  
  {
    id: "ajaccio-oedipe-seneque",
    scene: "spectacle",
    city: "ajaccio",
    category: "Théâtre",
    title: "Œdipe de Sénèque — François Orsoni",
    date: "2026-10-10",
    time: "20:00",
    place: "Espace Diamant, Boulevard Pascal Rossini, Ajaccio",
    lat: 41.9272,
    lng: 8.7369,
    price: "Payant",
    thumb: "",
    description: "Adaptation théâtrale du texte de Sénèque sur Œdipe, mise en scène par François Orsoni, à l'Espace Diamant d'Ajaccio.",
  },
  {
    id: "bastia-aventuriers-minuit",
    scene: "spectacle",
    city: "bastia",
    category: "Théâtre",
    title: "Les Aventuriers de minuit",
    date: "2027-02-09",
    time: "20:30",
    place: "Centre culturel Alb'Oru, 13 rue Saint-Exupéry, 20600 Bastia",
    lat: 42.677297,
    lng: 9.439836,
    price: "Payant",
    thumb: "",
    description: "Quand Jules Verne et Arthur Conan Doyle défient le crime : une rencontre fictive entre les deux auteurs, mise en scène par Elie Rapp et Ludovic Laroche, au centre culturel Alb'Oru.",
  },
  {
    id: "nevers-orchestre-fourchambault",
    scene: "musique",
    city: "nevers",
    category: "Musique",
    title: "Orchestre d'harmonie de Fourchambault — Concert caritatif",
    date: "2026-10-04",
    time: "16:00",
    place: "Théâtre Municipal de Nevers, Place des Reines de Pologne, Nevers",
    lat: 46.9896,
    lng: 3.1590,
    price: "Payant",
    thumb: "",
    description: "Concert caritatif de l'Orchestre d'harmonie de Fourchambault au Théâtre Municipal de Nevers.",
  },
  {
    id: "melun-coup-de-bluff",
    scene: "spectacle",
    city: "melun",
    category: "Théâtre",
    title: "Coup de Bluff",
    date: "2026-10-17",
    time: "20:30",
    place: "L'Escale, Avenue de la 7e Division Blindée Américaine, Melun",
    lat: 48.5399,
    lng: 2.6597,
    price: "Payant",
    thumb: "",
    description: "Spectacle Coup de Bluff à L'Escale de Melun.",
  },
  {
    id: "epinal-jackets-lets-gos",
    scene: "musique",
    city: "epinal",
    category: "Musique",
    title: "The Jackets + The Let's Go's + Red Smoke Cadillac",
    date: "2026-10-22",
    time: "20:30",
    place: "La Souris Verte, 17 rue des États-Unis, Épinal",
    lat: 48.1742,
    lng: 6.4460,
    price: "Payant",
    thumb: "",
    description: "Soirée concert rock avec The Jackets, The Let's Go's et Red Smoke Cadillac à La Souris Verte d'Épinal.",
  },        
  {
    id: "dunkerque-entre-temps-decouffle",
    scene: "spectacle",
    city: "dunkerque",
    category: "Spectacle",
    title: "Entre-Temps — Philippe Decouflé",
    date: "2026-10-15",
    time: "20:00",
    place: "Le Bateau Feu — Scène nationale, Place du Général-de-Gaulle, Dunkerque",
    lat: 51.0350,
    lng: 2.3770,
    price: "Payant",
    featured: true,
    thumb: "",
    description: "Création chorégraphique du célèbre chorégraphe Philippe Decouflé, au Bateau Feu — Scène nationale de Dunkerque, les 15 et 16 octobre.",
  },
  {
    id: "stnazaire-walid-ben-selim",
    scene: "musique",
    city: "stnazaire",
    category: "Musique",
    title: "Walid Ben Selim — Here and Now",
    date: "2026-10-07",
    time: "20:00",
    place: "Le Théâtre — Scène nationale, Quai Eugène Péreire, Saint-Nazaire",
    lat: 47.2740,
    lng: -2.2140,
    price: "Payant",
    thumb: "",
    description: "Concert de musiques du monde de Walid Ben Selim, au Théâtre — Scène nationale de Saint-Nazaire.",
  },       
  {
    id: "deauville-elie-semoun-cactus",
    scene: "spectacle",
    city: "deauville",
    category: "Humour",
    title: "Elie Semoun — Cactus",
    date: "2026-10-09",
    time: "20:30",
    place: "Théâtre du Casino Barrière, 2 Rue Edmond Blanc, Deauville",
    lat: 49.3600,
    lng: 0.0740,
    price: "Payant",
    featured: true,
    thumb: "",
    description: "One-man-show d'Elie Semoun, au Théâtre du Casino Barrière de Deauville.",
  },
  {
    id: "arcachon-calogero-olympia",
    scene: "musique",
    city: "arcachon",
    category: "Musique",
    title: "Calogero",
    date: "2026-11-04",
    time: "20:30",
    place: "Théâtre Olympia, 21 Avenue Général de Gaulle, Arcachon",
    lat: 44.6590,
    lng: -1.1700,
    price: "Payant",
    featured: true,
    thumb: "",
    description: "Concert de Calogero au Théâtre Olympia d'Arcachon, les 4 et 5 novembre.",
  },
  {
    id: "tulle-face-aux-murs",
    scene: "spectacle",
    city: "tulle",
    category: "Spectacle",
    title: "Face aux murs",
    date: "2026-10-13",
    time: "20:00",
    place: "Théâtre de Tulle, 8 Quai de la République, Tulle",
    lat: 45.2670,
    lng: 1.7720,
    price: "Payant",
    thumb: "",
    description: "Spectacle de cirque avec six acrobates, trampolines et voltige aérienne, au Théâtre de Tulle.",
  },     
  {
    id: "bobigny-bouchra-ouizguen-mc93",
    scene: "spectacle",
    city: "bobigny",
    category: "Spectacle",
    title: "Qunfudh — Bouchra Ouizguen",
    date: "2026-10-22",
    time: "19:30",
    place: "MC93 — Maison de la Culture de Seine-Saint-Denis, 9 Boulevard Lénine, Bobigny",
    lat: 48.9080,
    lng: 2.4400,
    price: "Payant",
    thumb: "",
    description: "Création chorégraphique solo de Bouchra Ouizguen, au MC93 dans le cadre du Festival d'Automne à Paris.",
  },
  {
    id: "gap-vie-et-mort-chirac",
    scene: "spectacle",
    city: "gap",
    category: "Spectacle",
    title: "La Vie et la mort de J. Chirac, roi des Français",
    date: "2026-10-13",
    time: "20:30",
    place: "Théâtre La Passerelle, 137 Boulevard Georges Pompidou, Gap",
    lat: 44.5600,
    lng: 6.0800,
    price: "Payant",
    thumb: "",
    description: "Création de la Compagnie des Animaux en paradis, au Théâtre La Passerelle — Scène nationale de Gap et des Alpes du Sud.",
  },
  {
    id: "blois-solstice-halleauxgrains",
    scene: "spectacle",
    city: "blois",
    category: "Spectacle",
    title: "Solstice",
    date: "2026-10-17",
    time: "20:00",
    place: "La Halle aux Grains, 2 Place Jean Jaurès, Blois",
    lat: 47.5870,
    lng: 1.3350,
    price: "Payant",
    thumb: "",
    description: "Spectacle à La Halle aux Grains — Scène nationale de Blois, du 17 au 22 octobre.",
  },
  {
    id: "macon-grandes-folies-automne",
    scene: "spectacle",
    city: "macon",
    category: "Spectacle",
    title: "Grandes Folies d'automne",
    date: "2026-10-08",
    time: "20:00",
    place: "Le Théâtre — Scène nationale, 1511 Avenue Charles de Gaulle, Mâcon",
    lat: 46.3020,
    lng: 4.8330,
    price: "Payant",
    thumb: "",
    description: "Soirée cabaret avec Le Roy s'amuse, Quentin Gibelin et Alice Masson, au Théâtre de Mâcon.",
  },
  {
    id: "compiegne-medee-marie-nicole-lemieux",
    scene: "musique",
    city: "compiegne",
    category: "Musique",
    title: "Médée — Marie-Nicole Lemieux",
    date: "2026-10-02",
    time: "20:00",
    place: "Théâtre Impérial, 3 Rue Othenin, Compiègne",
    lat: 49.4175,
    lng: 2.8300,
    price: "Payant",
    featured: true,
    thumb: "",
    description: "L'opéra tragique de Marc-Antoine Charpentier avec la contralto Marie-Nicole Lemieux, au Théâtre Impérial de Compiègne.",
  },               
  {
    id: "carcassonne-kyle-eastwood",
    scene: "musique",
    city: "carcassonne",
    category: "Musique",
    title: "Kyle Eastwood — Eastwood by Eastwood",
    date: "2026-11-06",
    time: "20:30",
    place: "Théâtre Jean-Alary, Rue des 3 Couronnes, Carcassonne",
    lat: 43.2140,
    lng: 2.3600,
    price: "Payant",
    featured: true,
    thumb: "",
    description: "Concert du contrebassiste de jazz Kyle Eastwood, fils de Clint Eastwood, au Théâtre Jean-Alary de Carcassonne.",
  },
  {
    id: "chateauroux-bourgeois-gentilhomme-equinoxe",
    scene: "spectacle",
    city: "chateauroux",
    category: "Spectacle",
    title: "Le Bourgeois Gentilhomme",
    date: "2026-10-10",
    time: "20:30",
    place: "Équinoxe — Scène nationale, Avenue Charles de Gaulle, Châteauroux",
    lat: 46.8130,
    lng: 1.6900,
    price: "Payant",
    thumb: "",
    description: "La pièce de Molière jouée à Équinoxe, scène nationale de Châteauroux.",
  },
  {
    id: "cahors-made-in-france",
    scene: "spectacle",
    city: "cahors",
    category: "Spectacle",
    title: "Made in France",
    date: "2026-10-06",
    time: "20:00",
    place: "Théâtre de Cahors, Place François Mitterrand, Cahors",
    lat: 44.4490,
    lng: 1.4400,
    price: "Payant",
    thumb: "",
    description: "Spectacle au Théâtre de Cahors, dans le cadre de la saison culturelle.",
  },               
  {
    id: "stetienne-melancolie-paquebots",
    scene: "spectacle",
    city: "stetienne",
    category: "Spectacle",
    title: "La Mélancolie des paquebots",
    date: "2026-10-06",
    time: "20:00",
    place: "La Comédie de Saint-Étienne, Place Jean Dasté, Saint-Étienne",
    lat: 45.4360,
    lng: 4.3920,
    price: "Payant",
    thumb: "",
    description: "Création mise en scène par Benoît Lambert, à La Comédie de Saint-Étienne, du 6 au 16 octobre.",
  },
  {
    id: "epernay-theatre-salle-odile-kopp",
    scene: "spectacle",
    city: "epernay",
    category: "Spectacle",
    title: "Propriété privée / La liberté ou la prison",
    date: "2026-10-24",
    time: "20:30",
    place: "Salle Odile Kopp, 1 Avenue de Middelkerke, Épernay",
    lat: 49.0430,
    lng: 3.9530,
    price: "Payant",
    thumb: "",
    description: "Deux comédies jouées par la Compagnie Étoile, à la Salle Odile Kopp d'Épernay, les 24 et 25 octobre.",
  }, 
  {
    id: "beziers-dave-zinga-zanga",
    scene: "musique",
    city: "beziers",
    category: "Musique",
    title: "Dave",
    date: "2026-10-04",
    time: "20:30",
    place: "Zinga Zanga, Traverse de Colombiers, Béziers",
    lat: 43.3520,
    lng: 3.1980,
    price: "Payant",
    featured: true,
    thumb: "",
    description: "Concert du chanteur Dave à Zinga Zanga, Béziers.",
  },
  {
    id: "antibes-chilly-gonzales-anthea",
    scene: "musique",
    city: "antibes",
    category: "Musique",
    title: "Chilly Gonzales",
    date: "2026-10-18",
    time: "20:30",
    place: "Anthéa, 260 Avenue Jules Grec, Antibes",
    lat: 43.5920,
    lng: 7.1280,
    price: "Payant",
    thumb: "",
    description: "Concert du pianiste et compositeur Chilly Gonzales à Anthéa, Antipolis Théâtre d'Antibes.",
  },           
  {
    id: "niort-youn-sun-nah-moulin-du-roc",
    scene: "musique",
    city: "niort",
    category: "Musique",
    title: "Youn Sun Nah",
    date: "2026-11-12",
    time: "20:30",
    place: "Le Moulin du Roc, 9 Boulevard Main, Niort",
    lat: 46.3230,
    lng: -0.4610,
    price: "Payant",
    featured: true,
    thumb: "",
    description: "Concert de la chanteuse de jazz sud-coréenne Youn Sun Nah, au Moulin du Roc — Scène nationale de Niort.",
  },
  {
    id: "evreux-expo-romain-niceron",
    scene: "expo",
    city: "evreux",
    category: "Expo",
    title: "Romain Niceron — In extremis",
    date: "2026-10-08",
    time: "10:00",
    place: "Musée d'Art, Histoire et Archéologie, 2 Esplanade Anne Baudot, Évreux",
    lat: 49.0260,
    lng: 1.1500,
    price: "Payant",
    thumb: "",
    description: "Exposition d'art contemporain de Romain Niceron, « In extremis », au Musée d'Art, Histoire et Archéologie d'Évreux, jusqu'au 21 novembre.",
  },         
  {
    id: "troyes-laurent-voulzy-cube",
    scene: "musique",
    city: "troyes",
    category: "Musique",
    title: "Laurent Voulzy",
    date: "2026-10-19",
    time: "20:30",
    place: "Le Cube, 20 Rue des Gayettes, Troyes",
    lat: 48.2860,
    lng: 4.1080,
    price: "Payant",
    featured: true,
    thumb: "",
    description: "Concert de Laurent Voulzy au Cube, Troyes Champagne Expo Congrès.",
  },
  {
    id: "vichy-bourgeois-gentilhomme-rouve",
    scene: "spectacle",
    city: "vichy",
    category: "Spectacle",
    title: "Le Bourgeois Gentilhomme — Jean-Paul Rouve",
    date: "2026-10-11",
    time: "15:00",
    place: "Opéra de Vichy, 15 Rue Maréchal Foch, Vichy",
    lat: 46.1275,
    lng: 3.4230,
    price: "Payant",
    thumb: "",
    description: "La pièce de Molière mise en scène et interprétée par Jean-Paul Rouve, à l'Opéra de Vichy.",
  },
  {
    id: "beauvais-renaud-capucon-corde-brahmsienne",
    scene: "musique",
    city: "beauvais",
    category: "Musique",
    title: "Renaud Capuçon — La Corde Brahmsienne",
    date: "2026-10-18",
    time: "20:30",
    place: "Théâtre du Beauvaisis, 3 Place Georges Brassens, Beauvais",
    lat: 49.4310,
    lng: 2.0850,
    price: "Payant",
    thumb: "",
    description: "Récital du violoniste Renaud Capuçon autour de Brahms, au Théâtre du Beauvaisis — Scène nationale.",
  },     
  {
    id: "bourges-entre-ciel-et-terre",
    scene: "spectacle",
    city: "bourges",
    category: "Spectacle",
    title: "Entre ciel et terre",
    date: "2026-10-15",
    time: "19:00",
    place: "Les Rives d'Auron, Bourges",
    lat: 47.0780,
    lng: 2.3990,
    price: "Gratuit",
    thumb: "",
    description: "Soirée de paroles publiques et spectacle, aux Rives d'Auron à Bourges. Entrée libre.",
  },
  {
    id: "chartres-lara-fabian-colisee",
    scene: "musique",
    city: "chartres",
    category: "Musique",
    title: "Lara Fabian",
    date: "2026-10-22",
    time: "20:00",
    place: "Le Colisée, 28 Rue Danièle Casanova, Chartres",
    lat: 48.4470,
    lng: 1.4990,
    price: "Payant",
    featured: true,
    thumb: "",
    description: "Concert de Lara Fabian au Colisée de Chartres.",
  },
  {
    id: "laval-vaisseau-terre-zoom",
    scene: "expo",
    city: "laval",
    category: "Expo",
    title: "Vaisseau Terre",
    date: "2026-10-04",
    time: "10:00",
    place: "ZOOM — Centre de culture scientifique, 21 Rue du Douanier Rousseau, Laval",
    lat: 48.0730,
    lng: -0.7650,
    price: "Payant",
    thumb: "",
    description: "Exposition sur l'exploration planétaire et la Terre vue de l'espace, au ZOOM de Laval, jusqu'au 25 avril 2027.",
  },
  {
    id: "colmar-peurs-betes-museum",
    scene: "expo",
    city: "colmar",
    category: "Expo",
    title: "Peurs bêtes",
    date: "2026-10-17",
    time: "10:00",
    place: "Musée d'Histoire naturelle et d'Ethnographie, 11 Rue Turenne, Colmar",
    lat: 48.0770,
    lng: 7.3560,
    price: "Payant",
    thumb: "",
    description: "Exposition sur les peurs liées aux animaux, au Musée d'Histoire naturelle et d'Ethnographie de Colmar, du 17 octobre au 1er novembre.",
  },        
  {
    id: "larochelle-expo-corail-museum",
    scene: "expo",
    city: "larochelle",
    category: "Expo",
    title: "Exposition Corail",
    date: "2026-10-18",
    time: "10:00",
    place: "Muséum d'Histoire naturelle, 28 Rue Albert 1er, La Rochelle",
    lat: 46.1580,
    lng: -1.1530,
    price: "Payant",
    thumb: "",
    description: "Exposition temporaire consacrée aux récifs coralliens, au Muséum d'Histoire naturelle de La Rochelle.",
  },
  {
    id: "quimper-it-it-anita-novomax",
    scene: "musique",
    city: "quimper",
    category: "Musique",
    title: "It It Anita et Basic Partner",
    date: "2026-10-10",
    time: "20:30",
    place: "Le Novomax, 2 Bis Boulevard Dupleix, Quimper",
    lat: 47.9970,
    lng: -4.0960,
    price: "Payant",
    thumb: "",
    description: "Soirée noise rock et post-punk avec It It Anita et Basic Partner, au Novomax de Quimper.",
  },
  {
    id: "vannes-vive-la-magie-prodiges",
    scene: "spectacle",
    city: "vannes",
    category: "Spectacle",
    title: "Vive la Magie — Prodiges",
    date: "2026-10-23",
    time: "20:30",
    place: "Palais des Arts et des Congrès, Place de Bretagne, Vannes",
    lat: 47.6605,
    lng: -2.7580,
    price: "Payant",
    thumb: "",
    description: "Festival de magie et d'illusionnisme, au Palais des Arts et des Congrès de Vannes, les 23 et 24 octobre.",
  },
  {
    id: "nimes-vincent-delerm",
    scene: "musique",
    city: "nimes",
    category: "Musique",
    title: "Vincent Delerm",
    date: "2026-10-03",
    time: "20:00",
    place: "Théâtre de Nîmes, 1 Place de la Calade, Nîmes",
    lat: 43.8380,
    lng: 4.3610,
    price: "Payant",
    featured: true,
    thumb: "",
    description: "Concert du chanteur Vincent Delerm au Théâtre de Nîmes.",
  },       
  {
    id: "mulhouse-orchestre-naissance-maitre",
    scene: "musique",
    city: "mulhouse",
    category: "Musique",
    title: "Naissance d'un maître — Orchestre National de Mulhouse",
    date: "2026-10-15",
    time: "20:00",
    place: "La Filature, 20 Allée Nathan Katz, Mulhouse",
    lat: 47.7420,
    lng: 7.3390,
    price: "Payant",
    thumb: "",
    description: "Concert symphonique de l'Orchestre National de Mulhouse à La Filature, scène nationale de Mulhouse.",
  },
  {
    id: "bayonne-angelique-kidjo-onba",
    scene: "musique",
    city: "bayonne",
    category: "Musique",
    title: "Angélique Kidjo & l'Orchestre National Bordeaux Aquitaine",
    date: "2026-10-25",
    time: "17:00",
    place: "Théâtre Michel Portal, Place de la Liberté, Bayonne",
    lat: 43.4930,
    lng: -1.4750,
    price: "Payant",
    featured: true,
    thumb: "",
    description: "Concert de la chanteuse béninoise Angélique Kidjo accompagnée de l'Orchestre National Bordeaux Aquitaine, au Théâtre Michel Portal (Scène nationale du Sud-Aquitain).",
  },
  {
    id: "clermont-bla-bla-lab-festival",
    scene: "festif",
    city: "clermont",
    category: "Festival",
    title: "Bla Bla Lab Festival",
    date: "2026-10-16",
    time: "18:00",
    place: "La Comédie de Clermont-Ferrand, 69 Boulevard François-Mitterrand, Clermont-Ferrand",
    lat: 45.7745,
    lng: 3.0930,
    price: "Payant",
    thumb: "",
    description: "Première édition d'un festival inclusif et participatif, à La Comédie de Clermont-Ferrand — Scène nationale, du 16 au 18 octobre.",
  },        
  {
    id: "cannes-nrj-music-awards-2026",
    scene: "musique",
    city: "cannes",
    category: "Festival",
    title: "NRJ Music Awards 2026",
    date: "2026-10-23",
    time: "21:00",
    place: "Palais des Festivals, 1 Boulevard de la Croisette, Cannes",
    lat: 43.5497,
    lng: 7.0169,
    price: "Payant",
    featured: true,
    thumb: "",
    description: "La grande cérémonie annuelle des NRJ Music Awards, au Palais des Festivals de Cannes.",
  },
  {
    id: "lemans-gaetan-roussel-antares",
    scene: "musique",
    city: "lemans",
    category: "Musique",
    title: "Gaëtan Roussel",
    date: "2026-11-03",
    time: "20:00",
    place: "Antarès Arena, 2 Avenue Antarès, Le Mans",
    lat: 48.0075,
    lng: 0.2350,
    price: "Payant",
    thumb: "",
    description: "Concert de Gaëtan Roussel (ex-Louise Attaque) à l'Antarès Arena du Mans.",
  },        
  {
    id: "besancon-aymeric-lompret-yolo",
    scene: "spectacle",
    city: "besancon",
    category: "Humour",
    title: "Aymeric Lompret — YOLO",
    date: "2026-10-21",
    time: "20:00",
    place: "Kursaal, 2 Place du Théâtre, Besançon",
    lat: 47.2377,
    lng: 6.0244,
    price: "Payant",
    thumb: "",
    description: "Spectacle d'humour d'Aymeric Lompret (Groland, Quotidien) au Kursaal de Besançon.",
  },
  {
    id: "orleans-eliades-ochoa",
    scene: "musique",
    city: "orleans",
    category: "Musique",
    title: "Eliades Ochoa",
    date: "2026-10-13",
    time: "20:30",
    place: "Théâtre d'Orléans, Boulevard Pierre Ségelle, Orléans",
    lat: 47.9010,
    lng: 1.9200,
    price: "Payant",
    featured: true,
    thumb: "",
    description: "Soirée cubaine avec Eliades Ochoa, légende de la musique cubaine (Buena Vista Social Club), au Théâtre d'Orléans.",
  },
  {
    id: "angouleme-david-fray-piano-en-valois",
    scene: "musique",
    city: "angouleme",
    category: "Musique",
    title: "David Fray — Piano en Valois",
    date: "2026-10-08",
    time: "20:30",
    place: "Théâtre d'Angoulême, 17 Avenue des Maréchaux, Angoulême",
    lat: 45.6470,
    lng: 0.1490,
    price: "Payant",
    thumb: "",
    description: "Récital du pianiste David Fray dans le cadre du festival Piano en Valois, au Théâtre d'Angoulême — Scène Nationale.",
  },
  {
    id: "pau-vanessa-paradis-zenith",
    scene: "musique",
    city: "pau",
    category: "Musique",
    title: "Vanessa Paradis",
    date: "2026-10-15",
    time: "20:00",
    place: "Zénith de Pau, Rue Suzanne Bacarisse, Pau",
    lat: 43.3080,
    lng: -0.3550,
    price: "Payant",
    featured: true,
    thumb: "",
    description: "Concert de Vanessa Paradis au Zénith de Pau.",
  },    
  {
    id: "tours-diner-de-cons",
    scene: "spectacle",
    city: "tours",
    category: "Spectacle",
    title: "Le Dîner de Cons",
    date: "2026-10-20",
    time: "20:45",
    place: "Comédie de Tours, 39 Rue Michelet, Tours",
    lat: 47.3900,
    lng: 0.6870,
    price: "Payant",
    thumb: "",
    description: "La célèbre comédie de Francis Veber jouée à la Comédie de Tours, les 20 et 21 octobre.",
  },
  {
    id: "poitiers-cecile-mclorin-salvant",
    scene: "musique",
    city: "poitiers",
    category: "Musique",
    title: "Cécile McLorin Salvant",
    date: "2026-10-05",
    time: "17:00",
    place: "TAP — Théâtre Auditorium de Poitiers, 6 Rue de la Marne, Poitiers",
    lat: 46.5850,
    lng: 0.3400,
    price: "Payant",
    featured: true,
    thumb: "",
    description: "Concert de la chanteuse de jazz américaine Cécile McLorin Salvant, plusieurs fois lauréate d'un Grammy Award, au TAP.",
  },
  {
    id: "limoges-yael-naim",
    scene: "musique",
    city: "limoges",
    category: "Musique",
    title: "Yael Naim",
    date: "2026-11-20",
    time: "20:00",
    place: "Opéra de Limoges — Grand-Théâtre, 48 Rue Jean Jaurès, Limoges",
    lat: 45.8340,
    lng: 1.2625,
    price: "Payant",
    thumb: "",
    description: "Concert de la chanteuse Yael Naim au Grand-Théâtre de l'Opéra de Limoges.",
  },
  {
    id: "versailles-marie-antoinette-coppola",
    scene: "expo",
    city: "versailles",
    category: "Expo",
    title: "Marie-Antoinette par Sofia Coppola",
    date: "2026-10-31",
    time: "12:00",
    place: "Petit Trianon, Château de Versailles",
    lat: 48.8154,
    lng: 2.1085,
    price: "Payant",
    featured: true,
    thumb: "",
    description: "Exposition consacrée au film de Sofia Coppola pour son 20e anniversaire : costumes, story-boards et dispositifs de projection, jusqu'au 24 janvier 2027.",
  },
  {
    id: "annecy-retour-des-alpages-2026",
    scene: "festif",
    city: "annecy",
    category: "Festival",
    title: "Retour des Alpages (48e édition)",
    date: "2026-10-10",
    time: "09:00",
    place: "Vieille ville, Annecy",
    lat: 45.8983,
    lng: 6.1244,
    price: "Gratuit",
    featured: true,
    thumb: "",
    description: "Grande fête traditionnelle et folklorique : défilé du troupeau (14h30), artisanat, groupes folkloriques et dégustation de produits régionaux, organisée par Annecy Traditions.",
  },
  {
    id: "amiens-icon-video-mapping-2026",
    scene: "expo",
    city: "amiens",
    category: "Festival",
    title: "IC.ON.IC — Video Mapping Festival",
    date: "2026-10-16",
    time: "19:00",
    place: "Quartier Saint-Leu, Amiens",
    lat: 49.8970,
    lng: 2.2980,
    price: "Gratuit",
    thumb: "",
    description: "Parcours d'art urbain et volet vidéo-mapping du festival IC.ON.IC dans le quartier Saint-Leu, organisé par Les Rencontres Audiovisuelles, les 16 et 17 octobre.",
  },
  {
    id: "perpignan-solann-elmediator",
    scene: "musique",
    city: "perpignan",
    category: "Musique",
    title: "Solann",
    date: "2026-10-03",
    time: "20:30",
    place: "El Mediator, Théâtre de l'Archipel, Avenue Général Leclerc, Perpignan",
    lat: 42.6975,
    lng: 2.8890,
    price: "Payant",
    thumb: "",
    description: "Concert de la chanteuse Solann à El Mediator, la salle de musiques actuelles du Théâtre de l'Archipel, scène nationale de Perpignan.",
  },
  {
    id: "grenoble-anne-truitt-visite",
    scene: "expo",
    city: "grenoble",
    category: "Expo",
    title: "Anne Truitt. Libérer la couleur — visite guidée",
    date: "2026-10-03",
    time: "14:30",
    place: "Musée de Grenoble, Place de Lavalette, Grenoble",
    lat: 45.1955,
    lng: 5.7320,
    price: "Payant",
    thumb: "",
    description: "Visite guidée de l'exposition consacrée à la sculptrice minimaliste américaine Anne Truitt, au Musée de Grenoble.",
  },  
  {
    id: "lyon-connaissance-du-monde",
    scene: "expo",
    city: "lyon",
    category: "Festival",
    title: "Connaissance du Monde",
    date: "2026-09-30",
    time: "14:30",
    place: "Palais de la Mutualité, Place Antonin-Jutard, Lyon 3e",
    lat: 45.7550,
    lng: 4.8467,
    price: "Payant",
    thumb: "",
    description: "Cycle de ciné-conférences où des réalisateurs présentent en direct leurs films de voyage et de découverte du monde.",
  },
  {
    id: "nancy-jazz-pulsations-2026",
    scene: "musique",
    city: "nancy",
    category: "Musique",
    title: "Nancy Jazz Pulsations (38e édition)",
    date: "2026-10-03",
    time: "19:00",
    place: "Chapiteau de la Pépinière, Parc de la Pépinière, Nancy",
    lat: 48.6900,
    lng: 6.1867,
    price: "Payant",
    featured: true,
    thumb: "",
    description: "Festival de jazz et musiques actuelles (rock, électro, rap, reggae, musiques du monde) dans plusieurs salles de Nancy et sa métropole, jusqu'au 17 octobre.",
  },
  {
    id: "toulon-expo-man-ray",
    scene: "expo",
    city: "toulon",
    category: "Expo",
    title: "Man Ray, magie de l'image",
    date: "2026-10-31",
    time: "10:00",
    place: "Musée d'Art de Toulon, 113 Boulevard du Maréchal Leclerc, Toulon",
    lat: 43.1289,
    lng: 5.9308,
    price: "Gratuit",
    thumb: "",
    description: "Exposition consacrée à l'œuvre du photographe Man Ray, jusqu'au 31 octobre.",
  },
  {
    id: "toulon-expo-design-textile",
    scene: "expo",
    city: "toulon",
    category: "Expo",
    title: "Suivez le fil ! Design et Textile",
    date: "2026-10-31",
    time: "10:00",
    place: "Hôtel des Arts, Toulon",
    lat: 43.1242,
    lng: 5.9280,
    price: "Gratuit",
    thumb: "",
    description: "Exposition sur le design textile, jusqu'au 31 octobre.",
  },
  {
    id: "nice-expo-youkine-lefevre",
    scene: "expo",
    city: "nice",
    category: "Expo",
    title: "Youkine Lefèvre – Lone Islands",
    date: "2026-11-08",
    time: "10:00",
    place: "Musée de la Photographie Charles Nègre, 1 Place Pierre Gautier, Nice",
    lat: 43.6975,
    lng: 7.2792,
    price: "Gratuit",
    thumb: "",
    description: "Exposition photographique, jusqu'au 8 novembre.",
  },  
  {
    id: "paris-messe-pape-leon-xiv",
    scene: "festival",
    city: "paris",
    category: "Festival",
    title: "Messe du pape Léon XIV",
    date: "2026-09-26",
    time: "15:00",
    place: "Place de la Concorde et avenue des Champs-Élysées, Paris 8e",
    lat: 48.8656,
    lng: 2.3212,
        price: "Gratuit",
    featured: true,
       thumb: "",
    photo: "https://commons.wikimedia.org/wiki/Special:FilePath/Pope Leo XIV on the loggia.jpg",
    description: "Messe en plein air présidée par le pape Léon XIV. Accès dès 9h, descente des Champs-Élysées vers la Concorde à 13h45, célébration jusqu'à environ 16h30.",
  },
  {
    id: "chambery-foire-savoie",
    scene: "festival",
    city: "chambery",
    category: "Festival",
    title: "Foire de Savoie",
    date: "2026-09-14",
    time: "10:00",
    place: "SavoiExpo, Parc des Expositions, Chambéry",
    lat: 45.5750,
    lng: 5.8950,
    price: "Payant",
    thumb: "",
    description: "Grand rendez-vous familial et festif jusqu'au 21 septembre : gastronomie savoyarde, produits régionaux, animations et exposants.",
  },
  {
    id: "chambery-journees-patrimoine",
    scene: "village",
    city: "chambery",
    category: "À voir",
    title: "Journées européennes du Patrimoine et du Matrimoine",
    date: "2026-09-19",
    time: "10:00",
    place: "Chambéry et son agglomération",
    lat: 45.5646,
    lng: 5.9178,
    price: "Gratuit",
    thumb: "",
    description: "Visites, animations et ouvertures exceptionnelles de sites patrimoniaux dans toute l'agglomération chambérienne, les 19 et 20 septembre.",
  },
  {
    id: "chambery-festival-bd",
    scene: "festival",
    city: "chambery",
    category: "Festival",
    title: "Festival International de la Bande Dessinée",
    date: "2026-10-02",
    time: "10:00",
    place: "Chambéry",
    lat: 45.5646,
    lng: 5.9178,
    price: "Payant",
    thumb: "",
    description: "L'un des grands rendez-vous dédiés au 9ᵉ art, dédicaces, expositions et rencontres avec des auteurs, du 2 au 4 octobre.",
  },
  {
    id: "chambery-berger-story",
    scene: "musique",
    city: "chambery",
    category: "Musique",
    title: "Berger Story — Hommage à Michel Berger",
    date: "2026-10-07",
    time: "20:00",
    place: "Le Phare, Grand Chambéry",
    lat: 45.5700,
    lng: 5.9100,
    price: "Payant",
    thumb: "",
    description: "Le Chœur Spectacul'Art rend un hommage vibrant à Michel Berger, spectacle mêlant émotion et grands classiques.",
  },
  {
    id: "chambery-legend-tour",
    scene: "musique",
    city: "chambery",
    category: "Musique",
    title: "Legend Tour by Trade Republic — Du Podcast au Show",
    date: "2026-10-16",
    time: "20:00",
    place: "Le Phare, Grand Chambéry",
    lat: 45.5700,
    lng: 5.9100,
    price: "Payant",
    thumb: "",
    description: "Guillaume Pley accompagné de Legend pour une adaptation scénique inédite de leur célèbre podcast.",
  },
  {
    id: "aix-liberation",
    scene: "festival",
    city: "aix",
    category: "Festival",
    title: "82ᵉ anniversaire de la Libération d'Aix-en-Provence",
    date: "2026-08-21",
    time: "18:00",
    place: "Centre-ville, Aix-en-Provence",
    lat: 43.5297, lng: 5.4474,
    price: "Gratuit",
    thumb: "",
    description: "Commémoration de la libération de la ville en 1944 : animations et défilé dans le centre historique.",
  },
  {
    id: "aix-musique-rue",
    scene: "musique",
    city: "aix",
    category: "Musique",
    title: "Festival Musique dans la Rue — soirée de clôture",
    date: "2026-08-21",
    time: "20:00",
    place: "Centre historique, Aix-en-Provence",
    lat: 43.5263, lng: 5.4486,
    price: "Gratuit",
    thumb: "",
    description: "Concerts gratuits dans les rues du centre-ville, pour la dernière soirée de cette édition estivale.",
  },
  {
    id: "aix-apero-ugo",
    scene: "village",
    city: "aix",
    category: "Soirée",
    title: "Les Apéros d'Ugo",
    date: "2026-08-22",
    time: "19:00",
    place: "Terre Ugo, Aix-en-Provence",
    lat: 43.5330, lng: 5.4520,
    price: "Entrée libre",
    thumb: "alt2",
    description: "Rendez-vous gourmand hebdomadaire autour des produits locaux, jusqu'à fin août.",
  },
  {
    id: "aix-vasarely",
    scene: "expo",
    city: "aix",
    category: "Expo",
    title: "Les Ateliers d'été à la Fondation Vasarely",
    date: "2026-08-25",
    time: "10:00",
    place: "Fondation Vasarely, Aix-en-Provence",
    lat: 43.5427, lng: 5.4131,
    price: "Sur inscription",
    thumb: "",
    description: "Ateliers créatifs pour petits et grands autour de l'œuvre de Victor Vasarely.",
  },
  {
    id: "aix-marche",
    scene: "marche",
    city: "aix",
    category: "Marché",
    title: "Marché nocturne provençal",
    date: "2026-08-22",
    time: "18:00",
    place: "Place de l'Hôtel de Ville, Aix-en-Provence",
    lat: 43.5297, lng: 5.4474,
    price: "Entrée libre",
    thumb: "alt",
    description: "Producteurs locaux, artisanat et petite restauration en plein cœur du centre historique d'Aix.",
  },
  {
    id: "aix-marche-fleurs",
    scene: "marche",
    city: "aix",
    category: "Marché",
    title: "Marché aux fleurs du matin",
    date: "2026-08-25",
    time: "08:00",
    place: "Place de l'Hôtel de Ville, Aix-en-Provence",
    lat: 43.5298, lng: 5.4472,
    price: "Entrée libre",
    thumb: "alt",
    description: "Le traditionnel marché aux fleurs matinal, un classique du centre-ville aixois.",
  },
  {
    id: "aix-cinema-plein-air",
    scene: "cinema",
    city: "aix",
    category: "Soirée",
    title: "Cinéma en plein air — Le Voyage de Chihiro",
    date: "2026-08-23",
    time: "21:00",
    place: "Parc du Château de l'Horloge, Aix-en-Provence",
    lat: 43.5285, lng: 5.4437,
    price: "Gratuit",
    thumb: "",
    description: "Projection en plein air dans le parc, dans le cadre du cycle estival de cinéma sous les étoiles.",
  },
  {
    id: "aix-afterwork-rock",
    scene: "musique",
    city: "aix",
    category: "Musique",
    title: "Afterwork Rock en plein air",
    date: "2026-08-27",
    time: "19:00",
    place: "Place Richelme, Aix-en-Provence",
    lat: 43.5283, lng: 5.4468,
    price: "Gratuit",
    thumb: "alt2",
    description: "Concert gratuit en fin de journée sur l'une des places animées du centre historique.",
  },
  {
    id: "aix-patrimoine",
    scene: "chateau",
    city: "aix",
    category: "Expo",
    title: "Journées Européennes du Patrimoine",
    date: "2026-09-19",
    time: "10:00",
    place: "Centre historique, Aix-en-Provence",
    lat: 43.5297, lng: 5.4474,
    price: "Gratuit",
    thumb: "",
    description: "Ouverture exceptionnelle de monuments et lieux habituellement fermés au public, dans toute la ville et le Pays d'Aix.",
  },
  {
    id: "st-moutte",
    scene: "chateau",
    city: "st",
    category: "Festival",
    title: "Les Scènes du Château de la Moutte (4ᵉ édition)",
    date: "2026-08-22",
    time: "21:00",
    place: "Château de la Moutte, Saint-Tropez",
    lat: 43.2600, lng: 6.6550,
    price: "Billetterie sur place",
    thumb: "",
    description: "Festival de spectacles vivants dans le cadre du château : humour, musique et théâtre, avec cette année Elie Semoun et The Black Blues Brothers parmi les têtes d'affiche.",
  },
  {
    id: "st-aoutienne",
    scene: "sport",
    city: "st",
    category: "Sport",
    title: "L'Aoûtienne — Trophée Pourchet",
    date: "2026-08-22",
    time: "10:00",
    place: "Golfe de Saint-Tropez",
    lat: 43.2500, lng: 6.6600,
    price: "Gratuit (spectateurs)",
    thumb: "",
    description: "Régate de voile organisée par la Société Nautique de Saint-Tropez, observable depuis les quais et le sentier du littoral.",
  },
  {
    id: "st-rose-tarte",
    scene: "marche",
    city: "st",
    category: "Marché",
    title: "Rosé & la Tarte Tropézienne",
    date: "2026-08-26",
    time: "11:00",
    place: "Place des Lices, Saint-Tropez",
    lat: 43.2704, lng: 6.6376,
    price: "Entrée libre",
    thumb: "alt",
    description: "Dégustation de rosés locaux et de la fameuse tarte tropézienne, en plein cœur du village.",
  },
  {
    id: "st-marche-port",
    scene: "port",
    city: "st",
    category: "Marché",
    title: "Marché provençal du Port",
    date: "2026-08-22",
    time: "08:00",
    place: "Le Port, Saint-Tropez",
    lat: 43.2730, lng: 6.6410,
    price: "Entrée libre",
    thumb: "alt",
    description: "Le marché historique du village, entre étals de producteurs et vue sur les voiliers du port.",
  },
  {
    id: "st-blues-brothers",
    scene: "chateau",
    city: "st",
    category: "Festival",
    title: "The Black Blues Brothers — Cirque musical",
    date: "2026-08-22",
    time: "21:00",
    place: "Château de la Moutte, Saint-Tropez",
    lat: 43.2600, lng: 6.6550,
    price: "Billetterie sur place",
    thumb: "",
    description: "Spectacle acrobatique et musical déjanté, dans le cadre du festival Les Scènes du Château de la Moutte.",
  },
  {
    id: "st-tribute-elvis",
    scene: "musique",
    city: "st",
    category: "Musique",
    title: "Tribute to Elvis",
    date: "2026-08-23",
    time: "21:00",
    place: "Château de la Moutte, Saint-Tropez",
    lat: 43.2600, lng: 6.6550,
    price: "Billetterie sur place",
    thumb: "alt2",
    description: "Concert hommage au King, toujours dans le cadre du festival du Château de la Moutte.",
  },
  {
    id: "st-voiles",
    scene: "sport",
    city: "st",
    category: "Sport",
    title: "Les Voiles de Saint-Tropez",
    date: "2026-09-26",
    time: "10:00",
    place: "Golfe de Saint-Tropez",
    lat: 43.2677, lng: 6.6407,
    price: "Gratuit (spectateurs)",
    thumb: "",
    description: "La grande régate de yachting classique et moderne qui clôt la saison tropézienne, avec plus de 300 bateaux attendus dans le golfe.",
  },
  {
    id: "ram-festival",
    scene: "festival",
    city: "ram",
    category: "Festival",
    title: "Festival de Ramatuelle",
    date: "2026-08-01",
    time: "21:00",
    place: "Théâtre de verdure, Ramatuelle",
    lat: 43.2138, lng: 6.6130,
    price: "Billetterie sur place",
    thumb: "",
    description: "Rendez-vous théâtral emblématique de la presqu'île depuis 1985, fondé par Jean-Claude Brialy : théâtre, humour et musique dans un amphithéâtre en plein air, jusqu'au 12 août.",
  },
  {
    id: "ram-dj",
    scene: "plage",
    city: "ram",
    category: "Soirée",
    title: "DJ Set — Plage de Pampelonne",
    date: "2026-08-21",
    time: "22:00",
    place: "Plage de Pampelonne, Ramatuelle",
    lat: 43.2214, lng: 6.6614,
    price: "Entrée 15 €",
    thumb: "alt2",
    description: "Coucher de soleil et DJ set sur le sable, dans l'un des spots les plus emblématiques de la presqu'île.",
  },
  {
    id: "ram-cap-camarat",
    scene: "nature",
    city: "ram",
    category: "Sport",
    title: "Randonnée du sentier du littoral — Cap Camarat",
    date: "2026-08-23",
    time: "09:00",
    place: "Cap Camarat, Ramatuelle",
    lat: 43.2050, lng: 6.6890,
    price: "Gratuit",
    thumb: "",
    description: "Randonnée le long du sentier du littoral protégé, jusqu'au phare du Cap Camarat.",
  },
  {
    id: "ram-marche",
    scene: "marche",
    city: "ram",
    category: "Marché",
    title: "Marché de Ramatuelle",
    date: "2026-08-22",
    time: "08:00",
    place: "Place de l'Ormeau, Ramatuelle",
    lat: 43.2135, lng: 6.6155,
    price: "Entrée libre",
    thumb: "alt",
    description: "Marché provençal du village perché : producteurs locaux et artisanat.",
  },
  {
    id: "ram-bal-st-andre",
    scene: "village",
    city: "ram",
    category: "Soirée",
    title: "Bal de la Saint-André et soupe au pistou",
    date: "2026-08-22",
    time: "21:00",
    place: "Place de l'Ormeau, Ramatuelle",
    lat: 43.2135, lng: 6.6155,
    price: "Entrée libre",
    thumb: "alt2",
    description: "Soirée dansante conviviale suivie d'une soupe au pistou partagée, une tradition villageoise de l'été ramatuellois.",
  },
  {
    id: "ram-escalet-melting-potes",
    scene: "plage",
    city: "ram",
    category: "Musique",
    title: "Concerts plage de l'Escalet — Melting Potes",
    date: "2026-08-24",
    time: "21:00",
    place: "Plage de l'Escalet, Ramatuelle",
    lat: 43.2080, lng: 6.6970,
    price: "Gratuit",
    thumb: "",
    description: "Concert gratuit les pieds dans le sable, sur l'une des plus belles plages sauvages de la presqu'île.",
  },
  {
    id: "ram-musique-village",
    scene: "musique",
    city: "ram",
    category: "Musique",
    title: "Musique au village — Lightnin'G-bird & Abdenor Natouri",
    date: "2026-08-27",
    time: "19:00",
    place: "Centre du village, Ramatuelle",
    lat: 43.2135, lng: 6.6155,
    price: "Entrée libre",
    thumb: "alt",
    description: "Petit concert en cœur de village, dans le cadre du programme d'animations estivales.",
  },
  {
    id: "ram-forum-associations",
    scene: "village",
    city: "ram",
    category: "Festival",
    title: "Forum des associations",
    date: "2026-09-04",
    time: "16:00",
    place: "Ramatuelle",
    lat: 43.2135, lng: 6.6155,
    price: "Entrée libre",
    thumb: "",
    description: "Rencontre de rentrée avec les associations locales, pour découvrir les activités proposées dans le village.",
  },
  {
    id: "ste-fete-vendanges",
    scene: "festival",
    city: "ste",
    category: "Festival",
    title: "Fête des Vendanges",
    date: "2026-08-29",
    time: "18:00",
    place: "Vieux village, Sainte-Maxime",
    lat: 43.3095, lng: 6.6385,
    price: "Entrée libre",
    thumb: "",
    description: "Fête traditionnelle marquant les premières vendanges, avec animations et dégustations dans le vieux village.",
  },
  {
    id: "ste-dj-party",
    scene: "musique",
    city: "ste",
    category: "Soirée",
    title: "Summer DJ' Party",
    date: "2026-08-22",
    time: "21:00",
    place: "Port de Sainte-Maxime",
    lat: 43.3103, lng: 6.6398,
    price: "Entrée libre",
    thumb: "alt2",
    description: "Soirée DJ en plein air sur le front de mer, dans le cadre du programme des animations estivales.",
  },
  {
    id: "ste-live-ville",
    scene: "musique",
    city: "ste",
    category: "Musique",
    title: "Live en ville",
    date: "2026-08-25",
    time: "19:00",
    place: "Centre-ville, Sainte-Maxime",
    lat: 43.3100, lng: 6.6392,
    price: "Gratuit",
    thumb: "alt",
    description: "Concert live gratuit dans les rues du centre, pour animer les soirées d'été.",
  },
  {
    id: "ste-concert-classique",
    scene: "musique",
    city: "ste",
    category: "Musique",
    title: "Concert classique — Ravel, Bach, Vivaldi, Rachmaninov, Puccini",
    date: "2026-09-03",
    time: "21:00",
    place: "Théâtre de la Mer, Sainte-Maxime",
    lat: 43.3086, lng: 6.6420,
    price: "Billetterie sur place",
    thumb: "",
    description: "Concert de musique classique en plein air face à la mer, avec un programme mêlant grands compositeurs.",
  },
  {
    id: "ste-reves-auto",
    scene: "expo",
    city: "ste",
    category: "Expo",
    title: "Rêves Auto Sainte-Maxime",
    date: "2026-09-26",
    time: "10:00",
    place: "Théâtre de la Mer, Sainte-Maxime",
    lat: 43.3086, lng: 6.6420,
    price: "Entrée libre",
    thumb: "alt2",
    description: "Exposition de véhicules de collection et de prestige en bord de mer, 3ᵉ édition.",
  },
  {
    id: "ste-part-age-nature",
    scene: "nature",
    city: "ste",
    category: "Sport",
    title: "Part'âge nature — traces et empreintes d'animaux",
    date: "2026-08-22",
    time: "09:30",
    place: "Massif des Maures, Sainte-Maxime",
    lat: 43.3050, lng: 6.6300,
    price: "Gratuit",
    thumb: "",
    description: "Sortie nature en famille à la découverte des traces et empreintes laissées par la faune locale.",
  },
  {
    id: "lcv-taste-chill",
    scene: "village",
    city: "lcv",
    category: "Soirée",
    title: "Taste & Chill",
    date: "2026-08-21",
    time: "19:00",
    place: "Château de Chausse, La Croix-Valmer",
    lat: 43.2090, lng: 6.5760,
    price: "Entrée libre",
    thumb: "alt",
    description: "Soirée dégustation hebdomadaire au château, un rendez-vous convivial de l'été.",
  },
  {
    id: "lcv-soiree-autour-de-france",
    scene: "musique",
    city: "lcv",
    category: "Musique",
    title: "Soirée d'été : Autour de France",
    date: "2026-08-26",
    time: "21:00",
    place: "Forum Constantin, La Croix-Valmer",
    lat: 43.2078, lng: 6.5732,
    price: "Entrée libre",
    thumb: "alt2",
    description: "Concert hommage en plein air, dans le cadre du programme des soirées d'été.",
  },
  {
    id: "lcv-marche-nocturne",
    scene: "marche",
    city: "lcv",
    category: "Marché",
    title: "Marché nocturne",
    date: "2026-08-22",
    time: "16:00",
    place: "Centre-ville, La Croix-Valmer",
    lat: 43.2076, lng: 6.5729,
    price: "Entrée libre",
    thumb: "alt",
    description: "Marché artisanal et gourmand en soirée, un rendez-vous estival du centre-ville.",
  },
  {
    id: "lcv-gigaro-rando",
    scene: "nature",
    city: "lcv",
    category: "Sport",
    title: "Randonnée du sentier du littoral — Cap Lardier",
    date: "2026-08-24",
    time: "09:00",
    place: "Plage de Gigaro, La Croix-Valmer",
    lat: 43.1980, lng: 6.5980,
    price: "Gratuit",
    thumb: "",
    description: "Randonnée dans l'espace naturel protégé du Cap Lardier, entre pinède et criques sauvages.",
  },
  {
    id: "lcv-patrimoine",
    scene: "expo",
    city: "lcv",
    category: "Expo",
    title: "Sur les traces du passé — visite patrimoine",
    date: "2026-08-28",
    time: "17:00",
    place: "Le Village, La Croix-Valmer",
    lat: 43.2076, lng: 6.5729,
    price: "Gratuit",
    thumb: "",
    description: "Visite commentée sur l'histoire de la commune, de la légende de Constantin au débarquement de 1944.",
  },
  {
    id: "sens-brocante-soucy",
    scene: "marche",
    city: "sens",
    category: "Marché",
    title: "Brocante et vide-greniers de Soucy",
    date: "2026-08-23",
    time: "05:30",
    place: "Soucy (à 6 km de Sens)",
    lat: 48.1503, lng: 3.2999,
    price: "Entrée libre",
    thumb: "",
    description: "Grande brocante matinale dans le village voisin de Soucy, une habituée des week-ends de fin d'été dans le Sénonais.",
  },
  {
    id: "sens-journee-famille",
    scene: "festival",
    city: "sens",
    category: "Festival",
    title: "Journée de la Famille",
    date: "2026-08-26",
    time: "11:00",
    place: "Promenade du boulevard Maupéou, Sens",
    lat: 48.1965, lng: 3.2845,
    price: "Gratuit",
    thumb: "",
    description: "Animations, jeux et stands en plein air le long de la promenade, un rendez-vous familial organisé par la ville.",
  },
  {
    id: "sens-nocturne-cathedrale",
    scene: "expo",
    city: "sens",
    category: "Expo",
    title: "Visite guidée nocturne de la cathédrale Saint-Étienne",
    date: "2026-08-29",
    time: "21:00",
    place: "Parvis de la cathédrale, Sens",
    lat: 48.1975, lng: 3.2823,
    price: "Tarif office de tourisme",
    thumb: "",
    description: "Visite commentée de 90 minutes à la tombée de la nuit, dans la première cathédrale gothique de France.",
  },
  {
    id: "sens-tour-sud",
    scene: "sport",
    city: "sens",
    category: "Sport",
    title: "Ascension de la tour sud de la cathédrale",
    date: "2026-08-29",
    time: "14:00",
    place: "Cathédrale Saint-Étienne, Sens",
    lat: 48.1975, lng: 3.2823,
    price: "Tarif office de tourisme",
    thumb: "",
    description: "330 marches jusqu'à 66 mètres de haut, pour un panorama sur la ville et la vallée de l'Yonne.",
  },
  {
    id: "sens-dj-rooftop",
    scene: "village",
    city: "sens",
    category: "Soirée",
    title: "Soirée DJ en rooftop",
    date: "2026-09-05",
    time: "19:00",
    place: "Au Dernier Étage, Sens",
    lat: 48.1978, lng: 3.2836,
    price: "Entrée libre",
    thumb: "",
    description: "Dernière soirée DJ de la saison sur le rooftop du centre-ville, avec bar et petite restauration.",
  },
  {
    id: "sens-brocante-rosoy",
    scene: "marche",
    city: "sens",
    category: "Marché",
    title: "Brocante de Rosoy",
    date: "2026-09-06",
    time: "07:00",
    place: "Place des Marvageuses, Rosoy (à 5 km de Sens)",
    lat: 48.1932, lng: 3.3466,
    price: "Entrée libre",
    thumb: "",
    description: "Brocante dominicale dans le village de Rosoy, à quelques minutes du centre de Sens.",
  },
  {
    id: "sens-nuit-blues",
    scene: "musique",
    city: "sens",
    category: "Musique",
    title: "15e Nuit du Blues",
    date: "2026-09-18",
    time: "20:30",
    place: "Théâtre municipal, Sens",
    lat: 48.1958, lng: 3.2839,
    price: "15€ à 25€",
    thumb: "",
    description: "Concert avec le Vincent Bucher Trio et Nicolle & Dîmes, pour la 15e édition de ce rendez-vous blues sénonais.",
  },
    {
    id: "sens-saint-fiacre",
    scene: "festival",
    city: "sens",
    category: "Festival",
    title: "Fête de la Saint Fiacre",
    date: "2026-09-20",
    time: "10:00",
    place: "Centre historique, Sens",
    lat: 48.1975, lng: 3.2823,
    price: "Gratuit",
    thumb: "",
    description: "Fête patrimoniale et champêtre au cœur de la ville, autour du saint patron des jardiniers.",
  },
  {
    id: "marseille-so-good",
    scene: "festival",
    city: "marseille",
    category: "Festival",
    title: "So Good MAIF Festival",
    date: "2026-09-26",
    time: "10:00",
    place: "Friche la Belle de Mai, Marseille",
    lat: 43.3103, lng: 5.3844,
    price: "Payant",
    thumb: "",
    description: "Une journée engagée et festive autour de la transition écologique et sociale, avec rencontres, conférences, humour et concerts.",
  },
  {
    id: "marseille-marsatac",
    scene: "musique",
    city: "marseille",
    category: "Musique",
    title: "Marsatac",
    date: "2026-09-25",
    time: "18:00",
    place: "Marseille",
    lat: 43.2965, lng: 5.3698,
    price: "Payant",
    thumb: "",
    description: "Référence des musiques actuelles à Marseille : hip-hop, électro et rock dans un esprit résolument urbain.",
  },
  {
    id: "marseille-fiesta-suds",
    scene: "musique",
    city: "marseille",
    category: "Musique",
    title: "Fiesta des Suds — Véronique Sanson, Imany...",
    date: "2026-10-08",
    time: "19:00",
    place: "Esplanade Gisèle Halimi, Marseille",
    lat: 43.3200, lng: 5.3600,
    price: "Payant",
    thumb: "",
    description: "Rendez-vous festif mêlant musiques du monde, concerts et ambiance chaleureuse sur les quais de Marseille.",
  },
  {
    id: "marseille-jep",
    scene: "expo",
    city: "marseille",
    category: "Expo",
    title: "Journées Européennes du Patrimoine",
    date: "2026-09-19",
    time: "10:00",
    place: "Centre historique, Marseille",
    lat: 43.2965, lng: 5.3698,
    price: "Gratuit",
    thumb: "",
    description: "Ouverture exceptionnelle de monuments et lieux habituellement fermés au public, dans toute la ville.",
  },
  {
    id: "marseille-ete-marseillais",
    scene: "village",
    city: "marseille",
    category: "Soirée",
    title: "L'Été Marseillais",
    date: "2026-09-06",
    time: "18:00",
    place: "Marseille",
    lat: 43.2965, lng: 5.3698,
    price: "Gratuit",
    thumb: "",
    description: "Grand rendez-vous populaire et gratuit dans toute la ville : concerts, ciné plein-air, activités nautiques et animations.",
  },
  {
    id: "paris-zenith-alizee",
    scene: "musique",
    city: "paris",
    category: "Musique",
    title: "Alizée",
    date: "2026-10-04",
    time: "20:00",
    place: "Zénith Paris – La Villette, 211 Avenue Jean Jaurès, Paris",
    lat: 48.8926, lng: 2.3931,
    price: "Payant",
    thumb: "",
    description: "Concert d'Alizée au Zénith de Paris – La Villette.",
  },
  {
    id: "paris-zenith-i-prevail",
    scene: "musique",
    city: "paris",
    category: "Musique",
    title: "I Prevail",
    date: "2026-10-06",
    time: "20:00",
    place: "Zénith Paris – La Villette, 211 Avenue Jean Jaurès, Paris",
    lat: 48.8926, lng: 2.3931,
    price: "Payant",
    thumb: "",
    description: "Concert du groupe metalcore américain I Prevail au Zénith de Paris – La Villette.",
  },
  {
    id: "paris-zenith-benjamin-biolay",
    scene: "musique",
    city: "paris",
    category: "Musique",
    title: "Benjamin Biolay",
    date: "2026-11-05",
    time: "20:00",
    place: "Zénith Paris – La Villette, 211 Avenue Jean Jaurès, Paris",
    lat: 48.8926, lng: 2.3931,
    price: "Payant",
    thumb: "",
    description: "Concert de Benjamin Biolay au Zénith de Paris – La Villette.",
  },
  {
    id: "paris-zenith-westlife",
    scene: "musique",
    city: "paris",
    category: "Musique",
    title: "Westlife",
    date: "2026-11-15",
    time: "20:00",
    place: "Zénith Paris – La Villette, 211 Avenue Jean Jaurès, Paris",
    lat: 48.8926, lng: 2.3931,
    price: "Payant",
    thumb: "",
    description: "Concert du groupe irlandais Westlife au Zénith de Paris – La Villette.",
  },
  {
    id: "paris-zenith-bryan-adams",
    scene: "musique",
    city: "paris",
    category: "Musique",
    title: "Bryan Adams",
    date: "2026-12-03",
    time: "20:00",
    place: "Zénith Paris – La Villette, 211 Avenue Jean Jaurès, Paris",
    lat: 48.8926, lng: 2.3931,
    price: "Payant",
    thumb: "",
    description: "Concert de Bryan Adams au Zénith de Paris – La Villette.",
  },
  {
    id: "paris-accorarena-stevie-wonder",
    scene: "musique",
    city: "paris",
    category: "Musique",
    title: "Stevie Wonder",
    date: "2026-10-15",
    time: "20:00",
    place: "Accor Arena, 8 Boulevard de Bercy, Paris",
    lat: 48.8386, lng: 2.3788,
    price: "Payant",
    featured: true,
    thumb: "",
    description: "Stevie Wonder fête les 50 ans de l'album Songs In The Key of Life, à l'Accor Arena (Bercy).",
  },
  {
    id: "paris-accorarena-the-strokes",
    scene: "musique",
    city: "paris",
    category: "Musique",
    title: "The Strokes",
    date: "2026-10-22",
    time: "20:00",
    place: "Accor Arena, 8 Boulevard de Bercy, Paris",
    lat: 48.8386, lng: 2.3788,
    price: "Payant",
    thumb: "",
    description: "The Strokes présentent leur nouvel album à l'Accor Arena (Bercy).",
  },
  {
    id: "paris-accorarena-korn",
    scene: "musique",
    city: "paris",
    category: "Musique",
    title: "Korn",
    date: "2026-10-23",
    time: "20:00",
    place: "Accor Arena, 8 Boulevard de Bercy, Paris",
    lat: 48.8386, lng: 2.3788,
    price: "Payant",
    thumb: "",
    description: "Concert nu-metal de Korn à l'Accor Arena (Bercy).",
  },
  {
    id: "paris-olympia-art-garfunkel",
    scene: "musique",
    city: "paris",
    category: "Musique",
    title: "Art Garfunkel",
    date: "2026-10-21",
    time: "20:00",
    place: "L'Olympia, 28 Boulevard des Capucines, Paris",
    lat: 48.8701, lng: 2.3283,
    price: "Payant",
    thumb: "",
    description: "Concert d'Art Garfunkel à l'Olympia.",
  },
  {
    id: "paris-olympia-the-fray",
    scene: "musique",
    city: "paris",
    category: "Musique",
    title: "The Fray",
    date: "2026-11-03",
    time: "20:00",
    place: "L'Olympia, 28 Boulevard des Capucines, Paris",
    lat: 48.8701, lng: 2.3283,
    price: "Payant",
    thumb: "",
    description: "Concert du groupe américain The Fray à l'Olympia.",
  },
   {
    id: "paris-olympia-fatoumata-diawara",
    scene: "musique",
    city: "paris",
    category: "Musique",
    title: "Fatoumata Diawara",
    date: "2026-11-25",
    time: "20:00",
    place: "L'Olympia, 28 Boulevard des Capucines, Paris",
    lat: 48.8701, lng: 2.3283,
    price: "Payant",
    thumb: "",
    description: "Concert de la chanteuse malienne Fatoumata Diawara à l'Olympia.",
  },
  {
    id: "paris-cigale-zed",
    scene: "musique",
    city: "paris",
    category: "Musique",
    title: "Zed",
    date: "2026-10-07",
    time: "20:00",
    place: "La Cigale, 120 Boulevard Rochechouart, Paris",
    lat: 48.8824, lng: 2.3405,
    price: "Payant",
    thumb: "",
    description: "Concert de Zed à La Cigale.",
  },
  {
    id: "paris-cigale-tete",
    scene: "musique",
    city: "paris",
    category: "Musique",
    title: "Tété",
    date: "2026-11-25",
    time: "20:00",
    place: "La Cigale, 120 Boulevard Rochechouart, Paris",
    lat: 48.8824, lng: 2.3405,
    price: "Payant",
    thumb: "",
    description: "Concert de Tété à La Cigale.",
  },
  {
    id: "paris-trianon-slayyyter",
    scene: "musique",
    city: "paris",
    category: "Musique",
    title: "Slayyyter",
    date: "2026-10-18",
    time: "20:00",
    place: "Le Trianon, 80 Boulevard de Rochechouart, Paris",
    lat: 48.8838, lng: 2.3421,
    price: "Payant",
    thumb: "",
    description: "Concert de Slayyyter au Trianon.",
  },
  {
    id: "paris-trianon-kodaline",
    scene: "musique",
    city: "paris",
    category: "Musique",
    title: "Kodaline",
    date: "2026-11-25",
    time: "20:00",
    place: "Le Trianon, 80 Boulevard de Rochechouart, Paris",
    lat: 48.8838, lng: 2.3421,
    price: "Payant",
    thumb: "",
    description: "Concert du groupe irlandais Kodaline au Trianon.",
  },
  {
    id: "paris-defense-arena-celine-dion-1",
    scene: "musique",
    city: "nanterre",
    category: "Musique",
    title: "Céline Dion",
    date: "2026-10-07",
    time: "19:30",
    place: "Paris La Défense Arena, Nanterre",
    lat: 48.8958, lng: 2.2283,
    price: "Payant",
    featured: true,
    thumb: "",
    description: "Résidence de concerts de Céline Dion à la Paris La Défense Arena.",
  },
  {
    id: "paris-defense-arena-celine-dion-2",
    scene: "musique",
    city: "nanterre",
    category: "Musique",
    title: "Céline Dion",
    date: "2026-10-14",
    time: "19:30",
    place: "Paris La Défense Arena, Nanterre",
    lat: 48.8958, lng: 2.2283,
    price: "Payant",
    thumb: "",
    description: "Dernière date de la résidence de concerts de Céline Dion à la Paris La Défense Arena.",
  },
  {
    id: "paris-defense-arena-gims",
    scene: "musique",
    city: "nanterre",
    category: "Musique",
    title: "Gims",
    date: "2026-12-16",
    time: "20:00",
    place: "Paris La Défense Arena, Nanterre",
    lat: 48.8958, lng: 2.2283,
    price: "Payant",
    thumb: "",
    description: "Concert de Gims à la Paris La Défense Arena.",
  },
  {
    id: "paris-stadedefrance-sch",
    scene: "musique",
    city: "paris",
    category: "Musique",
    title: "SCH - Complet",
    date: "2027-04-24",
    time: "20:00",
    place: "Stade de France, Saint-Denis",
    lat: 48.9244, lng: 2.3601,
    price: "65 à 165 €",
    thumb: "",
    description: "Concert du rappeur marseillais SCH au Stade de France. La date du 24 avril est complète, une autre a été ajoutée le 23 avril. Source : Stade de France.",
  },
  {
    id: "paris-stadedefrance-oasis",
    scene: "musique",
    city: "paris",
    category: "Musique",
    title: "Oasis",
    date: "2027-07-20",
    time: "",
    place: "Stade de France, Saint-Denis",
    lat: 48.9244, lng: 2.3601,
    price: "Payant",
    featured: true,
    thumb: "",
    description: "Concert du groupe britannique Oasis au Stade de France, dans le cadre de leur tournée de retrouvailles. Heure à vérifier. Le 31 décembre, Live Nation n'avait plus de billets en vente. Source : Live Nation.",
  },
  {
    id: "lille-zenitharena-florent-pagny",
    scene: "musique",
    city: "lille",
    category: "Musique",
    title: "Florent Pagny",
    date: "2026-10-13",
    time: "20:00",
    place: "Zénith Arena de Lille, 1 Boulevard des Cités Unies, Lille",
    lat: 50.6287, lng: 3.0658,
    price: "Payant",
    thumb: "",
    description: "Concert de Florent Pagny au Zénith Arena de Lille.",
  },
  {
    id: "nantes-zenith-plk",
    scene: "musique",
    city: "nantes",
    category: "Musique",
    title: "PLK",
    date: "2026-10-16",
    time: "20:00",
    place: "Zénith de Nantes Métropole, Saint-Herblain",
    lat: 47.2423, lng: -1.6281,
    price: "Payant",
    thumb: "",
    description: "Concert de PLK au Zénith de Nantes Métropole, dans le cadre de sa tournée 2026.",
  },
  {
    id: "toulouse-zenith-david-hallyday",
    scene: "musique",
    city: "toulouse",
    category: "Musique",
    title: "David Hallyday",
    date: "2026-12-01",
    time: "20:00",
    place: "Zénith Toulouse Métropole, 11 Avenue Raymond Badiou, Toulouse",
    lat: 43.5967, lng: 1.4151,
    price: "Payant",
    thumb: "",
    description: "Concert de David Hallyday au Zénith Toulouse Métropole.",
  },
  {
    id: "bordeaux-arkeaarena-plk",
    scene: "musique",
    city: "bordeaux",
    category: "Musique",
    title: "PLK",
    date: "2026-11-14",
    time: "20:00",
    place: "Arkéa Arena, Floirac (Bordeaux Métropole)",
    lat: 44.8347, lng: -0.5280,
    price: "Payant",
    thumb: "",
    description: "Concert exceptionnel de PLK à l'Arkéa Arena de Bordeaux.",
  },
  {
    id: "strasbourg-zenith-mpokora",
    scene: "musique",
    city: "strasbourg",
    category: "Musique",
    title: "M. Pokora",
    date: "2026-10-10",
    time: "20:00",
    place: "Zénith de Strasbourg - Europe, Eckbolsheim (Strasbourg Métropole)",
    lat: 48.5880, lng: 7.6756,
    price: "Payant",
    thumb: "",
    description: "Concert de M. Pokora au Zénith de Strasbourg - Europe.",
  },
  {
    id: "marseille-ledome-josman",
    scene: "musique",
    city: "marseille",
    category: "Musique",
    title: "Josman",
    date: "2026-11-06",
    time: "20:00",
    place: "Le Dôme, 48 Avenue de Saint-Just, Marseille",
    lat: 43.3167, lng: 5.4067,
    price: "Payant",
    thumb: "",
    description: "Concert de Josman, DPC Tour, au Dôme de Marseille.",
  },
  {
    id: "lyon-halletonygarnier-djadja-dinaz",
    scene: "musique",
    city: "lyon",
    category: "Musique",
    title: "Djadja & Dinaz",
    date: "2026-11-05",
    time: "20:00",
    place: "Halle Tony Garnier, Lyon",
    lat: 45.7372, lng: 4.8191,
    price: "Payant",
    thumb: "",
    description: "Concert de Djadja & Dinaz à la Halle Tony Garnier de Lyon.",
  },
   {
    id: "lyon-ldlcarena-nej",
    scene: "musique",
    city: "lyon",
    category: "Musique",
    title: "NEJ",
    date: "2026-10-30",
    time: "20:00",
    place: "LDLC Arena, Décines-Charpieu (Lyon Métropole)",
    lat: 45.7596, lng: 4.9474,
    price: "Payant",
    featured: true,
    thumb: "",
    description: "Concert de NEJ à la LDLC Arena, la grande salle de l'agglomération lyonnaise.",
  },
  {
    id: "grenoble-summum-david-hallyday",
    scene: "musique",
    city: "grenoble",
    category: "Musique",
    title: "David Hallyday",
    date: "2026-12-06",
    time: "20:00",
    place: "Le Summum, Grenoble",
    lat: 45.1927, lng: 5.7217,
    price: "Payant",
    thumb: "",
    description: "Concert de David Hallyday au Summum de Grenoble.",
  },
  {
    id: "rouen-zenith-chantal-goya",
    scene: "musique",
    city: "rouen",
    category: "Musique",
    title: "Chantal Goya",
    date: "2026-11-08",
    time: "15:00",
    place: "Zénith de Rouen Normandie, Le Grand-Quevilly",
    lat: 49.4064, lng: 1.0636,
    price: "Payant",
    thumb: "",
    description: "Concert de Chantal Goya au Zénith de Rouen Normandie.",
  },
  {
    id: "caen-zenith-florent-pagny",
    scene: "musique",
    city: "caen",
    category: "Musique",
    title: "Florent Pagny",
    date: "2026-10-27",
    time: "20:00",
    place: "Zénith de Caen",
    lat: 49.2020, lng: -0.3330,
    price: "Payant",
    thumb: "",
    description: "Concert de Florent Pagny au Zénith de Caen, dans le cadre de sa tournée La Suite du Retour.",
  },
  {
    id: "clermont-zenithauvergne-david-hallyday",
    scene: "musique",
    city: "clermont",
    category: "Musique",
    title: "David Hallyday",
    date: "2026-11-22",
    time: "20:00",
    place: "Zénith d'Auvergne, Cournon-d'Auvergne (Clermont-Ferrand)",
    lat: 45.7480, lng: 3.2014,
    price: "Payant",
    thumb: "",
    description: "Concert de David Hallyday au Zénith d'Auvergne.",
  },
  {
    id: "nice-palaisnikaia-plk",
    scene: "musique",
    city: "nice",
    category: "Musique",
    title: "PLK",
    date: "2026-12-06",
    time: "20:00",
    place: "Palais Nikaïa, 163 Route de Grenoble, Nice",
    lat: 43.7206, lng: 7.2456,
    price: "Payant",
    thumb: "",
    description: "Concert de PLK au Palais Nikaïa de Nice, dans le cadre de sa tournée 2026.",
  },
  {
    id: "montpellier-suddefrancearena-muse",
    scene: "musique",
    city: "montpellier",
    category: "Musique",
    title: "Muse",
    date: "2026-12-03",
    time: "20:00",
    place: "Sud de France Arena, Pérols (Montpellier Métropole)",
    lat: 43.5765, lng: 3.9396,
    price: "Payant",
    featured: true,
    thumb: "",
    description: "Concert de Muse, The Wow Signal - Europa Tour, à la Sud de France Arena.",
  },
 
  {
    id: "reims-arena-heritage-goldman",
    scene: "musique",
    city: "reims",
    category: "Musique",
    title: "L'Héritage Goldman",
    date: "2026-11-26",
    time: "20:00",
    place: "Reims Arena",
    lat: 49.2496, lng: 4.0547,
    price: "Payant",
    thumb: "",
    description: "Concert hommage L'Héritage Goldman à la Reims Arena.",
  },
  {
    id: "dijon-zenith-claudio-capeo",
    scene: "musique",
    city: "dijon",
    category: "Musique",
    title: "Claudio Capeo",
    date: "2027-02-06",
    time: "20:00",
    place: "Zénith de Dijon",
    lat: 47.356341, lng: 5.058915,
    price: "39 à 69 €",
    thumb: "",
    description: "Concert de Claudio Capeo au Zénith de Dijon.",
  },
  {
    id: "metz-arenes-heritage-goldman",
    scene: "musique",
    city: "metz",
    category: "Musique",
    title: "L'Héritage Goldman",
    date: "2026-11-28",
    time: "20:00",
    place: "Les Arènes de Metz",
    lat: 49.1203, lng: 6.1497,
    price: "Payant",
    thumb: "",
    description: "Concert hommage L'Héritage Goldman aux Arènes de Metz.",
  },
  {
    id: "nancy-zenith-plk",
    scene: "musique",
    city: "nancy",
    category: "Musique",
    title: "PLK",
    date: "2026-11-26",
    time: "20:00",
    place: "Zénith du Grand Nancy, Maxéville",
    lat: 48.7074, lng: 6.1511,
    price: "Payant",
    thumb: "",
    description: "Concert de PLK au Zénith du Grand Nancy.",
  },
  {
    id: "toulon-zenith-florent-pagny",
    scene: "musique",
    city: "toulon",
    category: "Musique",
    title: "Florent Pagny",
    date: "2026-12-08",
    time: "20:00",
    place: "Zénith Oméga, Toulon",
    lat: 43.1414, lng: 5.9153,
    price: "Payant",
    thumb: "",
    description: "Concert de Florent Pagny au Zénith Oméga de Toulon.",
  },
  {
    id: "angers-arenaloire-claudio-capeo",
    scene: "musique",
    city: "angers",
    category: "Musique",
    title: "Claudio Capeo",
    date: "2026-12-17",
    time: "20:00",
    place: "Arena Loire, Trélazé (Angers Métropole)",
    lat: 47.4581, lng: -0.4601,
    price: "Payant",
    thumb: "",
    description: "Concert de Claudio Capeo à l'Arena Loire de Trélazé.",
  },
  {
    id: "orleans-zenith-florent-pagny",
    scene: "musique",
    city: "orleans",
    category: "Musique",
    title: "Florent Pagny",
    date: "2026-11-01",
    time: "20:00",
    place: "Zénith d'Orléans",
    lat: 47.8926, lng: 1.9623,
    price: "Payant",
    thumb: "",
    description: "Concert de Florent Pagny au Zénith d'Orléans.",
  },
  {
    id: "limoges-zenith-florent-pagny",
    scene: "musique",
    city: "limoges",
    category: "Musique",
    title: "Florent Pagny",
    date: "2026-10-24",
    time: "20:00",
    place: "Zénith Limoges Métropole",
    lat: 45.8637, lng: 1.2693,
    price: "Payant",
    thumb: "",
    description: "Concert de Florent Pagny au Zénith Limoges Métropole.",
  },
  {
    id: "amiens-zenith-claudio-capeo",
    scene: "musique",
    city: "amiens",
    category: "Musique",
    title: "Claudio Capeo",
    date: "2026-12-11",
    time: "20:00",
    place: "Zénith Amiens Métropole",
    lat: 49.8689, lng: 2.3346,
    price: "Payant",
    thumb: "",
    description: "Concert de Claudio Capeo au Zénith Amiens Métropole.",
  },
  {
    id: "besancon-micropolis-heritage-goldman",
    scene: "musique",
    city: "besancon",
    category: "Musique",
    title: "L'Héritage Goldman",
    date: "2026-11-25",
    time: "20:00",
    place: "Micropolis, Besançon",
    lat: 47.2529, lng: 6.0268,
    price: "Payant",
    thumb: "",
    description: "Concert hommage L'Héritage Goldman à Micropolis.",
  },
  {
    id: "perpignan-palaiscongres-tina-arena",
    scene: "musique",
    city: "perpignan",
    category: "Musique",
    title: "Tina Arena",
    date: "2026-10-31",
    time: "20:00",
    place: "Palais des Congrès, Perpignan",
    lat: 42.6980, lng: 2.8831,
    price: "Payant",
    thumb: "",
    description: "Concert de Tina Arena au Palais des Congrès de Perpignan.",
  },
  {
    id: "stetienne-zenith-nej",
    scene: "musique",
    city: "stetienne",
    category: "Musique",
    title: "NEJ",
    date: "2026-10-16",
    time: "20:00",
    place: "Zénith de Saint-Étienne Métropole",
    lat: 45.4576, lng: 4.3802,
    price: "Payant",
    thumb: "",
    description: "Concert de NEJ au Zénith de Saint-Étienne Métropole.",
  },
  {
    id: "rennes-leliberte-nej",
    scene: "musique",
    city: "rennes",
    category: "Musique",
    title: "NEJ",
    date: "2026-10-22",
    time: "20:00",
    place: "Le Liberté, Rennes",
    lat: 48.1104, lng: -1.6726,
    price: "Payant",
    thumb: "",
    description: "Concert de NEJ au Liberté de Rennes.",
  },
  {
    id: "annecy-arcadium-edgaryvesjr",
    scene: "musique",
    city: "annecy",
    category: "Musique",
    title: "Edgar-Yves Jr.",
    date: "2026-10-23",
    time: "20:00",
    place: "Arcadium, Annecy",
    lat: 45.9237, lng: 6.0870,
    price: "Payant",
    thumb: "",
    description: "Concert d'Edgar-Yves Jr. à l'Arcadium d'Annecy.",
  },
  {
    id: "cannes-palaisdesfestivals-luzcasal",
    scene: "musique",
    city: "cannes",
    category: "Musique",
    title: "Luz Casal",
    date: "2027-01-09",
    time: "20:30",
    place: "Grand Auditorium, Palais des Festivals, Cannes",
    lat: 43.550654, lng: 7.018167,
    price: "27 à 55 €",
    thumb: "",
    description: "Concert de Luz Casal au Grand Auditorium du Palais des Festivals de Cannes.",
  },
  {
    id: "tours-parcexpo-heritage-goldman",
    scene: "musique",
    city: "tours",
    category: "Musique",
    title: "L'Héritage Goldman",
    date: "2026-11-04",
    time: "20:00",
    place: "Grand Hall, Parc Expo de Tours",
    lat: 47.3791, lng: 0.7424,
    price: "Payant",
    thumb: "",
    description: "Concert hommage L'Héritage Goldman au Parc Expo de Tours.",
  },
  {
    id: "chambery-lephare-patrick-bruel",
    scene: "musique",
    city: "chambery",
    category: "Musique",
    title: "Patrick Bruel",
    date: "2026-10-22",
    time: "20:00",
    place: "Le Phare, Chambéry",
    lat: 45.5894, lng: 5.8847,
    price: "Payant",
    thumb: "",
    description: "Concert de Patrick Bruel au Phare de Chambéry.",
  },
  {
    id: "avignon-confluence-thewall",
    scene: "musique",
    city: "avignon",
    category: "Musique",
    title: "The Wall (hommage Pink Floyd)",
    date: "2026-12-08",
    time: "20:00",
    place: "Confluence Spectacles, Le Pontet (Avignon)",
    lat: 43.9583, lng: 4.8495,
    price: "Payant",
    thumb: "",
    description: "Spectacle musical The Wall, hommage à Pink Floyd, à Confluence Spectacles.",
  },
  {
    id: "poitiers-arenafuturoscope-heritage-goldman",
    scene: "musique",
    city: "poitiers",
    category: "Musique",
    title: "L'Héritage Goldman",
    date: "2026-11-15",
    time: "20:00",
    place: "Arena Futuroscope, Chasseneuil-du-Poitou (Poitiers)",
    lat: 46.6689, lng: 0.3702,
    price: "Payant",
    thumb: "",
    description: "Concert hommage L'Héritage Goldman à l'Arena Futuroscope.",
  },
  {
    id: "nimes-paloma-adelecastillon",
    scene: "musique",
    city: "nimes",
    category: "Musique",
    title: "Adèle Castillon",
    date: "2027-03-27",
    time: "20:30",
    place: "Paloma, Grande Salle, Nîmes",
    lat: 43.855801, lng: 4.405894,
    price: "Dès 27 €",
    thumb: "",
    description: "Concert d'Adèle Castillon à la Grande Salle de Paloma, Nîmes.",
  },
  {
    id: "dunkerque-kursaal-hommage-francegall",
    scene: "musique",
    city: "dunkerque",
    category: "Musique",
    title: "Hommage à France Gall",
    date: "2027-04-24",
    time: "20:00",
    place: "Le Kursaal, Salle Jean Bart, Dunkerque",
    lat: 51.0491, lng: 2.388555,
    price: "39 €",
    thumb: "",
    description: "Concert hommage à France Gall, au Kursaal de Dunkerque.",
  },
];
// exposition ou animation de plusieurs jours saisie à la main : « date » avance jusqu'au prochain jour ouvert, comme pour les robots (split-data.js)
if (window.WzRecurrence) SEED_EVENTS.forEach(ev => { if (!ev.dateFin) return; const d = window.WzRecurrence.nextOpening(ev); if (d) ev.date = d; });

const CATEGORIES = ["Musique", "Marché", "Brocante", "Festival", "Sport", "Soirée", "Bar", "Expo", "À voir", "Bons plans"];
 
// Scène illustrée par défaut selon la catégorie (utilisée pour les événements publiés par les
// utilisateurs, qui n'ont pas de scène assignée manuellement).
const CATEGORY_SCENE = {
  Musique: "musique",
  Marché: "marche",
  Brocante: "marche",
  Festival: "festival",
  Sport: "sport",
  Soirée: "village",
  Expo: "expo",
  Spectacles: "spectacle",
  Famille: "festif",
  Divers: "festif",
};
// ---- illustrations de scène (SVG faits maison, sans photo, pour éviter tout souci de droits) ----
const SCENES = {
  port: `
    <rect width="200" height="120" fill="#bfe0e6"/>
    <rect y="66" width="200" height="54" fill="#2f8a90"/>
    <circle cx="168" cy="26" r="14" fill="#f2c869"/>
    <polygon points="30,66 30,40 52,66" fill="#ffffff"/>
    <rect x="26" y="60" width="30" height="14" rx="2" fill="#c1440e"/>
    <line x1="30" y1="66" x2="30" y2="36" stroke="#8f330a" stroke-width="2"/>
    <polygon points="100,66 100,46 118,66" fill="#ffffff"/>
    <rect x="96" y="60" width="26" height="12" rx="2" fill="#1f6f78"/>
    <line x1="100" y1="66" x2="100" y2="42" stroke="#17545a" stroke-width="2"/>
    <polygon points="150,66 150,50 164,66" fill="#ffffff"/>
    <rect x="147" y="60" width="20" height="10" rx="2" fill="#e3a72e"/>
    <line x1="150" y1="66" x2="150" y2="46" stroke="#a9791c" stroke-width="2"/>
  `,
  plage: `
    <rect width="200" height="120" fill="#fbe9c9"/>
    <rect y="58" width="200" height="30" fill="#5db3a0"/>
    <rect y="88" width="200" height="32" fill="#e8cd9a"/>
    <circle cx="34" cy="28" r="16" fill="#e3a72e"/>
    <polygon points="140,100 140,60 176,100" fill="#c1440e"/>
    <rect x="138" y="98" width="4" height="22" fill="#8f330a"/>
    <path d="M60,100 q10,-16 20,0" fill="none" stroke="#ffffff" stroke-width="3"/>
    <path d="M90,106 q10,-16 20,0" fill="none" stroke="#ffffff" stroke-width="3"/>
  `,
  marche: `
    <rect width="200" height="120" fill="#faf6f1"/>
    <polygon points="20,50 50,50 35,26" fill="#c1440e"/>
    <rect x="24" y="50" width="22" height="40" fill="#ffffff" stroke="#e8e1d8"/>
    <polygon points="80,50 110,50 95,22" fill="#1f6f78"/>
    <rect x="84" y="50" width="22" height="44" fill="#ffffff" stroke="#e8e1d8"/>
    <polygon points="140,50 170,50 155,26" fill="#e3a72e"/>
    <rect x="144" y="50" width="22" height="40" fill="#ffffff" stroke="#e8e1d8"/>
    <circle cx="35" cy="98" r="7" fill="#e3a72e"/>
    <circle cx="95" cy="102" r="7" fill="#c1440e"/>
    <circle cx="155" cy="98" r="7" fill="#1f6f78"/>
  `,
  chateau: `
    <rect width="200" height="120" fill="#2c2854"/>
    <circle cx="30" cy="20" r="2" fill="#ffffff"/>
    <circle cx="60" cy="14" r="1.6" fill="#ffffff"/>
    <circle cx="150" cy="18" r="2" fill="#ffffff"/>
    <circle cx="170" cy="30" r="1.4" fill="#ffffff"/>
    <rect x="60" y="52" width="80" height="60" fill="#1c1b1a"/>
    <rect x="50" y="40" width="20" height="72" fill="#1c1b1a"/>
    <rect x="130" y="40" width="20" height="72" fill="#1c1b1a"/>
    <polygon points="50,40 60,26 70,40" fill="#1c1b1a"/>
    <polygon points="130,40 140,26 150,40" fill="#1c1b1a"/>
    <rect x="92" y="72" width="16" height="24" fill="#e3a72e"/>
    <rect x="66" y="66" width="10" height="10" fill="#e3a72e"/>
    <rect x="124" y="66" width="10" height="10" fill="#e3a72e"/>
  `,
  musique: `
    <rect width="200" height="120" fill="#8f330a"/>
    <polygon points="0,0 200,0 200,60 0,120" fill="#c1440e"/>
    <ellipse cx="100" cy="112" rx="90" ry="10" fill="#1c1b1a" opacity="0.35"/>
    <line x1="150" y1="30" x2="150" y2="86" stroke="#ffffff" stroke-width="3"/>
    <circle cx="146" cy="90" r="8" fill="#ffffff"/>
    <text x="36" y="58" font-size="36" fill="#ffffff">♪</text>
    <text x="68" y="84" font-size="28" fill="#f2c869">♫</text>
      `,
      bar: `
    <rect width="200" height="120" fill="#2b1d14"/>
    <rect y="70" width="200" height="50" fill="#4a2f1c"/>
    <rect y="66" width="200" height="6" fill="#6b4226"/>
    <rect x="20" y="20" width="10" height="42" fill="#7a1f1f"/>
    <rect x="40" y="14" width="10" height="48" fill="#3a5f3a"/>
    <rect x="60" y="24" width="10" height="38" fill="#8a6d1f"/>
    <path d="M138 38 L162 38 L152 56 L148 56 Z" fill="#e8c07d"/>
    <line x1="150" y1="56" x2="150" y2="64" stroke="#e8c07d" stroke-width="3"/>
    <line x1="142" y1="64" x2="158" y2="64" stroke="#e8c07d" stroke-width="3"/>
    <text x="30" y="102" font-size="30" fill="#f2c869">🍸</text>
  `,
  festival: `
    <rect width="200" height="120" fill="#faf0df"/>
    <line x1="0" y1="18" x2="200" y2="18" stroke="#8f330a" stroke-width="2"/>
    <polygon points="10,18 26,18 18,40" fill="#c1440e"/>
    <polygon points="34,18 50,18 42,40" fill="#1f6f78"/>
    <polygon points="58,18 74,18 66,40" fill="#e3a72e"/>
    <polygon points="82,18 98,18 90,40" fill="#c1440e"/>
    <polygon points="106,18 122,18 114,40" fill="#1f6f78"/>
    <polygon points="130,18 146,18 138,40" fill="#e3a72e"/>
    <polygon points="154,18 170,18 162,40" fill="#c1440e"/>
    <polygon points="178,18 194,18 186,40" fill="#1f6f78"/>
    <rect x="70" y="70" width="60" height="42" fill="#1c1b1a"/>
    <polygon points="70,70 100,50 130,70" fill="#1c1b1a"/>
    <circle cx="100" cy="94" r="10" fill="#e3a72e"/>
  `,
  expo: `
    <rect width="200" height="120" fill="#f3ece1"/>
    <rect x="46" y="20" width="108" height="72" fill="#ffffff" stroke="#1c1b1a" stroke-width="4"/>
    <rect x="58" y="32" width="20" height="20" fill="#c1440e"/>
    <rect x="82" y="32" width="20" height="20" fill="#e3a72e"/>
    <rect x="106" y="32" width="20" height="20" fill="#1f6f78"/>
    <rect x="58" y="56" width="20" height="20" fill="#1f6f78"/>
    <rect x="82" y="56" width="20" height="20" fill="#c1440e"/>
    <rect x="106" y="56" width="20" height="20" fill="#e3a72e"/>
    <line x1="70" y1="92" x2="55" y2="112" stroke="#1c1b1a" stroke-width="3"/>
    <line x1="130" y1="92" x2="145" y2="112" stroke="#1c1b1a" stroke-width="3"/>
    <line x1="60" y1="112" x2="140" y2="112" stroke="#1c1b1a" stroke-width="3"/>
  `,
  village: `
    <rect width="200" height="120" fill="#d7e6e2"/>
    <rect y="96" width="200" height="24" fill="#cdbd9d"/>
    <rect x="20" y="66" width="34" height="30" fill="#faf6f1" stroke="#e8e1d8"/>
    <polygon points="16,66 37,48 58,66" fill="#c1440e"/>
    <rect x="80" y="56" width="38" height="40" fill="#f2e7d5" stroke="#e8e1d8"/>
    <polygon points="75,56 99,36 123,56" fill="#8f330a"/>
    <rect x="146" y="70" width="32" height="26" fill="#faf6f1" stroke="#e8e1d8"/>
    <polygon points="142,70 162,52 182,70" fill="#e3a72e"/>
    <ellipse cx="68" cy="70" rx="5" ry="26" fill="#4f6e42"/>
    <rect x="66" y="94" width="4" height="10" fill="#5c4632"/>
    <ellipse cx="134" cy="76" rx="4" ry="20" fill="#6b8f5a"/>
    <rect x="132" y="94" width="4" height="8" fill="#5c4632"/>
  `,
  cinema: `
    <rect width="200" height="120" fill="#181433"/>
    <circle cx="24" cy="18" r="1.6" fill="#ffffff"/>
    <circle cx="50" cy="10" r="1.2" fill="#ffffff"/>
    <circle cx="170" cy="16" r="1.6" fill="#ffffff"/>
    <circle cx="184" cy="34" r="1.2" fill="#ffffff"/>
    <circle cx="100" cy="8" r="1.2" fill="#ffffff"/>
    <rect x="40" y="20" width="120" height="66" rx="4" fill="#faf6f1"/>
    <rect x="46" y="26" width="108" height="54" fill="#e3a72e" opacity="0.25"/>
    <polygon points="90,42 90,64 112,53" fill="#8f330a"/>
    <ellipse cx="20" cy="112" rx="16" ry="8" fill="#232049"/>
    <ellipse cx="180" cy="112" rx="16" ry="8" fill="#232049"/>
  `,
  sport: `
    <rect width="200" height="120" fill="#bfe0e6"/>
    <rect y="70" width="200" height="50" fill="#2f8a90"/>
    <circle cx="166" cy="22" r="13" fill="#f2c869"/>
    <polygon points="90,70 90,24 130,70" fill="#ffffff"/>
    <polygon points="90,70 70,70 90,40" fill="#e3a72e"/>
    <rect x="86" y="66" width="10" height="16" fill="#c1440e"/>
    <line x1="30" y1="80" x2="50" y2="80" stroke="#ffffff" stroke-width="3" opacity="0.7"/>
    <line x1="26" y1="90" x2="52" y2="90" stroke="#ffffff" stroke-width="3" opacity="0.5"/>
    <polygon points="164,50 180,54 164,58" fill="#1c1b1a"/>
    <line x1="164" y1="50" x2="164" y2="66" stroke="#1c1b1a" stroke-width="2"/>
  `,
  nature: `
    <rect width="200" height="120" fill="#cfe6ea"/>
    <circle cx="166" cy="24" r="14" fill="#f2c869"/>
    <path d="M0,80 Q40,55 80,78 T200,70 V120 H0 Z" fill="#6b8f5a"/>
    <path d="M0,96 Q50,78 100,96 T200,90 V120 H0 Z" fill="#4f6e42"/>
    <ellipse cx="40" cy="70" rx="4" ry="18" fill="#3d5c33"/>
    <rect x="38" y="86" width="4" height="8" fill="#5c4632"/>
    <path d="M60,120 C70,100 90,100 100,120" fill="none" stroke="#e8cd9a" stroke-width="4"/>
  `,
};
 
function sceneSVG(key){
  const inner = SCENES[key] || SCENES.village;
  return `<svg viewBox="0 0 200 120" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
}
 
// ---- illustrations des lieux emblématiques (tags de la fiche ville) ----
const LANDMARK_SCENES = {
  "cours-mirabeau": `
    <rect width="200" height="120" fill="#cfe6ea"/>
    <rect y="86" width="200" height="34" fill="#d8cdb8"/>
    <rect x="0" y="80" width="200" height="6" fill="#c8bb9e"/>
    <circle cx="30" cy="46" r="16" fill="#6b8f5a"/><rect x="27" y="60" width="6" height="26" fill="#5c4632"/>
    <circle cx="70" cy="40" r="18" fill="#7fa36b"/><rect x="66" y="56" width="7" height="30" fill="#5c4632"/>
    <circle cx="130" cy="40" r="18" fill="#7fa36b"/><rect x="126" y="56" width="7" height="30" fill="#5c4632"/>
    <circle cx="170" cy="46" r="16" fill="#6b8f5a"/><rect x="167" y="60" width="6" height="26" fill="#5c4632"/>
    <circle cx="100" cy="96" r="14" fill="#bcdce0"/>
    <rect x="94" y="92" width="12" height="14" fill="#8fa9ab"/>
    <circle cx="100" cy="86" r="4" fill="#e3a72e"/>
  `,
  "quartier-mazarin": `
    <rect width="200" height="120" fill="#f3ece1"/>
    <rect y="90" width="200" height="30" fill="#d8cdb8"/>
    <rect x="20" y="36" width="50" height="54" fill="#f2e3c9" stroke="#c8bb9e"/>
    <rect x="80" y="26" width="46" height="64" fill="#e9d3ae" stroke="#c8bb9e"/>
    <rect x="136" y="40" width="44" height="50" fill="#f2e3c9" stroke="#c8bb9e"/>
    <rect x="30" y="50" width="10" height="14" fill="#1f6f78"/><rect x="50" y="50" width="10" height="14" fill="#1f6f78"/>
    <rect x="92" y="42" width="10" height="14" fill="#c1440e"/><rect x="110" y="42" width="10" height="14" fill="#c1440e"/>
    <rect x="148" y="54" width="10" height="14" fill="#1f6f78"/><rect x="164" y="54" width="10" height="14" fill="#1f6f78"/>
    <rect x="95" y="70" width="16" height="20" fill="#8f330a"/>
  `,
  "ville-cezanne": `
    <rect width="200" height="120" fill="#f3ece1"/>
    <polygon points="60,110 100,20 140,110" fill="none" stroke="#5c4632" stroke-width="4"/>
    <rect x="66" y="34" width="68" height="56" fill="#ffffff" stroke="#1c1b1a" stroke-width="3"/>
    <polygon points="66,74 90,50 110,68 134,44 134,90 66,90" fill="#7fa36b"/>
    <polygon points="90,50 100,34 112,50" fill="#8a6a8f"/>
    <circle cx="120" cy="46" r="6" fill="#f2c869"/>
    <line x1="100" y1="110" x2="100" y2="90" stroke="#5c4632" stroke-width="3"/>
  `,
  "ville-universitaire": `
    <rect width="200" height="120" fill="#faf6f1"/>
    <rect x="70" y="70" width="60" height="14" fill="#c1440e"/>
    <rect x="66" y="86" width="68" height="12" fill="#1f6f78"/>
    <rect x="74" y="100" width="52" height="10" fill="#e3a72e"/>
    <polygon points="60,54 140,54 100,34" fill="#1c1b1a"/>
    <rect x="96" y="54" width="8" height="8" fill="#1c1b1a"/>
    <line x1="140" y1="54" x2="150" y2="70" stroke="#1c1b1a" stroke-width="2"/>
    <circle cx="150" cy="72" r="3" fill="#e3a72e"/>
  `,
  "le-port": `
    <rect width="200" height="120" fill="#bfe0e6"/>
    <rect y="70" width="200" height="50" fill="#2f8a90"/>
    <circle cx="170" cy="24" r="14" fill="#f2c869"/>
    <polygon points="30,70 30,34 58,70" fill="#ffffff"/>
    <rect x="24" y="62" width="38" height="16" rx="2" fill="#c1440e"/>
    <line x1="30" y1="70" x2="30" y2="30" stroke="#8f330a" stroke-width="2"/>
    <polygon points="90,70 90,42 114,70" fill="#ffffff"/>
    <rect x="84" y="64" width="32" height="14" rx="2" fill="#1f6f78"/>
    <line x1="90" y1="70" x2="90" y2="38" stroke="#17545a" stroke-width="2"/>
    <polygon points="150,70 150,48 170,70" fill="#ffffff"/>
    <rect x="145" y="64" width="26" height="12" rx="2" fill="#e3a72e"/>
    <line x1="150" y1="70" x2="150" y2="44" stroke="#a9791c" stroke-width="2"/>
  `,
  "la-citadelle": `
    <rect width="200" height="120" fill="#cfe6ea"/>
    <circle cx="160" cy="22" r="14" fill="#f2c869"/>
    <path d="M0,90 Q60,60 120,86 T200,80 V120 H0 Z" fill="#8a7a5c"/>
    <rect x="80" y="46" width="56" height="46" fill="#c9b58f"/>
    <rect x="70" y="34" width="16" height="58" fill="#c9b58f"/>
    <rect x="130" y="34" width="16" height="58" fill="#c9b58f"/>
    <polygon points="70,34 78,22 86,34" fill="#8a7a5c"/>
    <polygon points="130,34 138,22 146,34" fill="#8a7a5c"/>
    <rect x="76" y="26" width="4" height="8" fill="#8a7a5c"/>
    <rect x="136" y="26" width="4" height="8" fill="#8a7a5c"/>
    <rect x="100" y="66" width="14" height="22" fill="#5c4632"/>
  `,
  "plage-pampelonne": `
    <rect width="200" height="120" fill="#fbe9c9"/>
    <rect y="60" width="200" height="26" fill="#5db3a0"/>
    <rect y="86" width="200" height="34" fill="#e8cd9a"/>
    <circle cx="166" cy="26" r="15" fill="#e3a72e"/>
    <polygon points="30,92 30,64 46,92" fill="#c1440e"/>
    <rect x="24" y="92" width="16" height="6" fill="#8f330a"/>
    <polygon points="76,96 76,68 92,96" fill="#1f6f78"/>
    <rect x="70" y="96" width="16" height="6" fill="#17545a"/>
    <polygon points="122,92 122,64 138,92" fill="#e3a72e"/>
    <rect x="116" y="92" width="16" height="6" fill="#a9791c"/>
    <rect x="26" y="98" width="20" height="6" rx="3" fill="#faf6f1"/>
    <rect x="72" y="102" width="20" height="6" rx="3" fill="#faf6f1"/>
  `,
  "village-pecheurs": `
    <rect width="200" height="120" fill="#cfe6ea"/>
    <rect y="80" width="200" height="40" fill="#2f8a90"/>
    <rect x="20" y="46" width="30" height="34" fill="#e3a72e"/>
    <rect x="52" y="40" width="30" height="40" fill="#c1440e"/>
    <rect x="84" y="50" width="30" height="30" fill="#f2e3c9"/>
    <rect x="116" y="42" width="30" height="38" fill="#1f6f78"/>
    <rect x="30" y="58" width="8" height="10" fill="#ffffff"/>
    <rect x="62" y="52" width="8" height="10" fill="#ffffff"/>
    <rect x="94" y="60" width="8" height="10" fill="#ffffff"/>
    <rect x="126" y="54" width="8" height="10" fill="#ffffff"/>
    <polygon points="160,96 160,80 180,96" fill="#ffffff"/>
    <rect x="156" y="90" width="30" height="10" rx="2" fill="#8f330a"/>
  `,
  "cap-camarat": `
    <rect width="200" height="120" fill="#bfe0e6"/>
    <rect y="82" width="200" height="38" fill="#2f8a90"/>
    <polygon points="60,82 130,82 150,40 90,20 70,40" fill="#8a7a5c"/>
    <rect x="94" y="16" width="14" height="40" fill="#ffffff" stroke="#c1440e" stroke-width="3"/>
    <polygon points="94,16 101,4 108,16" fill="#c1440e"/>
    <circle cx="101" cy="12" r="3" fill="#f2c869"/>
    <circle cx="170" cy="24" r="12" fill="#f2c869"/>
  `,
  "theatre-verdure": `
    <rect width="200" height="120" fill="#2c2854"/>
    <circle cx="160" cy="20" r="10" fill="#f2c869"/>
    <path d="M20,110 Q100,70 180,110 Z" fill="#3d5c33"/>
    <path d="M32,104 Q100,76 168,104 Z" fill="#4f6e42"/>
    <path d="M44,98 Q100,80 156,98 Z" fill="#6b8f5a"/>
    <rect x="90" y="70" width="20" height="18" fill="#1c1b1a"/>
    <circle cx="100" cy="66" r="10" fill="#e3a72e" opacity="0.6"/>
  `,
  "vignobles-aoc": `
    <rect width="200" height="120" fill="#fbe9c9"/>
    <circle cx="166" cy="24" r="15" fill="#e3a72e"/>
    <path d="M0,60 L200,50 V120 H0 Z" fill="#c9a24a"/>
    <line x1="10" y1="70" x2="60" y2="66" stroke="#6b8f5a" stroke-width="4"/>
    <line x1="10" y1="82" x2="70" y2="78" stroke="#6b8f5a" stroke-width="4"/>
    <line x1="10" y1="94" x2="80" y2="90" stroke="#6b8f5a" stroke-width="4"/>
    <line x1="90" y1="64" x2="150" y2="60" stroke="#6b8f5a" stroke-width="4"/>
    <line x1="100" y1="76" x2="160" y2="72" stroke="#6b8f5a" stroke-width="4"/>
    <line x1="110" y1="88" x2="170" y2="84" stroke="#6b8f5a" stroke-width="4"/>
    <circle cx="40" cy="66" r="3" fill="#5c2a5c"/><circle cx="46" cy="66" r="3" fill="#5c2a5c"/>
    <circle cx="120" cy="60" r="3" fill="#5c2a5c"/><circle cx="126" cy="60" r="3" fill="#5c2a5c"/>
  `,
  "tour-carree": `
    <rect width="200" height="120" fill="#bfe0e6"/>
    <rect y="82" width="200" height="38" fill="#2f8a90"/>
    <rect x="80" y="30" width="40" height="60" fill="#e9d3ae" stroke="#8a7a5c" stroke-width="2"/>
    <rect x="76" y="20" width="48" height="12" fill="#8a7a5c"/>
    <rect x="92" y="44" width="10" height="14" fill="#1c1b1a"/>
    <rect x="108" y="44" width="10" height="14" fill="#1c1b1a"/>
    <rect x="92" y="66" width="10" height="14" fill="#1c1b1a"/>
    <rect x="108" y="66" width="10" height="14" fill="#1c1b1a"/>
    <circle cx="160" cy="26" r="12" fill="#f2c869"/>
  `,
  "vieux-village": `
    <rect width="200" height="120" fill="#d7e6e2"/>
    <rect y="96" width="200" height="24" fill="#cdbd9d"/>
    <rect x="20" y="66" width="34" height="30" fill="#faf6f1" stroke="#e8e1d8"/>
    <polygon points="16,66 37,48 58,66" fill="#c1440e"/>
    <rect x="80" y="56" width="38" height="40" fill="#f2e7d5" stroke="#e8e1d8"/>
    <polygon points="75,56 99,36 123,56" fill="#8f330a"/>
    <rect x="146" y="70" width="32" height="26" fill="#faf6f1" stroke="#e8e1d8"/>
    <polygon points="142,70 162,52 182,70" fill="#e3a72e"/>
    <ellipse cx="68" cy="70" rx="5" ry="26" fill="#4f6e42"/>
    <rect x="66" y="94" width="4" height="10" fill="#5c4632"/>
  `,
  "plage-nartelle": `
    <rect width="200" height="120" fill="#fbe9c9"/>
    <rect y="58" width="200" height="30" fill="#5db3a0"/>
    <rect y="88" width="200" height="32" fill="#e8cd9a"/>
    <circle cx="34" cy="28" r="16" fill="#e3a72e"/>
    <polygon points="150,100 150,64 182,100" fill="#1f6f78"/>
    <rect x="148" y="98" width="4" height="20" fill="#17545a"/>
    <rect x="30" y="100" width="20" height="6" rx="3" fill="#faf6f1"/>
    <rect x="70" y="104" width="20" height="6" rx="3" fill="#faf6f1"/>
  `,
  "theatre-mer": `
    <rect width="200" height="120" fill="#bfe0e6"/>
    <rect y="70" width="200" height="50" fill="#2f8a90"/>
    <circle cx="160" cy="22" r="13" fill="#f2c869"/>
    <path d="M20,116 Q100,86 180,116 Z" fill="#8a7a5c"/>
    <path d="M32,110 Q100,90 168,110 Z" fill="#a8926e"/>
    <rect x="88" y="80" width="24" height="20" fill="#1c1b1a"/>
    <circle cx="100" cy="76" r="9" fill="#e3a72e" opacity="0.6"/>
  `,
  "plage-gigaro": `
    <rect width="200" height="120" fill="#fbe9c9"/>
    <rect y="66" width="200" height="24" fill="#5db3a0"/>
    <rect y="90" width="200" height="30" fill="#e8cd9a"/>
    <circle cx="166" cy="26" r="15" fill="#e3a72e"/>
    <path d="M0,90 Q30,78 60,90 T120,90 T200,86 V120 H0 Z" fill="#d9bd85"/>
    <ellipse cx="40" cy="82" rx="3" ry="14" fill="#6b8f5a"/>
    <ellipse cx="48" cy="86" rx="3" ry="10" fill="#6b8f5a"/>
    <ellipse cx="60" cy="84" rx="3" ry="12" fill="#6b8f5a"/>
  `,
  "cap-lardier": `
    <rect width="200" height="120" fill="#cfe6ea"/>
    <circle cx="160" cy="22" r="13" fill="#f2c869"/>
    <rect y="70" width="200" height="50" fill="#2f8a90"/>
    <path d="M0,70 Q50,40 100,66 T200,55 V70 H0 Z" fill="#6b8f5a"/>
    <path d="M0,80 Q60,55 120,78 T200,68 V80 H0 Z" fill="#4f6e42"/>
    <path d="M40,120 C50,100 70,100 80,120" fill="none" stroke="#e8cd9a" stroke-width="4"/>
  `,
  "croix-constantin": `
    <rect width="200" height="120" fill="#cfe6ea"/>
    <circle cx="160" cy="22" r="13" fill="#f2c869"/>
    <path d="M0,90 Q60,66 120,88 T200,80 V120 H0 Z" fill="#8a9a72"/>
    <rect x="96" y="40" width="8" height="46" fill="#c9c2b4"/>
    <rect x="82" y="54" width="36" height="8" fill="#c9c2b4"/>
    <rect x="92" y="86" width="16" height="6" fill="#8a7a5c"/>
  `,
  "plage-debarquement": `
    <rect width="200" height="120" fill="#bfe0e6"/>
    <rect y="72" width="200" height="48" fill="#2f8a90"/>
    <rect y="96" width="200" height="24" fill="#e8cd9a"/>
    <circle cx="160" cy="22" r="13" fill="#f2c869"/>
    <rect x="94" y="76" width="10" height="26" fill="#8a7a5c"/>
    <rect x="82" y="70" width="34" height="8" fill="#c9c2b4"/>
  `,
  "cathedrale-saint-etienne": `
    <rect width="200" height="120" fill="#cfe6ea"/>
    <rect y="100" width="200" height="20" fill="#d8cdb8"/>
    <rect x="66" y="26" width="68" height="74" fill="#e9d3ae" stroke="#8a7a5c" stroke-width="2"/>
    <rect x="52" y="14" width="20" height="88" fill="#dcc7a0" stroke="#8a7a5c" stroke-width="2"/>
    <polygon points="52,14 62,0 72,14" fill="#8a7a5c"/>
    <rect x="128" y="30" width="18" height="72" fill="#dcc7a0" stroke="#8a7a5c" stroke-width="2"/>
    <circle cx="100" cy="48" r="13" fill="#1f6f78"/>
    <circle cx="100" cy="48" r="13" fill="none" stroke="#e3a72e" stroke-width="3"/>
    <polygon points="88,100 100,72 112,100" fill="#5c4632"/>
    <rect x="58" y="40" width="8" height="20" fill="#1c1b1a"/>
    <rect x="134" y="46" width="8" height="18" fill="#1c1b1a"/>
  `,
  "palais-synodal": `
    <rect width="200" height="120" fill="#f3ece1"/>
    <rect y="96" width="200" height="24" fill="#d8cdb8"/>
    <rect x="34" y="42" width="132" height="54" fill="#e9d3ae" stroke="#8a7a5c" stroke-width="2"/>
    <polygon points="26,42 100,14 174,42" fill="#7a6650"/>
    <rect x="48" y="58" width="14" height="30" fill="#1f6f78"/>
    <rect x="76" y="58" width="14" height="30" fill="#1f6f78"/>
    <rect x="110" y="58" width="14" height="30" fill="#1f6f78"/>
    <rect x="138" y="58" width="14" height="30" fill="#1f6f78"/>
    <polygon points="48,58 55,48 62,58" fill="#8a7a5c"/>
    <polygon points="76,58 83,48 90,58" fill="#8a7a5c"/>
    <polygon points="110,58 117,48 124,58" fill="#8a7a5c"/>
    <polygon points="138,58 145,48 152,58" fill="#8a7a5c"/>
    <rect x="92" y="76" width="16" height="20" fill="#5c4632"/>
  `,
  "basilique-saint-savinien": `
    <rect width="200" height="120" fill="#f3ece1"/>
    <rect y="96" width="200" height="24" fill="#d8cdb8"/>
    <rect x="54" y="52" width="92" height="44" fill="#e9d3ae" stroke="#8a7a5c" stroke-width="2"/>
    <rect x="84" y="14" width="24" height="82" fill="#dcc7a0" stroke="#8a7a5c" stroke-width="2"/>
    <polygon points="84,14 96,0 108,14" fill="#8a7a5c"/>
    <circle cx="70" cy="66" r="7" fill="#1f6f78"/>
    <circle cx="130" cy="66" r="7" fill="#1f6f78"/>
    <rect x="92" y="76" width="12" height="20" fill="#5c4632"/>
    <rect x="92" y="34" width="8" height="14" fill="#1c1b1a"/>
  `,
  "vestiges-gallo-romains": `
    <rect width="200" height="120" fill="#fbe9c9"/>
    <circle cx="164" cy="24" r="15" fill="#e3a72e"/>
    <rect y="92" width="200" height="28" fill="#c9b58f"/>
    <rect x="30" y="46" width="14" height="46" fill="#e2d2ae"/>
    <rect x="64" y="40" width="14" height="52" fill="#e2d2ae"/>
    <rect x="98" y="50" width="14" height="42" fill="#d9c69c"/>
    <rect x="132" y="38" width="14" height="54" fill="#e2d2ae"/>
    <path d="M30,46 Q37,34 44,46" fill="none" stroke="#c9b58f" stroke-width="4"/>
    <path d="M64,40 Q71,26 78,40" fill="none" stroke="#c9b58f" stroke-width="4"/>
    <path d="M132,38 Q139,24 146,38" fill="none" stroke="#c9b58f" stroke-width="4"/>
    <ellipse cx="100" cy="100" rx="70" ry="8" fill="#6b8f5a" opacity="0.5"/>
  `,
};
 
function landmarkSVG(key){
  const inner = LANDMARK_SCENES[key] || SCENES.village;
  return `<svg viewBox="0 0 200 120" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
}
 
// Fiche descriptive de chaque lieu emblématique cité dans les tags des fiches villes.
const LANDMARK_INFO = {
    "Château des Ducs de Savoie": {
    scene: "village",
    photo: "https://commons.wikimedia.org/wiki/Special:FilePath/Ch%C3%A2teau_des_Ducs_de_Savoie_-_Chamb%C3%A9ry.JPG",
    caption: "Résidence des comtes puis ducs de Savoie du XIIIᵉ au XVIᵉ siècle, aujourd'hui siège de la préfecture et du conseil départemental.",
  },
  "Vieille ville": {
    scene: "village",
    photo: "https://commons.wikimedia.org/wiki/Special:FilePath/Chamb%C3%A9ry_Rue_Croix_d%27or_1.JPG",
    caption: "Ruelles, traboules et façades colorées autour de la rue de Boigne et de la rue Croix-d'Or, cœur historique de Chambéry.",
  },
  "Fontaine des Éléphants": {
    scene: "village",
    photo: "https://commons.wikimedia.org/wiki/Special:FilePath/Fontaine_des_El%C3%A9phants_(Chamb%C3%A9ry).JPG",
    caption: "Édifiée en 1838 en l'honneur du général Benoît de Boigne, ses quatre éléphants sont surnommés affectueusement « les quatre sans culs ».",
  },
  "Les Halles": {
    scene: "marche",
    caption: "Marché couvert du centre-ville depuis le XIᵉ siècle : boucherie, fromagerie, maraîchers et fleuriste, du mardi au samedi.",
  },  "Cathédrale Notre-Dame de Rouen": {
    scene: "village",
    photo: "https://commons.wikimedia.org/wiki/Special:FilePath/Cath%C3%A9drale_de_Rouen.jpg",
    caption: "Chef-d'œuvre gothique immortalisé par Claude Monet dans sa célèbre série de tableaux peints sous différentes lumières.",
  },
  "Gros-Horloge": {
    scene: "village",
    photo: "https://commons.wikimedia.org/wiki/Special:FilePath/Rouen,_Gros-Horloge.jpg",
    caption: "Horloge astronomique du XIVᵉ siècle installée dans une arche Renaissance, l'un des symboles de Rouen.",
  },
  "Place du Vieux-Marché": {
    scene: "village",
    caption: "Sur cette place, Jeanne d'Arc fut brûlée vive en 1431. Aujourd'hui bordée de maisons à colombages et de restaurants.",
  },
  "Cathédrale Notre-Dame de Reims": {
    scene: "village",
    photo: "https://commons.wikimedia.org/wiki/Special:FilePath/Cath%C3%A9drale_Notre-Dame_de_Reims_(fa%C3%A7ade).jpg",
    caption: "Chef-d'œuvre gothique où furent sacrés 29 rois de France, classée au patrimoine mondial de l'UNESCO.",
  },
  "Palais du Tau": {
    scene: "village",
    photo: "https://commons.wikimedia.org/wiki/Special:FilePath/Palais_du_Tau_et_cath%C3%A9drale.jpg",
    caption: "Ancien palais des archevêques, il accueillait les cérémonies liées au sacre des rois juste à côté de la cathédrale.",
  },
  "Basilique Saint-Remi": {
    scene: "village",
    photo: "https://commons.wikimedia.org/wiki/Special:FilePath/Reims_SRemi1_tango7174.jpg",
    caption: "Abritant le tombeau de saint Remi, qui baptisa Clovis, cette basilique romane et gothique rivalise en taille avec la cathédrale.",
  },
  "Place de la Comédie": {
    scene: "village",
    caption: "Surnommée « l'Œuf » par les Montpelliérains, cette place du XVIIIᵉ siècle est le cœur battant de la ville, bordée de cafés.",
  },
  "Arc de Triomphe": {
    scene: "village",
    caption: "Édifié à la gloire de Louis XIV à la fin du XVIIᵉ siècle, il marque l'entrée de la promenade du Peyrou.",
  },
  "Promenade du Peyrou": {
    scene: "village",
    caption: "Vaste esplanade du XVIIIᵉ siècle offrant une vue dégagée sur les Cévennes, avec son château d'eau et son aqueduc.",
  },
    "Château d'Angers": {
    scene: "village",
    photo: "https://commons.wikimedia.org/wiki/Special:FilePath/Ch%C3%A2teau_d%27Angers%2C_South_view_20170611_1.jpg",
    caption: "Forteresse du XIIIᵉ siècle aux dix-sept tours, elle abrite la tenture de l'Apocalypse, chef-d'œuvre de la tapisserie médiévale.",
  },
  "Cathédrale Saint-Maurice": {
    scene: "village",
    caption: "Cathédrale gothique angevine du XIIᵉ siècle, célèbre pour ses vitraux et sa nef parmi les plus larges de France.",
  },
  "Place du Ralliement": {
    scene: "village",
    caption: "Place centrale d'Angers, bordée par le Grand Théâtre, cœur animé de la vie commerçante et culturelle de la ville.",
  },
  "Palais des Papes": {
    scene: "village",
    photo: "https://commons.wikimedia.org/wiki/Special:FilePath/Palais_des_Papes%2CAvignon.JPG",
    caption: "Plus grand palais gothique du monde, résidence des papes au XIVᵉ siècle, aujourd'hui classé au patrimoine mondial de l'UNESCO.",
  },
  "Pont Saint-Bénézet": {
    scene: "village",
    caption: "Le fameux « pont d'Avignon », construit au XIIᵉ siècle, dont il ne reste que 4 arches sur le Rhône.",
  },
  "Rocher des Doms": {
    scene: "nature",
    caption: "Jardin surplombant le Rhône, offrant une vue panoramique sur le pont Saint-Bénézet et les Alpilles.",
  },
  "Cathédrale Notre-Dame de Strasbourg": {
    scene: "village",
    photo: "https://commons.wikimedia.org/wiki/Special:FilePath/Strasbourg_Cathedral_Exterior_-_Diliff.jpg",
    caption: "Chef-d'œuvre gothique achevé en 1439, elle fut l'édifice le plus haut du monde pendant plus de deux siècles.",
  },
  "La Petite France": {
    scene: "village",
    caption: "Ancien quartier des tanneurs et meuniers, aux maisons à colombages et canaux, l'un des plus photographiés d'Europe.",
  },
  "Palais Rohan": {
    scene: "village",
    caption: "Résidence des princes-évêques de Strasbourg au XVIIIᵉ siècle, il abrite aujourd'hui trois musées.",
  },
  "Cours Mirabeau": {
    scene: "cours-mirabeau",
    caption: "La grande avenue plantée de platanes centenaires, ponctuée de fontaines, qui traverse le cœur d'Aix-en-Provence.",
  },
  "Quartier Mazarin": {
    scene: "quartier-mazarin",
    caption: "Le quartier historique aux hôtels particuliers du XVIIe siècle, juste au sud du Cours Mirabeau.",
  },
  "Ville de Cézanne": {
    scene: "ville-cezanne",
    caption: "Aix a vu naître et grandir Paul Cézanne, qui a peint la montagne Sainte-Victoire depuis les collines alentour.",
  },
  "Ville universitaire": {
    scene: "ville-universitaire",
    caption: "Près d'un habitant sur quatre est étudiant, avec une université fondée dès 1409.",
  },
  "Le Port": {
    scene: "le-port",
    caption: "Le port historique de Saint-Tropez, environ 800 places de mouillage face aux façades colorées du village.",
  },
  "La Citadelle": {
    scene: "la-citadelle",
    caption: "La forteresse du XVIIe siècle qui domine le village et offre un panorama sur tout le golfe de Saint-Tropez.",
  },
  "Plage de Pampelonne": {
    scene: "plage-pampelonne",
    caption: "Près de 5 km de sable fin entre Saint-Tropez et Ramatuelle, bordés de plages et de restaurants de plage.",
  },
  "Village de pêcheurs": {
    scene: "village-pecheurs",
    caption: "Les ruelles et façades colorées de l'ancien village de pêcheurs, aux origines bien antérieures au tourisme.",
  },
  "Cap Camarat": {
    scene: "cap-camarat",
    caption: "La pointe rocheuse et son phare, au bout du sentier du littoral, avec vue sur toute la presqu'île.",
  },
  "Théâtre de verdure": {
    scene: "theatre-verdure",
    caption: "L'amphithéâtre en plein air niché dans la pinède, scène du Festival de Ramatuelle depuis 1985.",
  },
  "Vignobles AOC": {
    scene: "vignobles-aoc",
    caption: "Les collines viticoles classées en appellation Côtes-de-Provence, qui entourent le village.",
  },
  "Tour Carrée": {
    scene: "tour-carree",
    caption: "La tour de défense du XVIe siècle sur le front de mer de Sainte-Maxime, aujourd'hui transformée en musée.",
  },
  "Vieux village": {
    scene: "vieux-village",
    caption: "Les ruelles et façades du cœur historique, hérité de l'époque où Sainte-Maxime vivait de la pêche.",
  },
  "Plage de la Nartelle": {
    scene: "plage-nartelle",
    caption: "Une des plages labellisées Pavillon bleu de Sainte-Maxime, appréciée pour ses sports nautiques.",
  },
  "Théâtre de la Mer": {
    scene: "theatre-mer",
    caption: "La scène en plein air face au golfe de Saint-Tropez, qui accueille concerts et grands événements l'été.",
  },
  "Plage de Gigaro": {
    scene: "plage-gigaro",
    caption: "Une plage sauvage et préservée de La Croix-Valmer, où vécut le peintre Abel Faivre.",
  },
  "Cap Lardier": {
    scene: "cap-lardier",
    caption: "Un espace naturel protégé à la pointe de la commune, entre pinède odorante et criques sauvages.",
  },
  "Croix de Constantin": {
    scene: "croix-constantin",
    caption: "Une croix de pierre érigée en 1893, sur le lieu où l'empereur Constantin aurait eu sa vision en 312.",
  },
  "Plage du Débarquement": {
    scene: "plage-debarquement",
    caption: "Une plage de La Croix-Valmer où ont débarqué les troupes alliées le 15 août 1944.",
  },
  "Cathédrale Saint-Étienne": {
    scene: "cathedrale-saint-etienne",
    caption: "Commencée en 1135, elle est considérée comme la première cathédrale gothique de France, avec ses deux tours inégales.",
  },
  "Palais Synodal": {
    scene: "palais-synodal",
    caption: "L'ancienne résidence des archevêques de Sens, aujourd'hui l'un des rares palais synodaux médiévaux conservés en France.",
  },
  "Basilique Saint-Savinien": {
    scene: "basilique-saint-savinien",
    caption: "Une des nombreuses églises historiques de Sens, témoin de son riche passé religieux.",
  },
  "Vestiges gallo-romains": {
    scene: "vestiges-gallo-romains",
    caption: "Sens fut la capitale gallo-romaine d'Agedincum : on trouve encore des vestiges de remparts, thermes et amphithéâtre.",
  },
  "Tour de l'Horloge": {
    scene: "village",
    photo: "https://upload.wikimedia.org/wikipedia/commons/thumb/e/e8/Draguignan-tour-horloge-hiver.jpg/960px-Draguignan-tour-horloge-hiver.jpg",
    caption: "Symbole culturel de la ville, cette tour du XVe siècle haute de 24 mètres domine la vieille ville et son théâtre de verdure.",
  },
  "Musée des Beaux-Arts": {
    scene: "expo",
    photo: "https://commons.wikimedia.org/wiki/Special:FilePath/Vue_salle_mus%C3%A9e_Draguignan.jpg",
    caption: "Installé dans l'ancien palais d'été de l'évêque de Fréjus, ce musée labellisé « Musée de France » présente des collections de peinture du XVIIe au XXe siècle.",
  },
  "Musée des Arts et Traditions Populaires": {
    scene: "expo",
    photo: "",
    caption: "Plus de 600 m² d'exposition consacrés à la vie quotidienne dracénoise des XIXe et XXe siècles, entre agriculture et artisanat.",
  },
  "Dolmen de la Pierre de la Fée": {
    scene: "nature",
    photo: "https://commons.wikimedia.org/wiki/Special:FilePath/Draguignan_Pierre_de_la_fee.JPG",
    caption: "Daté d'environ 2 500 av. J.-C., ce mégalithe de 60 tonnes est le plus ancien témoin d'occupation humaine à Draguignan, entouré de légendes de fées.",
  },
  "Vieux Village": {
    scene: "village",
    photo: "https://commons.wikimedia.org/wiki/Special:FilePath/Mougins_01_(cropped).jpg",
    caption: "Bâti en spirale autour de son sommet, le village médiéval de Mougins se découvre au fil de ruelles pavées, galeries d'art et fontaines anciennes.",
  },
  "Chapelle Notre-Dame-de-Vie": {
    scene: "village",
    photo: "https://commons.wikimedia.org/wiki/Special:FilePath/Chapelle_Notre-Dame-de-Vie_de_Mougins_-_Vue_d%27ensemble_1.jpg",
    caption: "Chapelle du XVIe siècle entourée de cyprès, tout près de la dernière demeure de Picasso — le lieu a aussi accueilli Chaplin, Cocteau et Churchill.",
  },
  "Musée FAMM": {
    scene: "expo",
    photo: "",
    caption: "Premier musée d'Europe entièrement consacré aux femmes artistes, avec une centaine d'œuvres de l'impressionnisme à l'art contemporain.",
  },
  "Porte Sarrazine": {
    scene: "village",
    photo: "https://commons.wikimedia.org/wiki/Special:FilePath/Mougins_-_Porte_Sarrazine_-1.JPG",
    caption: "Seul vestige des fortifications médiévales de Mougins, cette porte marque l'entrée historique du vieux village.",
  },
  "Miroir aux Oiseaux": {
    scene: "port",
    photo: "https://commons.wikimedia.org/wiki/Special:FilePath/Martigues_-_Miroir_aux_Oiseaux.jpg",
    caption: "Site classé depuis 1942, ce plan d'eau calme reflète les façades colorées des maisons de pêcheurs — un lieu qui a inspiré Corot, Ziem et Dufy.",
  },
  "Église Sainte-Marie-Madeleine": {
    scene: "village",
    photo: "https://commons.wikimedia.org/wiki/Special:FilePath/%C3%89glise_Sainte-Madeleine-de-l%27%C3%8Ele_1.JPG",
    caption: "Bâtie entre 1670 et 1688 dans le quartier de l'Île, cette église baroque surplombe le Miroir aux Oiseaux et fut longtemps surnommée « la Cathédrale » par les Martégaux.",
  },
  "Chapelle de l'Annonciade": {
    scene: "expo",
    photo: "https://commons.wikimedia.org/wiki/Special:FilePath/Martigues_20181020_23.jpg",
    caption: "Chapelle baroque du XVIIe siècle bâtie pour la confrérie des pénitents blancs, restaurée pendant 22 ans et couverte de fresques en trompe-l'œil.",
  },
   "Fort de Bouc": {
    scene: "chateau",
    photo: "https://commons.wikimedia.org/wiki/Special:FilePath/Fort_de_Bouc_in_Martigues,_France.jpg",
    caption: "Construit au XIIIe siècle pour garder l'entrée du chenal de Caronte, ce fort surmonté d'un phare a longtemps protégé Martigues des attaques maritimes.",
  },
  "Tour Eiffel": {
    scene: "village",
    photo: "https://commons.wikimedia.org/wiki/Special:FilePath/Eiffel_Tower_in_2022_02.jpg",
    caption: "Construite par Gustave Eiffel pour l'Exposition universelle de 1889, la tour est devenue le symbole le plus reconnaissable de Paris et de la France.",
  },
  "Arc de Triomphe": {
    scene: "chateau",
    photo: "https://commons.wikimedia.org/wiki/Special:FilePath/Paris_Arc_de_Triomphe.jpg",
    caption: "Commandé par Napoléon en 1806 pour célébrer ses victoires, l'arc abrite depuis 1921 la tombe du Soldat inconnu et sa flamme éternelle.",
  },
  "Notre-Dame de Paris": {
    scene: "cathedrale-saint-etienne",
    photo: "https://commons.wikimedia.org/wiki/Special:FilePath/Facade_of_Notre-Dame_de_Paris.jpg",
    caption: "Chef-d'œuvre gothique commencé en 1163 sur l'Île de la Cité, ravagée par un incendie en 2019 et rouverte au public fin 2024 après restauration.",
  },
  "Musée du Louvre": {
    scene: "expo",
    photo: "https://commons.wikimedia.org/wiki/Special:FilePath/Louvre_Museum_Wikimedia_Commons.jpg",
    caption: "Ancien palais royal devenu le musée le plus visité au monde, abritant entre autres La Joconde et la Vénus de Milo.",
  },
  "Notre-Dame de la Garde": {
    scene: "village",
    photo: "https://commons.wikimedia.org/wiki/Special:FilePath/1027_Basilique_Notre-Dame-de-la-Garde_in_Marseille_at_sunset_Photo_by_Giles_Laurent.jpg",
    caption: "Surnommée « la Bonne Mère », cette basilique du XIXe siècle domine la ville à 154 mètres d'altitude et veille sur les marins depuis sa statue dorée.",
  },
  "Vieux-Port": {
    scene: "port",
    photo: "https://commons.wikimedia.org/wiki/Special:FilePath/Vieux-Port_de_Marseille,_France.jpg",
    caption: "Le port historique de Marseille depuis sa fondation il y a environ 2 600 ans, aujourd'hui bordé de terrasses et de bateaux de pêche traditionnels.",
  },
  "MuCEM": {
    scene: "expo",
    photo: "https://commons.wikimedia.org/wiki/Special:FilePath/Mucem_Marseille_02.jpg",
    caption: "Le Musée des Civilisations de l'Europe et de la Méditerranée, ouvert en 2013, est devenu le symbole architectural du renouveau du front de mer marseillais.",
  },
  "Calanques": {
    scene: "nature",
    photo: "https://commons.wikimedia.org/wiki/Special:FilePath/Calanques_de_Marseille_20120922_90.jpg",
    caption: "Ces criques aux falaises calcaires et eaux turquoise s'étendent entre Marseille et Cassis, classées en parc national depuis 2012.",
  },
    "Centre Pompidou-Metz": {
    scene: "expo",
    photo: "https://commons.wikimedia.org/wiki/Special:FilePath/Centre_Pompidou-Metz_02.jpg",
    caption: "Antenne messine du musée parisien, sa toiture ondulante en forme de chapeau chinois abrite le plus grand espace d'exposition temporaire hors Paris.",
  },
  "Cathédrale Saint-Étienne": {
    scene: "village",
    caption: "Surnommée « la Lanterne du Bon Dieu » pour l'immensité de ses vitraux, elle abrite des œuvres de Marc Chagall.",
  },
  "Place Saint-Louis": {
    scene: "village",
    caption: "Place médiévale bordée d'arcades gothiques et Renaissance, ancien cœur du quartier des marchands lombards.",
  },
  "Château de Caen": {
    scene: "village",
    photo: "https://commons.wikimedia.org/wiki/Special:FilePath/Fa%C3%A7ade_sud_du_ch%C3%A2teau_de_Caen.JPG",
    caption: "Fondé vers 1060 par Guillaume le Conquérant, ce château domine la ville depuis l'une des plus vastes enceintes fortifiées d'Europe.",
  },
  "Abbaye aux Hommes": {
    scene: "village",
    caption: "Fondée par Guillaume le Conquérant, qui y fut inhumé, cette abbaye romane abrite aujourd'hui l'hôtel de ville de Caen.",
  },
  "Mémorial de Caen": {
    scene: "expo",
    caption: "Musée pour la paix retraçant le XXᵉ siècle et la bataille de Normandie, installé sur un ancien poste de commandement allemand.",
  },
};
function openLandmark(tag){
  const info = LANDMARK_INFO[tag] || { scene: "village", caption: "" };
  const imgWrap = document.getElementById("landmark-modal-img");
  const photoUrl = info.photo || ("photo-" + info.scene + ".jpg");
  imgWrap.innerHTML = `<img src="${photoUrl}" alt="${tag}">`;
  imgWrap.querySelector("img").onerror = function(){
    imgWrap.innerHTML = landmarkSVG(info.scene);
  };
  document.getElementById("landmark-modal-title").textContent = tag;
  document.getElementById("landmark-modal-caption").textContent = info.caption;
  document.getElementById("landmark-modal").classList.remove("hidden");
}
 
function closeLandmark(){
  document.getElementById("landmark-modal").classList.add("hidden");
}
 
// ---- souvenirs photo par ville (stockage local à l'appareil, via IndexedDB) ----
const PHOTOS_DB_NAME = "wh_photos_db";
const PHOTOS_STORE = "photos";
let photosCurrentCity = null;
 
function openPhotosDB(){
  return new Promise((resolve, reject) => {
    if (!window.indexedDB){ reject(new Error("IndexedDB indisponible")); return; }
    const req = indexedDB.open(PHOTOS_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(PHOTOS_STORE)){
        const store = db.createObjectStore(PHOTOS_STORE, { keyPath: "id", autoIncrement: true });
        store.createIndex("city", "city", { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
 
async function addPhoto(city, dataUrl){
  const db = await openPhotosDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PHOTOS_STORE, "readwrite");
    tx.objectStore(PHOTOS_STORE).add({ city, dataUrl, ts: Date.now() });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
 
async function getPhotosForCity(city){
  const db = await openPhotosDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PHOTOS_STORE, "readonly");
    const req = tx.objectStore(PHOTOS_STORE).index("city").getAll(city);
    req.onsuccess = () => resolve(req.result.sort((a, b) => b.ts - a.ts));
    req.onerror = () => reject(req.error);
  });
}
 
async function deletePhotoById(id){
  const db = await openPhotosDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PHOTOS_STORE, "readwrite");
    tx.objectStore(PHOTOS_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
 
// Redimensionne et compresse une photo côté navigateur avant stockage, pour que le téléphone
// puisse en garder un maximum sans ralentir l'appli.
function resizePhoto(file, maxDim, quality){
  maxDim = maxDim || 1000;
  quality = quality || 0.75;
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let width = img.width, height = img.height;
        if (width > maxDim || height > maxDim){
          if (width > height){ height = Math.round(height * maxDim / width); width = maxDim; }
          else { width = Math.round(width * maxDim / height); height = maxDim; }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width; canvas.height = height;
        canvas.getContext("2d").drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = () => reject(new Error("Image illisible"));
      img.src = reader.result;
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
 
async function openPhotosView(city){
  photosCurrentCity = city;
  document.getElementById("photos-title").textContent = t("📸 Mes photos") + " — " + CITIES[city].name;
  showView("photos");
  await renderPhotosGrid(city);
}
 
async function renderPhotosGrid(city){
  const grid = document.getElementById("photos-grid");
  const empty = document.getElementById("photos-empty");
  let photos = [];
  try { photos = await getPhotosForCity(city); }
  catch(e){ photos = []; }
 
  if (photos.length === 0){
    grid.innerHTML = "";
    empty.classList.remove("hidden");
  } else {
    empty.classList.add("hidden");
    grid.innerHTML = photos.map(p => `<button type="button" class="photo-thumb" data-id="${p.id}"><img src="${p.dataUrl}" alt=""></button>`).join("");
    grid.querySelectorAll(".photo-thumb").forEach(btn => {
      btn.onclick = () => openLightbox(Number(btn.dataset.id), btn.querySelector("img").src);
    });
  }
}
 
function openLightbox(id, src){
  document.getElementById("lightbox-img").src = src;
  document.getElementById("photo-lightbox").dataset.photoId = id;
  document.getElementById("photo-lightbox").classList.remove("hidden");
}
 
function closeLightbox(){
  document.getElementById("photo-lightbox").classList.add("hidden");
}
 
// Informations pratiques sur les villes pilotes (sources : offices de tourisme, INSEE,
// Wikipédia — chiffres 2022-2023, reformulés).
const CITY_INFO = {
  aix: {
    population: "147 933 habitants (2022)",
    desc: "Fondée en 122 av. J.-C. par le consul romain Sextius sous le nom d'Aquae Sextiae, autour de ses sources thermales. Surnommée « la ville aux cent fontaines », c'est aujourd'hui la ville natale du peintre Paul Cézanne et une grande ville universitaire de Provence.",
    tags: ["Cours Mirabeau", "Quartier Mazarin", "Ville de Cézanne", "Ville universitaire"],
    facts: [
      { ico: "🎓", text: "Ville universitaire depuis 1409 — près d'un habitant sur quatre est étudiant." },
      { ico: "🎭", text: "Festival international d'art lyrique chaque été depuis 1948." },
      { ico: "⛲", text: "Plus de 40 fontaines disséminées dans le centre historique." },
    ],
  },
  st: {
    population: "3 582 habitants (2023)",
    desc: "Ancien village de pêcheurs devenu station internationale à partir de la fin des années 1950, popularisé notamment par le cinéma. Un tout petit village qui accueille pourtant des millions de visiteurs chaque année, entre son port et ses plages.",
    tags: ["Le Port", "La Citadelle", "Plage de Pampelonne", "Village de pêcheurs"],
    facts: [
      { ico: "⛵", text: "Le port historique compte environ 800 places de mouillage." },
      { ico: "🏖️", text: "La plage de Pampelonne s'étend sur près de 5 km au sud du village." },
      { ico: "🚩", text: "Premier port libéré lors du débarquement de Provence, le 15 août 1944." },
    ],
  },
  ram: {
    population: "1 889 habitants (2022)",
    desc: "Village perché à quelques kilomètres de Saint-Tropez, sur la presqu'île éponyme. Son terroir viticole (AOC Côtes-de-Provence) et la plage de Pampelonne, qui s'étend sur son littoral, en font une destination à la fois nature et festive, réputée aussi pour son festival de théâtre en plein air.",
    tags: ["Plage de Pampelonne", "Cap Camarat", "Théâtre de verdure", "Vignobles AOC"],
    facts: [
      { ico: "🏖️", text: "La majeure partie de la plage de Pampelonne se trouve sur la commune de Ramatuelle." },
      { ico: "🎭", text: "Le Festival de Ramatuelle, créé en 1985 par Jean-Claude Brialy, anime le théâtre de verdure chaque été." },
      { ico: "🍷", text: "Un terroir viticole classé en appellation Côtes-de-Provence." },
    ],
  },
  ste: {
    population: "14 118 habitants (2023)",
    desc: "Fondée vers l'an 1000 par les moines de Lérins, la station fait face au golfe de Saint-Tropez au pied du massif des Maures. Longtemps village de pêcheurs avant de se tourner vers le tourisme, elle a conservé son vieux village et sa tour du XVIe siècle tout en développant un long front de mer animé.",
    tags: ["Tour Carrée", "Vieux village", "Plage de la Nartelle", "Théâtre de la Mer"],
    facts: [
      { ico: "🗼", text: "La Tour Carrée, construite au XVIe siècle pour se défendre des attaques, abrite aujourd'hui un musée." },
      { ico: "🏖️", text: "Près de 10 km de littoral accessible, dont plusieurs plages labellisées Pavillon bleu." },
      { ico: "⛳", text: "Une dizaine de golfs à moins de 30 minutes, un secteur particulièrement prisé des golfeurs." },
    ],
  },
  lcv: {
    population: "3 855 habitants (2023)",
    desc: "Commune créée en 1934 entre Saint-Tropez et Cavalaire, à l'histoire liée à une légende : c'est ici que l'empereur Constantin aurait eu sa vision avant la bataille du pont Milvius. Ses plages, dont celle de Gigaro, ont aussi servi de site de débarquement allié en août 1944.",
    tags: ["Plage de Gigaro", "Cap Lardier", "Croix de Constantin", "Plage du Débarquement"],
    facts: [
      { ico: "✝️", text: "Une croix de pierre érigée en 1893 marque le lieu légendaire de la vision de l'empereur Constantin." },
      { ico: "🪖", text: "Ses plages ont servi de point de débarquement allié le 15 août 1944, lors du débarquement de Provence." },
      { ico: "🌿", text: "Le cap Lardier, espace naturel protégé, prolonge la commune jusqu'à la pointe de la presqu'île." },
    ],
  },
  sens: {
    population: "27 275 habitants (2022)",
    desc: "Née de l'ancienne cité gallo-romaine d'Agedincum, capitale du peuple gaulois des Sénons, Sens fut ensuite le siège d'un puissant archevêché ayant eu la primatie sur une grande partie de la France jusqu'au XVIIe siècle. Sa cathédrale, commencée en 1135, est considérée comme la première cathédrale gothique de France.",
    tags: ["Cathédrale Saint-Étienne", "Palais Synodal", "Basilique Saint-Savinien", "Vestiges gallo-romains"],
    facts: [
      { ico: "⛪", text: "La cathédrale Saint-Étienne, commencée en 1135, est considérée comme la première cathédrale gothique de France." },
      { ico: "🏛️", text: "Sens fut la capitale du peuple gaulois des Sénons, à l'origine de la cité gallo-romaine d'Agedincum." },
      { ico: "📜", text: "L'archevêché de Sens a longtemps eu la primatie sur une grande partie de la France, jusqu'au XVIIe siècle." },
    ],
  },
  drag: {
    population: "40 826 habitants (2023)",
    desc: "Sous-préfecture du Var et cœur de la Dracénie, la ville doit une partie de sa notoriété à son passé militaire ainsi qu'à son riche patrimoine culturel, entre musées, chapelle historique et hôtel départemental des expositions.",
    tags: ["Tour de l'Horloge", "Musée des Beaux-Arts", "Musée des Arts et Traditions Populaires", "Dolmen de la Pierre de la Fée"],
    facts: [
      { ico: "🖼️", text: "Le Musée des Beaux-Arts et le Musée des Arts et Traditions populaires font vivre le patrimoine culturel dracénois." },
      { ico: "🏛️", text: "L'Hôtel départemental des expositions du Var accueille de grandes expositions temporaires." },
      { ico: "🌿", text: "Ville-préfecture entourée de collines, porte d'entrée vers la Provence Verte et les gorges du Verdon." },
    ],
  },
   moug: {
    population: "19 782 habitants (2023)",
    desc: "Village médiéval perché des Alpes-Maritimes, entre Cannes et Grasse. Réputé pour sa gastronomie étoilée et son marché d'art, Mougins fut aussi le dernier lieu de résidence de Pablo Picasso, qui y vécut ses douze dernières années.",
    tags: ["Vieux Village", "Chapelle Notre-Dame-de-Vie", "Musée FAMM", "Porte Sarrazine"],
    facts: [
      { ico: "🎨", text: "Pablo Picasso a vécu ses douze dernières années à Mougins, jusqu'à sa mort en 1973." },
      { ico: "🍽️", text: "Un village réputé pour sa gastronomie, avec plusieurs tables étoilées au guide Michelin." },
      { ico: "🖼️", text: "Le Centre d'art de Mougins accueille des expositions temporaires toute l'année." },
    ],
  },
  mart: {
    population: "49 455 habitants (2023)",
    desc: "Quatrième ville des Bouches-du-Rhône, construite au bord de l'eau entre mer et étang de Berre, ce qui lui vaut le surnom de « Venise Provençale ». Ses canaux, son port et son quartier de l'Île en font une destination prisée sur la Côte Bleue.",
    tags: ["Miroir aux Oiseaux", "Église Sainte-Marie-Madeleine", "Chapelle de l'Annonciade", "Fort de Bouc"],
    facts: [
      { ico: "🚤", text: "Surnommée la « Venise Provençale » pour ses canaux traversant le quartier de l'Île." },
      { ico: "🏰", text: "Le Fort de Bouc, aussi appelé Fort Vauban, garde l'entrée du port depuis des siècles." },
           { ico: "🫒", text: "Un terroir oléicole réputé, avec plusieurs domaines producteurs d'huile d'olive autour de la ville." },
    ],
  },
  paris: {
    population: "2 103 778 habitants (2023)",
    desc: "Capitale de la France et quatrième ville de l'Union européenne, Paris rassemble musées, théâtres, salles de concert et une vie associative foisonnante. Ses événements sont ici récupérés depuis « Que Faire à Paris », l'agenda participatif officiel de la Ville de Paris.",
    tags: ["Tour Eiffel", "Arc de Triomphe", "Notre-Dame de Paris", "Musée du Louvre"],
    facts: [
      { ico: "🗼", text: "La ville la plus visitée au monde, avec des dizaines de millions de touristes chaque année." },
      { ico: "🎭", text: "Des milliers de lieux culturels : théâtres, salles de concert, musées, bibliothèques..." },
      { ico: "📖", text: "« Que Faire à Paris » est un agenda participatif : habitants et structures culturelles y publient eux-mêmes leurs événements." },
    ],
  },
  nantes: {
    population: "323 204 habitants (2023)",
    desc: "Ancienne capitale des ducs de Bretagne, Nantes est aujourd'hui la sixième ville de France. Ville d'art et d'histoire au bord de la Loire, elle est réputée pour ses Machines de l'île et sa scène culturelle très active.",
    tags: [],
    facts: [
      { ico: "🐘", text: "Les Machines de l'île, dont le célèbre Grand Éléphant, attirent des visiteurs du monde entier." },
      { ico: "🏰", text: "Le Château des ducs de Bretagne, au cœur de la ville, retrace l'histoire du duché." },
      { ico: "🎨", text: "Une scène culturelle et festive très dynamique, entre le Voyage à Nantes et de nombreux festivals." },
    ],
  },
  rennes: {
    population: "224 950 habitants (2023)",
    desc: "Capitale de la Bretagne, Rennes est une grande ville universitaire et étudiante, connue pour son centre historique à colombages et sa vie culturelle foisonnante toute l'année.",
    tags: [],
    facts: [
      { ico: "🎓", text: "Une des villes les plus étudiantes de France, avec plusieurs universités et grandes écoles." },
      { ico: "🏛️", text: "Un centre historique aux maisons à pans de bois, reconstruit après le grand incendie de 1720." },
      { ico: "🎉", text: "Les Tombées de la Nuit, festival des arts de la rue, animent la ville chaque été." },
    ],
  },
  brest: {
    population: "139 456 habitants (2023)",
    desc: "Grande ville portuaire de la pointe bretonne, Brest est tournée vers la mer et abrite l'un des plus grands ports militaires d'Europe. Reconstruite après la Seconde Guerre mondiale, elle est aussi connue pour Océanopolis, son parc de découverte des océans.",
    tags: [],
    facts: [
      { ico: "🌊", text: "Océanopolis, l'un des plus grands aquariums d'Europe, est dédié à la découverte des mondes marins." },
      { ico: "⚓", text: "Un port militaire et de commerce parmi les plus importants d'Europe." },
      { ico: "🎪", text: "Les fêtes maritimes de Brest, organisées tous les 4 ans, rassemblent des milliers de bateaux du monde entier." },
    ],
  },
  bordeaux: {
    population: "260 958 habitants (2023)",
    desc: "Ancienne cité marchande prospère grâce au commerce du vin, Bordeaux a connu une spectaculaire renaissance urbaine depuis les années 2000. Son centre historique, classé à l'UNESCO, est l'un des plus vastes ensembles architecturaux du XVIIIe siècle en Europe.",
    tags: [],
    facts: [
      { ico: "🍷", text: "Capitale mondiale du vin, entourée des vignobles prestigieux du Médoc et de Saint-Émilion." },
      { ico: "🏛️", text: "Le centre historique de Bordeaux est classé au patrimoine mondial de l'UNESCO depuis 2007." },
      { ico: "💧", text: "Le Miroir d'eau, sur les quais, est la plus grande fontaine réfléchissante du monde." },
    ],
  },
   toulouse: {
    population: "504 078 habitants (2023)",
    desc: "Surnommée la « Ville Rose » pour la couleur de ses briques en terre cuite, Toulouse est la capitale historique de l'aéronautique française et une grande ville étudiante du Sud-Ouest.",
    tags: [],
    facts: [
      { ico: "🧱", text: "Surnommée la « Ville Rose » pour la couleur caractéristique de ses briques en terre cuite." },
      { ico: "✈️", text: "Capitale européenne de l'aéronautique et de l'aérospatiale, siège d'Airbus." },
      { ico: "🎓", text: "Une des plus grandes villes étudiantes de France, avec plusieurs universités et grandes écoles." },
    ],
  },
  marseille: {
    population: "873 076 habitants (2023)",
    desc: "Fondée par des marins grecs vers 600 av. J.-C. sous le nom de Massalia, Marseille est la plus ancienne ville de France et la deuxième plus peuplée. Ville portuaire méditerranéenne au caractère affirmé, elle domine la baie depuis la basilique Notre-Dame-de-la-Garde.",
    tags: ["Notre-Dame de la Garde", "Vieux-Port", "MuCEM", "Calanques"],
    facts: [
      { ico: "⛵", text: "Le Vieux-Port, cœur historique de la ville, existe depuis sa fondation il y a environ 2 600 ans." },
      { ico: "🏔️", text: "Les Calanques, entre falaises et eaux turquoise, s'étendent sur des kilomètres au sud de la ville." },
      { ico: "🎨", text: "Capitale européenne de la culture en 2013, avec un musée MuCEM devenu emblématique du renouveau du front de mer." },
    ],
  },
  montgeron: {
    population: "24 022 habitants (2023)",
    desc: "Commune de l'Essonne dans la banlieue sud-est de Paris, Montgeron est célèbre pour avoir accueilli le départ du tout premier Tour de France en 1903, au café Au Réveil Matin. La ville conserve un cadre de vie verdoyant, entre parcs et bords de l'Yerres.",
    tags: [],
    facts: [
      { ico: "🚲", text: "Le café Au Réveil Matin fut le point de départ du premier Tour de France, le 1er juillet 1903." },
      { ico: "🌳", text: "La ville compte de nombreux espaces verts, dont l'Arboretum et les bords de l'Yerres." },
      { ico: "🍄", text: "La Société Mycologique de Montgeron organise chaque automne une exposition de champignons très suivie." },
    ],
  },
  lille: {
    population: "236 234 habitants (2023)",
    desc: "Capitale des Flandres françaises et cœur de la Métropole Européenne de Lille, réputée pour son architecture flamande, sa Grand Place animée et sa braderie annuelle, l'une des plus grandes brocantes d'Europe.",
    tags: [],
    facts: [
      { ico: "🏛️", text: "La Grand Place et le Vieux-Lille rassemblent une architecture typique flamande et espagnole." },
      { ico: "🛒", text: "La braderie de Lille, chaque premier week-end de septembre, est l'une des plus grandes brocantes d'Europe." },
      { ico: "🎓", text: "Une des plus grandes villes étudiantes de France, entourée de nombreuses universités et grandes écoles." },
    ],
  },
  dijon: {
    population: "161 830 habitants (2023)",
    desc: "Ancienne capitale du duché de Bourgogne, Dijon a conservé un centre historique remarquable, classé au patrimoine mondial de l'UNESCO. Ville gastronomique réputée pour sa moutarde, elle est aussi une porte d'entrée vers les grands vignobles bourguignons.",
    tags: [],
    facts: [
      { ico: "🏰", text: "Le Palais des ducs et des États de Bourgogne, au cœur de la ville, témoigne de la puissance passée du duché." },
      { ico: "🦉", text: "La célèbre chouette sculptée sur l'église Notre-Dame porte chance à qui la touche de la main gauche." },
      { ico: "🍷", text: "Porte d'entrée de la route des vins de Bourgogne, classée à l'UNESCO en 2015." },
    ],
  },
    chambery: {
    population: "59 964 habitants (2023)",
    desc: "Ancienne capitale des ducs de Savoie du XIIIᵉ au XVIᵉ siècle, Chambéry est aujourd'hui préfecture de la Savoie, nichée entre les massifs des Bauges et de la Chartreuse. Son château, sa vieille ville et sa célèbre fontaine des Éléphants en font une étape incontournable entre lac et montagnes.",
    tags: ["Château des Ducs de Savoie", "Vieille ville", "Fontaine des Éléphants", "Les Halles"],
    facts: [
      { ico: "🏰", text: "Capitale des États de Savoie du XIIIᵉ au XVIᵉ siècle, avant que la cour ne s'installe à Turin." },
      { ico: "🐘", text: "La fontaine des Éléphants, symbole de la ville, rend hommage au général Benoît de Boigne." },
      { ico: "⛰️", text: "Nichée entre les massifs des Bauges et de la Chartreuse, à deux pas des lacs d'Annecy et du Bourget." },
    ],
  },
   rouen: {
    population: "117 662 habitants (2023)",
    desc: "Capitale historique de la Normandie, Rouen déploie son riche patrimoine médiéval entre sa cathédrale gothique immortalisée par Monet et les maisons à colombages de sa vieille ville. Traversée par la Seine, la ville allie centre historique préservé et dynamisme universitaire et culturel.",
    tags: ["Cathédrale Notre-Dame de Rouen", "Gros-Horloge", "Place du Vieux-Marché"],
    facts: [
      { ico: "🎨", text: "Claude Monet a peint plus de 30 tableaux de la cathédrale de Rouen sous différentes lumières." },
      { ico: "⏰", text: "Le Gros-Horloge, horloge astronomique du XIVᵉ siècle, est l'un des plus vieux mécanismes de France." },
      { ico: "🔥", text: "Jeanne d'Arc fut brûlée vive place du Vieux-Marché en 1431." },
    ],
  },
  reims: {
    population: "177 674 habitants (2023)",
    desc: "Capitale historique du sacre des rois de France et cœur de la Champagne, Reims marie prestige patrimonial et art de vivre pétillant. Sa cathédrale gothique, classée à l'UNESCO, a vu le sacre de 29 rois, tandis que les grandes maisons de champagne veillent sur ses caves centenaires.",
    tags: ["Cathédrale Notre-Dame de Reims", "Palais du Tau", "Basilique Saint-Remi"],
    facts: [
      { ico: "👑", text: "29 rois de France ont été sacrés dans la cathédrale de Reims, dont Charles VII en 1429 aux côtés de Jeanne d'Arc." },
      { ico: "🍾", text: "Les caves des maisons de champagne, creusées dans la craie, s'étendent sur des kilomètres sous la ville." },
      { ico: "🏛️", text: "La cathédrale, le Palais du Tau et la basilique Saint-Remi sont classés au patrimoine mondial de l'UNESCO." },
    ],
  },
  montpellier: {
    population: "302 454 habitants (2023)",
    desc: "Ville universitaire et étudiante depuis le Moyen Âge, Montpellier déploie son élégante place de la Comédie et ses hôtels particuliers du XVIIᵉ siècle. Portée par un dynamisme démographique parmi les plus forts de France, elle mêle patrimoine historique et effervescence contemporaine sous le soleil du Languedoc.",
    tags: ["Place de la Comédie", "Arc de Triomphe", "Promenade du Peyrou"],
    facts: [
      { ico: "🎓", text: "Sa faculté de médecine, fondée au XIIᵉ siècle, est la plus ancienne du monde encore en activité." },
      { ico: "🏛️", text: "La place de la Comédie, surnommée « l'Œuf » par les habitants, est l'une des plus grandes places piétonnes d'Europe." },
      { ico: "💧", text: "L'aqueduc Saint-Clément alimente encore aujourd'hui les bassins de la promenade du Peyrou." },
    ],
  }, 
   angers: {
    population: "159 022 habitants (2023)",
    desc: "Ancienne capitale de l'Anjou, Angers déploie son château médiéval aux dix-sept tours de schiste et de calcaire, qui abrite la légendaire tapisserie de l'Apocalypse. Ville fleurie et étudiante au bord de la Maine, elle allie patrimoine préservé et dynamisme culturel.",
    tags: ["Château d'Angers", "Cathédrale Saint-Maurice", "Place du Ralliement"],
    facts: [
      { ico: "🏰", text: "Le château abrite la tapisserie de l'Apocalypse, la plus grande tenture médiévale conservée au monde (103 mètres à l'origine)." },
      { ico: "🌷", text: "Surnommée « la ville la plus verte de France », Angers multiplie les parcs et jardins depuis le XIXᵉ siècle." },
      { ico: "🎓", text: "Ville étudiante historique, elle accueille aujourd'hui plus de 40 000 étudiants." },
    ],
  },
  avignon: {
    population: "92 188 habitants (2023)",
    desc: "Ancienne résidence des papes au XIVᵉ siècle, Avignon a conservé ses remparts intacts et son majestueux Palais des Papes, plus grand édifice gothique du monde. Classée au patrimoine mondial de l'UNESCO, la ville vit chaque été au rythme de son célèbre festival de théâtre.",
    tags: ["Palais des Papes", "Pont Saint-Bénézet", "Rocher des Doms"],
    facts: [
      { ico: "👑", text: "Sept papes se sont succédé à Avignon entre 1309 et 1377, faisant de la ville la capitale de la chrétienté." },
      { ico: "🎭", text: "Le Festival d'Avignon, créé en 1947, est aujourd'hui l'un des plus grands rendez-vous mondiaux du théâtre." },
      { ico: "🌉", text: "Le pont Saint-Bénézet, immortalisé par la chanson « Sur le pont d'Avignon », ne compte plus que 4 de ses 22 arches d'origine." },
    ],
  },
  strasbourg: {
    population: "293 771 habitants (2023)",
    desc: "Capitale européenne et carrefour franco-allemand, Strasbourg marie son centre historique classé à l'UNESCO — la Grande Île et le quartier de la Petite France — à son rôle de siège du Parlement européen. Sa cathédrale gothique et ses maisons à colombages en font l'une des villes les plus photogéniques de France.",
    tags: ["Cathédrale Notre-Dame de Strasbourg", "La Petite France", "Palais Rohan"],
    facts: [
      { ico: "🏛️", text: "Strasbourg est le siège du Parlement européen, symbole de la réconciliation franco-allemande." },
      { ico: "⛪", text: "Sa cathédrale, achevée en 1439, fut le plus haut édifice du monde pendant plus de 200 ans." },
      { ico: "🎄", text: "Strasbourg s'autoproclame « capitale de Noël » avec son marché de Noël, l'un des plus anciens de France (depuis 1570)." },
    ],
  }, 
    metz: {
    population: "122 572 habitants (2023)",
    desc: "Ville d'art et d'histoire au confluent de la Moselle et de la Seille, Metz marie sa cathédrale gothique aux vitraux de Chagall à l'architecture audacieuse du Centre Pompidou-Metz, antenne messine du grand musée parisien. Ancienne capitale impériale, elle cultive un patrimoine architectural allemand et français unique en France.",
    tags: ["Centre Pompidou-Metz", "Cathédrale Saint-Étienne", "Place Saint-Louis"],
    facts: [
      { ico: "🏛️", text: "Le Centre Pompidou-Metz, ouvert en 2010, est le plus grand espace d'exposition temporaire de France en dehors de Paris." },
      { ico: "⛪", text: "La cathédrale Saint-Étienne possède la plus grande surface de vitraux de France, dont certains signés Marc Chagall." },
      { ico: "🏰", text: "Capitale impériale allemande de 1871 à 1918, Metz conserve un quartier entier d'architecture wilhelmienne." },
    ],
  },
  caen: {
    population: "109 400 habitants (2023)",
    desc: "Capitale historique de la Normandie ducale, Caen fut la ville de cœur de Guillaume le Conquérant, qui y fonda deux abbayes jumelles. Largement reconstruite après les bombardements de 1944, elle mêle aujourd'hui patrimoine médiéval préservé et urbanisme moderne, entre château et mémorial pour la paix.",
    tags: ["Château de Caen", "Abbaye aux Hommes", "Mémorial de Caen"],
    facts: [
      { ico: "👑", text: "Guillaume le Conquérant fit de Caen sa ville favorite et y fut inhumé dans l'abbaye aux Hommes qu'il avait fondée." },
      { ico: "🏰", text: "Le château de Caen, fondé vers 1060, est l'une des plus vastes enceintes fortifiées d'Europe." },
      { ico: "🕊️", text: "Le Mémorial de Caen, ouvert en 1988, retrace l'histoire du XXᵉ siècle et la bataille de Normandie." },
    ],
  },
};
// ---- traduction anglaise des fiches villes ----
const CITY_INFO_EN = {
  aix: {
    population: "147,933 residents (2022)",
    desc: "Founded in 122 BC by the Roman consul Sextius around its thermal springs, under the name Aquae Sextiae. Nicknamed \"the city of a hundred fountains\", it is today the birthplace of painter Paul Cézanne and a major university town in Provence.",
    facts: [
      { ico: "🎓", text: "A university town since 1409 — about one in four residents is a student." },
      { ico: "🎭", text: "An international opera festival has been held every summer since 1948." },
      { ico: "⛲", text: "More than 40 fountains are scattered throughout the historic centre." },
    ],
  },
  st: {
    population: "3,582 residents (2023)",
    desc: "A former fishing village that became an international resort from the late 1950s onwards, made famous notably by cinema. A tiny village that nonetheless welcomes millions of visitors every year, between its harbour and its beaches.",
    facts: [
      { ico: "⛵", text: "The historic harbour has around 800 mooring berths." },
      { ico: "🏖️", text: "Pampelonne beach stretches nearly 5 km south of the village." },
      { ico: "🚩", text: "The first port liberated during the landing in Provence, on 15 August 1944." },
    ],
  },
  ram: {
    population: "1,889 residents (2022)",
    desc: "A hilltop village a few kilometres from Saint-Tropez, on the peninsula of the same name. Its vineyards (Côtes-de-Provence AOC) and Pampelonne beach, which stretches along its coastline, make it both a nature and party destination, also known for its open-air theatre festival.",
    facts: [
      { ico: "🏖️", text: "Most of Pampelonne beach lies within the town of Ramatuelle." },
      { ico: "🎭", text: "The Ramatuelle Festival, created in 1985 by Jean-Claude Brialy, animates the open-air theatre every summer." },
      { ico: "🍷", text: "A wine-growing area classified under the Côtes-de-Provence appellation." },
    ],
  },
  ste: {
    population: "14,118 residents (2023)",
    desc: "Founded around the year 1000 by the monks of Lérins, the resort faces the Gulf of Saint-Tropez at the foot of the Maures massif. Long a fishing village before turning to tourism, it has kept its old town and 16th-century tower while developing a long, lively seafront.",
    facts: [
      { ico: "🗼", text: "The Tour Carrée, built in the 16th century for defence, now houses a museum." },
      { ico: "🏖️", text: "Nearly 10 km of accessible coastline, including several Blue Flag beaches." },
      { ico: "⛳", text: "About ten golf courses within 30 minutes, a spot particularly popular with golfers." },
    ],
  },
  lcv: {
    population: "3,855 residents (2023)",
    desc: "A town created in 1934 between Saint-Tropez and Cavalaire, linked to a legend: it is said to be where Emperor Constantine had his vision before the Battle of the Milvian Bridge. Its beaches, including Gigaro, also served as an Allied landing site in August 1944.",
    facts: [
      { ico: "✝️", text: "A stone cross erected in 1893 marks the legendary site of Emperor Constantine's vision." },
      { ico: "🪖", text: "Its beaches served as an Allied landing point on 15 August 1944, during the landing in Provence." },
      { ico: "🌿", text: "Cap Lardier, a protected natural area, extends the town to the tip of the peninsula." },
    ],
  },
  sens: {
    population: "27,275 residents (2022)",
    desc: "Born from the ancient Gallo-Roman city of Agedincum, capital of the Gallic Senones people, Sens later became the seat of a powerful archbishopric that held primacy over much of France until the 17th century. Its cathedral, begun in 1135, is considered the first Gothic cathedral in France.",
    facts: [
      { ico: "⛪", text: "Saint-Étienne cathedral, begun in 1135, is considered the first Gothic cathedral in France." },
      { ico: "🏛️", text: "Sens was the capital of the Gallic Senones people, at the origin of the Gallo-Roman city of Agedincum." },
      { ico: "📜", text: "The archbishopric of Sens long held primacy over much of France, until the 17th century." },
    ],
  },
  drag: {
    population: "40,826 residents (2023)",
    desc: "Sub-prefecture of the Var and heart of the Dracénie area, the town owes part of its reputation to its military past as well as to its rich cultural heritage, including museums, a historic chapel and a departmental exhibition hall.",
    facts: [
      { ico: "🖼️", text: "The Fine Arts Museum and the Museum of Arts and Popular Traditions keep the region's cultural heritage alive." },
      { ico: "🏛️", text: "The Var departmental exhibition hall hosts major temporary exhibitions." },
      { ico: "🌿", text: "A prefecture town surrounded by hills, gateway to the Provence Verte area and the Verdon gorges." },
    ],
  },
  moug: {
    population: "19,782 residents (2023)",
    desc: "A hilltop medieval village in the Alpes-Maritimes, between Cannes and Grasse. Known for its Michelin-starred gastronomy and its art market, Mougins was also Pablo Picasso's last home, where he spent the final twelve years of his life.",
    facts: [
      { ico: "🎨", text: "Pablo Picasso spent the last twelve years of his life in Mougins, until his death in 1973." },
      { ico: "🍽️", text: "A village renowned for its gastronomy, with several Michelin-starred restaurants." },
      { ico: "🖼️", text: "The Mougins Art Centre hosts temporary exhibitions all year round." },
    ],
  },
  mart: {
    population: "49,455 residents (2023)",
    desc: "The fourth-largest town in the Bouches-du-Rhône, built on the water between the sea and the Étang de Berre, earning it the nickname \"Provençal Venice\". Its canals, harbour and Île district make it a popular destination on the Côte Bleue.",
    facts: [
      { ico: "🚤", text: "Nicknamed the \"Provençal Venice\" for its canals running through the Île district." },
      { ico: "🏰", text: "Fort de Bouc, also known as Fort Vauban, has guarded the harbour entrance for centuries." },
      { ico: "🫒", text: "A renowned olive-growing area, with several producing estates around the town." },
    ],
  },
  paris: {
    population: "2,103,778 residents (2023)",
    desc: "Capital of France and the fourth-largest city in the European Union, Paris brings together museums, theatres, concert halls and a thriving community life. Its events are gathered here from \"Que Faire à Paris\", the official participatory listings of the City of Paris.",
    facts: [
      { ico: "🗼", text: "The most visited city in the world, with tens of millions of tourists every year." },
      { ico: "🎭", text: "Thousands of cultural venues: theatres, concert halls, museums, libraries..." },
      { ico: "📖", text: "\"Que Faire à Paris\" is a participatory listings platform: residents and cultural venues publish their own events there." },
    ],
  },
  nantes: {
    population: "323,204 residents (2023)",
    desc: "Former capital of the Dukes of Brittany, Nantes is today the sixth-largest city in France. A city of art and history on the banks of the Loire, it is known for Les Machines de l'île and its very active cultural scene.",
    facts: [
      { ico: "🐘", text: "Les Machines de l'île, including the famous Great Elephant, draw visitors from around the world." },
      { ico: "🏰", text: "The Château des ducs de Bretagne, in the heart of the city, retraces the history of the duchy." },
      { ico: "🎨", text: "A very lively cultural and festive scene, between Le Voyage à Nantes and numerous festivals." },
    ],
  },
  rennes: {
    population: "224,950 residents (2023)",
    desc: "Capital of Brittany, Rennes is a major university and student city, known for its half-timbered historic centre and its vibrant cultural life all year round.",
    facts: [
      { ico: "🎓", text: "One of the most student-oriented cities in France, with several universities and top schools." },
      { ico: "🏛️", text: "A historic centre of timber-framed houses, rebuilt after the great fire of 1720." },
      { ico: "🎉", text: "The Tombées de la Nuit festival of street arts brings the city to life every summer." },
    ],
  },
  brest: {
    population: "139,456 residents (2023)",
    desc: "A major port city at the tip of Brittany, Brest faces the sea and is home to one of the largest military ports in Europe. Rebuilt after the Second World War, it is also known for Océanopolis, its ocean discovery park.",
    facts: [
      { ico: "🌊", text: "Océanopolis, one of the largest aquariums in Europe, is dedicated to exploring the marine world." },
      { ico: "⚓", text: "One of the most important military and commercial ports in Europe." },
      { ico: "🎪", text: "The Brest maritime festival, held every 4 years, gathers thousands of boats from around the world." },
    ],
  },
  bordeaux: {
    population: "260,958 residents (2023)",
    desc: "A once-prosperous trading city built on the wine trade, Bordeaux has undergone a spectacular urban renaissance since the 2000s. Its historic centre, a UNESCO World Heritage site, is one of the largest 18th-century architectural ensembles in Europe.",
    facts: [
      { ico: "🍷", text: "The world capital of wine, surrounded by the prestigious vineyards of the Médoc and Saint-Émilion." },
      { ico: "🏛️", text: "Bordeaux's historic centre has been a UNESCO World Heritage site since 2007." },
      { ico: "💧", text: "The Miroir d'eau, on the riverside, is the largest reflecting pool in the world." },
    ],
  },
   toulouse: {
    population: "504,078 residents (2023)",
    desc: "Nicknamed the \"Pink City\" for the colour of its terracotta bricks, Toulouse is the historic capital of French aeronautics and a major student city in the south-west.",
    facts: [
      { ico: "🧱", text: "Nicknamed the \"Pink City\" for the distinctive colour of its terracotta bricks." },
      { ico: "✈️", text: "The European capital of aeronautics and aerospace, home to Airbus." },
      { ico: "🎓", text: "One of the largest student cities in France, with several universities and top schools." },
    ],
  },
  marseille: {
    population: "873,076 residents (2023)",
    desc: "Founded by Greek sailors around 600 BC under the name Massalia, Marseille is the oldest city in France and the second most populous. A Mediterranean port city with a strong character, it overlooks the bay from the Notre-Dame-de-la-Garde basilica.",
    facts: [
      { ico: "⛵", text: "The Old Port, the historic heart of the city, has existed since its founding around 2,600 years ago." },
      { ico: "🏔️", text: "The Calanques, between cliffs and turquoise waters, stretch for kilometres south of the city." },
      { ico: "🎨", text: "European Capital of Culture in 2013, with the MuCEM museum now emblematic of the waterfront's renewal." },
    ],
  },
}; 
// ---- intégration OpenAgenda (Draguignan + Aix-en-Provence) ----
// Draguignan : agenda "Var Tourisme" (agenda officiel utilisé par la Ville de Draguignan).
// Aix-en-Provence : agenda "Aix-Marseille-Provence Métropole", filtré sur la ville d'Aix
// (l'agenda métropole couvre 92 communes, on ne garde que les événements dont l'adresse est
// bien à Aix-en-Provence).
// Les événements sont récupérés en direct depuis le navigateur au chargement de l'appli, puis
// ---- intégration brocantes/vide-greniers (via Worker Cloudflare + vide-greniers.org) ----
const BROCANTE_WORKER_URL = "https://tight-hill-1359.ericbrunebarbe.workers.dev/";
const BROCANTE_CITY_SLUGS = {
  aix: "Aix-en-Provence-13",
  st: "Saint-Tropez-83",
  ram: "Ramatuelle-83",
  ste: "Sainte-Maxime-83",
  lcv: "La-Croix-Valmer-83",
  sens: "Sens-89",
  drag: "Draguignan-83",
  moug: "Mougins-06",
  mart: "Martigues-13",
  paris: "Paris-75",
  nantes: "Nantes-44",
  rennes: "Rennes-35",
  brest: "Brest-29",
  bordeaux: "Bordeaux-33",
  toulouse: "Toulouse-31",
  marseille: "Marseille-13",
    montgeron: "Montgeron-91",
  lille: "Lille-59",
  dijon: "Dijon-21",
  chambery: "Chambéry-73",
  rouen: "Rouen-76",
  reims: "Reims-51",
  montpellier: "Montpellier-34",
  angers: "Angers-49",
  avignon: "Avignon-84",
  strasbourg: "Strasbourg-67",
  metz: "Metz-57",
  caen: "Caen-14",
  bourgenbresse: "Bourg-en-Bresse-01",
  laon: "Laon-02",
  moulins: "Moulins-03",
  digne: "Digne-les-Bains-04",
  gap: "Gap-05",
  nice: "Nice-06",
  privas: "Privas-07",
  charleville: "Charleville-Mézières-08",
  foix: "Foix-09",
  troyes: "Troyes-10",
  carcassonne: "Carcassonne-11",
  rodez: "Rodez-12",
  aurillac: "Aurillac-15",
  angouleme: "Angoulême-16",
  larochelle: "La-Rochelle-17",
  bourges: "Bourges-18",
  tulle: "Tulle-19",
  ajaccio: "Ajaccio-2A",
  bastia: "Bastia-2B",
  stbrieuc: "Saint-Brieuc-22",
  gueret: "Guéret-23",
  perigueux: "Périgueux-24",
  besancon: "Besançon-25",
  valence: "Valence-26",
  evreux: "Évreux-27",
  chartres: "Chartres-28",
  quimper: "Quimper-29",
  nimes: "Nîmes-30",
  auch: "Auch-32",
  chateauroux: "Châteauroux-36",
  tours: "Tours-37",
  grenoble: "Grenoble-38",
  lons: "Lons-le-Saunier-39",
  montdemarsan: "Mont-de-Marsan-40",
  blois: "Blois-41",
  stetienne: "Saint-Étienne-42",
  lepuy: "Le-Puy-en-Velay-43",
  orleans: "Orléans-45",
  cahors: "Cahors-46",
  agen: "Agen-47",
  mende: "Mende-48",
  stlo: "Saint-Lô-50",
  chalons: "Châlons-en-Champagne-51",
  chaumont: "Chaumont-52",
  laval: "Laval-53",
  nancy: "Nancy-54",
  barleduc: "Bar-le-Duc-55",
  vannes: "Vannes-56",
  nevers: "Nevers-58",
  beauvais: "Beauvais-60",
  alencon: "Alençon-61",
  arras: "Arras-62",
  clermont: "Clermont-Ferrand-63",
  pau: "Pau-64",
  tarbes: "Tarbes-65",
  perpignan: "Perpignan-66",
  colmar: "Colmar-68",
  lyon: "Lyon-69",
  vesoul: "Vesoul-70",
  macon: "Mâcon-71",
  lemans: "Le-Mans-72",
  annecy: "Annecy-74",
  melun: "Melun-77",
  versailles: "Versailles-78",
  niort: "Niort-79",
  amiens: "Amiens-80",
  albi: "Albi-81",
  montauban: "Montauban-82",
  toulon: "Toulon-83",
  laroche: "La-Roche-sur-Yon-85",
  poitiers: "Poitiers-86",
  limoges: "Limoges-87",
  epinal: "Épinal-88",
  auxerre: "Auxerre-89",
  belfort: "Belfort-90",
  evry: "Évry-91",
  nanterre: "Nanterre-92",
  bobigny: "Bobigny-93",
   creteil: "Créteil-94",
  cergy: "Cergy-95",
};
 
const __townGeocodeCache = {};
async function geocodeTownName(townName){
  if (!townName) return null;
  if (townName in __townGeocodeCache) return __townGeocodeCache[townName];
  try {
    const res = await fetch("https://data.geopf.fr/geocodage/search/?q=" + encodeURIComponent(townName) + "&type=municipality&limit=1");
    const data = await res.json();
    const feature = data.features && data.features[0];
    const coords = feature ? { lat: feature.geometry.coordinates[1], lng: feature.geometry.coordinates[0] } : null;
    __townGeocodeCache[townName] = coords;
    return coords;
  } catch (err) {
    __townGeocodeCache[townName] = null;
    return null;
  }
}

async function fetchBrocantesForCity(cityKey){
  const slug = BROCANTE_CITY_SLUGS[cityKey];
  if (!slug) return [];
  try {
    const res = await fetch(BROCANTE_WORKER_URL + "?city=" + encodeURIComponent(slug));
    const data = await res.json();
    const cityName = CITIES[cityKey].name;
    const filtered = data.filter(e => /brocante|vide-greniers/i.test(e.categorie));
    return await Promise.all(filtered.map(async e => {
      const geocoded = await geocodeTownName(e.ville);
      return {
        id: "vg-" + e.id + "-" + e.date,
        scene: "marche",
        city: cityKey,
        category: "Brocante",
        title: e.titre,
        date: e.date,
        time: "08:00",
        place: e.ville + ", " + cityName,
        // commune introuvable : le centre-ville exact, jamais un point tiré au hasard (la fiche dit alors « Distance exacte inconnue »)
        lat: geocoded ? geocoded.lat : CITIES[cityKey].lat,
        lng: geocoded ? geocoded.lng : CITIES[cityKey].lng,
        price: "Voir sur place",
        thumb: "",
        description: "Brocante / vide-greniers importé depuis vide-greniers.org. Voir la fiche complète : " + e.url,
      };
    }));
  } catch (err) {
    console.error("Erreur lors de la récupération des brocantes (" + cityKey + ") :", err);
    return [];
  }
}
 
async function fetchAllBrocantes(villes){
  const results = await Promise.allSettled(villes.map(fetchBrocantesForCity));
  return results.filter(r => r.status === "fulfilled").map(r => r.value).flat();
}

// ---- compléments demandés en direct (brocantes, OpenAgenda, Paris Data) : la ville affichée seulement ----
// Avant : 174 demandes à chaque ouverture, pour toutes les villes de France, alors que l'écran n'en montre qu'une.
// « villes » : villes utiles (data-loader.js), ou null pour toutes. Chaque ville n'est demandée qu'une fois.
const __bonusVu = { brocantes: new Set(), agendas: new Set(), debut: false };
function chargerBonusVilles(villes){
  const toutes = Array.from(new Set(Object.keys(BROCANTE_CITY_SLUGS).concat(OPENAGENDA_SOURCES.map(s => s.cityKey), "paris")));
  if (villes && !villes.length) return;   // aucune ville choisie pour l'instant
  let brocantes = villes || toutes, agendas = villes || toutes;
  // position : une brocante est rangée à la préfecture de son département, parfois loin de la commune
  if (villes && state.userPos) {
    const large = (state.radiusKm || 20) + 90;
    brocantes = toutes.filter(k => villes.includes(k) || (CITIES[k] && haversineKm(state.userPos.lat, state.userPos.lng, CITIES[k].lat, CITIES[k].lng) <= large));
  }
  // favori (ou lien partagé sans ville) qui n'existe que dans ces compléments : sa ville est inconnue, on demande tout comme avant
  const lien = new URLSearchParams(location.search), suivis = Array.from(state.favorites || []).concat(lien.get("v") ? [] : lien.get("ev") || []).map(String);
  if (suivis.some(id => /^vg-/.test(id))) brocantes = toutes;
  if (suivis.some(id => /^oa-\d+$/.test(id))) agendas = toutes;
  if (suivis.some(id => /^paris-/.test(id))) agendas = agendas.concat("paris");

  const b = brocantes.filter(k => BROCANTE_CITY_SLUGS[k] && !__bonusVu.brocantes.has(k));
  const a = Array.from(new Set(agendas)).filter(k => !__bonusVu.agendas.has(k) && (k === "paris" || OPENAGENDA_SOURCES.some(s => s.cityKey === k)));
  b.forEach(k => __bonusVu.brocantes.add(k)); a.forEach(k => __bonusVu.agendas.add(k));
  // appelé au moins une fois, même sans agenda : c'est ce qui termine le message « Recherche des événements » (loading-mascot.js)
  if (a.length || !__bonusVu.debut) Promise.all([fetchAllOpenAgendaEvents(a), a.includes("paris") ? fetchParisEvents() : []]).then(([oaEvents, parisEvents]) => {
    if (!oaEvents.length && !parisEvents.length) return;
    state.openAgendaEvents = [...state.openAgendaEvents, ...oaEvents, ...parisEvents];
    renderDiscover();
  });
  __bonusVu.debut = true;
  if (b.length) fetchAllBrocantes(b).then(brocs => {
    if (!brocs.length) return;
    state.brocanteEvents = [...state.brocanteEvents, ...brocs];
    renderDiscover();
  });
}
// fusionnés avec les événements saisis à la main (SEED_EVENTS).
const OPENAGENDA_KEY = "oa_pk_ZHdDDGNRqTdKzUHsYWAFIigmNoaityfVcVlbNYhWrQxhxPfzpeDDsjVFvWtoDioi";
const OPENAGENDA_SOURCES = [
  { agendaId: 961617, cityName: "Draguignan", cityKey: "drag", search: null },
  { agendaId: 92876436, cityName: "Draguignan", cityKey: "drag", search: null },
  { agendaId: 21769447, cityName: "Aix-en-Provence", cityKey: "aix", search: "Aix-en-Provence" },
  { agendaId: 11035708, cityName: "Mougins", cityKey: "moug", search: null },
  { agendaId: 65630513, cityName: "Martigues", cityKey: "mart", search: null },
  { agendaId: 82470621, cityName: "Nantes", cityKey: "nantes", search: null, size: 300 },
  { agendaId: 9135137, cityName: "Nantes", cityKey: "nantes", search: null },
  { agendaId: 20500020, cityName: "Rennes", cityKey: "rennes", search: null, size: 300 },
  { agendaId: 2404802, cityName: "Brest", cityKey: "brest", search: null },
  { agendaId: 83392987, cityName: "Bordeaux", cityKey: "bordeaux", search: null, size: 300 },
  { agendaId: 94573624, cityName: "Bordeaux", cityKey: "bordeaux", search: null },
  { agendaId: 19327333, cityName: "Bordeaux", cityKey: "bordeaux", search: null },
  { agendaId: 4898229, cityName: "Bordeaux", cityKey: "bordeaux", search: null },
  { agendaId: 42448083, cityName: "Toulouse", cityKey: "toulouse", search: null, size: 300 },
  { agendaId: 96398684, cityName: "Toulouse", cityKey: "toulouse", search: null },
  { agendaId: 21769447, cityName: "Marseille", cityKey: "marseille", search: null, size: 100 },
  { agendaId: 2119473, cityName: "Marseille", cityKey: "marseille", search: null },
  { agendaId: 46688663, cityName: "Marseille", cityKey: "marseille", search: null },
  { agendaId: 89904399, cityName: "Lille", cityKey: "lille", search: null, size: 300 },
  { agendaId: 81082452, cityName: "Lille", cityKey: "lille", search: null },
  { agendaId: 78167052, cityName: "Dijon", cityKey: "dijon", search: null, size: 300 },
  { agendaId: 19546629, cityName: "Dijon", cityKey: "dijon", search: null },
  { agendaId: 58870826, cityName: "Paris", cityKey: "paris", search: null },
  { agendaId: 19881363, cityName: "Paris", cityKey: "paris", search: null },
  { agendaId: 39942705, cityName: "Paris", cityKey: "paris", search: null },
  { agendaId: 51110696, cityName: "Paris", cityKey: "paris", search: null },
  { agendaId: 95134708, cityName: "Paris", cityKey: "paris", search: null },
  { agendaId: 36691733, cityName: "Paris", cityKey: "paris", search: null },
  { agendaId: 40184650, cityName: "Chambéry", cityKey: "chambery", search: null },
  { agendaId: 11174431, cityName: "Rouen", cityKey: "rouen", search: null, size: 300 },
  { agendaId: 6006589, cityName: "Rouen", cityKey: "rouen", search: null },
  { agendaId: 12802953, cityName: "Reims", cityKey: "reims", search: null },
  { agendaId: 85455387, cityName: "Reims", cityKey: "reims", search: null },
  { agendaId: 1359184, cityName: "Montpellier", cityKey: "montpellier", search: null, size: 300 },
  { agendaId: 19009844, cityName: "Angers", cityKey: "angers", search: null },
  { agendaId: 15841399, cityName: "Angers", cityKey: "angers", search: null },
  { agendaId: 79839448, cityName: "Avignon", cityKey: "avignon", search: null, size: 300 },
  { agendaId: 49310329, cityName: "Strasbourg", cityKey: "strasbourg", search: null },
  { agendaId: 97272582, cityName: "Strasbourg", cityKey: "strasbourg", search: null },
  { agendaId: 57155146, cityName: "Metz", cityKey: "metz", search: null },
  { agendaId: 15421838, cityName: "Metz", cityKey: "metz", search: null },
  { agendaId: 95730275, cityName: "Metz", cityKey: "metz", search: null, size: 300 },
  { agendaId: 3415568, cityName: "Caen", cityKey: "caen", search: null, size: 300 },
  { agendaId: 73640344, cityName: "Caen", cityKey: "caen", search: null },
    { agendaId: 74583765, cityName: "Nantes", cityKey: "nantes", search: null, apiCity: "Nantes", size: 20, forceCategory: "Bar" },
  { agendaId: 74583765, cityName: "Toulouse", cityKey: "toulouse", search: null, apiCity: "Toulouse", size: 20, forceCategory: "Bar" },
  { agendaId: 74583765, cityName: "Lille", cityKey: "lille", search: null, apiCity: "Lille", size: 20, forceCategory: "Bar" },
  { agendaId: 74583765, cityName: "Rennes", cityKey: "rennes", search: null, apiCity: "Rennes", size: 20, forceCategory: "Bar" },
  { agendaId: 74583765, cityName: "Paris", cityKey: "paris", search: null, apiCity: "Paris", size: 15, forceCategory: "Bar" },
  { agendaId: 74583765, cityName: "Angers", cityKey: "angers", search: null, apiCity: "Angers", size: 15, forceCategory: "Bar" },
  { agendaId: 74583765, cityName: "Metz", cityKey: "metz", search: null, apiCity: "Metz", size: 15, forceCategory: "Bar" },
  { agendaId: 74583765, cityName: "Marseille", cityKey: "marseille", search: null, apiCity: "Marseille", size: 15, forceCategory: "Bar" },
  { agendaId: 74583765, cityName: "Brest", cityKey: "brest", search: null, apiCity: "Brest", size: 15, forceCategory: "Bar" },
  { agendaId: 74583765, cityName: "Montpellier", cityKey: "montpellier", search: null, apiCity: "Montpellier", forceCategory: "Bar" },
  { agendaId: 74583765, cityName: "Bordeaux", cityKey: "bordeaux", search: null, apiCity: "Bordeaux", forceCategory: "Bar" },
  { agendaId: 74583765, cityName: "Aix-en-Provence", cityKey: "aix", search: null, apiCity: "Aix-en-Provence", forceCategory: "Bar" },
  { agendaId: 74583765, cityName: "Rouen", cityKey: "rouen", search: null, apiCity: "Rouen", forceCategory: "Bar" },
  { agendaId: 74583765, cityName: "Dijon", cityKey: "dijon", search: null, apiCity: "Dijon", forceCategory: "Bar" },
];
 
// Détection "Soirée" volontairement stricte et limitée au TITRE (pas à la description, texte
// libre trop souvent porteur d'une mention "soirée"/"bal" incidente) ET avec des frontières de
// mot (\b) pour éviter que "bal" ne matche dans "global", "cheval", "banal", etc. — c'était la
// cause de la pollution de cette catégorie par des événements mal classés.
const SOIREE_TITLE_RE = /\bsoir[ée]e\b|\bbal\b|\bboum\b|\bclubbing\b/i;

function sceneForOpenAgendaEvent(title, description){
  const text = (title + " " + description).toLowerCase();
  if (/expo|mus[ée]e|galerie/.test(text)) return "expo";
  if (/concert|musique|jazz|chorale/.test(text)) return "musique";
  if (/march[ée]|brocante|vide-grenier/.test(text)) return "marche";
  if (/sport|p[ée]tanque|padel|tournoi|basket/.test(text)) return "sport";
  if (SOIREE_TITLE_RE.test(title) || /f[êe]te/.test(text)) return "village";
  return "festival";
}

function categoryForOpenAgendaEvent(title, description){
  const text = (title + " " + description).toLowerCase();
  if (/expo|mus[ée]e|galerie/.test(text)) return "Expo";
  if (/concert|musique|jazz|chorale/.test(text)) return "Musique";
  if (/brocante|vide-grenier|vide grenier/.test(text)) return "Brocante";
  if (/march[ée]/.test(text)) return "Marché";
  if (/sport|p[ée]tanque|padel|tournoi|basket/.test(text)) return "Sport";
  if (SOIREE_TITLE_RE.test(title)) return "Soirée";
  return "Festival";
}
 
// Récupère et convertit les événements d'un agenda OpenAgenda pour une ville donnée.
// Certains agendas OpenAgenda (notamment les agendas de métropole, qui couvrent aussi les
// annonces institutionnelles) mélangent de vraies sorties avec des permanences d'agences
// d'intérim, du recrutement ou des forums de l'emploi. On les exclut : ce ne sont pas des
// événements à "sortir" au sens de Whazup.
const OPENAGENDA_EXCLUDE_RE = /int[ée]rim|recrutement|recruter|cirfa|p[ôo]le emploi|place de l'emploi|forum de l'emploi|offre d'emploi|job dating|mission locale/i;

async function fetchOpenAgendaCityEvents(source){
  const size = source.size || 100;
  let url = "https://api.openagenda.com/v2/agendas/" + source.agendaId +
    "/events?key=" + OPENAGENDA_KEY + "&size=" + size;
  if (source.search) url += "&search=" + encodeURIComponent(source.search);
    if (source.apiCity) url += "&city=" + encodeURIComponent(source.apiCity);
  try {
    const res = await fetch(url);
    const data = await res.json();
    if (!data.events) return [];
        const strictCities = ["Aix-en-Provence", "Marseille", "Draguignan"];
    return data.events
      .filter(ev => {
        if (!ev.location || !ev.nextTiming) return false;
        const title = (ev.title && ev.title.fr) || "";
        if (OPENAGENDA_EXCLUDE_RE.test(title)) return false;
        if (strictCities.includes(source.cityName)) {
          return ev.location.city === source.cityName;
        }
        return true;
      })
      .map(ev => {
               const title = (ev.title && ev.title.fr) || ("Événement à " + source.cityName);
        const description = (ev.description && ev.description.fr) || "";
        let photo = "";
        if (ev.image && ev.image.base) {
          const fullVariant = (ev.image.variants || []).find(v => v.type === "full");
          photo = ev.image.base + (fullVariant ? fullVariant.filename : ev.image.filename);
        }
        const dateIso = ev.nextTiming.begin.slice(0, 10);
        const time = ev.nextTiming.begin.slice(11, 16);
        return {
          id: "oa-" + ev.uid,
          scene: sceneForOpenAgendaEvent(title, description),
          city: source.cityKey,
                    category: source.forceCategory || categoryForOpenAgendaEvent(title, description),
          title,
          date: dateIso,
          time,
                place: (ev.location.name || ev.location.address || source.cityName) + ", " + source.cityName,
          lat: ev.location.latitude,
          lng: ev.location.longitude,
                   price: "Voir sur place",
          source: "openagenda-direct",   // comparée aux autres robots par dedupe.js
          thumb: "",
          photo: photo,
          createdAt: ev.updatedAt ? Date.parse(ev.updatedAt) : (ev.createdAt ? Date.parse(ev.createdAt) : Date.now()),
          description: description || ("Événement importé depuis OpenAgenda."),
        };    
      });
  } catch (err) {
    console.error("Erreur lors de la récupération des événements OpenAgenda (" + source.cityName + ") :", err);
    return [];
  }
}
 
// Récupère les événements de toutes les sources OpenAgenda configurées, en parallèle.
async function fetchAllOpenAgendaEvents(villes){
  const results = await Promise.allSettled(OPENAGENDA_SOURCES.filter(s => villes.includes(s.cityKey)).map(fetchOpenAgendaCityEvents));
  return results
    .filter(r => r.status === "fulfilled")
    .map(r => r.value)
    .flat();
}
 
// ---- intégration Paris Data (« Que Faire à Paris », agenda officiel de la Ville de Paris) ----
// Format différent d'OpenAgenda : cette source est gérée séparément avec ses propres champs.
const PARIS_DATA_URL = "https://opendata.paris.fr/api/records/1.0/search/?dataset=que-faire-a-paris-&rows=500";
 
function sceneForParisEvent(tags){
  const text = tags.toLowerCase();
  if (/photo|histoire|expo/.test(text)) return "expo";
  if (/concert|musique|spectacle musical/.test(text)) return "musique";
  if (/march[ée]|brocante/.test(text)) return "marche";
  if (/sport/.test(text)) return "sport";
  if (SOIREE_TITLE_RE.test(text) || /f[êe]te/.test(text)) return "village";
  return "festival";
}

function categoryForParisEvent(tags){
  const text = tags.toLowerCase();
  if (/photo|histoire|expo/.test(text)) return "Expo";
  if (/concert|musique|spectacle musical/.test(text)) return "Musique";
  if (/brocante|vide-grenier|vide grenier/.test(text)) return "Brocante";
  if (/march[ée]/.test(text)) return "Marché";
  if (/sport/.test(text)) return "Sport";
  if (SOIREE_TITLE_RE.test(text)) return "Soirée";
  return "Festival";
}
async function fetchParisEvents(){
  const pageSize = 100;
    const pagesToFetch = 8; // 8 x 100 = jusqu'à 800 événements
  try {
    const requests = [];
    for (let i = 0; i < pagesToFetch; i++){
      const start = i * pageSize;
      const url = "https://opendata.paris.fr/api/records/1.0/search/?dataset=que-faire-a-paris-&rows=" + pageSize + "&start=" + start;
      requests.push(fetch(url).then(res => res.json()));
    }
    const pages = await Promise.all(requests);
    const allRecords = pages.flatMap(p => p.records || []);
 
    return allRecords
      .filter(r => r.fields && r.fields.lat_lon && r.fields.title)
      .map(r => {
        const f = r.fields;
        const tags = f.qfap_tags || "";
        const occ = (f.occurrences || "").split(";")[0] || "";
        const startPart = occ.split("_")[0];
        const dateIso = startPart ? startPart.slice(0, 10) : (f.date_start || "").slice(0, 10);
        const time = startPart ? startPart.slice(11, 16) : "";
                const placeName = f.address_name || f.contact_organisation_name || "Paris";
        const photo = f.cover_url || (f.image ? f.image : "");
        const zipcode = f.address_zipcode || "";
        const arrondissement = zipcode.length === 5 ? parseInt(zipcode.slice(3), 10) : null;
        return {
          id: "paris-" + (r.recordid || f.event_id),
          scene: sceneForParisEvent(tags),
          city: "paris",
          category: categoryForParisEvent(tags),
          arrondissement: arrondissement,
          title: f.title,
          date: dateIso,
          time: time,
          place: placeName + ", Paris",
                lat: f.lat_lon[0],
          lng: f.lat_lon[1],
                   price: f.price_type ? f.price_type.charAt(0).toUpperCase() + f.price_type.slice(1) : "Voir sur place",
          thumb: "",
          photo: photo,
          createdAt: r.record_timestamp ? Date.parse(r.record_timestamp) : Date.now(),
          description: f.lead_text || "Evenement importe depuis Que Faire a Paris.",
        };  
      });
  } catch (err) {
    console.error("Erreur lors de la recuperation des evenements Paris Data :", err);
    return [];
  }
}
// ---- fidélité (points d'utilisation, stockés localement sur cet appareil) ----
// Chaque première ouverture de l'appli dans une nouvelle journée rapporte 5 points. Les paliers
// affichent un statut symbolique ; rien ici n'implique de vraie transaction d'argent.
const LOYALTY_POINTS_PER_VISIT = 5;
const LOYALTY_TIERS = [
  { min: 0,  label: "Découvreur" },
  { min: 20, label: "Habitué" },
  { min: 60, label: "Ambassadeur" },
];
 
function loadLoyalty(){
  try {
    const saved = JSON.parse(localStorage.getItem("wh_loyalty") || "null");
    if (saved && typeof saved.points === "number") return saved;
  } catch(e){ /* ignore */ }
  return { points: 0, lastVisit: null };
}
 
function saveLoyalty(){
  localStorage.setItem("wh_loyalty", JSON.stringify(state.loyalty));
  syncToCloud();
}
// Attribue les points de la journée si l'appli n'a pas déjà été ouverte aujourd'hui.
function awardDailyLoyaltyPoints(){
  const today = parisIsoDate(0);
  if (state.loyalty.lastVisit !== today){
    state.loyalty.points += LOYALTY_POINTS_PER_VISIT;
    state.loyalty.lastVisit = today;
    saveLoyalty();
  }
}
 
function loyaltyTierLabel(points){
  let label = LOYALTY_TIERS[0].label;
  LOYALTY_TIERS.forEach(t => { if (points >= t.min) label = t.label; });
  return label;
}
 
function renderLoyalty(){
  const el = document.getElementById("loyalty-badge");
  if (!el) return;
  el.textContent = "⭐ " + state.loyalty.points + " pts · " + loyaltyTierLabel(state.loyalty.points);
}
 
// ---- confirmation "J'y étais" et parrainage ----
function loadVisitedEvents(){
  try { return new Set(JSON.parse(localStorage.getItem("wh_been_there") || "[]")); }
  catch(e){ return new Set(); }
}
function saveVisitedEvents(){
  localStorage.setItem("wh_been_there", JSON.stringify([...state.visitedEvents]));
  majCompteurs();
  syncToCloud();
}
 
function markBeenThere(){
  const id = state.currentEventId;
  if (!id || state.visitedEvents.has(id) || setHasEvent(state.visitedEvents, findEventById(id))) return;
  state.visitedEvents.add(id);
  saveVisitedEvents();
  state.loyalty.points += 3;
  saveLoyalty();
  renderLoyalty();
  renderBeenThereButton();
}
 
function renderBeenThereButton(){
  const btn = document.getElementById("btn-been-there");
  if (!btn) return;
  const done = state.visitedEvents.has(state.currentEventId) || setHasEvent(state.visitedEvents, findEventById(state.currentEventId));
  btn.disabled = done;
  btn.classList.toggle("active", done);
  const label = document.getElementById("been-there-label");
  if (label) label.textContent = done ? t("Confirmé !") : t("J'y étais");
}
// Bonus de bienvenue pour un ami arrivé via un lien de parrainage (?ref=1 dans l'URL).
function awardReferralWelcomeBonus(){
  const params = new URLSearchParams(window.location.search);
  if (params.get("ref") !== "1") return;
  if (localStorage.getItem("wh_referral_bonus_claimed")) return;
  state.loyalty.points += 10;
  saveLoyalty();
  localStorage.setItem("wh_referral_bonus_claimed", "1");
}
 
// Copie le lien de parrainage dans le presse-papiers (ou propose le partage natif si disponible).
async function inviteFriend(){
  const url = window.location.origin + window.location.pathname + "?ref=1";
  if (navigator.share) {
    try { await navigator.share({ title: "What's happen", text: "Découvre les événements près de chez toi !", url }); return; }
    catch(e){ /* l'utilisateur a annulé, on retombe sur la copie */ }
  }
  try {
    await navigator.clipboard.writeText(url);
    alert("Lien copié ! Envoie-le à un ami — il recevra 10 points de bienvenue en l'ouvrant.");
  } catch(e){
    prompt("Copie ce lien et envoie-le à un ami :", url);
  }
}
 
// ---- state ----
 
// ---- state ----
// ---- state ----
const state = {
  city: "aix",
mode: "liste", 
  selectedCategories: new Set(),
  selectedArrondissement: null,
  selectedPeriod: null,
  brocanteEvents: [],
  radiusKm: 20,
  userPos: null, // {lat, lng}
   currentEventId: null,
  pendingEventId: null,
  favorites: loadFavorites(),
  localEvents: loadLocalEvents(),
 openAgendaEvents: [],
  communityEvents: [],
   dataTourismeEvents: [],
   dataTourismePlaces: [],
  osmBars: [], 
  loyalty: loadLoyalty(),
  visitedEvents: loadVisitedEvents(),
}; 
 
// ---- lieux emblématiques transformés en "événements toujours ouverts" ----
function buildPlaceEvents(villes){   // sans liste : toutes ; min/app-villes.js ajoute les autres villes après l'accueil (alleger.js)
  const results = [];
  (villes || Object.keys(CITY_INFO)).forEach(cityKey => {
    const info = CITY_INFO[cityKey];
    const cityCoords = CITIES[cityKey];
    if (!info.tags || !cityCoords) return;
    info.tags.forEach((tag, i) => {
      const landmark = LANDMARK_INFO[tag];
      if (!landmark) return;
      const angle = (i / info.tags.length) * Math.PI * 2;
      results.push({
        id: "place-" + cityKey + "-" + i,
        isPlace: true,
        scene: landmark.scene,
        photo: landmark.photo || "",
        city: cityKey,
        category: "À voir",
        title: tag,
        date: null,
        time: "",
        place: tag + ", " + cityCoords.name,
        lat: cityCoords.lat + Math.cos(angle) * 0.006,
        lng: cityCoords.lng + Math.sin(angle) * 0.006,
        price: "Gratuit / accès libre",
        thumb: "",
        description: landmark.caption,
      });
    });
  });
  return results;
}
const PLACE_EVENTS = buildPlaceEvents();

// ---- marchés hebdomadaires réels par ville ----
const CITY_MARKETS = {
  aix: [
    { title: "Marché provençal (Richelme, Hôtel de Ville, Cours Mirabeau)", place: "Place Richelme, Aix-en-Provence", recurring: "Tous les jours, 8h-13h (grand marché mar./jeu./sam.)", description: "Le grand marché provençal historique d'Aix-en-Provence, réparti sur plusieurs places du centre-ville." },
  ],
  marseille: [
    { title: "Marché du Prado", place: "Avenue du Prado (Rond-point Castellane à Périer), Marseille", recurring: "Du lundi au samedi dès 7h30 (fleurs et artisanat le vendredi)", description: "Marché alimentaire quotidien le long de l'avenue du Prado." },
  ],
   paris: [
    { title: "Marché Saint-Honoré", place: "Place du Marché Saint-Honoré, 75001 Paris", recurring: "Mercredi 10h-20h, dimanche 7h-14h30", description: "Marché du 1er arrondissement, place du Marché Saint-Honoré." },
    { title: "Marché des Halles (Saint-Eustache)", place: "Rue Montmartre, 75001 Paris", recurring: "Jeudi 10h-20h, dimanche 7h-14h30", description: "Marché près de l'église Saint-Eustache, dans le quartier des Halles." },
    { title: "Marché Bourse", place: "Place de la Bourse, 75002 Paris", recurring: "Mardi et vendredi, 10h-20h", description: "Marché du 2e arrondissement, place de la Bourse." },
    { title: "Marché couvert des Enfants Rouges", place: "39 rue de Bretagne, 75003 Paris", recurring: "Du mardi au dimanche, 8h30-20h30 (21h30 le jeudi)", description: "Le plus vieux marché couvert de Paris, réputé pour ses étals de street-food du monde entier." },
    { title: "Marché Baudoyer", place: "Place Baudoyer, 75004 Paris", recurring: "Mercredi 10h-20h, samedi 7h-14h30", description: "Marché du 4e arrondissement, près de l'Hôtel de Ville." },
    { title: "Marché aux fleurs Reine Elizabeth II", place: "Place Louis Lépine et Quai de la Corse, 75004 Paris", recurring: "Tous les jours, 8h-19h30", description: "Le plus ancien marché aux fleurs de Paris, sur l'île de la Cité." },
    { title: "Marché Maubert", place: "Place Maubert, 75005 Paris", recurring: "Mardi, jeudi et dimanche, 7h-13h30", description: "Marché du Quartier Latin, près de Maubert-Mutualité." },
    { title: "Marché de la rue Mouffetard", place: "Rue Mouffetard, 75005 Paris", recurring: "Du mardi au dimanche, 8h-13h30 (fermé le lundi)", description: "L'une des plus anciennes rues-marché de Paris, dans le quartier latin." },
    { title: "Marché Port-Royal", place: "Boulevard de Port-Royal, 75005 Paris", recurring: "Mardi, jeudi et dimanche, 7h-13h30", description: "Marché du 5e arrondissement, boulevard de Port-Royal." },
    { title: "Marché Monge", place: "Place Monge, 75005 Paris", recurring: "Mercredi, vendredi et dimanche, 7h-13h30", description: "Marché du 5e arrondissement, près du Jardin des Plantes." },
    { title: "Marché Raspail", place: "Boulevard Raspail, 75006 Paris", recurring: "Vendredi (marché classique), dimanche (marché biologique), 7h-13h30", description: "Marché du 6e arrondissement, dont l'un des plus connus marchés bio de Paris le dimanche." },
    { title: "Marché couvert Saint-Germain", place: "4-6 rue Lobineau, 75006 Paris", recurring: "Du mardi au dimanche, 8h-20h (13h30 le dimanche)", description: "Marché couvert historique du quartier Saint-Germain-des-Prés." },
    { title: "Marché Saxe-Breteuil", place: "Avenue de Saxe, 75007 Paris", recurring: "Jeudi et samedi, 7h-13h30", description: "Marché chic avec vue sur la Tour Eiffel, dans le 7e arrondissement." },
    { title: "Marché Madeleine", place: "Place de la Madeleine, 75008 Paris", recurring: "Mardi et jeudi, 7h30-13h30", description: "Petit marché élégant près de l'église de la Madeleine." },
    { title: "Marché biologique des Batignolles", place: "Boulevard des Batignolles, 75008 Paris", recurring: "Samedi, 7h-14h30", description: "Marché 100% biologique entre le 8e et le 17e arrondissement." },
    { title: "Marché aux timbres", place: "Avenue Marigny (angle avenue Gabriel), 75008 Paris", recurring: "Jeudi, samedi et dimanche, 9h-19h", description: "Le rendez-vous historique des philatélistes parisiens, près des Champs-Élysées." },
    { title: "Marché Anvers", place: "Place d'Anvers, 75009 Paris", recurring: "Vendredi, 10h-20h", description: "Marché du 9e arrondissement, au pied de Montmartre." },
    { title: "Marché Sainte-Cécile", place: "Rue Sainte-Cécile, 75009 Paris", recurring: "Samedi, 7h30-14h30", description: "Marché du 9e arrondissement, près du Conservatoire." },
    { title: "Marché couvert Saint-Martin", place: "31-33 rue du Château d'Eau, 75010 Paris", recurring: "Du mercredi au dimanche, 9h-20h (14h le dimanche)", description: "Marché couvert du 10e arrondissement." },
    { title: "Marché couvert Saint-Quentin", place: "85 bis boulevard Magenta, 75010 Paris", recurring: "Du mercredi au dimanche, 8h-20h", description: "L'un des plus grands marchés couverts de Paris, près de la gare de l'Est." },
    { title: "Marché Alibert", place: "Rue Alibert, 75010 Paris", recurring: "Dimanche, 7h-14h30", description: "Marché du 10e arrondissement, près du Canal Saint-Martin." },
    { title: "Marché Belleville", place: "Boulevard de Belleville, 75011 Paris", recurring: "Mardi et vendredi, 7h-13h30", description: "Marché populaire et multiculturel à la frontière des 11e et 20e arrondissements." },
    { title: "Marché Ménilmontant", place: "Boulevard de Ménilmontant, 75011 Paris", recurring: "Mardi et vendredi, 7h-13h30", description: "Marché populaire du 11e arrondissement." },
    { title: "Marché Popincourt", place: "Boulevard Richard-Lenoir, 75011 Paris", recurring: "Mardi et vendredi, 7h-13h30", description: "Marché du 11e arrondissement, boulevard Richard-Lenoir." },
    { title: "Marché biologique Père Chaillet", place: "Place du Père Chaillet, 75011 Paris", recurring: "Mercredi et vendredi 10h-20h, dimanche 7h-14h30", description: "Marché biologique du 11e arrondissement." },
    { title: "Marché Charonne", place: "Boulevard de Charonne, 75011 Paris", recurring: "Mercredi et samedi, 7h-13h30 (14h30 le samedi)", description: "Marché du 11e arrondissement, boulevard de Charonne." },
    { title: "Marché Bastille", place: "Boulevard Richard-Lenoir, 75011 Paris", recurring: "Jeudi 7h-13h30, dimanche 7h-14h30", description: "Grand marché alimentaire le long du boulevard Richard-Lenoir, entre Bastille et République." },
    { title: "Marché d'Aligre", place: "Place d'Aligre, 75012 Paris", recurring: "Du mardi au dimanche, 7h30-13h30 (14h30 le samedi)", description: "L'un des marchés les plus populaires et animés de Paris, dans le 12e arrondissement." },
    { title: "Marché couvert Beauvau", place: "Place d'Aligre, 75012 Paris", recurring: "Du mardi au dimanche, horaires variables (env. 8h-13h et 16h-19h30)", description: "Marché couvert historique attenant au marché d'Aligre." },
    { title: "Marché Daumesnil", place: "Boulevard de Reuilly, 75012 Paris", recurring: "Mardi et vendredi, 7h-13h30", description: "Marché du 12e arrondissement, près de la coulée verte." },
    { title: "Marché Bercy", place: "Place Lachambeaudie / Rue Baron-le-Roy, 75012 Paris", recurring: "Mercredi 10h-20h, dimanche 7h-14h30", description: "Marché du 12e arrondissement, quartier de Bercy." },
    { title: "Marché Cours de Vincennes", place: "Cours de Vincennes, 75012 Paris", recurring: "Mercredi et samedi, 7h-13h30 (14h30 le samedi)", description: "Marché du 12e arrondissement, cours de Vincennes." },
    { title: "Marché Porte Dorée", place: "Avenue Daumesnil, 75012 Paris", recurring: "Mercredi et dimanche, 7h-13h30 (14h30 le dimanche)", description: "Marché du 12e arrondissement, près du bois de Vincennes." },
    { title: "Marché Ledru-Rollin", place: "Avenue Ledru-Rollin, 75012 Paris", recurring: "Jeudi et samedi, 7h-13h30 (14h30 le samedi)", description: "Marché du 12e arrondissement, avenue Ledru-Rollin." },
    { title: "Marché Saint-Eloi", place: "36-38 rue de Reuilly, 75012 Paris", recurring: "Jeudi et dimanche, 7h-13h30", description: "Marché du 12e arrondissement, rue de Reuilly." },
    { title: "Marché Auguste-Blanqui", place: "Boulevard Auguste-Blanqui, 75013 Paris", recurring: "Mardi, vendredi et dimanche, 7h-13h30", description: "Marché du 13e arrondissement, sous la ligne 6 du métro aérien." },
    { title: "Marché Bobillot", place: "Rue Bobillot, 75013 Paris", recurring: "Mardi et vendredi, 7h-13h30", description: "Marché du 13e arrondissement, rue Bobillot." },
    { title: "Marché Salpêtrière", place: "36 Boulevard de l'Hôpital, 75013 Paris", recurring: "Mardi et vendredi, 7h-13h30", description: "Marché du 13e arrondissement, près de l'hôpital de la Salpêtrière." },
    { title: "Marché Alésia (13e)", place: "Rue de la Glacière, 75013 Paris", recurring: "Mercredi et samedi, 7h-13h30 (14h30 le samedi)", description: "Marché du 13e arrondissement, rue de la Glacière." },
    { title: "Marché Vincent-Auriol", place: "Boulevard Vincent-Auriol, 75013 Paris", recurring: "Mercredi et samedi, 7h-13h30 (14h30 le samedi)", description: "Marché du 13e arrondissement, sous le métro aérien." },
    { title: "Marché Jeanne d'Arc", place: "Place Jeanne d'Arc, 75013 Paris", recurring: "Jeudi et dimanche, 7h-13h30", description: "Marché du 13e arrondissement, place Jeanne d'Arc." },
    { title: "Marché Maison-Blanche", place: "Avenue d'Italie, 75013 Paris", recurring: "Jeudi et dimanche, 7h-13h30", description: "Marché du 13e arrondissement, avenue d'Italie." },
    { title: "Marché Paris-Rive-Gauche", place: "Rue Jean-Anouilh, 75013 Paris", recurring: "Vendredi, 10h-20h", description: "Marché du 13e arrondissement, quartier Paris Rive Gauche." },
    { title: "Marché Mouton-Duvernet", place: "Place Jacques-Demy, 75014 Paris", recurring: "Mardi et vendredi, 7h-13h30", description: "Marché du 14e arrondissement, place Jacques-Demy." },
    { title: "Marché Edgar Quinet", place: "Boulevard Edgar Quinet, 75014 Paris", recurring: "Mercredi 7h-13h30, samedi 7h-14h30", description: "Marché du quartier Montparnasse, dans le 14e arrondissement." },
    { title: "Marché de la création Edgar Quinet", place: "Boulevard Edgar Quinet, 75014 Paris", recurring: "Dimanche, 10h-19h", description: "Galerie d'art à ciel ouvert, tenue chaque dimanche boulevard Edgar Quinet." },
    { title: "Marché Jourdan", place: "Boulevard Jourdan, 75014 Paris", recurring: "Mercredi et samedi, 7h-13h30 (14h30 le samedi)", description: "Marché du 14e arrondissement, boulevard Jourdan." },
    { title: "Marché Villemain", place: "Avenue Villemain, 75014 Paris", recurring: "Mercredi et dimanche, 7h-13h30", description: "Marché du 14e arrondissement, avenue Villemain." },
    { title: "Marché Brune", place: "Boulevard Brune, 75014 Paris", recurring: "Jeudi et dimanche, 7h-13h30", description: "Marché du 14e arrondissement, boulevard Brune." },
    { title: "Marché biologique Brancusi", place: "Place Constantin-Brancusi, 75014 Paris", recurring: "Samedi, 7h-14h30", description: "Marché biologique du 14e arrondissement." },
    { title: "Marché aux puces de la Porte de Vanves", place: "Avenue Georges-Lafenestre et Marc-Sangnier, 75014 Paris", recurring: "Samedi 7h-14h, dimanche 7h30-19h30", description: "L'un des marchés aux puces historiques de Paris, réputé pour les antiquités et objets de collection." },
    { title: "Marché Convention", place: "Rue de la Convention, 75015 Paris", recurring: "Mardi, jeudi et samedi, 7h-13h30 (14h30 le samedi)", description: "Marché du 15e arrondissement, rue de la Convention." },
    { title: "Marché Saint-Charles", place: "Rue Saint-Charles, 75015 Paris", recurring: "Mardi et vendredi, 7h-13h30", description: "Marché du 15e arrondissement, rue Saint-Charles." },
    { title: "Marché Cervantès", place: "Rue Falguière, 75015 Paris", recurring: "Mercredi et samedi, 7h-13h30", description: "Marché du 15e arrondissement, rue Falguière." },
    { title: "Marché Grenelle", place: "Boulevard de Grenelle, 75015 Paris", recurring: "Mercredi 7h-13h30, dimanche 7h-14h30", description: "Marché sous le viaduc du métro aérien, dans le 15e arrondissement." },
    { title: "Marché Lecourbe", place: "Rue Lecourbe, 75015 Paris", recurring: "Mercredi et samedi, 7h-13h30 (14h30 le samedi)", description: "Marché du 15e arrondissement, rue Lecourbe." },
    { title: "Marché Lefebvre", place: "Boulevard Lefebvre, 75015 Paris", recurring: "Mercredi et samedi, 7h-13h30 (14h30 le samedi)", description: "Marché du 15e arrondissement, boulevard Lefebvre." },
    { title: "Marché du livre ancien et d'occasion Georges-Brassens", place: "Parc Georges-Brassens, 75015 Paris", recurring: "Samedi et dimanche, 9h-18h", description: "Marché de livres anciens et d'occasion dans le parc Georges-Brassens." },
    { title: "Marché Gros-La-Fontaine", place: "Rue Gros, 75016 Paris", recurring: "Mardi et vendredi, 7h-13h30", description: "Marché du 16e arrondissement, rue Gros." },
    { title: "Marché couvert de Passy", place: "Place de Passy, 75016 Paris", recurring: "Du mardi au dimanche, horaires variables (env. 8h-13h et 16h-19h)", description: "Marché couvert historique du quartier de Passy." },
    { title: "Marché Point-du-Jour", place: "Avenue de Versailles, 75016 Paris", recurring: "Mardi, jeudi et dimanche, 7h-13h30", description: "Marché du 16e arrondissement, avenue de Versailles." },
    { title: "Marché Porte-Molitor", place: "Place de la Porte Molitor, 75016 Paris", recurring: "Mardi et vendredi, 7h-13h30", description: "Marché du 16e arrondissement, place de la Porte Molitor." },
    { title: "Marché Président-Wilson", place: "Avenue du Président-Wilson, 75016 Paris", recurring: "Mardi et samedi, 7h-13h30", description: "Marché du 16e arrondissement, près du Palais de Tokyo." },
    { title: "Marché Saint-Didier (16e)", place: "23 rue Mesnil, 75016 Paris", recurring: "Mardi, jeudi et samedi, 7h-13h30", description: "Marché du 16e arrondissement, rue Mesnil." },
    { title: "Marché Auteuil", place: "Place Jean-Lorrain, 75016 Paris", recurring: "Mercredi et samedi, 7h-13h30 (14h30 le samedi)", description: "Marché du quartier d'Auteuil, dans le 16e arrondissement." },
    { title: "Marché Maillot-Malakoff", place: "Avenue Malakoff, 75016 Paris", recurring: "Mercredi et samedi, 7h-13h30 (14h30 le samedi)", description: "Marché du 16e arrondissement, avenue Malakoff." },
    { title: "Marché couvert des Batignolles", place: "96 bis rue Lemercier, 75017 Paris", recurring: "Du mercredi au dimanche, horaires variables (env. 9h-20h30)", description: "Marché couvert du quartier des Batignolles." },
    { title: "Marché couvert des Ternes", place: "8 bis rue Lebon, 75017 Paris", recurring: "Du mercredi au samedi, env. 8h-19h30 (variable), dimanche 8h-13h", description: "Marché couvert du quartier des Ternes." },
    { title: "Marché aux fleurs Ternes", place: "Place des Ternes, 75017 Paris", recurring: "Tous les jours, 9h-20h", description: "Marché aux fleurs du 17e arrondissement, place des Ternes." },
    { title: "Marché Berthier", place: "Boulevard de Reims, 75017 Paris", recurring: "Mercredi et samedi, 7h-13h30", description: "Marché du 17e arrondissement, boulevard de Reims." },
    { title: "Marché Navier", place: "Rue Navier, 75017 Paris", recurring: "Mercredi et samedi, 7h-13h30 (14h30 le samedi)", description: "Marché du 17e arrondissement, rue Navier." },
    { title: "Marché Ney", place: "Avenue de la Porte de Montmartre, 75017 Paris", recurring: "Jeudi et dimanche, 7h-13h30", description: "Marché du 17e arrondissement, avenue de la Porte de Montmartre." },
    { title: "Marché couvert de La Chapelle", place: "10 rue de l'Olive, 75018 Paris", recurring: "Du mercredi au dimanche, 9h-19h30", description: "Marché couvert du quartier de La Chapelle." },
    { title: "Marché Ornano", place: "Boulevard Ornano, 75018 Paris", recurring: "Mardi, vendredi et dimanche, 7h-13h30", description: "Marché du 18e arrondissement, boulevard Ornano." },
    { title: "Marché Barbès", place: "Boulevard de la Chapelle, 75018 Paris", recurring: "Mercredi et samedi, 7h-13h30 (14h30 le samedi)", description: "Marché du 18e arrondissement, sous le métro aérien Barbès." },
    { title: "Marché Ordener", place: "Rue Ordener, 75018 Paris", recurring: "Mercredi et samedi, 7h-13h30 (14h30 le samedi)", description: "Marché du 18e arrondissement, rue Ordener." },
    { title: "Marché aux puces de Clignancourt (Saint-Ouen)", place: "Avenue de la Porte de Clignancourt, 75018 Paris", recurring: "Vendredi 10h-13h, samedi et dimanche 10h-18h, lundi 11h-17h", description: "Le plus grand marché aux puces du monde, aux portes de Paris." },
    { title: "Marché Crimée-Curial", place: "Rue de Crimée, 75019 Paris", recurring: "Mardi et vendredi, 7h-13h30", description: "Marché du 19e arrondissement, rue de Crimée." },
    { title: "Marché Place des Fêtes", place: "Place des Fêtes, 75019 Paris", recurring: "Mardi, vendredi et dimanche, 7h-13h30", description: "Marché du 19e arrondissement, place des Fêtes." },
    { title: "Marché Porte-Brunet", place: "Avenue de la Porte-Brunet, 75019 Paris", recurring: "Mercredi et samedi, 7h-13h30 (14h30 le samedi)", description: "Marché du 19e arrondissement, avenue de la Porte-Brunet." },
    { title: "Marché Rosa-Parks", place: "Rue Lounès-Matoub, 75019 Paris", recurring: "Mercredi 10h-20h, samedi 7h-14h30", description: "Marché du 19e arrondissement, près de la gare Rosa Parks." },
    { title: "Marché Villette", place: "Boulevard de la Villette, 75019 Paris", recurring: "Mercredi et samedi, 7h-13h30 (14h30 le samedi)", description: "Marché du 19e arrondissement, boulevard de la Villette." },
    { title: "Marché Jean-Jaurès", place: "Avenue Jean-Jaurès, 75019 Paris", recurring: "Jeudi et dimanche, 7h-13h30", description: "Marché du 19e arrondissement, avenue Jean-Jaurès." },
    { title: "Marché Joinville", place: "Place de Joinville, 75019 Paris", recurring: "Jeudi et dimanche, 7h-13h30", description: "Marché du 19e arrondissement, place de Joinville." },
    { title: "Marché Davout", place: "Boulevard Davout, 75020 Paris", recurring: "Mardi et vendredi, 7h-13h30", description: "Marché du 20e arrondissement, boulevard Davout." },
    { title: "Marché Belgrand", place: "Rue Belgrand, 75020 Paris", recurring: "Mercredi et samedi, 7h-13h30", description: "Marché du 20e arrondissement, rue Belgrand." },
    { title: "Marché Télégraphe", place: "Rue du Télégraphe, 75020 Paris", recurring: "Mercredi et dimanche, 7h-13h30", description: "Marché du 20e arrondissement, rue du Télégraphe." },
    { title: "Marché Mortier", place: "Boulevard Mortier, 75020 Paris", recurring: "Jeudi et dimanche, 7h-13h30", description: "Marché du 20e arrondissement, boulevard Mortier." },
    { title: "Marché des Pyrénées", place: "Rue des Pyrénées, 75020 Paris", recurring: "Jeudi et dimanche, 7h-13h30", description: "Marché du 20e arrondissement, rue des Pyrénées." },
    { title: "Marché Réunion", place: "Place de la Réunion, 75020 Paris", recurring: "Jeudi et dimanche, 7h-13h30", description: "Marché du 20e arrondissement, place de la Réunion." },
    { title: "Marché aux puces de la Porte de Montreuil", place: "Avenue du Professeur-André-Lemierre, 75020 Paris", recurring: "Lundi, samedi et dimanche, 7h-19h30", description: "Marché aux puces populaire du 20e arrondissement, réputé pour la brocante et le vintage." },
  ],
  bordeaux: [
    { title: "Marché des Capucins", place: "Place des Capucins, Bordeaux", recurring: "Du mardi au samedi 6h-13h30, dimanche 6h-13h (fermé le lundi)", description: "Le grand marché couvert historique de Bordeaux." },
  ],
  toulouse: [
    { title: "Marché Victor Hugo", place: "Place Victor Hugo, Toulouse", recurring: "Du mardi au dimanche, 7h-13h30 (fermé le lundi)", description: "Marché couvert emblématique de Toulouse, réputé pour ses produits frais et ses restaurants." },
  ],
  nantes: [
    { title: "Marché de Talensac", place: "Rue de Talensac, Nantes", recurring: "Mar.-ven. 8h-13h, sam.-dim. 8h-13h30 (fermé le lundi)", description: "Le marché couvert le plus fréquenté de Nantes." },
  ],
  drag: [
    { title: "Marché de Draguignan", place: "Place du Marché (alimentaire) et Boulevard Jean Jaurès (textile/artisanat), Draguignan", recurring: "Mercredi et samedi, 7h-12h30", description: "L'un des grands marchés de l'intérieur du Var, plus de 150 exposants le mercredi." },
  ],
  moug: [
    { title: "Marché de Mougins", place: "Cours des Arts, Mougins", recurring: "Dimanche 9h-13h", description: "Marché dominical au cœur du village de Mougins, parking gratuit sur place." },
  ],
  mart: [
    { title: "Grand marché de Jonquières", place: "Place des Martyrs / Esplanade des Belges / Parking Général Leclerc, Martigues", recurring: "Jeudi 8h-13h, dimanche 8h-13h30", description: "Le plus grand marché de Martigues avec une centaine d'exposants, producteurs et artisans." },
  ],
  rennes: [
    { title: "Marché des Lices", place: "Place des Lices, Rennes", recurring: "Samedi matin", description: "L'un des plus grands et plus réputés marchés de France, alimentaire et floral." },
  ],
  brest: [
    { title: "Halles Saint-Martin", place: "Halles Saint-Martin, Brest", recurring: "Du mardi au samedi, 8h30-12h30", description: "Le marché couvert central de Brest." },
  ],
  lille: [
    { title: "Marché de Wazemmes", place: "Place Nouvelle Aventure, Lille", recurring: "Mardi, jeudi et dimanche, 7h-14h", description: "Le marché le plus populaire de Lille, jusqu'à 400 exposants et 50 000 visiteurs le dimanche." },
  ],
  dijon: [
    { title: "Les Halles de Dijon", place: "Les Halles, Dijon", recurring: "Mardi et jeudi 7h-13h, vendredi 6h30-13h, samedi 6h30-16h30 (fermé dimanche)", description: "Le marché couvert historique de Dijon, dans une halle du 19e siècle." },
  ],
  chambery: [
    { title: "Les Halles de Chambéry", place: "Place de Genève, Chambéry", recurring: "Du mardi au samedi, 6h-13h30", description: "Le marché couvert principal de Chambéry, une trentaine de commerçants." },
  ],
  rouen: [
    { title: "Marché Place du Vieux-Marché", place: "Place du Vieux-Marché, Rouen", recurring: "Du mardi au samedi 7h-19h, dimanche 7h-13h", description: "Marché emblématique du centre historique de Rouen, sur la place où Jeanne d'Arc fut exécutée." },
  ],
  reims: [
    { title: "Marché du Boulingrin", place: "Halles du Boulingrin, Reims", recurring: "Mercredi et vendredi 7h-13h, samedi 6h-14h", description: "Institution rémoise depuis 1929, dans une halle Art déco classée." },
  ],
  montpellier: [
    { title: "Marché des Arceaux", place: "Les Arceaux, Montpellier", recurring: "Mardi et samedi, 7h-13h30", description: "Marché réputé de Montpellier sous les arches de l'aqueduc Saint-Clément, jusqu'à 80 commerçants." },
  ],
  angers: [
    { title: "Marché Centre-Ville", place: "Place du Maréchal Leclerc, Angers", recurring: "Samedi 8h-13h30", description: "Le rendez-vous hebdomadaire du centre-ville d'Angers." },
  ],
  avignon: [
    { title: "Les Halles d'Avignon", place: "Place Pie, Avignon", recurring: "Mar.-jeu. 6h-14h, ven.-dim. 6h-15h (fermé le lundi)", description: "Le marché couvert d'Avignon, avec son célèbre mur végétal sur la façade." },
  ],
  strasbourg: [
    { title: "Marché Broglie", place: "Place Broglie, Strasbourg", recurring: "Mercredi et vendredi, 7h-18h", description: "L'un des marchés historiques du centre de Strasbourg." },
  ],
  metz: [
    { title: "Marché couvert de Metz", place: "Marché Couvert, Metz", recurring: "Du mardi au samedi, 8h-18h", description: "Le marché couvert historique de Metz, en face de la cathédrale." },
  ],
  caen: [
    { title: "Marché Saint-Sauveur", place: "Place Saint-Sauveur, Caen", recurring: "Vendredi 9h-13h30", description: "Considéré comme l'un des plus beaux marchés de France, environ 150 exposants." },
  ],
   lyon: [
    { title: "Marché de la Croix-Rousse", place: "Boulevard de la Croix-Rousse, Lyon", recurring: "Tous les jours sauf lundi, 6h-13h (6h-13h30 mar./ven./sam./dim.)", description: "L'un des marchés les plus réputés de Lyon, jusqu'à 95 exposants le week-end." },
  ],
  nice: [
    { title: "Marché aux fleurs et à l'alimentation du Cours Saleya", place: "Cours Saleya, Nice", recurring: "Fruits et légumes tous les jours sauf lundi 6h-13h30 ; fleurs mar./jeu./ven. 6h-17h30, mer./sam. 6h30-18h30, dim. 6h30-13h30 ; brocante le lundi 7h-18h", description: "Le marché le plus emblématique de Nice, en plein cœur de la Vieille Ville." },
  ],
  toulon: [
    { title: "Marché du Cours Lafayette", place: "Cours Lafayette, Toulon", recurring: "Du mardi au dimanche, 7h30-12h30 (fermé le lundi hors saison)", description: "Le grand marché provençal de Toulon, alimentaire et non-alimentaire." },
  ],
  grenoble: [
    { title: "Marché Place aux Herbes", place: "Place aux Herbes, Grenoble", recurring: "Mar.-ven. 7h-13h, sam.-dim. jusqu'à 13h30 (+ vendredi soir 15h-19h)", description: "Marché historique du centre-ville de Grenoble." },
  ],
  stetienne: [
    { title: "Marché de Carnot", place: "Place Carnot, Saint-Étienne", recurring: "Mardi et vendredi 6h-13h, dimanche 6h-13h30", description: "Le plus grand marché de Saint-Étienne, plus de 120 exposants le dimanche." },
  ],
  nancy: [
    { title: "Marché Central", place: "Place Henri Mengin, Nancy", recurring: "Du mardi au samedi 7h-19h, dimanche 9h-13h30 (fermé le lundi)", description: "Le marché couvert central de Nancy, alimentation, fleurs et livres." },
  ],
  nimes: [
    { title: "Les Halles de Nîmes", place: "Les Halles, Nîmes", recurring: "Tous les jours, 7h-13h", description: "Le marché couvert de Nîmes, ouvert tous les jours de l'année." },
  ],
  clermont: [
    { title: "Marché Saint-Pierre", place: "Place Saint-Pierre, Clermont-Ferrand", recurring: "Du lundi au samedi, 7h-19h", description: "Marché alimentaire du centre-ville de Clermont-Ferrand, une quarantaine de commerçants." },
  ],
  lemans: [
    { title: "Marché des Jacobins", place: "Place des Jacobins / Place du Jet d'Eau, Le Mans", recurring: "Mercredi 7h-13h, vendredi 7h-17h30, dimanche 7h-13h (brocante ven./dim.)", description: "Marché emblématique du Mans, réputé pour sa brocante du vendredi et dimanche." },
  ],
  amiens: [
    { title: "Marché Saint-Leu", place: "Place Parmentier, Amiens", recurring: "Samedi 6h-13h", description: "Marché hebdomadaire du pittoresque quartier Saint-Leu à Amiens." },
  ],
  limoges: [
    { title: "Halles Centrales", place: "Halles Centrales, Limoges", recurring: "Mar.-mer. 7h-14h, jeu.-dim. 7h-15h", description: "Le marché couvert historique de Limoges, une trentaine de commerçants." },
  ],
  tours: [
    { title: "Les Halles de Tours", place: "Les Halles, Tours", recurring: "Lun.-sam. 7h-19h, dim. et jours fériés 7h-13h (+ marché extérieur mer./sam. matin)", description: "Le marché couvert central de Tours." },
  ],
  perpignan: [
    { title: "Marché Cassanyes", place: "Place Cassanyes, Perpignan", recurring: "Du mardi au dimanche, 7h30-13h", description: "L'un des marchés les plus animés et colorés de Perpignan." },
  ],
  besancon: [
    { title: "Marché de la Révolution", place: "Place de la Révolution, Besançon", recurring: "Mardi et vendredi 7h-13h, samedi 7h-18h", description: "Le grand marché de plein air du centre de Besançon." },
  ],
  mulhouse: [
    { title: "Marché de Mulhouse", place: "Centre-ville, Mulhouse", recurring: "Mardi, jeudi et samedi, 6h-17h", description: "Le plus grand marché de l'Est de la France, selon les organisateurs." },
  ],
  orleans: [
    { title: "Halles Châtelet", place: "Place du Châtelet, Orléans", recurring: "Halles alimentaires : mar.-sam. 8h-19h30, dim. et jours fériés 8h-13h", description: "Le marché couvert central d'Orléans." },
  ],
  annecy: [
    { title: "Marché de la Vieille Ville", place: "Vieille Ville, Annecy", recurring: "Mardi, vendredi et dimanche, 7h-13h", description: "Le marché du dimanche est considéré comme le meilleur d'Annecy, dans le cadre de la vieille ville." },
  ],
  cannes: [
    { title: "Marché Forville", place: "Rue du Marché Forville, Cannes", recurring: "Mar.-ven. 8h-12h30, sam.-dim. 8h-13h30 (tous les jours 8h-13h30 mi-juin à mi-sept.)", description: "Le marché couvert le plus célèbre de Cannes, produits locaux et poissons de la baie." },
  ], 
  troyes: [
    { title: "Marché central des Halles", place: "Rue Claude Huez, Troyes", recurring: "Lun.-jeu. 8h-13h et 15h30-19h, ven.-sam. 7h-19h (non-stop), dim. matin", description: "Le marché couvert central de Troyes, une trentaine de commerces alimentaires." },
  ],
  larochelle: [
    { title: "Marché Central des Halles", place: "17 rue Léonce Vieljeux, La Rochelle", recurring: "Tous les matins 8h-13h30 (7j/7) ; extension mer./sam. 7h-13h30 ; marché du soir vendredi place de Verdun 13h30-19h30", description: "Le marché couvert central de La Rochelle, ouvert tous les matins de l'année." },
  ],
  bourges: [
    { title: "Marché de la Chancellerie", place: "Avenue Gustave Eiffel, Bourges", recurring: "Mercredi 7h30-12h30", description: "Marché hebdomadaire du quartier de la Chancellerie à Bourges." },
  ],
  chartres: [
    { title: "Marché Place Billard", place: "Place Billard, Chartres", recurring: "Samedi 8h-14h", description: "Le marché principal de Chartres, alimentaire et produits bio." },
  ],
  quimper: [
    { title: "Halles Saint-François", place: "Halles Saint-François, Quimper", recurring: "Lundi 8h-14h, mar.-jeu. 8h-19h30, ven.-sam. 8h-20h, dimanche 8h-13h", description: "Le marché couvert central de Quimper." },
  ],
  poitiers: [
    { title: "Marché Notre-Dame", place: "Rue du Marché Notre-Dame, Poitiers", recurring: "Halles : mar.-sam. 7h-13h ; marché de plein air samedi 7h-13h", description: "Le marché couvert et de plein air du centre-ville de Poitiers." },
  ],
  arras: [
    { title: "Marché de la Place des Héros", place: "Place des Héros, Arras", recurring: "Mercredi et samedi, 8h-13h", description: "Le marché central d'Arras, sous les arcades de la place des Héros et de la Grand'Place." },
  ],
  pau: [
    { title: "Les Halles de Pau", place: "Les Halles, Pau", recurring: "Mardi au samedi 7h-15h, dimanche 9h-15h", description: "Le marché couvert central de Pau." },
  ],
  colmar: [
    { title: "Marché couvert de Colmar", place: "Marché couvert, Colmar", recurring: "Mar.-jeu. 8h-18h, vendredi 8h-19h, samedi 8h-17h, dimanche 10h-14h (fermé le lundi)", description: "Le marché couvert historique de Colmar." },
  ],
  versailles: [
    { title: "Marché Notre-Dame", place: "Place du Marché Notre-Dame, Versailles", recurring: "Halles : mar.-sam. 7h-13h30 et 15h-19h30, dim. 7h-14h ; carreau plein air mar./ven./dim. 7h30-14h", description: "Le marché historique du quartier Notre-Dame à Versailles." },
  ],
  beziers: [
    { title: "Les Halles de Béziers", place: "Place Pierre Sémard, Béziers", recurring: "Du mardi au dimanche, 8h-14h (fermé le lundi)", description: "Le marché couvert de Béziers." },
  ],
  arles: [
    { title: "Marché du Boulevard des Lices", place: "Boulevard des Lices, Arles", recurring: "Samedi 8h-12h45", description: "L'un des plus grands marchés de Provence, sur les boulevards des Lices et Clemenceau." },
  ],
  antibes: [
    { title: "Marché Provençal", place: "Cours Masséna, Antibes", recurring: "Mardi au dimanche, le matin (+ lundi en été)", description: "Marché couvert du vieil Antibes, une cinquantaine d'exposants." },
  ],
  vannes: [
    { title: "Marché de la Place des Lices", place: "Place des Lices, Vannes", recurring: "Mercredi et samedi, 8h-13h30", description: "Considéré comme l'un des plus beaux marchés de France, dans le centre historique de Vannes." },
  ],
  ajaccio: [
    { title: "Marché Central", place: "Place Foch, Ajaccio", recurring: "Tous les matins sauf le lundi, 8h-12h", description: "Le marché central d'Ajaccio, produits corses : charcuterie, fromage, fleurs, fruits et légumes." },
  ],
  bastia: [
    { title: "Marché de Bastia", place: "Place Saint-Nicolas, Bastia", recurring: "Vendredi 7h-12h, dimanche 8h-13h (marché nocturne en été)", description: "Le marché de plein air du centre de Bastia, produits locaux et corses." },
  ],
  perigueux: [
    { title: "Marché de Périgueux", place: "Place du Coderc à Place Saint-Silain, Périgueux", recurring: "Mercredi et samedi, 8h-13h", description: "Le grand marché du centre historique de Périgueux, producteurs bio et spécialités du Périgord." },
  ],
  valence: [
    { title: "Marché Place des Clercs", place: "Place des Clercs, Valence", recurring: "Jeudi 7h-12h30, samedi 7h-14h", description: "Le marché alimentaire du centre-ville de Valence." },
  ],
  albi: [
    { title: "Marché Couvert d'Albi", place: "Rue Émile Grand, Albi", recurring: "Du mardi au dimanche, 7h-14h", description: "Le marché couvert d'Albi, dans le centre historique près de la cathédrale Sainte-Cécile." },
  ],
  montauban: [
    { title: "Marché Couvert de Montauban", place: "11 Place Nationale, Montauban", recurring: "Du mardi au dimanche, 8h-13h (fermé le lundi)", description: "Le marché couvert de Montauban, sous les arcades de la Place Nationale." },
  ],
  niort: [
    { title: "Les Halles de Niort", place: "Les Halles, Niort", recurring: "Tous les jours sauf lundi (grands jours de marché : jeudi, samedi, dimanche)", description: "Le marché couvert central de Niort, plus de 30 exposants en extérieur les grands jours." },
  ],
  laval: [
    { title: "Marché Central", place: "Esplanade du Château-Neuf / centre-ville, Laval", recurring: "Mardi et samedi, 8h-13h30", description: "Le marché central de Laval, alimentaire le mardi, plus étendu le samedi." },
  ],
  nevers: [
    { title: "Marché Place Carnot", place: "Place Carnot, Nevers", recurring: "Samedi 8h-13h (+ marché couvert en semaine)", description: "Le marché de plein air du centre de Nevers, avec une quarantaine d'exposants." },
  ],
  beauvais: [
    { title: "Marché Place des Halles", place: "Place des Halles, Beauvais", recurring: "Mercredi et samedi, toute la journée", description: "Le grand marché du centre-ville de Beauvais, environ 120 exposants." },
  ],
  cherbourg: [
    { title: "Marché Place de Gaulle", place: "Place de Gaulle, Cherbourg-en-Cotentin", recurring: "Jeudi et dimanche 8h30-13h30, samedi 8h30-13h", description: "Le grand marché du centre de Cherbourg, jusqu'à 115 exposants jeudi et dimanche." },
  ],
  saintmalo: [
    { title: "Halle de Rocabey", place: "Rocabey, Saint-Malo", recurring: "Lundi, jeudi et samedi, 8h-12h30", description: "Le marché couvert du quartier de Rocabey à Saint-Malo." },
  ],
  lorient: [
    { title: "Halles de Merville", place: "Halles de Merville, Lorient", recurring: "Tous les matins, extension le mercredi et le samedi", description: "Le marché couvert emblématique du centre de Lorient, à la façade colorée." },
  ],
  angouleme: [
    { title: "Les Halles d'Angoulême", place: "Les Halles, Angoulême", recurring: "Du mardi au dimanche, 7h-13h (fermé le lundi)", description: "Le marché couvert central d'Angoulême." },
  ],
  carcassonne: [
    { title: "Halles Prosper Montagné", place: "Place Eggenfelden, Carcassonne (Bastide Saint-Louis)", recurring: "Du mardi au samedi, 7h-13h (fermé dimanche et lundi)", description: "Le marché couvert de la Bastide Saint-Louis à Carcassonne." },
  ],
  rodez: [
    { title: "Marché de Rodez", place: "Place du Bourg, Rodez", recurring: "Mercredi et samedi 6h-12h30, vendredi après-midi (Faubourg) 13h30-17h30", description: "Le marché du centre ancien de Rodez." },
  ],
  aurillac: [
    { title: "Marché Couvert d'Aurillac", place: "Marché couvert, Aurillac", recurring: "Mercredi et samedi, 6h30-12h30", description: "Le marché couvert du centre-ville d'Aurillac." },
  ],
  evreux: [
    { title: "Marché Place Clemenceau", place: "Place Clemenceau, Évreux", recurring: "Mercredi et samedi, 8h-13h", description: "Le marché principal du centre-ville d'Évreux." },
  ],
  chateauroux: [
    { title: "Marché Place Monestier", place: "Place Monestier, Châteauroux", recurring: "Du mardi au samedi, 7h-13h", description: "Le marché du centre-ville de Châteauroux, produits fermiers et artisanaux." },
  ],
  blois: [
    { title: "Marché Place Louis XII", place: "Place Louis XII, Blois", recurring: "Mardi 8h30-12h45 (petit marché), samedi 8h30-12h45 (grand marché, une centaine de commerçants)", description: "Le marché du centre-ville de Blois, au pied du château." },
  ],
  lepuy: [
    { title: "Marché du Puy-en-Velay", place: "Place du Plot et Place du Marché Couvert, Le Puy-en-Velay", recurring: "Samedi matin", description: "Le grand marché hebdomadaire du centre historique du Puy-en-Velay." },
  ],
  cahors: [
    { title: "La Halle de Cahors", place: "Place Galdemar, Cahors", recurring: "Mar.-sam. 7h30-13h et 15h30-19h, dimanche 9h-12h30 (fermé le lundi)", description: "Le marché couvert du centre historique de Cahors." },
  ],
  auch: [
    { title: "Marché du jeudi matin (Halle aux Herbes)", place: "Halle aux Herbes, Auch", recurring: "Jeudi matin", description: "Le marché traditionnel du centre historique d'Auch." },
  ],
  auxerre: [
    { title: "Marché Place de l'Hôtel de Ville", place: "Place de l'Hôtel de Ville, Auxerre", recurring: "Mercredi 8h-12h30, samedi 8h-12h", description: "Le marché du centre-ville d'Auxerre, producteurs locaux." },
  ],
  belfort: [
    { title: "Marché des Vosges", place: "Centre-ville, Belfort", recurring: "Jeudi 7h-12h, dimanche 7h-13h", description: "L'un des marchés couverts du centre de Belfort." },
  ],
  agen: [
    { title: "Marché fermier du Pin", place: "Halle du Pin, Agen", recurring: "Dimanche 8h-13h", description: "Le marché fermier du centre d'Agen." },
  ],
  stbrieuc: [
    { title: "Marché du centre-ville", place: "Centre-ville, Saint-Brieuc", recurring: "Mercredi et samedi", description: "Le marché principal du centre-ville de Saint-Brieuc." },
  ],
  bayonne: [
    { title: "Les Halles de Bayonne", place: "Les Halles, Bayonne", recurring: "Lun.-jeu. 7h-13h30, ven. 7h-14h30, sam. 6h-14h30, dim. 8h-14h30", description: "Le marché couvert emblématique de Bayonne, sous sa verrière." },
  ],
  arcachon: [
    { title: "Halles d'Arcachon", place: "Place des Marquises, Arcachon", recurring: "Mar.-dim. 7h30-14h (tous les jours en vacances scolaires et l'été)", description: "Le marché couvert d'Arcachon, produits de la mer et locaux." },
  ],
  deauville: [
    { title: "Marché de Deauville", place: "Place du Marché, Deauville", recurring: "7h-13h30, tous les jours sauf mercredi en haute saison ; mar./ven./sam. en basse saison", description: "Le marché du centre de Deauville, près de la Place Morny." },
  ],
  stnazaire: [
    { title: "Les Halles de Saint-Nazaire", place: "Les Halles, Saint-Nazaire", recurring: "Mardi, vendredi, samedi 7h30-12h30/13h, dimanche 7h30-13h/13h30", description: "Le marché couvert de Saint-Nazaire." },
  ],
  calais: [
    { title: "Marché Place d'Armes", place: "Place d'Armes, Calais", recurring: "Mercredi et samedi matin", description: "Le marché principal du centre-ville de Calais." },
  ],
  compiegne: [
    { title: "Marché du centre-ville", place: "Rue Saint-Corneille, Compiègne", recurring: "Mercredi et samedi, 7h-13h", description: "Le marché alimentaire du centre-ville de Compiègne." },
  ],
  macon: [
    { title: "Marché de l'Esplanade Lamartine", place: "Esplanade Lamartine, Mâcon", recurring: "Samedi 7h30-13h", description: "Le grand marché hebdomadaire de Mâcon, environ 150 exposants." },
  ],
  vichy: [
    { title: "Grand Marché Couvert de Vichy", place: "Marché couvert, Vichy", recurring: "Du mardi au dimanche, 7h-13h", description: "Le marché couvert historique de Vichy." },
  ],
  roanne: [
    { title: "Marché Place du Marché", place: "Place du Marché, Roanne", recurring: "Mardi et vendredi, 8h-12h30", description: "Le marché alimentaire du centre de Roanne." },
  ],
  hyeres: [
    { title: "Grand Marché des Îles d'Or", place: "Place Clemenceau et alentours, Hyères", recurring: "Samedi matin", description: "Le grand marché du centre-ville d'Hyères, environ 120 exposants." },
  ],
  chalonsursaone: [
    { title: "Marché Place Saint-Vincent", place: "Place Saint-Vincent, Chalon-sur-Saône", recurring: "Vendredi et dimanche, 8h-13h", description: "Une institution chalonnaise, marché alimentaire du centre historique." },
  ],
  st: [
    { title: "Marché Provençal", place: "Place des Lices, Saint-Tropez", recurring: "Mardi et samedi, 8h-13h", description: "Le marché mythique de la place des Lices à Saint-Tropez." },
  ],
  ste: [
    { title: "Marché Couvert de Sainte-Maxime", place: "Rue Fernand Bessy, Sainte-Maxime", recurring: "Du mardi au dimanche, 8h-14h (fermé le lundi)", description: "Le marché couvert de Sainte-Maxime, près du port." },
  ],
  melun: [
    { title: "Marché Gaillardon", place: "Place Gaillardon, Melun", recurring: "Mercredi et samedi, 7h-13h30", description: "Le plus grand des marchés de Melun, plus de 50 commerçants alimentaires." },
  ],
  tarbes: [
    { title: "Halle Brauhauban", place: "Halle Brauhauban, Tarbes", recurring: "Tous les jours, 7h-13h30 (commerces jusqu'à 20h en semaine)", description: "Le marché gourmand couvert de Tarbes." },
  ],
  gap: [
    { title: "Marché traditionnel de Gap", place: "Place de la République et Place aux Herbes, Gap", recurring: "Mercredi et samedi, 8h-12h30", description: "Le marché traditionnel du centre-ville de Gap." },
  ],
  nanterre: [
    { title: "Marché du Centre", place: "Place du Maréchal Foch, Nanterre", recurring: "Mardi, jeudi et dimanche, 8h-13h30", description: "Le marché du centre-ville de Nanterre." },
  ],
  creteil: [
    { title: "Marché du Village", place: "Place de l'Abbaye, Créteil", recurring: "Mercredi et samedi, 7h-13h30", description: "Le marché du quartier de l'Abbaye à Créteil." },
  ],
  cergy: [
    { title: "Marché de Saint-Christophe", place: "Axe Majeur-Horloge, Cergy", recurring: "Mercredi et samedi, 8h30-13h15", description: "L'un des plus grands marchés d'Île-de-France, environ 244 exposants." },
  ],
  evry: [
    { title: "Marché Senghor", place: "Parking Léopold Sédar Senghor-Est, Évry-Courcouronnes", recurring: "Mercredi 11h-18h, samedi 8h30-13h30", description: "Le marché principal d'Évry-Courcouronnes." },
  ],
  fortdefrance: [
    { title: "Grand Marché Couvert (Marché aux Épices)", place: "Rue A. Siger / rue Isambert, Fort-de-France", recurring: "Lun.-ven. 6h-16h, samedi 6h-15h (fermé le dimanche)", description: "Le marché couvert historique de Fort-de-France, inauguré en 1886." },
  ],
  foix: [
    { title: "Marché du vendredi", place: "Allées Villote, Halle Saint-Volusien et Place Violet, Foix", recurring: "Vendredi, 8h-13h", description: "Le grand marché hebdomadaire du centre de Foix." },
  ],
  laon: [
    { title: "Marché de la Halle", place: "Place Victor Hugo, Laon", recurring: "Samedi, 8h-13h30", description: "Le marché hebdomadaire du centre de Laon." },
  ],
  moulins: [
    { title: "Marché du Quartier des Champins", place: "Quartier des Champins, Moulins", recurring: "Mardi matin", description: "Le marché hebdomadaire de Moulins, une vingtaine d'exposants." },
  ],
  bourgenbresse: [
    { title: "Petite Halle", place: "Jean Macé, Bourg-en-Bresse", recurring: "Du mardi au dimanche, 8h-13h", description: "Le marché couvert de Bourg-en-Bresse, ouvert toute la semaine." },
  ],
  epernay: [
    { title: "Halle Saint-Thibault", place: "Halle Saint-Thibault, Épernay", recurring: "Mercredi matin (petit marché), samedi matin (grand marché, environ 50 commerçants)", description: "Le marché couvert principal d'Épernay, capitale du Champagne." },
  ],
  ram: [
    { title: "Marché de Ramatuelle", place: "Place de l'Ormeau, Ramatuelle", recurring: "Jeudi et dimanche matin, toute l'année, 8h-13h", description: "Le marché provençal du village de Ramatuelle." },
  ],
  lcv: [
    { title: "Marché du dimanche", place: "La Croix-Valmer", recurring: "Dimanche matin", description: "Le plus grand marché dominical du Golfe de Saint-Tropez, jusqu'à 170 exposants en saison." },
  ],
  sens: [
    { title: "Marché des Halles", place: "Place de la République, Sens", recurring: "Lundi, mercredi, vendredi et samedi, 8h-13h", description: "Le marché couvert du centre-ville de Sens." },
    { title: "Marché Champs-Plaisants", place: "Place des Champs-Plaisants, Sens", recurring: "Mercredi et dimanche, 8h-13h", description: "Le marché de quartier de Champs-Plaisants à Sens." },
  ],
  montgeron: [
    { title: "Marché Saint-Hubert", place: "Avenue de la République, Montgeron", recurring: "Mercredi et samedi, 8h-13h", description: "Le marché principal de Montgeron, environ 70 commerçants." },
  ],
  digne: [
    { title: "Marché provençal de Digne-les-Bains", place: "Place du Général de Gaulle et Boulevard Gassendi, Digne-les-Bains", recurring: "Mercredi et samedi matin", description: "Élu plus beau marché de la région PACA et 7e de France en 2022." },
  ],
  privas: [
    { title: "Marché de Privas", place: "Place de l'Hôtel de Ville et Rue Élie Reynier, Privas", recurring: "Mercredi et samedi, 7h-12h", description: "Le marché hebdomadaire de la préfecture de l'Ardèche." },
  ],
  charleville: [
    { title: "Marché des Halles / Place Nevers", place: "Place Nevers, Charleville-Mézières", recurring: "Mardi, jeudi et samedi, 8h-13h", description: "Le marché couvert du centre de Charleville-Mézières." },
    { title: "Marché de la Ronde Couture", place: "Quartier Ronde Couture, Charleville-Mézières", recurring: "Dimanche matin, jusqu'à 13h", description: "Le marché dominical du quartier de la Ronde Couture." },
  ],
  tulle: [
    { title: "Marché de Tulle", place: "Cathédrale et quartier de la Gare, Tulle", recurring: "Mercredi et samedi, 8h-13h", description: "Le marché hebdomadaire de la préfecture de la Corrèze." },
  ],
  gueret: [
    { title: "Marché de Guéret", place: "Place Bonnyaud, Guéret", recurring: "Jeudi et samedi, 8h-13h", description: "Le marché hebdomadaire du centre de Guéret." },
  ],
  lons: [
    { title: "Marché place de Verdun", place: "Place de Verdun, Lons-le-Saunier", recurring: "Jeudi matin", description: "Le marché alimentaire du jeudi à Lons-le-Saunier." },
    { title: "Marché cours Sully", place: "Cours Sully, Lons-le-Saunier", recurring: "Samedi, 8h-13h", description: "Le grand marché du samedi de Lons-le-Saunier." },
  ],
  montdemarsan: [
    { title: "Marché Saint-Roch", place: "Marché Saint-Roch, Mont-de-Marsan", recurring: "Mardi et samedi matin", description: "Le marché traditionnel de Mont-de-Marsan, avec les Arènes le mardi." },
  ],
  mende: [
    { title: "Marché de Mende", place: "Place Urbain V et Place Chaptal, Mende", recurring: "Samedi, 7h-12h", description: "Le marché de producteurs de la préfecture de la Lozère." },
  ],
  stlo: [
    { title: "Marché de Saint-Lô", place: "Place de Gaulle, Saint-Lô", recurring: "Vendredi et samedi, 8h-13h", description: "Le marché hebdomadaire du centre de Saint-Lô." },
  ],
  chalons: [
    { title: "Marché de Châlons-en-Champagne", place: "Place Godart (Halles du Marché), Châlons-en-Champagne", recurring: "Mercredi, samedi et dimanche matin", description: "Le marché couvert historique de Châlons-en-Champagne." },
  ],
  chaumont: [
    { title: "Marché des Halles de Chaumont", place: "Les Halles, 21 Rue Georges Clémenceau, Chaumont", recurring: "Mercredi et samedi, 7h30-13h (grand marché le samedi)", description: "Le marché couvert de Chaumont, en Haute-Marne." },
  ],
  barleduc: [
    { title: "Marché couvert de Bar-le-Duc", place: "Marché couvert, Bar-le-Duc", recurring: "Mardi, jeudi et samedi, 7h15-12h30", description: "Le marché couvert de la préfecture de la Meuse." },
  ],
  alencon: [
    { title: "Marché de la Magdeleine", place: "Place de la Magdeleine, Alençon", recurring: "Jeudi et samedi matin", description: "Le plus grand marché d'Alençon, au pied de Notre-Dame." },
    { title: "Marché de Courteille", place: "Place du Point du Jour, Alençon", recurring: "Dimanche matin", description: "Le marché alimentaire du quartier de Courteille." },
  ],
  vesoul: [
    { title: "Marché des Halles de Vesoul", place: "Places Pierre-Rénet et République, Vesoul", recurring: "Jeudi et samedi matin", description: "Le marché couvert de Vesoul, jusqu'à 250 exposants le jeudi en été." },
  ],
  epinal: [
    { title: "Marché couvert d'Épinal", place: "Rue de la Comédie, Épinal", recurring: "Du mardi au samedi, horaires variables (env. 6h30-19h selon jours)", description: "Le marché couvert quotidien du centre d'Épinal." },
  ],
  bobigny: [
    { title: "Marché de La Ferme", place: "Rue de Normandie, Bobigny", recurring: "Mercredi et samedi matin", description: "Le marché couvert de La Ferme à Bobigny." },
    { title: "Marché Édouard-Vaillant", place: "Rue de Vienne, Bobigny", recurring: "Mardi, jeudi et dimanche matin", description: "Le marché couvert Édouard-Vaillant à Bobigny." },
  ],
  basseterre: [
    { title: "Marché de Basse-Terre", place: "Centre-ville, Basse-Terre", recurring: "Tous les jours dès 6h, particulièrement animé le samedi matin", description: "Le marché coloré du centre-ville de Basse-Terre, en Guadeloupe." },
  ],
  cayenne: [
    { title: "Marché Central de Cayenne", place: "Place du Coq, Cayenne", recurring: "Mercredi, vendredi et samedi, 4h-14h", description: "Le marché central de Cayenne, en Guyane." },
  ],
  stdenisreunion: [
    { title: "Marché du Chaudron", place: "Le Chaudron, Saint-Denis, La Réunion", recurring: "Mercredi et dimanche matin, environ 6h-12h", description: "Un des grands marchés forains de Saint-Denis de La Réunion." },
  ],
  mamoudzou: [
    { title: "Marché de Mamoudzou", place: "Boulevard Halidi-Selemani, Mamoudzou", recurring: "Du lundi au samedi, 8h-20h (fermé le dimanche)", description: "Le grand marché couvert de Mamoudzou, à Mayotte." },
  ],
  dieppe: [
    { title: "Grand marché de Dieppe", place: "Place Nationale et Grande Rue, Dieppe", recurring: "Samedi matin", description: "Le grand marché hebdomadaire du centre de Dieppe." },
  ],
  dunkerque: [
    { title: "Marché du Centre-Ville", place: "Centre-ville, Dunkerque", recurring: "Mercredi matin, environ 200 exposants", description: "Le grand marché du centre-ville de Dunkerque." },
    { title: "Marché de Malo-les-Bains", place: "Malo-les-Bains, Dunkerque", recurring: "Mardi matin, environ 60 exposants", description: "Le marché du quartier balnéaire de Malo-les-Bains." },
  ],
  boulognesurmer: [
    { title: "Marché Place Dalton", place: "Place Dalton, Boulogne-sur-Mer", recurring: "Mercredi et samedi matin, 8h-12h30", description: "Le marché traditionnel devant l'église Saint-Nicolas." },
    { title: "Marché Quai Gambetta", place: "Quai Gambetta, Boulogne-sur-Mer", recurring: "Dimanche matin, 8h-12h30", description: "Le marché du dimanche face aux étals de poissons du quai Gambetta." },
  ],
  verdun: [
    { title: "Marché couvert de Verdun", place: "Marché couvert, Verdun", recurring: "Vendredi matin, 8h-13h", description: "Le marché couvert hebdomadaire de Verdun." },
  ],
  beaune: [
    { title: "Marché de Beaune", place: "Halles de Beaune, Place de la Halle, Place Fleury, Beaune", recurring: "Samedi, 8h-12h", description: "Le grand marché de Beaune, environ 180 exposants." },
  ],
  annemasse: [
    { title: "Marché Place de la Libération", place: "Place de la Libération, Annemasse", recurring: "Mardi et vendredi, 8h-12h30", description: "Le grand marché du centre-ville d'Annemasse, plus de 200 exposants." },
    { title: "Marché du Perrier", place: "Places du Jumelage et Jean Jaurès, Annemasse", recurring: "Mercredi, 8h-12h30", description: "Le marché du quartier du Perrier à Annemasse." },
  ],
  sete: [
    { title: "Marché du centre-ville", place: "Centre-ville, Sète", recurring: "Lundi, mercredi et vendredi matin", description: "Les marchés hebdomadaires du centre-ville de Sète." },
  ],
  laroche: [
    { title: "Marché des Halles", place: "Place du Marché, La Roche-sur-Yon", recurring: "Tous les jours sauf lundi et mercredi, 8h-13h (7h le samedi)", description: "Le plus grand marché de produits frais de Vendée, certifié Qualité Marché." },
  ],
};
function buildMarketEvents(villes){
  const results = [];
  (villes || Object.keys(CITY_MARKETS)).forEach(cityKey => {
    const cityCoords = CITIES[cityKey];
    if (!cityCoords) return;
    CITY_MARKETS[cityKey].forEach((m, i) => {
      const angle = (i / Math.max(CITY_MARKETS[cityKey].length, 1)) * Math.PI * 2;
      results.push({
        id: "market-" + cityKey + "-" + i,
        isPlace: true,
        scene: "marche",
        city: cityKey,
        category: "Marché",
        title: m.title,
        date: null,
        time: "",
        recurring: m.recurring,
        place: m.place,
        lat: cityCoords.lat + Math.cos(angle) * 0.004,
        lng: cityCoords.lng + Math.sin(angle) * 0.004,
        price: "Gratuit / accès libre",
        thumb: "",
        description: m.description || "",
      });
    });
  });
  return results;
}
const MARKET_EVENTS = buildMarketEvents();

// Annonces publiées en série par un même organisateur (même texte dans des centaines de villes) : masquées à l'AFFICHAGE.
// Les données des robots ne changent pas. Une fiche déjà en favori ou reçue par lien s'ouvre toujours (findEventById).
// Pour tout annuler : vider cette règle ici et dans sejour.js, city-pages.js, nouvel-an-pages.js, weekend-push.js.
const EN_SERIE = /openagenda\.com\/randodate\//i;
const __sansSerie = new WeakMap();
function sansSerie(list){
  let out = __sansSerie.get(list);
  if (!out || out.n !== list.length){ out = { n: list.length, l: list.filter(e => !(e && EN_SERIE.test(e.link || ""))) }; __sansSerie.set(list, out); }
  return out.l;
}
// sortie proposée dans une commune loin de nos villes (publier-evenement.js) : visible autour de cette commune, pas dans la liste de la ville.
// Gardée pour son lien partagé et les favoris (sa fiche : findEventById). nouveau/vitesse.js refait la liste quand cette réponse change.
const LIEN_EV = new URLSearchParams(location.search).get("ev");
function communeVisible(e){ return !e.loin || !!state.userPos || e.id === LIEN_EV || state.favorites.has(e.id); }
// Agendas OpenAgenda lus en direct (« oa-123 ») : la même sortie est souvent déjà dans nos fichiers (« oa-123-2027-01-05 »), avec son prix, ses vraies dates
// et nos corrections. On garde alors seulement celle de nos fichiers ; une sortie donnée par deux agendas n'est montrée qu'une fois (2 janv. 2027).
// Un ancien favori ou un lien partagé « oa-123 » ouvre la fiche gardée (findEventById). Pour annuler : remettre sansSerie(state.openAgendaEvents) ci-dessous.
const OA_NOS_FICHES = /^(oa-\d+)-\d{4}-\d{2}-\d{2}/, OA_DIRECT = /^oa-\d+$/;
let __directs = { a: null, b: null, n: -1, l: [] };
function directsNouveaux(){
  const a = state.openAgendaEvents, b = state.dataTourismeEvents;
  if (__directs.a === a && __directs.b === b && __directs.n === b.length) return __directs.l;
  const vus = new Set();
  if (a.length) for (const e of b) for (const i of eventIdsOf(e)) { const m = OA_NOS_FICHES.exec(i); if (m) vus.add(m[1]); }
  const l = sansSerie(a).filter(e => { if (!OA_DIRECT.test(e.id)) return true; if (vus.has(e.id)) return false; vus.add(e.id); return true; });
  __directs = { a, b, n: b.length, l };
  return l;
}
function allEvents(){
  return [...SEED_EVENTS, ...state.localEvents, ...directsNouveaux(), ...state.communityEvents.filter(communeVisible), ...state.brocanteEvents, ...sansSerie(state.dataTourismeEvents), ...state.dataTourismePlaces, ...state.osmBars, ...PLACE_EVENTS, ...MARKET_EVENTS];
}
 
// ---- geo helpers ----
function haversineKm(lat1, lng1, lat2, lng2){
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat/2)**2 +
            Math.cos(lat1*Math.PI/180) * Math.cos(lat2*Math.PI/180) *
            Math.sin(dLng/2)**2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}
function referencePoint(){
  if (state.userPos) return state.userPos;
  return CITIES[state.city];
}
function nearestCityKey(){
  let closest = null;
  let closestDist = Infinity;
  Object.keys(CITIES).forEach(key => {
    const c = CITIES[key];
    const d = haversineKm(state.userPos.lat, state.userPos.lng, c.lat, c.lng);
    if (d < closestDist) {
      closestDist = d;
      closest = key;
    }
  });
  return closest;
}
 
function distanceToEvent(ev){
  const ref = referencePoint();
  return haversineKm(ref.lat, ref.lng, ev.lat, ev.lng);
}

// ---- itinéraire à pied intégré (carte + tracé réel via OpenRouteService, repli ligne droite) ----
const ORS_WORKER_URL = "https://whazup-itineraire-1204.ericbrunebarbe.workers.dev/route";
let __itineraryMap = null;
let __itineraryMarkers = null;

function openItinerary(){
  if (window.__wzOpenRoute) return window.__wzOpenRoute();
  const ev = allEvents().find(e => e.id === state.currentEventId);
  if (!ev || !ev.lat || !ev.lng) return;
  const modal = document.getElementById("itinerary-modal");
  if (!modal) {
    window.open("https://www.google.com/maps/dir/?api=1&destination=" + ev.lat + "," + ev.lng, "_blank");
    return;
  }
  modal.classList.remove("hidden");
  const gmapsBtn = document.getElementById("itinerary-gmaps-btn");
  if (gmapsBtn) gmapsBtn.href = "https://www.google.com/maps/dir/?api=1&destination=" + ev.lat + "," + ev.lng;

  const statusEl = document.getElementById("itinerary-status");
  if (statusEl) statusEl.textContent = "Calcul de l'itinéraire…";

  if (state.userPos) {
    fetchAndDrawItinerary(state.userPos, ev);
  } else if (navigator.geolocation) {
    if (statusEl) statusEl.textContent = "Localisation en cours…";
    navigator.geolocation.getCurrentPosition(
      function(pos){
        state.userPos = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        fetchAndDrawItinerary(state.userPos, ev);
      },
      function(){
        showItineraryFallback(ev, "Active la localisation pour voir le trajet à pied.");
      },
      { timeout: 8000 }
    );
  } else {
    showItineraryFallback(ev, "Localisation non disponible sur cet appareil.");
  }
}

function closeItineraryModal(){
  const modal = document.getElementById("itinerary-modal");
  if (modal) modal.classList.add("hidden");
}

function ensureItineraryMap(){
  const mapEl = document.getElementById("itinerary-map");
  if (!mapEl || typeof L === "undefined") return null;
  if (!__itineraryMap) {
    __itineraryMap = L.map("itinerary-map");
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "© OpenStreetMap",
      maxZoom: 19,
    }).addTo(__itineraryMap);
    __itineraryMarkers = L.layerGroup().addTo(__itineraryMap);
  }
  return __itineraryMap;
}

function showItineraryFallback(ev, message){
  const statusEl = document.getElementById("itinerary-status");
  const dist = distanceToEvent(ev);
  const mins = walkMinutes(dist);
  if (statusEl) {
    statusEl.textContent = (message ? message + " " : "") + "Distance à vol d'oiseau : " + formatRadius(dist) + " (~" + mins + " min à pied).";
  }
  const map = ensureItineraryMap();
  if (!map) return;
  __itineraryMarkers.clearLayers();
  const ref = referencePoint();
  L.marker([ref.lat, ref.lng], { icon: userLocationIcon() }).addTo(__itineraryMarkers);
  L.marker([ev.lat, ev.lng]).addTo(__itineraryMarkers);
  const line = L.polyline([[ref.lat, ref.lng], [ev.lat, ev.lng]], { color: "#E85D3D", weight: 3, dashArray: "6 6" }).addTo(__itineraryMarkers);
  map.fitBounds(line.getBounds(), { padding: [30, 30] });
  setTimeout(function(){ if (__itineraryMap) __itineraryMap.invalidateSize(); }, 80);
}

function fetchAndDrawItinerary(from, ev){
  const statusEl = document.getElementById("itinerary-status");
  fetch(ORS_WORKER_URL + "?from=" + from.lat + "," + from.lng + "&to=" + ev.lat + "," + ev.lng)
    .then(function(res){ return res.json().then(function(data){ return { ok: res.ok, data: data }; }); })
    .then(function(result){
      if (!result.ok || !result.data || !result.data.coordinates) {
        showItineraryFallback(ev, "Itinéraire à pied indisponible pour le moment.");
        return;
      }
      const data = result.data;
      const map = ensureItineraryMap();
      if (!map) return;
      __itineraryMarkers.clearLayers();
      const latlngs = data.coordinates.map(function(c){ return [c[1], c[0]]; });
      L.marker([from.lat, from.lng], { icon: userLocationIcon() }).addTo(__itineraryMarkers);
      L.marker([ev.lat, ev.lng]).addTo(__itineraryMarkers);
      const line = L.polyline(latlngs, { color: "#E85D3D", weight: 4 }).addTo(__itineraryMarkers);
      map.fitBounds(line.getBounds(), { padding: [30, 30] });
      setTimeout(function(){ if (__itineraryMap) __itineraryMap.invalidateSize(); }, 80);
      const km = Math.round((data.distanceMeters / 1000) * 10) / 10;
      const mins = Math.round(data.durationSeconds / 60);
      if (statusEl) statusEl.textContent = "🚶 " + km + " km · ~" + mins + " min à pied";
    })
    .catch(function(){
      showItineraryFallback(ev, "Itinéraire à pied indisponible pour le moment.");
    });
}
 
// ---- anciens identifiants (protection des favoris) ----
// Quand deux fiches identiques ont été fusionnées (split-data.js), la fiche gardée liste dans « anciensIds »
// les identifiants des fiches retirées. Un favori, un « j'y suis allé », un « intéressé(e) » ou un lien partagé
// qui pointe vers un ancien identifiant retrouve ainsi la fiche gardée. Lecture seulement : rien n'est réécrit
// dans les favoris enregistrés (téléphone ou compte).
var __wzAliasMap = null, __wzAliasKey = "";
function eventAliasMap(){
  const all = allEvents();
  const key = all.length + "|" + (all[0] && all[0].id) + "|" + (all.length && all[all.length - 1].id);
  if (__wzAliasMap && __wzAliasKey === key) return __wzAliasMap;
  __wzAliasMap = new Map(); __wzAliasKey = key;
  for (const ev of all) if (Array.isArray(ev.anciensIds)) for (const old of ev.anciensIds) if (!__wzAliasMap.has(old)) __wzAliasMap.set(old, ev);
  return __wzAliasMap;
}
// la fiche d'un identifiant, actuel ou ancien (null si introuvable)
// « Que faire à Paris » (lot 2C bis) : jusqu'au 04/12/2026 l'identifiant contenait la date du jour (« pq-127145-2026-11-20 »)
// et changeait chaque jour ; il est maintenant stable (« pq-127145 »). Un ancien identifiant daté, de n'importe quel jour,
// retrouve donc la fiche stable.
const PQ_DATED = /^(pq-.+)-\d{4}-\d{2}-\d{2}$/;
function findEventById(id){
  if (id == null || id === "") return null;
  const all = allEvents();
  const hit = all.find(e => e.id === id) || eventAliasMap().get(String(id)) || state.dataTourismeEvents.find(e => e.id === id) || state.communityEvents.find(e => e.loin && e.id === id);
  if (hit) return hit;
  if (OA_DIRECT.test(id)) return all.filter(e => eventIdsOf(e).some(i => String(i).startsWith(id + "-"))).sort((a, b) => String(a.date).localeCompare(String(b.date)))[0] || null;
  const m = PQ_DATED.exec(String(id));
  return m ? (all.find(e => e.id === m[1]) || null) : null;
}
// tous les identifiants d'une fiche : le sien et ses anciens
function eventIdsOf(ev){ return ev ? [ev.id].concat(Array.isArray(ev.anciensIds) ? ev.anciensIds : []) : []; }
// la liste (favoris, « j'y suis allé »…) contient-elle cette fiche, sous son identifiant ou un ancien ?
function setHasEvent(set, ev){
  if (!ev) return false;
  if (eventIdsOf(ev).some(i => { if (set.has(i)) return true; const m = OA_NOS_FICHES.exec(i); return !!m && set.has(m[1]); })) return true;
  if (!/^pq-/.test(ev.id) || PQ_DATED.test(ev.id) || !set.size) return false;
  const pre = ev.id + "-";
  for (const x of set) if (typeof x === "string" && x.startsWith(pre) && /^\d{4}-\d{2}-\d{2}$/.test(x.slice(pre.length))) return true;
  return false;
}
window.__wzFindEvent = findEventById;
window.__wzEventIds = eventIdsOf;

// ---- local persistence (this browser only, no server yet) ----
function loadFavorites(){
  try { return new Set(JSON.parse(localStorage.getItem("wh_favorites") || "[]")); }
  catch(e){ return new Set(); }
}
function saveFavorites(){
  localStorage.setItem("wh_favorites", JSON.stringify([...state.favorites]));
  majCompteurs();
  if (window.__nvSync) try { window.__nvSync(); } catch (e) {}   // le nombre du cœur en haut, tout de suite, même depuis une fiche (nouveau.js)
  syncToCloud();
}
function loadLocalEvents(){
  try { return JSON.parse(localStorage.getItem("wh_local_events") || "[]"); }
  catch(e){ return []; }
}
function saveLocalEvents(){
  localStorage.setItem("wh_local_events", JSON.stringify(state.localEvents));
}
 
// ---- date du jour à Paris ----
// « Aujourd'hui » se calcule à l'heure de Paris, pas en UTC : entre minuit et 1 h (2 h en été),
// l'heure UTC est encore la veille. parisIsoDate(0) = aujourd'hui, (1) = demain, (7) = dans 7 jours,
// au format AAAA-MM-JJ. Résultat gardé une minute (la fonction est appelée pour chaque événement).
// (var : utilisable même si une fonction plus haut dans le fichier l'appelle pendant le chargement)
var __parisFmt = null, __parisCache = null, __parisCacheMin = -1;
// Outre-mer : un téléphone réglé à l'heure du territoire garde SA date. Avec celle de Paris, le site passait à « demain » dès 19 h aux Antilles et 20 h en Guyane (2 janvier 2027).
// Ailleurs, rien ne change. Les noms en double sont ceux que certains téléphones donnent au même fuseau.
var __OUTRE_MER = /^(America\/(Martinique|Guadeloupe|Port_of_Spain|Puerto_Rico|Marigot|St_Barthelemy|Cayenne|Miquelon)|Indian\/(Reunion|Mayotte)|Pacific\/(Noumea|Tahiti|Marquesas|Gambier|Wallis))$/;
window.__wzFuseau = (function () { try { var z = Intl.DateTimeFormat().resolvedOptions().timeZone; return __OUTRE_MER.test(z) ? z : "Europe/Paris"; } catch (e) { return "Europe/Paris"; } })();
function parisIsoDate(days){
  days = days || 0;
  const now = Date.now(), min = Math.floor(now / 60000);
  if (!__parisCache || min !== __parisCacheMin) { __parisCacheMin = min; __parisCache = {}; }
  if (__parisCache[days]) return __parisCache[days];
  let y, m, d;
  try {
    if (!__parisFmt) __parisFmt = new Intl.DateTimeFormat("en-CA", { timeZone: window.__wzFuseau || "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" });
    const parts = {};
    __parisFmt.formatToParts(new Date(now)).forEach(p => { parts[p.type] = p.value; });
    y = +parts.year; m = +parts.month; d = +parts.day;
  } catch (e) {
    const l = new Date(now); y = l.getFullYear(); m = l.getMonth() + 1; d = l.getDate(); // repli : heure du téléphone
  }
  return (__parisCache[days] = new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10));
}
window.__wzParisIso = parisIsoDate;
// date du jour à Paris et règle « Ce soir » (lot 2A) : mêmes règles partout, même si ce fichier se charge avant app.js
window.__wzIsoDay = window.__wzIsoDay || function (n) {
  n = n || 0;
  if (typeof window.__wzParisIso === "function") return window.__wzParisIso(n);
  try {
    var p = {};
    new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
    return new Date(Date.UTC(+p.year, +p.month - 1, +p.day + n)).toISOString().slice(0, 10);
  } catch (e) { var l = new Date(); return new Date(Date.UTC(l.getFullYear(), l.getMonth(), l.getDate() + n)).toISOString().slice(0, 10); }
};
// « Ce soir » = aujourd'hui (Paris), début à 17 h ou après, ou heure de fin après 18 h (« 14:00-23:00 »).
// Sans heure, ou à « 00:00 » (heure inconnue) : pas dans « Ce soir » (toujours visible dans « Aujourd'hui »).
window.__wzIsTonight = window.__wzIsTonight || function (ev, today) {
  if (!ev || ev.isPlace || ev.date !== (today || window.__wzIsoDay(0))) return false;
  var t = String(ev.time || ""), re = /(\d{1,2})\s*[:h]\s*(\d{2})?/g, m, hm = [];
  while ((m = re.exec(t)) && hm.length < 2) { var h = +m[1], mi = +(m[2] || 0); if (h < 24 && mi < 60) hm.push(h * 60 + mi); }
  if (!hm.length || /^\s*00:00\s*$/.test(t)) return false;
  if (hm[0] >= 17 * 60) return true;
  if (hm.length > 1) { var end = hm[1] <= hm[0] ? hm[1] + 1440 : hm[1]; return end > 18 * 60; }
  return false;
};

// ---- filtering ----
function matchesPeriod(ev, period){
  if (!period) return true;
  if (ev.isPlace) return true;
  const todayIso = parisIsoDate(0);
  const tomorrowIso = parisIsoDate(1);
  const weekLimit = parisIsoDate(7);
  if (period === "today") return ev.date === todayIso;
  if (period === "tonight") return window.__wzIsTonight(ev, todayIso);
  if (period === "tomorrow") return ev.date === tomorrowIso;
  if (period === "week") return ev.date >= todayIso && ev.date <= weekLimit;
  if (period === "later") return ev.date > weekLimit;
  return true;
}
 
// Une dizaine de modules demandent cette liste à chaque affichage (11 000 fiches recopiées à chaque fois à Paris) : elle est gardée
// quelques secondes tant que rien n'a changé (mêmes fiches, mêmes photos et textes, même ville, mêmes filtres, même jour).
let __visGarde = null;
function baseVisibleEvents(){
  const tout = allEvents(), p = state.userPos, g = __visGarde;
  const cle = [state.city, p ? p.lat + "," + p.lng : "", state.radiusKm, [...state.selectedCategories].join("|"), state.selectedArrondissement || "", parisIsoDate(0),
    !p && window.__wzNeighbors ? window.__wzNeighbors(state.city).join() : "", !p && window.__wzConcertsAutour ? window.__wzConcertsAutour(state.city).join() : ""].join("#");
  if (g && g.cle === cle && Date.now() - g.quand < 10000 && g.tout.length === tout.length && tout.every((ev, i) => ev === g.tout[i] && ev.photo === g.photos[i] && ev.description === g.textes[i])) return g.liste.slice();
  const liste = calcVisibleEvents(tout);
  __visGarde = { cle, tout: tout.slice(), photos: tout.map(ev => ev.photo), textes: tout.map(ev => ev.description), liste, quand: Date.now() };
  return liste.slice();
}
function calcVisibleEvents(tout){
  const ref = referencePoint();
  const nbTowns = (!state.userPos && window.__wzNeighbors) ? window.__wzNeighbors(state.city) : [];
  // peu de concerts et de soirées ici : ceux des grandes villes proches (data-loader.js)
  const caTowns = (!state.userPos && window.__wzConcertsAutour) ? window.__wzConcertsAutour(state.city) : [];
  const preFiltered = state.userPos ? tout : tout.filter(ev => !(ev.commune && ev.loin) && (ev.city === state.city || (nbTowns.length && !ev.isPlace && !ev.isBar && nbTowns.indexOf(ev.city) >= 0 && haversineKm(ref.lat, ref.lng, ev.lat, ev.lng) <= 45) || (caTowns.length && (ev.category === "Musique" || ev.category === "Soirée") && !ev.isPlace && !ev.isBar && caTowns.indexOf(ev.city) >= 0 && haversineKm(ref.lat, ref.lng, ev.lat, ev.lng) <= 60)));
  return preFiltered
    .map(ev => ({ ...ev, distance: haversineKm(ref.lat, ref.lng, ev.lat, ev.lng), wzVoisine: caTowns.length > 0 && nbTowns.indexOf(ev.city) < 0 && caTowns.indexOf(ev.city) >= 0 }))
    .filter(ev => state.userPos ? ev.distance <= state.radiusKm : true)
    .filter(ev => state.selectedCategories.size === 0 || state.selectedCategories.has(ev.category))
    .filter(ev => !state.selectedArrondissement || ev.arrondissement === state.selectedArrondissement);
}
function visibleEvents(){
  const today = parisIsoDate(0);
  return baseVisibleEvents()
    .filter((ev) => matchesPeriod(ev, state.selectedPeriod))
    .filter((ev) => ev.isPlace || !ev.date || ev.date >= today)
    .sort((a, b) => {
      const aDate = !a.isPlace && a.date ? a.date : "9999-99-99";
      const bDate = !b.isPlace && b.date ? b.date : "9999-99-99";
      if (aDate !== bDate) return aDate < bDate ? -1 : 1;
      // le même jour : d'abord les sorties avec une vraie photo, les illustrations à la fin
      const aT = photoTier(a), bT = photoTier(b);
      if (aT !== bT) return aT - bT;
      return a.distance - b.distance;
    });
}
function photoTier(ev){
  if (!ev.photo) return 2;
  if (ev.photoGeneric) return 2;
  if (ev.photoVenue || ev.photoArtist || ev.photoOrganizer) return 1;
  return 0;
}
// Affiche le rayon en mètres si < 1 km, sinon en km.
function formatRadius(km){
  if (km < 1) return Math.round(km * 1000) + " m";
  return (Math.round(km * 10) / 10) + " km";
}
// Lot 2C : marchés, expos, événements de plusieurs jours — « Mar. et ven. matin, jusqu'au 24/12 » au lieu d'une date unique
// (null pour un événement d'un seul jour : l'affichage habituel reste)
function recurrenceLabel(ev){
  try { return (window.WzRecurrence && ev && !ev.isPlace) ? window.WzRecurrence.label(ev, parisIsoDate(0)) : null; } catch (e) { return null; }
}
// Le jour noté sur la fiche s'il est vraiment un jour d'ouverture, sinon le prochain ; "" s'il n'y en a plus avant la fin (marché du dimanche valable jusqu'au jeudi 31 décembre)
function prochaineOuverture(ev){
  const R = window.WzRecurrence; const auj = parisIsoDate(0); if (!R || !R.hasRecurrence(ev) || (ev.date >= auj && R.isOpenOn(ev, ev.date))) return ev.date;
  return R.nextOpening(ev, auj) || "";
}
window.wzProchaineOuverture = prochaineOuverture;
// Heure absente de la source : on le dit, au lieu de laisser un blanc (demande d'Eric).
const HEURE_INCONNUE = "Horaire : voir avec l'organisateur";
function heureInconnue(ev){ return !!ev && !ev.isPlace && (!ev.time || ev.time === "00:00") && !(ev.horaires && ev.horaires.debut); }
function heureOuInfo(ev){ return ev.time || HEURE_INCONNUE; }
window.wzHeureInconnue = heureInconnue; window.WZ_HEURE_INCONNUE = HEURE_INCONNUE;
function formatDate(iso){
  const d = new Date(iso + "T00:00:00");
  const o = { weekday: "long", day: "numeric", month: "long" };
  if (Math.abs(d - Date.now()) > 150 * 86400000) o.year = "numeric"; // année affichée si l'événement est loin
  return d.toLocaleDateString("fr-FR", o);
}
 
// ---- rendering ----
const CATEGORY_COLORS = {"Musique":"#9D4EDD","Théâtre":"#E85D3D","Soirée":"#E63980","Festival":"#F4A261","Expo":"#2A9D8F","Sport":"#2A9D5C","Marché":"#3498DB","À voir":"#457B9D","Bar":"#C1440E","Brocante":"#8B5E3C","Bons plans":"#C9A227"};
const CATEGORY_ICONS = {"Musique":"🎵","Théâtre":"🎭","Soirée":"🎟️","Festival":"🎪","Expo":"🖼️","Sport":"⚽","Marché":"🛍️","À voir":"🏛️","Bar":"🍸","Brocante":"🧺","Bons plans":"🏷️"};
const CATEGORY_LABELS = {"À voir":"Musées", "Soirée":"Culture"};
// ---- vraies photos (libres de droit, Pexels) pour la grille d'icônes de l'accueil ----
const CATEGORY_PHOTOS = {
  "Musique": "https://images.pexels.com/photos/1190295/pexels-photo-1190295.jpeg?auto=compress&cs=tinysrgb&w=200",
  "Marché": "https://images.pexels.com/photos/2448523/pexels-photo-2448523.jpeg?auto=compress&cs=tinysrgb&w=200",
  "Brocante": "https://images.pexels.com/photos/17351233/pexels-photo-17351233.jpeg?auto=compress&cs=tinysrgb&w=200",
  "Festival": "https://images.pexels.com/photos/12657546/pexels-photo-12657546.jpeg?auto=compress&cs=tinysrgb&w=200",
  "Sport": "https://images.pexels.com/photos/19347969/pexels-photo-19347969.jpeg?auto=compress&cs=tinysrgb&w=200",
  "Soirée": "https://images.pexels.com/photos/5156606/pexels-photo-5156606.jpeg?auto=compress&cs=tinysrgb&w=200",
  "Bar": "https://images.pexels.com/photos/29707925/pexels-photo-29707925.jpeg?auto=compress&cs=tinysrgb&w=200",
  "Expo": "https://images.pexels.com/photos/69903/pexels-photo-69903.jpeg?auto=compress&cs=tinysrgb&w=200",
  "À voir": "https://images.pexels.com/photos/29284804/pexels-photo-29284804.jpeg?auto=compress&cs=tinysrgb&w=200",
};
// ---- vignette photo d'un événement (photo propre, sinon photo de catégorie, sinon illustration) ----
// utilisée partout où une carte d'événement est affichée, pour ne jamais avoir à dupliquer cette logique.
// ---- type de tarif d'un événement (gratuit / inscription / payant), à partir du texte libre ev.price ----
function eventPriceType(ev){
  const p = (ev.price || "").toLowerCase().trim();
  // « Payant · les concerts ne sont pas gratuits… » est payant, même si le mot « gratuit » apparaît dans le texte
  if (p.startsWith("payant")) return "paid";
  if (/^gratuit|^entr[ée]e? libre|^acc[èe]s libre|^libre\.?$/.test(p)) return "free";
  // « Placement libre, 45 € » n'est pas gratuit ; « Prix libre, conseillé entre 8 et 15 € » : chacun donne ce qu'il veut ; « Tarif libre à partir de 12 € » : payant
  const montant = /[1-9]\d*(?:[.,]\d+)?\s*(?:€|euros?\b|eur\b)/.test(p);
  const prixLibre = /\b(prix|tarif|montant|participation|contribution) (est )?libre|\blibre (participation|et conscient)|\bchapeau\b/.test(p);
  if (montant) return prixLibre && !/[àa] partir de|\bmini/.test(p) ? "libre" : "paid";
  if (prixLibre) return "libre";
  if (p.includes("gratuit") || /\b(entr[ée]?e?|acc[èe]s) libre\b/.test(p)) return "free";
  if (p.includes("inscription")) return "inscription";
  return "paid";
}
function eventPhotoHTML(ev, extraImgStyle){
  const photo = ev.photo || CATEGORY_PHOTOS[ev.category] || "";
  const styleAttr = extraImgStyle ? ` style="${extraImgStyle}"` : "";
  return photo
    ? `<img src="${texteSur(photo)}" alt="${texteSur(ev.title)}" loading="lazy" referrerpolicy="no-referrer" data-scene="${texteSur(ev.scene)}"${styleAttr} onerror="this.outerHTML = window.sceneSVG(this.dataset.scene);">`
    : sceneSVG(ev.scene);
}
// ---- temps de marche estimé (en minutes) à partir d'une distance en km ----
// même formule utilisée partout où on affiche un temps de marche, pour ne plus la dupliquer.
function walkMinutes(distKm){
  return Math.max(2, Math.round((distKm * 12) / 5) * 5);
}
function userLocationIcon(){
  return L.divIcon({
    html: '<div class="user-loc-marker"><div class="user-loc-pulse"></div><div class="user-loc-dot"></div></div>',
    className: "",
    iconSize: [20, 20],
    iconAnchor: [10, 10],
  });
}
// ---- ligne compacte "à pied" utilisée par l'écran "Autour de moi" (photo, icône catégorie, prix, temps de marche) ----
// centralisée ici pour que ce format de carte ne soit plus construit qu'à un seul endroit.
function exploreRowHTML(ev, walkMin, isFirst, badgeHtml){
  const today = parisIsoDate(0);
  let dateLabel = "";
  if (ev.date) {
    const tomorrow = parisIsoDate(1);
    const rl = recurrenceLabel(ev);
    if (rl) dateLabel = rl;
    else {
    if (ev.date === today) dateLabel = "Aujourd'hui";
    else if (ev.date === tomorrow) dateLabel = "Demain";
    else dateLabel = formatDate(ev.date);
    dateLabel += " · " + heureOuInfo(ev);
    }
  }
  const icon = CATEGORY_ICONS[ev.category] || (typeof iconFor === "function" ? iconFor(ev.category) : "📌");
  const catColor = CATEGORY_COLORS[ev.category] || "#6C757D";
  const thumbSvg = eventPhotoHTML(ev, "width:100%;height:100%;object-fit:cover;display:block;");
  let priceLabel = "", priceBg = "";
  if (ev.price) {
    const priceType = eventPriceType(ev);
    if (priceType === "free") { priceLabel = "Gratuit"; priceBg = "#28C76F"; }
    else if (priceType === "libre") { priceLabel = "Prix libre"; priceBg = "#28C76F"; }
    else if (priceType === "inscription") { priceLabel = "Inscription"; priceBg = "linear-gradient(135deg,#A57CF7,#8B6CF2)"; }
    else { priceLabel = "Payant"; priceBg = "linear-gradient(135deg,#F2C879,#E85D3D)"; }
  }
  return (
    '<button class="explore-pick" data-id="' + ev.id +
    '" style="display:flex; align-items:flex-start; gap:12px; width:100%; text-align:left; background:none; border:none; padding:14px 0; cursor:pointer;' +
    (isFirst ? "" : "border-top:1px solid #eee;") +
    '">' +
    '<div style="position:relative; width:56px; height:56px; flex-shrink:0;">' +
        '<div class="thumb-shimmer" style="width:56px; height:56px; border-radius:14px; overflow:hidden;">' + thumbSvg + '</div>' +
    '<div style="position:absolute; top:-4px; left:-4px; width:22px; height:22px; border-radius:50%; background:' + catColor + '; display:flex; align-items:center; justify-content:center; font-size:11px; border:2px solid #fff; box-shadow:0 2px 4px rgba(0,0,0,0.2);">' + icon + '</div>' +
    '</div>' +
    '<div style="flex:1; min-width:0;">' +
    '<div style="display:flex; align-items:flex-start; justify-content:space-between; gap:8px;">' +
    '<div style="font-family:var(--font-display); font-size:13.5px; font-weight:600; color:#14213D; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">' + texteSur(ev.title) + '</div>' +
        (priceLabel ? '<div style="font-size:10px; font-weight:800; color:#fff; background:' + priceBg + '; padding:4px 9px; border-radius:999px; white-space:nowrap; flex-shrink:0;">' + priceLabel + '</div>' : '') +
    '</div>' +
    (badgeHtml ? '<div style="margin-top:3px;">' + badgeHtml + '</div>' : '') +
    (ev.place ? '<div style="font-size:11px; color:#999; margin-top:2px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">' + texteSur(ev.place) + '</div>' : '') +
    '<div style="display:flex; align-items:center; gap:8px; margin-top:4px;">' +
    '<span style="font-size:11px; color:#E85D3D; font-weight:600;">🚶 ' + walkMin + ' min</span>' +
    (dateLabel ? '<span style="font-size:11px; color:#888;">· ' + dateLabel + '</span>' : '') +
    '</div>' +
    '</div>' +
    '</button>'
  );
}
function toggleCategoryFilter(cat){
  // une seule catégorie à la fois : cliquer sur « Expo » remplace « Musique » ; recliquer sur la même la retire
  const only = state.selectedCategories.size === 1 && state.selectedCategories.has(cat);
  state.selectedCategories.clear();
  if (!only) state.selectedCategories.add(cat);
  renderCategoryChips();
  renderDiscover();
}

function renderCategoryChips(){
  const el = document.getElementById("category-chips");
  if (el) {
    el.innerHTML = "";
     CATEGORIES.forEach(cat => {
      const b = document.createElement("button");
      const active = state.selectedCategories.has(cat);
      b.className = "cat-chip" + (active ? " active" : "");
      const color = CATEGORY_COLORS[cat] || "#6C757D";
      const emoji = CATEGORY_ICONS[cat] || "📍";
      const photo = CATEGORY_PHOTOS[cat];
      const photoHTML = photo
        ? '<img src="' + photo + '" alt="" loading="lazy" onerror="this.remove();">'
        : '';
      b.innerHTML =
        '<span class="cat-chip-circle" style="background:' + color + ';' + (active ? '' : 'opacity:0.55;') + '">' +
          photoHTML +
          '<span class="cat-chip-emoji">' + emoji + '</span>' +
        '</span>' +
           '<span class="cat-chip-label">' + (CATEGORY_LABELS[cat] || cat) + '</span>';
      b.onclick = () => toggleCategoryFilter(cat);
      el.appendChild(b);
    });
  }

  // ---- barre d'icônes colorées bien visible en haut de l'écran d'accueil (identité visuelle "grille d'icônes") ----
  const quickEl = document.getElementById("home-category-quickbar");
  if (quickEl) {
    quickEl.innerHTML = "";
    CATEGORIES.forEach(cat => {
      const b = document.createElement("button");
      const active = state.selectedCategories.has(cat);
      b.type = "button";
      b.className = "quick-cat" + (active ? " active" : "");
      const color = CATEGORY_COLORS[cat] || "#6C757D";
      const emoji = CATEGORY_ICONS[cat] || "📍";
      const photo = CATEGORY_PHOTOS[cat];
      const photoHTML = photo
        ? '<img src="' + photo + '" alt="' + (CATEGORY_LABELS[cat] || cat) + '" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement(\'span\'),{className:\'quick-cat-emoji-fallback\',textContent:\'' + emoji + '\'}));">'
        : '<span class="quick-cat-emoji-fallback">' + emoji + '</span>';
      b.innerHTML =
        '<span class="quick-cat-circle' + (active ? ' active' : '') + '" style="--cat-color:' + color + ';">' +
          photoHTML +
          '<span class="quick-cat-badge">' + emoji + '</span>' +
        '</span>' +
        '<span class="quick-cat-label">' + (CATEGORY_LABELS[cat] || cat) + '</span>';
      b.onclick = () => toggleCategoryFilter(cat);
      quickEl.appendChild(b);
    });
  }
}
const CITY_PHOTOS = {
  aix: "photo-cours-mirabeau.jpg",
  st: "photo-le-port.jpg",
  ram: "photo-plage-pampelonne.jpg",
  ste: "photo-tour-carree.jpg",
  lcv: "photo-plage-gigaro.jpg",
  drag: "https://upload.wikimedia.org/wikipedia/commons/thumb/e/e8/Draguignan-tour-horloge-hiver.jpg/960px-Draguignan-tour-horloge-hiver.jpg",
  moug: "https://commons.wikimedia.org/wiki/Special:FilePath/Mougins_01_(cropped).jpg",
  mart: "https://commons.wikimedia.org/wiki/Special:FilePath/Martigues_-_Miroir_aux_Oiseaux.jpg",
  // mêmes photos que home-v2.js (jour, soir) : la première affichée était une image de 174 Ko, remplacée aussitôt
  paris: new Date().getHours() >= 18 || new Date().getHours() < 5 ? "photo-paris-pont-neuf-nuit.jpg" : "photo-paris-sainte-chapelle-jour.jpg",
  rennes: "https://commons.wikimedia.org/wiki/Special:FilePath/Vue_sud-ouest_de_la_place_du_parlement_de_Bretagne,_Rennes,_France.jpg",
  bordeaux: "https://commons.wikimedia.org/wiki/Special:FilePath/138_-_Place_de_la_Bourse_et_le_miroir_d'eau_-_Bordeaux.jpg",
  toulouse: "https://commons.wikimedia.org/wiki/Special:FilePath/Toulouse_Capitole_Night_Wikimedia_Commons.jpg",
    marseille: "https://commons.wikimedia.org/wiki/Special:FilePath/Notre-Dame_de_la_Garde_aerial_view_2020_(cropped).jpeg",
    sens: "https://commons.wikimedia.org/wiki/Special:FilePath/Cath%C3%A9drale_Saint-%C3%89tienne,_Sens-6998.jpg",
    brest: "https://commons.wikimedia.org/wiki/Special:FilePath/Chateau_de_Brest_et_Tour_Tanguy.jpg",
  lille: "https://commons.wikimedia.org/wiki/Special:FilePath/Lille_Grand_Place.JPG",
  dijon: "https://commons.wikimedia.org/wiki/Special:FilePath/Palais_des_ducs_et_des_%C3%A9tats_de_Bourgogne_Dijon.jpg",   chambery: "https://commons.wikimedia.org/wiki/Special:FilePath/Ch%C3%A2teau_des_Ducs_de_Savoie_-_Chamb%C3%A9ry.JPG",  rouen: "https://commons.wikimedia.org/wiki/Special:FilePath/Cath%C3%A9drale_de_Rouen.jpg",
  reims: "https://commons.wikimedia.org/wiki/Special:FilePath/Cath%C3%A9drale_Notre-Dame_de_Reims_(fa%C3%A7ade).jpg",
  montpellier: "https://commons.wikimedia.org/wiki/Special:FilePath/Montpellier_Place_de_la_Com%C3%A9die.jpg",
   angers: "https://commons.wikimedia.org/wiki/Special:FilePath/Ch%C3%A2teau_d%27Angers%2C_South_view_20170611_1.jpg",
  avignon: "https://commons.wikimedia.org/wiki/Special:FilePath/Palais_des_Papes%2CAvignon.JPG",
  strasbourg: "https://commons.wikimedia.org/wiki/Special:FilePath/Strasbourg_Cathedral_Exterior_-_Diliff.jpg", 
  nantes: "https://commons.wikimedia.org/wiki/Special:FilePath/Marit%C3%A9.jpg",
  metz: "https://commons.wikimedia.org/wiki/Special:FilePath/Centre_Pompidou-Metz_02.jpg",
   caen: "https://commons.wikimedia.org/wiki/Special:FilePath/Fa%C3%A7ade_sud_du_ch%C3%A2teau_de_Caen.JPG",
}; 
Object.keys(CITY_PHOTOS).forEach(function(k){
  const url = CITY_PHOTOS[k];
  if (url && url.indexOf("commons.wikimedia.org/wiki/Special:FilePath/") !== -1 && url.indexOf("?") === -1) {
    CITY_PHOTOS[k] = url + "?width=900";
  }
});
function renderLocateBar(){
    document.getElementById("locate-label").textContent = t("📍 Tu es à");
  document.getElementById("locate-value").textContent = state.userPos
    ? t("Ta position actuelle") + " (" + CITIES[nearestCityKey()].name + ")"
    : CITIES[state.city].name;
  document.querySelectorAll(".chip-btn[data-city]").forEach(b => {
    b.classList.toggle("active", !state.userPos && b.dataset.city === state.city);
  });
   const photoEl = document.getElementById("locate-bar-photo");
  const photoUrl = state.userPos ? CITY_PHOTOS[nearestCityKey()] : CITY_PHOTOS[state.city];
  if (photoUrl) {
    photoEl.style.backgroundImage = `url('${photoUrl}')`;
    photoEl.classList.add("visible");
  } else {
    photoEl.classList.remove("visible");
  }
  const accordion = document.getElementById("region-accordion");
  const hint = document.getElementById("locate-hint");
  if (accordion) accordion.classList.toggle("hidden", !!state.userPos);
  if (hint) hint.classList.toggle("hidden", !!state.userPos);
}
function renderCityInfo(){
  const el = document.getElementById("city-info");
  if (state.userPos){
    el.classList.add("hidden");
    return;
  }
  const baseInfo = CITY_INFO[state.city];
  if (!baseInfo) {
    // Pas encore de fiche descriptive préparée pour cette ville (une des nouvelles villes
    // ajoutées) : on masque simplement la carte plutôt que de planter sur des champs manquants.
    el.classList.add("hidden");
    el.innerHTML = "";
    return;
  }
  el.classList.remove("hidden");
  const enInfo = CITY_INFO_EN[state.city];
  const info = (currentLang.value === "en" && enInfo)
    ? { ...baseInfo, population: enInfo.population, desc: enInfo.desc, facts: enInfo.facts }
    : baseInfo;
  const name = CITIES[state.city].name;
  el.innerHTML = `
    <div class="ci-head">
      <span class="ci-name">${name}</span>
      <span class="ci-pop">👥 ${info.population}</span>
    </div>
    <p class="ci-desc">${info.desc}</p>
    <div class="ci-tags">${info.tags.map(t => `<button type="button" class="ci-tag" data-tag="${t}"><span class="ci-tag-ico">📷</span>${t}</button>`).join("")}</div>
    <div class="ci-facts">
      ${info.facts.map(f => `<div class="ci-fact"><span class="ico">${f.ico}</span><span>${f.text}</span></div>`).join("")}
    </div>
    <div class="ci-source">Sources : offices de tourisme, INSEE, Wikipédia.</div>
    <button type="button" class="btn-photos" id="btn-city-photos">📸 Mes photos de ${name}</button>
  `;
  el.querySelectorAll(".ci-tag").forEach(btn => {
    btn.onclick = () => openLandmark(btn.dataset.tag);
  });
  el.querySelector("#btn-city-photos").onclick = () => {
    if (window.__renderSouvenirsScreen) window.__renderSouvenirsScreen(state.city);
    else openPhotosView(state.city);
  };
}
 
let __discoverMap = null;
let __discoverMapMarkers = null;

function renderMap(events){
  const mapEl = document.getElementById("discover-leaflet-map");
  if (!mapEl || typeof L === "undefined") return;
  const ref = referencePoint();

  if (!__discoverMap) {
    __discoverMap = L.map("discover-leaflet-map");
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "© OpenStreetMap",
      maxZoom: 19,
    }).addTo(__discoverMap);
    __discoverMapMarkers = L.layerGroup().addTo(__discoverMap);
  }

  __discoverMap.setView([ref.lat, ref.lng], state.userPos ? 13 : 12);
  __discoverMapMarkers.clearLayers();

  if (state.userPos) {
    L.circle([ref.lat, ref.lng], { radius: state.radiusKm * 1000, color: "#c1440e", fillOpacity: 0.06, weight: 1.5, dashArray: "4 4" }).addTo(__discoverMapMarkers);
    L.marker([ref.lat, ref.lng], { icon: userLocationIcon() }).addTo(__discoverMapMarkers);
  }

  const withCoords = events.filter(ev => ev.lat && ev.lng);
  const seenCats = [];
  withCoords.forEach(ev => {
    if (seenCats.indexOf(ev.category) === -1) seenCats.push(ev.category);
    const color = CATEGORY_COLORS[ev.category] || "#6C757D";
    const emoji = CATEGORY_ICONS[ev.category] || "📍";
    const icon = L.divIcon({
      html:
        '<div style="position:relative; width:32px; height:40px;">' +
        '<div style="width:30px; height:30px; border-radius:50% 50% 50% 0; background:' + color + '; transform:rotate(-45deg); border:2.5px solid #fff; box-shadow:0 3px 6px rgba(0,0,0,0.4); position:absolute; top:0; left:1px;"></div>' +
        '<div style="position:absolute; top:0; left:1px; width:30px; height:30px; display:flex; align-items:center; justify-content:center; font-size:14px;">' + emoji + '</div>' +
        '</div>',
      className: "",
      iconSize: [32, 40],
      iconAnchor: [16, 40],
    });
    const marker = L.marker([ev.lat, ev.lng], { icon: icon }).addTo(__discoverMapMarkers);
    marker.on("click", () => openDetail(ev.id));
  });

  setTimeout(() => { if (__discoverMap) __discoverMap.invalidateSize(); }, 80);

  const legendEl = document.getElementById("discover-map-legend");
  if (legendEl) {
    legendEl.innerHTML = CATEGORIES.filter(c => seenCats.indexOf(c) !== -1).map(function (c) {
      const color = CATEGORY_COLORS[c] || "#6C757D";
      const emoji = CATEGORY_ICONS[c] || "📍";
      const label = CATEGORY_LABELS[c] || c;
      return '<span style="display:inline-flex; align-items:center; gap:5px; font-size:11px; font-weight:600; color:#14213D; background:rgba(0,0,0,0.04); padding:5px 10px; border-radius:999px;">' +
        '<span style="width:16px;height:16px;border-radius:50%;background:' + color + ';display:flex;align-items:center;justify-content:center;font-size:9px;">' + emoji + '</span>' + label + '</span>';
    }).join("");
  }

  const radiusLabelEl = document.getElementById("map-radius-label");
  if (radiusLabelEl) radiusLabelEl.textContent = state.userPos ? state.radiusKm : "";
  const radiusTagEl = document.getElementById("map-radius-tag");
  if (radiusTagEl) radiusTagEl.classList.toggle("hidden", !state.userPos);
}
 
// titre, lieu, rubrique : du texte, jamais du code de page ; « < », « & » et les guillemets s'affichent tels quels
function texteSur(t){ return String(t == null ? "" : t).replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";"); }
// « Duo Andaluz - Espace culturel du Vieux Lyon - Lyon » : la salle et la ville sont déjà écrites dessous (nouveau/selection.js)
function titreAffiche(ev){ try { return window.WzSelection ? WzSelection.titre(ev, true) : ev.title; } catch (e) { return ev.title; } }
function estComplet(ev){ return !!(window.WzSelection && WzSelection.complet && !ev.isPlace && WzSelection.complet(ev)); }
function eventCardHTML(ev){
  const distTxt = ev.distance != null ? ev.distance.toFixed(1).replace(".", ",") + (state.userPos ? " km" : " km du centre") : "";
   const dateTimeTxt = ev.isPlace ? (ev.recurring || "Horaires à vérifier") : (recurrenceLabel(ev) || (formatDate(ev.date) + " · " + heureOuInfo(ev)));
  const metaTxt = distTxt ? ("📍 " + distTxt + "  ·  🕐 " + dateTimeTxt) : ("🕐 " + dateTimeTxt);
  const thumbHTML = eventPhotoHTML(ev);
  const catColor = CATEGORY_COLORS[ev.category] || "#6C757D";
   const catIcon = CATEGORY_ICONS[ev.category] || "📍";
  const catLabel = ev.isPlace ? (ev.category === "Bar" || ev.category === "À voir" ? (ev.category === "Bar" ? "BAR" : "À VOIR") : ev.category.toUpperCase()) : ev.category;
  const venueTxt = !ev.place ? "" : window.WzRecurrence && window.WzRecurrence.lieu ? window.WzRecurrence.lieu(ev.place) : ev.place.split(",")[0];
   const priceType = eventPriceType(ev);
  const priceCls = priceType === "free" || priceType === "libre" ? "free" : priceType === "inscription" ? "inscr" : "paid";
  const priceLabel = priceType === "free" ? "Gratuit" : priceType === "libre" ? "Prix libre" : priceType === "inscription" ? "Inscription" : "Payant";
  return `
    <button class="event-card${ev.isPlace ? " event-card--place" : ""}" data-id="${texteSur(ev.id)}" data-cat="${texteSur(ev.category)}">
      <div class="thumb-wrap">
        <div class="thumb">${thumbHTML}</div>
        <div class="thumb-badge" style="background:${catColor};">${catIcon}</div>
      </div>
      <div class="info">
      <div class="cat" style="color:${catColor};">${texteSur(catLabel)}</div>
        <div class="title">${estComplet(ev) ? '<span class="wz-complet">Complet</span> ' : ""}${texteSur(titreAffiche(ev))}</div>
        ${venueTxt ? `<div class="venue">${texteSur(venueTxt)}</div>` : ""}
        <div class="meta">${texteSur(metaTxt)}</div>
      </div>
      <div class="dist ${priceCls}">${priceLabel}</div>
    </button>`;
}
 
function renderArrondissementFilter(){
  const row = document.getElementById("arrondissement-row");
  const select = document.getElementById("arrondissement-select");
  if (!row || !select) return;
 
  const isParis = !state.userPos && state.city === "paris";
  row.classList.toggle("hidden", !isParis);
  if (!isParis) return;
 
  const present = new Set(
    allEvents().filter(ev => ev.city === "paris" && ev.arrondissement).map(ev => ev.arrondissement)
  );
  const sorted = [...present].sort((a, b) => a - b);
  const current = select.value;
  select.innerHTML = '<option value="">Tous</option>' +
    sorted.map(n => `<option value="${n}">${n}ᵉ arrondissement</option>`).join("");
  select.value = sorted.includes(Number(current)) ? current : "";
}
 
function updateStatsBanner(events){
  const todayIso = parisIsoDate(0);
  const tomorrowIso = parisIsoDate(1);
  const weekLimit = parisIsoDate(7);
  const todayCount = events.filter(ev => ev.date === todayIso).length;
  const tomorrowCount = events.filter(ev => ev.date === tomorrowIso).length;
  const weekCount = events.filter(ev => ev.date >= todayIso && ev.date <= weekLimit).length;
  const laterCount = events.filter(ev => ev.date > weekLimit).length;
  const elToday = document.getElementById("stat-today");
  const elTomorrow = document.getElementById("stat-tomorrow");
  const elWeek = document.getElementById("stat-week");
  const elLater = document.getElementById("stat-later");
  if (elToday) elToday.textContent = todayCount;
  if (elTomorrow) elTomorrow.textContent = tomorrowCount;
  if (elWeek) elWeek.textContent = weekCount;
  if (elLater) elLater.textContent = laterCount;
}
function featuredCardHTML(ev){
  const photo = ev.photo || CATEGORY_PHOTOS[ev.category] || "";
   const dateTimeTxt = ev.isPlace ? (ev.recurring || "Horaires à vérifier") : (recurrenceLabel(ev) || (formatDate(ev.date) + " · " + heureOuInfo(ev)));
  return `
    <button class="featured-card" data-id="${texteSur(ev.id)}">
      <div class="featured-photo" style="${photo ? "background-image:url('" + texteSur(encodeURI(decodeURI(photo)).replace(/'/g, "%27")) + "');" : "background:linear-gradient(135deg,#14213D,#0B1526);"}">
        <span class="featured-badge">⭐ À LA UNE</span>
        <div class="featured-body">
          <div class="featured-cat">${texteSur(ev.category)}</div>
          <div class="featured-title">${texteSur(ev.title)}</div>
          <div class="featured-meta">📍 ${texteSur(ev.place)} · 🕐 ${texteSur(dateTimeTxt)}</div>
        </div>
      </div>
    </button>`;
}

function renderDiscover(){
  if (window.__wzLienAttendu) return;   // lien vers une sortie : la fiche d'abord, puis share-event.js dessine l'accueil derrière
  const events = visibleEvents();
  const listEl = document.getElementById("event-list");
  const featuredEl = document.getElementById("event-list-featured");
  const emptyEl = document.getElementById("empty-state");
  updateStatsBanner(baseVisibleEvents());

  const __farIso = parisIsoDate(60);
  const isFeat = ev => ev.featured && (ev.isPlace || !ev.date || ev.date <= __farIso); // « À la une » = proche dans le temps
  const featuredEvents = events.filter(isFeat);
  const restEvents = events.filter(ev => !isFeat(ev));

  if (featuredEl) {
    featuredEl.innerHTML = featuredEvents.map(featuredCardHTML).join("");
    featuredEl.querySelectorAll(".featured-card").forEach(card => {
      card.onclick = () => openDetail(card.dataset.id);
    });
  }

  if (events.length === 0){
    listEl.innerHTML = "";
    emptyEl.classList.remove("hidden");
    renderEmptyStateContent(emptyEl);
  } else {
    emptyEl.classList.add("hidden");
    listEl.innerHTML = restEvents.map(eventCardHTML).join("");
    listEl.querySelectorAll(".event-card").forEach(card => {
      card.onclick = () => openDetail(card.dataset.id);
    });
  }
 
  renderMap(events);
  renderLocateBar();
  renderCityInfo();
  renderArrondissementFilter();
}

// ---- "Autour de moi" : entre directement sur "Tout voir" avec des filtres près de moi/maintenant,
// au lieu d'ouvrir un écran séparé (fusion des deux écrans) ----
// ---- petits onglets "Maintenant / Ce soir / Demain", visibles directement (sans ouvrir les
// filtres) uniquement quand on arrive via "Autour de moi" ----
function __nearMeTimeTabsHTML(){
  const periods = [
    { key: "today", label: "Maintenant" },
    { key: "tonight", label: "Ce soir" },
    { key: "tomorrow", label: "Demain" },
  ];
  return '<div id="nearme-time-tabs" style="display:flex; gap:6px; margin:0 0 14px;">' +
    periods.map(function (p) {
      const active = state.selectedPeriod === p.key;
      return '<button type="button" class="nearme-time-btn" data-period="' + p.key +
        '" style="flex:1; padding:9px 4px; border-radius:10px; border:' + (active ? "none" : "1px solid rgba(255,255,255,0.25)") +
        "; background:" + (active ? "linear-gradient(135deg,#F2C879,#E85D3D)" : "rgba(255,255,255,0.07)") +
        "; color:#fff; font-size:12px; font-weight:" + (active ? "700" : "600") +
        '; cursor:pointer;">' + p.label + "</button>";
    }).join("") +
    "</div>";
}
function __nearMeRenderTimeTabs(){
  const existing = document.getElementById("nearme-time-tabs");
  if (existing) existing.remove();
  const anchor = document.getElementById("event-list-featured");
  if (!anchor) return;
  anchor.insertAdjacentHTML("beforebegin", __nearMeTimeTabsHTML());
  document.querySelectorAll(".nearme-time-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.period;
      state.selectedPeriod = (state.selectedPeriod === key) ? null : key;
      renderDiscover();
      __nearMeRenderTimeTabs();
    });
  });
}
function __nearMeRemoveTimeTabs(){
  const existing = document.getElementById("nearme-time-tabs");
  if (existing) existing.remove();
}

function __nearMeShow(){
  function apply(){
      state.selectedPeriod = null;
    state.selectedCategories = new Set();
    state.selectedArrondissement = null;
    state.radiusKm = 20; 
    if (typeof __hasPickedCity !== "undefined") __hasPickedCity = true;
    if (typeof __hasPickedFilter !== "undefined") __hasPickedFilter = true;
    renderDiscover();
    const radiusRange = document.getElementById("radius-range");
    if (radiusRange) radiusRange.value = state.radiusKm;
    const radiusValue = document.getElementById("radius-value");
    if (radiusValue) radiusValue.textContent = formatRadius(state.radiusKm);
    document.querySelectorAll("#radius-presets .chip-btn").forEach(b => {
      b.classList.toggle("active", Number(b.dataset.radius) === state.radiusKm);
    });
       document.querySelectorAll(".stat[data-filter]").forEach(b => {
      b.classList.remove("active");
    });
    const arrSelect = document.getElementById("arrondissement-select");
    if (arrSelect) arrSelect.value = "";
        if (typeof __ensureArrivalBackButton === "function") __ensureArrivalBackButton();
    if (typeof __ensureExploreCityBadge === "function") __ensureExploreCityBadge();
    __nearMeRenderTimeTabs();
    const anchor = document.getElementById("event-list-featured") || document.getElementById("event-list");
    if (anchor) anchor.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  if (!state.userPos && navigator.geolocation) {
    if (typeof __arrivalShowSearching === "function") __arrivalShowSearching();
    navigator.geolocation.getCurrentPosition(
      pos => {
        const searching = document.getElementById("arrival-searching-overlay");
        if (searching) searching.remove();
        state.userPos = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        apply();
      },
      () => {
        const searching = document.getElementById("arrival-searching-overlay");
        if (searching) searching.remove();
        if (typeof showShareToast === "function") {
          showShareToast("📍 Localisation indisponible — si tu as ouvert ce lien depuis Mail ou une autre appli, ouvre-le plutôt dans Safari pour autoriser ta position.");
        }
        apply();
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  } else {
    apply();
  }
}
 
// ---- villes de France : quelles ont déjà du contenu (SEED_EVENTS / OpenAgenda / lieux) ----
function curatedCityKeys(){
  const keys = new Set();
  SEED_EVENTS.forEach(ev => keys.add(ev.city));
  (window.__wzVillesPasse || []).forEach(k => keys.add(k));   // villes dont les sorties et les lieux arrivent plus tard (alleger.js)
  if (typeof OPENAGENDA_SOURCES !== "undefined") OPENAGENDA_SOURCES.forEach(s => keys.add(s.cityKey));
  if (typeof PLACE_EVENTS !== "undefined") PLACE_EVENTS.forEach(ev => keys.add(ev.city));
  return keys;
}
 
function cityChipHTML(key, curated){
  if (!CITIES[key]) return "";
  return '<button type="button" class="chip-btn' + (curated ? " chip-btn--curated" : "") + '" data-city="' + key + '">' +
    (curated ? '<span class="city-dot"></span>' : "") + CITIES[key].name + "</button>";
}
 
// Construit l'accordéon par région à partir de CITIES (au lieu d'une liste figée en HTML),
// pour pouvoir grandir facilement vers toutes les villes de France.
function renderRegionAccordion(){
  const el = document.getElementById("region-accordion");
  if (!el) return;
  const curated = curatedCityKeys();
  const byRegion = {};
  Object.keys(CITIES).forEach(key => {
    const region = CITIES[key].region || "Autres";
    (byRegion[region] = byRegion[region] || []).push(key);
  });
  const orderedRegions = [
    ...CITY_REGIONS_ORDER.filter(r => byRegion[r]),
    ...Object.keys(byRegion).filter(r => !CITY_REGIONS_ORDER.includes(r)),
  ];
  el.innerHTML = orderedRegions.map((region, i) => {
    const keys = byRegion[region].sort((a, b) => CITIES[a].name.localeCompare(CITIES[b].name, "fr"));
    const chips = keys.map(k => cityChipHTML(k, curated.has(k))).join("");
      return '<div class="region-block"><button type="button" class="region-toggle" data-region="r' + i + '">' +
      '<span>📍 ' + region + '</span><span class="chevron">›</span></button>' +  
      '<div class="region-panel" data-panel="r' + i + '"><div class="locate-actions">' + chips + "</div></div></div>";
  }).join("");
}
 
// « saint tropez », « Saint-Tropez », « st tropez » : tirets, apostrophes, espaces et « St » se valent
function normalizeForSearch(s){
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/^ /, "").replace(/\b(st|ste) (?=.)/g, function (m, x) { return x === "st" ? "saint " : "sainte "; });
}
 
// Recherche libre parmi toutes les villes de CITIES (pas seulement les villes actives).
function initCitySearch(){
  const input = document.getElementById("city-search-input");
  const resultsEl = document.getElementById("city-search-results");
  const accordionEl = document.getElementById("region-accordion");
  if (!input || !resultsEl || !accordionEl) return;
  input.addEventListener("input", () => {
    const q = normalizeForSearch(input.value).trim();
    if (!q) {
      resultsEl.classList.add("hidden");
      resultsEl.innerHTML = "";
      accordionEl.classList.remove("hidden");
      return;
    }
    accordionEl.classList.add("hidden");
    const curated = curatedCityKeys();
    const matches = Object.keys(CITIES)
      .filter(k => normalizeForSearch(CITIES[k].name).includes(q))
      .sort((a, b) => {
        const aCur = curated.has(a) ? 0 : 1, bCur = curated.has(b) ? 0 : 1;
        if (aCur !== bCur) return aCur - bCur;
        return CITIES[a].name.localeCompare(CITIES[b].name, "fr");
      })
      .slice(0, 30);
    resultsEl.classList.remove("hidden");
    resultsEl.innerHTML = matches.length
      ? matches.map(k => cityChipHTML(k, curated.has(k))).join("")
      : '<p class="city-search-empty">Aucune ville trouvée.</p>';
  });
}
 
// Quand la ville choisie n'a pas encore d'événements saisis, on le dit clairement et on propose
// la ville active la plus proche plutôt que de laisser un écran vide.
function renderEmptyStateContent(emptyEl){
  const curated = curatedCityKeys();
  if (!state.userPos && state.city && CITIES[state.city] && !curated.has(state.city)) {
    const ref = CITIES[state.city];
    let bestKey = null, bestDist = Infinity;
    curated.forEach(k => {
      if (!CITIES[k]) return;
      const d = haversineKm(ref.lat, ref.lng, CITIES[k].lat, CITIES[k].lng);
      if (d < bestDist) { bestDist = d; bestKey = k; }
    });
    emptyEl.innerHTML =
      '<div class="empty-city-card">' +
        '<div class="t">🚧 ' + CITIES[state.city].name + ' — en cours d\'intégration</div>' +
        "<div class=\"d\">On n'a pas encore d'événements pour cette ville, mais elle arrivera bientôt. En attendant, découvre ceux de la ville active la plus proche :</div>" +
        (bestKey
          ? '<button type="button" class="chip-btn chip-btn--primary nearest-city-btn" data-city="' + bestKey + '">→ Voir ' + CITIES[bestKey].name + " (" + Math.round(bestDist) + " km)</button>"
          : "") +
      "</div>";
  } else {
    emptyEl.textContent = "Aucun événement ne correspond à ces filtres pour le moment. Essaie d'élargir le rayon ou les catégories.";
  }
}
 
function renderFavorites(){
  // une fiche apparaît une seule fois, même si l'utilisateur avait mis en favori la fiche gardée ET la fiche retirée
  const events = allEvents()
    .filter(ev => setHasEvent(state.favorites, ev))
    .map(ev => ({ ...ev, distance: distanceToEvent(ev) }));
  const listEl = document.getElementById("favorites-list");
  const emptyEl = document.getElementById("favorites-empty");
  if (events.length === 0){
    listEl.innerHTML = "";
    emptyEl.classList.remove("hidden");
  } else {
    emptyEl.classList.add("hidden");
    listEl.innerHTML = events.map(eventCardHTML).join("");
    listEl.querySelectorAll(".event-card").forEach(card => {
      card.onclick = () => openDetail(card.dataset.id);
    });
  }
}
 
// ---- detail view ----
// ---- dimension sociale : compteur "X personnes intéressées" par événement ----
const INTEREST_COUNT_LABELS = {
  fr: { one: "personne intéressée", many: "personnes intéressées" },
  en: { one: "person interested", many: "people interested" },
  es: { one: "persona interesada", many: "personas interesadas" },
  de: { one: "Person interessiert", many: "Personen interessiert" },
  it: { one: "persona interessata", many: "persone interessate" },
  ja: { one: "人が興味あり", many: "人が興味あり" },
  zh: { one: "人感兴趣", many: "人感兴趣" },
};
function interestCountText(n){
  const labels = INTEREST_COUNT_LABELS[currentLang.value] || INTEREST_COUNT_LABELS.fr;
  return "🔥 " + n + " " + (n > 1 ? labels.many : labels.one);
}

// intérêt enregistré par cette personne sous un ancien identifiant de la fiche (anciensIds, ou identifiant daté
// « pq-…-AAAA-MM-JJ » d'avant le lot 2C bis) : renvoie cet identifiant, ou null
async function oldInterestId(uid, ev){
  if (!ev) return null;
  const col = db.collection("users").doc(uid).collection("interests");
  for (const old of eventIdsOf(ev).slice(1)) if ((await col.doc(old).get()).exists) return old;
  if (/^pq-/.test(ev.id) && !PQ_DATED.test(ev.id)) {
    const pre = ev.id + "-", FP = firebase.firestore.FieldPath.documentId();
    const q = await col.where(FP, ">=", pre).where(FP, "<", pre + "\uf8ff").limit(5).get();
    for (const d of q.docs) if (/^\d{4}-\d{2}-\d{2}$/.test(d.id.slice(pre.length))) return d.id;
  }
  return null;
}

async function toggleInterest(eventId){
  const user = auth.currentUser;
  if (!user){ alert("Connecte-toi pour indiquer ton intérêt."); return null; }
  // intérêt enregistré sous un ancien identifiant (fiche fusionnée) : c'est lui qu'on retire si on clique
  try {
    if (!(await db.collection("users").doc(user.uid).collection("interests").doc(eventId).get()).exists) {
      const old = await oldInterestId(user.uid, findEventById(eventId));
      if (old) eventId = old;
    }
  } catch (e) {}
  const interestRef = db.collection("users").doc(user.uid).collection("interests").doc(eventId);
  const counterRef = db.collection("eventInterest").doc(eventId);
  let nowInterested = false;
  let newCount = 0;
  await db.runTransaction(async (tx) => {
    const [interestSnap, counterSnap] = await Promise.all([tx.get(interestRef), tx.get(counterRef)]);
    const current = counterSnap.exists ? (counterSnap.data().count || 0) : 0;
    if (interestSnap.exists){
      tx.delete(interestRef);
      newCount = Math.max(0, current - 1);
      tx.set(counterRef, { count: newCount }, { merge: true });
      nowInterested = false;
    } else {
      // On enregistre une "photo" des infos essentielles de l'événement (titre, date, heure,
      // lieu) directement sur le document d'intérêt. Sans ça, un rappel envoyé par un service
      // externe (Worker Cloudflare, sans accès aux mêmes sources d'événements que le site)
      // n'aurait aucun moyen de savoir à qui/quoi le rappel correspond.
      const ev = findEventById(eventId);
      tx.set(interestRef, {
        eventId: eventId,
        at: Date.now(),
        title: ev ? ev.title : "",
        date: ev ? ev.date : null,
        time: ev ? (ev.time || null) : null,
        place: ev ? (ev.place || "") : "",
        city: ev ? ev.city : null,
        reminded: false,
      });
      newCount = current + 1;
      tx.set(counterRef, { count: newCount }, { merge: true });
      nowInterested = true;
    }
  });
  return { nowInterested: nowInterested, count: newCount };
}

async function loadInterestState(id){
  const btn = document.getElementById("btn-interested");
  const countEl = document.getElementById("detail-interest-count");
  countEl.textContent = ""; countEl.__wzTotal = null;
  btn.classList.remove("active");
  btn.textContent = t("Je suis intéressé(e)");
  try {
    // compteur : la fiche sous son identifiant actuel + ses anciens identifiants (fiches fusionnées, identifiants datés d'avant le lot 2C bis)
    const cIds = Array.from(new Set([id].concat(eventIdsOf(findEventById(id))))).slice(0, 10);
    const snaps = await Promise.all(cIds.map(i => db.collection("eventInterest").doc(i).get().catch(() => null)));
    const count = snaps.reduce((n, snap) => n + (snap && snap.exists ? (snap.data().count || 0) : 0), 0);
    countEl.__wzTotal = count;
    countEl.textContent = count > 0 ? interestCountText(count) : "";
    const user = auth.currentUser;
    if (user){
      let interestSnap = await db.collection("users").doc(user.uid).collection("interests").doc(id).get();
      // ou sous un ancien identifiant de la même fiche
      let found = interestSnap.exists;
      if (!found) { try { found = !!(await oldInterestId(user.uid, findEventById(id))); } catch (e) {} }
      if (found){
        btn.classList.add("active");
        btn.textContent = t("✓ Tu es intéressé(e)");
      }
    }
  } catch (e){
    console.error("Erreur chargement intérêt:", e);
  }
}

// Demande un compte au moment où la personne veut garder quelque chose (♥, intéressé(e)).
function needAccountFor(message, id){
  const user = auth.currentUser;
  if (user && !user.isAnonymous) return false;
  state.pendingEventId = id || null;
  const gateMsg = document.getElementById("account-gate-msg");
  if (gateMsg) { gateMsg.textContent = message; gateMsg.classList.remove("hidden"); }
  document.getElementById("account-modal").classList.remove("hidden");
  return true;
}
function openDetail(id){
  // La fiche est ouverte à tout le monde. Le compte n'est demandé que pour garder quelque chose (♥, « intéressé(e) »).
  const ev = findEventById(id); // identifiant actuel, ou ancien identifiant d'une fiche fusionnée
  if (!ev) return;
  id = ev.id;
  state.currentEventId = id;
 
    const heroEl = document.getElementById("detail-hero");
  heroEl.className = "detail-hero";
  const heroPhoto = ev.photo || CATEGORY_PHOTOS[ev.category];
  if (heroPhoto) {
    const heroImg = document.createElement("img");
    heroImg.src = heroPhoto;
    heroImg.alt = ev.title;
    heroImg.style.cssText = "width:100%;height:100%;object-fit:cover;display:block;";
    heroImg.onerror = function () { heroEl.innerHTML = sceneSVG(ev.scene); };
    heroEl.innerHTML = "";
    heroEl.appendChild(heroImg);
  } else {
    heroEl.innerHTML = sceneSVG(ev.scene);
  } 
  document.getElementById("detail-cat").textContent = iconFor(ev.category) + " " + ev.category;
   document.getElementById("detail-title").textContent = titreAffiche(ev);
   if (ev.date) {
    const rl = recurrenceLabel(ev);
    if (rl) {
      // plusieurs jours : le rythme d'ouverture, puis le prochain jour d'ouverture
      document.getElementById("detail-date").textContent = rl;
      const h = ev.horaires && ev.horaires.debut ? ev.horaires.debut.replace(":", "h") + (ev.horaires.fin ? "-" + ev.horaires.fin.replace(":", "h") : "") : (ev.time || "");
      const po = prochaineOuverture(ev);   // un marché du dimanche ne s'annonce pas « aujourd'hui » un mercredi
      document.getElementById("detail-time").textContent = po ? "Prochaine ouverture : " + (po === parisIsoDate(0) ? "aujourd'hui" : formatDate(po)) + (h ? ", " + h : ". " + HEURE_INCONNUE) : "Plus d'autre ouverture annoncée d'ici là. Pour la suite, vérifie auprès de l'organisateur" + (h ? " (horaire habituel : " + h + ")" : "");
    } else {
    document.getElementById("detail-date").textContent = formatDate(ev.date);
    document.getElementById("detail-time").textContent = ev.time ? "à " + ev.time : HEURE_INCONNUE;
    }
  } else {
    document.getElementById("detail-date").textContent = ev.recurring || "Horaires à vérifier";
    document.getElementById("detail-time").textContent = "";
  } 
  document.getElementById("detail-place").textContent = ev.place;
document.getElementById("detail-distance").textContent = window.__wzDistLine ? window.__wzDistLine(ev) : "🚶 " + walkMinutes(distanceToEvent(ev)) + " min à pied";
  const detailPriceEl = document.getElementById("detail-price");
  // prix d'une billetterie qui contredit les montants cités dans la description : affichage corrigé (prix-coherent.js)
  const prixFiche = typeof window.wzPrixFiche === "function" ? window.wzPrixFiche(ev) : null;
  detailPriceEl.textContent = prixFiche ? prixFiche.texte : ev.price;
  const detailPriceType = prixFiche ? prixFiche.type : eventPriceType(ev);
  detailPriceEl.className = "price-badge " + (detailPriceType === "free" || detailPriceType === "libre" ? "free" : detailPriceType === "inscription" ? "inscr" : "paid");  
  document.getElementById("detail-desc").textContent = ev.description;
 
  montrerCoeur(ev);
  renderBeenThereButton();
  loadInterestState(id);

  showView("detail");
}
// le cœur de la fiche ouverte : lui seul est redessiné quand on le touche, la page reste où elle est
function montrerCoeur(ev){
  const isFav = setHasEvent(state.favorites, ev);
  document.getElementById("btn-favorite").classList.toggle("active", isFav);
  document.getElementById("favorite-icon").textContent = isFav ? "❤️" : "🤍";
  const barre = document.querySelector('[data-fb="btn-favorite"]'); // barre du bas (nouveau/nouveau.js)
  if (barre) barre.setAttribute("aria-pressed", String(isFav));
}
 
function iconFor(cat){
  return { Musique:"🎷", Marché:"🛍️", Brocante:"🧺", Festival:"🎪", Sport:"🏁", Soirée:"🎧", Expo:"🖼️", "À voir":"🏛️", "Bons plans":"🏷️", Bar:"🍸" }[cat] || "📌"; 
}
 
// ---- view switching ----
function showView(name){
  if (!document.getElementById("view-" + name)) return; // bouton sans écran à lui (« Photo souvenir ») : ne jamais tout cacher
  ["discover","detail","publish","confirm","favorites","photos"].forEach(v => {
    document.getElementById("view-" + v).classList.toggle("hidden", v !== name);
  });
  document.querySelectorAll(".nav-item").forEach(b => {
    b.classList.toggle("active", b.dataset.view === name);
  });
  window.scrollTo(0, 0);
  if (name === "publish") choisirVillePublication();
  if (name === "favorites") renderFavorites();
}
 
// Remplit le menu déroulant "Ville" du formulaire de publication à partir de CITIES,
// groupé par région, pour que toute nouvelle ville ajoutée à CITIES y apparaisse
// automatiquement (au lieu d'une liste figée en HTML, forcément incomplète).
function populatePublishCitySelect(){
  const select = document.getElementById("publish-city-select");
  if (!select) return;
  const byRegion = {};
  Object.keys(CITIES).forEach(key => {
    const region = CITIES[key].region || "Autres";
    (byRegion[region] = byRegion[region] || []).push(key);
  });
  const orderedRegions = [
    ...CITY_REGIONS_ORDER.filter(r => byRegion[r]),
    ...Object.keys(byRegion).filter(r => !CITY_REGIONS_ORDER.includes(r)),
  ];
  select.innerHTML = '<option value="">' + t("Choisis la ville") + "</option>" + orderedRegions.map(region => {
    const keys = byRegion[region].sort((a, b) => CITIES[a].name.localeCompare(CITIES[b].name, "fr"));
    const options = keys.map(k => '<option value="' + k + '">' + CITIES[k].name + "</option>").join("");
    return '<optgroup label="' + region + '">' + options + "</optgroup>";
  }).join("");
}

// Le formulaire s'ouvre sur la ville affichée par le visiteur (avant : toujours la première de la liste, Aix-en-Provence).
// Un choix déjà fait à la main dans le formulaire est gardé.
function choisirVillePublication(){
  const select = document.getElementById("publish-city-select");
  if (!select || select.dataset.choisie) return;
  if (!select.dataset.suivi) { select.dataset.suivi = "1"; select.addEventListener("change", () => { select.dataset.choisie = "1"; }); }
  // aucune ville choisie (arrivée par le lien du formulaire) : à la personne de choisir, sinon tout partait à Paris
  if (typeof __hasPickedCity !== "undefined" && !__hasPickedCity && !state.userPos) { select.value = ""; return; }
  if (state.city && [...select.options].some(o => o.value === state.city)) select.value = state.city;
}

// ---- wiring ----
document.addEventListener("DOMContentLoaded", () => {
  renderCategoryChips();
  renderRegionAccordion();
  populatePublishCitySelect();
  initCitySearch();
  renderDiscover();
  applyTranslation();
 
   document.querySelectorAll(".flag-btn[data-lang]").forEach(btn => {
    btn.onclick = () => setLang(btn.dataset.lang);
  });   
 
   const brandHome = document.getElementById("brand-home");
  if (brandHome) brandHome.onclick = () => {
    if (typeof __arrivalShow === "function") {
      __arrivalShow();
      return;
    }
    const screen = document.getElementById("choice-screen");
    if (screen) {
      screen.classList.remove("hidden");
      document.querySelectorAll(".choice-card").forEach(c => c.classList.remove("clicked"));
    }
  };
 
  document.querySelectorAll(".stat[data-filter]").forEach(btn => {
    btn.onclick = () => {
      const filter = btn.dataset.filter;
      if (state.selectedPeriod === filter) {
        state.selectedPeriod = null;
      } else {
        state.selectedPeriod = filter;
      }
      document.querySelectorAll(".stat[data-filter]").forEach(b => {
        b.classList.toggle("active", b.dataset.filter === state.selectedPeriod);
      });
      renderDiscover();
    };
  }); 
 
  // Accordéon + boutons de ville : construits dynamiquement (toutes les villes de France),
  // donc on écoute en délégation plutôt que de wirer des boutons figés.
  document.addEventListener("click", (e) => {
    const cityBtn = e.target.closest(".chip-btn[data-city]");
    if (cityBtn) {
      state.city = cityBtn.dataset.city;
      state.userPos = null;
      renderDiscover();
      return;
    }
    const regionToggle = e.target.closest(".region-toggle");
    if (regionToggle) {
      regionToggle.closest(".region-block").classList.toggle("open");
    }
  });
 
  let invite = false, connecte = false, deja = null;   // invite : session sans compte en cours ; deja : favoris du compte quitté pendant cette visite
  // Créer un compte garde la même session : Firebase ne prévient pas, il faut mettre l'écran à jour soi-même (compteCree).
  // compte ouvert : le formulaire de connexion est remis à zéro
  const oublierMotDePasse = () => {
    const mdp = document.getElementById("account-password"); if (!mdp) return;
    mdp.value = "";
    if (mdp.type !== "password"){ const b = mdp.parentNode.querySelector(".wz-pw-btn"); if (b) b.click(); mdp.type = "password"; }   // « Afficher » avait été touché : son bouton suit (show-password.js)
  };
  const surEtat = user => {
  renderAccountState(user);
  if (user && !user.isAnonymous) oublierMotDePasse();
  if (user) {
    loadFromCloud(user, invite && !user.isAnonymous, deja);
    invite = user.isAnonymous; connecte = !user.isAnonymous;
    if (window.__authReadyResolve) { window.__authReadyResolve(); window.__authReadyResolve = null; }
  } else {
    if (connecte) deja = new Set(state.favorites);
    connecte = false;
    auth.signInAnonymously().catch(function(e){
      console.error("Connexion anonyme impossible:", e);
      if (window.__wzSoireeAuthFailed) window.__wzSoireeAuthFailed(e); // invité d'une soirée : écran de secours
    });
  }
};
  try { if (localStorage.getItem("wz_compte")) compteCherche(true); } catch (e) {}
  auth.onAuthStateChanged(surEtat);
  const compteCree = () => { if (!connecte){ surEtat(auth.currentUser); document.dispatchEvent(new Event("wz-compte-cree")); } closeAccountModalAndResume(); if (typeof showShareToast === "function") showShareToast("✓ Tu es connecté"); };
 
  const accountModal = document.getElementById("account-modal");
  document.getElementById("btn-account").onclick = () => accountModal.classList.remove("hidden");
  document.getElementById("btn-account-close").onclick = () => {
    accountModal.classList.add("hidden");
    const gateMsg = document.getElementById("account-gate-msg");
    if (gateMsg) gateMsg.classList.add("hidden");
    state.pendingEventId = null;
  };
  accountModal.onclick = (e) => {
    if (e.target.id === "account-modal") {
      accountModal.classList.add("hidden");
      const gateMsg = document.getElementById("account-gate-msg");
      if (gateMsg) gateMsg.classList.add("hidden");
      state.pendingEventId = null;
    }
  };
 
   document.getElementById("btn-account-login").onclick = () => {
    hideAccountError();
    const email = document.getElementById("account-email").value.trim();
    const password = document.getElementById("account-password").value;
    if (champManquant(email, password)) return;
      auth.signInWithEmailAndPassword(email, password)
      .then(() => closeAccountModalAndResume())
      .catch(err => showAccountError(translateAuthError(err)));
  };

   document.getElementById("btn-account-signup").onclick = () => {
    hideAccountError();
    const email = document.getElementById("account-email").value.trim();
    const password = document.getElementById("account-password").value;
    if (champManquant(email, password, true)) return;
    const credential = firebase.auth.EmailAuthProvider.credential(email, password); 
    const current = auth.currentUser;
    const doSignup = (current && current.isAnonymous)
      ? current.linkWithCredential(credential)
      : auth.createUserWithEmailAndPassword(email, password);
       doSignup
      .then(compteCree)
      .catch(err => {
        if (err.code === "auth/email-already-in-use" || err.code === "auth/credential-already-in-use") {
          auth.signInWithEmailAndPassword(email, password)
            .then(compteCree)
            .catch(function(){
              showAccountError("Un compte existe déjà avec cet email, mais ce mot de passe ne correspond pas. Compte créé avec Google ? Touche « Continuer avec Google ». Sinon, touche « Mot de passe oublié ? » juste au-dessus.");
            });
        } else {
          showAccountError(translateAuthError(err));
        }
      });
  };

  const forgotPasswordLink = document.getElementById("account-forgot-password");
  if (forgotPasswordLink) {
    forgotPasswordLink.addEventListener("click", (e) => {
      e.preventDefault();
      const email = document.getElementById("account-email").value.trim();
      if (!email) {
        showAccountError("Tape d'abord ton email ci-dessus, puis clique à nouveau sur \"Mot de passe oublié ?\".");
        return;
      }
      auth.sendPasswordResetEmail(email)
        .then(() => {
                 showAccountError("✓ Email envoyé ! S'il n'arrive pas sous 5 min, regarde dans tes spams : il vient de \"noreply@whazup-46bb4.firebaseapp.com\" avec pour objet \"Reset your password\" (en anglais, c'est normal).", true);  
        })
        .catch(err => {
          showAccountError(translateAuthError(err));
        });
    });
  }

  document.getElementById("btn-account-google").onclick = () => {
    hideAccountError();
    const provider = new firebase.auth.GoogleAuthProvider();
    const current = auth.currentUser;
    const doGoogle = (current && current.isAnonymous)
      ? current.linkWithPopup(provider)
      : auth.signInWithPopup(provider);
       doGoogle
      .then(compteCree)
      .catch(err => {
        if (err.code === "auth/credential-already-in-use") {
          auth.signInWithCredential(err.credential)
            .then(compteCree)
            .catch(err2 => showAccountError(translateAuthError(err2)));
        } else if (err.code !== "auth/popup-closed-by-user" && err.code !== "auth/cancelled-popup-request") {
          showAccountError(translateAuthError(err));
          if (window.__wzSoireeAuthFailed) window.__wzSoireeAuthFailed(err); // invité d'une soirée : « ouvre dans Safari ou Chrome »
        }
      });
  };

  document.getElementById("btn-account-logout").onclick = () => {
    auth.signOut();
  };

  // ---- Modération des événements publiés par les utilisateurs (réservé à l'administrateur) ----
  const ADMIN_EMAIL = "ericbrunebarbe@gmail.com";
  const moderationModal = document.getElementById("moderation-modal");
  const moderationListEl = document.getElementById("moderation-list");
  const btnOpenModeration = document.getElementById("btn-open-moderation");

  // Mettre une fiche en ligne : l'email et le contact de la personne partent dans « communityContacts » (administrateur seulement),
  // la fiche publique n'en garde rien. Les deux écritures passent ensemble, ou aucune.
  // une photo jamais publiée ne reste pas dans une fiche refusée
  function refus(s){ return { status: s, photoAttente: firebase.firestore.FieldValue.delete() }; }
  function validerFiche(id){
    const ref = db.collection("communityEvents").doc(id);
    return ref.get().then(d => {
      const ev = d.data() || {}, P = window.__wzPhotoFiche, t = P && P.sure(ev.photoAttente);
      if (ev.photoAttente && !P) throw new Error("page pas encore prête");   // jamais de photo effacée sans avoir été rangée
      return (t ? P.ranger(id, t) : Promise.resolve("")).then(url => [ev, url]);   // photo non rangée : la fiche n'est pas validée, on peut recommencer
    }).then(([ev, url]) => {
      const prive = {}, maj = { status: "approved" }, lot = db.batch();
      if (url) maj.photo = url;
      if ("photoAttente" in ev) maj.photoAttente = firebase.firestore.FieldValue.delete();
      ["authorEmail", "contact"].forEach(c => { if (c in ev){ if (ev[c]) prive[c] = ev[c]; maj[c] = firebase.firestore.FieldValue.delete(); } });
      if (Object.keys(prive).length) lot.set(db.collection("communityContacts").doc(id), prive, { merge: true });
      lot.update(ref, maj);
      return lot.commit().catch(err => {
        if (!url) throw err;
        return window.__wzPhotoFiche.effacer(id).catch(e => console.error("Photo restée dans le stockage :", e)).then(() => { throw err; });
      });
    });
  }

  function renderModerationList(){
    moderationListEl.innerHTML = "<p style='font-size:13px;color:#666;'>Chargement…</p>";
    db.collection("communityEvents").where("status", "==", "pending").get().then(snap => {
      if (snap.empty){
        moderationListEl.innerHTML = "<p style='font-size:13px;color:#666;'>Rien à valider pour le moment.</p>";
        return;
      }
      const docs = snap.docs.sort((a, b) => (b.data().createdAt || 0) - (a.data().createdAt || 0));
      moderationListEl.innerHTML = "";
      docs.forEach(doc => {
        const ev = doc.data();
        const card = document.createElement("div");
        card.style.cssText = "border:1px solid #e0e0e0; border-radius:12px; padding:12px; margin-bottom:10px;";
        // textes envoyés par le public : toujours neutralisés avant affichage (pas de code dans la page de l'administrateur)
        const h = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
        const idf = String(ev.id || doc.id), bar = idf.startsWith("community-lieu-"), resto = idf.startsWith("community-lieu-bar-");
        card.innerHTML =
          (/^https:\/\//.test(ev.photo || "") || (window.__wzPhotoFiche && window.__wzPhotoFiche.sure(ev.photoAttente)) ? '<img alt="" src="' + h(/^https:\/\//.test(ev.photo || "") ? ev.photo : ev.photoAttente) + '" style="width:100%; max-height:180px; object-fit:cover; border-radius:10px; margin-bottom:8px;">' : "") +
          '<div style="font-weight:700; font-size:14px;">' + (bar ? (resto ? "🍸 " : "🏛️ ") : "") + h(ev.title) + "</div>" +
          '<div style="font-size:12px; color:#666; margin:4px 0;">' + (bar ? (resto ? "Inscription d'un bar · " : "Inscription d'un lieu · ") + h(ev.place) : h(ev.category) + " · " + h(ev.commune || (CITIES[ev.city] ? CITIES[ev.city].name : ev.city)) + " · " + h(ev.date || "sans date") + " " + h(ev.time || "") + "<br>📍 " + h(ev.place) + "<br>💶 " + (/^(Voir sur place|Non précisé)$/.test(ev.price || "") || !ev.price ? "prix non donné" : h(ev.price))) + "</div>" +
          '<div style="font-size:13px; margin-bottom:8px; white-space:pre-line;">' + h(ev.description) + "</div>" +
          '<div style="font-size:11px; color:#999; margin-bottom:8px;">Par : ' + h(ev.authorEmail || "utilisateur anonyme") + "</div>" +
          '<div style="display:flex; gap:8px;">' +
          '<button type="button" class="btn-primary" data-approve="' + h(doc.id) + '" style="flex:1; padding:8px;">✅ Valider</button>' +
          '<button type="button" class="btn-outline" data-reject="' + h(doc.id) + '" style="flex:1; padding:8px;">❌ Rejeter</button>' +
          "</div>";
        moderationListEl.appendChild(card);
      });
    }).catch(err => {
      moderationListEl.innerHTML = "<p style='color:#c0392b; font-size:13px;'>Erreur de chargement : " + err.message + "</p>";
    });
  }

  // ce que l'administrateur a déjà validé : revoir, ouvrir la fiche, retirer du site (statut "rejected", rien n'est effacé) ou remettre.
  function renderValidated(){
    let box = document.getElementById("moderation-valides");
    if (!box){ box = document.createElement("div"); box.id = "moderation-valides"; box.style.cssText = "margin-top:18px; font-size:13px;"; moderationListEl.parentNode.insertBefore(box, moderationListEl.nextSibling); box.onclick = validatedClick; }
    const h = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
    return db.collection("communityEvents").where("status", "==", "approved").get().then(snap => {
      state.communityEvents = snap.docs.map(d => d.data());   // le site se met à jour tout de suite, sans recharger
      renderDiscover();
      const today = parisIsoDate(0), l = snap.docs.map(d => ({ id: d.id, ev: d.data() })).sort((a, b) => (b.ev.createdAt || 0) - (a.ev.createdAt || 0));
      const lieu = (x) => x.id.startsWith("community-lieu-"), passe = (x) => !lieu(x) && !(x.ev.repeatDay >= 0) && !/🔁 Chaque /.test(x.ev.description || "") && x.ev.date && x.ev.date < today;
      const bouton = (x, quoi, texte) => '<button type="button" class="btn-outline" data-' + quoi + '="' + h(x.id) + '" style="flex:1; padding:8px; min-height:44px;">' + texte + "</button>";
      const ligne = (x, etat, boutons) => {
        const rep = /🔁 (Chaque [a-zé]+)/.exec(x.ev.description || ""), jour = rep ? rep[1] : x.ev.date ? x.ev.date.split("-").reverse().join("/") : "";
        return '<div style="border-top:1px solid #e0e0e0; padding:10px 0;"><div style="font-size:12px; font-weight:700; color:' + (etat === "En ligne" ? "#0B7A4B" : "#5b6075") + ';">' + (etat === "En ligne" ? "● " : "○ ") + etat + '</div><b style="font-size:14px;">' + (lieu(x) ? (x.id.startsWith("community-lieu-bar-") ? "🍸 " : "🏛️ ") : "📅 ") + h(x.ev.title) + "</b>" +
          '<div style="color:#5b6075; margin:3px 0;">' + (lieu(x) ? "Fiche permanente" : h(jour + " " + (x.ev.time || ""))) + " · " + h(x.ev.place || x.ev.city) + "</div>" +
          '<div data-contact="' + h(x.id) + '" style="color:#5b6075;"></div>' +
          (boutons ? '<div style="display:flex; gap:8px; margin-top:8px;">' + boutons + "</div>" : "") + "</div>";
      };
      const enLigne = l.filter(x => !passe(x)), finis = l.filter(passe), aRanger = l.filter(x => "authorEmail" in x.ev || "contact" in x.ev);
      box.innerHTML = '<h2 style="margin:0 0 6px;">Mes validations (' + l.length + ")</h2>" +
        '<p style="color:#5b6075; margin:0 0 8px;">' + (l.length ? enLigne.length + " en ligne · " + finis.length + (finis.length > 1 ? " terminées" : " terminée") : "Aucune fiche validée pour le moment.") + "</p>" +
        (aRanger.length ? '<button type="button" class="btn-primary" data-ranger="' + h(aRanger.map(x => x.id).join(" ")) + '" style="width:100%; padding:10px; min-height:44px; margin-bottom:10px;">🔒 Ranger les contacts à part (' + aRanger.length + ")</button>" : "") +
        enLigne.map(x => ligne(x, "En ligne", bouton(x, "voir", "Voir la fiche") + bouton(x, "retirer", "Retirer du site"))).join("") +
        finis.map(x => ligne(x, "Terminé : la date est passée", "")).join("") + '<div id="moderation-refuses"></div><div id="moderation-profils"></div>';
      // profils qui contiennent encore un email : un bouton pour les ranger (il disparaît quand tout est rangé)
      profilsARanger().then(p => {
        const z = document.getElementById("moderation-profils");
        if (z && !p.length) z.innerHTML = '<p style="color:#0B7A4B; margin:10px 0 0;">✓ Emails des profils : tout est rangé.</p>';
        if (z && p.length) z.innerHTML = '<button type="button" class="btn-primary" data-ranger-profils="1" style="width:100%; padding:10px; min-height:44px; margin-top:10px;">🔒 Ranger les emails des profils (' + p.length + ")</button>";
      }).catch(err => {   // dire pourquoi le bouton manque, au lieu de ne rien montrer
        const z = document.getElementById("moderation-profils");
        if (z) z.innerHTML = '<p style="color:#c0392b; margin:10px 0 0;">Emails des profils : ' + (err.code === "permission-denied" ? "la base refuse la lecture. Les nouvelles règles Firebase ne sont pas encore publiées." : "erreur de chargement (" + h(err.message) + ").") + "</p>";
      });
      // contacts rangés à part : relus ici, pour toi seul
      db.collection("communityContacts").get().then(c => c.docs.forEach(d => {
        const z = [...box.querySelectorAll("[data-contact]")].find(n => n.dataset.contact === d.id), v = d.data();
        if (z) z.textContent = "Contact : " + [...new Set([v.contact, v.authorEmail].filter(Boolean))].join(" · ");
      })).catch(() => {});
      // ce qui a été rejeté ou retiré : repliés, avec « Remettre » (un refus de lecture ne gêne pas le reste)
      return db.collection("communityEvents").where("status", "==", "rejected").get().then(r => {
        const z = document.getElementById("moderation-refuses"), k = r.docs.map(d => ({ id: d.id, ev: d.data() })).sort((a, b) => (b.ev.createdAt || 0) - (a.ev.createdAt || 0));
        if (z && k.length) z.innerHTML = '<details style="margin-top:10px;"><summary style="cursor:pointer; padding:12px 0; font-weight:700;">Rejetés ou retirés (' + k.length + ")</summary>" + k.map(x => ligne(x, "Pas sur le site", passe(x) ? "" : bouton(x, "remettre", "Mettre sur le site"))).join("") + "</details>";
      }).catch(() => {});
    }).catch(err => { box.innerHTML = '<p style="color:#c0392b;">Mes validations : erreur de chargement (' + h(err.message) + ")</p>"; });
  }
  function profilsARanger(){ return db.collection("publicProfiles").where("email", ">", "").get().then(s => s.docs); }
  // l'email quitte la fiche ; son empreinte garde la recherche d'amis possible (friends.js)
  function rangerProfils(docs){
    if (!docs.length) return Promise.resolve();
    const lot = db.batch();
    docs.slice(0, 200).forEach(d => {
      lot.set(db.collection("emailIndex").doc(window.__wzEmpreinteEmail(d.data().email)), { uid: d.id });
      lot.update(d.ref, { email: firebase.firestore.FieldValue.delete() });
    });
    return lot.commit().then(() => rangerProfils(docs.slice(200)));
  }
  function validatedClick(e){
    const b = e.target.closest("button"); if (!b) return;
    const statut = (id, s, ok) => { b.disabled = true; (s === "approved" ? validerFiche(id) : db.collection("communityEvents").doc(id).update(refus(s))).then(ok).catch(err => { b.disabled = false; b.textContent = "Échec, réessaie"; console.error("Modération :", err); }); };
    if (b.dataset.voir){
      const f = allEvents().find(x => x.id === b.dataset.voir || String(x.id).startsWith(b.dataset.voir + "~")) || findEventById(b.dataset.voir);   // « ~ » : soirée de bar qui revient chaque semaine
      if (!f){ b.textContent = "Fiche introuvable"; return; }
      moderationModal.classList.add("hidden"); openDetail(f.id); window.scrollTo(0, 0);
    } else if (b.dataset.retirer){
      if (!b.dataset.sur){ b.dataset.sur = "1"; b.textContent = "Sûr ? Touche encore"; setTimeout(() => { if (b.isConnected && !b.disabled){ delete b.dataset.sur; b.textContent = "Retirer du site"; } }, 5000); return; }
      const id = b.dataset.retirer;
      statut(id, "rejected", () => {
        state.communityEvents = state.communityEvents.filter(x => x.id !== id); renderDiscover();
        b.parentNode.innerHTML = '<span style="flex:1; align-self:center;">✓ Retiré du site</span><button type="button" class="btn-outline" data-remettre="' + b.dataset.retirer.replace(/[^\w-]/g, "") + '" style="flex:1; padding:8px; min-height:44px;">Remettre</button>';
      });
    } else if (b.dataset.rangerProfils){
      b.disabled = true;
      profilsARanger().then(rangerProfils).then(renderValidated)
        .catch(err => { b.disabled = false; b.textContent = "Échec, réessaie"; console.error("Modération :", err); });
    } else if (b.dataset.ranger !== undefined){   // fiches validées avant ce rangement
      b.disabled = true;
      Promise.all(b.dataset.ranger.split(" ").map(validerFiche)).then(renderValidated)
        .catch(err => { b.disabled = false; b.textContent = "Échec, réessaie"; console.error("Modération :", err); });
    } else if (b.dataset.remettre) statut(b.dataset.remettre, "approved", renderValidated);
  }

  // demandes envoyées par les anciens formulaires (« Proposez-le », « Votre ville n'est pas là ? ») : elles n'étaient affichées nulle part.
  // Lecture seule. Si la base refuse la lecture, on le dit au lieu de laisser croire qu'il n'y a rien.
  function renderOldRequests(){
    let box = document.getElementById("moderation-anciennes");
    if (!box){ box = document.createElement("div"); box.id = "moderation-anciennes"; moderationListEl.parentNode.insertBefore(box, (document.getElementById("moderation-valides") || moderationListEl).nextSibling); }
    box.innerHTML = "";
    const h = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
    [["place_requests", "Anciennes demandes de lieux"], ["city_requests", "Villes demandées"]].forEach(([nom, titre]) => {
      const d = document.createElement("div"); d.style.cssText = "margin-top:14px; font-size:13px;"; box.appendChild(d);
      db.collection(nom).get().then(s => {
        const l = s.docs.map(x => x.data()).sort((a, b) => ((b.createdAt && b.createdAt.seconds) || 0) - ((a.createdAt && a.createdAt.seconds) || 0));
        d.innerHTML = '<div style="font-weight:700; margin-bottom:6px;">' + titre + " (" + l.length + ")</div>" + l.slice(0, 50).map(x =>
          '<div style="border-top:1px solid #e0e0e0; padding:8px 0;"><b>' + h(x.name || x.city) + "</b>" + (x.name ? " · " + h(x.category) + " · " + h([x.address, x.city].filter(Boolean).join(", ")) : "") +
          (x.createdAt && x.createdAt.toDate ? ' <span style="color:#666;">(' + x.createdAt.toDate().toLocaleDateString("fr-FR") + ")</span>" : "") +
          (x.description ? "<br>" + h(x.description) : "") + (x.contactEmail || x.email ? '<br><span style="color:#666;">Contact : ' + h(x.contactEmail || x.email) + "</span>" : "") + "</div>").join("");
      }).catch(() => { d.innerHTML = '<span style="color:#666;">' + titre + " : la base de données n'autorise pas leur lecture ici.</span>"; });
    });
  }

  if (btnOpenModeration) {
    btnOpenModeration.onclick = () => {
      accountModal.classList.add("hidden");
      moderationModal.classList.remove("hidden");
      renderModerationList();
      renderValidated();
      renderOldRequests();
    };
  }
  window.__wzMesValidations = () => {
    accountModal.classList.add("hidden");
    moderationModal.classList.remove("hidden");
    renderModerationList();
    renderOldRequests();
    renderValidated().then(() => { const v = document.getElementById("moderation-valides"); if (v) v.scrollIntoView({ block: "start" }); });
  };
  document.getElementById("btn-moderation-close").onclick = () => moderationModal.classList.add("hidden");
  moderationModal.onclick = (e) => {
    if (e.target.id === "moderation-modal") moderationModal.classList.add("hidden");
  };
  moderationListEl.addEventListener("click", (e) => {
    const approveId = e.target.dataset.approve;
    const rejectId = e.target.dataset.reject;
    if (approveId) {
      e.target.disabled = true;
      validerFiche(approveId).then(() => { renderModerationList(); renderValidated(); })
        .catch(err => { e.target.disabled = false; e.target.textContent = "Échec, réessaie"; console.error("Modération :", err); });
    } else if (rejectId) {
      db.collection("communityEvents").doc(rejectId).update(refus("rejected")).then(renderModerationList);
    }
  });

   // Points de fidélité : on attribue les points du jour (si pas déjà fait) et on affiche le badge.
  awardDailyLoyaltyPoints();
  awardReferralWelcomeBonus();
  renderLoyalty();
 
     const beenThereBtn = document.getElementById("btn-been-there");
  if (beenThereBtn) beenThereBtn.onclick = markBeenThere;
 
   const itineraryBtn = document.getElementById("btn-itinerary");
  if (itineraryBtn) itineraryBtn.onclick = openItinerary;

  const itineraryCloseBtn = document.getElementById("btn-itinerary-close");
  const itineraryModal = document.getElementById("itinerary-modal");
  if (itineraryCloseBtn && itineraryModal) {
    itineraryCloseBtn.onclick = closeItineraryModal;
    itineraryModal.onclick = function(e){ if (e.target === itineraryModal) closeItineraryModal(); };
  }
 
    const inviteBtn = document.getElementById("btn-invite-friend");
  if (inviteBtn) inviteBtn.onclick = inviteFriend;
 
  const newsletterBtn = document.getElementById("btn-newsletter");
  const newsletterModal = document.getElementById("newsletter-modal");
  const newsletterCloseBtn = document.getElementById("btn-newsletter-close");
  if (newsletterBtn && newsletterModal) {
    newsletterBtn.onclick = () => newsletterModal.classList.remove("hidden");
    newsletterCloseBtn.onclick = () => newsletterModal.classList.add("hidden");
    newsletterModal.onclick = (e) => {
      if (e.target.id === "newsletter-modal") newsletterModal.classList.add("hidden");
    };
  }
 
  // Brocantes, OpenAgenda et Paris Data en arrière-plan, sans bloquer l'affichage initial.
  // Seulement pour la ville affichée et ses voisines (voir chargerBonusVilles) : data-loader.js rappelle cette fonction
  // à chaque changement de ville ou de position. Sans data-loader.js, toutes les villes sont demandées comme avant.
  window.__wzBonusVilles = chargerBonusVilles;
  if (!window.__wzEnsureData) chargerBonusVilles(null);

  fetch("/datatourisme-events.json")
    .then(res => (res.ok ? res.json() : []))
    .then(events => {
      if (Array.isArray(events) && events.length) state.dataTourismeEvents = events;   // data-loader.js répond « vide » ici : ne jamais effacer les sorties de la ville déjà arrivées (Gap, 02/01/2027)
      renderDiscover();
    })
    .catch(err => console.error("Erreur de chargement des événements DataTourisme :", err));
  
  // Lieux DataTourisme (musées, monuments, sites culturels...) : même principe que les
  // événements ci-dessus, mais pour un fichier statique régénéré par un second Worker
  // Cloudflare (voir datatourisme-places-sync-worker.js), sans date (lieux permanents).
  fetch("/datatourisme-places.json")
    .then(res => (res.ok ? res.json() : []))
    .then(places => {
      if (Array.isArray(places) && places.length) state.dataTourismePlaces = places;
      renderDiscover();
    })
    .catch(err => console.error("Erreur de chargement des lieux DataTourisme :", err));

  // Bars (OpenStreetMap, licence ODbL) : même principe, catégorie "Bar" déjà prévue dans
  // l'UI mais jusqu'ici sans contenu (DataTourisme ne couvre pas les bars).
  fetch("/osm-bars.json")
    .then(res => (res.ok ? res.json() : []))
    .then(bars => {
      if (Array.isArray(bars) && bars.length) state.osmBars = bars;
      renderDiscover();
    })
    .catch(err => console.error("Erreur de chargement des bars OpenStreetMap :", err));
  // Événements publiés par les utilisateurs et déjà validés : visibles par tout le monde.
 

  db.collection("communityEvents").where("status", "==", "approved").get().then(snap => {
    state.communityEvents = snap.docs.map(d => d.data());
    renderDiscover();
  }).catch(err => console.error("Erreur de chargement des événements publiés :", err));
 
  document.getElementById("btn-geoloc").onclick = () => {
    if (!navigator.geolocation){
      alert("La géolocalisation n'est pas disponible sur ce navigateur.");
      return;
    }
    const btn = document.getElementById("btn-geoloc");
    btn.textContent = "📍 Localisation…";
    navigator.geolocation.getCurrentPosition(
         pos => {
            state.userPos = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        btn.textContent = "📍 Ma position";
        if (typeof __nearMeShow === "function") __nearMeShow();
        else renderDiscover();
      },   
      err => {
        btn.textContent = "📍 Ma position";
        showShareToast("On n’a pas pu te localiser : choisis ta ville.");   // mêmes mots que geo-fallback.js
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };
  document.getElementById("btn-see-list").onclick = () => {
    document.querySelectorAll(".seg").forEach(x => x.classList.remove("active"));
    document.querySelector('.seg[data-mode="liste"]').classList.add("active");
    state.mode = "liste";
    document.getElementById("map-mock").classList.add("hidden");
    document.getElementById("btn-see-list").classList.add("hidden");
    document.getElementById("event-list").scrollIntoView({ behavior: "smooth", block: "start" });
  };
  document.querySelectorAll(".seg").forEach(b => {
    b.onclick = () => {
      document.querySelectorAll(".seg").forEach(x => x.classList.remove("active"));
      b.classList.add("active");
      state.mode = b.dataset.mode;
      document.getElementById("map-mock").classList.toggle("hidden", state.mode !== "carte");
      document.getElementById("btn-see-list").classList.toggle("hidden", state.mode !== "carte");
      if (state.mode === "carte" && __discoverMap) {
        setTimeout(() => __discoverMap.invalidateSize(), 60);
      }
    };
  });
 
   document.getElementById("btn-filters").onclick = () => {
    document.getElementById("filters-panel").classList.toggle("hidden");
  };
  const arrSelect = document.getElementById("arrondissement-select");
  if (arrSelect) {
    arrSelect.onchange = (e) => {
      state.selectedArrondissement = e.target.value ? Number(e.target.value) : null;
      renderDiscover();
    };
  }
    document.getElementById("radius-range").oninput = (e) => {
    state.radiusKm = Number(e.target.value);
    document.getElementById("radius-value").textContent = formatRadius(state.radiusKm);
    renderDiscover();
  };
 
  document.querySelectorAll("#radius-presets .chip-btn").forEach(b => {
    b.onclick = () => {
      state.radiusKm = Number(b.dataset.radius);
      document.getElementById("radius-range").value = state.radiusKm;
      document.getElementById("radius-value").textContent = formatRadius(state.radiusKm);
      document.querySelectorAll("#radius-presets .chip-btn").forEach(x => x.classList.remove("active"));
      b.classList.add("active");
      renderDiscover();
    };
  });
 
  document.getElementById("btn-back-detail").onclick = () => showView("discover");
 document.getElementById("btn-interested").onclick = async (e) => {
    const btn = e.target;
    const id = state.currentEventId;
    if (!id || btn.disabled) return;
    if (needAccountFor("🔒 Crée un compte gratuit pour dire que tu es intéressé(e) et prévenir tes amis.", id)) return;
    btn.disabled = true;
    try {
      const result = await toggleInterest(id);
      if (result){
        btn.classList.toggle("active", result.nowInterested);
        btn.textContent = t(result.nowInterested ? "✓ Tu es intéressé(e)" : "Je suis intéressé(e)");
        const countEl = document.getElementById("detail-interest-count");
        // total affiché = tous les identifiants de la fiche (voir loadInterestState) : on ajoute ou retire 1
        const total = typeof countEl.__wzTotal === "number" ? Math.max(0, countEl.__wzTotal + (result.nowInterested ? 1 : -1)) : result.count;
        countEl.__wzTotal = total;
        countEl.textContent = total > 0 ? interestCountText(total) : "";
      }
    } catch (err){
      console.error("Erreur intérêt:", err);
    }
    btn.disabled = false;
  };
  document.getElementById("btn-favorite").onclick = () => {
    const id = state.currentEventId;
    if (needAccountFor("🔒 Crée un compte gratuit pour garder tes favoris ♥ et les retrouver sur tous tes appareils.", id)) return;
    // retirer : on enlève aussi les anciens identifiants de la fiche (sinon le cœur resterait rouge)
    const favIds = eventIdsOf(findEventById(id)).flatMap(i => { const m = OA_NOS_FICHES.exec(i); return m ? [i, m[1]] : [i]; });
    if (favIds.some(i => state.favorites.has(i))) favIds.forEach(i => state.favorites.delete(i));
    else if (state.favorites.has(id)) state.favorites.delete(id);
    else state.favorites.add(id);
    saveFavorites();
    const ev = findEventById(id); if (ev) montrerCoeur(ev);
  };
 
  document.getElementById("btn-publish-header").onclick = () => showView("publish");
  document.querySelectorAll(".nav-item[data-view]").forEach(b => {
    b.onclick = () => showView(b.dataset.view);
  });
  document.getElementById("btn-back-publish").onclick = () => showView("discover");
  document.getElementById("btn-confirm-back").onclick = () => showView("discover");
 
  document.getElementById("btn-landmark-close").onclick = closeLandmark;
  document.getElementById("landmark-modal").onclick = (e) => {
    if (e.target.id === "landmark-modal") closeLandmark();
  };
 
  document.getElementById("btn-back-photos").onclick = () => showView("discover");
  document.getElementById("btn-add-photo").onclick = () => document.getElementById("photo-input").click();
  document.getElementById("photo-input").onchange = async (e) => {
    const files = Array.from(e.target.files || []);
    for (const file of files){
      try {
        const dataUrl = await resizePhoto(file);
        await addPhoto(photosCurrentCity, dataUrl);
      } catch(err){
        console.error("Erreur lors de l'ajout de la photo :", err);
      }
    }
    e.target.value = "";
    await renderPhotosGrid(photosCurrentCity);
  };
  document.getElementById("btn-lightbox-close").onclick = closeLightbox;
  document.getElementById("photo-lightbox").onclick = (e) => {
    if (e.target.id === "photo-lightbox") closeLightbox();
  };
  document.getElementById("btn-lightbox-delete").onclick = async () => {
    const id = Number(document.getElementById("photo-lightbox").dataset.photoId);
    await deletePhotoById(id);
    closeLightbox();
    await renderPhotosGrid(photosCurrentCity);
  };
 
  // ---- géocodage de l'adresse saisie (Nominatim/OpenStreetMap) ----
  async function geocodePlace(place, cityName) {
    try {
      const query = encodeURIComponent(place + ", " + cityName + ", France");
      const res = await fetch(
        "https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=fr&q=" + query,
        { headers: { "Accept-Language": "fr" } }
      );
      const data = await res.json();
      if (data && data[0]) {
        return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
      }
    } catch (e) {
      console.error("Géocodage impossible :", e);
    }
    return null;
  }

  // ---- prévisualisation de la photo jointe ----
  let publishPhotoFile = null;
  const publishPhotoInput = document.getElementById("publish-photo-input");
  const publishPhotoPreview = document.getElementById("publish-photo-preview");
  if (publishPhotoInput) {
    publishPhotoInput.addEventListener("change", () => {
      publishPhotoFile = publishPhotoInput.files[0] || null;
      if (!publishPhotoFile) { publishPhotoPreview.innerHTML = ""; return; }
      const url = URL.createObjectURL(publishPhotoFile);
      publishPhotoPreview.innerHTML =
        '<div style="position:relative; width:120px; height:90px; border-radius:12px; overflow:hidden;">' +
        '<img src="' + url + '" style="width:100%; height:100%; object-fit:cover;">' +
        '<button type="button" id="publish-photo-remove" style="position:absolute; top:4px; right:4px; width:22px; height:22px; border-radius:50%; border:none; background:rgba(0,0,0,0.55); color:#fff; font-size:12px; cursor:pointer;">✕</button>' +
        "</div>";
      document.getElementById("publish-photo-remove").addEventListener("click", () => {
        publishPhotoFile = null;
        publishPhotoInput.value = "";
        publishPhotoPreview.innerHTML = "";
      });
    });
  }

   const publishCategorySelect = document.querySelector('#publish-form select[name="category"]');
  const publishDateInput = document.querySelector('#publish-form input[name="date"]');
  const publishTimeInput = document.querySelector('#publish-form input[name="time"]');
  if (publishCategorySelect && publishDateInput && publishTimeInput) {
    const applyDateRequirement = () => {
      const optional = publishCategorySelect.value === "Bons plans";
      publishDateInput.required = !optional;
      publishTimeInput.required = !optional;
      publishDateInput.parentElement.style.display = "";
      publishTimeInput.parentElement.style.display = "";
    };
    publishCategorySelect.addEventListener("change", applyDateRequirement);
    applyDateRequirement();
  }

  document.getElementById("publish-form").onsubmit = async (e) => {
    e.preventDefault();
    const submitBtn = e.target.querySelector("button[type=submit], .btn-primary");
    const fd = new FormData(e.target);
    const P = window.__wzPublier, commune = P ? P.commune() : null;   // petite commune (publier-evenement.js)
    const city = commune ? commune.ville : fd.get("city");
    if (!CITIES[city]) return;
    const centre = commune || CITIES[city], nomVille = commune ? commune.nom : CITIES[city].name;
    const place = commune && !fd.get("place").toLowerCase().includes(commune.nom.toLowerCase()) ? fd.get("place") + ", " + commune.nom : fd.get("place");
    const user = auth.currentUser;
    if (!user) {
      alert("Un instant, la connexion n'est pas encore prête — réessaie dans quelques secondes.");
      return;
    }
    if (submitBtn) submitBtn.disabled = true;

    const eventId = "community-" + Date.now();

    // 1. on tente de localiser précisément l'adresse saisie ; à défaut, le centre-ville
    // (avant : un point tiré au hasard, donc une fausse adresse sur la carte).
    let coords = await geocodePlace(fd.get("place"), nomVille);
    // une adresse trouvée à plus de 30 km est celle d'une autre commune du même nom
    if (!coords || haversineKm(coords.lat, coords.lng, centre.lat, centre.lng) > 30) {
      coords = {
        lat: centre.lat,
        lng: centre.lng,
      };
    }

    // 2. on envoie la photo si l'utilisateur en a joint une.
    // elle reste dans la fiche en attente et n'est rangée avec les photos publiques qu'à la validation (publier-evenement.js)
    let photoAttente = "";
    if (publishPhotoFile) {
      try { photoAttente = await window.__wzPhotoFiche.reduire(publishPhotoFile); }
      catch (err) {
        console.error("Photo illisible :", err);
        publishPhotoFile = null; if (publishPhotoInput) publishPhotoInput.value = ""; if (publishPhotoPreview) publishPhotoPreview.innerHTML = "";
        if (submitBtn) submitBtn.disabled = false;
        return showShareToast("Cette photo ne peut pas être lue. Choisis-en une autre, ou envoie sans photo.");
      }
    }

       const noFixedDate = !fd.get("date");
    const newEvent = {
      id: eventId,
      city,
      category: fd.get("category"),
      scene: CATEGORY_SCENE[fd.get("category")] || "village",
      title: fd.get("title"),
      isPlace: noFixedDate,
      date: fd.get("date") || null,
      time: fd.get("time") || "",
      place, 
      lat: coords.lat,
      lng: coords.lng,
      price: P ? P.prix(fd.get("price")) : fd.get("price") || "Voir sur place",
      thumb: "alt",
      photo: null,
      description: fd.get("description") || "Événement publié par un utilisateur.",
      status: "pending",
      authorId: user.uid,
      authorEmail: user.email || null,
      createdAt: Date.now(),
    };
    if (photoAttente) newEvent.photoAttente = photoAttente;
    if (commune) { newEvent.commune = commune.nom; if (commune.loin) newEvent.loin = true; }

    db.collection("communityEvents").doc(newEvent.id).set(newEvent)
      .then(() => {
        state.loyalty.points += 20;
        saveLoyalty();
        renderLoyalty();
        e.target.reset();
        if (P) P.remettre();
        publishPhotoFile = null;
        if (publishPhotoPreview) publishPhotoPreview.innerHTML = "";
        showView("confirm");
      })
      .catch(err => {
        alert("La publication a échoué : " + err.message);
      })
      .finally(() => {
        if (submitBtn) submitBtn.disabled = false;
      });
  };
});
 
