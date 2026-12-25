import { expect, test } from '@jest/globals';
import request from 'supertest';
import { app } from '../server.js';

test('GET /metrics exposes HTTP duration, count, and status metrics', async () => {
  const missingResponse = await request(app).get('/__metrics_test_missing_route__');
  expect(missingResponse.status).toBe(404);

  const metricsResponse = await request(app).get('/metrics');
  expect(metricsResponse.status).toBe(200);
  expect(metricsResponse.headers['content-type']).toMatch(/text\/plain/);
  expect(metricsResponse.text).toMatch(/http_request_duration_seconds_(?:bucket|count)/);
  expect(metricsResponse.text).toMatch(/status_code="404"/);
  expect(metricsResponse.text).not.toContain('__metrics_test_missing_route__');
});

test('scraping /metrics does not add a request to the HTTP metrics', async () => {
  const firstScrape = await request(app).get('/metrics');
  const secondScrape = await request(app).get('/metrics?source=prometheus');
  const countLine = (body) => body
    .split('\n')
    .find((line) => line.startsWith('http_request_duration_seconds_count{') && line.includes('status_code="404"'));

  expect(countLine(firstScrape.text)).toBeDefined();
  expect(countLine(secondScrape.text)).toBe(countLine(firstScrape.text));
});
