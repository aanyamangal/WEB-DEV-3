# Lab 4 – Secure Connect and Communication Platform

## Requirements
- Node.js 18+
- MongoDB running locally or a MongoDB connection string
- npm

## Setup
1. Extract the project and open its folder in VS Code.
2. Install packages:
   ```bash
   npm install
   ```
3. Copy `.env.example` to `.env`.
4. Set `MONGODB_URI`, `DB_NAME`, and a long random `JWT_SECRET`.
5. Start MongoDB.
6. Run:
   ```bash
   npm start
   ```
7. Open `http://localhost:5000`.

## API endpoints

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/signup` | Public | Register |
| POST | `/api/auth/login` | Public | Login and receive JWT |
| GET | `/api/health` | Public | Server health |
| GET | `/api/profile` | JWT | Protected profile |
| GET | `/api/admin` | Admin JWT | RBAC demonstration |
| GET | `/api/notes` | JWT | List own notes |
| GET | `/api/notes/:id` | JWT | Read own note |
| POST | `/api/notes` | JWT | Create note |
| PUT | `/api/notes/:id` | JWT | Update own note |
| DELETE | `/api/notes/:id` | JWT | Delete own note |

For protected REST endpoints, send:
`Authorization: Bearer YOUR_JWT_TOKEN`

### Signup example
POST `http://localhost:5000/api/auth/signup`
```json
{
  "username": "victor",
  "email": "victor@example.com",
  "password": "StrongPass123"
}
```

### Login example
POST `http://localhost:5000/api/auth/login`
```json
{
  "email": "victor@example.com",
  "password": "StrongPass123"
}
```
Copy the `token` from the response.

### Create note
POST `http://localhost:5000/api/notes`
Headers: `Authorization: Bearer YOUR_JWT_TOKEN`
```json
{
  "title": "My First Note",
  "content": "This is my first note."
}
```

### List notes
GET `http://localhost:5000/api/notes`
Header: `Authorization: Bearer YOUR_JWT_TOKEN`

### Update note
PUT `/api/notes/NOTE_ID` with the same auth header:
```json
{
  "title": "Updated title",
  "content": "Updated note content"
}
```

### Delete note
DELETE `/api/notes/NOTE_ID` with the same auth header.

## RBAC demonstration
All newly registered users receive the `user` role. To test `/api/admin`, use MongoDB Compass or mongosh to change one test account's role to `admin`:
```javascript
use secure_connect
db.users.updateOne(
  { email: "victor@example.com" },
  { $set: { role: "admin" } }
)
```
Log in again to obtain a fresh token, then call `GET /api/admin`.

## Real-time chat
1. Log in and copy the JWT.
2. Open `http://localhost:5000` in a browser.
3. Paste the token and click Connect.
4. Open the page in another browser window and connect another logged-in user.
5. Send messages. Authenticated users join the `general` room.

Socket.IO authenticates the handshake using `auth.token`. The server validates the JWT before accepting the connection.

## EventEmitter
`events.js` demonstrates `user:registered`, `note:created`, and `chat:message` events. Their listeners log activity in the server console.

## Notes on the implementation
- Passwords are stored as bcrypt hashes, never plaintext.
- JWT secret and database configuration are loaded from `.env`.
- Notes are queried by both note ID and authenticated owner ID, preventing users from reading or changing another user's notes.
- Inputs have basic type and length validation.
- Chat output uses `textContent` in the browser to avoid interpreting messages as HTML.
- For a classroom/demo deployment, use HTTPS, secure secret management, stricter rate limiting, and production-grade logging before exposing the service publicly.
