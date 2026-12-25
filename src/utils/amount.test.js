import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseAmount, parseMoney, unitPriceText } from './amount.js';

const reads = (cases) => { for (const [text, n] of cases) assert.equal(parseAmount(text), n, JSON.stringify(text)); };
const refuses = (list) => { for (const text of list) assert.ok(Number.isNaN(parseAmount(text)), JSON.stringify(text)); };

test('a comma is a decimal point, not the end of the number', () => {
  reads([['1250,50', 1250.5], ['0,5', 0.5], ['12,5', 12.5], ['0,123', 0.123], [',5', 0.5], ['1250,505', 1250.505]]);
});

test('thousands separators are understood in both notations', () => {
  reads([['1.234,56', 1234.56], ['1,234.56', 1234.56], ['1.234.567,8', 1234567.8], ['1,234,567', 1234567], ['10 000', 10000], ['10 000,50', 10000.5]]);
});

test('what the form fills in by itself reads back the same', () => {
  for (const n of [500, 66300, 0.00754148, 1601.65316232, 1.234, 1e-8, 32944.08850814]) assert.equal(parseAmount(String(n)), n);
});

test('a number that could be two different ones is refused', () => {
  refuses(['1,234', '999,000']);
});

test('anything that is not one number is refused', () => {
  refuses(['', '   ', 'abc', '12abc', '1.2.3', '1,2,3', '12.34,56', '1.23,4,5', '-5', '€100', '10 00', null, undefined]);
});

test('the price of one unit keeps cents from 1 up', () => {
  assert.equal(unitPriceText(500, 0.00754148), '66299.98');
  assert.equal(unitPriceText(648.21, 6), '108.04');
  assert.equal(unitPriceText(7, 7), '1');
});

test('the price of a small token is not rounded to cents', () => {
  assert.equal(unitPriceText(2188.6, 32944.08850814), '0.0664338');
  assert.equal(unitPriceText(1192.62, 1601.65316232), '0.744618');
  assert.equal(unitPriceText(100, 1e7), '0.00001');
  assert.ok(parseAmount(unitPriceText(50, 4e9)) > 0);
});

test('no amount or no quantity gives no price', () => {
  assert.equal(unitPriceText(0, 5), '');
  assert.equal(unitPriceText(5, 0), '');
  assert.equal(unitPriceText(NaN, 1), '');
});

test('"1.234" euros is asked again, not saved as 1.23', () => {
  assert.ok(Number.isNaN(parseMoney('1.234')));
  assert.ok(Number.isNaN(parseMoney('66.300')));
  assert.equal(parseMoney('1.234,50'), 1234.5);
  assert.equal(parseMoney('1234.5'), 1234.5);
  assert.equal(parseMoney('0.066'), 0.066);
  assert.equal(parseAmount('1.234'), 1.234);   // a quantity can be
});
