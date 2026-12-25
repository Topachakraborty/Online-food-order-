const api = window.FOODIE_API_CONFIG.endpoints.admin;
const token = localStorage.getItem('foodieToken');
const message = document.querySelector('#admin-message');
const adminPage = document.querySelector('.admin-page');
const foodForm = document.querySelector('#food-form');
const foodList = document.querySelector('#food-list');
const ordersList = document.querySelector('#orders-list');
const orderStatuses = ['Pending', 'Confirmed', 'Preparing', 'Out for Delivery', 'Delivered', 'Cancelled'];

function showMessage(text, isError = false) { message.textContent = text; message.className = `admin-message${text && !isError ? ' success' : ''}`; }
function escapeHtml(text) { return String(text ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]); }
async function request(url, options = {}) {
  const response = await fetch(url, { ...options, headers: { Authorization: `Bearer ${token}`, ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers } });
  const data = await response.json().catch(() => ({}));
  if (response.status === 401) { localStorage.removeItem('foodieToken'); localStorage.removeItem('foodieUser'); window.location.replace('login.html'); throw new Error('Please log in with an admin account.'); }
  if (response.status === 403) { window.location.replace('../index.html'); throw new Error('Administrator access is required.'); }
  if (!response.ok) throw new Error(data.message || 'Request failed.');
  return data;
}
function resetForm() { foodForm.reset(); foodForm.elements.id.value = ''; foodForm.elements.available.checked = true; document.querySelector('#food-form-heading').textContent = 'Add food item'; document.querySelector('#cancel-edit').hidden = true; }
function renderFoods(foods) {
  foodList.innerHTML = foods.length ? foods.map((food) => `<article class="admin-row"><img src="${escapeHtml(food.image)}" alt=""><div><strong>${escapeHtml(food.name)}</strong><p>${escapeHtml(food.category)} · ৳ ${Number(food.price).toLocaleString()} · ${food.available ? 'Available' : 'Unavailable'}</p><p>${escapeHtml(food.description)}</p></div><div class="row-actions"><button class="text-button" type="button" data-edit="${food._id}">Edit</button><button class="text-button" type="button" data-toggle="${food._id}" data-available="${!food.available}">${food.available ? 'Disable' : 'Enable'}</button><button class="text-button" type="button" data-delete="${food._id}">Delete</button></div></article>`).join('') : '<p class="empty-admin">No food items yet. Add the first item above.</p>';
}
function renderOrders(orders) {
  ordersList.innerHTML = orders.length ? orders.map((order) => {
    const orderDate = new Date(order.createdAt);
    const dateLabel = Number.isNaN(orderDate.getTime()) ? 'Date unavailable' : orderDate.toLocaleString();
    const items = Array.isArray(order.items) ? order.items : [];
    const itemDetails = items.map((item) => `<li>${escapeHtml(item.name)} × ${Number(item.quantity)} — ${escapeHtml(formatPrice(item.price))} each, ${escapeHtml(formatPrice(item.subtotal))} subtotal</li>`).join('');
    return `<article class="admin-row order-row"><div><strong>Order ${escapeHtml(order._id)}</strong><p>${escapeHtml(order.customerName)} · ${escapeHtml(dateLabel)}</p><p>${escapeHtml(order.phone)} · ${escapeHtml(order.deliveryAddress)}</p><ul class="order-detail">${itemDetails}</ul><p><strong>Order total: ${escapeHtml(formatPrice(order.total))}</strong></p></div><div class="row-actions"><label>Status <select class="status-select" data-order="${escapeHtml(order._id)}" data-previous-status="${escapeHtml(order.status || 'Pending')}">${orderStatuses.map((status) => `<option${status === order.status ? ' selected' : ''}>${status}</option>`).join('')}</select></label></div></article>`;
  }).join('') : '<p class="empty-admin">No customer orders yet.</p>';
}
function formatPrice(value) { const price = Number(value); return `৳ ${Number.isFinite(price) ? price.toLocaleString() : '0'}`; }
async function loadData() {
  const [foods, orders] = await Promise.all([request(`${api}/foods`), request(`${api}/orders`)]);
  renderFoods(foods.foods || []); renderOrders(orders.orders || []);
}
if (!token) window.location.replace('login.html');
else loadData()
  .then(() => { adminPage.hidden = false; })
  .catch((error) => {
    showMessage(error.message, true);
    if (localStorage.getItem('foodieToken')) adminPage.hidden = false;
  });

foodForm.addEventListener('submit', async (event) => {
  event.preventDefault(); const formData = new FormData(foodForm);
  const food = { name: formData.get('name'), description: formData.get('description'), price: Number(formData.get('price')), category: formData.get('category'), image: formData.get('image'), available: formData.has('available') };
  const id = formData.get('id');
  try { await request(id ? `${api}/foods/${encodeURIComponent(id)}` : `${api}/foods`, { method: id ? 'PUT' : 'POST', body: JSON.stringify(food) }); showMessage(id ? 'Food item updated.' : 'Food item added.'); resetForm(); await loadData(); }
  catch (error) { showMessage(error.message, true); }
});
foodList.addEventListener('click', async (event) => {
  const button = event.target.closest('button'); if (!button) return;
  try {
    const { foods } = await request(`${api}/foods`); const food = foods.find((item) => item._id === (button.dataset.edit || button.dataset.toggle || button.dataset.delete));
    if (!food) throw new Error('Food item not found.');
    if (button.dataset.edit) {
      Object.entries(food).forEach(([key, value]) => { if (foodForm.elements[key]) foodForm.elements[key].value = value; });
      foodForm.elements.available.checked = food.available; document.querySelector('#food-form-heading').textContent = 'Edit food item'; document.querySelector('#cancel-edit').hidden = false; foodForm.scrollIntoView({ behavior: 'smooth' }); return;
    }
    if (button.dataset.delete) { if (!window.confirm(`Delete ${food.name}?`)) return; await request(`${api}/foods/${encodeURIComponent(food._id)}`, { method: 'DELETE' }); showMessage('Food item deleted.'); }
    if (button.dataset.toggle) { await request(`${api}/foods/${encodeURIComponent(food._id)}`, { method: 'PUT', body: JSON.stringify({ ...food, available: button.dataset.available === 'true' }) }); showMessage('Food availability updated.'); }
    await loadData();
  } catch (error) { showMessage(error.message, true); }
});
ordersList.addEventListener('change', async (event) => {
  const select = event.target.closest('select[data-order]'); if (!select) return;
  const previousStatus = select.dataset.previousStatus || select.options[0]?.value;
  try {
    await request(`${api}/orders/${encodeURIComponent(select.dataset.order)}/status`, { method: 'PATCH', body: JSON.stringify({ status: select.value }) });
    select.dataset.previousStatus = select.value;
    showMessage('Order status updated.');
  } catch (error) {
    if (previousStatus) select.value = previousStatus;
    showMessage(error.message, true);
  }
});
document.querySelector('#cancel-edit').addEventListener('click', resetForm);
document.querySelector('#logout-button').addEventListener('click', () => { localStorage.removeItem('foodieToken'); localStorage.removeItem('foodieUser'); window.location.href = 'login.html'; });
