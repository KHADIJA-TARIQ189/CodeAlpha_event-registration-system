# Event Registration System

A REST API backend for managing events and user registrations, built with **Express.js** and **MongoDB (Mongoose)**.

## Features

- JWT authentication with roles: `attendee`, `organizer`, `admin`
- Full event CRUD (create/edit/delete restricted to the organizer who owns the event, or an admin)
- Users can browse events, view details, register, view their own registrations, and cancel them
- Capacity enforcement (an event can't be over-booked)
- Duplicate-registration protection, with automatic re-activation if a user re-registers after cancelling
- Organizers can view the attendee list for their own events
- Pagination, search, and category filtering on the event list
- Centralized error handling and input validation

## Tech Stack

- **Runtime**: Node.js + Express.js
- **Database**: MongoDB via Mongoose
- **Auth**: JSON Web Tokens (jsonwebtoken) + bcrypt password hashing

## Project Structure

```
event-registration-system/
├── config/
│   └── db.js                  # MongoDB connection
├── controllers/
│   ├── authController.js      # register / login / me
│   ├── eventController.js     # event CRUD + attendee list
│   └── registrationController.js  # register / view / cancel
├── middleware/
│   ├── auth.js                # protect (JWT check) + authorize (role check)
│   └── errorHandler.js        # centralized error + 404 handling
├── models/
│   ├── User.js
│   ├── Event.js
│   └── Registration.js
├── routes/
│   ├── authRoutes.js
│   ├── eventRoutes.js
│   └── registrationRoutes.js
├── seed.js                    # sample data for local testing
├── server.js                  # app entry point
├── package.json
└── .env.example
```

## Setup

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   ```bash
   cp .env.example .env
   ```
   Edit `.env`:
   ```
   PORT=5000
   MONGO_URI=mongodb://127.0.0.1:27017/event_registration
   JWT_SECRET=some_long_random_string
   JWT_EXPIRES_IN=7d
   ```
   You'll need a running MongoDB instance — either local, or a free cluster from MongoDB Atlas (use that connection string as `MONGO_URI`).

3. **(Optional) Seed sample data**
   ```bash
   npm run seed
   ```
   Creates:
   - Organizer: `organizer@example.com` / `password123`
   - Attendee: `attendee@example.com` / `password123`
   - Two sample events, one with an existing registration

4. **Run the server**
   ```bash
   npm run dev    # with nodemon, auto-restarts on changes
   # or
   npm start
   ```
   Server runs at `http://localhost:5000` by default.

## Data Models

**User**: `name`, `email` (unique), `password` (hashed), `role` (`attendee` | `organizer` | `admin`)

**Event**: `title`, `description`, `location`, `date`, `capacity`, `category`, `organizer` (ref User), `isCancelled`

**Registration**: `user` (ref User), `event` (ref Event), `status` (`confirmed` | `cancelled`), `notes`, `cancelledAt`
— a unique compound index on `(user, event)` prevents duplicate registrations.

## API Endpoints

### Auth
| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Register (`name`, `email`, `password`, optional `role`: `attendee`/`organizer`) |
| POST | `/api/auth/login` | Public | Login, returns a JWT |
| GET | `/api/auth/me` | Private | Get current user's profile |

Send the JWT on protected routes as: `Authorization: Bearer <token>`

### Events
| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/events` | Public | List events. Query params: `search`, `category`, `upcomingOnly=true`, `page`, `limit` |
| GET | `/api/events/:id` | Public | Event details, including `seatsRemaining` |
| POST | `/api/events` | organizer/admin | Create an event |
| PUT | `/api/events/:id` | owning organizer/admin | Update an event |
| DELETE | `/api/events/:id` | owning organizer/admin | Delete an event (and its registrations) |
| GET | `/api/events/:id/attendees` | owning organizer/admin | List everyone registered for the event |
| POST | `/api/events/:id/register` | Private (any logged-in user) | Register for the event |

### Registrations
| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/registrations/me` | Private | List the logged-in user's registrations (optional `?status=confirmed`) |
| GET | `/api/registrations/:id` | owner/admin | View a single registration |
| DELETE | `/api/registrations/:id` | owner/admin | Cancel a registration |

## Example Requests

**Register a user**
```bash
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Jane Doe","email":"jane@example.com","password":"password123","role":"organizer"}'
```

**Login**
```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"jane@example.com","password":"password123"}'
```

**Create an event** (organizer/admin token required)
```bash
curl -X POST http://localhost:5000/api/events \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{"title":"Tech Talk","description":"An evening of tech talks","location":"Main Hall","date":"2026-09-01T18:00:00Z","capacity":50,"category":"Talk"}'
```

**Register for an event**
```bash
curl -X POST http://localhost:5000/api/events/<EVENT_ID>/register \
  -H "Authorization: Bearer <TOKEN>"
```

**View my registrations**
```bash
curl http://localhost:5000/api/registrations/me \
  -H "Authorization: Bearer <TOKEN>"
```

**Cancel a registration**
```bash
curl -X DELETE http://localhost:5000/api/registrations/<REGISTRATION_ID> \
  -H "Authorization: Bearer <TOKEN>"
```

## Notes on Design Decisions

- **Roles instead of a separate admin panel**: rather than building a full separate admin UI, the API uses role-based authorization (`attendee`/`organizer`/`admin`) so an admin dashboard (or the same endpoints) can manage everything with the right token. Users can only self-assign `attendee` or `organizer` at signup — `admin` must be granted directly in the database to avoid privilege escalation.
- **Cancel vs delete on registrations**: cancelling sets `status = 'cancelled'` rather than deleting the document, preserving history and letting a user cleanly re-register later (their old cancelled record is reactivated instead of creating a duplicate).
- **Capacity enforcement**: checked at registration time based on the count of `confirmed` registrations, returning a clear `400` error once an event is full.
