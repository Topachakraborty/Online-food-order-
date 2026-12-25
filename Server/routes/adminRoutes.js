import express from 'express';
import mongoose from 'mongoose';
import authenticate, { requireAdmin } from '../middleware/authMiddleware.js';
import Food from '../models/Food.js';
import Order from '../models/Order.js';
import { emitOrderStatusUpdated } from '../realtime/socketServer.js';

const router = express.Router();
const statuses = ['Pending', 'Confirmed', 'Preparing', 'Out for Delivery', 'Delivered', 'Cancelled'];
router.use(authenticate, requireAdmin);

function validateFood(body) {
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim() : '';
  const category = typeof body.category === 'string' ? body.category.trim() : '';
  const image = typeof body.image === 'string' ? body.image.trim() : '';
  const price = Number(body.price);
  if (!name || !description || !category || !image || !Number.isFinite(price) || price < 0 || typeof body.available !== 'boolean') return null;
  try { const url = new URL(image); if (!['http:', 'https:'].includes(url.protocol)) return null; } catch { return null; }
  return { name, description, category, image, price, available: body.available };
}

router.get('/foods', async (req, res) => {
  try { return res.json({ foods: await Food.find().sort({ createdAt: -1 }) }); }
  catch { return res.status(500).json({ message: 'Unable to retrieve food items.' }); }
});

router.post('/foods', async (req, res) => {
  const food = validateFood(req.body);
  if (!food) return res.status(400).json({ message: 'Enter a name, description, non-negative price, category, valid image URL, and availability.' });
  try { return res.status(201).json({ food: await Food.create(food) }); }
  catch { return res.status(500).json({ message: 'Unable to create food item.' }); }
});

router.put('/foods/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid food item ID.' });
  const food = validateFood(req.body);
  if (!food) return res.status(400).json({ message: 'Enter a name, description, non-negative price, category, valid image URL, and availability.' });
  try {
    const updated = await Food.findByIdAndUpdate(req.params.id, food, { new: true, runValidators: true });
    return updated ? res.json({ food: updated }) : res.status(404).json({ message: 'Food item not found.' });
  } catch { return res.status(500).json({ message: 'Unable to update food item.' }); }
});

router.delete('/foods/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid food item ID.' });
  try {
    const deleted = await Food.findByIdAndDelete(req.params.id);
    return deleted ? res.json({ message: 'Food item deleted.' }) : res.status(404).json({ message: 'Food item not found.' });
  } catch { return res.status(500).json({ message: 'Unable to delete food item.' }); }
});

router.get('/orders', async (req, res) => {
  try { return res.json({ orders: await Order.find().sort({ createdAt: -1 }).lean() }); }
  catch { return res.status(500).json({ message: 'Unable to retrieve orders.' }); }
});

router.patch('/orders/:id/status', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid order ID.' });
  const { status } = req.body;
  if (!statuses.includes(status)) return res.status(400).json({ message: 'Invalid order status.' });
  try {
    const order = await Order.findByIdAndUpdate(req.params.id, { status }, { new: true, runValidators: true });
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    emitOrderStatusUpdated(order);
    return res.json({ order });
  } catch { return res.status(500).json({ message: 'Unable to update order status.' }); }
});

export default router;
