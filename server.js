import { loadEnvFile, readConfig } from './src/config.js';
import { createApp } from './src/app.js';

loadEnvFile();

let config;
try {
  config = readConfig();
} catch (error) {
  console.error(`Sauti ya Wananchi cannot start: ${error.message}`);
  console.error('Create .env from env.example and set strong random ADMIN_KEY and APP_SECRET values.');
  process.exit(1);
}

const app = createApp(config);

app.server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`Port ${config.port} is already in use. Set a different PORT in .env.`);
  } else {
    console.error('Server error:', error.message);
  }
  process.exit(1);
});

app.server.listen(config.port, config.host, () => {
  const shownHost = config.host === '0.0.0.0' || config.host === '::' ? 'localhost' : config.host;
  console.log(`Sauti ya Wananchi is listening at http://${shownHost}:${config.port}`);
  console.log(`Data directory: ${config.dataDir}`);
  console.log('Upload desk: use the ADMIN_KEY from your private .env file.');
});

let shuttingDown = false;
function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  const timer = setTimeout(() => process.exit(1), 8000);
  timer.unref();
  app.server.close(() => {
    app.repo.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
