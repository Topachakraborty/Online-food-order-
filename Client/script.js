// Mobile navigation menu
const menuToggle = document.querySelector('.menu-toggle');
const navLinks = document.querySelector('.nav-links');

menuToggle.addEventListener('click', () => {
  const isOpen = navLinks.classList.toggle('open');
  menuToggle.setAttribute('aria-expanded', isOpen);
  menuToggle.setAttribute('aria-label', isOpen ? 'Close navigation menu' : 'Open navigation menu');
});

// Close the mobile menu after choosing a link.
document.querySelectorAll('.nav-links a').forEach((link) => {
  link.addEventListener('click', () => {
    navLinks.classList.remove('open');
    menuToggle.setAttribute('aria-expanded', 'false');
  });
});

const toast = document.querySelector('.toast');
const foodGrid = document.querySelector('#food-grid');
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

async function loadMenu() {
  try {
    const response = await fetch(window.FOODIE_API_CONFIG.endpoints.foods);
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || 'Unable to load menu.');
    if (!data.foods?.length) { foodGrid.innerHTML = '<p>No available food items yet.</p>'; return; }
    foodGrid.innerHTML = data.foods.map((food) => `<article class="food-card"><div class="food-image"><img src="${escapeHtml(food.image)}" alt="${escapeHtml(food.name)}"><span>${escapeHtml(food.category)}</span></div><div class="food-info"><h3>${escapeHtml(food.name)}</h3><p>${escapeHtml(food.description)}</p><div class="food-bottom"><strong>৳ ${Number(food.price).toLocaleString()}</strong><button class="add-cart" type="button" data-food="${escapeHtml(food.name)}" data-price="${Number(food.price)}">Add to Cart</button></div></div></article>`).join('');
  } catch (error) { foodGrid.innerHTML = `<p>${escapeHtml(error.message || 'Unable to load menu. Start the server and try again.')}</p>`; }
}

foodGrid.addEventListener('click', (event) => {
  const button = event.target.closest('.add-cart');
  if (button) {
    const name = button.dataset.food;
    const price = Number(button.dataset.price);
    const cart = FoodieCart.getCart();
    const existingItem = cart.find((item) => item.name === name);

    if (existingItem) {
      existingItem.quantity += 1;
    } else {
      cart.push({ name, price, quantity: 1 });
    }

    FoodieCart.saveCart(cart);
    toast.textContent = `${name} added to your cart!`;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 2500);
  }
});
loadMenu();

// Keep the footer copyright year current.
document.querySelector('#year').textContent = new Date().getFullYear();
