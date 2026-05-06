import app from "./app";
import { logger } from "./lib/logger";
import { startSlaNotificationScheduler } from "./lib/notifications";
import { getStripeSync } from "./stripeClient";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

async function initStripe() {
  try {
    const { runMigrations } = await import("stripe-replit-sync");
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) throw new Error("DATABASE_URL required for Stripe");
    await runMigrations({ databaseUrl });
    const stripeSync = await getStripeSync();
    const domain = process.env.REPLIT_DEV_DOMAIN
      ? `https://${process.env.REPLIT_DEV_DOMAIN}`
      : process.env.REPLIT_DOMAINS
        ? `https://${process.env.REPLIT_DOMAINS.split(",")[0]}`
        : null;
    if (domain) {
      await stripeSync.findOrCreateManagedWebhook(`${domain}/api/stripe/webhook`);
    }
    stripeSync.syncBackfill().catch((err: any) => logger.error({ err }, "Stripe backfill error"));
    logger.info("Stripe initialized");
  } catch (err) {
    logger.warn({ err }, "Stripe init skipped (integration not connected)");
  }
}

app.listen(port, async (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");
  startSlaNotificationScheduler();
  await initStripe();
});
