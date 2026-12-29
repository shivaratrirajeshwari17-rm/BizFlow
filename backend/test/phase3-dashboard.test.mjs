import assert from 'node:assert/strict';
import test, { after, before, beforeEach } from 'node:test';
import { backendDir, require } from './load-source.mjs';
import { resolve } from 'node:path';
import { connect, disconnect, startMongo } from './setup/helpers/mongo.mjs';

const mongoose = require('mongoose');
const { globSync } = require('glob');

for (const filePath of globSync('**/*.ts', {
  cwd: resolve(backendDir, 'src/models'),
  absolute: true,
  ignore: ['utils/**'],
})) {
  require(filePath);
}

const dashboardController = require(resolve(backendDir, 'src/controllers/coreControllers/dashboardController/index.ts'));
const invoiceSummary = require(resolve(backendDir, 'src/controllers/appControllers/invoiceController/summary.ts'));
const paymentSummary = require(resolve(backendDir, 'src/controllers/appControllers/paymentController/summary.ts'));

const Product = mongoose.model('Product');
const Client = mongoose.model('Client');
const Invoice = mongoose.model('Invoice');
const Payment = mongoose.model('Payment');
const PaymentMode = mongoose.model('PaymentMode');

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
  };
}

async function callHandler(handler, { query = {} } = {}) {
  const req = { query, admin: { _id: adminId } };
  const res = mockRes();
  await handler(req, res);
  return res;
}

before(async () => {
  mongo = await startMongo();
  await connect(mongo.uri());
});

beforeEach(async () => {
  const collections = await mongoose.connection.db.collections();
  for (const col of collections) {
    await col.deleteMany({});
  }
});

after(async () => {
  await disconnect();
  await mongo.stop();
});

test('dashboard getOverview calculates net revenue, excludes non-active statuses from AR, and catches last-ms of previous month', async () => {
  const client = await Client.create({ name: 'Beta LLC', createdBy: adminId });
  const now = new Date();
  const lastMsOfPrevMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
  const pastDue = new Date(now.getTime() - 10 * 86400000);

  await Invoice.insertMany([
    // Active this month: gross 200 - discount 50 = net 150, credit 30 => outstanding 120, overdue 120
    {
      createdBy: adminId, number: 1, year: 2026, date: now, expiredDate: pastDue, client: client._id,
      total: 200, discount: 50, credit: 30, currency: 'USD', status: 'sent', paymentStatus: 'partially', created: now,
    },
    // Draft / Cancelled / Refunded: MUST be excluded from revenue, outstanding, and overdue
    {
      createdBy: adminId, number: 2, year: 2026, date: now, expiredDate: pastDue, client: client._id,
      total: 999, discount: 0, credit: 0, currency: 'USD', status: 'draft', paymentStatus: 'unpaid', created: now,
    },
    {
      createdBy: adminId, number: 3, year: 2026, date: now, expiredDate: pastDue, client: client._id,
      total: 500, discount: 0, credit: 0, currency: 'USD', status: 'cancelled', paymentStatus: 'unpaid', created: now,
    },
    // Last millisecond of previous month: gross 100 - discount 0 = 100
    {
      createdBy: adminId, number: 4, year: 2026, date: lastMsOfPrevMonth, expiredDate: now, client: client._id,
      total: 100, discount: 0, credit: 100, currency: 'USD', status: 'sent', paymentStatus: 'paid', created: lastMsOfPrevMonth,
    },
  ]);

  const res = await callHandler(dashboardController.getOverview);
  assert.equal(res.statusCode, 200);
  const { revenue, outstanding, overdue } = res.body.result;
  assert.equal(revenue.thisMonth, 150);
  assert.equal(revenue.lastMonth, 100);
  assert.equal(revenue.changePercent, 50);
  assert.equal(outstanding.amount, 120);
  assert.equal(outstanding.count, 1);
  assert.equal(overdue.amount, 120);
  assert.equal(overdue.count, 1);
});

