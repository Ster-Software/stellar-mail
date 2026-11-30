// Turning what the AppleScripts answer (lib/scripts.mjs) into data, and the bits of mail logic that need no Mail:
// addresses, reply subjects, quoting, and which error macOS gave. Pure functions, tested in test/parse.test.mjs.

export const RS = '\x1e';
export const US = '\x1f';
export const GS = '\x1d';

const split = (text, sep) => (text ? text.split(sep) : []);

/** "2026-11-27T14:03:31" (Mail's local time, no zone) → ISO in UTC, or null. */
export function localToIso(text) {
  if (!text) return null;
  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** "Name <a@b.c>" → { name, address }; a bare address gives the address as both. */
export function parsePerson(text) {
  const value = (text || '').trim();
  const match = /^(.*?)\s*<([^>]+)>$/.exec(value);
  if (!match) return { name: value, address: value };
  const name = match[1].replace(/^"(.*)"$/, '$1').trim();
  return { name: name || match[2], address: match[2].trim() };
}

/** One message row (rowOf in scripts.mjs). */
export function parseRow(text) {
  const [id, subject, sender, read, date, flagged, account, mailbox] = text.split(US);
  return {
    id: Number(id),
    subject: subject || '',
    from: parsePerson(sender),
    read: read === 'true',
    flagged: flagged === 'true',
    date: localToIso(date),
    account,
    mailbox,
  };
}

/** A list or search answer → messages, newest first. */
export function parseRows(text) {
  return split(text.trim(), RS).filter(Boolean).map(parseRow)
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}

/** The READ answer. The body is everything after the fifth RS (it may hold any character itself). */
export function parseMessage(text) {
  const parts = text.split(RS);
  const [row, to, cc, messageId, addresses] = parts;
  return {
    ...parseRow(row),
    to: split(to, GS).map(parsePerson),
    cc: split(cc, GS).map(parsePerson),
    messageId: messageId || null,
    accountAddresses: split(addresses, GS),
    body: parts.slice(5).join(RS).replace(/\r\n?/g, '\n').replace(/\uFFFC/g, '').replace(/\n{3,}/g, '\n\n').trim(),
  };
}

/** The ACCOUNTS answer → { unread, accounts: [{ name, enabled, addresses, mailboxes: [{ name, unread }] }] }. */
export function parseAccounts(text) {
  const [unread, ...records] = split(text.trim(), RS);
  const accounts = records.map((record) => {
    const [name, enabled, addresses, boxes] = record.split(US);
    const pairs = split(boxes, GS);
    const mailboxes = [];
    for (let i = 0; i + 1 < pairs.length; i += 2) mailboxes.push({ name: pairs[i], unread: Number(pairs[i + 1]) || 0 });
    return { name, enabled: enabled === 'true', addresses: split(addresses, GS), mailboxes };
  });
  return { unread: Number(unread) || 0, accounts };
}

/** The INBOXES answer → [{ account, mailbox }]. */
export function parseInboxes(text) {
  return split(text.trim(), RS).map((record) => {
    const [account, mailbox] = record.split(US);
    return { account, mailbox };
  });
}

/** "Re: " in front, once (also over "RE:", "Antw:" and "AW:"). */
export function replySubject(subject) {
  const text = (subject || '').trim();
  return /^(re|antw|aw|sv):/i.test(text) ? text : `Re: ${text}`;
}

/** The original as a plain-text quote under a reply. */
export function quote(message) {
  const when = message.date ? new Date(message.date).toLocaleString('nl-NL', { dateStyle: 'medium', timeStyle: 'short' }) : '';
  const who = message.from?.name && message.from.name !== message.from.address
    ? `${message.from.name} <${message.from.address}>` : message.from?.address || '';
  const lines = (message.body || '').split('\n').map((line) => `> ${line}`).join('\n');
  return `${when ? `${when}, ` : ''}${who}:\n\n${lines}`;
}

/** Whom a reply goes to: the sender, and with all also the others who got it (not the account itself). */
export function replyRecipients(message, all) {
  const own = new Set((message.accountAddresses || []).map((a) => a.toLowerCase()));
  const to = [message.from.address];
  if (!all) return { to, cc: [] };
  const others = [...message.to, ...message.cc].map((p) => p.address)
    .filter((a) => a && !own.has(a.toLowerCase()) && a.toLowerCase() !== message.from.address.toLowerCase());
  return { to, cc: [...new Set(others)] };
}

/** The account address a reply is sent from: the one the original was sent to, else the account's first. */
export function replySender(message) {
  const got = new Set([...message.to, ...message.cc].map((p) => p.address.toLowerCase()));
  return message.accountAddresses.find((a) => got.has(a.toLowerCase())) || message.accountAddresses[0] || '';
}

/** What osascript's error output means: 'permission' (Automation not allowed), 'notFound' (no such message or
    mailbox), 'timeout', or 'failed'. */
export function errorKind(stderr) {
  const text = stderr || '';
  if (/-1743|Not authori[sz]ed|niet gemachtigd/i.test(text)) return 'permission';
  if (/-1719|-1728|Can.t get|Kan .* niet/i.test(text)) return 'notFound';
  if (/-1712|timed out|time-out/i.test(text)) return 'timeout';
  return 'failed';
}
