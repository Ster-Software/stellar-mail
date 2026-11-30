// The Mail panel: the message picked in the Mail sidebar, with its HTML (or plain text), Reply and Open in Mail. The
// sidebar sends it through main.mjs (show / takeShown); clicking another message there swaps it here.
import { useEffect, useRef, useState } from 'react';
import { useExtension, useT } from 'stellar';
import { Empty } from 'stellar/ui';
import { refOf } from '../../shared/format.js';
import { Problem } from '../../shared/Problem.jsx';
import { Reader } from '../../shared/Reader.jsx';

/** The message to show and its content: `message` (full, null until read), `html` (undefined until there). */
function useShownMessage(extension) {
  const [shown, setShown] = useState(null);
  const [error, setError] = useState(null);
  const current = useRef(null);

  const load = (row) => {
    const key = JSON.stringify(refOf(row));
    current.current = key;
    setError(null);
    setShown({ row, message: null, html: undefined });
    const mine = (fn) => (value) => { if (current.current === key) fn(value); };
    extension.call('read', { ref: refOf(row) }).then(mine((r) => (r?.error ? setError(r.error) : setShown((s) => ({ ...s, message: r.data })))),
      mine((e) => setError({ kind: 'failed', message: e.message })));
    extension.call('html', { ref: refOf(row) }).then(mine((r) => setShown((s) => ({ ...s, html: r?.data ?? null }))),
      mine(() => setShown((s) => ({ ...s, html: null }))));
  };

  useEffect(() => {
    const take = () => extension.call('takeShown').then((row) => { if (row) load(row); });
    take();
    return extension.on('show', take);
  }, [extension]); // eslint-disable-line react-hooks/exhaustive-deps

  return { shown, error, retry: () => shown && load(shown.row) };
}

export default function MailPanel() {
  const t = useT();
  const extension = useExtension();
  const { shown, error, retry } = useShownMessage(extension);
  const act = (method, args) => extension.call(method, args);

  if (error) return <Problem error={error} onRetry={retry} onOpenSettings={() => act('openSettings')} />;
  if (!shown) return <Empty className="h-full">{t('pick')}</Empty>;
  if (!shown.message) return null;
  const ref = refOf(shown.message);
  return (
    <div data-panel-sections="" className="flex h-full min-h-0 flex-col">
      <Reader footer message={shown.message} html={shown.html}
        onReply={(all) => act('reply', { ref, all })}
        onOpen={() => act('open', { messageId: shown.message.messageId })} />
    </div>
  );
}
