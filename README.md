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

## Firebase

The Firebase Web App configuration is stored in `firebase-adapter.js`.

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

## Browser storage

The app currently uses localStorage for:

- `daylight-planner-v1`: planner tasks and notes
- `due-session`: active browser session information
- `due-account`: local fallback account information
- `due-task-notifications`, `due-daily-notifications`, and `due-focus-notifications`: notification preferences

These keys are separate from Firebase account data.

