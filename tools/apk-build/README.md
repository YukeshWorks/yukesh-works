# PulseDeck APK build and test files

Backup of the files from the `apk-ci` branch. They do nothing while they sit in this folder.

- `compile.yml`: GitHub Actions workflow that compiles the Android code
- `emu.yml`: workflow that tests the APK in an Android emulator
- `run.py`, `mygreen.gif`: the test script and its sample image

To use them again, make a branch called `apk-ci`, put the two `.yml` files in `.github/workflows/`
and the other two in `test/`. The workflows also expect the app code in `src/` and `android-aod/`.

## Kickboxer widgets

`kick_reel.py` makes `assets/anim/kick_a` and `kick_b` for the PulseDeck APK from the drawings in `public/aod/art/hd`:
kick, punch combo and freestyle, with the robot's reactions. `Reel.java` plays them. Run it again if those drawings or the hit
table in `scene.kick` (`public/aod/index.html`) change:

    python3 tools/apk-build/kick_reel.py <unpacked apk>/assets/anim

## Full always-on scenes in the widgets (2.6)

`reel/rec.py` plays every scene of `public/aod` in a square window with a clear background and records it (needs a local server for
`public` on port 8123). `reel/dec.py` turns each recording into a still layer, moving pieces stored once, and a `reel` text file, small
enough for the memory Android gives a widget. `reel/view.py` shows the result, `reel/pack.py` puts it into `assets/anim`.

## Dark creatures and battery use (2.7)

`reel/rim.py` lifts the darkest tones of the spiders and draws a pale line around them, so the body shows on a dark wallpaper, and
replaces the faded step between two moods. Run it once on the packed 2.6 reels: `python3 rim.py <in assets/anim> <out assets/anim>`.
`KeepAlive.java` now gives the home screen a new flip-book only when the old one is really stuck.
`pulsedeck-2.7.sh` does the whole build from the 2.6 APK and leaves an unsigned APK. `Reel.CALM` caps the animations at 8 pictures a second.

Emulator, percent of one core used by the home screen with one widget: Spider web 7.8 -> 5.7, Pulse moods 8.2 -> 5.6, kickboxer 12.4 -> 5.0.
Battery saver: 8 -> 0. With another app open it was and is 0. Four widgets overload the emulator, so that saving is not measured.
