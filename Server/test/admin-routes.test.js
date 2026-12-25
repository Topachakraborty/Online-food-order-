import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createServer } from 'node:http';
import express from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { io as connectSocket } from 'socket.io-client';
import adminRoutes from '../routes/adminRoutes.js';
import { closeSocketServer, initializeSocketServer } from '../realtime/socketServer.js';
import Food from '../models/Food.js';
import Order from '../models/Order.js';
import User from '../models/User.js';

const secret = 'admin-route-test-secret';
const adminId = new mongoose.Types.ObjectId().toString();
const customerId = new mongoose.Types.ObjectId().toString();
const otherCustomerId = new mongoose.Types.ObjectId().toString();
const orderId = new mongoose.Types.ObjectId().toString();
const foods = new Map();
const orders = new Map();
let server;
let baseUrl;

const originalMethods = {
  userFindById: User.findById,
  foodFind: Food.find,
  foodCreate: Food.create,
  foodUpdate: Food.findByIdAndUpdate,
  foodDelete: Food.findByIdAndDelete,
  orderFind: Order.find,
  orderUpdate: Order.findByIdAndUpdate,
};

function makeQuery(value) {
  const query = {
    sort() { return query; },
    lean() { return Promise.resolve(value); },
    then(resolve, reject) { return Promise.resolve(value).then(resolve, reject); },
  };
  return query;
}

function makeFood(input) {
  return { _id: new mongoose.Types.ObjectId().toString(), createdAt: new Date(), ...input };
}

function tokenFor(id) {
  return jwt.sign({ id }, secret, { expiresIn: '5m' });
}

async function api(path, { token, ...options } = {}) {
  const headers = new Headers(options.headers || {});
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (options.body) headers.set('Content-Type', 'application/json');
  return fetch(`${baseUrl}${path}`, { ...options, headers });
}

