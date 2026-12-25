# 🍔 Online Food Ordering System — Foodie

An **Online Food Ordering System** that allows customers to browse food items, create an account, add items to a cart, place orders, and manage their orders through a user-friendly web interface.

The project is developed as a web-based food ordering platform with a frontend and backend architecture.

---

## 📌 Project Overview

**Foodie** is an online food ordering web application designed to make food ordering simple, fast, and convenient.

Customers can:

* Browse available food items
* View food categories
* Register and log in
* Add food items to the cart
* Update cart quantities
* Place orders
* View order history
* Manage their profile

The system is designed with a clean and responsive user interface and can be extended with additional features in the future.

---

## ✨ Features

### 👤 User Features

* User Registration
* User Login
* User Profile
* Browse Food Menu
* Food Categories
* Food Item Details
* Add to Cart
* Update Cart
* Remove Items from Cart
* Checkout
* Place Orders
* View Order History

### 🛒 Shopping Cart

* Add food items to cart
* Increase/decrease quantity
* Remove food items
* Automatic total calculation
* Checkout system

### 📦 Order Management

* Place food orders
* View previous orders
* Track order status in real time
* Store customer and order details

### 🔄 Real-Time Order Tracking

Order status changes made by an administrator are sent to the customer’s orders page with Socket.IO. Socket connections use the existing JWT authentication, and each customer only receives updates for their own orders. The page reloads the order list after connecting or reconnecting so it can catch up on missed updates. Tracking is based on order status; the system does not collect GPS location or show a moving map.

### 📈 Performance Metrics

The Express backend exposes Prometheus metrics at `/metrics`. The request duration histogram includes request counts and response status codes. Request paths are omitted from labels, and requests to `/metrics` are excluded from the request metrics.

### 🎨 User Interface

* Responsive design
* Clean and modern layout
* Navigation menu
* Home page
* Menu page
* Login and registration pages
* Cart page
* Checkout page
* Orders page
* Profile page

---

## 🛠️ Technologies Used

### Frontend

* HTML5
* CSS3
* JavaScript

### Backend

* Node.js
* Express.js
* Socket.IO
* express-prom-bundle

### Database

* MongoDB
* MongoDB Atlas

### Development Tools

* Visual Studio Code
* Git
* GitHub
* Vercel
* Jest
* Supertest

---

## 📁 Project Structure

```text
Online-Food-Ordering-System/
├── Client/
│   ├── css/
│   │   ├── admin.css
│   │   ├── cart.css
│   │   ├── checkout.css
│   │   ├── login.css
│   │   ├── menu.css
│   │   ├── orders.css
│   │   └── register.css
│   ├── js/
│   │   ├── admin.js
│   │   ├── api-config.js
│   │   ├── cart.js
│   │   ├── checkout.js
│   │   ├── login.js
│   │   ├── menu.js
│   │   ├── orders.js
│   │   └── register.js
│   ├── pages/
│   │   ├── admin.html
│   │   ├── cart.html
│   │   ├── checkout.html
│   │   ├── login.html
│   │   ├── menu.html
│   │   ├── orders.html
│   │   ├── profile.html
│   │   └── register.html
│   ├── index.html
│   ├── script.js
│   └── style.css
├── Server/
│   ├── config/
│   │   ├── db.js
│   │   └── seedFoods.js
│   ├── middleware/
│   │   └── authMiddleware.js
│   ├── models/
│   │   ├── Food.js
│   │   ├── Order.js
│   │   └── User.js
│   ├── realtime/
│   │   └── socketServer.js
│   ├── routes/
│   │   ├── adminRoutes.js
│   │   ├── authRoutes.js
│   │   ├── foodRoutes.js
│   │   └── orderRoutes.js
│   ├── scripts/
│   │   └── promote-admin.js
│   ├── test/
│   │   ├── api.test.js
│   │   └── metrics.test.js
│   ├── .gitignore
│   ├── jest.config.js
│   ├── package-lock.json
│   ├── package.json
│   ├── server.js
│   └── start.js
├── .gitignore
├── README.md
└── vercel.json
```

---

## 🚀 Getting Started

Follow the steps below to run the project locally.

### 1. Clone the Repository

