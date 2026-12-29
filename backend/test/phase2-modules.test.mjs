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

const posController = require(resolve(backendDir, 'src/controllers/appControllers/posController/index.ts'));
const productController = require(resolve(backendDir, 'src/controllers/appControllers/productController/index.ts'));
const inventoryStockController = require(resolve(backendDir, 'src/controllers/appControllers/inventoryStockController/index.ts'));
const clientController = require(resolve(backendDir, 'src/controllers/appControllers/clientController/index.ts'));
const appApiRouter = require(resolve(backendDir, 'src/routes/appRoutes/appApi.ts'));

const Product = mongoose.model('Product');
const ProductCategory = mongoose.model('ProductCategory');
const InventoryStock = mongoose.model('InventoryStock');
const Client = mongoose.model('Client');
const Invoice = mongoose.model('Invoice');
const POS = mongoose.model('POS');
const POSOrder = mongoose.model('POSOrder');
const POSTable = mongoose.model('POSTable');
const POSShift = mongoose.model('POSShift');
const POSLoyalty = mongoose.model('POSLoyalty');
const Setting = mongoose.model('Setting');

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

before(async () => {
  mongo = await startMongo();
  await connect(mongo.uri());
});

beforeEach(async () => {
  const collections = await mongoose.connection.db.collections();
  for (const col of collections) {
    await col.deleteMany({});
  }
  await Setting.insertMany([
    { settingCategory: 'finance_settings', settingKey: 'last_invoice_number', settingValue: 0, valueType: 'number' },
    { settingCategory: 'finance_settings', settingKey: 'last_payment_number', settingValue: 0, valueType: 'number' },
    { settingCategory: 'finance_settings', settingKey: 'last_pos_order_number', settingValue: 0, valueType: 'number' },
  ]);
});

after(async () => {
  await disconnect();
  await mongo.stop();
});

test('appApi blocks raw CRUD routes for internal POS models', () => {
  const paths = appApiRouter.stack.filter((layer) => layer.route).map((layer) => layer.route.path);
  for (const forbidden of ['/posorder/create', '/postable/delete/:id', '/posshift/update/:id', '/posloyalty/list']) {
    assert.equal(paths.includes(forbidden), false, `Expected ${forbidden} not to be mounted`);
  }
  assert.equal(paths.includes('/pos/create'), true);
});

test('posController blocks cancelling completed orders, deleting occupied tables, and handles shift cashDrops & partials', async () => {
  const pos = await POS.create({
    name: 'Cafe POS',
    type: 'coffee_shop',
    config: { currency: 'USD', taxRate: 0, serviceChargeRate: 0 },
    createdBy: adminId,
  });
  const product = await Product.create({ name: 'Latte', price: 10, stockQuantity: 20, trackStock: true, createdBy: adminId });
  const table = await POSTable.create({ posId: pos._id, name: 'Table 1', number: '1', createdBy: adminId });

  // Open shift with $100 float.
  const openRes = await callHandler(posController.openShift, {
    params: { id: pos._id.toString() },
    body: { openingFloat: 100 },
  });
  assert.equal(openRes.statusCode, 200);
  const shiftId = openRes.body.result._id.toString();

  // Set a $20 cash drop (schema field is a Number) to verify expectedCash subtracts it.
  await POSShift.updateOne({ _id: shiftId }, { $set: { cashDrops: 20 } });

  // Hold an order on Table 1 -> deleting table must return 409.
  const holdRes = await callHandler(posController.holdOrder, {
    params: { id: pos._id.toString() },
    body: { tableId: table._id.toString(), items: [{ product: product._id.toString(), quantity: 1 }] },
  });
  assert.equal(holdRes.statusCode, 200);

  const delTableBlocked = await callHandler(posController.deleteTable, {
    params: { id: pos._id.toString(), tableId: table._id.toString() },
  });
  assert.equal(delTableBlocked.statusCode, 409);

  // Settle a partial cash sale ($5 of $10) -> included in live & closed shift report.
  const saleRes = await callHandler(posController.processSale, {
    params: { id: pos._id.toString() },
    body: {
      items: [{ product: product._id.toString(), quantity: 1 }],
      customerPhone: '5551234',
      customerName: 'Guest Pat',
      payments: [{ method: 'cash', amount: 5 }],
    },
  });
  assert.equal(saleRes.statusCode, 200);
  assert.equal(saleRes.body.result.paymentStatus, 'partially');
  // Partial payment must NOT award loyalty stamp.
  assert.equal(await POSLoyalty.countDocuments({ phone: '5551234' }), 0);

  // Cancelling a completed order must be rejected (409).
  const cancelCompleted = await callHandler(posController.cancelOrder, {
    params: { id: pos._id.toString(), orderId: saleRes.body.result.order._id.toString() },
  });
  assert.equal(cancelCompleted.statusCode, 409);

  // Live shift report: opening 100 + cashSales 5 - drop 20 = expectedCash 85.
  const liveRes = await callHandler(posController.getShiftReport, {
    params: { id: pos._id.toString() },
  });
  assert.equal(liveRes.body.result.live.cashSales, 5);
  assert.equal(liveRes.body.result.live.expectedCash, 85);

  // Close shift atomically: closingCash 85 => difference 0.
  const closeRes = await callHandler(posController.closeShift, {
    params: { id: pos._id.toString(), shiftId },
    body: { closingCash: 85 },
  });
  assert.equal(closeRes.statusCode, 200);
  assert.equal(closeRes.body.result.expectedCash, 85);
  assert.equal(closeRes.body.result.difference, 0);

  // Double-closing fails with 404.
  const doubleClose = await callHandler(posController.closeShift, {
    params: { id: pos._id.toString(), shiftId },
    body: { closingCash: 85 },
  });
  assert.equal(doubleClose.statusCode, 404);
});

