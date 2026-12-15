# Dayvia

**Your Day, Your Direction.** An editable personal productivity app by Kyaw Zin Win. Add an assignment in a sentence, see its deadline and suggested priority, then build a realistic plan around classes, meetings and breaks.

A deadline list alone cannot tell a student how to fit two assignments around a lecture. Dayvia estimates what fits, flags conflicts and lets the student approve a plan. Teams can work on a shared board while each member keeps a personal schedule.

## Quick Capture

See [Quick Capture](docs/QUICK-CAPTURE.md) for date conventions and how to correct earlier entries. The source includes both Quick Capture and Vault.

## Dayvia Vault

Open **Vault** in the sidebar, or **More → Vault** on mobile. Search, organize and preview coursework, protect important documents and restore them from Trash. Use **Try sample data** for an isolated practice library. Connect Google Drive for cloud files, then opt in with a verified Dayvia account to receive invitations.

[Set up Firebase Spark and Google Drive from the beginning](docs/VAULT.md) · [Release checklist](docs/CHECKPOINT.md)

![Dayvia Vault practice library](docs/vault.jpg)

## Start on Windows

Use Node 24 (tested with Node 24 in development). Extract the source ZIP, open PowerShell in the folder containing `package.json`, and run:

```powershell
npm.cmd ci
npm.cmd run dev -- --port 5173 --strictPort
```

Open http://localhost:5173. Device mode works immediately and stores records in this browser. Use the same browser profile and address as Milestone 1 to access the earlier focus journal under **Notes**. Choose **Turn into task** to convert an entry. Relative dates are interpreted from the date of the original note. The original note is retained.

### Try the update in three minutes

1. On **Overview**, select **Try sample data**. You will see six tasks, a coursework project with a milestone, a note and a lecture on tomorrow’s calendar. The examples use your local date. Sample edits last until you leave or refresh.
2. Type **Finish ML assignment by Friday at 1 pm, 90 minutes** and select **Add task**. Dayvia saves it to **My Tasks** immediately. The confirmation shows the date, estimate, importance and priority. Select **Why this priority?** for the reasoning, or **Edit task** to change the result. With no duration Dayvia uses 45 minutes. A recognized date without a time defaults to 5 pm.
3. Compare the graded assignment, the future database exam and optional reading. A distant exam can have high importance while a nearer assignment ranks ahead of it. Open a task and select **Adjust importance or priority** to override either suggestion. Previously saved importance ratings are retained.
4. In **Settings**, clear **Daily maximum (minutes)** and enter **0200**. Enter **010** for **Break (minutes)**. The fields should show **200** and **10**. Save, switch pages and return to check them. Zero is a valid break.
5. Open **Smart Planner**. In the sample workspace it starts on tomorrow. Choose **Generate plan**, check that the sessions avoid the 10–11 am lecture shown under **Fixed events**, then **Accept & save plan**. Open **Calendar** and select tomorrow to see the sessions alongside the lecture. Use **Back to my workspace** to return to your own tasks.

### Update an existing checkout after PR #2

The patch targets main at c7e0a20. Save Dayvia-Firebase.zip in Downloads. Stop Vite and check the folder below. Run this block only once, in your clean Git checkout. The full dayvia directory is an alternative for a separate installation. Do not apply older patches.

```powershell
& {
  $ErrorActionPreference = 'Stop'
  Set-Location "$env:USERPROFILE\Downloads\Dayvia-Checkpoint\dayvia"
  $changes = git status --porcelain
  if ($LASTEXITCODE -ne 0 -or $changes) { throw 'Check git status and save any local edits first.' }
  git switch main
  if ($LASTEXITCODE -ne 0) { throw 'Cannot switch to main.' }
  git pull --ff-only origin main
  if ($LASTEXITCODE -ne 0) { throw 'Could not update main. Keep your changes.' }
  $u = Join-Path $env:TEMP ("dayvia-" + [guid]::NewGuid())
  Expand-Archive -LiteralPath "$env:USERPROFILE\Downloads\Dayvia-Firebase.zip" -DestinationPath $u
  $patch = Join-Path $u 'dayvia-firebase.patch'
  git apply --check "$patch"
  if ($LASTEXITCODE -ne 0) { throw 'Patch does not match. Check whether Vault is already installed.' }
  git switch -c feature/firebase-vault
  if ($LASTEXITCODE -ne 0) { throw 'Check whether the branch already exists.' }
  git apply "$patch"
  if ($LASTEXITCODE -ne 0) { throw 'Patch failed. Check git status.' }
  git status --short --branch
}
```

Review git status, including new files. Run the install and test commands below before connecting your project. No changes are committed or pushed automatically.

```powershell
& {
  foreach ($step in @('ci','test','lint','build')) {
    if ($step -eq 'ci') { npm.cmd ci } else { npm.cmd run $step }
    if ($LASTEXITCODE -ne 0) { throw "Check the output for $step." }
  }
}
```

## What is included

