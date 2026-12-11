# FinMate — Firebase Setup & Public Hosting Guide

## How Code Updates vs. Financial Data Updates Work
- **Financial Data Updates (Automatic & Real-Time)**: When you add, edit, or delete transactions, loans, accounts, categories, goals, or profile details on one device, Cloud Firestore `onSnapshot` listeners push the update automatically to every other device signed into the same Google account — no page refresh required. Offline edits are cached locally and sync automatically when your connection returns.
- **Application Code Updates (Via Hosting Deployment)**: Editing `index.html` locally does not change a live public URL by itself. When you push updated code to GitHub (connected to Netlify, GitHub Pages, or Firebase Hosting) or run `firebase deploy`, the hosting provider publishes the new `index.html`. Cache headers (`no-cache, must-revalidate`) ensure browsers pick up the latest version cleanly.

---

## 1. Firebase Setup Checklist (If Using Your Own Firebase Project)
This project is already provisioned with `firebase-applet-config.json` and `firestore.rules`. If you want to connect your own Firebase project:

1. **Create a Firebase Project**: Go to [Firebase Console](https://console.firebase.google.com/) → **Add project**.
2. **Register a Web App**: In Project Settings → **Your apps** → click Web (`</>`) → register app → copy the `firebaseConfig` object (`apiKey`, `authDomain`, `projectId`, `appId`, etc.).
3. **Enable Google Authentication**: Go to **Build → Authentication → Sign-in method** → enable **Google** and select a support email.
4. **Create Cloud Firestore**: Go to **Build → Firestore Database → Create database** → choose a region and start in **Production mode**.
5. **Configure Authorized Domains**: Go to **Authentication → Settings → Authorized domains** → click **Add domain** and add your deployed public hostname (e.g., `your-app.netlify.app`, `your-username.github.io`, `your-project.web.app`, plus `localhost` for local testing). Google Sign-In will fail with `auth/unauthorized-domain` unless your live domain is listed here.
6. **Update `firebase-applet-config.json`**: Replace the values in `firebase-applet-config.json` with your project's Web SDK config (set `firestoreDatabaseId` to `"(default)"` or your named database ID). Never put service account private keys in frontend files.
7. **Deploy Security Rules**: Deploy `firestore.rules` via Firebase CLI:
   ```bash
   firebase deploy --only firestore:rules
   ```

---

## 2. Public Hosting & Automatic Deployment Options

### Option A: Netlify (Recommended — Instant Auto-Deploy from GitHub)
1. Push `index.html`, `firebase-applet-config.json`, and `netlify.toml` to a GitHub repository.
2. In Netlify, choose **Add new site → Import an existing project** and connect your GitHub repo.
3. Build command: *(leave empty)* · Publish directory: `.`
4. Every `git push` automatically deploys the updated `index.html` to HTTPS.
5. Add your `*.netlify.app` (or custom) domain to **Firebase Authentication → Authorized domains**.

### Option B: Firebase Hosting
1. Install Firebase CLI (`npm install -g firebase-tools`) and run `firebase login`.
2. Deploy both hosting and rules:
   ```bash
   firebase deploy
   ```
3. Firebase Hosting automatically serves HTTPS with `*.web.app` / `*.firebaseapp.com` pre-authorized.

### Option C: GitHub Pages (Included Workflow)
1. Push this repository to GitHub (`main` branch).
2. In GitHub **Settings → Pages**, set Source to **GitHub Actions**.
3. The included `.github/workflows/deploy-gh-pages.yml` automatically publishes `index.html` and `firebase-applet-config.json` on every push to `main`.
4. Add `your-username.github.io` to **Firebase Authentication → Authorized domains**.
