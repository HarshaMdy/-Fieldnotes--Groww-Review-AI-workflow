# Fieldnotes — NextLeap Milestone 5

Fieldnotes turns public customer reviews into product insights and an internal weekly note. The Groww example focuses on how people interpret brokerage on buy and sell orders and distinguish it from other charges. The public example displays prepared results. The upload flow analyzes the review text in the file the visitor chooses.

## Run locally

1. Install Node.js and pnpm. In the project folder, run `pnpm install`. To analyze uploads locally, also install Python 3 and copy the needed values from `settings.example.env` into a private `.env.local` file. Then run `pnpm dev`.
2. Visit [Fieldnotes](http://127.0.0.1:3000). Choose **Explore the Groww example** or **Preview your CSV**. On Load, choose all dates or the last 4, 8, or 10 weeks of the dataset and filter to any combination of one through five stars.
3. For uploads, enter a product name and select a CSV up to 4 MB. Include `review_text` or a supported alias such as `review` or `comment`. For dated weekly reporting, include `review_date` in `YYYY-MM-DD` format. A `rating` column with 1–5 stars is optional.
4. Select **Analyze with Groq** after reviewing the matching review count. Only the filtered rows are sent for analysis. The Python process runs independently of the page request and the page shows progress. A valid `GROQ_API_KEY` in the private `.env.local` file is required.
5. Read the results, then choose **Continue to Approve** to request a copy by email. Groww visitors can also open the prepared report from Load without rerunning Groq.

Set `FIELDNOTES_PYTHON` in `.env.local` if your Python executable is installed outside your command search path.

## Approval and email

- **Private coursework approval** lives on `/approve`. Review the Notes entry and Gmail draft, enter the private approval key and click **Approve and run actions**. Import `n8n/approve-groww-report.json`, supply its Header Auth credential (`X-Fieldnotes-Approval`), Google Docs credential and document ID, and Gmail credential. Configure `FIELDNOTES_APPROVAL_KEY` and `FIELDNOTES_N8N_WEBHOOK_URL` in the web app environment. The approval adds the entry to Google Docs and creates an unsent Gmail draft. After the approval key passes validation, Fieldnotes opens a server-side Model Context Protocol (MCP) session and calls the `record_approved_groww_report` tool. The tool forwards the approved report to the private n8n workflow. The MCP session runs inside the app and opens no public MCP endpoint. Run `node --test tests/mcp-approval.test.mjs` to verify the protocol call and outgoing payload against a test receiver. To verify live Google writes, use an active n8n URL and a current private approval key.
- **Visitor email delivery** uses a separate n8n workflow, `n8n/email-visitor-report.json`. It requires a Header Auth credential (`X-Fieldnotes-Email`) and a Gmail credential for sending the explicitly requested report. Configure `FIELDNOTES_EMAIL_TOKEN` and `FIELDNOTES_EMAIL_WEBHOOK_URL`. The recipient comes from the visitor’s email form. No email is requested until a completed report is visible and the visitor submits the form with consent.
- Public delivery needs the configured Python worker. Each completed upload can request one email. The Groww example allows one copy per inbox per day under a shared daily allowance.

## Prepare a deployment

The Next.js app goes to Vercel. Long-running Python jobs run in a separate single-instance service. The process command is `python serve_analysis_worker.py`. Give it `FIELDNOTES_WORKER_BIND=0.0.0.0`, a `PORT`, a private `FIELDNOTES_WORKER_TOKEN`, `GROQ_API_KEY`, and a writable `FIELDNOTES_WORKER_DATA` directory. Use a persistent volume if reports should survive restarts. The worker removes uploaded CSVs after processing. Restrict its URL to authorized application requests and apply a retention policy before using real visitor data. Set `FIELDNOTES_WORKER_URL` and the matching `FIELDNOTES_WORKER_TOKEN` in the Vercel project. Keep all keys in environment settings.

Use the published n8n workflow URLs for Vercel. In **Fieldnotes | Email visitor report**, keep Header Auth enabled, publish the workflow, and use the **Production URL** from **Receive email request**. Its path ends in `/webhook/fieldnotes-email-report`. Fieldnotes rejects the test email URL in production because it only works while n8n is listening manually. Keep the private approval workflow separate. The application site, the separate worker, and the visitor email workflow must all be connected before claiming that the public flow is live.

## Coursework files

- `groww_coursework_2000_reviews.csv` — 2,000 reviews covering all 10 weeks of the collected window, 8 October to 15 December 2026.
- `weekly_product_pulse.md` — prepared internal note for 9–15 December 2026.
- `fee_explainer.json` — official links, checked date, and reusable fee explanation.
- `email_draft.txt` — the draft subject and body used for the separate Gmail test.
- `SOURCES.md` — source list.

The prepared report was generated from the original collection. The built-in filters recompute counts against the 2,000-review sample using saved themes. Groq reached its usage limit during the final summary for that sample, so the app currently uses prepared reporting logic for the built-in path.

## Public repository sample

The included coursework CSV preserves the selected review IDs, dates, and ratings. The release copy was screened for apparent contact details and long identifiers. The original full collection and local environment files are excluded.
