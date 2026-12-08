import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatEuros, formatSigned, shareText } from '../../src/format.js';

test('formatEuros', () => {
  assert.equal(formatEuros(105), '1,05 €');
  assert.equal(formatEuros(-200), '-2,00 €');
  assert.equal(formatEuros(0), '0,00 €');
  assert.equal(formatEuros(123456), '1234,56 €');
});

test('formatSigned', () => {
  assert.equal(formatSigned(450), '+4,50 €');
  assert.equal(formatSigned(-250), '-2,50 €');
  assert.equal(formatSigned(0), '0,00 €');
});

test('shareText con el formato exacto', () => {
  const text = shareText({
    date: new Date(2026, 11, 8),
    rows: [{ name: 'Ana', cents: 450 }, { name: 'Luis', cents: -200 }, { name: 'Marta', cents: -250 }],
    transfers: [{ fromName: 'Marta', toName: 'Ana', cents: 250 }, { fromName: 'Luis', toName: 'Ana', cents: 200 }],
  });
  assert.equal(text, [
    'Bingo · 08/12/2026',
    'Saldos:',
    'Ana +4,50 €',
    'Luis -2,00 €',
    'Marta -2,50 €',
    'Pagos:',
    'Marta paga 2,50 € a Ana',
    'Luis paga 2,00 € a Ana',
  ].join('\n'));
});
