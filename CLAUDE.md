# Consignes pour Claude

## Événements saisis à la main (`SEED_EVENTS` dans `app.js`)

### Avant toute modification de `SEED_EVENTS`

- Vérifier les doublons avec les données des robots **avant** de proposer quoi que ce soit.
- Montrer le résultat de cette vérification à l'utilisateur **avant** de proposer le bloc à coller.
- Ne jamais modifier les données générées par les robots (dossier `data/` et fichiers `*-events.json`).

### Données des robots à consulter

- Fichiers par ville : `data/events/<ville>.json` et `data/events/<ville>.soon.json` (événements plus lointains).
- Fichiers des sources : `ticketmaster-events.json`, `openagenda-events.json`, `datatourisme-events.json`, `shotgun-events.json`.

### Contrôle de fraîcheur : villes « vides »

- Une ville ne compte comme « vide » que si elle n'a **aucun** événement à venir au total : `SEED_EVENTS` + toutes les données des robots ci-dessus.
- Une ville avec peu de saisies manuelles mais bien fournie par les robots n'est **pas** prioritaire.

### Doublons

- Avant de proposer un événement, vérifier qu'il n'existe pas déjà dans les données des robots : même date, même salle ou même lieu, titre proche.
- Pour les grandes salles déjà couvertes par Ticketmaster (Zénith, Arena, Palais des congrès…), ne rien proposer : c'est un doublon assuré.
- Rappel : en décembre 2026, 15 événements proposés sur 20 étaient des doublons.

### Format du résultat

Toujours rendre deux listes :

1. « Villes réellement vides »
2. « Événements nouveaux confirmés absents des robots »
