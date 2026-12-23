import { loadEnvFile, readConfig } from '../src/config.js';
import { createApp } from '../src/app.js';
import { seedArchive } from '../src/seedArchive.js';

loadEnvFile();

let appPromise = null;

function getApp() {
  if (!appPromise) {
    appPromise = (async () => {
      const config = readConfig();
      const app = createApp(config);
      if (config.autoSeed) await seedArchive(app.repo, config);
      return app;
    })().catch((error) => {
      appPromise = null;
      throw error;
    });
  }
  return appPromise;
}

export default async function handler(req, res) {
  try {
    const app = await getApp();
    await app.handler(req, res);
  } catch (error) {
    console.error('Vercel request failed:', error);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({
        error: { code: 'INTERNAL_ERROR', message: 'The archive is temporarily unavailable.' }
      }));
    } else {
      res.end();
    }
  }
}