before(async () => {
  process.env.JWT_SECRET = secret;
  foods.clear();
  orders.clear();
  orders.set(orderId, {
    _id: orderId,
    user: customerId,
    customerName: 'Test Customer',
    phone: '0123456789',
    deliveryAddress: 'Test address',
    items: [{ name: 'Test meal', price: 100, quantity: 2, subtotal: 200 }],
    total: 200,
    status: 'Pending',
    createdAt: new Date(),
  });

  User.findById = (id) => ({
    select: async () => {
      if (id === adminId) return { _id: adminId, role: 'admin' };
      if (id === customerId) return { _id: customerId, role: 'customer' };
      if (id === otherCustomerId) return { _id: otherCustomerId, role: 'customer' };
      return null;
    },
  });
  Food.find = () => makeQuery([...foods.values()].sort((a, b) => b.createdAt - a.createdAt));
  Food.create = async (food) => {
    const created = makeFood(food);
    foods.set(created._id, created);
    return created;
  };
  Food.findByIdAndUpdate = async (id, update) => {
    const existing = foods.get(id);
    if (!existing) return null;
    const updated = { ...existing, ...update };
    foods.set(id, updated);
    return updated;
  };
  Food.findByIdAndDelete = async (id) => {
    const existing = foods.get(id) || null;
    foods.delete(id);
    return existing;
  };
  Order.find = () => makeQuery([...orders.values()].sort((a, b) => b.createdAt - a.createdAt));
  Order.findByIdAndUpdate = async (id, update) => {
    const existing = orders.get(id);
    if (!existing) return null;
    const updated = { ...existing, ...update };
    orders.set(id, updated);
    return updated;
  };

  const app = express();
  app.use(express.json());
  app.use('/api/admin', adminRoutes);
  server = createServer(app);
  initializeSocketServer(server);
  server.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api/admin`;
});

after(async () => {
  await closeSocketServer();
  User.findById = originalMethods.userFindById;
  Food.find = originalMethods.foodFind;
  Food.create = originalMethods.foodCreate;
  Food.findByIdAndUpdate = originalMethods.foodUpdate;
  Food.findByIdAndDelete = originalMethods.foodDelete;
  Order.find = originalMethods.orderFind;
  Order.findByIdAndUpdate = originalMethods.orderUpdate;
});

test('admin food CRUD and availability management', async () => {
  const adminToken = tokenFor(adminId);
  const foodInput = {
    name: 'Test Bowl',
    description: 'A test menu item',
    price: 250,
    category: 'Test',
    image: 'https://example.com/food.jpg',
    available: true,
  };

  const createResponse = await api('/foods', {
    token: adminToken,
    method: 'POST',
    body: JSON.stringify(foodInput),
  });
  assert.equal(createResponse.status, 201);
  const { food: created } = await createResponse.json();

  const readResponse = await api('/foods', { token: adminToken });
  assert.equal(readResponse.status, 200);
  assert.equal((await readResponse.json()).foods[0]._id, created._id);

  const updateResponse = await api(`/foods/${created._id}`, {
    token: adminToken,
    method: 'PUT',
    body: JSON.stringify({ ...foodInput, name: 'Updated Bowl', available: false }),
  });
  assert.equal(updateResponse.status, 200);
  const { food: updated } = await updateResponse.json();
  assert.equal(updated.name, 'Updated Bowl');
  assert.equal(updated.available, false);

  const deleteResponse = await api(`/foods/${created._id}`, { token: adminToken, method: 'DELETE' });
  assert.equal(deleteResponse.status, 200);
  const missingResponse = await api(`/foods/${created._id}`, { token: adminToken, method: 'PUT', body: JSON.stringify(foodInput) });
  assert.equal(missingResponse.status, 404);
});

test('admin can view order details and update order status', async () => {
  const adminToken = tokenFor(adminId);
  const socketOrigin = new URL(baseUrl).origin;
  const customerSocket = connectSocket(socketOrigin, {
    auth: { token: tokenFor(customerId) },
    transports: ['websocket'],
  });
  const otherCustomerSocket = connectSocket(socketOrigin, {
    auth: { token: tokenFor(otherCustomerId) },
    transports: ['websocket'],
  });
  await Promise.all([
    new Promise((resolve, reject) => {
      customerSocket.once('connect', resolve);
      customerSocket.once('connect_error', reject);
    }),
    new Promise((resolve, reject) => {
      otherCustomerSocket.once('connect', resolve);
      otherCustomerSocket.once('connect_error', reject);
    }),
  ]);
  const invalidTokenSocket = connectSocket(socketOrigin, {
    auth: { token: 'invalid-token' },
    transports: ['websocket'],
    reconnection: false,
  });
  const authenticationError = await new Promise((resolve) => {
    invalidTokenSocket.once('connect_error', resolve);
  });
  assert.match(authenticationError.message, /invalid or expired/i);
  invalidTokenSocket.disconnect();

  const listResponse = await api('/orders', { token: adminToken });
  assert.equal(listResponse.status, 200);
  const { orders: listedOrders } = await listResponse.json();
  assert.equal(listedOrders[0]._id, orderId);
  assert.equal(listedOrders[0].items[0].name, 'Test meal');

  let otherCustomerReceivedUpdate = false;
  otherCustomerSocket.on('order:status-updated', () => { otherCustomerReceivedUpdate = true; });
  const statusUpdate = new Promise((resolve) => customerSocket.once('order:status-updated', resolve));
  const updateResponse = await api(`/orders/${orderId}/status`, {
    token: adminToken,
    method: 'PATCH',
    body: JSON.stringify({ status: 'Preparing' }),
  });
  assert.equal(updateResponse.status, 200);
  assert.equal((await updateResponse.json()).order.status, 'Preparing');
  const emittedUpdate = await statusUpdate;
  assert.equal(emittedUpdate.orderId, orderId);
  assert.equal(emittedUpdate.status, 'Preparing');
  await new Promise((resolve) => setTimeout(resolve, 25));
  assert.equal(otherCustomerReceivedUpdate, false);

  const invalidResponse = await api(`/orders/${orderId}/status`, {
    token: adminToken,
    method: 'PATCH',
    body: JSON.stringify({ status: 'Unknown' }),
  });
  assert.equal(invalidResponse.status, 400);
  customerSocket.disconnect();
  otherCustomerSocket.disconnect();
});

test('customers and unauthenticated visitors cannot access admin APIs', async () => {
  const anonymousResponse = await api('/foods');
  assert.equal(anonymousResponse.status, 401);

  const customerToken = tokenFor(customerId);
  const customerFoodResponse = await api('/foods', { token: customerToken });
  assert.equal(customerFoodResponse.status, 403);

  const customerOrderResponse = await api(`/orders/${orderId}/status`, {
    token: customerToken,
    method: 'PATCH',
    body: JSON.stringify({ status: 'Delivered' }),
  });
  assert.equal(customerOrderResponse.status, 403);
  assert.equal(orders.get(orderId).status, 'Preparing');
});
