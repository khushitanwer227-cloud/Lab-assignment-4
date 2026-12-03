# PulseBoard - Lab 4 (Secure Connect & Communication Platform)

Secure notes plus real-time chat. Node.js (ES modules), Express, JWT, bcrypt, dotenv, Socket.IO, MongoDB (via Mongoose). No auth boilerplate, no passport, no cookie-parser.

## Run
1. Install Node.js 18+, start MongoDB (Compass: `mongodb://127.0.0.1:27017`).
2. In this folder:
   ```
   npm install
   copy .env.example .env      (Mac/Linux: cp .env.example .env)
   ```
3. Set `JWT_SECRET` in `.env`.
4. `npm run dev`. Expected console:
   ```
   [db] connected to pulseboard
   [server] listening on http://localhost:5000
   ```
5. Open http://localhost:5000 (test client) or use Postman.

If `bcrypt` fails to install: `npm uninstall bcrypt && npm install bcryptjs`, then change `from 'bcrypt'` to `from 'bcryptjs'` in `src/features/auth/auth.controller.js`.

## Roles
The **first account** you create becomes `admin`; every later signup is a `member`. The role is never read from the request body. Admins can change roles and delete users.

## API
| Method | Route | Access |
|---|---|---|
| POST | `/api/auth/signup` | Public. 201 `{message:"User registered", id, username, email}` |
| POST | `/api/auth/login` | Public. Returns `{token, user}` and sets a `token` cookie. 5 failed attempts lock the email for 5 minutes (429) |
| POST | `/api/auth/logout` | Public |
| GET | `/api/auth/me` | Token |
| POST / GET | `/api/notes` | Token. GET supports `?q=text&tag=work`, pinned notes first |
| GET / PUT / DELETE | `/api/notes/:id` | Token + owner (admin can also delete) |
| PATCH | `/api/notes/:id/pin` | Token + owner |
| GET | `/api/admin/users` | Admin |
| PATCH | `/api/admin/users/:id/role` | Admin, `{role:"admin"|"member"}` |
| DELETE | `/api/admin/users/:id` | Admin (also deletes their notes) |
| GET | `/api/admin/notes` | Admin |
| GET | `/api/admin/activity` | Admin (event feed) |

The token is accepted as `Authorization: Bearer <jwt>` or as a `token` cookie.
Status codes: 201 created, 400 bad input, 401 wrong credentials or bad/expired token, **403 no token** ("No token provided") or wrong role/not your note, 404, 409 duplicate, 429 locked out.

## Socket.IO
Connect with `io({ auth: { token } })` (rejected without a valid JWT).
- client -> server: `room:join`, `room:leave`, `chat:send` `{room,text}`, `chat:typing` `{room,typing}`
- server -> client: `chat:history`, `chat:message`, `chat:system`, `chat:typing`, `presence` (who is online in a room)

Server console (like Fig 3 in the lab sheet):
```
User connected: sK92_xT31Qp
sK92_xT31Qp joined room general
[general] Aditi: Hey team, backend is ready
```

## EventEmitter
`src/events/activityBus.js` is one shared emitter. The app emits events (`user.signup`, `user.login`, `auth.failed`, `note.created`, `chat.joined`, `chat.message`, ...). Listeners write the console log and the admin activity feed, and `src/auth/loginGuard.js` listens for `auth.failed` to lock brute-force attempts.

## Demo checklist (screenshots)
1. Fig 1: `POST /api/auth/signup` -> 201 "User registered"; then login -> token.
2. Fig 2: `GET /api/notes` without token -> 403 "No token provided"; with token -> 200; `POST /api/notes` -> 201.
3. RBAC: second account calls `GET /api/admin/users` -> 403; first account (admin) -> 200.
4. Brute force: 5 wrong passwords -> 429 lock message.
5. Fig 3: two browsers, join `general`, chat, screenshot the server console and the "Online now" list.
6. Compass: `users` collection with `$2b$` password hashes.

## Folder map
```
server.js                    boot
src/config/                  env (dotenv), database
src/auth/                    tokens, middleware (authenticate, allowRoles), loginGuard
src/features/auth|notes|admin   controller + routes per feature
src/models/                  User, Note, ChatMessage
src/events/activityBus.js    EventEmitter
src/realtime/chatServer.js   Socket.IO
src/utils/http.js            HttpError, route(), error handler
public/                      test client
```

## Viva notes
- bcrypt: hash with 10 salt rounds on signup, `bcrypt.compare` on login.
- JWT: signed with `JWT_SECRET`, carries `{id, username, role}`; verified on every protected request (stateless).
- Protected routes: `router.use(authenticate)`. RBAC: `allowRoles('admin')`.
- Ownership: notes are always queried or checked by `owner === req.user.id`.
- Socket auth: `io.use()` verifies the JWT during the handshake; presence uses `io.in(room).fetchSockets()`.
- EventEmitter: producers emit, listeners react, so controllers stay small.
