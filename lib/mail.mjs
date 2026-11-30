// Apple Mail through osascript: accounts and mailboxes, recent messages, search, one message, and drafts that open in
// Mail. Nothing here sends or deletes mail. The scripts are in scripts.mjs, the parsing in parse.mjs.
import { execFile, spawn } from 'node:child_process';
import * as scripts from './scripts.mjs';
import { htmlOf } from './html.mjs';
import {
  GS, RS, errorKind, parseInboxes, parseAccounts, parseMessage, parseRows, quote, replyRecipients, replySender, replySubject,
} from './parse.mjs';

const LIMIT = 40;
const DAYS = 7;
const TIMEOUT = 180_000;
const MAX_LIMIT = 200;

export class MailError extends Error {
  constructor(kind, message) {
    super(message);
    this.kind = kind;
  }
}

/** Runs an AppleScript with argv; resolves with its text, or rejects with a MailError. */
export function runScript(source, args = [], { timeout = TIMEOUT } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn('osascript', ['-', ...args.map(String)], { stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    const timer = setTimeout(() => { child.kill(); reject(new MailError('timeout', 'Mail antwoordde niet op tijd.')); }, timeout);
    child.stdout.setEncoding('utf8').on('data', (d) => { out += d; });
    child.stderr.setEncoding('utf8').on('data', (d) => { err += d; });
    child.on('error', (error) => { clearTimeout(timer); reject(new MailError('failed', error.message)); });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0) resolve(out.replace(/\n$/, ''));
      else reject(new MailError(errorKind(err), err.trim().replace(/^\d+:\d+: execution error: /, '') || `osascript ${code}`));
    });
    child.stdin.end(source);
  });
}

const clamp = (n, fallback) => Math.min(Math.max(Math.round(Number(n) || fallback), 1), MAX_LIMIT);


export async function accounts() {
  return parseAccounts(await runScript(scripts.ACCOUNTS));
}

/** The inbox of each account: [{ account, mailbox }]. */
export async function inboxes() {
  const text = await runScript(scripts.INBOXES);
  return parseInboxes(text);
}

/** Runs a mailbox script for one mailbox, or for each inbox side by side (Mail answers several scripts at once far
    faster than one script that walks all inboxes), and merges the rows, newest first. */
async function perBox(box, source, extra, limit) {
  const boxes = box?.account ? [{ account: box.account, mailbox: box.mailbox || 'INBOX' }] : await inboxes();
  const lists = await Promise.all(boxes.map((b) => runScript(source, [b.account, b.mailbox, ...extra])));
  return parseRows(lists.join(RS)).slice(0, limit);
}

/** Recent messages of a mailbox (all inboxes without one), newest first. */
export async function list(box, { limit = LIMIT, days = DAYS, unreadOnly = false } = {}) {
  const n = clamp(limit, LIMIT);
  const rows = await perBox(box, scripts.LIST, [n, clamp(days, DAYS)], MAX_LIMIT);
  return (unreadOnly ? rows.filter((m) => !m.read) : rows).slice(0, n);
}

/** Messages whose subject or sender contains the query, newest first. */
export async function search(box, query, { limit = LIMIT } = {}) {
  const text = String(query || '').trim();
  if (!text) return list(box, { limit });
  const n = clamp(limit, LIMIT);
  return perBox(box, scripts.SEARCH, [text, n], n);
}

/** One message with its plain text. `ref`: { id, account, mailbox } as a list gives them. */
export async function read(ref, { markRead = false } = {}) {
  if (!ref?.account || !ref?.mailbox || !Number.isInteger(Number(ref.id))) {
    throw new MailError('notFound', 'Een mail heeft id, account en mailbox nodig, zoals de lijst ze geeft.');
  }
  return parseMessage(await runScript(scripts.READ, [ref.account, ref.mailbox, ref.id, markRead]));
}

/** The message's HTML, ready for a sandboxed iframe (null without an HTML part). */
export async function html(ref) {
  return htmlOf(await runScript(scripts.SOURCE, [ref.account, ref.mailbox, ref.id]));
}

/** Shows the message in Mail (by its Message-ID). */
export function openInMail(messageId) {
  if (!messageId) throw new MailError('notFound', 'Deze mail heeft geen Message-ID.');
  const url = `message://${encodeURIComponent(`<${messageId.replace(/^<|>$/g, '')}>`)}`;
  return new Promise((resolve, reject) => {
    execFile('open', [url], (error) => (error ? reject(new MailError('failed', error.message)) : resolve(true)));
  });
}

/** Mail's own reply window (with quote and threading), empty: the user writes and sends it. */
export async function replyInMail(ref, { all = false } = {}) {
  await runScript(scripts.REPLY_WINDOW, [ref.account, ref.mailbox, ref.id, all]);
  return true;
}

const addressList = (value) => (Array.isArray(value) ? value : String(value || '').split(/[,;]/))
  .map((a) => String(a).trim()).filter(Boolean);

/** A new message in its own Mail window, never sent. */
export async function compose({ to, cc, bcc, subject = '', body = '', from = '' }) {
  await runScript(scripts.COMPOSE, [subject, body, from,
    addressList(to).join(GS), addressList(cc).join(GS), addressList(bcc).join(GS)]);
  return { to: addressList(to), cc: addressList(cc), bcc: addressList(bcc), subject };
}

/** A reply with text of its own, as a new message with "Re:" and the original quoted under it (Mail can't take
    text into its own reply window). Without a body it is Mail's own reply. */
export async function draftReply(ref, { body = '', all = false, cc = [] } = {}) {
  if (!body.trim()) {
    await replyInMail(ref, { all });
    return { reply: true, native: true };
  }
  const original = await read(ref);
  const recipients = replyRecipients(original, all);
  const draft = await compose({
    to: recipients.to,
    cc: [...recipients.cc, ...addressList(cc)],
    subject: replySubject(original.subject),
    body: `${body.trimEnd()}\n\n${quote(original)}`,
    from: replySender(original),
  });
  return { reply: true, ...draft };
}

/** System Settings at Privacy & Security → Automation, where Stellar Studio gets to control Mail. */
export function openAutomationSettings() {
  return new Promise((resolve, reject) => {
    execFile('open', ['x-apple.systempreferences:com.apple.preference.security?Privacy_Automation'],
      (error) => (error ? reject(new MailError('failed', error.message)) : resolve(true)));
  });
}
