// Which mailbox: All Inboxes, then a submenu per account with its mailboxes (unread counts as badges).
import { useT } from 'stellar';
import { Button, Icon, Menu } from 'stellar/ui';
import { boxValue } from './format.js';

// The look of Stellar's Select trigger (src/components/ui/Select.jsx), full width.
const TRIGGER = 'box-border flex h-7 w-full cursor-pointer items-center justify-between gap-2 rounded-[7px] border border-input bg-input/30 py-0 pr-[9px] pl-2.5 text-left text-[12.5px] text-foreground hover:bg-input/50 aria-expanded:bg-input/50';

// The inbox first in an account's submenu, then the rest as Mail lists them.
const INBOX_NAMES = /^(inbox|postvak in|posteingang|boîte de réception)$/i;
const inboxFirst = (boxes) => [...boxes.filter((b) => INBOX_NAMES.test(b.name)), ...boxes.filter((b) => !INBOX_NAMES.test(b.name))];

const badge = (n) => (n ? String(n) : undefined);

export function BoxMenu({ accounts, box, onChange }) {
  const t = useT();
  const current = boxValue(box);
  const items = [
    { label: t('allInboxes'), icon: 'Mail', badge: badge(accounts?.unread), checked: !box, onClick: () => onChange(null) },
    { separator: true },
    ...(accounts?.accounts || []).filter((a) => a.enabled).map((a) => ({
      label: a.name,
      icon: 'User',
      checked: box?.account === a.name,
      badge: badge(a.mailboxes.reduce((sum, mb) => sum + mb.unread, 0)),
      items: inboxFirst(a.mailboxes).map((mb) => ({
        label: mb.name,
        badge: badge(mb.unread),
        checked: current === boxValue({ account: a.name, mailbox: mb.name }),
        onClick: () => onChange({ account: a.name, mailbox: mb.name }),
      })),
    })),
  ];
  const label = box ? `${box.mailbox} · ${box.account}` : t('allInboxes');
  return (
    <Menu items={items} align="left" className="min-w-[220px]" trigger={({ open, toggle }) => (
      <Button variant="ghost" type="button" className={TRIGGER} aria-label={t('mailbox')} aria-haspopup="menu" aria-expanded={open} onClick={toggle}>
        <span className="min-w-0 flex-1 truncate">{label}</span>
        <Icon name="ChevronsUpDown" size={14} className="shrink-0 text-muted-foreground" />
      </Button>
    )} />
  );
}
