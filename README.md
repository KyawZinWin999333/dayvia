# Dayvia

**Your Day, Your Direction.** An editable personal productivity app by Kyaw Zin Win. Add an assignment in a sentence, see its deadline and suggested priority, then build a realistic plan around classes, meetings and breaks.

A deadline list alone cannot tell a student how to fit two assignments around a lecture. Dayvia estimates what fits, flags conflicts and lets the student approve a plan. Teams can work on a shared board while each member keeps a personal schedule.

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

### Update your existing GitHub checkout on Windows

Download the update ZIP to Downloads. Open PowerShell in your existing Dayvia repository. Start from your pushed version with a clean working tree. The ZIP includes the complete editable project and a Git patch against the merged task-capture release (main at 729f90b).

```powershell
git status --short --branch
git switch main
git pull --ff-only origin main
git switch -c feature/shared-projects
$zip = Join-Path "$env:USERPROFILE\Downloads" "Dayvia-Release.zip"
$update = Join-Path $env:TEMP ("dayvia-update-" + [guid]::NewGuid())
Expand-Archive -LiteralPath $zip -DestinationPath $update
$patch = Join-Path $update "dayvia-release.patch"
git apply --check --index "$patch"
if ($LASTEXITCODE -ne 0) { throw "Patch check failed. Compare your checkout with the dayvia folder in the ZIP." }
git apply --index "$patch"
npm.cmd ci
npm.cmd test
npm.cmd run lint
npm.cmd run build
npm.cmd run dev -- --port 5173 --strictPort
```

Open http://localhost:5173. After testing, press Ctrl+C. The patch stages its changes. If you made more edits, stage the files you intend to include.

```powershell
git diff --cached --stat
git commit -m "Add shared projects, role-based file access and planning preferences"
git push -u origin feature/shared-projects
```

On GitHub, use **Compare & pull request** to review the branch and merge it when ready. To run a separate copy, extract the ZIP, open its **dayvia** folder and use the start commands above.

## Test shared projects on one computer

With Node 24, a JDK (tested with Java 21) and the dependencies installed, run the following in PowerShell. This starts Vite and three local Firebase emulators. The first run downloads the emulator files.

```powershell
npm.cmd run demo
```

1. Open http://127.0.0.1:5175 in a normal browser window and an InPrivate or Incognito window. Create two test accounts such as `owner@example.test` and `viewer@example.test`. Use test passwords.
2. Open each verification link printed by the emulator in PowerShell. Refresh the corresponding Dayvia window. The emulator handles these locally.
3. In the owner window, select **My Projects → Shared → New shared project**. Save and open it. Add a task and attach a small text file.
4. Enter the second account’s address and invite it as a viewer. In the second window, open **Notifications → Accept**. Open the shared project. The viewer can read work and download the file.
5. Give the second member the editor role. Complete the task in the editor window. Progress updates on both screens. Remove the member as owner and confirm that the board disappears from the other window.
6. Stop the demo with Ctrl+C. This session uses temporary data. Choose the regular dev command for the personal workspace saved on your device.

## What is included

| Area | Behavior |
| --- | --- |
| Tasks | Create, edit, delete, complete and reopen. Search, filter, sort, categories, subtasks, notes, deadlines, manual or automatic priority and actual time. |
| Planner | Working days, fixed events, session splitting, breaks, capacity, conflict checks, unscheduled work, editable drafts and confirmed replanning. |
| Overview | Priority queue, due/completed/pending/overdue counts, deadline list, workload, project progress, activity, completion and priority charts. |
| Calendar | Daily and weekly agendas, monthly date selector, project milestones, deadlines, fixed events and accepted sessions. |
| Collaboration | In-app invitations, role management, shared tasks, progress, deadlines and member-only file access in Firebase mode. |
| Projects and files | Private projects, tasks, milestones, archives, progress and attachments. Supports PDF, TXT, JPG, PNG, WebP, DOCX and PPTX up to 5 MB each. Images, PDFs and text can be previewed with browser support. |
| Notes and notifications | Notes with an editable body, legacy focus entries on this device, deadline/event/milestone reminders, read status and reminder preference. |
| Identity and preferences | Firebase email/password registration, login, verification email, password-reset email and logout. Display name, profile image, light/dark appearance and work preferences. |

