import { createServer } from 'vite';
const server = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' });
try {
  const { main } = await server.ssrLoadModule('/tools/calibration-runner.ts');
  await main(process.argv.slice(2));
} finally { await server.close(); }
