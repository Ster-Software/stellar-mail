// The bar above the list: which mailbox, refresh, a new message, and search (typing filters the list, Enter searches
// in Mail).
import { useT } from 'stellar';
import { DragArea, Icon, IconButton, Input } from 'stellar/ui';
import { BoxMenu } from './BoxMenu.jsx';

export function Toolbar({ mail, box, setBox, query, setQuery }) {
  const t = useT();
  const submit = (e) => { e.preventDefault(); mail.search(query); };
  return (
    <DragArea className="flex flex-col gap-2 border-b border-border px-2 pt-2 pb-2">
      <div className="flex items-center gap-1">
        <div className="min-w-0 flex-1">
          <BoxMenu accounts={mail.accounts} box={box} onChange={setBox} />
        </div>
        <IconButton icon="RotateCw" size="sm" title={t('refresh')} tooltip={false} onClick={mail.refresh}
          className={mail.busy ? '[&_svg]:animate-spin' : ''} />
        <IconButton icon="Pencil" size="sm" title={t('newMessage')} tooltip={false} onClick={mail.compose} />
      </div>
      <form onSubmit={submit} className="relative">
        <Icon name={mail.searching ? 'LoaderCircle' : 'Search'} size={14}
          className={`pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-muted-foreground ${mail.searching ? 'animate-spin' : ''}`} />
        <Input size="sm" className="pl-8" type="search" placeholder={t('search')} aria-label={t('search')} title={t('searchMail')}
          value={query} onChange={(e) => { setQuery(e.target.value); if (!e.target.value) mail.clearResults(); }} />
      </form>
    </DragArea>
  );
}

/** What the list shows: Mail's search results for the query, else the mailbox filtered by what is typed. */
export function shownMessages(mail, query, matches) {
  const inMail = Boolean(mail.results && mail.results.query === query);
  const source = inMail ? mail.results.messages : mail.messages || [];
  return { inMail, messages: inMail ? source : source.filter((m) => matches(m, query)) };
}
