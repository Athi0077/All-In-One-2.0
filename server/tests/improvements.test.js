import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { calculateShippingCharge } from '../controllers/orderController.js';
import { adminOnly, protect } from '../middleware/authMiddleware.js';
import { createPayment, verifyPayment } from '../services/paymentService.js';

test('calculateShippingCharge respects freeShippingThreshold and defaultShippingCharge', () => {
  const settings = { defaultShippingCharge: 10, freeShippingThreshold: 50 };

  assert.equal(
    calculateShippingCharge([{ shippingCharge: 0, qty: 1 }], 30, settings),
    10
  );
  assert.equal(
    calculateShippingCharge([{ shippingCharge: 4, qty: 2 }], 30, settings),
    8
  );
  assert.equal(
    calculateShippingCharge([{ shippingCharge: 5, qty: 2 }], 50, settings),
    0
  );
  assert.equal(
    calculateShippingCharge([{ shippingCharge: 5, qty: 2 }], 75, settings),
    0
  );
});

test('adminOnly returns 403 for non-admin user and calls next() for admin', () => {
  let statusCode = null;
  let nextErr = null;
  const res = {
    status(code) {
      statusCode = code;
      return this;
    }
  };

  adminOnly({ user: { role: 'user' } }, res, (err) => {
    nextErr = err;
  });
  assert.equal(statusCode, 403);
  assert.match(nextErr.message, /Not authorized as an admin/);

  statusCode = null;
  nextErr = null;
  adminOnly({ user: { role: 'admin' } }, res, (err) => {
    nextErr = err;
  });
  assert.equal(statusCode, null);
  assert.equal(nextErr, undefined);
});

test('protect returns 401 when no token is provided', async () => {
  let statusCode = null;
  let nextErr = null;
  const req = { headers: {} };
  const res = {
    status(code) {
      statusCode = code;
      return this;
    }
  };

  await protect(req, res, (err) => {
    nextErr = err;
  });

  assert.equal(statusCode, 401);
  assert.match(nextErr.message, /no token/);
});

test('paymentService throws when Razorpay env credentials are missing', async () => {
  const prevId = process.env.RAZORPAY_KEY_ID;
  const prevSecret = process.env.RAZORPAY_KEY_SECRET;
  delete process.env.RAZORPAY_KEY_ID;
  delete process.env.RAZORPAY_KEY_SECRET;

  try {
    await assert.rejects(
      () => createPayment(100, 'USD'),
      /Failed to create Razorpay order/
    );
    await assert.rejects(
      () => verifyPayment('order_1', 'pay_1', 'sig_1'),
      /Payment verification failed/
    );
  } finally {
    if (prevId !== undefined) process.env.RAZORPAY_KEY_ID = prevId;
    if (prevSecret !== undefined) process.env.RAZORPAY_KEY_SECRET = prevSecret;
  }
});

test('JWT verification rejects invalid tokens in protect', async () => {
  process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key';
  const badToken = jwt.sign({ id: '123' }, 'wrong_secret');
  let statusCode = null;
  let nextErr = null;

  await protect(
    { headers: { authorization: `Bearer ${badToken}` } },
    { status(c) { statusCode = c; return this; } },
    (err) => { nextErr = err; }
  );

  assert.equal(statusCode, 401);
  assert.match(nextErr.message, /token failed/);
});
