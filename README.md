# Mail voor Stellar Studio

Je mail uit Apple Mail in Stellar Studio, en tools waarmee agents mail zoeken, lezen en concepten klaarzetten.

## Installeren

Open **Extensies** in Stellar Studio, zoek **Mail** van **Ster-Software** en kies **Installeren**.

Voor handmatige installatie: pak het bronarchief van een release uit in `~/.stellar/extensions/@ster-software/mail/`, met `manifest.json` direct in die map.

## Gebruik

Klik op het Mail-icoon in de activiteitenbalk. De zijbalk toont de mail van je inboxen (of één mailbox) en zoekt erin; een klik opent de mail in het Mail-paneel, met **Beantwoorden** en **Openen in Mail**. Een stip op het icoon betekent ongelezen mail.

Agents krijgen de tools **accounts**, **search**, **read** en **draft**: accounts en mailboxen opvragen, mail zoeken en lezen, en een concept klaarzetten dat in Mail opent. De extensie verstuurt en verwijdert nooit zelf mail.

## Vereisten en toegang

macOS, Stellar Studio 2.0 of nieuwer en Apple Mail met minstens één account. De eerste keer vraagt macOS of Stellar Studio Mail mag bedienen (Systeeminstellingen → Privacy en beveiliging → Automatisering). De extensie start processen (`osascript`) om met Mail te praten. Toegangsrechten zijn informatief; extensies draaien met de rechten van Stellar.

Broncode: https://github.com/Ster-Software/stellar-mail
