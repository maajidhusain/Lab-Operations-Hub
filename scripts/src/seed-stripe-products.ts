import { getUncachableStripeClient } from './stripeClient.js';

const PLANS = [
  {
    planId: 'bench',
    name: 'Bench Plan',
    description: 'Core workflow tools for a small lab.',
    amount: 10000,
  },
  {
    planId: 'studio',
    name: 'Studio Plan',
    description: 'For the growing independent lab. Unlimited practices, analytics, and SLA reports.',
    amount: 25000,
  },
  {
    planId: 'partner',
    name: 'Partner Plan',
    description: 'White-glove service for serious labs. Dedicated on-call support, real-time data sync, and 99.9% SLA guarantee.',
    amount: 30000,
  },
];

async function seedProducts() {
  const stripe = await getUncachableStripeClient();

  for (const plan of PLANS) {
    const existing = await stripe.products.search({
      query: `metadata['plan_id']:'${plan.planId}' AND active:'true'`,
    });

    if (existing.data.length > 0) {
      console.log(`✓ ${plan.name} already exists (${existing.data[0].id})`);
      continue;
    }

    const product = await stripe.products.create({
      name: plan.name,
      description: plan.description,
      metadata: { plan_id: plan.planId },
    });

    const price = await stripe.prices.create({
      product: product.id,
      unit_amount: plan.amount,
      currency: 'usd',
      recurring: { interval: 'month' },
    });

    console.log(`✓ Created ${plan.name}: product=${product.id} price=${price.id} ($${plan.amount / 100}/mo)`);
  }

  console.log('\nAll plans seeded. Run the server to sync via webhooks/backfill.');
}

seedProducts().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
