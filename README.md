# ESI Telemedicine Demo Frontend

A lightweight frontend for demonstrating the beneficiary OTP flow.

## Features
- Request OTP with Insurance Person number and registered mobile.
- Display challenge ID and masked mobile.
- Verify a six-digit OTP.
- Resend using the active challenge ID.
- Show resend countdown, HTTP status and response body.
- Check backend health and configure API base URL.

## API contract expected
- `POST /api/v1/otp/request` with `{ "insuranceNumber": "...", "mobile": "..." }`
- `POST /api/v1/otp/verify` with `{ "challengeId": "...", "otp": "..." }`
- `POST /api/v1/otp/resend` with `{ "challengeId": "..." }`
- `GET /api/v1/health`

## Run
1. Start your backend with `npm run dev`.
2. Open `index.html` in a browser.
3. If browser file-origin restrictions or CORS block the call, run `python -m http.server 5500` in this folder and open `http://localhost:5500`.
4. The API base defaults to `http://localhost:5000/api/v1`.

Your backend must allow the frontend origin in CORS. This is a demo interface, not a production authentication portal. Use test beneficiary records only. The mock OTP is printed by the backend terminal, not shown in this frontend.
