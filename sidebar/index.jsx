// The Mail sidebar: a mailbox's messages from Apple Mail and search; a click opens the message in the Mail panel.
import { useState } from 'react';
import { useExtension, useExtensionStorage, useT } from 'stellar';
import { Empty } from 'stellar/ui';
import { keyOf, matches } from '../shared/format.js';
import { MessageList } from '../shared/MessageList.jsx';
import { Problem } from '../shared/Problem.jsx';
import { Toolbar, shownMessages } from '../shared/Toolbar.jsx';
import { useMail } from '../shared/useMail.js';

export default function MailSidebar() {
  const t = useT();
  const extension = useExtension();
  const [shown, setShown] = useState(null);
  const [box, setBox] = useExtensionStorage('box', null);
  const [query, setQuery] = useState('');
  const mail = useMail(box);
  const loaded = mail.messages !== undefined;

  if (!loaded && mail.error) return <Problem error={mail.error} onRetry={mail.refresh} onOpenSettings={mail.openSettings} />;
  if (mail.accounts && !mail.accounts.accounts.length) return <Empty>{t('noAccounts')}</Empty>;

  const { inMail, messages } = shownMessages(mail, query, matches);
  // The message opens in the Mail panel (opened when needed); the row stays marked here.
  const open = (message) => {
    mail.markRead(message);
    setShown(keyOf(message));
    extension.call('show', { message: { ...message, read: true } });
  };

  return (
    <div data-panel-sections="" className="flex h-full min-h-0 flex-col">
      <Toolbar mail={mail} box={box} setBox={setBox} query={query} setQuery={setQuery} />
      {mail.error && loaded && <div className="border-b border-border px-3 py-2 text-[12px] text-destructive [overflow-wrap:anywhere]">{mail.error.message}</div>}
      {loaded && (
        <div className="min-h-0 flex-1 overflow-auto">
          <MessageList messages={messages} selectedKey={shown} onSelect={open} emptyText={query ? t('noResults') : t('empty')}
            onMore={!query && !inMail && mail.messages?.length >= 40 ? mail.more : null} />
        </div>
      )}
    </div>
  );
}
