import 'dotenv/config';
import mongoose from 'mongoose';
import User from '../models/User.js';

class ProvisioningError extends Error {}

function getAdminEmail() {
  const emailArgumentIndex = process.argv.indexOf('--email');
  const argumentEmail = emailArgumentIndex >= 0 ? process.argv[emailArgumentIndex + 1] : '';
  const email = (argumentEmail || process.env.ADMIN_EMAIL || '').trim().toLowerCase();

  if (!email || email.startsWith('--') || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ProvisioningError('Provide a valid admin email with --email <address> or ADMIN_EMAIL.');
  }

  return email;
}

async function promoteAdmin() {
  const email = getAdminEmail();
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) throw new ProvisioningError('MONGO_URI is not configured.');

  await mongoose.connect(mongoUri);

  const user = await User.findOne({ email }).select('_id role').lean();
  if (!user) throw new ProvisioningError(`No user found for ${email}; no changes were made.`);

  if (user.role !== 'admin') {
    const result = await User.updateOne({ _id: user._id }, { $set: { role: 'admin' } }, { runValidators: true });
    if (result.matchedCount !== 1) throw new ProvisioningError('User was not found during update; no change was made.');
  }

  console.log(`Success: ${email} ${user.role === 'admin' ? 'is already an admin.' : 'was promoted to admin.'}`);
}

try {
  await promoteAdmin();
} catch (error) {
  const message = error instanceof ProvisioningError
    ? error.message
    : 'A database error occurred. Check the connection and try again.';
  console.error(`Admin provisioning failed: ${message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect().catch(() => {});
}
