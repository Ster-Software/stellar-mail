import { test } from 'node:test';
import assert from 'node:assert/strict';
import { htmlOf, sanitize } from '../lib/html.mjs';

test('sanitize: no scripts, handlers or javascript: links', () => {
  const out = sanitize('<p onclick="x()">a</p><script>alert(1)</script><a href="javascript:x()">b</a><iframe src="y"></iframe>');
  assert.equal(out, '<p>a</p><a href="#">b</a>');
});

test('htmlOf: the HTML part with inline images, or null for plain mail', async () => {
  const source = [
    'From: a@b.c', 'To: d@e.f', 'Subject: x', 'MIME-Version: 1.0', 'Content-Type: multipart/related; boundary="B"', '',
    '--B', 'Content-Type: text/html; charset=utf-8', '', '<html><head></head><body><img src="cid:logo@x"></body></html>',
    '--B', 'Content-Type: image/png', 'Content-ID: <logo@x>', 'Content-Transfer-Encoding: base64', '', 'iVBORw0KGgo=', '--B--', '',
  ].join('\r\n');
  const html = await htmlOf(source);
  assert.match(html, /<base target="_blank">/);
  assert.match(html, /src="data:image\/png;base64,iVBORw0KGgo="/);
  assert.equal(await htmlOf('From: a@b.c\r\nSubject: x\r\n\r\nplain'), null);
});
