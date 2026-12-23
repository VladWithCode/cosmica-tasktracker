# Google Drive backups

Users can connect their Google Drive in **Jugador › Respaldo**, save a backup there and restore it later. A weekly automatic backup is on from the start and can be turned off. The section stays hidden until the server has Google credentials.

## Set up Google

Do this once, in the [Google Cloud console](https://console.cloud.google.com/), with the account that owns the app.

1. Create a project.
2. **APIs & Services › Library**: enable **Google Drive API**.
3. **Google Auth Platform › Branding**: fill in the app name and contact email, add `<domain>` as an authorized domain, and use these addresses:
   - Home page: `https://<domain>/about.html`. Google does not accept a page that is only a login.
   - Privacy policy: `https://<domain>/privacy.html`
   - Terms of service: `https://<domain>/terms.html`

   Choose **External** users.
4. **Data access**: add only the scope `https://www.googleapis.com/auth/drive.file`. It reaches only the files that the app creates, and Google does not class it as sensitive.
5. **Clients**: create an OAuth client of type **Web application** with these authorized redirect URIs. They must match exactly:
   - `http://localhost:3000/profile/drive` for development
   - `https://<domain>/profile/drive` for production. A plain IP address does not work.
6. Verify that you own `<domain>` in [Google Search Console](https://search.google.com/search-console), with an account that is owner or editor of the project.
7. **Audience**: publish the app to production, once the public pages are deployed (see below). While it is in testing, only listed test users can connect, and Google ends each connection after 7 days.

## Public pages

`frontend/public/about.html`, `privacy.html` and `terms.html` are plain HTML, so Google and anyone else can read them without an account or JavaScript.

- Update the policy and its date when the app starts to use new data, or the same data for something else.

## Set up the server

Add these to `.env`. All four are needed:

| Variable | Value |
| --- | --- |
| `GOOGLE_CLIENT_ID` | From the OAuth client |
| `GOOGLE_CLIENT_SECRET` | From the OAuth client |
| `GOOGLE_REDIRECT_URL` | The redirect URI of this environment, exactly as registered |
| `DRIVE_TOKEN_KEY` | 32 random bytes in base64: `openssl rand -base64 32` |

Use a different `DRIVE_TOKEN_KEY` for each environment and keep a copy of it. If it changes, everyone has to connect again; the backups in Drive are not affected.

Then apply the migrations and restart the backend. The Docker image applies them on its own.

## How it works

- Google sends the user back to the frontend page `/profile/drive`, which hands the code to the API. It cannot go straight to the API: the session cookies are `SameSite=Strict`, so the browser leaves them out of a redirect from Google.
- The sign-in is tied to the browser and account that started it, with `state` and PKCE in an HttpOnly cookie that lasts 10 minutes.
- Only the refresh token is stored, encrypted with AES-256-GCM. Access tokens are requested for each action and never saved.
- Backups go to a **Cosmica** folder. Each account keeps its 8 most recent ones; older ones go to the Drive trash.
- The list shows every Cosmica backup in that Drive, also from other accounts, so a user can restore after their account was created again.
- Disconnecting leaves the backups in Drive. The permission is revoked in Google only when no other account uses the same Google account, because revoking ends all of its connections.
- When Google rejects the refresh token, the connection is marked with `needs_reconnect` and the profile asks to connect again.

## Automatic backups

The backend looks for due backups every 15 minutes, with no extra setup. Several servers can run at once: each backup is claimed in the database first.

- The next one is 7 days after the last backup, manual or automatic. The first one runs right after connecting.
- Accounts without any data are skipped and checked again a day later, so empty backups never replace useful ones.
- A failed backup is tried again after 6 hours.
- The user is told once per problem, with a push notification and a message in the profile: at once when the access is lost or the Drive is full, and after 3 failures in a row when Google does not answer. The next good backup clears it.

## API

| Endpoint | Use |
| --- | --- |
| `GET /api/v1/backup/drive` | Whether Drive is available and connected |
| `POST /api/v1/backup/drive/sign-in` | Google's sign-in address |
| `POST /api/v1/backup/drive/connect` | Finish the sign-in with `code` and `state` |
| `DELETE /api/v1/backup/drive` | Disconnect |
| `PUT /api/v1/backup/drive/settings` | Turn the automatic backup on or off with `auto_backup` |
| `GET /api/v1/backup/drive/backups` | List the backups |
| `POST /api/v1/backup/drive/backups` | Back up now |
| `POST /api/v1/backup/drive/backups/:id/preview` | What a restore would add |
| `POST /api/v1/backup/drive/backups/:id/restore` | Restore |

A failure never answers `401`, because the frontend takes that as an expired session.
