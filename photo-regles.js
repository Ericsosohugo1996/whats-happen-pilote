// ---- Règles communes « photos vérifiées » (utilisées par le site ET par le robot photos-verifiees.js) ----
// - quels lieux sont « touristiques » (jamais la photo d'un autre lieu : photo vérifiée, sinon dessin Whazup)
// - quels lieux / événements peuvent garder une photo d'ambiance (bars, restaurants, marchés, brocantes…)
// - les « mots distinctifs » d'un nom, pour vérifier qu'une photo parle bien du même lieu
(function (root, factory) {
  var api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.WzPhotoRegles = api;
})(typeof window !== "undefined" ? window : this, function () {
  "use strict";

  function fold(t) { return String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); }

  // mots trop courants pour prouver qu'une photo montre CE lieu (« Église Notre-Dame » ne suffit pas)
  var COMMON = new Set(("chateau chateaux musee museum museo jardin jardins parc domaine eglise chapelle cathedrale basilique abbaye " +
    "prieure collegiale temple visite visites atelier famille escape maison place galerie espace centre theatre salle tour tours " +
    "porte moulin villa plage grand grande petit petite saint sainte saints notre dame ancien ancienne vieux vieille royal royale " +
    "national nationale departemental municipal municipale proche site sites lieu monument monuments fontaine pont port cap phare " +
    "fort citadelle remparts rempart quartier village ville centre-ville rue avenue boulevard route chemin square jardinet parvis " +
    "halle halles marche marches gare hotel palais cour cours foret bois lac etang riviere fleuve source sentier point vue " +
    "belvedere panorama view church chapel castle museum garden park square street house tower gate bridge beach france french " +
    "institut fondation opera exterior interior facade facades vers depuis avec dans sous entre photo image file jpeg detail details nord ouest " +
    "est ouest north south east west " +
    // régions, départements, territoires : présents dans la description de milliers de photos, ils ne prouvent rien
    "france alsace lorraine champagne bourgogne bretagne normandie picardie provence alpes cote azur riviera occitanie languedoc roussillon " +
    "aquitaine gascogne pays basque auvergne rhone savoie dauphine limousin poitou charentes vendee loire anjou touraine berry sologne " +
    "centre corse corsica mayotte reunion guadeloupe martinique guyane var vaucluse gard herault bouches gironde landes vosges jura " +
    "ardeche drome isere oise somme flandre artois hainaut maures esterel camargue luberon cevennes pyrenees").split(" "));

  // mots distinctifs d'un nom (sans les mots courants, ni le nom de la ville)
  // extra : autres mots à ignorer (ex. noms de toutes les villes : « Citadelle de Saint-Tropez » ne se prouve pas par « tropez »)
  function words(t, cityName, extra) {
    var city = new Set(fold(cityName).split(/[^a-z0-9]+/).filter(Boolean));
    if (extra) extra.forEach(function (w) { city.add(w); });
    var out = [];
    fold(t).split(/[^a-z0-9]+/).forEach(function (w) {
      if (w.length < 4 || COMMON.has(w) || city.has(w) || /^\d+$/.test(w)) return;
      if (out.indexOf(w) < 0) out.push(w);
    });
    return out;
  }
  // deux textes partagent-ils un mot distinctif ? (tolère pluriels et féminins : « sarrazin » ~ « sarrazins », « sarrazine » ; pas « martin » ~ « martini »)
  function shareWord(a, b) {
    for (var i = 0; i < a.length; i++) for (var j = 0; j < b.length; j++) {
      var x = a[i], y = b[j];
      if (x === y) return true;
      if (x + "s" === y || y + "s" === x || x + "x" === y || y + "x" === x || x + "e" === y || y + "e" === x) return true;
    }
    return false;
  }

  // types de lieux touristiques (titre)
  var TOURIST_RE = /\b(chateau|eglise|chapelle|cathedrale|basilique|abbaye|prieure|collegiale|temple|mosquee|synagogue|musee|museum|fondation|galerie|monument|memorial|statue|fontaine|place|plage|jardin|parc|arboretum|cap|phare|fort|citadelle|tour|porte|pont|remparts?|dolmen|menhir|oppidum|vestiges?|ruines?|site|belvedere|panorama|point de vue|calanque|lac|cascade|gorges?|grotte|foret|ile|port|vieux|village|quartier|villa|maison|moulin|arenes|theatre antique|aqueduc|palais|hotel de ville|beffroi|halle|cloitre|crypte|viaduc|sentier|mont|pic|col|dune|marais|reserve|vignobles?)\b/;
  // grands sites : la photo peut avoir été prise plus loin du point (plage, parc, cap…)
  var LARGE_RE = /\b(plage|parc|jardin|arboretum|cap|calanque|lac|cascade|gorges?|foret|ile|port|citadelle|remparts?|domaine|vignobles?|dune|marais|reserve|mont|massif|sentier|baie|golfe|presqu.?ile|vallee|plateau|site)\b/;

  function isBarOrResto(ev) {
    if (!ev) return false;
    if (ev.isBar || ev.category === "Bar" || ev.category === "Restaurant" || ev.category === "Resto") return true;
    return /^(bar-|osm-bar|resto|restaurant)/.test(String(ev.id || ""));
  }
  function isMarketLike(ev) { return ev && (ev.category === "Marché" || ev.category === "Brocante"); }

  // lieu touristique : un lieu « À voir » (musée, monument, plage…), pas un bar / resto / marché
  function isTourist(ev) {
    if (!ev || !ev.isPlace || isBarOrResto(ev) || isMarketLike(ev)) return false;
    if (ev.category === "À voir") return true;
    return TOURIST_RE.test(fold(ev.title));
  }
  function isLarge(title) { return LARGE_RE.test(fold(title)); }

  // groupes de photos d'illustration des robots (type-photos.json) : « ambiance » (une salle, un marché, une foule…)
  // ou « monument » (un vrai château, une vraie église ailleurs en France : jamais montré)
  // (théâtres et cinémas : ce sont de vraies salles reconnaissables, donc un dessin plutôt que la salle d'une autre ville)
  var AMBIANCE_POOLS = { livre: 1, concert: 1, club: 1, marche: 1, sport: 1, brocante: 1, festival: 1 };

  // photo de banque d'images donnée par l'organisateur ou l'office (déc. 2026) : une illustration, pas une photo de la sortie.
  // On regarde le crédit et le nom du fichier (« market-3860952-1280.jpg » : la façon de nommer de Pixabay).
  // Laissés tels quels : affiches, Canva et Getty (souvent la vraie affiche ou le vrai artiste), visuels Shotgun et Ticketmaster,
  // et « libre de droits » seul hors DATAtourisme (à Paris, c'est souvent la photo de presse du groupe).
  var BANQUE = /pixabay|unsplash|pexels?(?![a-z])|freepik|shutterstock|istock|adobe[ _-]?stock|depositphotos|dreamstime|123rf|fotolia/i,
    PIXABAY = /[-_]\d{5,8}[-_](640|1280|1920|960[-_]720)(?=[-_.])/, LIBRE = /libres? de droits?|librededroits?/i;
  function banque(ev) {
    var u = String((ev && ev.photo) || ""), c = String((ev && ev.photoCredit) || ""), src = String((ev && ev.source) || "");
    if (!/^https?:/i.test(u) || ev.isPlace || /shotgun|ticketmaster/.test(src)) return false;
    try { u = decodeURIComponent(u); } catch (e) {}
    if (/canva(?!s)|affiche|flyer/i.test(u + " " + c)) return false;
    return BANQUE.test(u + " " + c) || PIXABAY.test(u) || (/^datatourisme/.test(src) && LIBRE.test(c));
  }

  // L'image d'ambiance des listes communes (stade, boîte de nuit, scène rock, halle) correspond-elle vraiment à la sortie ? (30/12/2026)
  // Une piste de danse va à un réveillon ou à un bal, une scène à un concert rock ; pas à un loto, à un concert d'épiphanie ni à une randonnée.
  // Sinon, on montre plutôt la commune ou le quartier de la sortie.
  var FETE = /\b(bals?|djs?|dans\w*|disco\w*|clubbing|karaoke|electro|techno|salsa|bachata|kizomba|nouvel an|reveillons?|sylvestre|31 decembre|fete|party|new year)\b/,
    SCENE = /\b(rock|metal|punk|blues|jazz|funk|reggae|rap|hip hop|pop|tribute|jam|live)\b/;
  function ambianceJuste(ev) {
    var t = fold(String((ev && ev.title) || "")).replace(/[^a-z0-9]+/g, " "), c = ev && ev.category;
    if (c === "Soirée") return FETE.test(t) || SCENE.test(t);
    if (c === "Musique") return SCENE.test(t) || (FETE.test(t) && !/\bconcert\b/.test(t));
    return !/^(Marché|Brocante|Expo|Festival|Sport)$/.test(c);
  }

  return { fold: fold, words: words, shareWord: shareWord, isTourist: isTourist, isLarge: isLarge,
    isBarOrResto: isBarOrResto, isMarketLike: isMarketLike, AMBIANCE_POOLS: AMBIANCE_POOLS, banque: banque, ambianceJuste: ambianceJuste, COMMON: COMMON };
});
