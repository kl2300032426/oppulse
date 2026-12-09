// Fills the database with demo users and incidents.
// Run: npm run seed   (WARNING: deletes existing users and incidents)
const { config, assertConfig } = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const User = require('./models/User');
const Incident = require('./models/Incident');

const HOUR = 60 * 60 * 1000;
const ago = (hours) => new Date(Date.now() - hours * HOUR);

async function seed() {
  assertConfig();
  await connectDB(config.mongoUri);
  await Promise.all([User.deleteMany({}), Incident.deleteMany({})]);

  // .create() runs the pre-save hook, so passwords get hashed.
  const [admin, priya, arjun] = await User.create([
    { name: 'Admin User', email: 'admin@opspulse.dev', password: 'Admin@1234', role: 'admin' },
    { name: 'Priya Sharma', email: 'priya@opspulse.dev', password: 'Password123' },
    { name: 'Arjun Rao', email: 'arjun@opspulse.dev', password: 'Password123' },
  ]);

  const created = (author, at) => ({ type: 'created', message: 'Incident reported', to: 'open', author, createdAt: at });

  await Incident.create([
    {
      title: 'Checkout API returning 502 errors',
      description: 'Around 30% of checkout requests fail with 502 from the load balancer.',
      service: 'checkout-api', environment: 'production', severity: 'SEV1', status: 'investigating',
      reporter: priya._id, assignee: arjun._id, createdAt: ago(2),
      timeline: [
        created(priya._id, ago(2)),
        { type: 'assignment', message: 'Assigned to Arjun Rao', author: priya._id, createdAt: ago(1.9) },
        { type: 'status_change', from: 'open', to: 'investigating', message: 'Checking LB target health', author: arjun._id, createdAt: ago(1.5) },
      ],
    },
    {
      title: 'Disk usage above 90% on logging cluster',
      description: 'Elasticsearch data nodes are close to the flood-stage watermark.',
      service: 'logging', environment: 'production', severity: 'SEV2', status: 'open',
      reporter: arjun._id, createdAt: ago(5), timeline: [created(arjun._id, ago(5))],
    },
    {
      title: 'Staging deploy pipeline is failing',
      description: 'The build step fails while pulling a base image.',
      service: 'ci-pipeline', environment: 'staging', severity: 'SEV3', status: 'identified',
      reporter: admin._id, assignee: priya._id, createdAt: ago(20),
      timeline: [
        created(admin._id, ago(20)),
        { type: 'status_change', from: 'open', to: 'investigating', author: priya._id, createdAt: ago(19) },
        { type: 'status_change', from: 'investigating', to: 'identified', message: 'Registry rate limit hit', author: priya._id, createdAt: ago(18) },
      ],
    },
    {
      title: 'Login page slow for some users',
      description: 'p95 latency of /login went from 300ms to 2s.',
      service: 'auth-service', environment: 'production', severity: 'SEV2', status: 'resolved',
      reporter: priya._id, assignee: priya._id, createdAt: ago(50), resolvedAt: ago(47),
      resolutionNote: 'Added a missing index on sessions.userId',
      timeline: [
        created(priya._id, ago(50)),
        { type: 'status_change', from: 'open', to: 'resolved', message: 'Added a missing index on sessions.userId', author: priya._id, createdAt: ago(47) },
      ],
    },
    {
      title: 'SSL certificate expiring in 7 days',
      description: 'Wildcard cert for *.internal expires soon. Auto-renew failed.',
      service: 'ingress', environment: 'production', severity: 'SEV4', status: 'resolved',
      reporter: arjun._id, assignee: arjun._id, createdAt: ago(100), resolvedAt: ago(98),
      resolutionNote: 'Renewed manually and fixed the cert-manager DNS solver',
      timeline: [
        created(arjun._id, ago(100)),
        { type: 'status_change', from: 'open', to: 'resolved', message: 'Renewed manually and fixed the cert-manager DNS solver', author: arjun._id, createdAt: ago(98) },
      ],
    },
  ]);

  console.log('Seed done. Log in with:');
  console.log('  admin@opspulse.dev / Admin@1234  (admin)');
  console.log('  priya@opspulse.dev / Password123 (engineer)');
  console.log('  arjun@opspulse.dev / Password123 (engineer)');
  await disconnectDB();
}

seed().catch(async (err) => {
  console.error('Seed failed:', err.message);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
