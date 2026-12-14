// Prix cohérent sur la fiche (15 déc. 2026) — AFFICHAGE SEULEMENT : aucune donnée des robots n'est modifiée.
// Quand le badge de prix vient d'une billetterie (Shotgun, Ticketmaster…) et que la description cite d'AUTRES montants
// en euros, le badge ne doit pas contredire le texte :
//   - badge avec un montant (ex. « Dès 3,29 € », frais de billetterie compris) → « Dès 3,29 € en ligne »
//   - badge sans montant (« Gratuit », « Payant », « Voir sur place »…)       → « Prix : voir la description »
// Si la description ne cite aucun montant, ou seulement ceux du badge, ou seulement des prix de consommations
// (bière, cocktail, bouteille…), rien ne change.
// Exemple : « Envie de chanter au Fluctuart » — Shotgun « Dès 3,29 € », texte « entrée à 2 euros ou 7 euros avec boisson ».
(function () {
  "use strict";
  var BILLETTERIES = /shotgun|ticketmaster|fnac|francebillet|seetickets|digitick|weezevent|helloasso|billetreduc|dice|eventbrite|billetterie/i;
  var MONTANT = /(\d{1,4}(?:[.,]\d{1,2})?)\s*(?:€|euros?\b|eur\b)/gi;
  // prix des CONSOMMATIONS (« pinte à 4 € », « cocktails à 10 € », « bottle 130 € ») : ils ne contredisent pas le prix
  // d'entrée, on les ignore (mot de consommation juste AVANT le montant ; « 7 euros avec boisson incluse » reste compté)
  var CONSO = /(bi[eè]res?|pintes?|shots?|shooters?|cocktails?|consos?|consommations?|boissons?|softs?|verres?|bouteilles?|bottles?|vestiaire|happy ?hour|planches?|vins?|champagne|food|burgers?|pizzas?|tapas|snacks?)\b[^€\d]{0,25}$/i;
  function montants(t, sansConso) {
    var out = [], m, s = String(t || ""); MONTANT.lastIndex = 0;
    while ((m = MONTANT.exec(s))) {
      var v = parseFloat(m[1].replace(",", ".")); if (!isFinite(v) || v <= 0) continue;
      if (sansConso && CONSO.test(s.slice(Math.max(0, m.index - 40), m.index))) continue;
      out.push({ v: v, txt: m[1] });
    }
    return out;
  }
  function billetterie(ev) { return BILLETTERIES.test(String(ev.source || "")) || BILLETTERIES.test(String(ev.priceSource || "")); }
  // prix à afficher sur la fiche ; null = garder le prix d'origine
  function prixFiche(ev) {
    if (!ev || !ev.price || !billetterie(ev)) return null;
    var texte = montants(ev.description, true); if (!texte.length) return null;
    var badge = montants(ev.price);
    if (badge.length) {
      var autres = texte.filter(function (t) { return !badge.some(function (b) { return Math.abs(b.v - t.v) < 0.01; }); });
      if (!autres.length) return null;   // le texte cite le même prix : rien à corriger
      var min = badge.reduce(function (a, b) { return b.v < a.v ? b : a; });
      return { texte: "Dès " + min.txt + " € en ligne", type: "paid" };
    }
    return { texte: "Prix : voir la description", type: "paid" };
  }
  window.wzPrixFiche = prixFiche;
})();
