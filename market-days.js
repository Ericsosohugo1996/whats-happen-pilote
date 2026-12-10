// market-days.js — jours d'ouverture des marchés hebdomadaires (déc. 2026)
// Problème corrigé : beaucoup de marchés arrivent des robots avec une période (ex. 01/01 → 31/12)
// mais sans leur jour. Le site les affichait alors TOUS les jours (un marché du dimanche apparaissait le mardi).
// Maintenant : on lit le jour dans le titre ou la description (« tous les mardis », « dominical »,
// « du mardi au samedi »…) et le marché n'apparaît plus que ces jours-là.
// Les rythmes mensuels (« 1er samedi du mois ») et les marchés sans jour écrit ne sont pas modifiés.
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

  function today() { return typeof window.__wzIsoDay === "function" ? window.__wzIsoDay(0) : R.parisToday(0); }
  var base = allEvents;
  allEvents = function () { // eslint-disable-line no-global-assign
    var list = base.apply(this, arguments), t = today();
    for (var i = 0; i < list.length; i++) {
      var ev = list[i];
      if (!ev || ev.__wzDays === t) continue;
      if (ev.__wzDays === undefined) {
        ev.__wzDays = 0;
        try { if (needs(ev)) { var d = guessDays(ev); if (d) { ev.jours = d; ev.__wzDaysOk = 1; } } } catch (e) {}
      }
      if (!ev.__wzDaysOk) continue;
      ev.__wzDays = t;
      try { var n = R.nextOpening(ev, t); if (n) ev.date = n; } catch (e) {}
    }
    return list;
  };
})();
