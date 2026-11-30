# Appli iPhone Whazup (Capacitor)

Dossier séparé du site : il n'affecte pas whazup.fr.
- `capacitor.config.json` : l'appli charge whazup.fr dans une vraie appli native.
- `scripts/patch-ios.sh` : ajoute Firebase, notifications, connexion Apple, icône.
- Workflow `ios-check.yml` : compile l'appli sur un Mac GitHub (aucun compte Apple nécessaire).
- Avant la vraie publication : ajouter `GoogleService-Info.plist` (Firebase, app iOS `fr.whazup.app`) dans ce dossier.
