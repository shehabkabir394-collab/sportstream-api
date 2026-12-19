import "dotenv/config";
import express, { NextFunction, Request, Response } from "express";
import cors from "cors";
import helmet from "helmet";

const app = express();
const port = Number(process.env.PORT) || 3000;
const apiKey = process.env.API_KEY;
const footballKey = process.env.API_FOOTBALL_KEY;
const footballBase = (process.env.API_FOOTBALL_BASE_URL || "https://v3.football.api-sports.io").replace(/\/$/, "");

app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN || "*" }));
app.use(express.json({ limit: "1mb" }));

type NormalizedMatch = {
  id: string;
  sport: "football";
  league: string;
  country: string;
  homeTeam: string;
  awayTeam: string;
  startTime: string;
  status: string;
  score: string;
  elapsed: number | null;
  source: "api-football";
};

type AuthorizedChannel = {
  id: string;
  name: string;
  sport: string;
  country?: string;
  playbackUrl: string;
  format?: "hls" | "dash" | "embed";
  rightsHolder: string;
  territories: string[];
};

function requireApiKey(req: Request, res: Response, next: NextFunction) {
  if (!apiKey) return res.status(503).json({ ok: false, error: "API_NOT_CONFIGURED", message: "Set API_KEY in the environment." });
  const supplied = req.header("authorization")?.replace(/^Bearer\s+/i, "");
  if (supplied !== apiKey) return res.status(401).json({ ok: false, error: "UNAUTHORIZED" });
  next();
}

function getAuthorizedChannels(): AuthorizedChannel[] {
  const raw = process.env.AUTHORIZED_CHANNELS_JSON;
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as AuthorizedChannel[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((c) =>
      c && typeof c.id === "string" && typeof c.name === "string" &&
      typeof c.playbackUrl === "string" && c.playbackUrl.startsWith("https://") &&
      typeof c.rightsHolder === "string" && Array.isArray(c.territories)
    );
  } catch {
    console.error("AUTHORIZED_CHANNELS_JSON is invalid JSON");
    return [];
  }
}

async function fetchFootballFixtures(mode: "live" | "upcoming"): Promise<NormalizedMatch[]> {
  if (!footballKey) {
    const error = new Error("API_FOOTBALL_KEY is not configured") as Error & { status?: number };
    error.status = 503;
    throw error;
  }

  const url = new URL(`${footballBase}/fixtures`);
  if (mode === "live") url.searchParams.set("live", "all");
  else {
    url.searchParams.set("next", "20");
    url.searchParams.set("timezone", "Asia/Dhaka");
  }

  const response = await fetch(url, {
    headers: { "x-apisports-key": footballKey, "Accept": "application/json" },
    signal: AbortSignal.timeout(12_000)
  });
  if (!response.ok) {
    const error = new Error(`Football provider returned HTTP ${response.status}`) as Error & { status?: number };
    error.status = response.status === 429 ? 429 : 502;
    throw error;
  }

  const payload = await response.json() as {
    errors?: unknown;
    response?: Array<{
      fixture: { id: number; date: string; status: { short: string; elapsed: number | null } };
      league: { name: string; country: string };
      teams: { home: { name: string }; away: { name: string } };
      goals: { home: number | null; away: number | null };
    }>;
  };

  if (payload.errors && Object.keys(payload.errors as object).length) {
    throw new Error("Football data provider rejected the request; check API key and plan.");
  }

  return (payload.response || []).map((item) => ({
    id: String(item.fixture.id),
    sport: "football",
    league: item.league.name,
    country: item.league.country,
    homeTeam: item.teams.home.name,
    awayTeam: item.teams.away.name,
    startTime: item.fixture.date,
    status: item.fixture.status.short,
    score: `${item.goals.home ?? 0}-${item.goals.away ?? 0}`,
    elapsed: item.fixture.status.elapsed,
    source: "api-football"
  }));
}

function providerError(res: Response, error: unknown) {
  const status = (error as { status?: number })?.status || 502;
  res.status(status).json({
    ok: false,
    error: status === 503 ? "SCORE_PROVIDER_NOT_CONFIGURED" : "SCORE_PROVIDER_ERROR",
    message: error instanceof Error ? error.message : "Unable to load live sports data."
  });
}

app.get("/", (_req, res) => res.json({
  name: "SportStream API", version: "1.1.0",
  docs: "/api", health: "/api/health"
}));

app.get("/api/health", (_req, res) => res.json({
  ok: true, service: "SportStream API", status: "healthy",
  integrations: {
    footballScores: footballKey ? "configured" : "not_configured",
    authorizedStreamingChannels: getAuthorizedChannels().length
  },
  timestamp: new Date().toISOString()
}));

app.get("/api", (_req, res) => res.json({
  name: "SportStream API", version: "v1",
  endpoints: [
    "GET /api/health", "GET /api/v1/sports",
    "GET /api/v1/matches/live?sport=football",
    "GET /api/v1/matches/upcoming?sport=football",
    "GET /api/v1/channels"
  ],
  authentication: "Bearer API_KEY",
  dataNote: "Football scores use API-Football when configured. No demo scores are presented as real."
}));

const v1 = express.Router();
v1.use(requireApiKey);

v1.get("/sports", (_req, res) => res.json({
  ok: true,
  data: [
    { id: "cricket", name: "Cricket", integration: "not_configured" },
    { id: "football", name: "Football", integration: footballKey ? "api-football" : "not_configured" },
    { id: "basketball", name: "Basketball", integration: "not_configured" },
    { id: "tennis", name: "Tennis", integration: "not_configured" }
  ]
}));

v1.get("/matches/live", async (req, res) => {
  const sport = String(req.query.sport || "football").toLowerCase();
  if (sport !== "football") {
    return res.status(503).json({ ok: false, error: "SPORT_PROVIDER_NOT_CONFIGURED", message: `No real ${sport} score provider is configured yet.` });
  }
  try {
    const data = await fetchFootballFixtures("live");
    res.setHeader("Cache-Control", "public, max-age=10, stale-while-revalidate=20");
    res.json({ ok: true, count: data.length, demo: false, source: "api-football", data });
  } catch (error) { providerError(res, error); }
});

v1.get("/matches/upcoming", async (req, res) => {
  const sport = String(req.query.sport || "football").toLowerCase();
  if (sport !== "football") {
    return res.status(503).json({ ok: false, error: "SPORT_PROVIDER_NOT_CONFIGURED", message: `No real ${sport} fixture provider is configured yet.` });
  }
  try {
    const data = await fetchFootballFixtures("upcoming");
    res.setHeader("Cache-Control", "public, max-age=60, stale-while-revalidate=120");
    res.json({ ok: true, count: data.length, demo: false, source: "api-football", data });
  } catch (error) { providerError(res, error); }
});

v1.get("/channels", (_req, res) => {
  const data = getAuthorizedChannels();
  res.json({
    ok: true, count: data.length, data,
    message: data.length
      ? "Only configured, rights-declared HTTPS channels are listed."
      : "No authorized streaming provider/channel credentials have been configured."
  });
});

app.use("/api/v1", v1);
app.use((_req, res) => res.status(404).json({ ok: false, error: "NOT_FOUND" }));

app.listen(port, () => console.log(`SportStream API listening on port ${port}`));