```bash
git clone https://github.com/musaddikh087-png/Online-Food-Ordering-System.git
```

### 2. Open the Project

```bash
cd Online-Food-Ordering-System
```

### 3. Install Backend Dependencies

Go to the Server directory:

```bash
cd Server
```

Install the required packages:

```bash
npm install
```

### 4. Configure Environment Variables

Create a `.env` file inside the `Server` folder.

Example:

```env
PORT=5000
MONGO_URI=<your-mongodb-connection-string>
JWT_SECRET=<your-long-random-secret>
# Optional: used by the promote-admin script when no email argument is given
ADMIN_EMAIL=<admin-account-email>
```

`MONGO_URI` or `MONGODB_URI` is required by the application. `JWT_SECRET` is required for login and authenticated routes. `PORT` is optional and defaults to `5000`. `ADMIN_EMAIL` is only used by the admin promotion script; the script also accepts the email as a command-line argument. The admin promotion script specifically requires `MONGO_URI`.

**Do not upload the `.env` file to GitHub.**

Make sure `.env` is included in `.gitignore`.

### 5. Start the Backend Server

From the `Server` directory, start the backend with:

```bash
npm start
```

For local development with automatic restarts when backend files change, run:

```bash
npm run dev
```

The server connects to MongoDB and seeds the initial menu before it starts listening. The health endpoint is:

```text
http://localhost:5000/api
```

On Windows PowerShell, check it with:

```powershell
Invoke-RestMethod http://localhost:5000/api
```

Prometheus metrics are available at:

```text
http://localhost:5000/metrics
```

### 6. Run the Frontend

Open the `Client` folder in Visual Studio Code and open:

```text
Client/index.html
```

You can use **Live Server** in VS Code to run the frontend locally.

The frontend uses `http://localhost:5000/api` for local API requests and connects to the same backend for Socket.IO order status updates.

### Run Backend Tests

From the `Server` directory, run the Jest and Supertest suite with:

```bash
npm test
```

The npm test script enables Jest’s native ES module support. The tests mock the MongoDB models and use in-memory data; they do not connect to or modify a real database.

---

## 🌐 Live Deployment

The frontend can be deployed using **Vercel**.

Production/Live Website:

**https://online-food-ordering-system-inky-nine.vercel.app/**

---

## 🔐 Security

Sensitive information such as:

* MongoDB connection strings
* API keys
* Passwords
* Secret environment variables

should never be committed to GitHub.

The `.env` file should remain local and should be added to `.gitignore`.

Example:

```text
.env
node_modules/
```

---

## 🔄 Git Workflow

The project uses Git and GitHub for version control.

Basic workflow:

```bash
git add .
git commit -m "Your commit message"
git push origin main
```

For feature development, team members can use separate branches:

```bash
git checkout -b feature/feature-name
```

After completing the work:

```bash
git add .
git commit -m "Add feature"
git push origin feature/feature-name
```

---

## 👥 Team Members

| Name             | Role      |
| ---------------- | --------- |
| Musaddik Hussain | Developer |
| Team Member 2    | Developer |

> Replace **Team Member 2** with your teammate's actual name.

---

## 🎯 Project Goals

The main goals of this project are:

1. To develop a functional online food ordering platform.
2. To provide a simple and user-friendly ordering experience.
3. To implement user authentication.
4. To manage food items and orders efficiently.
5. To store application data using a database.
6. To practice frontend and backend web development.
7. To use Git and GitHub for collaborative development.

---

## 🔮 Future Improvements

The following features can be added in future versions:

* Online payment integration
* Admin dashboard
* Restaurant/vendor management
* Food search and filtering
* Email notifications
* SMS notifications
* Customer reviews and ratings
* Discount coupons
* Delivery management
* Improved mobile responsiveness

---

## 📚 Academic Project

This project is developed as part of an academic software development project.

**Project Name:** Online Food Ordering System
**Application Name:** Foodie
**Type:** Web Application
**Repository:** Online-Food-Ordering-System

---

## 📄 License

This project is developed for **educational and academic purposes**.

---

## ❤️ Acknowledgement

Thanks to our course instructor and teammates for their guidance and contribution to the development of this project.

---

### ⭐ Foodie — Making Food Ordering Simple, Fast & Convenient!