test('dashboard getRevenueChart, getTopProducts, getLowStockAlerts, getInventoryValuation, getPaymentBreakdown, getTopCustomers', async () => {
  const client = await Client.create({ name: 'Top Buyer', email: 'top@example.com', createdBy: adminId });
  const cashMode = await PaymentMode.create({ name: 'Cash', description: 'Cash', createdBy: adminId });
  const cardMode = await PaymentMode.create({ name: 'Card', description: 'Card', createdBy: adminId });

  const prodA = await Product.create({
    name: 'Alpha', sku: 'A-1', price: 100, costPrice: 40, stockQuantity: 10, reservedQuantity: 3, minStock: 8, trackStock: true, createdBy: adminId,
  });
  await Product.create({
    name: 'Negative Item', sku: 'N-1', price: 50, costPrice: 20, stockQuantity: -2, reservedQuantity: 0, minStock: 5, trackStock: true, createdBy: adminId,
  });

  const now = new Date();
  const inv = await Invoice.create({
    createdBy: adminId, number: 1, year: 2026, date: now, expiredDate: now, client: client._id,
    items: [{ product: prodA._id, itemName: 'Alpha', quantity: 2, price: 100, total: 200 }],
    subTotal: 200, taxTotal: 0, total: 200, discount: 20, credit: 180, currency: 'USD', status: 'sent', paymentStatus: 'paid', created: now,
  });
  // Guest sale must NOT appear in topCustomers
  await Invoice.create({
    createdBy: adminId, number: 2, year: 2026, date: now, expiredDate: now, isGuest: true,
    items: [{ product: prodA._id, itemName: 'Alpha', quantity: 5, price: 100, total: 500 }],
    subTotal: 500, taxTotal: 0, total: 500, discount: 0, credit: 500, currency: 'USD', status: 'sent', paymentStatus: 'paid', created: now,
  });

  await Payment.insertMany([
    { createdBy: adminId, number: 1, client: client._id, invoice: inv._id, paymentMode: cashMode._id, date: now, amount: 120, currency: 'USD', created: now },
    { createdBy: adminId, number: 2, client: client._id, invoice: inv._id, paymentMode: cardMode._id, date: now, amount: 60, currency: 'USD', created: now },
  ]);

  // Revenue chart (single aggregation, 12 months)
  const chart = await callHandler(dashboardController.getRevenueChart);
  assert.equal(chart.body.result.labels.length, 12);
  assert.equal(chart.body.result.data[11], 680); // net 180 + 500

  // Top products projects computed availableQuantity = 10 - 3 = 7
  const topProd = await callHandler(dashboardController.getTopProducts, { query: { limit: '0', days: '99999' } });
  assert.equal(topProd.statusCode, 200);
  assert.equal(topProd.body.result[0].availableQuantity, 7);

  // Low stock alerts includes negative stock under outOfStock
  const alerts = await callHandler(dashboardController.getLowStockAlerts);
  assert.equal(alerts.body.result.summary.outOfStock, 1);
  assert.equal(alerts.body.result.outOfStock[0].name, 'Negative Item');

  // Valuation clamps negative stock to 0 and returns numeric marginPercent
  const val = await callHandler(dashboardController.getInventoryValuation);
  assert.equal(val.body.result.summary.totalCostValue, 400); // 10*40 + 0*20
  assert.equal(typeof val.body.result.summary.marginPercent, 'number');

  // Payment breakdown groups by PaymentMode name, never 'Unknown'
  const payBreak = await callHandler(dashboardController.getPaymentBreakdown);
  assert.equal(payBreak.body.result.total, 180);
  const methods = payBreak.body.result.breakdown.map((b) => b.method).sort();
  assert.deepEqual(methods, ['Card', 'Cash']);
  assert.equal(typeof payBreak.body.result.breakdown[0].percentage, 'number');

  // Top customers excludes guest invoices and sums net revenue (180, not 200)
  const topCust = await callHandler(dashboardController.getTopCustomers);
  assert.equal(topCust.body.result.length, 1);
  assert.equal(topCust.body.result[0].name, 'Top Buyer');
  assert.equal(topCust.body.result[0].totalSpent, 180);
});

test('invoice and payment summaries handle empty DB and respect date filters', async () => {
  const emptyInv = await callHandler(invoiceSummary, { query: { type: 'month' } });
  assert.equal(emptyInv.statusCode, 200);
  assert.equal(emptyInv.body.result.total, 0);
  assert.equal(emptyInv.body.result.total_undue, 0);

  const client = await Client.create({ name: 'Date Client', createdBy: adminId });
  const now = new Date();
  const lastYear = new Date(now.getFullYear() - 1, now.getMonth(), 15);
  await Invoice.insertMany([
    { createdBy: adminId, number: 1, year: 2026, date: now, expiredDate: new Date(now.getTime() - 86400000), client: client._id, total: 100, discount: 10, credit: 20, currency: 'USD', status: 'sent', paymentStatus: 'partially' },
    { createdBy: adminId, number: 2, year: 2025, date: lastYear, expiredDate: lastYear, client: client._id, total: 500, discount: 0, credit: 0, currency: 'USD', status: 'sent', paymentStatus: 'unpaid' },
  ]);

  const monthInv = await callHandler(invoiceSummary, { query: { type: 'month' } });
  assert.equal(monthInv.body.result.total, 90);
  assert.equal(monthInv.body.result.total_undue, 70);
  const overdueEntry = monthInv.body.result.performance.find((p) => p.status === 'overdue');
  assert.equal(overdueEntry?.count, 1);

  await Payment.insertMany([
    { createdBy: adminId, number: 1, client: client._id, invoice: new mongoose.Types.ObjectId(), date: now, amount: 40, currency: 'USD' },
    { createdBy: adminId, number: 2, client: client._id, invoice: new mongoose.Types.ObjectId(), date: lastYear, amount: 300, currency: 'USD' },
  ]);

  const monthPay = await callHandler(paymentSummary, { query: { type: 'month' } });
  assert.equal(monthPay.body.result.count, 1);
  assert.equal(monthPay.body.result.total, 40);
});
