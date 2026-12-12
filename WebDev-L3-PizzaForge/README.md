# 🍕 PizzaForge — Full-Stack Pizza Delivery Platform

> **Oasis Infobyte Internship · Web Development & Designing · Level 3, Task 1**
> Intern: **Intiqam Urmuyev**

PizzaForge is a full-stack pizza ordering and inventory management platform with separate **customer** and **admin** experiences: a menu with photos, ratings and favourites, a step-by-step **custom pizza builder with a live preview**, checkout with **Cash on Delivery or online payment (Razorpay)**, **real-time order tracking**, automatic **stock deduction** and **scheduled low-stock email alerts**. The whole customer site and the admin menu are available in **English and Hindi (हिंदी)**.

It runs out of the box with **no external accounts** (built-in database, built-in test checkout, built-in email inbox) and switches to real services — **Razorpay, SMTP email, MongoDB Atlas** — from **Admin → Settings** without changing code.

![Home](docs/screenshots/home.png)

---

## ✨ Features

### Customer side
| Requirement | Implementation |
|---|---|
| Registration with email verification | Sign-up sends a one-time verification link (token stored as a SHA-256 hash, valid 24 h). Login is blocked until verified. |
| Login with JWT authorisation | Stateless JWT, bcrypt-hashed passwords (12 rounds). |
| Forgot password | Reset link by email (1 h, single use). Never reveals whether an email exists. |
| Dashboard with pizza varieties | Menu with category tabs (Classic, Vegetarian, Chicken, Special, Drinks, Side Dishes, Desserts), search, photos, ★ ratings and ♥ favourites. |
| Custom pizza builder | **Step 1** base (5) → **Step 2** sauce (5) → **Step 3** cheese (5) → **Step 4** vegetables & toppings (multi-select). Live SVG preview, three sizes. |
| Order summary before payment | Checkout with delivery address, phone, notes, payment method and server-calculated totals. |
| Razorpay checkout (test mode) | Real Razorpay Checkout when keys are set; otherwise a built-in test gateway with **Success / Failure**. Signatures verified server-side (HMAC-SHA256). **Cash on Delivery** is also supported. |
| Real-time order status | `Order Received → In the Kitchen → Sent to Delivery → Delivered`, pushed with **Socket.IO** (polling fallback). |
| Extras | Rate items after delivery, favourites, order history with tabs, About & Contact pages, **English / Hindi** switch. |

### Admin side
| Requirement | Implementation |
|---|---|
| Separate admin login | `/admin/login`, own session; admins can't be created by public sign-up. |
| Inventory dashboard | Bases, sauces, cheeses, vegetables/toppings with stock bars, thresholds, quick restock (+10/+50), add/edit/hide. |
| Stock decremented after each order | Atomic `$inc` per ingredient (and per product for drinks/sides/desserts) with rollback if anything runs out. |
| Manual stock update | Edit fields or quick-adjust buttons. |
| Low-stock email (scheduled job) | **node-cron** (default every 15 min, configurable) emails the admin when an item drops below its threshold; also checked right after each order; no repeated spam. |
| Order management | Filters, search, details, validated status transitions; customers see changes instantly. |
| Extras | Dashboard (revenue, orders, customers, pending, growth %, sales chart, top sellers), **Products** with *Add / Edit Product* form and **image upload**, Categories, Customers, **Reports** (CSV export), Email log, **Go-live Settings**. |

---

## 🧱 Tech stack
| Layer | Technology |
|---|---|
| Frontend | React 18, React Router 6, Vite, Socket.IO client, custom CSS (Poppins, Latin + Devanagari) |
| Backend | Node.js 18+, Express 4, Socket.IO, node-cron, Nodemailer |
| Database | MongoDB + Mongoose 8 (embedded MongoDB locally, Atlas in production) |
| Payments | Razorpay Orders API + Checkout.js · built-in test gateway · Cash on Delivery |

---

## 🚀 Quick start (no accounts needed)

