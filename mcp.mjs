// The Mail extension's tools for agents (mail_accounts, mail_search, mail_read, mail_draft). They read Apple Mail and
// put drafts ready in Mail; they never send or delete: the user sends a draft from Mail.
import { tools, z } from 'stellar/extension';
import * as mail from './lib/mail.mjs';

const PERMISSION = 'Stellar Studio mag Mail nog niet besturen. De gebruiker zet dat aan in Systeeminstellingen → Privacy en '
  + 'beveiliging → Automatisering → Stellar Studio → Mail (of opent het Mail-paneel, dat laat zien hoe).';

/** Errors as the agent should read them. */
const run = (fn) => async (args, context) => {
  try {
    return await fn(args, context);
  } catch (error) {
    if (error.kind === 'permission') throw new Error(PERMISSION);
    if (error.kind === 'notFound') throw new Error(`Niet gevonden in Mail (controleer account, mailbox en id). ${error.message}`);
    throw error;
  }
};

const ref = {
  id: z.number().int().describe('Het id van de mail, zoals mail_search het geeft'),
  account: z.string().describe('De accountnaam, zoals mail_search het geeft'),
  mailbox: z.string().describe('De mailbox, zoals mail_search het geeft (bv. "INBOX")'),
};

const box = ({ account, mailbox }) => (account ? { account, mailbox: mailbox || 'INBOX' } : null);

tools.register('accounts', {
  title: 'Mail-accounts en mailboxen',
  description: 'De accounts in Apple Mail met hun e-mailadressen en mailboxen (met het aantal ongelezen), en het aantal '
    + 'ongelezen mails in alle inboxen samen.',
  readOnly: true,
  run: run(() => mail.accounts()),
});

tools.register('search', {
  title: 'Mail zoeken',
  description: 'Zoekt mails in Apple Mail op onderwerp of afzender, of geeft zonder query de recente mails. Zonder account: '
    + 'de inboxen van alle accounts. Geeft per mail id, account, mailbox, afzender, onderwerp, datum en of hij gelezen is; '
    + 'lees er een met mail_read. Zoeken in een grote mailbox kan een halve minuut duren.',
  input: {
    query: z.string().optional().describe('Tekst in het onderwerp of de afzender (naam of adres); leeg = recente mails'),
    account: z.string().optional().describe('Accountnaam uit mail_accounts; leeg = alle inboxen'),
    mailbox: z.string().optional().describe('Mailbox in dat account (standaard INBOX)'),
    days: z.number().int().min(1).max(365).optional().describe('Zonder query: hoeveel dagen terug (standaard 7)'),
    unreadOnly: z.boolean().optional().describe('Zonder query: alleen ongelezen mails'),
    limit: z.number().int().min(1).max(200).optional().describe('Hoeveel hooguit (standaard 40)'),
  },
  readOnly: true,
  run: run(async ({ query, account, mailbox, days, unreadOnly, limit }) => {
    const messages = query?.trim()
      ? await mail.search(box({ account, mailbox }), query, { limit })
      : await mail.list(box({ account, mailbox }), { days, limit, unreadOnly });
    return messages.length ? messages : 'Geen mails gevonden.';
  }),
});

tools.register('read', {
  title: 'Mail lezen',
  description: 'Eén mail uit Apple Mail: afzender, ontvangers, onderwerp, datum en de tekst (platte tekst). Markeert hem '
    + 'niet als gelezen.',
  input: ref,
  readOnly: true,
  run: run((args) => mail.read(args)),
});

tools.register('draft', {
  title: 'Concept klaarzetten in Mail',
  description: 'Zet een concept klaar in een venster van Apple Mail; het wordt NIET verstuurd: de gebruiker leest het na '
    + 'en verstuurt het zelf. Nieuw: geef to, subject en body. Beantwoorden: geef replyTo (id, account, mailbox uit '
    + 'mail_search) en body; het onderwerp krijgt "Re:", de ontvangers en het afzendadres komen uit de mail en de '
    + 'oorspronkelijke tekst komt geciteerd onder de jouwe. replyTo zonder body opent Mails eigen antwoordvenster.',
  input: {
    to: z.array(z.string()).optional().describe('Ontvangers (e-mailadressen); bij beantwoorden komen ze uit de mail'),
    cc: z.array(z.string()).optional(),
    bcc: z.array(z.string()).optional(),
    subject: z.string().optional().describe('Onderwerp (bij beantwoorden niet nodig)'),
    body: z.string().optional().describe('De tekst van het concept, platte tekst'),
    from: z.string().optional().describe('Afzendadres, een van de adressen uit mail_accounts (standaard dat van Mail)'),
    replyTo: z.object(ref).optional().describe('De mail die je beantwoordt'),
    replyAll: z.boolean().optional().describe('Bij beantwoorden: ook aan iedereen die de mail kreeg'),
  },
  readOnly: false,
  run: run(async ({ to, cc, bcc, subject, body, from, replyTo, replyAll }) => {
    if (replyTo) {
      const draft = await mail.draftReply(replyTo, { body: body || '', all: Boolean(replyAll), cc: cc || [] });
      return draft.native
        ? 'Mails antwoordvenster staat open; de gebruiker schrijft en verstuurt het zelf.'
        : `Antwoord klaargezet in Mail (aan ${draft.to.join(', ')}${draft.cc.length ? `, cc ${draft.cc.join(', ')}` : ''}, "${draft.subject}"). Niet verstuurd: de gebruiker verstuurt het zelf.`;
    }
    if (!to?.length) throw new Error('Geef ontvangers (to), of replyTo om een mail te beantwoorden.');
    const draft = await mail.compose({ to, cc, bcc, subject: subject || '', body: body || '', from: from || '' });
    return `Concept klaargezet in Mail (aan ${draft.to.join(', ')}, "${draft.subject}"). Niet verstuurd: de gebruiker verstuurt het zelf.`;
  }),
});
