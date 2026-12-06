### Registration & Authentication

- `POST /organizers/auth/register` — Returns `201` with a success message, redirect message, and `emailVerified` status. Sets the `accessToken` cookie.

- `POST /organizers/auth/login` — Returns `200` with a success message and organizer object containing `id`, `organizationName`, and `type`. Sets the `accessToken` cookie.

- `POST /organizers/auth/logout` — Returns `200` with a success message. Increments `tokenVersion` and clears the `accessToken` cookie.

### Email Verification

- `POST /organizers/auth/verify-email` — Returns `200` with `{ success, message }` after successfully verifying the email.

- `POST /organizers/auth/resend-verification` — Returns `200` with a generic `{ success, message }` response, regardless of whether an eligible account exists.

### Organizer Profile

- `GET /organizers/auth/me` — Returns `200` with `{ success, organizer }`. The organizer object contains `id`, `email`, `organizationName`, `type`, `description`, `tokenVersion`, `website`, `logoUrl`, `role`, `phoneNumber`, `city`, `country`, `emailVerified`, and `status`.

### OAuth Authentication

- `GET /organizers/auth/github` — Redirects to GitHub OAuth authorization. Sets the `organizer_oauth_state` cookie.

- `GET /organizers/github/callback` — On success, sets the `accessToken` cookie and redirects to the frontend dashboard.

- `GET /organizers/auth/google` — Redirects to Google OAuth authorization. Sets the `organizer_oauth_state` cookie.

- `GET /organizers/google/callback` — On success, sets the `accessToken` cookie and redirects to the frontend dashboard.

### Security PIN

- `POST /organizers/auth/security-pin` — Returns `200` with `{ success, message }` after hashing and storing the six-digit PIN.

- `POST /organizers/auth/security-pin/verify` — Returns `200` with `{ success, message }` when the PIN matches. Returns a generic error otherwise. Limited to 5 attempts per organizer per hour.