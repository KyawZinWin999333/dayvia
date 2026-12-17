import { loadEnv } from 'vite'
import process from 'node:process'
import { existsSync } from 'node:fs'
import { log } from 'node:console'
const production = process.argv.includes('--production')
const env = loadEnv(production ? 'production' : 'development', process.cwd(), 'VITE_')
const firebaseOnly = !production && process.argv.includes('--firebase')
const checks = {
  VITE_DATA_MODE: /^firebase$/,
  VITE_FIREBASE_API_KEY: /^AIza[\w-]{30,}$/,
  VITE_FIREBASE_AUTH_DOMAIN: /^[\w.-]+\.[a-z]{2,}$/i,
  VITE_FIREBASE_PROJECT_ID: /^[a-z][\w-]{4,29}$/,
  VITE_FIREBASE_APP_ID: /^1:\d+:web:[a-f0-9]+$/i,
  VITE_GOOGLE_CLIENT_ID: /^\d+-[\w-]+\.apps\.googleusercontent\.com$/,
  VITE_GOOGLE_PROJECT_NUMBER: /^\d+$/,
  VITE_GOOGLE_PICKER_KEY: /^AIza[\w-]{30,}$/,
}
let errors = 0
function flag(message) {
  log('Check — ' + message)
  errors++
}
if (production) {
  const project = process.argv.find((arg) => arg.startsWith('--project='))?.slice(10)
  if (!project || env.VITE_FIREBASE_PROJECT_ID !== project)
    flag('The production Firebase project must match --project=YOUR_PROJECT_ID.')
  if (
    env.VITE_FIREBASE_AUTH_DOMAIN?.endsWith('.firebaseapp.com') &&
    env.VITE_FIREBASE_AUTH_DOMAIN !== project + '.firebaseapp.com'
  )
    flag('The default Firebase Auth domain must belong to the deployment project.')
}
if (!existsSync('.env.local'))
  log('Device mode works without credentials. For cloud setup see docs/VAULT.md.')
for (const [key, rule] of Object.entries(checks)) {
  if (firebaseOnly && key.startsWith('VITE_GOOGLE_')) continue
  if (!rule.test(env[key] || '')) flag(key)
}
if (
  Object.keys(env).some((k) =>
    /SECRET|PRIVATE_KEY|ADMINSDK|PASSWORD|ACCESS_TOKEN|REFRESH_TOKEN/i.test(k),
  )
)
  flag('Remove private credentials from all VITE_ variables.')
if (env.VITE_USE_EMULATORS === 'true') flag('Disable VITE_USE_EMULATORS for the real project.')
if (!errors && !firebaseOnly) {
  if (
    !env.VITE_FIREBASE_APP_ID.startsWith('1:' + env.VITE_GOOGLE_PROJECT_NUMBER + ':') ||
    !env.VITE_GOOGLE_CLIENT_ID.startsWith(env.VITE_GOOGLE_PROJECT_NUMBER + '-')
  )
    flag('Use one project for Firebase, OAuth and Google Picker.')
  if (env.VITE_FIREBASE_API_KEY === env.VITE_GOOGLE_PICKER_KEY)
    flag('Use a separate restricted Picker API key.')
}
if (errors) {
  log('Correct the settings above and run this check again. No values were printed.')
  process.exitCode = 1
} else
  log(
    (firebaseOnly ? 'Firebase' : 'Firebase and Drive') +
      ' settings passed local format checks. Restart Vite. Sign-in, rules and online access still need testing.',
  )
