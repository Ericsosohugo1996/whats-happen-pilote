// divers-rescue.js — remet dans la bonne rubrique les sorties rangées « Autres sorties » (déc. 2026)
// Problème corrigé : les robots rangent dans « Divers » (= « Autres sorties ») tout ce qu'ils ne savent pas
// classer, et cette case est cachée dans « Tout ». Des sorties importantes disparaissaient ainsi de la liste
// (Grand Palais des Glaces, spectacles d'humour, illuminations, marchés de Noël…).
// Maintenant : on relit le titre (et quelques mots sûrs de la description) pour les ranger dans
// Spectacles, Musique, Sport, Marché, Famille ou Expo. Le reste (ateliers emploi, permanences…) reste caché.
// Les données des robots ne sont pas modifiées : le tri est refait dans le navigateur.
// Aussi : les événements ANNULÉS ou REPORTÉS (« [Reporté] … », « … - Cancelada ») ne sont plus affichés.
// Les « COMPLET » restent visibles : le mot est déjà dans leur titre (désistements possibles).
// Pour annuler : retirer la ligne divers-rescue.js dans index.html.
(function () {
  "use strict";
  if (typeof allEvents !== "function") return;
  var fold=function(s){return String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();};
  var NOISE=/job.?dating|recrut|emploi|candidat|embauche|alternance|conseil municipal|permanence|enquete publique|\bcv\b|insertion|reunion d.information|collecte|don du sang|\bapec\b|benevol|formation|aide numerique|groupe de parole|inscriptions?\b|concours de|\bdons?\b|solidarit|violences|accompagnement|numerique|demarches|france services|atelier (cv|emploi)|cours de francais|\bfle\b|immersion professionnelle|marche du travail|harcelement|handicap|traitement de texte|cybersecurite|\bcafe (ia|numerique)|club (de lecture|ados)|prix litteraire/;
  var R1=[
   ["Spectacles",/comedie musicale|spectacle|theatre|\bpiece\b|comedien|humour|humoriste|one.?(wo)?man|stand.?up|cirque|clown|magie|magicien|cabaret|marionnette|\bconte(s|ur)?\b|improvis|\bdanse\b|ballet|choregraph|opera|moliere|mise en scene|\bseul en scene|folies gruss|\bscene\b/],
   ["Musique",/concert|orchestre|\bjazz\b|recital|chorale|quatuor|\bdj\b|musique|chanteu|piano|gospel/],
   ["Sport",/patinoire|\bpatin|\bski\b|\bcourse\b|trail|marathon|randonnee|\bvelo\b|yoga|escalade|fitness|tournoi|\bmatch\b|natation|piscine|\bsport/],
   ["Marché",/marche de noel|village de noel|christmas village|\bmarche (de|des|aux|du|artisan|gourmand|nocturne)|\bmarket\b|\bfoire\b|braderie/],
   ["Famille",/\benfants?\b|jeune public|en famille|des \d+ ans|\d+ ?(a|-) ?\d+ ans|tout.?petits|\bados\b|jeunesse|bebes?|\bfamil/],
   ["Expo",/exposition|\bexpo\b|musee|galerie|vernissage|immersi|lumiere|lumineu|illumin|visite|balade|jeu de piste|patrimoine|monument|jardin|parc floral|serres|chateau|nocturne|projection|cinema|safari|zoo|aquarium|escape game|jeu de piste|mysteres?/],
  ];
  var STRONG=[
   ["Spectacles",/comedie musicale|\bspectacle\b|piece de theatre|\bau theatre\b|one.?(wo)?man.?show|humoriste|\bcirque\b/],
   ["Sport",/\bpatinoire\b/],
   ["Expo",/\bexposition\b|parcours (lumineux|immersif)|illuminations?\b|experience immersive|visite guidee/],
   ["Marché",/marche de noel|village de noel/],
  ];
  function rescue(ev){
    if(!ev||ev.isPlace||ev.category!=="Divers")return ev&&ev.category;
    var t=fold(ev.title), all=t+" "+fold(ev.description).slice(0,300);
    if(NOISE.test(all))return "Divers";
    for(var i=0;i<R1.length;i++)if(R1[i][1].test(t))return R1[i][0];
    var d=fold(ev.description).slice(0,200);
    for(var j=0;j<STRONG.length;j++)if(STRONG[j][1].test(d))return STRONG[j][0];
    return "Divers";
  }

  // déc. 2026 : aussi « [REPORT] », « … – Report » (en fin de titre ou suivi d'une ponctuation) et « temporairement suspendu(es) ».
  // « reportage », « Temps suspendu », « Poème suspendu » ne sont PAS concernés.
  var GONE = /\bannule(e|s|es)?\b|\bcancel(led|ed|ada|ado)?\b|\breporte(e|s|es)?\b|date reportee|\[\s*report(e|ee|s|es)?\s*\]|\s[-\u2013\u2014]\s*report(e|ee|s|es)?\s*($|[.!:;,)\]])|temporairement suspendu(e|s|es)?\b/;
  function gone(ev) {
    if (!ev || ev.isPlace) return false;
    if (ev.__wzGone === undefined) { try { ev.__wzGone = GONE.test(fold(ev.title)); } catch (e) { ev.__wzGone = false; } }
    return ev.__wzGone;
  }

  var base = allEvents;
  allEvents = function () { // eslint-disable-line no-global-assign
    var list = base.apply(this, arguments);
    for (var i = 0; i < list.length; i++) {
      var ev = list[i];
      if (!ev || ev.__wzRescued || ev.category !== "Divers") continue;
      ev.__wzRescued = 1;
      try { var c = rescue(ev); if (c && c !== "Divers") ev.category = c; } catch (e) {}
    }
    return list.some(gone) ? list.filter(function (ev) { return !gone(ev); }) : list;
  };
})();
