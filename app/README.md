# Plug wa Keja Android app

The app on Google Play ("House Hunting Kenya: Homes", package `com.househuntingkenya.app`).
It is a native shell (Capacitor 8) that opens https://plugwakeja.com, so every website update reaches the app at once.

What the shell adds: launch screen and icon, hardware back button, an offline screen with retry, links to other
sites (WhatsApp, phone, maps) opening outside the app, and plugwakeja.com links opening in the app once
`/.well-known/assetlinks.json` is live (set the `APP_CERT_SHA256` secret on the website to the app signing
certificate fingerprint from Play Console, App integrity).

## Build
    npm install
    npx cap sync android
    cd android
    ./gradlew bundleRelease        # app/build/outputs/bundle/release/app-release.aab
    ./gradlew assembleDebug        # app/build/outputs/apk/debug/app-debug.apk, for testing on a phone

To sign the release, put `keystore.properties` in `android/` (never commit it or the key):

    storeFile=/full/path/to/upload-key.jks
    storePassword=...
    keyAlias=...
    keyPassword=...

Without it the bundle is unsigned. An unsigned bundle can be signed afterwards:

    jarsigner -keystore upload-key.jks app-release.aab <key alias>

Bump `versionCode` and `versionName` in `android/app/build.gradle` for every upload (now 2 and 1.1).
