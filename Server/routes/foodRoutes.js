import express from 'express';
import Food from '../models/Food.js';

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const foods = await Food.find({ available: true }).sort({ category: 1, name: 1 });
    return res.json({ foods });
  } catch {
    return res.status(500).json({ message: 'Unable to retrieve food items.' });
  }
});

export default router;
