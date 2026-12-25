# PulseDeck APK build and test files

Backup of the files from the `apk-ci` branch. They do nothing while they sit in this folder.

- `compile.yml`: GitHub Actions workflow that compiles the Android code
- `emu.yml`: workflow that tests the APK in an Android emulator
- `run.py`, `mygreen.gif`: the test script and its sample image

To use them again, make a branch called `apk-ci`, put the two `.yml` files in `.github/workflows/`
and the other two in `test/`. The workflows also expect the app code in `src/` and `android-aod/`.
