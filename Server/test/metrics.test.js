import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createServer } from 'node:http';
import { app } from '../server.js';

let server;
let baseUrl;

before(async () => {
  server = createServer(app);
  server.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  });
});

test('GET /metrics exposes HTTP duration, count, and status metrics', async () => {
  const missingResponse = await fetch(`${baseUrl}/__metrics_test_missing_route__`);
  assert.equal(missingResponse.status, 404);

  const metricsResponse = await fetch(`${baseUrl}/metrics`);
  assert.equal(metricsResponse.status, 200);
  assert.match(metricsResponse.headers.get('content-type'), /text\/plain/);

  const metrics = await metricsResponse.text();
  assert.match(metrics, /http_request_duration_seconds_(?:bucket|count)/);
  assert.match(metrics, /status_code="404"/);
  assert.doesNotMatch(metrics, /__metrics_test_missing_route__/);
});

test('scraping /metrics does not add a request to the HTTP metrics', async () => {
  const firstScrape = await (await fetch(`${baseUrl}/metrics`)).text();
  const secondScrape = await (await fetch(`${baseUrl}/metrics?source=prometheus`)).text();
  const countLine = (body) => body
    .split('\n')
    .find((line) => line.startsWith('http_request_duration_seconds_count{') && line.includes('status_code="404"'));

  assert.ok(countLine(firstScrape), 'expected a recorded 404 request count');
  assert.equal(countLine(secondScrape), countLine(firstScrape));
});
