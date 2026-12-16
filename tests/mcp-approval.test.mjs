import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import test from 'node:test';
import { callApprovedReportTool } from '../app/mcp-approval.mjs';

test('MCP forwards the approved Notes entry and unsent draft to the workflow', async (t) => {
  const calls = [];
  let statusCode = 200;
  let status = 'completed';
  const webhook = createServer(async (request, response) => {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    calls.push({ method: request.method, approval: request.headers['x-fieldnotes-approval'], data: JSON.parse(Buffer.concat(chunks)) });
    response.writeHead(statusCode, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify({ status }));
  }).listen(0, '127.0.0.1');
  t.after(() => webhook.close());
  await once(webhook, 'listening');

  const config = { key: 'fixture-only', url: `http://127.0.0.1:${webhook.address().port}` };
  const report = {
    notesEntry: {
      date: '2026-12-16',
      top_themes: [{ name: 'Fees', mentions: 3 }],
      weekly_pulse: 'Questions about order charges are recurring.',
      identified_fee_issue: { fee: 'Brokerage', question: 'Which orders incur a fee?', last_checked: '2026-12-16' },
      explanation_bullets: ['Check the order’s list of charges.'],
      source_links: ['https://groww.in/pricing'],
    },
    emailDraft: { subject: 'Weekly product pulse', body: 'Reusable support explanation' },
  };

  assert.equal(await callApprovedReportTool(config, report), 'completed');
  assert.equal(calls.length, 1);
  const [{ method, approval, data }] = calls;
  assert.equal(method, 'POST');
  assert.equal(approval, config.key);
  assert.deepEqual(data.notesEntry, report.notesEntry);
  assert.match(data.notesText, /Which orders incur a fee\?/);
  assert.deepEqual(data.emailDraft, report.emailDraft);

  statusCode = 502;
  status = 'draftFailed';
  assert.equal(await callApprovedReportTool(config, report), 'draftFailed');
  assert.equal(calls.length, 2);
});
