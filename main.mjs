// The Mail extension's main code: what the panel asks (accounts, a mailbox's messages, one message, search, open in
// Mail, reply) and the unread count on its icon. Mail answers slowly, so the last lists are kept in storage and the
// panel shows them at once while it asks Mail again.
import { activityBar, commands, panels, sidebar, storage } from 'stellar/extension';
import * as mail from './lib/mail.mjs';

const PANEL = 'mail';
const boxKey = (box) => (box?.account ? `${box.account}/${box.mailbox || 'INBOX'}` : 'inbox');
const cacheKey = (box) => `cache:${boxKey(box)}`;

/** A handler's answer for the panel: { data } or { error: { kind, message } } (an error kind the panel can show). */
const answer = (fn) => async (args) => {
  try {
    return { data: await fn(args || {}) };
  } catch (error) {
    return { error: { kind: error.kind || 'failed', message: error.message } };
  }
};

async function refreshAccounts() {
  const result = await mail.accounts();
  await storage.set('accounts', result);
  await activityBar.update({ state: { unread: result.unread } });
  return result;
}

async function refreshList({ box, days, limit }) {
  const messages = await mail.list(box, { days, limit });
  if (!days && !limit) await storage.set(cacheKey(box), messages);
  return messages;
}

// The message the sidebar asked the panel to show, until the panel takes it (it may still be starting).
let toShow = null;

/** What the panel and the sidebar ask. */
const handlers = {
  // From the sidebar: open the panel with this message.
  show: async ({ message }) => {
    toShow = message;
    await panels.open(PANEL);
    panels.emit(PANEL, 'show', {});
    return true;
  },
  // From the panel, when it starts or hears 'show'.
  takeShown: async () => { const message = toShow; toShow = null; return message; },
  // What was there last time, at once (null the first time).
  cached: async ({ box }) => ({ accounts: (await storage.get('accounts')) || null, messages: (await storage.get(cacheKey(box))) || null }),
  accounts: answer(refreshAccounts),
  list: answer(refreshList),
  search: answer(({ box, query }) => mail.search(box, query)),
  read: answer(({ ref }) => mail.read(ref, { markRead: true })),
  html: answer(({ ref }) => mail.html(ref)),
  open: answer(({ messageId }) => mail.openInMail(messageId)),
  reply: answer(({ ref, all }) => mail.replyInMail(ref, { all })),
  compose: answer(() => mail.compose({})),
  openSettings: answer(() => mail.openAutomationSettings()),
};

export async function activate(context) {
  context.subscriptions.push(
    commands.register('mail.open', () => sidebar.show()),
    panels.handle(PANEL, handlers),
    sidebar.handle(handlers),
  );
  const saved = await storage.get('accounts');
  if (saved) await activityBar.update({ state: { unread: saved.unread } });
}


export async function deactivate() {}
