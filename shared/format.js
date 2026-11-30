// Small helpers for the Mail panel: dates as Mail shows them, a message's key, and the mailbox choices.

const sameDay = (a, b) => a.toDateString() === b.toDateString();

/** Today: the time; this year: day and month; before: the date. */
export function shortDate(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  const now = new Date();
  if (sameDay(date, now)) return date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  if (date.getFullYear() === now.getFullYear()) return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

export const longDate = (iso) => (iso ? new Date(iso).toLocaleString(undefined, { dateStyle: 'full', timeStyle: 'short' }) : '');

export const keyOf = (m) => `${m.account}\u0000${m.mailbox}\u0000${m.id}`;
export const refOf = (m) => ({ id: m.id, account: m.account, mailbox: m.mailbox });

export const INBOX = 'inbox';
export const boxValue = (box) => (box?.account ? `${box.account}\u0000${box.mailbox}` : INBOX);
/** Whether a message matches what is typed in the search field (subject, sender's name or address). */
export function matches(message, query) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [message.subject, message.from?.name, message.from?.address].some((v) => v?.toLowerCase().includes(q));
}