## Screenshots

![Sample workspace with an assignment and its priority queue](docs/overview.jpg)

![Accepted sample schedule around the fixed lecture](docs/planner.jpg)

![Shared coursework with a task, file and two emulator accounts](docs/shared.jpg)

## Architecture

React and TypeScript power the Vite application. React Router selects pages, Tailwind CSS and CSS variables style the interface, and Recharts renders analytics. Pure functions handle scheduling and priority calculations. A repository interface connects personal records to browser storage, the sample workspace or Firebase. Firebase Authentication identifies users. Firestore subscriptions synchronize boards, invitations and tasks. Cloud Storage holds the file bytes. Vitest, Testing Library and the Firebase Emulator Suite exercise core workflows.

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
| Boards, invitations and permissions | `src/features/Shared.tsx`, `src/services/teams.ts`, `src/hooks/useTeams.ts`, `firestore.rules`, `storage.rules` |
| Desktop reminders | `src/features/DesktopReminders.tsx` |
| Sign-in and cloud configuration | `src/features/Auth.tsx`, `src/services/firebase.ts`, `src/services/session.tsx` |
| Device persistence and repository interface | `src/services/repository.ts` |
| Projects, notes, alerts and attachments | `src/features/` |
| Database and storage access policy | `firestore.rules`, `storage.rules` |

## How the planner works

The engine uses local, rule-based calculations. It requires no trained machine learning model. It looks at the title, notes, category and project to suggest importance. Optional work scores 25, neutral work 50, project work 65, assessed coursework or explicitly important work 80, exams 90, and team-blocking work 95. Optional wording takes precedence. It weights deadline urgency at 65% and importance at 35%. The default thresholds are 45 for medium, 70 for high and 85 for urgent. Change them in **Settings → Automatic priority scores**. A manual priority changes the ranking band, and the numeric score and deadline break ties. The parser recognizes English weekdays, today/tomorrow, ISO dates, 12/24-hour times and durations in hours or minutes. Review unusual or ambiguous phrasing in the structured form.

For a chosen date, the planner intersects working hours with the remaining day, subtracts fixed events and protected sessions, reserves breaks between focus blocks and applies the daily maximum. It splits remaining estimates into focus sessions. It stops at deadlines and leaves conflicts visible. Work already booked in eligible future sessions on other dates counts toward the estimate. The workload ratio compares the entire remaining open queue with available minutes on the selected day. It is a planning heuristic. Completion rates use tasks due in the selected period; on-time rates use completed tasks with deadlines. Estimated/actual totals include completed tasks with an actual duration recorded.

## Firebase on your own computer

**Device mode** uses localStorage for records and IndexedDB for attachment bytes. Data is specific to the browser profile and origin. **Emulator mode** uses the real Firebase SDK with local Auth, Firestore and Storage emulators. **Cloud mode** uses your Firebase project. Device records and signed-in accounts are independent.

To run the local emulators and Vite separately, use two PowerShell windows in the project folder with a JDK installed.

```powershell
# Terminal 1
npm.cmd run emulators
# Terminal 2
npm.cmd run dev:emulator -- --port 5173 --strictPort
```

The first emulator run downloads support files. The CLI prints verification/reset links for test accounts. To keep emulator records across sessions, use the CLI’s import/export flags. Local emulator addresses are configured for browsers on the same computer.

### Data and access

Firebase Authentication supplies a UID. Firestore stores documents in collections. Each task is its own document under `users/{uid}/tasks/{taskId}`. Dayvia listens to the signed-in user's subcollections. An edit writes one document. Personal data belongs to the UID in the path. The rules enforce this boundary independently of what the interface displays.

```text
users/{uid}                         profile identity and creation timestamp
  preferences/main                  display name, photo reference, working hours
  tasks/{id}                        task fields, status and subtasks
  events/{id}                       fixed time range
  plans/{yyyy-MM-dd}                 accepted sessions and revision token
  projects/{id}                     private project, milestone list and dates
  notes/{id}                        title and body
  receipts/{id}                     read status of a derived alert
  files/{id}                        attachment metadata
teams/{teamId}                      shared details, owner UID, roles and member emails
  tasks/{id}                        shared task title, due date and status
  files/{id}                        shared attachment metadata
teamInvites/{teamId}_{email}        pending invitation with role and server timestamp
Storage users/{uid}/files/{id}      personal attachments and profile pictures
Storage teams/{teamId}/files/{id}   shared attachments
```

