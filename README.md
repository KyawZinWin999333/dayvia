# Dayvia

**A study planner and document library for students.** Describe an assignment in one sentence, see what needs attention first, and fit study sessions around your classes. Keep coursework in Dayvia Vault and choose who can view or edit each file.

[Plan your first task](#plan-your-first-task) · [Share coursework](#share-coursework) · [Run locally](#run-dayvia-locally) · [Set up cloud access](#set-up-cloud-access)

![Dayvia Overview showing Quick Capture, a priority queue, today's workload and upcoming deadlines](docs/overview.jpg)

## Plan your first task

It’s Thursday and your machine learning assignment is due tomorrow. Open **Overview → Quick capture** and type one task in English.

> Finish ML assignment by Friday at 1 pm, 90 minutes

1. **Check the preview.** Dayvia reads Friday at 1 pm as the deadline and 90 minutes as the work estimate. Choose **Edit details** to correct either value, then **Add task**.
2. **Check the priority.** Open **Why this priority?** to see how the deadline and importance affected the ranking. You can override the suggestion in **My Tasks**.
3. **Plan Friday.** Open **Smart Planner**, select Friday and choose **Generate plan**. Review the draft, adjust the sessions if needed, then choose **Accept & save plan**.
4. **Follow your schedule.** Open **Calendar** to see the saved sessions alongside fixed events and deadlines. Mark the assignment complete in **My Tasks** when you finish.

With Friday morning free and the default settings, Dayvia splits the work into two sessions.

| Friday | Activity |
| --- | --- |
| 9:00–9:50 am | Work on the assignment for 50 minutes |
| 9:50–10:00 am | Take a 10-minute break |
| 10:00–10:40 am | Finish the remaining 40 minutes |

If you have a lecture, add it under **Calendar → Fixed event** before generating the plan. Dayvia shows how much work remains if it cannot fit everything before the deadline. Adjust your working days, hours, daily limit, focus sessions and breaks in **Settings**.

<details>
<summary>How priority works and what a saved plan looks like</summary>

**Importance** measures the impact of the work. Dayvia uses clues in the title, notes, category and project. For example, an assignment normally starts at 80/100. **Urgency** increases as the deadline approaches.

Automatic priority uses 65% urgency and 35% importance. At exactly 24 hours before the deadline, urgency reaches 90. An assignment with importance 80 then scores 87/100, which is **Urgent** with the default settings. Adjust the cutoffs in **Settings → Automatic priority scores**.

The calculations run locally using rules. For more examples, see the [Quick Capture guide](docs/QUICK-CAPTURE.md).

![Smart Planner showing an accepted morning study session and available capacity](docs/planner.jpg)

</details>

## Find your work

| I want to… | Where to go |
| --- | --- |
| See overdue work, upcoming deadlines and progress | **Overview** |
| Search tasks, add subtasks or record time spent | **My Tasks** |
| Track milestones and progress for a course | **My Projects** |
| Save a lecture summary or a project idea | **Notes → New note** |
| Check reminders or accept a project invitation | **Notifications** |
| Find a document by name, folder or person | **Vault** or **More → Vault** on mobile |

## Share coursework

Dayvia has two kinds of sharing. A classmate can help manage a project without getting access to every attached document.

| Access | Viewer | Editor |
| --- | --- | --- |
| Shared project | Read the board and follow progress | Edit project details, manage tasks and change attachments |
| Vault document | Read the file and download it when allowed | Also upload a replacement of the same file type |

### Invite a teammate to a project

In **My Projects → Shared**, choose **New shared project**. Save and open the board, then enter your teammate’s Dayvia email under **Members**. Choose a role and select **Send invitation**. They have seven days to accept in **Notifications**.

### Share a document in Dayvia Vault

1. **Both people** sign in with verified Dayvia accounts. In **Vault → Connect Drive**, each person chooses the Google account matching their Dayvia email.
2. **Recipient** opens **Shared with Me → Allow invitations**. If the button says **Stop invitations**, invitations are already enabled.
3. **Owner** chooses **Upload file → Google Drive** or opens a device file and selects **Copy to Google Drive**. Open the Drive copy, choose **Share and manage access**, enter the recipient’s email, select a role and click **Share**.
4. **Recipient** opens **Shared with Me**. If the file is missing, choose **Find shared file** and select it once in Google Picker.

To change or remove access, open the document under **Shared by Me**. Removing someone from a project leaves their Drive access unchanged. **Revoke** removes the direct permission. Check for other grants in Drive. Copies already downloaded remain with the recipient.

<details>
<summary>See Vault and a shared project</summary>

![Vault with two documents saved in a coursework folder on this device](docs/vault.jpg)

![Shared coursework board with a task, attachment and member roles](docs/shared.jpg)

</details>

## Where your data lives

| Storage | What to expect |
| --- | --- |
| **Device workspace** | Start without an account. Tasks, notes and device files stay in the same browser profile at the same site address. Clearing site data can erase them. |
| **Firebase workspace** | Sign in to sync personal records and shared boards. Device records stay separate when you sign in. |
| **Google Drive** | Choose Drive when uploading to access files across devices. Reconnect after a page reload or when the Drive session expires. |
| **Offline** | Use **Save offline copy** on a Drive file you own. This browser keeps a snapshot. Refresh it after edits. Signing out leaves the copy on the device. |

**File limits.** Each file can be up to 5 MB. Preview TXT, CSV, JPG, PNG, WebP and browser-supported PDFs in Vault. Open DOCX, PPTX and XLSX in Drive or download them.

**Recovery.** Protect a file to prevent accidental changes in Dayvia. Protection does not encrypt it. Remove protection and sharing before moving a file to **Trash**. To recover it, open **Vault → Trash**, select the file and choose **Restore file**.

## Run Dayvia locally

Use Node.js 24 and npm. In Windows PowerShell, run the following for a fresh copy. If you already have the repository, open the folder containing `package.json` and run only the last two commands.

```powershell
git clone https://github.com/KyawZinWin999333/dayvia.git
Set-Location dayvia
npm.cmd ci
npm.cmd run demo
```

Open [http://localhost:5175](http://localhost:5175) for device mode. Stop the server with **Ctrl+C**. This works without a Firebase account, Google Drive or Java.

## Set up cloud access

Follow the [Firebase Spark and Google Drive setup guide](docs/VAULT.md) to configure Authentication, Firestore rules, the Google Drive and Picker APIs, and `.env.local`. Keep that file out of Git. File contents use Google Drive or browser storage. Dayvia does not require Firebase Cloud Storage. Drive uploads count toward the uploader’s storage limit.

```powershell
npm.cmd run start:cloud
```

Open [http://localhost:5173](http://localhost:5173). This command checks the local settings and starts the app. Use [the two-account checklist](docs/CHECKPOINT.md) to confirm sign-in, sync, file access and revocation.

## Development

Dayvia uses React, TypeScript, Vite, Tailwind CSS and Recharts. Firebase Authentication handles sign-in, Firestore synchronizes workspace records, and IndexedDB stores device files and offline copies.

| Area | Source |
| --- | --- |
| Task capture, priority and scheduling | [Capture](src/domain/capture.ts) · [Importance](src/domain/importance.ts) · [Planner](src/domain/intelligence.ts) |
| Screens and navigation | [Pages](src/pages/) · [Features](src/features/) · [Routes](src/App.tsx) |
| Sharing and storage | [Vault](src/features/vault/) · [Projects](src/services/teams.ts) · [Firestore rules](firestore.rules) |
| Verification and release | [Tests](tests/) · [Launch guide](docs/LAUNCH.md) |

Run `npm.cmd run verify` to lint, test, type-check and build the app into `dist`. Automated tests simulate Google Drive responses. The [interactive checklist](docs/ACCEPTANCE.html) covers real accounts. Open it locally in your browser.

---

Built by [Kyaw Zin Win](https://github.com/KyawZinWin999333).
