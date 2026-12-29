import assert from 'node:assert/strict';
import test, { after, before, beforeEach } from 'node:test';
import { backendDir, require } from './load-source.mjs';
import { resolve } from 'node:path';
import { connect, disconnect, resetDatabase, startMongo } from './setup/helpers/mongo.mjs';

const mongoose = require('mongoose');
const { globSync } = require('glob');

// Register all models just like server.ts does.
for (const filePath of globSync('**/*.ts', {
  cwd: resolve(backendDir, 'src/models'),
  absolute: true,
  ignore: ['utils/**'],
})) {
  require(filePath);
}

const stockService = require(resolve(backendDir, 'src/services/stockService.ts'));
const invoiceController = require(resolve(backendDir, 'src/controllers/appControllers/invoiceController/index.ts'));
const paymentController = require(resolve(backendDir, 'src/controllers/appControllers/paymentController/index.ts'));
const salesOrderController = require(resolve(backendDir, 'src/controllers/appControllers/salesOrderController/index.ts'));
const taxesController = require(resolve(backendDir, 'src/controllers/appControllers/taxesController/index.ts'));
const paymentModeController = require(resolve(backendDir, 'src/controllers/appControllers/paymentModeController/index.ts'));
const posController = require(resolve(backendDir, 'src/controllers/appControllers/posController/index.ts'));

const Product = mongoose.model('Product');
const InventoryStock = mongoose.model('InventoryStock');
const Client = mongoose.model('Client');
const Invoice = mongoose.model('Invoice');
const Payment = mongoose.model('Payment');
const SalesOrder = mongoose.model('SalesOrder');
const Taxes = mongoose.model('Taxes');
const PaymentMode = mongoose.model('PaymentMode');
const Setting = mongoose.model('Setting');
const POS = mongoose.model('POS');
const POSOrder = mongoose.model('POSOrder');

const adminId = new mongoose.Types.ObjectId();
let mongo;

function mockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
    end() {
      return this;
    },
  };
}

async function callHandler(handler, { body = {}, params = {}, query = {} } = {}) {
  const req = { body, params, query, admin: { _id: adminId } };
  const res = mockRes();
  await handler(req, res);
  return res;
}

async function seedCounters() {
  await Setting.insertMany([
    { settingCategory: 'finance_settings', settingKey: 'last_invoice_number', settingValue: 0, valueType: 'number' },
    { settingCategory: 'finance_settings', settingKey: 'last_payment_number', settingValue: 0, valueType: 'number' },
    { settingCategory: 'finance_settings', settingKey: 'last_pos_order_number', settingValue: 0, valueType: 'number' },
  ]);
}

async function seedClientAndProduct({ stockQuantity = 10, reservedQuantity = 0, allowBackorder = false, trackStock = true } = {}) {
  const client = await Client.create({ name: 'Acme Corp', email: 'acme@example.com', createdBy: adminId });
  const product = await Product.create({
    name: 'Widget A',
    sku: `W-${Math.random().toString(36).slice(2, 8)}`,
    price: 100,
    stockQuantity,
    reservedQuantity,
    trackStock,
    allowBackorder,
    createdBy: adminId,
  });
  return { client, product };
}

before(async () => {
  mongo = await startMongo();
  await connect(mongo.uri());
});

beforeEach(async () => {
  await resetDatabase();
  const collections = await mongoose.connection.db.collections();
  for (const col of collections) {
    await col.deleteMany({});
  }
  await seedCounters();
});

after(async () => {
  await disconnect();
  await mongo.stop();
});

// ---------------------------------------------------------------------------
// Stock service atomicity & validation
// ---------------------------------------------------------------------------
test('stockService rejects non-finite quantities and prevents concurrent over-reservation', async () => {
  const { product } = await seedClientAndProduct({ stockQuantity: 5 });

  await assert.rejects(
    () => stockService.deductStock({ productId: product._id, quantity: Infinity }),
    { code: 'INVALID_QUANTITY' }
  );
  await assert.rejects(
    () => stockService.reserveStock({ productId: product._id, quantity: NaN }),
    { code: 'INVALID_QUANTITY' }
  );

  // Two concurrent reservations of 4 against stock of 5: exactly one must succeed.
  const results = await Promise.allSettled([
    stockService.reserveStock({ productId: product._id, quantity: 4, referenceModel: 'SalesOrder' }),
    stockService.reserveStock({ productId: product._id, quantity: 4, referenceModel: 'SalesOrder' }),
  ]);

  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
  assert.equal(results.filter((r) => r.status === 'rejected').length, 1);

  const refreshed = await Product.findById(product._id).lean();
  assert.equal(refreshed.reservedQuantity, 4);
  assert.equal(refreshed.stockQuantity, 5);
});

