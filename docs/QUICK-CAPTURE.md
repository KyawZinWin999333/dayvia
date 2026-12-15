# Quick Capture update

## Use the existing project

The small patch works against the shared-projects release at 8671512 and the Dayvia Vault ZIP. It preserves whichever version you have, including local browser records and .env.local. The full dayvia directory includes Vault. Choose a single update path. The following applies only Quick Capture.

Download Dayvia-Quick-Capture.zip into Downloads. Stop Vite with Ctrl+C. Run the commands below in your existing Dayvia repository. If you moved the repository, open its actual folder and skip Set-Location. Review git status before continuing. You can stay on your current feature branch. If your checkout is clean and you want a separate branch, run `git switch -c feature/quick-capture` first.

```powershell
Set-Location "$env:USERPROFILE\Downloads\Dayvia-Checkpoint\dayvia" -ErrorAction Stop
git status --short --branch
$update = Join-Path $env:TEMP ("dayvia-" + [guid]::NewGuid())
Expand-Archive -LiteralPath "$env:USERPROFILE\Downloads\Dayvia-Quick-Capture.zip" -DestinationPath $update -ErrorAction Stop
$patch = Join-Path $update "quick-capture.patch"
git apply --check "$patch"
if ($LASTEXITCODE -ne 0) { throw "Patch does not match the current files. Check for a previous install or local edits." }
git apply "$patch"
if ($LASTEXITCODE -ne 0) { throw "Patch did not apply. Check git status." }
if (!(Test-Path .\node_modules\.bin\vite.cmd)) { npm.cmd ci }
npm.cmd test
npm.cmd run lint
npm.cmd run build
npm.cmd run dev -- --port 5173 --strictPort
```

Open [Overview](http://localhost:5173/#/) with the same browser profile and address as before. A separate HTML preview does not share the browser data from localhost. If you already applied the small patch, skip the combined patch in the full-source README.

## Check your test date

On Wednesday 16 December 2026, the sentence “next week on 24 December i have test” gives the title **Test**, Thursday 24 December 2026, and **Test** as the category. Importance is high at 80/100. At the default thresholds the priority is medium at 54/100 because there are over seven days left. Priority updates as the deadline approaches.

The preview marks 5 pm and 45 minutes as defaults whenever the time or estimate is missing. They are planning values, not a confirmed test time or test length. Choose Edit details to change either field or add the subject before saving. The original sentence remains in the description.

For an already saved sentence, open **My Tasks**, open the original task and look for **Suggested correction**. Select **Use suggested details**, check the time and choose **Save changes**. Nothing is corrected automatically. This option appears when the title still matches the original sentence, a clear date can be reconstructed from the task creation date, and a cleaner title is available. Otherwise correct the task manually. Edit its category under **Category, project and progress**. The repair keeps the same task ID, minutes, notes and manual overrides.

## Examples to try

| Sentence | Expected result |
| --- | --- |
| On 24 December 2026 I have a maths test at 9 am | Maths test, 24 Dec at 9 am |
| Finish ML assignment by Friday at 1 pm, 90 minutes | Finish ML assignment, Friday at 1 pm with 90 minutes |
| Tomorrow at 14:30 meet with John for 1h30m | Meet with John, 2:30 pm with 90 minutes |
| Read the article in two days, low priority | Relative deadline and manual low priority |
| I have a test next week | Asks for the weekday |
| Quiz on 31 February | Blocks the invalid date |
| Buy notebooks | Keeps the task without a deadline |

English rules run locally and handle one task and one deadline at a time. Numeric dates use day/month order or year-month-day. Dates without a year use the next occurrence. Weeks start on Monday. “Next Friday” means Friday in the following calendar week. “In 2 hours” sets a deadline, while “for 2 hours” sets a duration. For unsupported wording, use Edit details and check the fields. A conflicting date is left blank in the editor.

## Code and verification

- src/domain/capture.ts handles dates, titles, durations, categories, priority instructions and conflicts.
- src/domain/intelligence.ts keeps the previous quickParse entry point used by journal imports.
- src/features/QuickCapture.tsx and src/styles/app.css show the live preview on Overview and in Quick Add.
- src/features/Tasks.tsx adds the optional correction and preserves the original record.
- tests/capture.test.tsx covers 48 additional cases. The full Vault project passed 85 tests, lint and a production build. A Chromium check confirmed the screenshot sentence, reload, the calendar date, mobile layout and editing from Quick Add. Live Firebase and Drive setup remain separate.

## Optional manual Git checkpoint

Stop the dev server. Check the branch and staged files. If the index already contains other changes, review those separately before committing. These commands are for you to run when ready.

```powershell
git status --short --branch
git add -- src/domain/capture.ts src/domain/intelligence.ts src/features/QuickCapture.tsx src/features/Tasks.tsx src/styles/app.css tests/capture.test.tsx docs/QUICK-CAPTURE.md
git diff --cached --check
git diff --cached --stat
git commit -m "fix: parse academic deadlines and preview task details before saving"
git push -u origin HEAD
```
