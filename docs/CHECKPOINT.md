# Dayvia shared projects release

Base revision on main is 729f90b. The update includes the full source, refreshed screenshots and a patch for that revision. Open the README for Windows setup, upgrade instructions and the two-account walkthrough.

## Changed files

- Shared projects and roles use src/features/Shared.tsx, src/services/teams.ts, src/hooks/useTeams.ts, src/features/Projects.tsx, src/features/Files.tsx, src/services/session.tsx, firestore.rules and storage.rules.
- Invitations, desktop reminders and sign-in use src/App.tsx, src/components/layout/Shell.tsx, src/features/Notifications.tsx, src/features/DesktopReminders.tsx, src/features/Auth.tsx, src/pages/Settings.tsx and .env.example.
- Priority settings, availability, recovery and completed projects use src/domain/model.ts, src/domain/intelligence.ts, src/features/Tasks.tsx, src/features/QuickCapture.tsx, src/features/Planner.tsx, src/pages/Calendar.tsx, src/pages/Overview.tsx and src/styles/app.css.
- The demo and verification use package.json, scripts/firebase.integration.mjs, tests/intelligence.test.ts and tests/workspace.test.tsx. README.md and docs contain setup details and screenshots.

## Verification

24 app tests and five Firebase emulator tests passed. ESLint, TypeScript and the production build passed. Vite reports a large initial JavaScript bundle.

Two local accounts exercised verification, invitation acceptance, file download, viewer access, promotion, live task progress, member removal and sign-out through the browser. The standalone preview passed desktop and mobile-width checks. The desktop notification permission and deduplication test uses a browser API mock. The Google credential test uses the Auth emulator. The live Google popup could not load in the test environment.

## Owner actions

Review the staged patch, commit and push the feature branch, then merge it into main. Online publishing requires the selected Firebase project, authorized CLI session, web configuration, deployed rules and approval. Background reminders after the browser closes are outside this local release.