The app stores instants as epoch milliseconds, and uses local calendar dates for daily plans. Personal writes and invitations include server timestamps. Saved plans use a revision check in a Firestore transaction. Access to other users’ records and blobs is denied. Team membership is limited to 50 accounts per project. The owner manages invitations, roles and removals. Editors update project details, tasks and files. Viewers have read access. Members see each other’s email addresses.

Invitations appear in the app and expire in seven days. Firestore rules require a verified email matching the recipient. Acceptance adds only the signed-in user with the invited role and consumes the invitation in one atomic write. Team Storage rules check current Firestore membership on each authorized SDK request. A removed member loses access to future reads. Files they already downloaded remain on their device.

### Connect a real project

1. Register a Firebase web app. Configure Email/Password sign-in and create Firestore in your selected region.
2. Copy `.env.example` to `.env.local`. Set `VITE_DATA_MODE=firebase` and supply your web app's public API key, auth domain, project ID, and app ID. Supply a storage bucket only after choosing to use cloud file storage. Keep admin credentials outside the client.
3. Optionally enable Google in Firebase Authentication, authorize the app domain and set `VITE_GOOGLE_SIGN_IN=true`. The default login uses email and password.
4. Install the included Firestore rules in that project before using a cloud build. Install Storage rules before uploading to a bucket. Allow the Storage rules service to read Firestore when prompted for cross-service access. Authenticated browser downloads may require a bucket CORS policy allowing GET from your exact app origin. Device mode and emulators require no paid service.
5. Restart Vite after changing environment settings. Cloud configuration is embedded at build time. Build again with your cloud settings before hosting.

Firebase currently requires the Blaze plan for Cloud Storage. Assess billing before creating a bucket or enabling file uploads. [Firebase Storage billing](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024) · [Authenticated downloads and CORS](https://firebase.google.com/docs/storage/web/download-files) · [Firestore data model](https://firebase.google.com/docs/firestore/data-model)

## Tests and hosting

```powershell
npm.cmd test
npm.cmd run lint
npm.cmd run build
# Stop any running emulator session before this isolated integration run
npm.cmd run test:firebase
```

The integration script starts local emulators under project ID `demo-dayvia`. It exercises registration and login, private data persistence, forbidden cross-user and guest access, validation, upload/download/delete and file restrictions. Additional cases exercise verified invitations, expiration, replay, viewer and editor permissions, membership revocation, shared files and a simulated Google credential. Production delivery of verification emails, a live bucket’s CORS settings and deployed services depend on your project.

Firebase Hosting configuration is included. When you choose to publish a preview, authenticate with the CLI, review the project ID, build the cloud configuration, and run `npx.cmd firebase hosting:channel:deploy dayvia-preview --project YOUR_PROJECT_ID`. The CLI returns the preview URL. This source package does not initiate a deployment.

If a preview opens in device mode, check the environment file and rebuild. If a sign-in provider fails, check the provider and authorized domain in Firebase Authentication. If a team request is denied, check membership, verification, project ID and deployed rules. If a file fails to download, check the bucket, cross-service access and allowed browser origins.

## Release scope

- A personal project with at least one task or milestone moves to **Completed** when all its tasks and milestones are finished. Reopening work restores it to **Active**. Archived projects stay in their own list.
- The single-file preview runs personal and sample workflows. Shared boards use an authenticated Firebase session. Shared work stays on its board, separate from individual schedules and analytics.
- In-app alerts update while Dayvia is open. Desktop alerts are optional on supported browsers and apply to the current browser and account. Enabling them allows unread events and deadlines to appear during the final 15 minutes. Browser suspension can delay alerts. Delivery after the browser closes would require a background service.
- Local tests use emulators. Live Google sign-in, production email delivery, hosted file access and public hosting require a configured Firebase project.
- The planner generates one selected day at a time. Analytics use current task records. Pagination and server-side aggregation are future improvements for larger workspaces.