| Area | Behavior |
| --- | --- |
| Tasks | Create, edit, delete, complete and reopen. Search, filter, sort, categories, subtasks, notes, deadlines, manual or automatic priority and actual time. |
| Planner | Working days, fixed events, session splitting, breaks, capacity, conflict checks, unscheduled work, editable drafts and confirmed replanning. |
| Overview | Priority queue, due/completed/pending/overdue counts, deadline list, workload, project progress, activity, completion and priority charts. |
| Calendar | Daily and weekly agendas, monthly date selector, project milestones, deadlines, fixed events and accepted sessions. |
| Collaboration | In-app invitations, role management, shared tasks, progress, deadlines and member-only attachment references in Firebase mode. File permissions are managed separately in Drive. |
| Projects and files | Private projects, tasks, milestones, archives, progress and attachments. Supports PDF, TXT, JPG, PNG, WebP, DOCX and PPTX up to 5 MB each. Images, PDFs and text can be previewed with browser support. |
| Notes and notifications | Notes with an editable body, legacy focus entries on this device, deadline/event/milestone reminders, read status and reminder preference. |
| Identity and preferences | Firebase email/password registration, login, verification email, password-reset email and logout. Display name, profile image, light/dark appearance and work preferences. |

## Screenshots

![Sample workspace with an assignment and its priority queue](docs/overview.jpg)

![Accepted sample schedule around the fixed lecture](docs/planner.jpg)

![Shared coursework with a task, file and two emulator accounts](docs/shared.jpg)

## Architecture

React and TypeScript power the Vite application. React Router selects pages, Tailwind CSS and CSS variables style the interface, and Recharts renders analytics. Pure functions handle scheduling and priority calculations. A repository interface connects personal records to browser storage, the sample workspace or Firebase. Firebase Authentication identifies users. Firestore subscriptions synchronize boards, invitations and tasks. IndexedDB holds local files and selected offline snapshots. Google Drive stores signed-in attachments and cloud Vault documents. A session-scoped provider manages the OAuth token. Vitest and Testing Library exercise the local app and Drive contract.

## Where to edit

| Change | File or directory |
| --- | --- |
| Dashboard layout and charts | `src/pages/Overview.tsx` |
| Colors, typography, spacing and mobile layout | `src/styles/app.css` |
| Navigation and route mapping | `src/components/layout/Shell.tsx`, `src/App.tsx` |
| Task form, fields and validation | `src/features/Tasks.tsx`, `src/domain/model.ts` |
| Sentence capture and confirmation | `src/features/QuickCapture.tsx` |
| Importance signals, deadline weights and planning | `src/domain/importance.ts`, `src/domain/intelligence.ts` |
| Sample records and dates | `src/services/sample.ts` |
| Plan review and recovery | `src/features/Planner.tsx` |
| Boards, invitations and permissions | `src/features/Shared.tsx`, `src/services/teams.ts`, `src/hooks/useTeams.ts`, `firestore.rules` |
| Vault UI, storage, permissions, Google APIs and opt-in | `src/features/vault/`, `tests/vault.test.ts`, `scripts/check-setup.mjs` |
| Desktop reminders | `src/features/DesktopReminders.tsx` |
| Sign-in and cloud configuration | `src/features/Auth.tsx`, `src/services/firebase.ts`, `src/services/session.tsx` |
| Device persistence and repository interface | `src/services/repository.ts` |
| Projects, notes, alerts and attachments | `src/features/` |
| Firestore access policy | `firestore.rules` |

## How the planner works

The engine uses local, rule-based calculations. It requires no trained machine learning model. It looks at the title, notes, category and project to suggest importance. Optional work scores 25, neutral work 50, project work 65, assessed coursework or explicitly important work 80, exams 90, and team-blocking work 95. Optional wording takes precedence. It weights deadline urgency at 65% and importance at 35%. The default thresholds are 45 for medium, 70 for high and 85 for urgent. Change them in **Settings → Automatic priority scores**. A manual priority changes the ranking band, and the numeric score and deadline break ties. The parser recognizes named dates, day-first numeric dates, ISO dates, English weekdays, relative dates, 12/24-hour times and duration estimates. Each sentence has a live preview. Review unusual or ambiguous phrasing in the structured form.

For a chosen date, the planner intersects working hours with the remaining day, subtracts fixed events and protected sessions, reserves breaks between focus blocks and applies the daily maximum. It splits remaining estimates into focus sessions. It stops at deadlines and leaves conflicts visible. Work already booked in eligible future sessions on other dates counts toward the estimate. The workload ratio compares the entire remaining open queue with available minutes on the selected day. It is a planning heuristic. Completion rates use tasks due in the selected period; on-time rates use completed tasks with deadlines. Estimated/actual totals include completed tasks with an actual duration recorded.

## Free setup and testing

The default workspace runs locally. The [full configuration guide](docs/VAULT.md) walks through the no-cost Firebase Spark project, browser OAuth client, API restrictions, verified invitations and real-account acceptance checks. Stay within free service quotas. Cloud documents use space in the uploader’s Google account.

```powershell
npm.cmd test
npm.cmd run lint
npm.cmd run build
```

Use `npm.cmd run check:firebase` for Firebase alone and `npm.cmd run check:setup` after adding Drive. For a temporary local-only workspace at a separate origin, use `npm.cmd run demo`. The main app, demo, test and build commands require no Java. The existing optional Auth and Firestore emulator suite is separate and is excluded from this workflow. The HTML preview is a separate device workspace. It carries no Firebase or Google credentials.

## Data model

Firebase Authentication supplies a UID. Firestore rules isolate records under users/{uid}. Private subcollections include tasks, projects, events, preferences, notes, plans, receipts and attachment references. Shared boards use teams/{teamId} and member roles. Team invitations require a verified address, are consumed on acceptance and expire after seven days. The separate vaultRecipients collection records email opt-in only. No Vault file contents or OAuth tokens are written to Firestore.

Existing shared boards and personal plans remain separate. Calendar dates use local time. Desktop reminders require browser permission and an open app. No public site is published by these commands.
