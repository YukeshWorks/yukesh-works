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
