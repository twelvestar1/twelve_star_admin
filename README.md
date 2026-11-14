# 12 Star Admin

Staff console for **12 Star Learning**. Shares the same Express API as the main app (`web/seven_star_web`).

## Run

```bash
npm install
npm run dev
```

Defaults to [http://localhost:5174](http://localhost:5174).

Set `VITE_API_BASE_URL` to the shared backend (`http://localhost:4000/api/v1`).

Add `http://localhost:5174` to backend `CORS_ORIGINS`.

## Auth

Only `admin` / `moderator` roles can use this app. First login may require a 4-digit email OTP when `is_email_verified` is false (or when `is_two_fa_enabled` is true).
