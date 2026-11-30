// The AppleScripts that talk to Mail. Each takes its arguments as argv (never pasted into the source, so nothing in
// them needs escaping) and answers with text: records split by RS (ASCII 30), fields by US (ASCII 31), lists inside a
// field by GS (ASCII 29). Mail is slow on large mailboxes (every Apple event costs), so a list asks for recent
// messages with one `whose` and then reads each message's fields in one event.

const HELPERS = `
on rowOf(m, accName, boxName)
  set US to character id 31
  tell application "Mail"
    set {i, s, f, r, d, fl} to {id, subject, sender, read status, date received, flagged status} of m
  end tell
  if s is missing value then set s to ""
  if f is missing value then set f to ""
  set ds to ""
  try
    set ds to (d as «class isot» as string)
  end try
  return (i as text) & US & s & US & f & US & (r as text) & US & ds & US & (fl as text) & US & accName & US & boxName
end rowOf

on joined(theList, sep)
  set saved to AppleScript's text item delimiters
  set AppleScript's text item delimiters to sep
  set t to theList as text
  set AppleScript's text item delimiters to saved
  return t
end joined

on boxesFor(acc, boxName)
  tell application "Mail"
    if acc is "" then return mailboxes of inbox
    return {mailbox boxName of account acc}
  end tell
end boxesFor
`;

/** argv: account ("" = all inboxes), mailbox, limit per mailbox, days. */
export const LIST = `${HELPERS}
on run argv
  set acc to item 1 of argv
  set boxName to item 2 of argv
  set lim to (item 3 of argv) as integer
  set dayCount to (item 4 of argv) as integer
  set out to {}
  tell application "Mail"
    set sinceDate to (current date) - dayCount * days
    repeat with mb in my boxesFor(acc, boxName)
      set accName to name of account of mb
      set mbName to name of mb
      set ms to (messages of mb whose date received > sinceDate)
      set n to count of ms
      if n is 0 then
        set total to count of messages of mb
        if total > lim then set total to lim
        repeat with k from 1 to total
          set end of out to my rowOf(message k of mb, accName, mbName)
        end repeat
      else
        if n > lim then set n to lim
        repeat with k from 1 to n
          set end of out to my rowOf(item k of ms, accName, mbName)
        end repeat
      end if
    end repeat
  end tell
  return my joined(out, character id 30)
end run
`;

/** No argv. The inbox of each account, as account US mailbox records (Mail's "All Inboxes"). */
export const INBOXES = `
on run argv
  set out to {}
  tell application "Mail"
    set {boxNames, accNames} to {name, name of account} of mailboxes of inbox
  end tell
  repeat with k from 1 to count of boxNames
    set end of out to (item k of accNames) & (character id 31) & (item k of boxNames)
  end repeat
  set saved to AppleScript's text item delimiters
  set AppleScript's text item delimiters to character id 30
  set t to out as text
  set AppleScript's text item delimiters to saved
  return t
end run
`;

/** argv: account ("" = all inboxes), mailbox, query, limit per mailbox. Subject or sender contains the query. */
export const SEARCH = `${HELPERS}
on run argv
  set acc to item 1 of argv
  set boxName to item 2 of argv
  set q to item 3 of argv
  set lim to (item 4 of argv) as integer
  set out to {}
  tell application "Mail"
    repeat with mb in my boxesFor(acc, boxName)
      set accName to name of account of mb
      set mbName to name of mb
      set ms to (messages of mb whose subject contains q or sender contains q)
      set n to count of ms
      if n > lim then set n to lim
      repeat with k from 1 to n
        set end of out to my rowOf(item k of ms, accName, mbName)
      end repeat
    end repeat
  end tell
  return my joined(out, character id 30)
end run
`;

/** argv: account, mailbox, id, mark read ("true"/"false"). Answers the row, then to, cc, Message-ID, the account's
    addresses and the plain text, each after an RS. */
