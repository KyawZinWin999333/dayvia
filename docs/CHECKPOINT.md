# Dayvia release checks

The personal workspace starts directly in device or Firebase mode. Test records live in the test suite. No data migration, rules update, SDK setup or Java installation is needed for an already configured Vault checkout.

## Local checks

Run `npm.cmd ci` after applying the update. Run `npm.cmd run verify` to lint, test and build. Tests isolate your configuration and use a simulated IndexedDB, Firebase session and Google Drive responses. Desktop and narrow-screen browser checks use the built app with a disposable local profile. No live credentials are bundled.

## Live checks

Open [the interactive checklist](ACCEPTANCE.html) from your local docs folder and keep it open while testing. Run `npm.cmd run start:cloud`. It validates local configuration formats, then starts Vite at http://localhost:5173. A successful format check alone cannot verify your project.

- Confirm that a task created in one browser appears in a second signed-in session for the same account. Sign into a different account and check that private data stays separate.
- Verify an upload in Google Drive, preview it, download it and try a saved offline copy.
- Test permission changes with a second consenting account. Close the file before testing revoke. A previously downloaded copy remains available.
- Test sharing restrictions, protection, Trash and restore with a disposable document.
- Verify shared project membership separately from file access. An attachment reference does not grant Drive permissions.
- Remove the test invitation grants and clean up only disposable records.

Read [Vault setup and troubleshooting](VAULT.md) if any step fails. Avoid publishing configuration files or sensitive test screenshots. Review changed files and run `git diff --cached --check` before committing. Hosting and pushing are separate manual decisions.
