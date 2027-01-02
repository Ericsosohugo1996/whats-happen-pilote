// dedupe.js — un seul exemplaire des événements annoncés par deux robots (déc. 2026)
// Problème corrigé : le même spectacle arrivait par deux sources différentes avec des titres un peu
// différents (« Booder - Ah… l'École ! » chez DATAtourisme, « Booder » chez Ticketmaster) et apparaissait deux fois.
// Maintenant : même jour, même heure (ou heure inconnue), lieu à moins de 400 m, deux robots différents,
// et tous les mots importants du titre court présents dans le titre long → on ne garde qu'un exemplaire,
// celui qui a le plus d'informations (heure, photo, lien de billetterie).
// Les noms de ville et de salle ne comptent pas comme mots communs (pour ne pas confondre deux sorties du même lieu).
// Les données des robots ne sont pas modifiées : le tri est fait dans le navigateur.
// Déc. 2026 (2) : aussi les vrais doublons d'un MÊME robot (même jour, même heure, même lieu, même titre).
// Pour annuler : retirer la ligne dedupe.js dans index.html.
(function () {
  "use strict";
  if (typeof allEvents !== "function") return;
  var foldRaw=function(s){return String(s||"").normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase();};
  // déc. 2026 : chaque titre déjà simplifié (accents, majuscules) est gardé en mémoire. Avant, le même titre était
  // re-simplifié pour chaque paire comparée (des millions de fois sur Paris). Même résultat, juste plus rapide.
  // Pour annuler : remplacer cette fonction par « var fold=foldRaw; ».
  var foldMemo=new Map();
  var fold=function(s){var k=String(s||"");var v=foldMemo.get(k);if(v===undefined){if(foldMemo.size>200000)foldMemo.clear();v=foldRaw(k);foldMemo.set(k,v);}return v;};
  var STOP={};("le la les de du des d l a au aux et en un une pour sur avec par the of in to on s qu est son sa ses avec chez 2026 2027 1ere 1er").split(" ").forEach(function(w){STOP[w]=1;});
  var GEN={};("marche noel exposition expo concert concerts spectacle theatre visite visites guidee festival menu saint sylvestre soiree nouvel an reveillon atelier ateliers jazz musique live show cie compagnie groupe edition nuit fete journee conference projection film cinema danse tour tournee presente presentent feat avec apero apero de la vie paris lyon marseille bordeaux toulouse nantes lille massy salle maison culture place village").split(" ").forEach(function(w){GEN[w]=1;});
  function toks(t,skip){var o={},n=0;skip=skip||{};fold(t).replace(/[^a-z0-9]+/g," ").split(" ").forEach(function(w){if(w.length>1&&!STOP[w]&&!GEN[w]&&!skip[w]&&!o[w]){o[w]=1;n++;}});o.__n=n;return o;}
  function placeWords(e){var o={};fold(String(e.place||"")+" "+String(e.city||"")).replace(/[^a-z0-9]+/g," ").split(" ").forEach(function(w){if(w.length>2)o[w]=1;});return o;}
  function hav(a,b,c,d){var R=6371,r=Math.PI/180,x=Math.pow(Math.sin((c-a)*r/2),2)+Math.cos(a*r)*Math.cos(c*r)*Math.pow(Math.sin((d-b)*r/2),2);return 2*R*Math.asin(Math.sqrt(x));}
  // formules et forfaits (package, pack, VIP, meet & greet, abonnement, pass) : jamais fusionnés, on les laisse à part
  var FORMULE=/\bpackages?\b|\bpacks?\b|\bvip\b|meet\s*(&|and|et|n)?\s*greet|\babonnements?\b|\bpass\b/;
  // fête ou expo générale (Noël à…, festival, saison, exposition…) : pas fusionnée avec une animation précise dont le titre la contient
  // (« Un Noël à Pornic » / « Patinoire… / Un Noël à Pornic », « Exposition Signatures » / « Vernissage exposition Signatures »)
  var GENERAL=/\bnoel\b|\bexpo(sition)?s?\b|\bfetes?\b|\bfestival\b|\bsaison\b|\bprogramm(e|ation)\b|\bvillage\b|\billuminations?\b|\banimations?\b|\bweek.?end\b|\bvacances\b|temps forts?/;
  function same(a,b,pass){
    if(a.id===b.id||a.date!==b.date)return false;
    var fa=fold(a.title),fb=fold(b.title);
    if(FORMULE.test(fa)||FORMULE.test(fb))return false;
    var ta=(a.time||"").slice(0,5),tb=(b.time||"").slice(0,5);if(ta&&tb&&ta!==tb)return false;
    // déc. 2026 : même robot → seulement si même heure (connue des deux côtés), lieu à moins de 400 m, et même titre :
    // le titre court se retrouve EN ENTIER dans le long (accents, espaces et ponctuation ignorés ; chiffres gardés).
    // Ex. « Harry Potter et le Prince de Sang-Mele » / « … de Sang-Mêlé en Ciné-concert », Arkéa Arena, 29/12 à 20 h (OpenAgenda deux fois).
    // Mais « Mémoires rochelaises #1 » ≠ « #2 », « Puzzle (6-9 ans) » ≠ « Puzzle (+ de 10 ans) ».
    var oneSrc=String(a.source)===String(b.source);
    if(oneSrc!==(pass===2))return false;   // passage 1 : robots différents (règle d'origine) ; passage 2 : même robot
    if(oneSrc){
      if(!ta||ta!==tb)return false;
      if(!(+a.lat)||!(+b.lat)||hav(+a.lat,+a.lng,+b.lat,+b.lng)>0.4)return false;
      var na=fa.replace(/[^a-z0-9]+/g,""),nb=fb.replace(/[^a-z0-9]+/g,"");
      var sh=na.length<=nb.length?na:nb,lg=sh===na?nb:na;
      if(!(sh.length>=8&&lg.indexOf(sh)>=0))return false;
      // titre général précédé d'autre chose dans le titre long = animation précise : « Un Noël à Pornic » ≠ « Patinoire… / Un Noël à Pornic »
      // (mais « A la rescousse du Père Noël » = « A la Rescousse du Père Noël - La Comédie de Besançon » : même début)
      if(lg.indexOf(sh)>0&&GENERAL.test(sh===na?fa:fb))return false;
      return true;
    }
    if(!(+a.lat)||!(+b.lat)||hav(+a.lat,+a.lng,+b.lat,+b.lng)>0.4)return false;
    // les mots du lieu (nom de la ville, de la salle) ne comptent pas : « Marché de Saint-Denis » ≠ « Apéro — Saint-Denis »
    var A=a.__tk||(a.__tk=toks(a.title,placeWords(a))),B=b.__tk||(b.__tk=toks(b.title,placeWords(b)));
    var small=A.__n<=B.__n?A:B,big=small===A?B:A;if(small.__n<1)return false;
    var n=0;for(var w in small)if(w!=="__n"&&big[w])n++;
    if(n<small.__n)return false;           // tous les mots distinctifs du titre court sont dans l'autre
    if(small.__n===1&&big.__n>3)return false; // un seul mot commun face à un long titre : trop risqué
    return true;
  }
  function score(e){return (e.time?8:0)+(e.photo?4:0)+(e.link?2:0)+(/ticketmaster|shotgun/.test(e.source)?1:0)+Math.min(String(e.description||"").length,400)/1000;}

  // janv. 2027 : la fiche gardée n'a pas toujours le prix (« Voir sur place »), alors que la fiche cachée le donne (Yves Duteil à Béziers : 38 €).
  // On recopie alors ce prix sur la fiche gardée. Un prix déjà précis n'est jamais remplacé. Rien n'est écrit dans les données.
  // Pour annuler : retirer les deux appels à prixDe().
  var VAGUE=/^(voir sur place|billetterie en ligne|payant|prix [aà] v[ée]rifier)?$/i,PRECIS=/\d\s*(€|eur)|^gratuit$|prix libre/i;
  function prixDe(cachee,gardee){if(VAGUE.test(String(gardee.price||"").trim())&&PRECIS.test(String(cachee.price||"").trim()))gardee.price=cachee.price;}

  function key(e) { return e.source + "|" + e.id; }
  var cacheLen = -1, cacheDay = "", hidden = null;
  function compute(list) {
    hidden = {};
    // 30/12/2026 : les sorties saisies à la main (SEED_EVENTS, sans « source ») sont comparées aussi. Un robot peut trouver plus tard la même
    // (« Ghetto : compagnie Dissociée » / « Spectacle Ghetto », Verdun) : on garde la fiche la plus complète. Les sorties proposées par des visiteurs ne sont pas touchées.
    var groups = {}, saisies = new Set(typeof SEED_EVENTS !== "undefined" ? SEED_EVENTS : []);
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (!e || e.isPlace || !e.date || !e.id || (!e.source && !saisies.has(e))) continue;
      var k = e.date + "|" + e.city;
      (groups[k] = groups[k] || []).push(e);
    }
    // deux passages : d'abord entre robots différents (exactement comme avant), puis entre fiches d'un même robot
    // parmi celles qui restent. Ainsi une fusion « même robot » ne change jamais le résultat des fusions entre robots (cas Valentina).
    for (var pass = 1; pass <= 2; pass++)
    for (var g in groups) {
      var l = groups[g];
      if (l.length < 2 || l.length > 3000) continue;
      for (var a = 0; a < l.length; a++) {
        if (hidden[key(l[a])]) continue;
        for (var b = a + 1; b < l.length; b++) {
          if (hidden[key(l[b])]) continue;
          var x = l[a], y = l[b];
          try { if (!same(x, y, pass)) continue; } catch (err) { continue; }
          if (score(x) >= score(y)) { hidden[key(y)] = 1; prixDe(y, x); } else { hidden[key(x)] = 1; prixDe(x, y); break; }
        }
      }
    }
  }
  var base = allEvents;
  allEvents = function () { // eslint-disable-line no-global-assign
    var list = base.apply(this, arguments);
    try {
      var day = typeof window.__wzIsoDay === "function" ? window.__wzIsoDay(0) : "";
      if (list.length !== cacheLen || day !== cacheDay) { compute(list); cacheLen = list.length; cacheDay = day; }
      var n = 0; for (var k in hidden) { n = 1; break; }
      if (!n) return list;
      return list.filter(function (e) { return !(e && !e.isPlace && e.id && hidden[key(e)]); });
    } catch (e) { return list; }
  };
})();
