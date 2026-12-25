import { loadEnvFile, readConfig } from './config.js';
import { createRepository } from './db.js';
import { seedArchive } from './seedArchive.js';

loadEnvFile();
const config = readConfig();
const repo = createRepository({
  dataDir: config.dataDir,
  appSecret: config.appSecret,
  databaseUrl: config.databaseUrl
});

seedArchive(repo, config)
  .catch((error) => {
    console.error('Seed failed:', error.message);
    process.exitCode = 1;
  })
  .finally(() => repo.close());
