# Dayvia

**Your Day, Your Direction.** Dayvia is a personal productivity app by Kyaw Zin Win. Its goal is to help students and professionals turn competing deadlines into a realistic daily plan.

## Day 1 · Checkpoint 1

This is the runnable workspace foundation. The Overview, Calendar and Settings routes are live. Pick a date, set one daily focus, and revisit it in the weekly journal. You can edit or clear it and switch between light and dark appearance. Focus entries and appearance persist in the same browser on the same origin. Anyone using that browser profile can see those entries. This checkpoint runs with no account or cloud credentials.

## Run on Windows

From the folder containing the downloaded archive, extract it to a new directory, then run the project in PowerShell.

```powershell
Expand-Archive .\Dayvia-Foundation.zip -DestinationPath .\Dayvia-Checkpoint
cd .\Dayvia-Checkpoint\dayvia
node -v
npm.cmd -v
npm.cmd ci
npm.cmd run dev -- --port 5173 --strictPort
```

Open http://localhost:5173 in your browser. Keep the terminal running and use Ctrl+C to stop it. This project accepts Node 22.12+ in the 22.x line, or Node 24+. Kyaw's Windows version 24.16.0 meets this requirement. The checked-in lockfile reproduces the dependency versions. If port 5173 is occupied, close the process you own or choose a free port and open the URL Vite prints. Browser storage is scoped to each origin, including its port.

## Architecture

React Router (hash routes) switches between the three pages within one Vite app. The layout component owns desktop and mobile navigation. Strict TypeScript checks the components and calendar utilities. Tailwind CSS v4, a shadcn-style Button using Radix Slot and class-variance-authority, and Lucide provide the styling foundation. Inter and DM Sans ship with the app. Calendar operations use local civil dates and Monday-first weeks.

```text
src/
  main.tsx                  Browser entry and router
  App.tsx                   Shared selected date, routes and editor
  components/
    layout/Shell.tsx        Desktop sidebar and mobile bottom navigation
    ui/button.tsx           Shared button variants
    MonthCalendar.tsx       Month browsing and date selection
    FocusEditor.tsx         Validated, keyboard-accessible dialog
    FocusJournal.tsx        Entries for the selected week
  hooks/useWorkspace.ts     Local focus entries and appearance preferences
  lib/calendar.ts           Calendar arithmetic and date keys
  lib/utils.ts              UI class composition
  pages/                    Overview, Calendar and Settings
  styles/app.css            Theme, layout and responsive styles
tests/                      Vitest and React Testing Library
docs/CHECKPOINT.md          Resume point for the next session
```

## Verify this checkpoint

```powershell
npm.cmd test
npm.cmd run lint
npm.cmd run build
npm.cmd run preview -- --port 4173 --strictPort
```

The last command serves the production build. Open http://localhost:4173. In the Overview, set a focus, refresh, edit it, and move to another date. The journal should show entries only for the selected week. Clearing the focus should remove the calendar marker. Settings should retain your appearance after a refresh. At narrow widths, navigation moves to the bottom.

Tests cover week and year boundaries, leap day, focus creation, edits, deletion, persistence, cancellation, storage errors, calendar browsing, and theme persistence.

## Firebase architecture for the next checkpoints

Firebase Authentication will identify a signed-in person by their UID. Cloud Firestore organizes fields into documents and documents into collections. Dayvia will store each profile at `users/{uid}` and each personal task at `users/{uid}/tasks/{taskId}`. Grouping tasks beneath their owner lets a user query their own task collection directly. Security Rules must compare the requesting user's authenticated UID with the path owner. The path alone does not grant access. The next milestones will exercise these boundaries in the Emulator Suite.

No cloud setup is required for checkpoint 1. Later checkpoints cover authentication, profiles, protected routes, Firestore task CRUD and rules, followed by a rule-based planner, workload analysis, projects and files. Cloud services, deployment, billing and scheduled reminders are outside this checkpoint.

[Firestore data model](https://firebase.google.com/docs/firestore/data-model)

## First GitHub checkpoint

Create your own empty standalone repository named `dayvia` on GitHub. Leave the initial README, license and .gitignore options unchecked for this new repository workflow. From the extracted source folder:

```powershell
git init -b main
git config user.name
git config user.email
```

If either value needs changing, set it for this repository with the following commands, replacing the example email locally. Use an email associated with your GitHub account or the exact no-reply address GitHub provides in Settings → Emails.

```powershell
git config user.name "Kyaw Zin Win"
git config user.email "YOUR_GITHUB_VERIFIED_EMAIL"
```

Inspect the code and run the checks before committing:

```powershell
git status
git add .
git diff --cached --check
git diff --cached --stat
git commit -m "chore: initialize Dayvia workspace and calendar preview"
git remote add origin https://github.com/KyawZinWin999333/dayvia.git
git push -u origin main
```

If you already have a local clone, copy the source into that working directory, inspect its changes, and use its configured remote. The commands above assume a newly created empty GitHub repository. GitHub attributes qualifying commits to the associated author email on the repository's default branch. Confirm your push before starting the Firebase authentication milestone.

[GitHub contribution criteria](https://docs.github.com/en/account-and-profile/reference/profile-contributions-reference)
