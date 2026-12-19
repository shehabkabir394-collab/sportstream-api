# SportStream API

A standalone sports data and authorized streaming-integration backend. This project is completely independent of MovieStream BD.

## Stack
- Node.js 22+
- TypeScript + Express
- Zod, Helmet, CORS
- Bearer API-key authentication

## Quick start
```bash
npm install
cp .env.example .env
npm run dev
```
Server: `http://localhost:3000`

## Endpoints
- `GET /api/health` — public health check
- `GET /api` — API index
- `GET /api/v1/sports`
- `GET /api/v1/matches/live?sport=football`
- `GET /api/v1/matches/upcoming?sport=cricket`
- `GET /api/v1/channels`

All `/api/v1/*` endpoints require `Authorization: Bearer <API_KEY>`.

## Notes
Initial match records are demo metadata, not real live scores or streams. Connect only data providers and channels you are authorized to use. No DRM bypass, private endpoint extraction, or unauthorized restreaming is included.
