#!/bin/bash
# Builds the unsigned PulseDeck 2.8 from the published 2.7 and the source in this repo.
# Usage: SDK=<android sdk> APKTOOL=<apktool.jar> pulsedeck-2.8.sh <PulseDeck-Android-2.7.apk> <out.apk>
# Needs java 17, build-tools 35, platform 35. Sign the result with the PulseDeck key.
set -euo pipefail
R=$(cd "$(dirname "$0")/../.." && pwd); BASE=$(realpath "$1"); OUT=$(realpath -m "$2"); B=$SDK/build-tools/35.0.0; P=$SDK/platforms/android-35/android.jar
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; mkdir "$T/cls" "$T/dex"
javac -nowarn --release 17 -cp "$P" -d "$T/cls" "$R"/android-pulsedeck-widget/app/pulsedeck/*.java
"$B/d8" --release --min-api 26 --lib "$P" --output "$T/dex" $(find "$T/cls" -name '*.class')
java -jar "$APKTOOL" d -q -s -o "$T/ap" "$BASE"
grep -q "versionName: '\?2\.7" "$T/ap/apktool.yml" || { echo "the base must be PulseDeck 2.7"; exit 1; }
# Android's own timer wakes a sleeping phone for every tick: once a day is left as a safety net, KeepAlive does the rest without waking it
for x in anim_widget widget; do grep -q 'updatePeriodMillis="1800000"' "$T/ap/res/xml/$x.xml"; sed -i 's/updatePeriodMillis="1800000"/updatePeriodMillis="86400000"/' "$T/ap/res/xml/$x.xml"; done
sed -i "s/versionCode: .*/versionCode: 19/;s/versionName: .*/versionName: '2.8'/" "$T/ap/apktool.yml"
cp "$T/dex/classes.dex" "$T/ap/classes2.dex"
java -jar "$APKTOOL" b -q -o "$T/raw.apk" "$T/ap"
"$B/zipalign" -f -p 4 "$T/raw.apk" "$OUT"; "$B/aapt2" dump badging "$OUT" | head -1