test('posController getMenu includes uncategorized products', async () => {
  const pos = await POS.create({ name: 'Retail', type: 'retail', createdBy: adminId });
  await ProductCategory.create({ name: 'Drinks', enabled: true, createdBy: adminId });
  await Product.create({ name: 'Mystery Box', price: 15, stockQuantity: 5, trackStock: true, enabled: true, createdBy: adminId });

  const menuRes = await callHandler(posController.getMenu, { params: { id: pos._id.toString() } });
  assert.equal(menuRes.statusCode, 200);
  const allNames = menuRes.body.result.menu.flatMap((c) => c.products.map((p) => p.name));
  assert.ok(allNames.includes('Mystery Box'));
});

test('productController preserves POS fields, records opening stock, blocks direct stock mutation, and matches summary KPIs', async () => {
  const createRes = await callHandler(productController.create, {
    body: {
      name: 'Espresso',
      sku: 'ESP-1',
      price: 4,
      costPrice: 1,
      stockQuantity: 10,
      minStock: 3,
      trackStock: true,
      allowBackorder: true,
      station: 'barista',
      prepTime: 2,
    },
  });
  assert.equal(createRes.statusCode, 200);
  const p = createRes.body.result;
  assert.equal(p.allowBackorder, true);
  assert.equal(p.station, 'barista');
  assert.equal(await InventoryStock.countDocuments({ product: p._id, type: 'in', quantity: 10 }), 1);

  // Updating stockQuantity directly must be stripped.
  const updRes = await callHandler(productController.update, {
    params: { id: p._id.toString() },
    body: { name: 'Double Espresso', stockQuantity: 999, reservedQuantity: 500 },
  });
  assert.equal(updRes.statusCode, 200);
  const refreshed = await Product.findById(p._id).lean();
  assert.equal(refreshed.name, 'Double Espresso');
  assert.equal(refreshed.stockQuantity, 10);
  assert.equal(refreshed.reservedQuantity, 0);

  // Add an out-of-stock (negative) tracked product -> summary counts it in outOfStock, not lowStock or negative valuation.
  await Product.create({ name: 'Sold Out', price: 10, costPrice: 5, stockQuantity: -2, minStock: 3, trackStock: true, createdBy: adminId });
  const sumRes = await callHandler(productController.summary, {});
  assert.equal(sumRes.body.result.outOfStock, 1);
  assert.equal(sumRes.body.result.lowStock, 0);
  assert.equal(sumRes.body.result.totalStockValue, 10); // 10 * 1 + max(0, -2) * 5
});

test('inventoryStockController protects ledger immutability and searches product name + notes together', async () => {
  const prod = await Product.create({ name: 'Ceramic Mug', sku: 'MUG-01', price: 12, stockQuantity: 10, trackStock: true, createdBy: adminId });
  const adj = await callHandler(inventoryStockController.create, {
    body: { product: prod._id.toString(), type: 'in', quantity: 5, notes: 'Restock shipment' },
  });
  assert.equal(adj.statusCode, 200);

  const ledger = await InventoryStock.findOne({ product: prod._id }).lean();
  const updBlocked = await callHandler(inventoryStockController.update, { params: { id: ledger._id.toString() }, body: { quantity: 100 } });
  const delBlocked = await callHandler(inventoryStockController.delete, { params: { id: ledger._id.toString() } });
  assert.equal(updBlocked.statusCode, 403);
  assert.equal(delBlocked.statusCode, 403);

  // Search by product name when notes is also in fields (previously returned 0 because $or ran before $lookup).
  const listRes = await callHandler(inventoryStockController.list, {
    query: { q: 'Ceramic', fields: 'product.name,notes' },
  });
  assert.equal(listRes.statusCode, 200);
  assert.equal(listRes.body.result.length, 1);
});

test('clientController summary excludes soft-deleted and disabled clients from active percentage', async () => {
  const active = await Client.create({ name: 'Active Co', enabled: true, removed: false, createdBy: adminId });
  const disabled = await Client.create({ name: 'Disabled Co', enabled: false, removed: false, createdBy: adminId });
  await Invoice.insertMany([
    { createdBy: adminId, number: 1, year: 2026, date: new Date(), expiredDate: new Date(), client: active._id, total: 100, currency: 'USD', status: 'sent' },
    { createdBy: adminId, number: 2, year: 2026, date: new Date(), expiredDate: new Date(), client: disabled._id, total: 100, currency: 'USD', status: 'sent' },
  ]);

  const res = await callHandler(clientController.summary, { query: { type: 'month' } });
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.result.active, 100); // NOT 200%!
});
