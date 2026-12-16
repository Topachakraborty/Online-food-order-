import Food from '../models/Food.js';

// Preserve the six items that were originally part of the customer menu, now as real MongoDB records.
const initialFoods = [
  { name: 'Cheesy Pepperoni Pizza', description: 'Loaded with pepperoni and stretchy mozzarella.', price: 650, category: 'Pizza', image: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=600&q=80' },
  { name: 'Classic Beef Burger', description: 'Juicy beef patty, fresh lettuce and house sauce.', price: 320, category: 'Burger', image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=600&q=80' },
  { name: 'Crispy Fried Chicken', description: 'Golden, crunchy chicken with a spicy kick.', price: 420, category: 'Chicken', image: 'https://images.unsplash.com/photo-1569058242253-92a9c755a0ec?auto=format&fit=crop&w=600&q=80' },
  { name: 'Chicken Chow Mein', description: 'Wok-tossed noodles with tender chicken and veg.', price: 280, category: 'Noodles', image: 'https://images.unsplash.com/photo-1552611052-33e04de081de?auto=format&fit=crop&w=600&q=80' },
  { name: 'Chocolate Brownie', description: 'Warm chocolate brownie served with ice cream.', price: 220, category: 'Dessert', image: 'https://images.unsplash.com/photo-1534352956036-cd81e27dd615?auto=format&fit=crop&w=600&q=80' },
  { name: 'Mango Smoothie', description: 'A cool, creamy treat made with ripe mangoes.', price: 180, category: 'Drinks', image: 'https://images.unsplash.com/photo-1621506289937-a8e4df240d0b?auto=format&fit=crop&w=600&q=80' },
];

export async function seedInitialFoods() {
  if (await Food.exists()) return;
  await Food.insertMany(initialFoods);
}
