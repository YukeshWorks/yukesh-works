#!/bin/bash
# Builds the unsigned PulseDeck 3.0 from the published 2.8 and the source in this repo.
# Usage: SDK=<android sdk> APKTOOL=<apktool.jar> pulsedeck-3.0.sh <PulseDeck-Android-2.8.apk> <out.apk>
# Needs java 17, build-tools 35, platform 35. Sign the result with the PulseDeck key.
set -euo pipefail
R=$(cd "$(dirname "$0")/../.." && pwd); BASE=$(realpath "$1"); OUT=$(realpath -m "$2"); B=$SDK/build-tools/35.0.0; P=$SDK/platforms/android-35/android.jar
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; mkdir "$T/cls" "$T/dex" "$T/stub"
javac -nowarn --release 17 -cp "$P" -d "$T/stub" "$R"/android-pulsedeck-widget/stubs/app/pulsedeck/*.java      # older classes, already in the app
javac -nowarn --release 17 -cp "$P:$T/stub" -d "$T/cls" "$R"/android-pulsedeck-widget/app/pulsedeck/*.java
"$B/d8" --release --min-api 26 --lib "$P" --classpath "$T/stub" --output "$T/dex" $(find "$T/cls" -name '*.class')
java -jar "$APKTOOL" d -q -o "$T/ap" "$BASE"
bash "$R/tools/apk-build/pulsedeck-3.0-look.sh" "$T/ap"
rm -rf "$T/ap/smali_classes2"; cp "$T/dex/classes.dex" "$T/ap/classes2.dex"
java -jar "$APKTOOL" b -q -o "$T/raw.apk" "$T/ap"
"$B/zipalign" -f -p 4 "$T/raw.apk" "$OUT"; "$B/aapt2" dump badging "$OUT" | grep -E "^package|launchable"
