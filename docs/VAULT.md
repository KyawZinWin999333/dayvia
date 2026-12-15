# Dayvia Vault • Windows setup

Use PowerShell and Node 24.16.0. Keep this page open beside the consoles. You can stop after any numbered section. There is no Java, payment card, Firebase Storage bucket, deployment or Git push in this setup.

## 1. Open Dayvia locally

If you already have the GitHub checkout, use the update steps in README.md to apply the patch. For a separate test, extract the ZIP to a new directory and open PowerShell in the inner dayvia folder with package.json. Do not replace your existing .git folder. Stop an old Vite server with Ctrl+C before restarting it.

```powershell
node -v
npm.cmd ci
npm.cmd run dev -- --port 5173 --strictPort
```

Open [Dayvia Vault](http://localhost:5173/#/vault) after Vite starts. On a phone-sized screen, choose **More → Vault**. Select **Try sample data** to explore seven pretend documents. Open Research proposal, change the editor to a viewer, then revoke their access. Try restoring Early draft from Trash. **Back to my workspace** exits the practice session. Test with a disposable TXT file before using important work.

Device records stay in the current browser profile and origin. Your earlier tasks remain in that workspace when you enable Firebase. Accounts have separate workspaces. To return to device mode at the same address, stop Vite and run `npm.cmd run dev -- --mode device --port 5173 --strictPort`. A downloaded HTML preview has its own storage. Use localhost for cloud setup.

## 2. Configure Firebase Spark

If the web app is already registered, skip straight to Authentication. The ZIP includes Dayvia-Firebase-Setup.html with project links, rules and a local .env.local builder.

1. Sign in at [Firebase Console](https://console.firebase.google.com/) using your own Google account. Select **Create a project**, enter **Dayvia** and note the unique project ID that Firebase assigns. Skip Analytics and optional extras. Create the project. Check that it shows **Spark**. Leave billing unlinked.
2. In **Project overview**, select the web icon **</>** or **Add app → Web**. Enter **Dayvia Web**. Leave Hosting unchecked and register the app. Dayvia already includes the Firebase SDK. Leave the configuration visible or reopen **Project settings → General → Your apps → SDK setup and configuration → Config**.
3. In **Build → Authentication**, choose **Get started → Sign-in method → Email/Password**. Enable the first Email/Password option and save. Keep passwordless email links off. Under **Settings → Authorized domains**, add `localhost` if missing. Google sign-in for Firebase itself is optional. Drive has a separate consent step.
4. In **Build → Firestore Database**, choose **Create database**, **Standard**, database ID **(default)** and an available region near you. Check the location carefully before confirming. Choose **Production mode**. If the default database exists, keep it and review existing rules before making changes.
5. Open the database **Rules** tab. In your Dayvia folder, run the following to copy the complete rules to your clipboard.

```powershell
Get-Content -Raw .\firestore.rules | Set-Clipboard
```

Paste into the rule editor of this **new Dayvia database** and choose **Publish** when ready. This changes database access rules only. It does not put the website online. Never use a public allow-all rule. If you see an upgrade prompt for Storage, leave that page. All cloud documents in this app use your Google Drive.

To test sign-in and tasks first, follow section 4 with Drive fields empty and run `npm.cmd run check:firebase` in place of `npm.cmd run check:setup`. Restart Vite and confirm that a new task appears in Firestore. Then continue with Drive.

## 3. Connect the same project to Google Drive

1. Open [Google Cloud Console](https://console.cloud.google.com/). In the project selector choose the project with the **same project ID** as Firebase. Copy its numeric **project number** from the dashboard or Firebase general settings.
2. In **APIs & Services → Library**, enable [Google Drive API](https://console.cloud.google.com/apis/library/drive.googleapis.com) and [Google Picker API](https://console.cloud.google.com/apis/library/picker.googleapis.com). Stay on the free standard quota. Keep billing and any paid quota tier off.
3. In [Google Auth Platform](https://console.cloud.google.com/auth/overview), choose **Get started** if prompted. Set the name to **Dayvia**, supply your support and contact email, and choose **External** for personal Gmail accounts. Under **Audience**, keep **Testing** and add your Google address and a second consenting test address as test users. Under **Data Access**, add only `https://www.googleapis.com/auth/drive.file`. This limits Dayvia to app-created and specifically authorized files.
4. Under **Clients → Create client**, choose **Web application**. Name it **Dayvia local**. Under **Authorized JavaScript origins**, add exactly `http://localhost:5173` with no path, hash or trailing slash. Save the **client ID** ending in `.apps.googleusercontent.com`. This browser flow needs no client secret.
5. In [APIs & Services → Credentials](https://console.cloud.google.com/apis/credentials), create a separate **API key** named **Dayvia Picker local**. Set its application restriction to **Websites** and allow `http://localhost:5173/*`. Restrict the key to **Google Picker API** and **Google Drive API**. Save. Keep your Firebase web key separate.

## 4. Put the settings on your laptop

Stop Vite with Ctrl+C. Run these commands in the folder that contains package.json. They preserve an existing .env.local file.

```powershell
if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }
notepad.exe .env.local
```

Enter the values after the equals signs, one per line, without commas or JavaScript syntax. Save and close Notepad. The env file is ignored by Git. All VITE_ values can be seen by a browser. Never include passwords, OAuth client secrets, service account JSON, private keys or access tokens.

| Setting | Value |
| --- | --- |
| VITE_DATA_MODE | firebase |
| VITE_GOOGLE_SIGN_IN | false |
| VITE_FIREBASE_API_KEY | Firebase web config apiKey |
| VITE_FIREBASE_AUTH_DOMAIN | Firebase web config authDomain |
| VITE_FIREBASE_PROJECT_ID | Firebase web config projectId |
| VITE_FIREBASE_APP_ID | Firebase web config appId, including the 1 prefix |
| VITE_GOOGLE_CLIENT_ID | Google web OAuth client ID |
| VITE_GOOGLE_PROJECT_NUMBER | Numeric project number |
| VITE_GOOGLE_PICKER_KEY | New restricted browser key |

Ignore storageBucket, measurementId and messagingSenderId in the Firebase snippet. Now run the checker.

```powershell
npm.cmd run check:setup
git check-ignore .env.local
npm.cmd run dev -- --port 5173 --strictPort
```

The checker validates local formats and project numbers without sending credentials anywhere. In a Git checkout, the middle command should print .env.local. If a setting needs correction, edit the file, stop the server and start it again.

## 5. Verify two accounts before using real documents

Use two separate browser profiles and two Google addresses you control or have permission to test with. Use a sample text file containing no private information.

1. Open [Dayvia](http://localhost:5173/) in each profile. Choose **Create account**. Use a different Dayvia password from your Google password. Open each verification email, then reload Dayvia. **Settings** can resend verification.
2. In each profile go to **Vault → Connect Drive → Continue with Google**. Select the Google account with the exact verified Dayvia email. The token stays in memory. Reconnect after reloading or when the session expires.
3. In the recipient profile open **Shared with Me → Allow invitations**. This creates an opt-in record at vaultRecipients/{lowercase email}. A verified Dayvia user who knows the exact address can check its availability. Users cannot list the directory. **Stop invitations** removes this record. Existing permissions require separate revocation.
4. As the owner, choose **Upload file**, select the test file, type a folder such as Databases and choose **Google Drive**. Open the file, choose **Share and manage access**, enter the recipient’s verified email, select **Viewer**, then **Share**. This sends a real Google notification. Check **Shared by Me**.
5. In the other browser open **Shared with Me**. Use **Find shared file** and select the item once in Google Picker if it is missing. Refresh the library. Confirm that the viewer can open the document and cannot replace it. The picker only accepts documents marked as Dayvia Vault files.
6. As the owner, select **Make editor**. After refreshing, the recipient can upload a new version of the same type. Download a backup first. Then revoke the direct grant. Close any open preview, refresh both libraries and check that a new read fails. Check Drive for separate group, link or inherited grants. Previously downloaded copies cannot be withdrawn.
7. For your own Drive file choose **Save offline copy**. Disconnect Drive and open **Offline**. Read the copy and remove it. It is a snapshot in this browser. Refresh it manually after edits. Disconnecting, signing out or trashing the original does not erase offline copies.
8. Protect the original and confirm that the Trash action is unavailable. Unlock it, remove any active sharing and move it to Trash. Restore it within 30 days. Dayvia never permanently deletes Drive originals. Only local files can be permanently deleted from Vault, after typing the file name.

## What stays where

- **Firebase Spark** handles identity, private workspace records, board membership, attachment references and the email opt-in. File bytes never enter Firestore. **Drive** enforces document permissions. The Dayvia email check is an app-level guard. An owner can still grant access directly in Google Drive.
- **Folders** are single-level Vault labels. They do not rearrange your Google Drive folders. Search matches name, folder and visible people. PDF preview depends on browser support. TXT, CSV and supported images open in the app. Use Drive or download to view Office files. Limit per file is 5 MB.
- **Attachments** in signed-in tasks and projects use Drive. A board member sees the reference and file name. Share the file separately in Vault and revoke it separately when removing a member. Detaching a reference leaves the original intact. Existing device attachments still use their original browser store. Legacy Firebase bucket files would require reattaching the originals. Profile pictures are browser-local.
- **Offline** requires a private browser profile and a running local app or an already open page. An existing signed-in browser can access saved downloads on an offline startup when the local app is available. No background sync or site installation is required. Browser data may be cleared or evicted. Keep an independent backup. Protection prevents accidental changes inside Dayvia. It is not encryption or a Drive-wide lock.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Still seeing Device mode | Check .env.local in the project root, restart with run dev, and use localhost on port 5173. |
| Permission denied | Verify your email, sign out and back in, check the project ID and confirm that the included Firestore rules are active. |
| Origin mismatch or access denied | Check the web client origin, test-user list, account and pop-up settings. A school administrator may limit third-party apps. |
| Picker unavailable | Check both APIs, the numeric project number and the browser key restrictions. Use the same Cloud project for all three. |
| Missing document | Reconnect Drive, confirm the right account, clear filters, refresh and try Find shared file. Device uploads require Copy to Google Drive before sharing. |
| Invitation rejected | Check exact address, email verification and recipient opt-in. Confirm the file was uploaded to Drive. |
| No room or quota reached | Keep billing off. Wait for quota reset, reduce usage or free space after backing up. |

## Official references

[Firebase web setup](https://firebase.google.com/docs/web/setup) · [Email sign-in](https://firebase.google.com/docs/auth/web/password-auth) · [Firestore](https://firebase.google.com/docs/firestore/quickstart) · [Google Picker setup](https://developers.google.com/workspace/drive/picker/guides/web-picker-sample) · [Drive scope](https://developers.google.com/workspace/drive/api/guides/api-specific-auth) · [Drive permissions](https://developers.google.com/workspace/drive/api/guides/manage-sharing) · [Trash](https://developers.google.com/workspace/drive/api/guides/delete) · [Quotas](https://developers.google.com/workspace/drive/api/guides/quotas)
