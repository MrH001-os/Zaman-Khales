# Zaman Khales

Rebuild in Flutter and Kotlin. `docs/SPEC.md` is the behaviour, `docs/PLAN.md` the approved steps.
The Python/web code is the old app, kept for reference until the last phase.

## Working rules (from the owner)
- Commit and push to `Rebuild` only, never `main`.
- One plan step at a time: push, say what to check, stop.
- Never commit a keystore. CI signs with the repository secrets.
- Do not run an Android emulator. Device behaviour is tested by the owner on his phone, using the on-device alarm log.

## Checks (from the repository root)
    flutter pub get --enforce-lockfile
    dart format --output=none --set-exit-if-changed app packages linux_daemon
    flutter analyze
    (cd app && flutter test)

CI pins the Flutter version in `.github/workflows/build.yml`.
