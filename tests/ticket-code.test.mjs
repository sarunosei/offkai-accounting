import test from 'node:test';
import assert from 'node:assert/strict';
import { ticketCode, parseTicketCode } from '../lib/ticket-code.ts';

const event = 'example-event';
const key = 'a'.repeat(64);
test('QR code encodes and decodes within one event', () => {
  assert.equal(parseTicketCode(ticketCode(event, key), event), key);
});
test('QR code does not cross event boundaries', () => {
  assert.equal(parseTicketCode(ticketCode(event, key), 'another-event'), null);
});
test('malformed keys and unsupported formats are rejected', () => {
  for (const value of ['','a'.repeat(63),'G'.repeat(64),'a'.repeat(65)]) {
    assert.equal(parseTicketCode(ticketCode(event, value), event), null);
  }
  assert.equal(parseTicketCode('YORIAI:2:example-event:'+key, event), null);
});
