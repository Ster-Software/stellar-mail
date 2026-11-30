// The list of messages: sender, date, subject, and a dot while unread.
import { useT } from 'stellar';
import { Button, Empty, Icon } from 'stellar/ui';
import { keyOf, shortDate } from './format.js';

function Row({ message, selected, onSelect }) {
  const t = useT();
  const unread = !message.read;
  return (
    <button type="button" onClick={() => onSelect(message)} aria-current={selected || undefined}
      className={`flex w-full cursor-pointer items-start gap-2 rounded-md border-0 px-2 py-2 text-left ${selected ? 'bg-accent' : 'bg-transparent hover:bg-accent/60'}`}>
      <span className="mt-[7px] flex w-2 shrink-0 justify-center">
        {unread && <span className="size-2 rounded-full bg-primary" aria-label={t('unread')} />}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-baseline gap-2">
          <span className={`min-w-0 flex-1 truncate ${unread ? 'font-semibold text-foreground' : 'text-foreground'}`}>
            {message.from?.name || message.from?.address}
          </span>
          {message.flagged && <Icon name="StarFilled" size={12} className="shrink-0 self-center text-warning" aria-label={t('flagged')} />}
          <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{shortDate(message.date)}</span>
        </span>
        <span className={`truncate text-[12.5px] ${unread ? 'text-foreground' : 'text-muted-foreground'}`}>
          {message.subject || t('noSubject')}
        </span>
      </span>
    </button>
  );
}

export function MessageList({ messages, selectedKey, onSelect, emptyText, onMore }) {
  const t = useT();
  if (!messages.length) return <Empty>{emptyText}</Empty>;
  return (
    <div className="flex flex-col gap-px p-1" role="list">
      {messages.map((m) => (
        <div role="listitem" key={keyOf(m)}>
          <Row message={m} selected={keyOf(m) === selectedKey} onSelect={onSelect} />
        </div>
      ))}
      {onMore && <div className="flex justify-center py-2"><Button size="sm" variant="ghost" onClick={onMore}>{t('more')}</Button></div>}
    </div>
  );
}
