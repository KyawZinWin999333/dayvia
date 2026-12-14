# Dayvia

**Your Day, Your Direction.** An editable personal productivity app by Kyaw Zin Win. Capture an assignment in a sentence, confirm the deadline and estimate, then build a realistic plan around classes, meetings and breaks.

## Start on Windows

Use Node 24 (tested with Node 24 in development). Extract the source ZIP, open PowerShell in the folder containing `package.json`, and run:

```powershell
npm.cmd ci
npm.cmd run dev -- --port 5173 --strictPort
```

Open http://localhost:5173. Device mode works immediately and stores records in this browser. Use the same browser profile and address as Milestone 1 to access the earlier focus journal under **Notes**. Choose **Review as task** to convert an entry. Relative dates are interpreted from the date of the original note. The original note is retained.

### Try the assignment workflow

1. In **Overview**, enter “Finish ML assignment by Friday at 1 pm, 90 minutes.” Select **Review task** and check the local date, time, category and estimate. Without an explicit duration the form suggests 45 minutes. A day without a time defaults to 5 pm. Free text, dates and durations remain editable.
2. Select **Create task**. It appears in My Tasks and the priority queue. The dashboard uses the currently loaded workspace records.
3. Set your working hours and breaks in **Settings**. Add a fixed class or meeting in **Calendar**.
4. In **Smart Planner**, choose a working date before the deadline and select **Generate plan**. Edit start times or remove sessions. **Accept & save plan** places the sessions in the calendar. A draft or discarded revision never replaces the saved plan.
5. Use **Replan my day** after a missed session. The planner preserves completed tasks’ sessions, accounts for actual minutes you record, and shows work that still does not fit.

## Upgrade your existing GitHub checkout

Run the following **inside your existing Dayvia repository**, after saving any local edits you want to keep. The ZIP is assumed to be in Downloads. The copy overlays the source files onto the existing checkout. Your repository already has a remote and history.

```powershell
git status --short --branch
$dayviaZip = Join-Path "$env:USERPROFILE\Downloads" "Dayvia-MVP.zip"
$dayviaUpdate = Join-Path $env:TEMP ("dayvia-update-" + [guid]::NewGuid())
Expand-Archive -LiteralPath $dayviaZip -DestinationPath $dayviaUpdate
Get-ChildItem -LiteralPath (Join-Path $dayviaUpdate "dayvia") -Force | Copy-Item -Destination . -Recurse -Force
npm.cmd ci
npm.cmd test
npm.cmd run lint
npm.cmd run build
npm.cmd run dev -- --port 5173 --strictPort
```

After reviewing the running app, stop Vite with Ctrl+C and inspect your changes.

```powershell
git status
git diff --stat
git add .
git diff --cached --check
git diff --cached --stat
git commit -m "feat: build deadline-aware task planning and Firebase workspaces"
git push
```

Use `git push -u origin main` for a main branch with no upstream. Your existing Git identity and remote apply. Environment files, service keys, build outputs, emulator exports and local databases are excluded in .gitignore.

## What is included

| Area | Behavior |
| --- | --- |
| Tasks | Create, edit, delete, complete and reopen. Search, filter, sort, categories, subtasks, notes, deadlines, manual or automatic priority and actual time. |
| Planner | Working days, fixed events, session splitting, breaks, capacity, conflict checks, unscheduled work, editable drafts and confirmed replanning. |
| Overview | Priority queue, due/completed/pending/overdue counts, deadline list, workload, project progress, activity, completion and priority charts. |
| Calendar | Daily and weekly agendas, monthly date selector, project milestones, deadlines, fixed events and accepted sessions. |
| Projects and files | Private projects, tasks, milestones, archives, progress and attachments. Supports PDF, TXT, JPG, PNG, WebP, DOCX and PPTX up to 5 MB each. Images, PDFs and text can be previewed with browser support. |
| Notes and notifications | Notes with an editable body, legacy focus entries on this device, deadline/event/milestone reminders, read status and reminder preference. |
| Identity and preferences | Firebase email/password registration, login, verification email, password-reset email and logout. Display name, profile image, light/dark appearance and work preferences. |

## Screenshots

![Overview with an assignment and its deadline](docs/overview.jpg)

![Accepted 90-minute assignment plan](docs/planner.jpg)

## Where to edit

