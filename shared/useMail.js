// The Mail panel's data: accounts, the chosen mailbox's messages (what was there last time at once, then Mail's
// fresh answer), and search in Mail. Errors come back as { kind, message } (main.mjs).
import { useCallback, useEffect, useRef, useState } from 'react';
import { useExtension, usePanelEvent, useT } from 'stellar';
import { keyOf } from './format.js';

const REFRESH_EVERY = 120_000;
const PAGE = 40;
const DAYS = 7;
const CALL_TIMEOUT = 240_000;

export function useMail(box) {
  const extension = useExtension();
  const t = useT();
  const tRef = useRef(t);
  tRef.current = t;
  const [accounts, setAccounts] = useState(undefined);
  const [messages, setMessages] = useState(undefined);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [pages, setPages] = useState(1);
  const [results, setResults] = useState(null);
  const [searching, setSearching] = useState(false);
  const boxRef = useRef(box);
  boxRef.current = box;
  const boxKey = JSON.stringify(box);

  // A call that never answers (the extension restarted meanwhile) ends after a while, so nothing waits for ever.
  const call = useCallback(async (method, args) => {
    let timer;
    const late = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(tRef.current('noAnswer'))), CALL_TIMEOUT); });
    const result = await Promise.race([extension.call(method, args), late]).finally(() => clearTimeout(timer));
    if (result?.error) throw Object.assign(new Error(result.error.message), { kind: result.error.kind });
    return result?.data;
  }, [extension]);

  // In the background it refreshes quietly; only a refresh asked for with the button turns it. One at a time.
  const running = useRef(null);
  const refresh = useCallback(async (pageCount = 1, { manual = false } = {}) => {
    const asked = boxRef.current;
    const key = JSON.stringify([asked, pageCount]);
    if (running.current === key) { if (manual) setBusy(true); return; }
    running.current = key;
    if (manual) setBusy(true);
    try {
      const extra = pageCount > 1 ? { days: DAYS * 4 ** (pageCount - 1), limit: PAGE * pageCount } : {};
      const [fresh, list] = await Promise.all([call('accounts'), call('list', { box: asked, ...extra })]);
      setAccounts(fresh);
      if (JSON.stringify(asked) === JSON.stringify(boxRef.current)) setMessages(list);
      setError(null);
    } catch (e) {
      setError({ kind: e.kind || 'failed', message: e.message });
    } finally {
      if (running.current === key) running.current = null;
      setBusy(false);
    }
  }, [call]);

  // A new mailbox: what was there last time at once, then Mail.
  useEffect(() => {
    let current = true;
    setMessages(undefined);
    setResults(null);
    setPages(1);
    extension.call('cached', { box }).then((cached) => {
      if (!current) return;
      if (cached?.accounts) setAccounts((a) => a ?? cached.accounts);
      if (cached?.messages) setMessages(cached.messages);
    });
    refresh();
    return () => { current = false; };
  }, [boxKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const timer = setInterval(() => { if (!document.hidden) refresh(); }, REFRESH_EVERY);
    return () => clearInterval(timer);
  }, [refresh]);
  usePanelEvent('show', () => refresh());

  const more = () => { const next = pages + 1; setPages(next); refresh(next); };

  const search = async (query) => {
    if (!query.trim()) { setResults(null); return; }
    setSearching(true);
    try {
      setResults({ query, messages: await call('search', { box: boxRef.current, query }) });
    } catch (e) {
      setError({ kind: e.kind || 'failed', message: e.message });
    } finally {
      setSearching(false);
    }
  };

  const markRead = (message) => {
    const update = (list) => list?.map((m) => (keyOf(m) === keyOf(message) ? { ...m, read: true } : m));
    setMessages(update);
    setResults((r) => (r ? { ...r, messages: update(r.messages) } : r));
  };

  const act = (method, args) => call(method, args).catch((e) => setError({ kind: e.kind || 'failed', message: e.message }));

  return {
    accounts, messages, error, busy, results, searching,
    refresh: () => refresh(pages, { manual: true }), more, search, markRead,
    clearResults: () => setResults(null),
    compose: () => act('compose'),
    openSettings: () => act('openSettings'),
  };
}
