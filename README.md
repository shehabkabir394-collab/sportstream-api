# SportStream API

Standalone sports data and authorized streaming integration backend. Completely independent of MovieStream BD.

## Stack
- Node.js 22+
- TypeScript + Express
- Helmet, CORS
- Bearer API-key authentication

## Quick start
```bash
npm install
cp .env.example .env
npm run dev
```
Server: `http://localhost:3000`

## Endpoints
- `GET /api/health` — public health and integration status
- `GET /api` — API index
- `GET /api/v1/sports`
- `GET /api/v1/matches/live?sport=football`
- `GET /api/v1/matches/upcoming?sport=football`
- `GET /api/v1/channels`

All `/api/v1/*` endpoints require `Authorization: Bearer <API_KEY>`.

## Real football scores
1. Create an API key at [API-Football](https://www.api-football.com/).
2. Put the key in `API_FOOTBALL_KEY` in your deployment environment.
3. Restart/redeploy the service.
4. Request `/api/v1/matches/live?sport=football`.

The integration calls the provider server-side, normalizes fixtures, and applies short cache headers. Never expose the provider key in a browser app. Cricket, basketball and tennis providers are not connected yet; those endpoints report that honestly instead of returning fake data.

## Authorized streaming channels
Set `AUTHORIZED_CHANNELS_JSON` in the deployment environment to a JSON array. Example structure (use only your own or contractually licensed playback URLs):

```json
[
  {
    "id": "my-channel-1",
    "name": "My Licensed Sports Channel",
    "sport": "multi",
    "country": "BD",
    "playbackUrl": "https://stream.example.com/live/channel.m3u8",
    "format": "hls",
    "rightsHolder": "Your company / rights holder",
    "territories": ["BD"]
  }
]
```

Only HTTPS URLs with a named rights holder and territory declaration are returned. Do not commit real stream URLs, tokens, or credentials to Git. Streaming remains empty until a legitimate provider supplies the playback details and distribution rights.

## Security / scope
- Keep `.env` out of Git.
- Use a long random `API_KEY`.
- Set a restrictive `CORS_ORIGIN` in production.
- No DRM bypass, private endpoint extraction, or unauthorized restreaming.