test('stockService confirmReservation is atomic and never drives reservedQuantity negative', async () => {
  const { product } = await seedClientAndProduct({ stockQuantity: 5, reservedQuantity: 3 });

  const results = await Promise.allSettled([
    stockService.confirmReservation({ productId: product._id, quantity: 3, referenceModel: 'SalesOrder' }),
    stockService.confirmReservation({ productId: product._id, quantity: 3, referenceModel: 'SalesOrder' }),
  ]);

  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
  assert.equal(results.filter((r) => r.status === 'rejected').length, 1);

  const refreshed = await Product.findById(product._id).lean();
  assert.equal(refreshed.reservedQuantity, 0);
  assert.equal(refreshed.stockQuantity, 2);
});

test('stockService adjustStock supports signed negative adjustment and rejects untracked products', async () => {
  const { product } = await seedClientAndProduct({ stockQuantity: 10 });
  const { product: untracked } = await seedClientAndProduct({ stockQuantity: 0, trackStock: false });

  await stockService.adjustStock({ productId: product._id, type: 'adjustment', quantity: -3, notes: 'Damaged' });
  const refreshed = await Product.findById(product._id).lean();
  assert.equal(refreshed.stockQuantity, 7);

  const movements = await InventoryStock.find({ product: product._id }).lean();
  assert.equal(movements.length, 1);
  assert.equal(movements[0].quantity, 3);
  assert.equal(movements[0].type, 'adjustment');

  await assert.rejects(
    () => stockService.adjustStock({ productId: untracked._id, type: 'in', quantity: 5 }),
    { code: 'STOCK_NOT_TRACKED' }
  );
});

test('stockService releaseStock handles missing/null reservedQuantity safely', async () => {
  const { product } = await seedClientAndProduct({ stockQuantity: 5 });
  await Product.collection.updateOne({ _id: product._id }, { $unset: { reservedQuantity: '' } });

  await stockService.releaseStock({ productId: product._id, quantity: 2 });
  const refreshed = await Product.findById(product._id).lean();
  assert.equal(refreshed.reservedQuantity, 0);
});

// ---------------------------------------------------------------------------
// Invoice stock & validation
// ---------------------------------------------------------------------------
test('invoice create aggregates duplicate product lines and never deducts stock when cancelled', async () => {
  const { client, product } = await seedClientAndProduct({ stockQuantity: 5 });

  // Duplicate lines summing to 6 > available 5 must be rejected.
  const oversell = await callHandler(invoiceController.create, {
    body: {
      client: client._id.toString(),
      status: 'sent',
      taxRate: 10,
      discount: 0,
      items: [
        { product: product._id.toString(), itemName: 'Widget A', quantity: 3, price: 100 },
        { product: product._id.toString(), itemName: 'Widget A', quantity: 3, price: 100 },
      ],
    },
  });
  assert.equal(oversell.statusCode, 400);
  assert.equal((await Product.findById(product._id).lean()).stockQuantity, 5);

  // Cancelled invoice must NOT deduct stock.
  const cancelled = await callHandler(invoiceController.create, {
    body: {
      client: client._id.toString(),
      status: 'cancelled',
      taxRate: 10,
      discount: 0,
      items: [{ product: product._id.toString(), itemName: 'Widget A', quantity: 2, price: 100 }],
    },
  });
  assert.equal(cancelled.statusCode, 200);
  assert.equal((await Product.findById(product._id).lean()).stockQuantity, 5);

  // Discount > total must be rejected.
  const badDiscount = await callHandler(invoiceController.create, {
    body: {
      client: client._id.toString(),
      status: 'sent',
      taxRate: 0,
      discount: 500,
      items: [{ product: product._id.toString(), itemName: 'Widget A', quantity: 1, price: 100 }],
    },
  });
  assert.equal(badDiscount.statusCode, 400);
});

test('invoice update to cancelled restores stock once and delete does not double-restore', async () => {
  const { client, product } = await seedClientAndProduct({ stockQuantity: 10 });

  const created = await callHandler(invoiceController.create, {
    body: {
      client: client._id.toString(),
      status: 'sent',
      taxRate: 0,
      discount: 0,
      items: [{ product: product._id.toString(), itemName: 'Widget A', quantity: 4, price: 100 }],
    },
  });
  assert.equal(created.statusCode, 200);
  assert.equal((await Product.findById(product._id).lean()).stockQuantity, 6);

  const updated = await callHandler(invoiceController.update, {
    params: { id: created.body.result._id.toString() },
    body: {
      status: 'cancelled',
      taxRate: 0,
      discount: 0,
      items: [{ product: product._id.toString(), itemName: 'Widget A', quantity: 4, price: 100 }],
    },
  });
  assert.equal(updated.statusCode, 200);
  assert.equal((await Product.findById(product._id).lean()).stockQuantity, 10);

  const removed = await callHandler(invoiceController.delete, {
    params: { id: created.body.result._id.toString() },
  });
  assert.equal(removed.statusCode, 200);
  assert.equal((await Product.findById(product._id).lean()).stockQuantity, 10);
});

