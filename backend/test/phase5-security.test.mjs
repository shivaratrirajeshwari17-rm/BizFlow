import assert from 'node:assert/strict';
import test, { after, before, beforeEach } from 'node:test';
import { backendDir, require } from './load-source.mjs';
import { resolve } from 'node:path';
import { connect, disconnect, startMongo } from './setup/helpers/mongo.mjs';

const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const { globSync } = require('glob');

for (const filePath of globSync('**/*.ts', {
  cwd: resolve(backendDir, 'src/models'),
  absolute: true,
  ignore: ['utils/**'],
})) {
  require(filePath);
}

const { createCorsOptions } = require(resolve(backendDir, 'src/config/cors.ts'));
const { timeRange } = require(resolve(backendDir, 'src/helpers.ts'));
const isValidAuthToken = require(resolve(backendDir, 'src/controllers/middlewaresControllers/createAuthMiddleware/isValidAuthToken.ts'));
const updatePassword = require(resolve(backendDir, 'src/controllers/middlewaresControllers/createUserController/updatePassword.ts'));
const updateManySetting = require(resolve(backendDir, 'src/controllers/coreControllers/settingController/updateManySetting.ts'));
const readBySettingKey = require(resolve(backendDir, 'src/controllers/coreControllers/settingController/readBySettingKey.ts'));
const listBySettingKey = require(resolve(backendDir, 'src/controllers/coreControllers/settingController/listBySettingKey.ts'));
const paginatedList = require(resolve(backendDir, 'src/controllers/middlewaresControllers/createCRUDController/paginatedList.ts'));
const downloadPdf = require(resolve(backendDir, 'src/handlers/downloadHandler/downloadPdf.ts'));
const { productionErrors } = require(resolve(backendDir, 'src/handlers/errorHandlers.ts'));

const Admin = mongoose.model('Admin');
const AdminPassword = mongoose.model('AdminPassword');
const Setting = mongoose.model('Setting');
const Client = mongoose.model('Client');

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

before(async () => {
  process.env.JWT_SECRET = 'phase5-test-secret';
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

test('CORS enforces CORS_ORIGINS allowlist when configured', () => {
  const prev = process.env.CORS_ORIGINS;
  process.env.CORS_ORIGINS = 'https://bizflow-frontend-2raq.onrender.com, http://localhost:3000';
  try {
    const options = createCorsOptions();
    const check = (origin) => {
      let allow;
      options.origin(origin, (err, result) => {
        assert.equal(err, null);
        allow = result;
      });
      return allow;
    };
    assert.equal(check('https://bizflow-frontend-2raq.onrender.com'), true);
    assert.equal(check('http://localhost:3000'), true);
    assert.equal(check('https://evil.example'), false);
    assert.equal(check(undefined), true);
  } finally {
    if (prev === undefined) delete process.env.CORS_ORIGINS;
    else process.env.CORS_ORIGINS = prev;
  }
});

test('helpers.timeRange works without ReferenceError on moment', () => {
  const range = timeRange('2026-01-01T09:00:00Z', '2026-01-01T11:00:00Z', 'HH:mm', 60);
  assert.equal(range.length, 2);
});

test('isValidAuthToken enforces Bearer scheme and rejects disabled accounts', async () => {
  const admin = await Admin.create({ email: 'owner@bizflow.test', name: 'Owner', enabled: false });
  const token = jwt.sign({ id: admin._id.toString(), sessionVersion: 0 }, process.env.JWT_SECRET);
  await AdminPassword.create({ user: admin._id, password: 'x', salt: 'y', loggedSessions: [token], sessionVersion: 0 });

  const noBearerRes = mockRes();
  await isValidAuthToken({ headers: { authorization: `Token ${token}` } }, noBearerRes, () => {}, { userModel: 'Admin' });
  assert.equal(noBearerRes.statusCode, 401);

  const disabledRes = mockRes();
  await isValidAuthToken({ headers: { authorization: `Bearer ${token}` } }, disabledRes, () => {}, { userModel: 'Admin' });
  assert.equal(disabledRes.statusCode, 403);
});

test('updatePassword rejects non-string password and revokes existing sessions', async () => {
  const admin = await Admin.create({ email: 'user@bizflow.test', name: 'User', enabled: true });
  await AdminPassword.create({ user: admin._id, password: 'old', salt: 's', loggedSessions: ['tok1'], sessionVersion: 0 });

  const badRes = mockRes();
  await updatePassword('Admin', { admin, params: { id: admin._id.toString() }, body: { password: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] } }, badRes);
  assert.equal(badRes.statusCode, 400);
  assert.equal(badRes.body.success, false);

  const okRes = mockRes();
  await updatePassword('Admin', { admin, params: { id: admin._id.toString() }, body: { password: 'NewStrongPassword123' } }, okRes);
  assert.equal(okRes.statusCode, 200);

  const updated = await AdminPassword.findOne({ user: admin._id }).lean();
  assert.deepEqual(updated.loggedSessions, []);
  assert.equal(updated.sessionVersion, 1);
});

test('settings endpoints enforce isPrivate and block non-string operator keys', async () => {
  await Setting.insertMany([
    { settingCategory: 'app_settings', settingKey: 'public_key', settingValue: 'hello', isPrivate: false },
    { settingCategory: 'app_settings', settingKey: 'secret_key', settingValue: 'hidden', isPrivate: true },
  ]);

  const readPriv = mockRes();
  await readBySettingKey({ params: { settingKey: 'secret_key' } }, readPriv);
  assert.equal(readPriv.statusCode, 404);

  const listRes = mockRes();
  await listBySettingKey({ query: { settingKeyArray: 'public_key,secret_key' } }, listRes);
  assert.equal(listRes.statusCode, 200);
  assert.equal(listRes.body.result.length, 1);
  assert.equal(listRes.body.result[0].settingKey, 'public_key');

  const injRes = mockRes();
  await updateManySetting({ body: { settings: [{ settingKey: { $ne: '' }, settingValue: 'pwn' }] } }, injRes);
  assert.equal(injRes.statusCode, 400);
});

test('paginatedList blocks filtering protected fields like removed/isPrivate', async () => {
  const res = mockRes();
  await paginatedList(Client, { query: { filter: 'removed', equal: 'true' } }, res);
  assert.equal(res.statusCode, 400);
});

test('downloadPdf rejects non-allowlisted models and invalid IDs', async () => {
  const badModel = mockRes();
  await downloadPdf({}, badModel, { directory: 'admin', id: new mongoose.Types.ObjectId().toString() });
  assert.equal(badModel.statusCode, 404);

  const badId = mockRes();
  await downloadPdf({}, badId, { directory: 'invoice', id: 'not-an-objectid' });
  assert.equal(badId.statusCode, 400);
});

test('productionErrors honors 4xx status and does not leak raw error objects', () => {
  const badJsonRes = mockRes();
  productionErrors({ status: 400, message: 'Invalid JSON', stack: 'secret stack' }, {}, badJsonRes, () => {});
  assert.equal(badJsonRes.statusCode, 400);
  assert.equal(badJsonRes.body.error, undefined);

  const crashRes = mockRes();
  productionErrors(new Error('DB password leaked'), {}, crashRes, () => {});
  assert.equal(crashRes.statusCode, 500);
  assert.equal(crashRes.body.message, 'Internal server error');
  assert.equal(crashRes.body.error, undefined);
});
