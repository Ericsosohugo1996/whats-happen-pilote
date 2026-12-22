# Tâche programmée : contrôle quotidien d'un lot de photos (texte de la tâche)

À créer SEULEMENT après la fusion dans main, quand Eric aura écrit « fusionne dans main ».
Horaire : chaque jour vers 18 h 40, heure de Paris (une nouvelle session à chaque fois).
Autorisation d'Eric (15/12/2026) : cette tâche peut enregistrer DIRECTEMENT dans main, uniquement le dossier
photos-controlees/ et le fichier photos-refusees.json, et seulement avec des photos validées à l'œil. Rien d'autre.

---

Tu contrôles à l'œil un lot de photos trouvées par le robot photos de Whazup (dépôt ericsosohugo1996/whats-happen-pilote), puis tu fais le point à Eric, en français.

Règles absolues :
- Ne publie QUE des photos que tu as vues et validées à l'œil. Une photo que tu n'as pas pu voir (image non chargée, illisible) reste EN ATTENTE : elle n'est jamais validée ni refusée, et sera revue à un prochain contrôle. On ne refuse qu'une photo vue, avec la raison de ce qu'elle montre (règle d'Eric, 17/12/2026).
- Ne modifie que deux choses : le dossier photos-controlees/ et le fichier photos-refusees.json. Ne touche à aucun fichier de données des robots (dossier data/, fichiers *-events.json) ni aux 4 scripts de stabilisation (multi-day-dates.js, divers-rescue.js, market-days.js, dedupe.js), ni à aucun autre fichier.
- Une photo n'est validée que si elle montre bien le lieu nommé (pas un autre lieu, pas une personne, pas un intérieur sans rapport, pas une vue lointaine où le lieu ne se reconnaît pas). Au moindre doute réel : « revoir » (en attente).
- Ne fusionne rien, ne modifie aucun réglage, ne lance aucun robot.

Étapes :
1. `node outils/controle-humain.js etat` pour voir l'avancement.
2. `node outils/controle-humain.js planche lot <dossier de travail> 300` (300 photos au plus : d'abord les photos jamais présentées, 10 villes au plus, puis les photos en attente dont le délai est passé : 7 jours pour une image non chargée, 30 jours pour un doute). Les images non chargées ne figurent pas sur les planches. Pour revoir tout de suite les photos en attente : `planche attente`. Réseau : `NODE_USE_ENV_PROXY=1` si besoin.
3. Regarde CHAQUE planche (planche-1.png, planche-2.png…) en entier, photo par photo, en lisant le nom du lieu et du fichier.
4. `node outils/controle-humain.js decider <dossier> refus=N:raison,N:raison revoir=N,N` — chaque refus porte sa raison ; les photos non vues (image non chargée) restent automatiquement en attente, notées avec les doutes dans photos-controlees/_attente.json. Ne mets jamais un numéro non vu dans « refus= ».
5. Vérifie avec `git status` que seuls photos-controlees/ et photos-refusees.json ont changé (sinon : annule tout et signale-le à Eric). Ajoute ces deux seuls éléments (`git add photos-controlees photos-refusees.json`), enregistre (message de commit terminé par [skip ci]) et pousse DIRECTEMENT sur main (`git pull --rebase origin main` puis `git push origin HEAD:main`) : c'est la seule écriture sur main autorisée, et seulement pour ces deux éléments.
6. Fais le point à Eric avec le contenu de <dossier>/point.md : villes du lot ; nombre de photos validées, refusées et en attente ; la liste des refus avec la raison de chacun ; et l'avancement du tour national (ligne « Tour national » de l'étape 1). Termine par « Ne fusionne rien sans mon go. »

S'il n'y a aucune photo à contrôler : dis-le simplement, avec l'avancement du tour national.
