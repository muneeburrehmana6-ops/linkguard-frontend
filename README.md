# LinkGuard - Frontend

Member 2 (Frontend Development) - AI-Based Malicious URL Detection & Cyber Safety System.

## Features
- URL scanner: risk score (0-100), risk level, reasons, advice and the ML / threat-intel checks
- Scan history with a risk summary
- Report a suspicious link

## Files
- index.html: the working frontend (connected to the FastAPI backend)

## Run locally
1. Start the backend (Malicious-URL-Backend): uvicorn app.main:app --reload
2. In this folder run: python -m http.server 3000
3. Open http://localhost:3000

The frontend calls POST /api/v1/scan and POST /api/v1/report.
The backend CORS setting must allow http://localhost:3000.
If the backend is offline, the page shows a clearly marked demo result.