**Requirement:** [Node.js 18 or newer](https://nodejs.org) (LTS).

```bash
npm run setup   # installs everything (first run downloads a local MongoDB, ~100 MB)
npm run dev     # starts backend + frontend
```

Open **http://localhost:5173**

| Role | URL | Email | Password |
|---|---|---|---|
| Customer (demo) | /login | `demo@pizzaforge.dev` | `Demo@12345` |
| Admin | /admin | `admin@pizzaforge.dev` | `Admin@12345` |

- Demo email inbox: **http://localhost:5173/dev/inbox** (verification & reset emails until SMTP is set up)
- Reset all data: `npm run seed`
- Optional config: copy `server/.env.example` to `server/.env`

### 📸 Product photos
Starter photos are in `client/public/images/pizzas/` (Margherita, Pepperoni, BBQ Chicken, Garden Veggie) and the hero image in `client/public/images/hero.jpg`.
For the best quality, replace them with high-resolution royalty-free photos (e.g. from Unsplash) using the **same file names**, or upload a photo per product in **Admin → Products → Edit → Upload Image**. Products without a photo show a live pizza illustration.

---

## 🔄 Switching to real services
**Admin → Settings** (no code changes):
1. **Razorpay** — paste `rzp_test_…` Key ID + Secret → *Test keys* → mode **Razorpay** → *Save*.
2. **Email** — choose a preset (Gmail / Brevo / Outlook), enter credentials → *Save* → *Send test* → mode **SMTP**.
3. **Database** — set `MONGODB_URI` (MongoDB Atlas) in `server/.env` and restart.

> Razorpay processes INR by default; to charge in USD your Razorpay account needs international payments enabled. The store currency can be changed in Settings.

Full guide: [docs/GO_LIVE.md](docs/GO_LIVE.md)

---

## 🗂️ Project structure
```
WebDev-L3-PizzaForge/
├── client/
│   ├── public/images/         hero + pizza photos + category icons
│   └── src/
│       ├── components/        Layout, PizzaCard, ProductImage, PizzaArt (SVG), Payment, OrderTracker, Icons
│       ├── context/           auth, cart, settings, toasts
│       ├── pages/             Home, Menu, Dashboard, Builder, Cart (checkout), Orders, Auth, About, Contact
│       │   └── admin/         Dashboard, Orders, Products, Categories, Inventory, Customers, Reports, Emails, Settings
│       ├── styles/            global.css + theme.css
│       └── utils/             api, i18n (English/Hindi), formatting, sockets
├── server/src/
│   ├── models/                User, Ingredient, Pizza (product), Order, Review, Setting, EmailLog
│   ├── routes/                auth, public (menu, likes, contact), orders, admin
│   ├── services/              payment, mailer, stockMonitor (cron), inventory, pricing, socket
│   └── seed.js                admin, demo user, 25 ingredients, 14 products
└── docs/                      screenshots, go-live guide, Azerbaijani guide, video script
```

## 🔌 API overview
| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/auth/register` · `/verify-email` · `/login` · `/forgot-password` · `/reset-password` | Public |
| GET / POST | `/api/menu` · `/api/settings` · `/api/contact` · `/api/menu/:id/like` | Public / customer |
| POST | `/api/orders` (COD or online) · `/:id/pay` · `/pay/verify` · `/pay/fail` · `/review` · `/cancel` | Customer |
| GET | `/api/orders/mine` · `/api/orders/:id` | Customer |
| POST | `/api/admin/auth/login` | Admin accounts only |
| * | `/api/admin/stats` · `/orders` · `/pizzas` · `/upload` · `/categories` · `/inventory` · `/users` · `/reports` · `/emails` · `/settings` | Admin |

## 🔐 Security notes
- bcrypt passwords; verification/reset tokens stored only as SHA-256 hashes.
- Prices are always recalculated on the server.
- Razorpay payments verified with `HMAC_SHA256(order_id|payment_id, key_secret)`.
- Uploads: JPG/PNG/WEBP only, max 5 MB, random file names.
- Secrets in Settings are masked and never sent back to the browser.

---

## 📸 Screenshots
_Shown with sample data._

| Menu | Checkout |
|---|---|
| ![Menu](docs/screenshots/menu.png) | ![Checkout](docs/screenshots/checkout.png) |

| Order tracking | My orders |
|---|---|
| ![Tracking](docs/screenshots/tracking.png) | ![Orders](docs/screenshots/my-orders.png) |

| Pizza builder | Hindi |
|---|---|
| ![Builder](docs/screenshots/builder.png) | ![Hindi](docs/screenshots/home-hindi.png) |

| Admin dashboard | Admin products |
|---|---|
| ![Admin](docs/screenshots/admin-dashboard.png) | ![Products](docs/screenshots/admin-products.png) |

---

Made by **Intiqam Urmuyev** for the Oasis Infobyte internship · #oasisinfobyte
