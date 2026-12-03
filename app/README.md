# Plug wa Keja Android app (com.plugwakeja.app)

A native Android shell (Capacitor 8) for the Plug wa Keja property marketplace. The app's screens are
served by the same Cloudflare Worker as the website, at https://plugwakeja.com/m/ (code in `src/app.js`
and `public/m/`), so it uses the same database, accounts, listings, photos, enquiries and admin.
Changes to the app screens reach users without a Play update. The website itself is not affected.

What the shell adds: launch screen and blue icon, Android back button, native share sheet, camera and
gallery for listing photos, phone and WhatsApp links, an offline screen, and property links
(plugwakeja.com/listing/...) opening in the app once `/.well-known/assetlinks.json` lists this app.

The previous app (`com.househuntingkenya.app`, "House Hunting Kenya: Homes") is in git history.

## Build
    npm install
    npx cap sync android
    cd android
    ./gradlew assembleDebug        # app/build/outputs/apk/debug/app-debug.apk, for testing on a phone
    ./gradlew bundleRelease        # app/build/outputs/bundle/release/app-release.aab, for Google Play

To test against a branch preview instead of the live site, set `server.url` in `capacitor.config.json`
to the preview's `/m/` address (and add its host to `allowNavigation`) before `npx cap sync`.

To sign the release, put `keystore.properties` in `android/` (never commit it or the key):

    storeFile=/full/path/to/upload-key.jks
    storePassword=...
    keyAlias=...
    keyPassword=...

Bump `versionCode` and `versionName` in `android/app/build.gradle` for every upload (now 1 and 1.0.0).

## Not included yet
- Push notifications: needs a Firebase project (google-services.json) and the @capacitor/push-notifications plugin.
- iOS: needs a Mac with Xcode, an Apple Developer account ($99/year), then `npx cap add ios`.
