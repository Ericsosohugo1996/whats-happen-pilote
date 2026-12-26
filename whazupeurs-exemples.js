// whazupeurs-exemples.js — sorties d'exemple des Whazupeurs, chargées seulement sur la version d'essai (whazupeurs.js le décide). Jamais sur whazup.fr.
// Rien de réel : pseudos, sorties et lieux sont inventés et tous marqués « Exemple ». À supprimer après le lancement.
(function () {
  "use strict";
  if (!/^whazup-essai\.|^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return;
  function dessin(a, b) { return "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="' + a + '"/><stop offset="1" stop-color="' + b + '"/></linearGradient></defs><rect width="1200" height="900" fill="url(#g)"/><path d="M0 700L330 430 560 620 800 380 1200 700V900H0z" fill="#fff" opacity=".18"/><circle cx="900" cy="220" r="80" fill="#fff" opacity=".3"/></svg>'); }
  var P = [["Exemple 1", "Verdun", "55"], ["Exemple 2", "Épernay", "51"], ["Exemple 3", "Verdun", "55"], ["Exemple 4", "Saint-Nazaire", "44"]], POS = { Verdun: [49.1593, 5.3844], "Épernay": [49.0434, 3.9556], "Saint-Nazaire": [47.2734, -2.2137] };
  var S = [["Marché", "Exemple : le marché des producteurs", "09:00", "Gratuit"], ["Expo", "Exemple : l’atelier de poterie ouvre ses portes", "14:30", "Gratuit"], ["Musique", "Exemple : concert à la salle des fêtes", "20:30", "5 €"], ["Famille", "Exemple : après-midi jeux de société", "", "Voir sur place"]];
  var N = [7, 5, 4, 3], l = [], maintenant = new Date(), debut = new Date(maintenant.getFullYear(), maintenant.getMonth(), 1).getTime();
  P.forEach(function (p, i) {
    var g = POS[p[1]], ville = Object.keys(CITIES).filter(function (k) { return CITIES[k].name === p[1]; })[0] || "verdun";
    for (var n = 0; n < N[i]; n++) {
      var s = S[(i + n) % 4], d = new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate() + 3 + n * 3 + i), photo = n % 2 === 0;
      l.push({ id: "community-whazupeur-exemple-" + i + "-" + n, city: ville, category: s[0], scene: "village", title: s[1], isPlace: false, date: d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2), time: s[2],
        place: "Lieu d’exemple, " + p[1], lat: g[0], lng: g[1], price: s[3], thumb: "alt", photo: photo ? dessin(["#FF8A5B", "#5B5CF0", "#0B7A46", "#E84393"][(i + n) % 4], ["#5B5CF0", "#E84393", "#FF8A5B", "#4B4CE0"][(i + n) % 4]) : null,
        description: "Texte d’exemple : cette sortie n’existe pas. Ici, le Whazupeur raconte pourquoi il faut y aller.", status: "approved", authorId: "exemple-" + i, createdAt: debut + n * 1000,
        whazupeur: { pseudo: p[0], commune: p[1], dep: p[2], compte: true, maPhoto: photo, adresseTrouvee: true } });
    }
  });
  window.__wzpExemples = l;
  try { if (document.querySelector(".wzp")) return; renderDiscover(); } catch (e) {}
})();
