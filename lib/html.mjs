// A message's HTML from its raw source (postal-mime): the HTML part with its inline images (cid:) as data URLs, made
// safe to show in a sandboxed iframe (no scripts; links open outside it). Null when the message has no HTML part.
import PostalMime from 'postal-mime';

const MAX_INLINE = 4 * 1024 * 1024;

const toBase64 = (content) => (typeof content === 'string' ? Buffer.from(content).toString('base64') : Buffer.from(content).toString('base64'));

/** cid:… references → data: URLs of the attachments they name. */
function inlineImages(html, attachments) {
  const byId = new Map();
  for (const a of attachments || []) {
    const id = (a.contentId || '').replace(/^<|>$/g, '');
    const size = a.content?.byteLength ?? a.content?.length ?? 0;
    if (id && size <= MAX_INLINE) byId.set(id.toLowerCase(), `data:${a.mimeType || 'application/octet-stream'};base64,${toBase64(a.content)}`);
  }
  if (!byId.size) return html;
  return html.replace(/cid:([^"'\s)>]+)/gi, (match, id) => byId.get(decodeURIComponent(id).toLowerCase()) || match);
}

/** Scripts, frames and handlers out; the iframe is sandboxed anyway, this keeps it quiet. */
export function sanitize(html) {
  return html
    .replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/<\/?(iframe|frame|frameset|object|embed)\b[^>]*>/gi, '')
    .replace(/<meta[^>]+http-equiv[^>]*>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, '$1="#"');
}

const BASE = '<base target="_blank"><meta name="color-scheme" content="light">'
  + '<style>html,body{margin:0;padding:12px;background:#fff;color:#111;font:14px -apple-system,BlinkMacSystemFont,sans-serif;'
  + 'overflow-wrap:anywhere}img{max-width:100%;height:auto}table{max-width:100%}</style>';

/** The document for the iframe's srcdoc, or null. */
export async function htmlOf(source) {
  const email = await PostalMime.parse(source);
  if (!email.html) return null;
  const html = sanitize(inlineImages(email.html, email.attachments));
  return /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (head) => `${head}${BASE}`) : `${BASE}${html}`;
}