// ---------------------------------------------------------------------------
// Payment integrity & concurrency
// ---------------------------------------------------------------------------
test('payment rejects draft/cancelled invoices, generates server number, prevents concurrent overpayment, and restores credit on delete', async () => {
  const { client, product } = await seedClientAndProduct({ stockQuantity: 10 });

  const draft = await callHandler(invoiceController.create, {
    body: {
      client: client._id.toString(),
      status: 'draft',
      taxRate: 0,
      discount: 0,
      items: [{ product: product._id.toString(), itemName: 'Widget A', quantity: 1, price: 100 }],
    },
  });
  const rejectDraft = await callHandler(paymentController.create, {
    body: { invoice: draft.body.result._id.toString(), amount: 50 },
  });
  assert.equal(rejectDraft.statusCode, 400);

  // Sent invoice: subTotal=100, tax=10, gross total=110, discount=20 => totalDue=90.
  const sent = await callHandler(invoiceController.create, {
    body: {
      client: client._id.toString(),
      status: 'sent',
      taxRate: 10,
      discount: 20,
      items: [{ product: product._id.toString(), itemName: 'Widget A', quantity: 1, price: 100 }],
    },
  });
  const invId = sent.body.result._id.toString();

  // Two concurrent $60 payments against $90 balance: only one may succeed.
  const [p1, p2] = await Promise.all([
    callHandler(paymentController.create, { body: { invoice: invId, amount: 60 } }),
    callHandler(paymentController.create, { body: { invoice: invId, amount: 60 } }),
  ]);
  const statuses = [p1.statusCode, p2.statusCode].sort();
  assert.deepEqual(statuses, [200, 409]);

  const winner = p1.statusCode === 200 ? p1.body.result : p2.body.result;
  assert.ok(Number(winner.number) >= 1);

  const afterPay = await Invoice.findById(invId).lean();
  assert.equal(afterPay.credit, 60);
  assert.equal(afterPay.paymentStatus, 'partially');

  // Pay remaining $30 -> paid.
  const p3 = await callHandler(paymentController.create, { body: { invoice: invId, amount: 30 } });
  assert.equal(p3.statusCode, 200);
  assert.equal((await Invoice.findById(invId).lean()).paymentStatus, 'paid');

  // Concurrent delete of both payments restores credit cleanly to 0 / unpaid.
  await Promise.all([
    callHandler(paymentController.delete, { params: { id: winner._id.toString() } }),
    callHandler(paymentController.delete, { params: { id: p3.body.result._id.toString() } }),
  ]);
  const afterDelete = await Invoice.findById(invId).lean();
  assert.equal(afterDelete.credit, 0);
  assert.equal(afterDelete.paymentStatus, 'unpaid');
});

// ---------------------------------------------------------------------------
// SalesOrder atomic conversion
// ---------------------------------------------------------------------------
test('salesOrder convert prevents duplicate invoices under concurrent requests', async () => {
  const { client, product } = await seedClientAndProduct({ stockQuantity: 10, reservedQuantity: 2 });

  const so = await SalesOrder.create({
    createdBy: adminId,
    number: 1,
    year: 2026,
    date: new Date(),
    expiredDate: new Date(Date.now() + 86400000),
    client: client._id,
    items: [{ product: product._id, itemName: 'Widget A', quantity: 2, price: 100, total: 200 }],
    taxRate: 0,
    subTotal: 200,
    taxTotal: 0,
    total: 200,
    currency: 'USD',
    status: 'draft',
  });

  const [r1, r2] = await Promise.all([
    callHandler(salesOrderController.convert, { params: { id: so._id.toString() } }),
    callHandler(salesOrderController.convert, { params: { id: so._id.toString() } }),
  ]);

  const okCount = [r1, r2].filter((r) => r.statusCode === 200).length;
  assert.equal(okCount, 1);
  assert.equal(await Invoice.countDocuments({ removed: false }), 1);

  const refreshedProduct = await Product.findById(product._id).lean();
  assert.equal(refreshedProduct.stockQuantity, 8);
  assert.equal(refreshedProduct.reservedQuantity, 0);
});

