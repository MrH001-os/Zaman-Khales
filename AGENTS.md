# Zaman Khales

Rebuild in Flutter and Kotlin. `docs/SPEC.md` is the behaviour, `docs/PLAN.md` the approved steps.
The Python/web code is the old app, kept for reference until the last phase.

## Working rules (from the owner)
- Commit and push to `Rebuild` only, never `main`.
- One plan step at a time: push, say what to check, stop.
- Never commit a keystore. CI signs with the repository secrets.
- Do not run an Android emulator. Device behaviour is tested by the owner on his phone, using the on-device alarm log.

## Honor and Huawei phones (the owner has an Honor X6b, Android 16)
Settings > Battery > App launch must be "Manage manually" with all three switches on
(Auto-launch, Secondary launch, Run in background). Without it `LOCKED_BOOT_COMPLETED`
did not arrive and alarms failed after a reboot; with it all alarm tests passed.
No API reads this setting, so the permission screen lists it as a required step
that the user confirms. Keep this step and the alarm log screen.

## Checks (from the repository root)
    flutter pub get --enforce-lockfile
    dart format --output=none --set-exit-if-changed app packages linux_daemon
    flutter analyze
    (cd app && flutter test)
    (cd packages/zk_core && dart test)
    (cd packages/zk_data && dart test)
    (cd app && flutter build apk --config-only && ./android/gradlew -p android testDebugUnitTest)

CI pins the Flutter version in `.github/workflows/build.yml`.
