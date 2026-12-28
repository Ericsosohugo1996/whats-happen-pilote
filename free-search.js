// ---- recherche libre ----
let __searchQuery = "";

const __baseVisibleEventsOriginal = baseVisibleEvents;
baseVisibleEvents = function () {
  let events = __baseVisibleEventsOriginal();
  if (!__searchQuery) return events;
  const fold = function (x) { return String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); };
  let q = fold(__searchQuery);
  // nouveau/recherche.js comprend « concert demain gratuit » : il filtre, et on cherche ici les mots qui restent
  const lu = window.WzRecherche ? window.WzRecherche.lire(__searchQuery) : null;
  if (lu && (lu.compris || lu.vide)) {
    events = events.filter(function (ev) { return window.WzRecherche.garde(ev, lu); });
    if (!lu.reste) return events;
  }
  const entier = q;
  if (lu && lu.reste) q = lu.reste;
  // tolère les petites fautes de frappe (« bansky » trouve « Banksy », « picaso » trouve « Picasso »)
  const qw = q.split(/[^a-z0-9]+/).filter(function (w) { return w.length >= 2; });
  function close(a, b) {   // distance d'édition (avec inversion de 2 lettres) <= 1, ou <= 2 pour les mots longs
    const max = a.length >= 7 ? 2 : 1;
    if (Math.abs(a.length - b.length) > max) return false;
    const d = [];
    for (let i = 0; i <= a.length; i++) { d[i] = [i]; }
    for (let j = 0; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) {
      let rowMin = Infinity;
      for (let j = 1; j <= b.length; j++) {
        const c = a[i - 1] === b[j - 1] ? 0 : 1;
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
        if (d[i][j] < rowMin) rowMin = d[i][j];
      }
      if (rowMin > max) return false;
    }
    return d[a.length][b.length] <= max;
  }
  // un mot court est cherché en entier (« lac » n'est pas dans « place », « spa » n'est pas dans « spatial ») ;
  // pendant la frappe (« fest »), à défaut, comme début de mot
  const texte = function (ev) { return " " + fold(ev.title + " " + (ev.category || "") + " " + (ev.description || "") + " " + (ev.place || "")).replace(/[^a-z0-9]+/g, " ") + " "; };
  qw.filter(function (w) { return w.length <= 4; }).forEach(function (w) {
    const T = events.map(texte), tient = function (re) { return events.filter(function (ev, i) { return re.test(T[i]); }); };
    const l = tient(new RegExp(" " + w + "(s|x|e|es)? "));
    events = l.length ? l : tient(new RegExp(" " + w));
  });
  // un mot qui existe tel quel n'est pas une faute de frappe : « trail » ne cherche pas « trait » ; et la première lettre est presque toujours juste : « foire » n'est pas « Loire »
  const exacts = {};
  qw.forEach(function (w) { const re = new RegExp("(^|[^a-z0-9])" + w); exacts[w] = events.some(function (ev) { return re.test(fold(ev.title) + " " + fold(ev.place)); }); });
  // un mot est cherché au début des mots (« trail » n'est pas dans « vitrail ») ; à l'intérieur seulement si aucune sortie ne le contient ainsi
  const H = events.map(function (ev) { return fold(ev.title) + " " + fold(ev.category) + " " + fold(ev.description) + " " + fold(ev.place); });
  const debuts = {}, dedans = function (hay, w) { return debuts[w] ? debuts[w].test(hay) : hay.includes(w); };
  qw.concat(q, entier).forEach(function (w) { const re = new RegExp("(^|[^a-z0-9])" + w.replace(/[^a-z0-9 ]/g, "\\$&")); if (w && H.some(function (h) { return re.test(h); })) debuts[w] = re; });
  return events.filter(function (ev, i) {
    const hay = H[i];
    if (dedans(hay, q) || dedans(hay, entier)) return true;
    if (!qw.length) return false;
    const words = ev.__sw || (ev.__sw = (fold(ev.title) + " " + fold(ev.place)).split(/[^a-z0-9]+/).filter(function (w) { return w.length >= 3; }));
    return qw.every(function (w) {
      if (dedans(hay, w)) return true;
      if (w.length < 4 || exacts[w] || window.WzRecherche && window.WzRecherche.sur && window.WzRecherche.sur(w)) return false;
      return words.some(function (x) { return x[0] === w[0] && close(w, x); });
    });
  });
};

function __ensureSearchBox() {
  if (document.getElementById("free-search-box")) return;
  const toolbar = document.querySelector(".toolbar");
  if (!toolbar || !toolbar.parentNode) return;
  const wrap = document.createElement("div");
  wrap.id = "free-search-wrap";
  wrap.style.cssText = "margin: 0 16px 12px;";
    wrap.innerHTML =
    '<input type="text" id="free-search-box" data-i18n-placeholder="🔍 Rechercher un événement..." placeholder="🔍 Rechercher un événement..." style="width:100%; padding:11px 14px; border-radius:12px; border:1px solid rgba(0,0,0,0.15); font-size:14px; box-sizing:border-box;">';
  toolbar.parentNode.insertBefore(wrap, toolbar);
  if (typeof applyTranslation === "function") applyTranslation();
  document.getElementById("free-search-box").oninput = function (e) {
    __searchQuery = e.target.value.trim();
    window.__wzQuerySig = __searchQuery ? __wzPlaceSig() : undefined;
    if (__searchQuery && typeof __toggleResultsContent === "function") {
      __hasPickedFilter = true;
      __toggleResultsContent(true);
    }
    renderDiscover();
  };
}

const __renderDiscoverBaseSearch = renderDiscover;
// Le mot cherché appartient à la ville (ou à « autour de moi ») où il a été tapé : si on change de ville, il est effacé,
// sinon l'ancienne recherche reste active dans la nouvelle ville. (window.__wzQuerySig = lieu du mot cherché)
function __wzPlaceSig() { try { return String(state.city) + "|" + (state.userPos ? state.userPos.lat + "," + state.userPos.lng : ""); } catch (e) { return ""; } }
renderDiscover = function () {
  try {
    if (__searchQuery) {
      const here = __wzPlaceSig();
      if (window.__wzQuerySig === undefined) window.__wzQuerySig = here;
      else if (window.__wzQuerySig !== here) {
        __searchQuery = ""; window.__wzQuerySig = undefined;
        const b = document.getElementById("free-search-box"); if (b) b.value = "";
      }
    } else window.__wzQuerySig = undefined;
  } catch (e) {}
  __ensureSearchBox();
  __renderDiscoverBaseSearch();
  const wrap = document.getElementById("free-search-wrap");
  if (wrap) wrap.style.display = typeof __hasPickedCity !== "undefined" && __hasPickedCity ? "" : "none";
  const box = document.getElementById("free-search-box");
  if (box && document.activeElement !== box) box.value = __searchQuery;
};
