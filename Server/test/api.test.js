import { afterAll, beforeAll, beforeEach, expect, jest, test } from '@jest/globals';
import { createServer } from 'node:http';
import express from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import { io as connectSocket } from 'socket.io-client';
import adminRoutes from '../routes/adminRoutes.js';
import authRoutes from '../routes/authRoutes.js';
import orderRoutes from '../routes/orderRoutes.js';
import { closeSocketServer, initializeSocketServer } from '../realtime/socketServer.js';
import Food from '../models/Food.js';
import Order from '../models/Order.js';
import User from '../models/User.js';

const secret = 'jest-api-test-secret';
const adminId = new mongoose.Types.ObjectId().toString();
const customerId = new mongoose.Types.ObjectId().toString();
const otherCustomerId = new mongoose.Types.ObjectId().toString();
const orderId = new mongoose.Types.ObjectId().toString();
const foods = new Map();
const orders = new Map();
const users = new Map();
let server;

const originalMethods = {
  userFindOne: User.findOne,
  userFindById: User.findById,
  userCreate: User.create,
  foodFind: Food.find,
  foodCreate: Food.create,
  foodUpdate: Food.findByIdAndUpdate,
  foodDelete: Food.findByIdAndDelete,
  orderFind: Order.find,
  orderCreate: Order.create,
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

function userById(id) {
  return [...users.values()].find((user) => user._id.toString() === id.toString()) || null;
}

function tokenFor(id) {
  return jwt.sign({ id }, secret, { expiresIn: '5m' });
}

function addUser({ id, name, email, password = 'secret-password', role = 'customer' }) {
  const user = {
    _id: id,
    name,
    email,
    password,
    role,
    comparePassword: async (candidate) => candidate === password,
  };
  users.set(email, user);
  return user;
}

function makeFood(input) {
  return { _id: new mongoose.Types.ObjectId().toString(), createdAt: new Date(), ...input };
}

function seedOrder({ id = orderId, user = customerId, status = 'Pending' } = {}) {
  const order = {
    _id: id,
    user,
    customerName: 'Test Customer',
    phone: '0123456789',
    deliveryAddress: 'Test address',
    items: [{ name: 'Test meal', price: 100, quantity: 2, subtotal: 200 }],
    total: 200,
    status,
    createdAt: new Date(),
  };
  orders.set(id, order);
  return order;
}

beforeAll(async () => {
  process.env.JWT_SECRET = secret;
  User.findOne = jest.fn(({ email }) => Promise.resolve(users.get(email) || null));
  User.findById = jest.fn((id) => ({ select: async () => userById(id) }));
  User.create = jest.fn(async (input) => addUser({ id: new mongoose.Types.ObjectId(), ...input }));
  Food.find = jest.fn(() => makeQuery([...foods.values()].sort((a, b) => b.createdAt - a.createdAt)));
  Food.create = jest.fn(async (food) => {
    const created = makeFood(food);
    foods.set(created._id, created);
    return created;
  });
  Food.findByIdAndUpdate = jest.fn(async (id, update) => {
    const existing = foods.get(id);
    if (!existing) return null;
    const updated = { ...existing, ...update };
    foods.set(id, updated);
    return updated;
  });
  Food.findByIdAndDelete = jest.fn(async (id) => {
    const existing = foods.get(id) || null;
    foods.delete(id);
    return existing;
  });
  Order.find = jest.fn((filter = {}) => {
    const matchingOrders = [...orders.values()].filter((order) => !filter.user || order.user.toString() === filter.user.toString());
    return makeQuery(matchingOrders.sort((a, b) => b.createdAt - a.createdAt));
  });
  Order.create = jest.fn(async (input) => {
    const created = { _id: new mongoose.Types.ObjectId(), status: 'Pending', createdAt: new Date(), ...input };
    orders.set(created._id.toString(), created);
    return created;
  });
  Order.findByIdAndUpdate = jest.fn(async (id, update) => {
    const existing = orders.get(id);
    if (!existing) return null;
    const updated = { ...existing, ...update, updatedAt: new Date() };
    orders.set(id, updated);
    return updated;
  });

  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  app.use('/api/orders', orderRoutes);
  app.use('/api/admin', adminRoutes);
  server = createServer(app);
  initializeSocketServer(server);
  server.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
});

beforeEach(() => {
  jest.clearAllMocks();
  foods.clear();
  orders.clear();
  users.clear();
  addUser({ id: new mongoose.Types.ObjectId(adminId), name: 'Test Admin', email: 'admin@example.com', role: 'admin' });
  addUser({ id: new mongoose.Types.ObjectId(customerId), name: 'Test Customer', email: 'customer@example.com' });
  addUser({ id: new mongoose.Types.ObjectId(otherCustomerId), name: 'Other Customer', email: 'other@example.com' });
  seedOrder();
});

afterAll(async () => {
  await closeSocketServer();
  User.findOne = originalMethods.userFindOne;
  User.findById = originalMethods.userFindById;
  User.create = originalMethods.userCreate;
  Food.find = originalMethods.foodFind;
  Food.create = originalMethods.foodCreate;
  Food.findByIdAndUpdate = originalMethods.foodUpdate;
  Food.findByIdAndDelete = originalMethods.foodDelete;
  Order.find = originalMethods.orderFind;
  Order.create = originalMethods.orderCreate;
  Order.findByIdAndUpdate = originalMethods.orderUpdate;
});

test('users can register and log in to receive a JWT', async () => {
  const registration = await request(server)
    .post('/api/auth/register')
    .send({ name: 'New Customer', email: 'new@example.com', password: 'secret-password' });

  expect(registration.status).toBe(201);
  expect(registration.body.user.email).toBe('new@example.com');

  const login = await request(server)
    .post('/api/auth/login')
    .send({ email: 'new@example.com', password: 'secret-password' });

  expect(login.status).toBe(200);
  expect(typeof login.body.token).toBe('string');
  expect(jwt.verify(login.body.token, secret).id).toBe(registration.body.user.id.toString());
});

test('customers can create orders and anonymous requests are rejected', async () => {
  const orderInput = {
    name: 'Test Customer',
    phone: '0123456789',
    address: 'Test address',
    items: [{ name: 'Test meal', price: 100, quantity: 2, subtotal: 200 }],
    total: 200,
  };

  const anonymousResponse = await request(server).post('/api/orders').send(orderInput);
  expect(anonymousResponse.status).toBe(401);

  const response = await request(server)
    .post('/api/orders')
    .set('Authorization', `Bearer ${tokenFor(customerId)}`)
    .send(orderInput);

  expect(response.status).toBe(201);
  expect(response.body.order.user.toString()).toBe(customerId);
  expect(Order.create).toHaveBeenCalledWith(expect.objectContaining({ user: customerId, total: 200 }));
});

test('customers can only list their own orders', async () => {
  const otherOrderId = new mongoose.Types.ObjectId().toString();
  seedOrder({ id: otherOrderId, user: otherCustomerId });

  const response = await request(server)
    .get('/api/orders')
    .set('Authorization', `Bearer ${tokenFor(customerId)}`);

  expect(response.status).toBe(200);
  expect(response.body.orders.map((order) => order._id.toString())).toEqual([orderId]);
  expect(Order.find).toHaveBeenCalledWith({ user: customerId });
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

  const createResponse = await request(server)
    .post('/api/admin/foods')
    .set('Authorization', `Bearer ${adminToken}`)
    .send(foodInput);
  expect(createResponse.status).toBe(201);
  const created = createResponse.body.food;

  const readResponse = await request(server)
    .get('/api/admin/foods')
    .set('Authorization', `Bearer ${adminToken}`);
  expect(readResponse.status).toBe(200);
  expect(readResponse.body.foods[0]._id).toBe(created._id);

  const updateResponse = await request(server)
    .put(`/api/admin/foods/${created._id}`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ ...foodInput, name: 'Updated Bowl', available: false });
  expect(updateResponse.status).toBe(200);
  expect(updateResponse.body.food).toMatchObject({ name: 'Updated Bowl', available: false });

  const deleteResponse = await request(server)
    .delete(`/api/admin/foods/${created._id}`)
    .set('Authorization', `Bearer ${adminToken}`);
  expect(deleteResponse.status).toBe(200);
  const missingResponse = await request(server)
    .put(`/api/admin/foods/${created._id}`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send(foodInput);
  expect(missingResponse.status).toBe(404);
});

test('admin status changes emit Socket.IO updates only to the order owner', async () => {
  const socketOrigin = `http://127.0.0.1:${server.address().port}`;
  const customerSocket = connectSocket(socketOrigin, {
    auth: { token: tokenFor(customerId) },
    transports: ['websocket'],
  });
  const otherCustomerSocket = connectSocket(socketOrigin, {
    auth: { token: tokenFor(otherCustomerId) },
    transports: ['websocket'],
  });

  try {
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
    try {
      const authenticationError = await new Promise((resolve) => {
        invalidTokenSocket.once('connect_error', resolve);
      });
      expect(authenticationError.message).toMatch(/invalid or expired/i);
    } finally {
      invalidTokenSocket.disconnect();
    }

    const listedOrders = await request(server)
      .get('/api/admin/orders')
      .set('Authorization', `Bearer ${tokenFor(adminId)}`);
    expect(listedOrders.status).toBe(200);
    expect(listedOrders.body.orders[0]._id).toBe(orderId);

    let otherCustomerReceivedUpdate = false;
    otherCustomerSocket.on('order:status-updated', () => { otherCustomerReceivedUpdate = true; });
    const statusUpdate = new Promise((resolve) => customerSocket.once('order:status-updated', resolve));
    const response = await request(server)
      .patch(`/api/admin/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${tokenFor(adminId)}`)
      .send({ status: 'Preparing' });

    expect(response.status).toBe(200);
    await expect(statusUpdate).resolves.toMatchObject({ orderId, status: 'Preparing' });
    await new Promise((resolve) => setTimeout(resolve, 25));
    expect(otherCustomerReceivedUpdate).toBe(false);

    const invalidStatus = await request(server)
      .patch(`/api/admin/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${tokenFor(adminId)}`)
      .send({ status: 'Unknown' });
    expect(invalidStatus.status).toBe(400);
  } finally {
    customerSocket.disconnect();
    otherCustomerSocket.disconnect();
  }
});

test('unauthenticated visitors and customers cannot use admin APIs', async () => {
  const anonymousResponse = await request(server).get('/api/admin/foods');
  expect(anonymousResponse.status).toBe(401);

  const customerResponse = await request(server)
    .get('/api/admin/foods')
    .set('Authorization', `Bearer ${tokenFor(customerId)}`);
  expect(customerResponse.status).toBe(403);

  const updateResponse = await request(server)
    .patch(`/api/admin/orders/${orderId}/status`)
    .set('Authorization', `Bearer ${tokenFor(customerId)}`)
    .send({ status: 'Delivered' });
  expect(updateResponse.status).toBe(403);
  expect(orders.get(orderId).status).toBe('Pending');
});
