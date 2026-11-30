import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createPredictionServer } from './server.mjs';

const pages = [
  { title: 'Recent issue', hostname: 'issues.example.com', open: false, hoursAgo: 1, visits: 6, url: 'https://issues.example.com/private?q=secret' },
  { title: 'Project board', hostname: 'issues.example.com', open: true },
];

test('the local API only forwards selected browsing signals and returns grounded cards', async t => {
  const localFetch = globalThis.fetch;
  const modelFetch = t.mock.method(globalThis, 'fetch', async (url, request) => {
    assert.equal(url, 'https://openrouter.ai/api/v1/chat/completions');
    assert.equal(request.headers.Authorization, 'Bearer test-key');
    const payload = JSON.parse(request.body);
    assert.equal(payload.model, 'openrouter/free');
    assert.equal(payload.provider.data_collection, 'deny');
    const input = JSON.parse(payload.messages[1].content);
    assert.deepEqual(input, [
      { index: 0, title: 'Recent issue', hostname: 'issues.example.com', open: false, hoursAgo: 1, visits: 6 },
      { index: 1, title: 'Project board', hostname: 'issues.example.com', open: true },
    ]);
    return Response.json({ choices: [{ message: { content: JSON.stringify({ cards: [
      { index: 1, reason: 'Resume the open project board.', url: 'https://other.example.com' },
      { index: 1, reason: 'Duplicate' },
      { index: 99, reason: 'Unknown page' },
      { index: 0, reason: 'Return to a frequently visited issue.' },
    ] }) } }] });
  });

  const server = createPredictionServer('test-key').listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const endpoint = `http://127.0.0.1:${server.address().port}/predict`;
  const post = (body, headers = {}) => localFetch(endpoint, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body),
  });

  assert.equal((await post({ pages }, { Origin: 'https://example.com' })).status, 403);
  assert.equal((await post({ pages: [{ title: 'Bad input' }] })).status, 400);
  assert.equal((await post({ pages, padding: 'x'.repeat(32768) })).status, 413);
  assert.deepEqual(await (await post({ pages: [] })).json(), { cards: [] });
  assert.equal(modelFetch.mock.callCount(), 0);

  const response = await post({ pages }, { Origin: `chrome-extension://${'a'.repeat(32)}` });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { cards: [
    { index: 1, reason: 'Resume the open project board.' },
    { index: 0, reason: 'Return to a frequently visited issue.' },
  ] });
  assert.equal(modelFetch.mock.callCount(), 1);

  modelFetch.mock.mockImplementationOnce(async () => new Response(null, { status: 429 }));
  modelFetch.mock.mockImplementation(async () => Response.json({ choices: [] }));
  assert.equal((await post({ pages })).status, 429);
  assert.equal((await post({ pages })).status, 502);
});
