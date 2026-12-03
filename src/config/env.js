import 'dotenv/config'; // reads .env into process.env

const missing = ['JWT_SECRET', 'MONGO_URI'].filter((k) => !process.env[k]);
if (missing.length) {
  console.error(`[config] Missing in .env: ${missing.join(', ')}. Copy .env.example to .env first.`);
  process.exit(1);
}

export default {
  port: process.env.PORT || 5000,
  mongoUri: process.env.MONGO_URI,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1h',
  isProd: process.env.NODE_ENV === 'production',
};
