# Dayvia launch on Firebase Spark

## 1. Confirm sharing before deployment

Run `npm.cmd run start:cloud`. Open http://localhost:5173 in Edge and Chrome with two different verified accounts. Use docs/ACCEPTANCE.html to check Viewer, Editor, revocation and board permissions. Both users can test on one PC. Local hosting alone does not prevent cloud sharing.

For Google OAuth in Testing, add both accounts to [Audience](https://console.cloud.google.com/auth/audience?project=dayvia-43fc8). Public hosting does not give other people tester access. For an open launch, complete the Google production requirements for your actual app and scopes before promising Drive to everyone. Keep the narrow drive.file scope.

If a grant is missing, check the recipient email, the selected Google account and the Drive copy of the file. Use Find shared file to authorize it in Picker. A project invitation appears inside Dayvia and does not share any files automatically. Verify that the current firestore.rules are active in the default database. Never open the database to public writes to fix permission errors.

## 2. Prepare the real domain

Confirm your site in [Firebase Hosting](https://console.firebase.google.com/project/dayvia-43fc8/hosting). For the default site dayvia-43fc8.web.app, keep the existing localhost entries and add or verify these entries. Substitute the actual site if it differs.

| Setting | Entry |
| --- | --- |
| Firebase Authentication → Settings → Authorized domains | dayvia-43fc8.web.app |
| [Google Auth Platform → Clients](https://console.cloud.google.com/auth/clients?project=dayvia-43fc8) → the Dayvia web client → Authorized JavaScript origins | https://dayvia-43fc8.web.app |
| [Google Cloud credentials](https://console.cloud.google.com/apis/credentials?project=dayvia-43fc8) → Picker key → Websites | https://dayvia-43fc8.web.app/* |

Keep the Picker key restricted to Google Picker API. Preserve Firebase Auth's existing redirect configuration. Use the exact origin you intend to share. Device-only files and offline copies stay with the original browser and origin. Copy any needed device files to Drive before changing sites. Verify the cloud copies.

## 3. Check and build locally

Stop the development server with Ctrl+C. In PowerShell in your dayvia folder run the following block. It cannot publish. The configuration check reads the production settings without printing values. Verify that no secrets are in public VITE_ variables or the public directory.

```powershell
& {
  node .\scripts\check-setup.mjs --production --project=dayvia-43fc8
  if ($LASTEXITCODE) { throw 'Check your production .env settings first.' }
  npm.cmd run verify
  if ($LASTEXITCODE) { throw 'Fix the verification failure before publishing.' }
  git status --short
}
```

Keep .env.local private. Review any changes before your own Git commit. The ZIP contains no credentials. No new Firestore rules, Java installation, Firebase Storage or plan upgrade are required by this update.

## 4. Publish only when ready

These commands are manual. The last one publishes dist to the live site and can replace an existing site. Confirm the project and each prior command succeeded before running it. Use the local CLI installed by npm ci.

```powershell
.\node_modules\.bin\firebase.cmd login
.\node_modules\.bin\firebase.cmd projects:list
.\node_modules\.bin\firebase.cmd deploy --only hosting --project dayvia-43fc8
```

Open the HTTPS address from the CLI. Repeat sign-in, task sync, Picker, upload, sharing and revocation on that origin with both profiles. If a release breaks a working site, use Hosting release history to roll back to the prior working release if available. This does not undo data changes.

[Firebase Hosting](https://firebase.google.com/docs/hosting/quickstart) · [Google Picker](https://developers.google.com/workspace/drive/picker/guides/overview) · [Drive scopes](https://developers.google.com/workspace/drive/api/guides/api-specific-auth) · [Google API keys](https://cloud.google.com/docs/authentication/api-keys)
