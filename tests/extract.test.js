import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractPhones, extractUpiIds, extractUrls, extractAmounts, checkUrl, checkUpiId, maskPhone, extractEmails } from '../src/extract.js';

test('phones: handles +91, spaces and bare 10 digits, ignores short numbers', () => {
  assert.deepEqual(extractPhones('call +91 98765 43210 or 9123456780, ref 12345'), ['9876543210', '9123456780']);
  assert.deepEqual(extractPhones('order 1234567890123'), []);
});

test('maskPhone hides the middle digits', () => {
  assert.equal(maskPhone('9876543210'), '+91 98•••••210');
});

test('UPI ids are not confused with emails', () => {
  assert.deepEqual(extractUpiIds('pay to ramesh@okaxis or mail me at ramesh@gmail.com'), ['ramesh@okaxis']);
  assert.deepEqual(extractEmails('mail me at a.b@example.co.in'), ['a.b@example.co.in']);
  assert.deepEqual(extractUpiIds('mail me at a.b@example.co.in'), []);
});

test('amounts in rupee formats', () => {
  assert.deepEqual(extractAmounts('Pay Rs 4,999 now, or ₹ 20,000.50, or 500 rupees, or INR 75'), [4999, 20000.5, 500, 75]);
});

test('urls: finds schemes, www and bare domains, skips filenames and decimals', () => {
  const urls = extractUrls('Visit http://a-b.top/x, www.example.com or bit.ly/abc. Version 1.5 and photo.png ignored');
  assert.ok(urls.includes('http://a-b.top/x'));
  assert.ok(urls.includes('www.example.com'));
  assert.ok(urls.includes('bit.ly/abc'));
  assert.ok(!urls.some((u) => u.includes('photo.png') || u === '1.5'));
});

test('checkUrl: official domains pass, look-alikes fail', () => {
  assert.equal(checkUrl('https://www.onlinesbi.sbi/login').risk, 0);
  assert.equal(checkUrl('https://amazon.in/orders').official, true);
  assert.ok(checkUrl('http://sbi-kyc-update.top/login').risk >= 60);
  assert.ok(checkUrl('http://amazon.in@evil.xyz/pay').risk >= 40);
  assert.ok(checkUrl('http://192.168.4.4/pay').risk >= 50);
  assert.ok(checkUrl('https://bit.ly/x').risk >= 30);
});

test('checkUrl: sub-domain tricks do not count as official', () => {
  assert.equal(checkUrl('https://amazon.in.verify-login.top').official, false);
  assert.ok(checkUrl('https://amazon.in.verify-login.top').risk >= 40);
});

test('checkUpiId flags keyword ids and odd handles', () => {
  assert.ok(checkUpiId('refund.helpdesk@ybl').risk >= 40);
  assert.ok(checkUpiId('ramesh@weirdbank').risk >= 20);
  assert.equal(checkUpiId('ramesh@okaxis').risk, 0);
  assert.equal(checkUpiId('9876543210@ybl').risk, 0);
});