| Change | File or directory |
| --- | --- |
| Dashboard layout and charts | `src/pages/Overview.tsx` |
| Colors, typography, spacing and mobile layout | `src/styles/app.css` |
| Navigation and route mapping | `src/components/layout/Shell.tsx`, `src/App.tsx` |
| Task form, fields and validation | `src/features/Tasks.tsx`, `src/domain/model.ts` |
| Quick capture, priority weights, workload and time allocation | `src/domain/intelligence.ts` |
| Plan review and recovery | `src/features/Planner.tsx` |
| Sign-in and cloud configuration | `src/features/Auth.tsx`, `src/services/firebase.ts`, `src/services/session.tsx` |
| Device persistence and repository interface | `src/services/repository.ts` |
| Projects, notes, alerts and attachments | `src/features/` |
| Database and storage access policy | `firestore.rules`, `storage.rules` |

## How the planner works

The engine uses deterministic rules. It weights deadline urgency at 65% and importance at 35%. A manual priority changes the ranking band, and the numeric score and deadline break ties. The parser recognizes English weekdays, today/tomorrow, ISO dates, 12/24-hour times and durations in hours or minutes. Review unusual or ambiguous phrasing in the structured form.

For a chosen date, the planner intersects working hours with the remaining day, subtracts fixed events and protected sessions, and applies the daily maximum. It splits remaining estimates into focus sessions. It stops at deadlines and leaves conflicts visible. Work already booked in eligible future sessions on other dates counts toward the estimate. The workload ratio compares the entire remaining open queue with available minutes on the selected day. It is a planning heuristic. Completion rates use tasks due in the selected period; on-time rates use completed tasks with deadlines. Estimated/actual totals include completed tasks with an actual duration recorded.

## Firebase on your own computer

**Device mode** uses localStorage for records and IndexedDB for attachment bytes. Data is specific to the browser profile and origin. **Emulator mode** uses the real Firebase SDK with local Auth, Firestore and Storage emulators. **Cloud mode** uses your Firebase project. Device records and signed-in accounts are independent.

For local Firebase testing install a JDK (21 was used for verification) and use two terminals in the project folder:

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
Firebase Storage: users/{uid}/files/{id}   file and profile-picture bytes
```

The app stores instants as epoch milliseconds, and uses local calendar dates for daily plans. Firestore writes include a server timestamp. Saved plans use a revision check in a Firestore transaction. Access to other users’ records and blobs is denied. There are no shared membership grants in this release.

### Connect a real project

1. Register a Firebase web app. Configure Email/Password sign-in and create Firestore in your selected region.
2. Copy `.env.example` to `.env.local`. Set `VITE_DATA_MODE=firebase` and supply your web app's public API key, auth domain, project ID, and app ID. Supply a storage bucket only after choosing to use cloud file storage. Keep admin credentials outside the client.
3. Install the included Firestore rules in that project before using a cloud build. Install Storage rules before uploading to a bucket. Authenticated browser downloads may require a bucket CORS policy allowing GET from your exact app origin. Device mode and emulators require no paid service.
4. Restart Vite after changing environment settings. Cloud configuration is embedded at build time. Build again with your cloud settings before hosting.

Firebase currently requires the Blaze plan for Cloud Storage. Assess billing before creating a bucket or enabling file uploads. [Firebase Storage billing](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024) · [Authenticated downloads and CORS](https://firebase.google.com/docs/storage/web/download-files) · [Firestore data model](https://firebase.google.com/docs/firestore/data-model)

## Tests and hosting

```powershell
npm.cmd test
npm.cmd run lint
npm.cmd run build
# Stop any running emulator session before this isolated integration run
npm.cmd run test:firebase
```

The integration script starts local emulators under project ID `demo-dayvia`. It exercises registration and login, private data persistence, forbidden cross-user and guest access, validation, upload/download/delete and file restrictions. Production delivery of verification emails, a live bucket’s CORS settings and deployed services depend on your project.

Firebase Hosting configuration is included. When you choose to publish a preview, authenticate with the CLI, review the project ID, build the cloud configuration, and run `npx.cmd firebase hosting:channel:deploy dayvia-preview --project YOUR_PROJECT_ID`. The CLI returns the preview URL. This source package does not initiate a deployment.

## Release scope

The MVP supports private projects. Shared invitations, editor/viewer roles, Google login and scheduled background push notifications are follow-ups. In-app reminders update while the workspace is open. Large workspaces currently load the owner's collections for planning and analytics; server-side pagination and aggregation are future scaling work. The planner generates one selected day at a time. Analytics use the current task records; deleting or reopening a task changes the totals.
