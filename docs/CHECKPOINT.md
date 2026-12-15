# Dayvia • Firebase and Vault

This update builds on PR #2 (c7e0a20), preserving Quick Capture. It adds Vault, separate Firebase and Drive configuration checks and Windows file type handling. Google Drive replaces Firebase Storage for cloud files.

## Local verification

The 90 unit and component tests, lint and production build passed. See [Windows setup](VAULT.md) for the manual checks. No Java is required for this path. The optional Firebase emulator tests were not run for this update.

## Verify with your project

- Enable Email/Password and publish the reviewed rules in the default Firestore database.
- Check a verified account and a task across browsers. A separate account must have its own private records.
- Test browser uploads separately from cloud uploads. Check the sample in the connected Google Drive.
- Check sharing with a second consenting user, including Viewer, Editor, revoke, offline copies, protection and restore.
- Keep .env.local private. Review local changes and new files before any commit. Hosting is outside this setup.
