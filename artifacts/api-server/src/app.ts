import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";
import { attachSession } from "./lib/session";
import { csrfProtection } from "./lib/csrf";
import { WebhookHandlers } from "./webhookHandlers";

// Build the CORS allow-list from the Replit-provided env vars. Everything
// the real user hits goes through the Replit path-based proxy, so requests
// arrive same-origin and an Origin header may not even be present. We still
// want to explicitly allow the workspace dev domain (where this app is
// embedded in the canvas iframe) and any deployed app/custom domains, and
// reject every other origin so credentialed cross-site fetches cannot be
// used to steal a user's session.
function buildAllowedOrigins(): Set<string> {
  const allowed = new Set<string>();
  const candidates = [
    process.env.REPLIT_DEV_DOMAIN,
    process.env.REPLIT_DOMAIN,
    ...(process.env.REPLIT_DOMAINS?.split(",") ?? []),
    ...(process.env.REPLIT_DEPLOYMENT_DOMAINS?.split(",") ?? []),
  ];
  for (const c of candidates) {
    const host = c?.trim();
    if (host) allowed.add(`https://${host}`);
  }
  if (process.env.NODE_ENV !== "production") {
    allowed.add("http://localhost:25813");
    allowed.add("http://localhost:80");
    allowed.add("http://localhost");
    allowed.add("http://127.0.0.1:25813");
    allowed.add("http://127.0.0.1:80");
    allowed.add("http://127.0.0.1");
  }
  return allowed;
}

const allowedOrigins = buildAllowedOrigins();

const app: Express = express();

// Stripe webhook MUST be registered before express.json() so the body
// arrives as a raw Buffer — Stripe signature verification requires it.
app.post(
  "/api/stripe/webhook",
  express.raw({ type: "application/json" }),
  async (req, res) => {
    const signature = req.headers["stripe-signature"];
    if (!signature) {
      res.status(400).json({ error: "Missing stripe-signature" });
      return;
    }
    const sig = Array.isArray(signature) ? signature[0] : signature;
    try {
      await WebhookHandlers.processWebhook(req.body as Buffer, sig);
      res.status(200).json({ received: true });
    } catch (err: any) {
      logger.error({ err }, "Stripe webhook error");
      res.status(400).json({ error: "Webhook processing error" });
    }
  }
);

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(
  cors({
    credentials: true,
    origin(origin, cb) {
      // Same-origin requests from the proxy have no Origin header — allow.
      if (!origin) return cb(null, true);
      if (allowedOrigins.has(origin)) return cb(null, true);
      return cb(new Error(`Origin ${origin} not allowed by CORS`));
    },
  }),
);
app.use(express.json({ limit: "20mb" }));
app.use(express.urlencoded({ extended: true, limit: "20mb" }));

attachSession(app);

app.use("/api", csrfProtection);
app.use("/api", router);

export default app;
