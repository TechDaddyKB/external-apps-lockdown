// Serves the fake Discord over HTTP so the BUILT program can be tested end to end.
// Usage: node test/e2e-server.mjs <port>   (prints final state as JSON on SIGTERM)
import http from 'node:http';
import { FakeDiscord } from './fake-discord.js';

const fake = new FakeDiscord({ rateLimitEvery: 4 });
fake.servers.get('g1').roles.find((r) => r.id === 'rBot').position = 7;
const port = Number(process.argv[2] ?? 8787);

http.createServer(async (req, res) => {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const headers = { Authorization: req.headers.authorization };
  const r = await fake.fetch(`http://localhost${req.url}`, {
    method: req.method, headers, body: chunks.length ? Buffer.concat(chunks).toString() : undefined,
  });
  res.writeHead(r.status, Object.fromEntries(r.headers));
  res.end(await r.text());
}).listen(port, () => console.error(`fake discord on ${port}`));

process.on('SIGTERM', () => {
  const s = fake.servers.get('g1');
  console.log(JSON.stringify({ joined: [...fake.joined], roles: s.roles, channels: s.channels }));
  process.exit(0);
});
