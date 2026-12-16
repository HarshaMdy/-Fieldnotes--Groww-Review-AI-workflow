import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';

const toolName = 'record_approved_groww_report';
const statusSchema = z.enum(['completed', 'webhookUnavailable', 'notesFailed', 'draftFailed', 'unknown']);
const reportSchema = {
  notesEntry: z.object({
    date: z.string(),
    top_themes: z.array(z.object({ name: z.string(), mentions: z.number() })),
    weekly_pulse: z.string(),
    identified_fee_issue: z.object({ fee: z.string(), question: z.string(), last_checked: z.string() }),
    explanation_bullets: z.array(z.string()),
    source_links: z.array(z.string()),
  }),
  emailDraft: z.object({ subject: z.string(), body: z.string() }),
};

async function runActions(config, { notesEntry, emailDraft }) {
  const notesText = `\n\nFieldnotes | Groww weekly notes\n${JSON.stringify(notesEntry, null, 2)}\n`;
  const response = await fetch(config.url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Fieldnotes-Approval': config.key },
    body: JSON.stringify({ notesEntry, notesText, emailDraft }),
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(15_000),
  });
  if ([401, 403, 404].includes(response.status)) return 'webhookUnavailable';

  const result = await response.json();
  if (response.ok && result.status === 'completed') return 'completed';
  if (!response.ok && ['notesFailed', 'draftFailed'].includes(result.status)) return result.status;
  return 'unknown';
}

export async function callApprovedReportTool(config, report) {
  const server = new McpServer({ name: 'fieldnotes-internal-tools', version: '1.0.0' });
  server.registerTool(toolName, {
    description: 'Append the approved Groww report to weekly Google Docs notes and create an unsent Gmail draft.',
    inputSchema: reportSchema,
    outputSchema: { status: statusSchema },
  }, async (input) => {
    let status = 'unknown';
    try {
      status = await runActions(config, input);
    } catch {
      // The webhook may have accepted the write before the response was interrupted.
    }
    return { content: [{ type: 'text', text: status }], structuredContent: { status } };
  });

  // Each authenticated approval gets a private MCP session without a public tool endpoint.
  const client = new Client({ name: 'fieldnotes-approval', version: '1.0.0' });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  try {
    await server.connect(serverTransport);
    await client.connect(clientTransport);
    const result = await client.callTool({ name: toolName, arguments: report });
    return statusSchema.parse(result.structuredContent?.status);
  } finally {
    await Promise.allSettled([client.close(), server.close()]);
  }
}
