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
  const opts: SessionOptions = {
    name: "labos.sid",
    secret: process.env.SESSION_SECRET ?? "labos-dev-secret-do-not-use-in-prod",
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: isProduction,
      maxAge: 1000 * 60 * 60 * 24 * 7,
    },
    store: new MemoryStore({ checkPeriod: 1000 * 60 * 60 * 24 }),
  };
  app.use(session(opts));
}