export const READ = `${HELPERS}
on run argv
  set acc to item 1 of argv
  set boxName to item 2 of argv
  set theId to (item 3 of argv) as integer
  set markRead to (item 4 of argv) is "true"
  set RS to character id 30
  set GS to character id 29
  tell application "Mail"
    set m to first message of mailbox boxName of account acc whose id is theId
    set row to my rowOf(m, acc, boxName)
    set toList to {}
    repeat with r in to recipients of m
      set end of toList to my person(name of r, address of r)
    end repeat
    set ccList to {}
    repeat with r in cc recipients of m
      set end of ccList to my person(name of r, address of r)
    end repeat
    set mid to message id of m
    if mid is missing value then set mid to ""
    set addrs to email addresses of account acc
    set body to content of m
    if body is missing value then set body to ""
    if markRead and read status of m is false then set read status of m to true
  end tell
  return row & RS & my joined(toList, GS) & RS & my joined(ccList, GS) & RS & mid & RS & my joined(addrs, GS) & RS & body
end run

on person(n, a)
  if n is missing value or n is "" then return a
  return n & " <" & a & ">"
end person
`;

/** argv: account, mailbox, id. The raw message (RFC 822), for its HTML part. */
export const SOURCE = `
on run argv
  set theId to (item 3 of argv) as integer
  tell application "Mail"
    set m to first message of mailbox (item 2 of argv) of account (item 1 of argv) whose id is theId
    return source of m
  end tell
end run
`;

/** No argv. The first record is the unread count of all inboxes; then one per account: name, enabled, addresses
    (GS-separated), its mailboxes as name GS unread GS name GS unread …. */
export const ACCOUNTS = `${HELPERS}
on run argv
  set US to character id 31
  set GS to character id 29
  set out to {}
  tell application "Mail"
    set end of out to (unread count of inbox) as text
    repeat with a in accounts
      set boxes to {}
      repeat with mb in mailboxes of a
        set end of boxes to (name of mb) & GS & ((unread count of mb) as text)
      end repeat
      set end of out to (name of a) & US & ((enabled of a) as text) & US & my joined(email addresses of a, GS) & US & my joined(boxes, GS)
    end repeat
  end tell
  return my joined(out, character id 30)
end run
`;

/** argv: account, mailbox, id, reply all. Mail's own reply in its own window, with the quote and threading. */
export const REPLY_WINDOW = `
on run argv
  set theId to (item 3 of argv) as integer
  set all to (item 4 of argv) is "true"
  tell application "Mail"
    set m to first message of mailbox (item 2 of argv) of account (item 1 of argv) whose id is theId
    if all then
      reply m with opening window and reply to all
    else
      reply m with opening window
    end if
    activate
  end tell
  return "ok"
end run
`;

/** argv: subject, body, sender ("" = Mail's default), then to, cc, bcc (GS-separated). A new message in its own
    window; never sent. */
export const COMPOSE = `
on run argv
  set GS to character id 29
  set saved to AppleScript's text item delimiters
  set AppleScript's text item delimiters to GS
  set toList to text items of (item 4 of argv)
  set ccList to text items of (item 5 of argv)
  set bccList to text items of (item 6 of argv)
  set AppleScript's text item delimiters to saved
  tell application "Mail"
    set r to make new outgoing message with properties {subject:(item 1 of argv), content:(item 2 of argv), visible:true}
    if (item 3 of argv) is not "" then set sender of r to (item 3 of argv)
    repeat with a in toList
      if (a as text) is not "" then make new to recipient at end of to recipients of r with properties {address:(a as text)}
    end repeat
    repeat with a in ccList
      if (a as text) is not "" then make new cc recipient at end of cc recipients of r with properties {address:(a as text)}
    end repeat
    repeat with a in bccList
      if (a as text) is not "" then make new bcc recipient at end of bcc recipients of r with properties {address:(a as text)}
    end repeat
    activate
  end tell
  return "ok"
end run
`;
