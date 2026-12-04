# Lot 2B — robots plus fiables : pas-à-pas

Une action par étape. Les libellés de GitHub et de Cloudflare peuvent changer un peu d'un mois à l'autre :
cherchez le mot le plus proche.

**Le jeton GitHub : vous seul le voyez.** Vous le créez sur GitHub et vous le collez directement dans
Cloudflare. Ne le collez nulle part ailleurs (ni dans une conversation, ni dans un fichier, ni sur GitHub).

Ce qui change, en résumé :

- un nouveau Worker Cloudflare, **whazup-planificateur**, lance chaque nuit les robots GitHub à l'heure prévue,
  l'un après l'autre, au lieu d'attendre l'horaire GitHub (8 à 10 heures de retard aujourd'hui) ;
- un robot GitHub **« Alerte robots en retard »** ouvre une issue (vous recevez un e-mail de GitHub) si une source
  n'a pas réussi depuis plus de 36 heures, et la ferme quand elle repart ;
- le robot Cloudflare **whazup-datatourisme-sync** ne fait plus qu'un seul envoi par nuit (au lieu de deux) ;
- les horaires GitHub actuels restent en place la première semaine, comme filet de sécurité.

---

## Partie 0 — avant de commencer

**Étape 0.1** — Donnez votre accord pour fusionner la branche `lot-2b-planificateur` dans `main`.
Le planificateur ne peut lancer que des robots présents sur `main` (en particulier le nouveau robot d'alerte).
Tant que la fusion n'est pas faite, ne faites pas la suite.

---

## Partie A — créer le jeton GitHub (5 minutes)

**Étape A.1** — Sur github.com, cliquez sur votre photo en haut à droite, puis sur **Settings**.

**Étape A.2** — Tout en bas du menu de gauche, cliquez sur **Developer settings**.

**Étape A.3** — Cliquez sur **Personal access tokens**, puis sur **Fine-grained tokens**.

**Étape A.4** — Cliquez sur **Generate new token**.

**Étape A.5** — Dans **Token name**, écrivez : `whazup-planificateur`.

**Étape A.6** — Dans **Expiration**, choisissez **Custom** et une date dans un an. Notez cette date dans votre agenda
(le planificateur s'arrêtera ce jour-là ; l'alerte vous préviendra aussi).

**Étape A.7** — Dans **Resource owner**, choisissez votre compte **ericsosohugo1996**.

**Étape A.8** — Dans **Repository access**, choisissez **Only select repositories**, puis cochez seulement
**whats-happen-pilote**.

**Étape A.9** — Dans **Permissions** → **Repository permissions**, trouvez **Actions** et choisissez **Read and write**.
Ne touchez à rien d'autre. (**Metadata : Read-only** s'ajoute tout seul : c'est normal et obligatoire.)

**Étape A.10** — Vérifiez le résumé : **1 repository**, **Actions : Read and write**, **Metadata : Read-only**, et rien d'autre.

**Étape A.11** — Cliquez sur **Generate token**.

**Étape A.12** — Cliquez sur l'icône de copie à côté du jeton. GitHub ne l'affichera plus jamais :
gardez cette page ouverte et passez tout de suite à la partie B (vous le collerez à l'étape C.4).

---

## Partie B — créer le Worker « whazup-planificateur » (5 minutes)

**Étape B.1** — Dans un autre onglet, ouvrez dash.cloudflare.com et connectez-vous.

**Étape B.2** — Dans le menu de gauche, cliquez sur **Workers & Pages** (parfois **Compute (Workers)**).

**Étape B.3** — Cliquez sur **Create** (ou **Create application**), puis sur **Create Worker** / **Start with Hello World**.

**Étape B.4** — Dans le nom, écrivez exactement : `whazup-planificateur`.

**Étape B.5** — Cliquez sur **Deploy**.

**Étape B.6** — Cliquez sur **Edit code**.

**Étape B.7** — Sur GitHub, ouvrez le fichier `planificateur-worker.js` du dépôt, cliquez sur l'icône **Copy raw file**.

**Étape B.8** — Dans l'éditeur Cloudflare, sélectionnez tout le code existant (Ctrl+A ou Cmd+A) et collez à la place.

**Étape B.9** — Cliquez sur **Deploy** (en haut à droite).

---

## Partie C — coller le jeton dans le Worker (2 minutes)

**Étape C.1** — Revenez sur la page du Worker **whazup-planificateur** et ouvrez l'onglet **Settings**.

**Étape C.2** — Dans **Variables and Secrets**, cliquez sur **Add**.

**Étape C.3** — Dans **Type**, choisissez **Secret**. Dans **Variable name**, écrivez exactement : `GITHUB_DISPATCH_TOKEN`.

**Étape C.4** — Dans **Value**, collez le jeton copié à l'étape A.12.

**Étape C.5** — Cliquez sur **Deploy** (ou **Save**).

**Étape C.6** — Fermez l'onglet GitHub du jeton. Le jeton n'existe plus qu'à un seul endroit : ce secret Cloudflare.

---

## Partie D — le réveil toutes les 10 minutes (1 minute)

**Étape D.1** — Toujours dans **Settings** du Worker **whazup-planificateur**, trouvez **Trigger Events** (ou **Triggers**).

**Étape D.2** — Cliquez sur **Add**, puis **Cron Triggers**.

**Étape D.3** — Écrivez exactement : `*/10 * * * *` (toutes les 10 minutes), puis **Add** / **Deploy**.

---

## Partie E — vérifier le planificateur

**Étape E.1** — Ouvrez l'adresse du Worker (affichée sur sa page, du type `whazup-planificateur.<vous>.workers.dev`).
Vous devez lire « whazup-planificateur : prêt. » et la liste des robots. Cette page ne lance rien.

**Étape E.2** — Le lendemain matin, ouvrez sur GitHub l'onglet **Actions** du dépôt.
Vous devez voir, entre 04:20 et 08:00 (heure de Paris), des exécutions marquées **workflow_dispatch**
(Événements officiels de Paris, Ticketmaster, OpenAgenda, Shotgun, photos…), espacées d'au moins 10 minutes.

**Étape E.3** — Si rien n'apparaît : sur la page du Worker, onglet **Logs** (ou **Observability**), regardez les
lignes du dernier passage. « secret GITHUB_DISPATCH_TOKEN absent » = étape C à refaire ;
« lancement refusé, HTTP 403 » = droit **Actions : Read and write** manquant (étape A.9) ;
« robot introuvable sur main » = la fusion de l'étape 0.1 n'est pas faite.

---

## Partie F — recevoir l'e-mail d'alerte

**Étape F.1** — Sur la page du dépôt GitHub, cliquez sur **Watch** (en haut à droite) et choisissez **All Activity**.

**Étape F.2** — Sur github.com → **Settings** → **Notifications**, vérifiez que **Email** est coché pour **Watching**.

**Étape F.3** — Faites un essai sans risque : onglet **Actions** → **Alerte robots en retard** → **Run workflow**
(laissez « Test à blanc » sur `true`) → **Run workflow**. Ouvrez l'exécution : vous voyez l'état de chaque robot
(« ok » ou « EN RETARD ») ; rien n'est ouvert pendant un test à blanc.

---

## Partie G — un seul envoi DataTourisme par nuit (10 minutes)

L'ordre compte : d'abord l'espace KV et sa liaison, ensuite le nouveau code. (Le nouveau code sans espace KV
continue de marcher comme aujourd'hui, avec deux envois : rien ne casse si une étape manque.)

**Étape G.1** — Dans Cloudflare, menu de gauche : **Storage & Databases** → **KV** (parfois **Workers KV**).

**Étape G.2** — Cliquez sur **Create** (ou **Create a namespace**). Nom : `whazup-dt-brouillon`. Cliquez sur **Add** / **Create**.

**Étape G.3** — Ouvrez le Worker **whazup-datatourisme-sync** (le robot DataTourisme en service).

**Étape G.4** — Onglet **Bindings** (ou **Settings** → **Bindings**), cliquez sur **Add binding**.

**Étape G.5** — Choisissez **KV namespace**. Dans **Variable name**, écrivez exactement : `DT_KV`.
Dans **KV namespace**, choisissez **whazup-dt-brouillon**. Cliquez sur **Add Binding** / **Deploy**.

**Étape G.6** — Cliquez sur **Edit code** du Worker **whazup-datatourisme-sync**.

**Étape G.7** — Sur GitHub, ouvrez `datatourisme-sync-worker.next.js` et cliquez sur **Copy raw file**.
(Ne prenez pas `datatourisme-sync-worker.prod.js` : c'est l'ancienne copie de sauvegarde, elle ne change pas.)

**Étape G.8** — Dans l'éditeur, sélectionnez tout, collez, puis cliquez sur **Deploy**.

**Étape G.9** — Dans **Settings** → **Trigger Events**, ajoutez un 3e déclencheur : `15 3 * * *`
(rattrapage à 03:15 UTC si le passage de 02:45 n'a pas publié). Gardez les deux existants (`30 2 * * *` et `45 2 * * *`).

**Étape G.10** — Le lendemain, sur GitHub, ouvrez l'historique du fichier `datatourisme-events.json`.
Pour la nuit, vous devez voir **un seul** commit « Mise à jour automatique DataTourisme », vers 03:45 à Paris.

---

## Partie H — après une semaine

**Étape H.1** — Si tout s'est bien passé (étapes E.2 et G.10 vérifiées plusieurs jours de suite, pas d'issue d'alerte),
demandez-moi de retirer les horaires GitHub (cron) des robots quotidiens. Je le ferai sur une branche, avec votre accord.
Les lancements « à la main » (Run workflow) resteront toujours possibles.

---

## Revenir en arrière

- **Arrêter le planificateur** : Worker **whazup-planificateur** → **Settings** → **Trigger Events** → supprimez le
  déclencheur `*/10 * * * *`. Les horaires GitHub reprennent seuls (ils n'ont jamais été retirés la 1re semaine).
- **Retirer l'accès du jeton** : github.com → Settings → Developer settings → Fine-grained tokens →
  **whazup-planificateur** → **Revoke**. Effet immédiat.
- **Revenir aux deux envois DataTourisme** : Worker **whazup-datatourisme-sync** → onglet **Deployments** (ou
  **Versions**) → version précédente → **Rollback** ; ou supprimez la liaison `DT_KV` (le Worker refait alors deux envois).
- **Annuler les changements des robots GitHub** : me demander l'annulation du commit de fusion (`git revert`).

## Bon à savoir

- Le planificateur ne voit et ne modifie aucun fichier : il lit la liste des exécutions et lance des robots.
- Cloudflare : 4 déclencheurs horaires en tout (3 pour DataTourisme, 1 pour le planificateur), dans les limites du compte.
- Heures du planificateur : en UTC (Paris = +1 h en hiver, +2 h en été). Les sources partent à partir de 04:20 à Paris
  en hiver, après l'envoi DataTourisme de 03:45 et son découpage.
