import session, { type SessionOptions } from "express-session";
import createMemoryStore from "memorystore";
import type { Express } from "express";

const MemoryStore = createMemoryStore(session);

declare module "express-session" {
  interface SessionData {
    userId?: number;
  }
}

export function attachSession(app: Express): void {
  const isProduction = process.env.NODE_ENV === "production";
  const secret = process.env.SESSION_SECRET;
  if (isProduction && !secret) {
    throw new Error(
      "SESSION_SECRET must be set in production. Refusing to start with insecure default.",
    );
  }
  // The Replit HTTPS proxy terminates TLS in front of us in both dev and prod,
  // so we must trust the proxy in order for `Secure` cookies to be set.
  app.set("trust proxy", 1);
  const opts: SessionOptions = {
    name: "labos.sid",
    secret: secret ?? "labos-dev-secret-do-not-use-in-prod",
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
      httpOnly: true,
      // The labos app is loaded inside the workspace canvas iframe (a
      // third-party context), so we need SameSite=None+Secure for the
      // browser to send the session cookie back on subsequent requests.
      sameSite: "none",
      secure: true,
      maxAge: 1000 * 60 * 60 * 24 * 7,
    },
    store: new MemoryStore({ checkPeriod: 1000 * 60 * 60 * 24 }),
  };
  app.use(session(opts));
}
