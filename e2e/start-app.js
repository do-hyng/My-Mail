import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';
import { MongoMemoryServer } from 'mongodb-memory-server';

export default async function startApp(config) {
  const url = new URL(config.projects[0].use.baseURL);
  const responds = () => fetch(url, { signal: AbortSignal.timeout(1500) }).then(() => true, () => false);
  if (await responds()) throw new Error('E2E server port is already in use: ' + url.port);
  const database = await MongoMemoryServer.create();
  const server = spawn(process.execPath, [
    'node_modules/next/dist/bin/next', 'start', '-H', url.hostname, '-p', url.port,
  ], {
    // Set the URI before Next loads .env.local, so Atlas cannot receive test data.
    env: { ...process.env, MONGODB_URI: database.getUri(), NEXT_TELEMETRY_DISABLED: '1', VERCEL: '0' },
    stdio: 'inherit',
    windowsHide: true,
  });
  const exited = once(server, 'exit');
  async function stop() {
    try {
      server.kill();
      await exited;
    } finally {
      await database.stop();
    }
  }
  try {
    const deadline = Date.now() + 30_000;
    while (Date.now() < deadline && server.exitCode === null && server.signalCode === null) {
      if (await responds()) return stop;
      await sleep(100);
    }
    throw new Error('Next.js did not start. Run npm run build before the browser tests.');
  } catch (error) {
    await stop();
    throw error;
  }
}
