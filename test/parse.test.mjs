import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  GS, RS, US, errorKind, parseAccounts, parseMessage, parsePerson, parseRows, quote, replyRecipients, replySender, replySubject,
} from '../lib/parse.mjs';

const row = (id, date, read = 'true') => [id, 'Onderwerp', 'Ann <ann@x.nl>', read, date, 'false', 'iCloud', 'INBOX'].join(US);

test('parsePerson: name and address, or a bare address', () => {
  assert.deepEqual(parsePerson('"Ann B" <ann@x.nl>'), { name: 'Ann B', address: 'ann@x.nl' });
  assert.deepEqual(parsePerson('ann@x.nl'), { name: 'ann@x.nl', address: 'ann@x.nl' });
});

test('parseRows: messages newest first, read and dates parsed', () => {
  const rows = parseRows([row(1, '2026-11-01T10:00:00'), row(2, '2026-11-02T10:00:00', 'false')].join(RS));
  assert.deepEqual(rows.map((m) => m.id), [2, 1]);
  assert.equal(rows[0].read, false);
  assert.equal(rows[0].from.address, 'ann@x.nl');
  assert.equal(parseRows('').length, 0);
});

test('parseMessage: recipients, addresses and a body that may hold separators', () => {
  const text = [row(5, '2026-11-02T10:00:00'), `Bob <bob@y.nl>${GS}me@icloud.com`, '', 'abc@x', `me@icloud.com${GS}alt@icloud.com`, `Hoi\r\n\n\n\nregel${RS}rest￼`].join(RS);
  const m = parseMessage(text);
  assert.equal(m.to.length, 2);
  assert.deepEqual(m.cc, []);
  assert.equal(m.messageId, 'abc@x');
  assert.equal(m.body, `Hoi\n\nregel${RS}rest`);
  assert.equal(replySender(m), 'me@icloud.com');
  assert.deepEqual(replyRecipients(m, true), { to: ['ann@x.nl'], cc: ['bob@y.nl'] });
  assert.deepEqual(replyRecipients(m, false), { to: ['ann@x.nl'], cc: [] });
  assert.match(quote(m), /> Hoi/);
});

test('parseAccounts: unread total, accounts with addresses and mailboxes', () => {
  const text = ['3', ['iCloud', 'true', `a@b${GS}c@d`, `INBOX${GS}2${GS}Sent${GS}0`].join(US)].join(RS);
  assert.deepEqual(parseAccounts(text), {
    unread: 3,
    accounts: [{ name: 'iCloud', enabled: true, addresses: ['a@b', 'c@d'], mailboxes: [{ name: 'INBOX', unread: 2 }, { name: 'Sent', unread: 0 }] }],
  });
});

test('replySubject and errorKind', () => {
  assert.equal(replySubject('Hallo'), 'Re: Hallo');
  assert.equal(replySubject('RE: Hallo'), 'RE: Hallo');
  assert.equal(errorKind('execution error: Not authorized to send Apple events to Mail. (-1743)'), 'permission');
  assert.equal(errorKind('Can’t get message 1. Invalid index. (-1719)'), 'notFound');
  assert.equal(errorKind('boom'), 'failed');
});
