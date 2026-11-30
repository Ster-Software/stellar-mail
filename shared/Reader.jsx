// One message: its header (sender, recipients, date), Reply and Open in Mail, and its text.
import { useT } from 'stellar';
import { Button, IconButton, Menu } from 'stellar/ui';
import { longDate } from './format.js';

const person = (p) => (p.name && p.name !== p.address ? p.name : p.address);
const people = (list) => list.map(person).join(', ');
const peopleTitle = (list) => list.map((p) => p.address).join(', ');

/** The HTML in a sandboxed iframe (no scripts; links open outside it), else the plain text. `html` undefined: not
    there yet (nothing shows), null: the message has none. */
function Body({ message, html }) {
  if (html === undefined) return <div className="min-h-0 flex-1" />;
  if (html) {
    return (
      <iframe title={message.subject || 'mail'} srcDoc={html} sandbox="allow-popups allow-popups-to-escape-sandbox"
        className="min-h-0 w-full flex-1 border-0 bg-white" />
    );
  }
  return (
    <div className="min-h-0 flex-1 overflow-auto px-3 py-3">
      <div className="text-[13px] leading-relaxed whitespace-pre-wrap select-text [overflow-wrap:anywhere]">{message.body}</div>
    </div>
  );
}

export function Reader({ message, html, onBack, onReply, onOpen, withSubject = true, footer = false }) {
  const t = useT();
  if (!message) return null;
  const replyItems = [
    { label: t('reply'), icon: 'Reply', onClick: () => onReply(false) },
    { label: t('replyAll'), icon: 'Reply', onClick: () => onReply(true) },
  ];
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className={`flex flex-col gap-2 border-b border-border pb-3 ${withSubject ? 'px-3 pt-2' : 'px-4 pt-0'}`}>
        {withSubject && <div className="flex items-start gap-1">
          {onBack && <IconButton icon="ArrowLeft" size="sm" title={t('back')} tooltip={false} onClick={onBack} className="-ml-1" />}
          <h3 className="m-0 min-w-0 flex-1 text-[15px] leading-snug font-semibold [overflow-wrap:anywhere]">{message.subject || t('noSubject')}</h3>
        </div>}
        <div className="flex flex-col gap-0.5 text-[12.5px]">
          <span className="truncate">
            <span className="font-medium text-foreground">{person(message.from)}</span>
            {message.from.name !== message.from.address && <span className="text-muted-foreground"> {message.from.address}</span>}
          </span>
          {message.to.length > 0 && (
            <span className="truncate text-muted-foreground" title={peopleTitle(message.to)}>{t('to')}: {people(message.to)}</span>
          )}
          {message.cc.length > 0 && (
            <span className="truncate text-muted-foreground" title={peopleTitle(message.cc)}>{t('cc')}: {people(message.cc)}</span>
          )}
          <span className="text-muted-foreground">{longDate(message.date)}</span>
        </div>
        {!footer && (
          <div className="flex flex-wrap gap-1.5">
            <Menu items={replyItems} trigger={({ toggle }) => <Button size="sm" icon="Reply" onClick={toggle}>{t('reply')}</Button>} />
            <Button size="sm" icon="ExternalLink" onClick={onOpen} disabled={!message.messageId}>{t('openInMail')}</Button>
          </div>
        )}
      </div>
      <Body message={message} html={html} />
      {/* In a dialog the actions sit in its footer, the main one (Reply) last. */}
      {footer && (
        <div className="flex shrink-0 justify-end gap-2 border-t border-border px-4 py-3">
          <Button icon="ExternalLink" onClick={onOpen} disabled={!message.messageId}>{t('openInMail')}</Button>
          <Menu items={replyItems} placement="top" trigger={({ toggle }) => <Button variant="default" icon="Reply" onClick={toggle}>{t('reply')}</Button>} />
        </div>
      )}
    </div>
  );
}
