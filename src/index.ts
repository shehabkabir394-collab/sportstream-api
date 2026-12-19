import "dotenv/config";
import express, { NextFunction, Request, Response } from "express";
import cors from "cors";
import helmet from "helmet";

const app = express();
const port = Number(process.env.PORT) || 3000;
const apiKey = process.env.API_KEY;

app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN || "*" }));
app.use(express.json({ limit: "1mb" }));

type Match = {
  id: string;
  sport: string;
  league: string;
  homeTeam: string;
  awayTeam: string;
  startTime: string;
  status: "live" | "upcoming";
  score?: string;
  minute?: number;
};

// Clearly labelled sample records. Replace with a licensed sports-data provider.
const demoMatches: Match[] = [
  {
    id: "demo-football-001", sport: "football", league: "Demo League",
    homeTeam: "Home FC", awayTeam: "Away United",
    startTime: new Date(Date.now() - 20 * 60_000).toISOString(),
    status: "live", score: "1-0", minute: 20
  },
  {
    id: "demo-cricket-001", sport: "cricket", league: "Demo T20 Series",
    homeTeam: "Demo Tigers", awayTeam: "Demo Eagles",
    startTime: new Date(Date.now() + 2 * 60 * 60_000).toISOString(),
    status: "upcoming"
  }
];

function requireApiKey(req: Request, res: Response, next: NextFunction) {
  if (!apiKey) {
    return res.status(503).json({
      ok: false, error: "API_NOT_CONFIGURED",
      message: "Set API_KEY in the environment."
    });
  }
  const supplied = req.header("authorization")?.replace(/^Bearer\\s+/i, "");
  if (supplied !== apiKey) {
    return res.status(401).json({ ok: false, error: "UNAUTHORIZED" });
  }
  next();
}

app.get("/", (_req, res) => res.json({
  name: "SportStream API", version: "1.0.0",
  docs: "/api", health: "/api/health"
}));

app.get("/api/health", (_req, res) => res.json({
  ok: true, service: "SportStream API",
  status: "healthy", timestamp: new Date().toISOString()
}));

app.get("/api", (_req, res) => res.json({
  name: "SportStream API", version: "v1",
  endpoints: [
    "GET /api/health", "GET /api/v1/sports",
    "GET /api/v1/matches/live", "GET /api/v1/matches/upcoming",
    "GET /api/v1/channels"
  ],
  authentication: "Bearer API_KEY"
}));

const v1 = express.Router();
v1.use(requireApiKey);

v1.get("/sports", (_req, res) => res.json({
  ok: true,
  data: [
    { id: "cricket", name: "Cricket" },
    { id: "football", name: "Football" },
    { id: "basketball", name: "Basketball" },
    { id: "tennis", name: "Tennis" }
  ]
}));

v1.get("/matches/live", (req, res) => {
  const sport = String(req.query.sport || "").toLowerCase();
  const data = demoMatches.filter(m =>
    m.status === "live" && (!sport || m.sport === sport)
  );
  res.json({ ok: true, count: data.length, demo: true, data });
});

v1.get("/matches/upcoming", (req, res) => {
  const sport = String(req.query.sport || "").toLowerCase();
  const data = demoMatches.filter(m =>
    m.status === "upcoming" && (!sport || m.sport === sport)
  );
  res.json({ ok: true, count: data.length, demo: true, data });
});

v1.get("/channels", (_req, res) => res.json({
  ok: true, count: 0, data: [],
  message: "Register only channels you are licensed to distribute."
}));

app.use("/api/v1", v1);
app.use((_req, res) => res.status(404).json({ ok: false, error: "NOT_FOUND" }));

app.listen(port, () => console.log(`SportStream API listening on port ${port}`));
