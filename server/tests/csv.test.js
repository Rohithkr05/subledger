import test from 'node:test';
import assert from 'node:assert/strict';
import { escapeCsvCell, parseSubscriptionsCsv } from '../../client/src/utils/format.js';

test('escapeCsvCell neutralizes spreadsheet formula injection prefixes', () => {
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(escapeCsvCell('+cmd'), "'+cmd");
  assert.equal(escapeCsvCell('-10+5'), "'-10+5");
  assert.equal(escapeCsvCell('@IMPORT'), "'@IMPORT");
  assert.equal(escapeCsvCell('Netflix, Basic'), '"Netflix, Basic"');
});

test('parseSubscriptionsCsv rejects malformed quoting and unterminated quotes', () => {
  assert.throws(
    () => parseSubscriptionsCsv('Name,Amount\n"Unclosed,10'),
    /unterminated quoted field/i
  );
  assert.throws(
    () => parseSubscriptionsCsv('Name,Amount\n"Bad"extra,10'),
    /unexpected character after closing quote/i
  );
  assert.throws(
    () => parseSubscriptionsCsv('Name,Amount\nfoo"bar,10'),
    /unexpected quote inside unquoted field/i
  );
});

test('parseSubscriptionsCsv validates autoRenew strictly and enforces row cap', () => {
  assert.throws(
    () => parseSubscriptionsCsv('Name,Amount,Auto Renew\nPlan A,10,maybe'),
    /invalid "Auto Renew" value/i
  );

  const valid = parseSubscriptionsCsv(
    'Name,Amount,Auto Renew\nPlan A,10,Yes\nPlan B,20,false\nPlan C,30,'
  );
  assert.equal(valid[0].autoRenew, true);
  assert.equal(valid[1].autoRenew, false);
  assert.equal(valid[2].autoRenew, true);

  const tooManyRows = [
    'Name,Amount',
    ...Array.from({ length: 201 }, (_, i) => `Plan ${i},10`),
  ].join('\n');
  assert.throws(() => parseSubscriptionsCsv(tooManyRows), /maximum limit of 200/i);
});
