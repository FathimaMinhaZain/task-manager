# Due

Due is a calm, browser-based student planner for tasks, notes, account settings, and focus sessions.

## Features

- Task creation, filtering, completion, and deletion
- Note creation and editing
- Focus timer
- Weekly progress view
- Completed tasks view
- Local sign-up and sign-in fallback
- Firebase Authentication
- Account-specific Firestore task and note storage
- Account editing and notification preferences
- Responsive desktop and mobile layouts

## Technology

- HTML5
- CSS3
- Vanilla JavaScript
- Firebase Authentication
- Cloud Firestore
- Python local HTTP server for development

The app is a static website. It does not require a Node.js application server.

## Project structure

```text
index.html
login.html
signup.html
dashboard.html
addTask.html
completed.html
notes.html
focusTimer.html
account.html
editAccount.html
notifications.html
script.js
firebase-adapter.js
style.css
styles/
```

## Run locally

Serve the project directory over HTTP:

```bash
cd /home/min/repos/task-manager
python3 -m http.server 4173
```

Open:

```text
http://localhost:4173
```

For a direct account page, open:

```text
http://localhost:4173/login.html
```

Do not open `file://` URLs for Firebase authentication. Firebase modules work most reliably from a local HTTP server or deployed HTTPS website.

## Firebase setup

The Firebase Web App configuration is stored in `firebase-adapter.js`.

### 1. Enable Authentication

In Firebase Console:

1. Open **Authentication**.
2. Open **Sign-in method**.
3. Enable **Email/Password**.

### 2. Create Firestore

In Firebase Console:

1. Open **Firestore Database**.
2. Select **Create database**.
3. Choose a location.
4. Start in production or test mode, then publish secure rules.

### 3. Add authorized domains

For Firebase Authentication, add each deployed hostname under:

```text
Authentication > Settings > Authorized domains
```

`localhost` is authorized by default for local development.

## Firestore rules

Use rules that allow a user to access only their own planner data:

```text
rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId}/{document=**} {
      allow read, write: if request.auth != null
                         && request.auth.uid == userId;
    }
  }
}
```

## Data structure

Each signed-in user receives a document at:

```text
users/{uid}/app/planner
```

The document contains:

```json
{
  "data": {
    "tasks": [],
    "notes": []
  },
  "updatedAt": "Firestore server timestamp"
}
```

Before Firebase configuration or authentication is available, the app uses `localStorage` as a fallback.

## Test Firebase

1. Start the local server.
2. Open the sign-up page.
3. Create a new account.
4. Open Firebase Console > Authentication and confirm that the user exists.
5. Add or delete a task or note.
6. Open Firestore and confirm the planner document appears under `users/{uid}/app/planner`.

A missing Firestore document for a new account is treated as an empty planner.

## Browser storage

The app currently uses localStorage for:

- `daylight-planner-v1`: planner tasks and notes
- `due-session`: active browser session information
- `due-account`: local fallback account information
- `due-task-notifications`, `due-daily-notifications`, and `due-focus-notifications`: notification preferences

These keys are separate from Firebase account data.

## Deploy

Any static web host can serve this project. Because the project already uses Firebase, Firebase Hosting is a natural option.

### Firebase Hosting setup

```bash
npm install -g firebase-tools
firebase login
firebase init hosting
firebase deploy --only hosting
```

During setup:

- Use the project root as the public directory if it contains the HTML files.
- Enter `.` as the public directory when prompted.
- Do not configure a single-page app rewrite, unless adding client-side routing.

After deployment, add the hosting domain to Firebase Authentication's authorized domains.

## Security

Firebase Web App configuration values such as `apiKey` identify a Firebase project and are safe to include in browser code. Do not expose service account keys or private server credentials in the project.

All Firestore writes must be protected by Authentication and the Firestore rules above.
