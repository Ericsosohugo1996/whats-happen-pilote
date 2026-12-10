// market-days.js — jours d'ouverture des marchés hebdomadaires (déc. 2026)
// Problème corrigé : beaucoup de marchés arrivent des robots avec une période (ex. 01/01 → 31/12)
// mais sans leur jour. Le site les affichait alors TOUS les jours (un marché du dimanche apparaissait le mardi).
// Maintenant : on lit le jour dans le titre ou la description (« tous les mardis », « dominical »,
// « du mardi au samedi »…) et le marché n'apparaît plus que ces jours-là.
// Les rythmes mensuels (« 1er samedi du mois ») ne sont pas modifiés.
// Marchés hebdomadaires dont le jour n'est écrit nulle part : titre « … · jour à vérifier », placés en fin
// de journée, et plus affichés quand on choisit une date précise (on ne sait pas s'ils ont lieu ce jour-là).
// Les marchés de Noël / d'hiver (ouverts tous les jours) ne sont pas concernés.
// Les données des robots ne sont pas modifiées : le calcul est refait dans le navigateur.
// Pour annuler : retirer la ligne market-days.js dans index.html.
(function () {
  "use strict";
  var R = window.WzRecurrence;
  if (!R || typeof allEvents !== "function") return;
  var fold=function(s){return String(s||"").normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase();};
  var DAYS={dimanche:0,lundi:1,mardi:2,mercredi:3,jeudi:4,vendredi:5,samedi:6};
  var DN="(dimanche|lundi|mardi|mercredi|jeudi|vendredi|samedi)";
  function guessDays(ev){
    var txt=fold(ev.title)+" . "+fold(ev.description).slice(0,400);
    // « 1er samedi du mois », « dernier dimanche du mois » : rythme mensuel, on ne devine pas
    txt=txt.replace(new RegExp("(1er|premier|deuxieme|2e|2eme|3e|3eme|troisieme|4e|dernier) "+DN+"s?( de chaque| du| de)? mois","g")," ");
    var set={};
    // « du mardi au samedi »
    var rr=new RegExp("du "+DN+"s? au "+DN+"s?","g"),m;
    while((m=rr.exec(txt))){var a=DAYS[m[1]],b=DAYS[m[2]];for(var k=0;k<7;k++){var d=(a+k)%7;set[d]=1;if(d===b)break;}}
    if(/dominical|dimanches? matin/.test(txt))set[0]=1;
    var re=new RegExp("\\b"+DN+"s?\\b(?!\\s*\\d)(?!\\s*(1er|premier))","g");
    while((m=re.exec(txt)))set[DAYS[m[1]]]=1;
    var out=Object.keys(set).map(Number).sort();
    return out.length&&out.length<7?out:null;
  }
  function needs(ev){
    if(!ev||ev.isPlace||(ev.category!=="Marché"&&!/march/.test(fold(ev.title))))return false;
    if(Array.isArray(ev.jours)&&ev.jours.length&&ev.jours.length<7)return false;
    var a=ev.dateDebut||ev.date,b=ev.dateFin||ev.dateEnd;
    if(!a||!b)return false;
    return (new Date(b)-new Date(a))/864e5>13;
  }

  function unknownDay(ev) {
    if (/noel|christmas|hiver|fetes|avent|lumiere|santons/.test(fold(ev.title + " " + ev.description))) return false;
    var a = ev.dateDebut || ev.date, b = ev.dateFin || ev.dateEnd;
    return (new Date(b) - new Date(a)) / 864e5 > 60 || /hebdomadaire/.test(fold(ev.title + " " + ev.description));
  }
  var TAG = " · jour à vérifier";

  function today() { return typeof window.__wzIsoDay === "function" ? window.__wzIsoDay(0) : R.parisToday(0); }
  var base = allEvents;
  allEvents = function () { // eslint-disable-line no-global-assign
    var list = base.apply(this, arguments), t = today();
    for (var i = 0; i < list.length; i++) {
      var ev = list[i];
      if (!ev || ev.__wzDays === t) continue;
      if (ev.__wzDays === undefined) {
        ev.__wzDays = 0;
        try {
          if (needs(ev)) {
            var d = guessDays(ev);
            if (d) { ev.jours = d; ev.__wzDaysOk = 1; }
            else if (unknownDay(ev)) { ev.__wzDayUnknown = 1; if (String(ev.title).indexOf(TAG) < 0) ev.title = ev.title + TAG; }
          }
        } catch (e) {}
      }
      if (!ev.__wzDaysOk) continue;
      ev.__wzDays = t;
      try { var n = R.nextOpening(ev, t); if (n) ev.date = n; } catch (e) {}
    }
    return list;
  };

  // jour inconnu : pas affiché quand on choisit un jour précis, « Demain » ou une période du calendrier
  var ISO = /^\d{4}-\d{2}-\d{2}$/;
  if (typeof matchesPeriod === "function") {
    var baseMatch = matchesPeriod;
    matchesPeriod = function (ev, period) { // eslint-disable-line no-global-assign
      if (ev && ev.__wzDayUnknown && period && typeof period === "string" &&
          (ISO.test(period) || period === "tomorrow" || period.indexOf("range:") === 0)) return false;
      return baseMatch(ev, period);
    };
    matchesPeriod.__wzRange = true;
  }

  // jour inconnu : en fin de journée (après les sorties sûres du même jour)
  function pushEnd(list) {
    if (!Array.isArray(list)) return list;
    var out = [], keep = [], late = [], cur = null;
    function flush() { out.push.apply(out, keep); out.push.apply(out, late); keep = []; late = []; }
    for (var i = 0; i < list.length; i++) {
      var ev = list[i], d = ev && !ev.isPlace && ev.date ? ev.date : "~";
      if (d !== cur) { flush(); cur = d; }
      (ev && ev.__wzDayUnknown ? late : keep).push(ev);
    }
    flush();
    return out;
  }
  try {
    var desc = Object.getOwnPropertyDescriptor(window, "__wzReorder");
    if (desc && desc.get && desc.set && desc.configurable) {
      Object.defineProperty(window, "__wzReorder", {
        configurable: true,
        get: function () { var f = desc.get.call(window); return function (all) { return pushEnd(f ? f(all) : all); }; },
        set: function (fn) { desc.set.call(window, fn); }
      });
    }
  } catch (e) {}
})();