// ---------------------------------------------------------------------------
// Taxes & PaymentMode default-flag logic
// ---------------------------------------------------------------------------
test('taxes and paymentMode default flags stay unique and protect the last enabled record', async () => {
  const t1 = await callHandler(taxesController.create, { body: { taxName: 'VAT 10%', taxValue: 10, isDefault: true } });
  const t2 = await callHandler(taxesController.create, { body: { taxName: 'VAT 5%', taxValue: 5, isDefault: false } });
  const t3 = await callHandler(taxesController.create, { body: { taxName: 'Zero', taxValue: 0, isDefault: false } });
  assert.equal(t1.body.result.isDefault, true);
  assert.equal(t2.body.result.isDefault, false);

  // Updating a non-default tax must NOT turn another tax into default.
  const updNonDefault = await callHandler(taxesController.update, {
    params: { id: t2.body.result._id.toString() },
    body: { taxName: 'VAT 5% Updated', isDefault: false, enabled: true },
  });
  assert.equal(updNonDefault.statusCode, 200);
  assert.equal(await Taxes.countDocuments({ removed: false, isDefault: true }), 1);
  assert.equal((await Taxes.findById(t1.body.result._id).lean()).isDefault, true);

  // Disabling current default clears isDefault on it and promotes another enabled tax.
  const disableDefault = await callHandler(taxesController.update, {
    params: { id: t1.body.result._id.toString() },
    body: { enabled: false },
  });
  assert.equal(disableDefault.statusCode, 200);
  assert.equal(disableDefault.body.result.isDefault, false);
  assert.equal(disableDefault.body.result.enabled, false);
  assert.equal(await Taxes.countDocuments({ removed: false, isDefault: true, enabled: true }), 1);

  // Same for PaymentMode: missing description returns 400; disabling the only enabled mode returns 422.
  const missingDesc = await callHandler(paymentModeController.create, { body: { name: 'Cash', isDefault: true } });
  assert.equal(missingDesc.statusCode, 400);

  const pm1 = await callHandler(paymentModeController.create, {
    body: { name: 'Cash', description: 'Cash payments', isDefault: true },
  });
  assert.equal(pm1.statusCode, 200);
  const disableLast = await callHandler(paymentModeController.update, {
    params: { id: pm1.body.result._id.toString() },
    body: { enabled: false },
  });
  assert.equal(disableLast.statusCode, 422);
});

// ---------------------------------------------------------------------------
// POS settlement: gross total (no double-discount), negative guards, idempotency
// ---------------------------------------------------------------------------
test('POS processSale stores gross invoice total without double-discounting and blocks duplicate settlement', async () => {
  const { product } = await seedClientAndProduct({ stockQuantity: 10 });
  const pos = await POS.create({
    name: 'Main Register',
    type: 'retail',
    config: { currency: 'USD', taxRate: 10, serviceChargeRate: 0 },
    createdBy: adminId,
  });

  // Reject negative discount.
  const negDiscount = await callHandler(posController.processSale, {
    params: { id: pos._id.toString() },
    body: {
      items: [{ product: product._id.toString(), quantity: 1 }],
      discount: -20,
    },
  });
  assert.equal(negDiscount.statusCode, 200);
  // Negative discount clamped to 0: subTotal=100, tax=10, total=110.
  assert.equal(negDiscount.body.result.invoice.discount, 0);
  assert.equal(negDiscount.body.result.invoice.total, 110);

  // Reject negative payment line.
  const negPay = await callHandler(posController.processSale, {
    params: { id: pos._id.toString() },
    body: {
      items: [{ product: product._id.toString(), quantity: 1 }],
      payments: [{ method: 'cash', amount: -10 }],
    },
  });
  assert.equal(negPay.statusCode, 400);

  // Discounted sale: subTotal=100, tax=10, grossTotal=110, discount=20 => net=90 paid.
  const sale = await callHandler(posController.processSale, {
    params: { id: pos._id.toString() },
    body: {
      items: [{ product: product._id.toString(), quantity: 1 }],
      discount: 20,
      payments: [{ method: 'cash', amount: 90 }],
    },
  });
  assert.equal(sale.statusCode, 200);
  const inv = sale.body.result.invoice;
  assert.equal(inv.total, 110);
  assert.equal(inv.discount, 20);
  assert.equal(inv.credit, 90);
  assert.equal(inv.paymentStatus, 'paid');

  // Re-settling the completed order must be rejected (409).
  const dup = await callHandler(posController.processSale, {
    params: { id: pos._id.toString() },
    body: { orderId: sale.body.result.order._id.toString() },
  });
  assert.equal(dup.statusCode, 409);
  assert.equal(await POSOrder.countDocuments({ posId: pos._id, removed: false }), 2);
});
