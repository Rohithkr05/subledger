import 'dotenv/config';
import { connectDB, disconnectDB } from './config/db.js';
import Subscription from './models/Subscription.js';
import { startOfUtcDay } from './utils/billing.js';

function daysFromToday(offsetDays) {
  const date = startOfUtcDay(new Date());
  date.setUTCDate(date.getUTCDate() + offsetDays);
  return date;
}

const sampleSubscriptions = [
  {
    name: 'GitHub Copilot Pro',
    vendor: 'GitHub',
    amount: 10,
    currency: 'USD',
    billingCycle: 'monthly',
    category: 'Cloud & Dev',
    nextRenewalDate: daysFromToday(3),
    status: 'active',
    autoRenew: true,
    paymentMethod: 'Visa •• 4242',
    websiteUrl: 'https://github.com/features/copilot',
    notes: 'Personal developer productivity seat',
  },
  {
    name: 'Netflix Standard',
    vendor: 'Netflix',
    amount: 15.49,
    currency: 'USD',
    billingCycle: 'monthly',
    category: 'Entertainment',
    nextRenewalDate: daysFromToday(5),
    status: 'active',
    autoRenew: true,
    paymentMethod: 'Mastercard •• 8810',
    websiteUrl: 'https://www.netflix.com',
    notes: 'Shared family plan',
  },
  {
    name: 'Spotify Duo',
    vendor: 'Spotify',
    amount: 16.99,
    currency: 'USD',
    billingCycle: 'monthly',
    category: 'Entertainment',
    nextRenewalDate: daysFromToday(12),
    status: 'active',
    autoRenew: true,
    paymentMethod: 'Visa •• 4242',
    websiteUrl: 'https://www.spotify.com',
    notes: 'Ad-free music and podcasts',
  },
  {
    name: 'Notion Plus',
    vendor: 'Notion Labs',
    amount: 120,
    currency: 'USD',
    billingCycle: 'yearly',
    category: 'Productivity',
    nextRenewalDate: daysFromToday(48),
    status: 'active',
    autoRenew: true,
    paymentMethod: 'Visa •• 4242',
    websiteUrl: 'https://www.notion.so',
    notes: 'Annual billing saves 20%',
  },
  {
    name: 'MongoDB Atlas Flex',
    vendor: 'MongoDB',
    amount: 9,
    currency: 'USD',
    billingCycle: 'monthly',
    category: 'Cloud & Dev',
    nextRenewalDate: daysFromToday(-2),
    status: 'active',
    autoRenew: true,
    paymentMethod: 'Amex •• 1004',
    websiteUrl: 'https://www.mongodb.com/atlas',
    notes: 'Side-project staging cluster',
  },
  {
    name: 'Domain Renewal (subledger.dev)',
    vendor: 'Cloudflare',
    amount: 14,
    currency: 'USD',
    billingCycle: 'yearly',
    category: 'Utilities',
    nextRenewalDate: daysFromToday(22),
    status: 'active',
    autoRenew: false,
    paymentMethod: 'Visa •• 4242',
    websiteUrl: 'https://www.cloudflare.com',
    notes: 'Confirm DNS before renewing',
  },
  {
    name: 'Gym Membership',
    vendor: 'FitCore Athletics',
    amount: 105,
    currency: 'USD',
    billingCycle: 'quarterly',
    category: 'Health',
    nextRenewalDate: daysFromToday(18),
    status: 'active',
    autoRenew: true,
    paymentMethod: 'Bank ACH',
    websiteUrl: '',
    notes: 'Billed every 3 months',
  },
  {
    name: 'Figma Professional',
    vendor: 'Figma',
    amount: 15,
    currency: 'USD',
    billingCycle: 'monthly',
    category: 'Productivity',
    nextRenewalDate: daysFromToday(9),
    status: 'paused',
    autoRenew: false,
    paymentMethod: 'Mastercard •• 8810',
    websiteUrl: 'https://www.figma.com',
    notes: 'Paused between freelance design sprints',
  },
  {
    name: 'Meal Prep Box',
    vendor: 'FreshCrate',
    amount: 34.5,
    currency: 'USD',
    billingCycle: 'weekly',
    category: 'Health',
    nextRenewalDate: daysFromToday(2),
    status: 'active',
    autoRenew: true,
    paymentMethod: 'Mastercard •• 8810',
    websiteUrl: '',
    notes: 'Weekly Tuesday delivery',
  },
  {
    name: 'Adobe Creative Cloud',
    vendor: 'Adobe',
    amount: 59.99,
    currency: 'USD',
    billingCycle: 'monthly',
    category: 'Productivity',
    nextRenewalDate: daysFromToday(35),
    status: 'cancelled',
    autoRenew: false,
    paymentMethod: 'Amex •• 1004',
    websiteUrl: 'https://www.adobe.com',
    notes: 'Cancelled after completing video project',
  },
];

async function seed() {
  await connectDB();
  const shouldReset = process.argv.includes('--reset');

  if (shouldReset) {
    const deleted = await Subscription.deleteMany({});
    console.log(`Cleared ${deleted.deletedCount} existing subscriptions.`);
  }

  const existingCount = await Subscription.countDocuments();
  if (existingCount > 0 && !shouldReset) {
    console.log(
      `Database already has ${existingCount} subscriptions. Run with --reset to replace sample data.`
    );
    await disconnectDB();
    return;
  }

  const inserted = await Subscription.insertMany(sampleSubscriptions);
  console.log(`Seeded ${inserted.length} subscriptions successfully.`);
  await disconnectDB();
}

seed().catch(async (err) => {
  console.error('Seed failed:', err.message);
  await disconnectDB();
  process.exit(1);
});
