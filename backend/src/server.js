const app = require('./app');
const { env, validateRequiredEnv } = require('./config/env');

const missingEnv = validateRequiredEnv();
if (missingEnv.length > 0) {
  console.warn(
    `[MindEase Startup Warning] Missing environment variables in backend/.env: ${missingEnv.join(', ')}`
  );
}

const server = app.listen(env.port, () => {
  console.log(`MindEase API listening on http://localhost:${env.port} (${env.nodeEnv})`);
});

process.on('SIGTERM', () => {
  server.close(() => {
    process.exit(0);
  });
});

module.exports = server;

