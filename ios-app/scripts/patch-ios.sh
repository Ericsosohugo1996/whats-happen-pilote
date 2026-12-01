#!/usr/bin/env bash
# Complète le projet iOS généré par « npx cap add ios » : Firebase, notifications, connexion Apple, icône.
set -euo pipefail
cd "$(dirname "$0")/.."
APP=ios/App/App

# 1) Fichier Firebase iOS (GoogleService-Info.plist) : le vrai si présent, sinon un faux pour le simple test de compilation.
if [ -f GoogleService-Info.plist ]; then
  cp GoogleService-Info.plist "$APP/GoogleService-Info.plist"
  REV=$(/usr/libexec/PlistBuddy -c "Print :REVERSED_CLIENT_ID" GoogleService-Info.plist)
  echo "GoogleService-Info.plist : réel"
else
  echo "ATTENTION : GoogleService-Info.plist absent, un faux est utilisé (compilation seulement, l'appli ne se connectera pas)"
  cat > "$APP/GoogleService-Info.plist" <<'PL'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>API_KEY</key><string>dummy</string><key>GCM_SENDER_ID</key><string>1</string>
<key>BUNDLE_ID</key><string>fr.whazup.app</string><key>PROJECT_ID</key><string>dummy</string>
<key>GOOGLE_APP_ID</key><string>1:1:ios:1</string><key>CLIENT_ID</key><string>dummy.apps.googleusercontent.com</string>
<key>REVERSED_CLIENT_ID</key><string>com.googleusercontent.apps.dummy</string>
</dict></plist>
PL
  REV="com.googleusercontent.apps.dummy"
fi

# 2) Info.plist : schéma d'URL Google, mode notifications en arrière-plan, textes
PB=/usr/libexec/PlistBuddy
IP="$APP/Info.plist"
$PB -c "Add :CFBundleURLTypes array" "$IP" 2>/dev/null || true
$PB -c "Add :CFBundleURLTypes:0 dict" "$IP" 2>/dev/null || true
$PB -c "Add :CFBundleURLTypes:0:CFBundleURLSchemes array" "$IP" 2>/dev/null || true
$PB -c "Add :CFBundleURLTypes:0:CFBundleURLSchemes:0 string $REV" "$IP" 2>/dev/null || $PB -c "Set :CFBundleURLTypes:0:CFBundleURLSchemes:0 $REV" "$IP"
$PB -c "Add :UIBackgroundModes array" "$IP" 2>/dev/null || true
$PB -c "Add :UIBackgroundModes:0 string remote-notification" "$IP" 2>/dev/null || true
$PB -c "Add :ITSAppUsesNonExemptEncryption bool false" "$IP" 2>/dev/null || true
$PB -c "Set :CFBundleDisplayName Whazup" "$IP" 2>/dev/null || true
# Textes d'autorisation affichés par iOS (obligatoires pour Apple : position, appareil photo, photothèque)
addstr() { $PB -c "Add :$1 string $2" "$IP" 2>/dev/null || $PB -c "Set :$1 $2" "$IP"; }
addstr NSLocationWhenInUseUsageDescription "Whazup utilise ta position pour te montrer les sorties autour de toi et calculer ton trajet."
addstr NSCameraUsageDescription "Whazup utilise l'appareil photo pour prendre des photos souvenirs et les ajouter à ton carnet ou à une soirée partagée."
addstr NSPhotoLibraryUsageDescription "Whazup accède à ta photothèque pour que tu choisisses des photos à ajouter à ton carnet ou à une soirée partagée."

# 3) Droits (notifications + connexion avec Apple)
cat > "$APP/App.entitlements" <<'EN'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>aps-environment</key><string>production</string>
<key>com.apple.developer.applesignin</key><array><string>Default</string></array>
</dict></plist>
EN

# 4) Projet Xcode : droits, GoogleService-Info.plist, iPhone uniquement, version
ruby <<'RB'
require 'xcodeproj'
proj = Xcodeproj::Project.open('ios/App/App.xcodeproj')
t = proj.targets.find { |x| x.name == 'App' }
grp = proj.main_group.find_subpath('App', true)
%w[App.entitlements GoogleService-Info.plist].each do |f|
  ref = grp.files.find { |x| x.path == f } || grp.new_file(f)
  t.resources_build_phase.add_file_reference(ref, true) if f.end_with?('.plist') && !t.resources_build_phase.files_references.include?(ref)
end
t.build_configurations.each do |c|
  s = c.build_settings
  s['CODE_SIGN_ENTITLEMENTS'] = 'App/App.entitlements'
  s['TARGETED_DEVICE_FAMILY'] = '1'
  s['IPHONEOS_DEPLOYMENT_TARGET'] = '15.0'
  s['MARKETING_VERSION'] = '1.0'
  s['CURRENT_PROJECT_VERSION'] = ENV['BUILD_NUMBER'] || '1'
end
proj.save
RB

# 5) AppDelegate : initialiser Firebase
python3 - <<'PY'
p='ios/App/App/AppDelegate.swift'
s=open(p).read()
if 'FirebaseApp.configure()' not in s:
    s=s.replace('import Capacitor','import Capacitor\nimport FirebaseCore',1) if 'import Capacitor' in s else 'import FirebaseCore\n'+s
    s=s.replace('// Override point for customization after application launch.','FirebaseApp.configure()',1)
    open(p,'w').write(s)
print('AppDelegate OK' if 'FirebaseApp.configure()' in s else 'AppDelegate : point d\'insertion introuvable')
PY

# 6) Icône 1024
ICON_DIR="$APP/Assets.xcassets/AppIcon.appiconset"
if [ -d "$ICON_DIR" ]; then
  cp resources/icon-1024.png "$ICON_DIR/AppIcon-512@2x.png"
  echo "Icône copiée"
fi
