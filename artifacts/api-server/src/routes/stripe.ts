import { Router, type IRouter } from "express";
import { db, labsTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import { getUncachableStripeClient } from "../stripeClient";
import { loadUser } from "../lib/auth";

const router: IRouter = Router();

const PLAN_NAMES: Record<string, string> = {
  bench: "Bench Plan",
  studio: "Studio Plan",
  partner: "Partner Plan",
};

async function getPriceForPlan(planId: string): Promise<string | null> {
  try {
    const result = await db.execute(sql`
      SELECT pr.id as price_id
      FROM stripe.products p
      JOIN stripe.prices pr ON pr.product = p.id
      WHERE p.metadata->>'plan_id' = ${planId}
        AND p.active = true
        AND pr.active = true
      LIMIT 1
    `);
    return (result.rows[0] as any)?.price_id ?? null;
  } catch {
    return null;
  }
}

router.post("/stripe/checkout", async (req, res): Promise<void> => {
  const user = await loadUser(req);
  if (!user) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }
  if (user.role !== "lab_admin") {
    res.status(403).json({ error: "Lab admin required" });
    return;
  }

  const { planId } = req.body as { planId?: string };
  if (!planId || !PLAN_NAMES[planId]) {
    res.status(400).json({ error: "Invalid plan" });
    return;
  }

  try {
    const stripe = await getUncachableStripeClient();

    const [lab] = await db
      .select()
      .from(labsTable)
      .where(eq(labsTable.id, user.labId));

    if (!lab) {
      res.status(404).json({ error: "Lab not found" });
      return;
    }

    let customerId = lab.stripeCustomerId ?? undefined;

    if (!customerId) {
      const customer = await stripe.customers.create({
        email: user.email,
        name: lab.name,
        metadata: { labId: String(lab.id), userId: String(user.id) },
      });
      customerId = customer.id;
      await db
        .update(labsTable)
        .set({ stripeCustomerId: customerId })
        .where(eq(labsTable.id, lab.id));
    }

    const priceId = await getPriceForPlan(planId);

    const domain = process.env.REPLIT_DEV_DOMAIN
      ? `https://${process.env.REPLIT_DEV_DOMAIN}`
      : `${req.protocol}://${req.get("host")}`;

    let sessionParams: any = {
      customer: customerId,
      payment_method_types: ["card"],
      mode: "subscription",
      success_url: `${domain}/onboarding/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${domain}/onboarding`,
      metadata: { labId: String(lab.id), planId },
    };

    if (priceId) {
      sessionParams.line_items = [{ price: priceId, quantity: 1 }];
    } else {
      const planName = PLAN_NAMES[planId];
      const amounts: Record<string, number> = { bench: 10000, studio: 25000, partner: 30000 };
      sessionParams.line_items = [{
        price_data: {
          currency: "usd",
          product_data: { name: planName, metadata: { plan_id: planId } },
          unit_amount: amounts[planId],
          recurring: { interval: "month" },
        },
        quantity: 1,
      }];
    }

    const session = await stripe.checkout.sessions.create(sessionParams);

    res.json({ url: session.url });
  } catch (err) {
    console.error("[stripe/checkout] error:", err);
    res.status(500).json({ error: "Could not create checkout session" });
  }
});

router.get("/stripe/publishable-key", async (_req, res): Promise<void> => {
  try {
    const { getStripePublishableKey } = await import("../stripeClient");
    const key = await getStripePublishableKey();
    res.json({ publishableKey: key });
  } catch (err) {
    res.status(500).json({ error: "Could not fetch publishable key" });
  }
});

export default router;
