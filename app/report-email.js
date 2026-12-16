import 'server-only';

const escape = (text) => String(text).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

export function emailSettings() {
  const secret = process.env.FIELDNOTES_EMAIL_TOKEN?.trim();
  const expectedPath = process.env.NODE_ENV === 'production'
    ? /^\/webhook\/fieldnotes-email-report\/?$/
    : /^\/webhook(?:-test)?\/fieldnotes-email-report\/?$/;
  try {
    const url = new URL(process.env.FIELDNOTES_EMAIL_WEBHOOK_URL);
    if (!secret || secret.length < 24 || url.protocol !== 'https:' || url.username || url.password || url.search || url.hash
        || !expectedPath.test(url.pathname)) return null;
    return { url, secret };
  } catch {
    return null;
  }
}

export function formatReportEmail({ name, email, title, pulse, insights, fee, scope, average, quotes = [] }) {
  const list = (items, tag = 'ul') => `<${tag} style="padding-left:22px;margin:8px 0 14px">${items.map((item) => `<li style="margin-bottom:6px">${escape(item)}</li>`).join('')}</${tag}>`;
  const section = (label, body) => `<div style="margin-top:16px;padding:16px 18px;background:#fffefa;border:1px solid #d9e1d8;border-radius:10px"><h2 style="font-size:18px;margin:0 0 9px">${escape(label)}</h2>${body}</div>`;
  const lines = pulse.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const actionsIndex = lines.indexOf('Three product actions');
  const actions = actionsIndex >= 0 ? lines.slice(actionsIndex + 1).map((line) => line.replace(/^\d+\.\s*/, '')) : [];
  const observation = lines[lines.indexOf('Key observation') + 1];
  const sections = [
    `<div style="padding:22px;background:#192d2c;color:#ffffff;border-radius:12px"><div style="font-size:12px;letter-spacing:.1em;color:#d9eac9">FIELDNOTES</div><h1 style="font-size:24px;line-height:1.2;margin:8px 0">${escape(title)}</h1>${scope ? `<p style="margin:0;color:#edf4e7">${escape(scope)}</p>` : ''}${average ? `<p style="margin:6px 0 0">Latest week average: <strong>${escape(average)} / 5</strong></p>` : ''}</div>`,
    `<p>Hello ${escape(name)}, here’s your review report.</p>`,
    section('Review insights', list(insights)),
    section('Product pulse', actions.length ? `<p>${escape(observation)}</p><h3>Three product actions</h3>${list(actions, 'ol')}` : `<div style="white-space:pre-wrap">${escape(pulse)}</div>`),
  ];
  if (quotes.length) sections.push(section('Voices of users', list(quotes.map((quote) => `“${quote}”`))));
  const sources = fee.sources?.length ? `<p>${fee.sources.map((link) => `<a href="${escape(link.url)}">${escape(link.label)}</a>`).join(' · ')}</p>` : '';
  const checked = fee.lastChecked ? `<p>Last checked: ${escape(fee.lastChecked)}</p>` : '';
  sections.push(section('Fee clarification', list(fee.bullets) + sources + checked));
  return { email, subject: `${title.replace(/[\r\n]/g, ' ')} | Fieldnotes`, html: `<div style="font-family:Arial,sans-serif;line-height:1.55;color:#192d2c;background:#f6f7f0;padding:18px;max-width:620px;margin:auto">${sections.join('')}</div>` };
}
