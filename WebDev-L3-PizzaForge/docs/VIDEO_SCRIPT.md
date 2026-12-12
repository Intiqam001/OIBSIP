# 🎬 Demo video script (≈ 4–5 min)

**Before recording:** run `npm run dev`. Open two browser windows side by side:
**left** = customer (http://localhost:5173), **right** = admin (http://localhost:5173/admin, logged in).
Close other tabs and notifications.

> Narrate in English (lines below), or add the lines as on-screen captions.
> *Italic notes are for you (Azərbaycanca qeydlər).*

---

### 0:00 — Title card (2 seconds, static)
```
Intiqam Urmuyev
Web Development & Designing — Oasis Infobyte
Level 3 · Task 1: Pizza Delivery Full-Stack Application (PizzaForge)
```
*Clipchamp/CapCut-da 2 saniyəlik mətn kadrı əlavə edin.*

### 0:02 — Intro (home page)
"Hi, I'm Intiqam. This is PizzaForge, a full-stack pizza delivery app built with React, Node.js, Express and MongoDB. It has a customer side and a separate admin side."

### 0:20 — Registration & email verification
*Sign up → yeni hesab yaradın → "Open inbox" → məktubu açın → Verify email linkinə basın.*
"New users register here. The password needs 8 characters and a number, and it's stored hashed with bcrypt. A verification email is sent. Until SMTP is configured, emails go to this built-in inbox. Clicking the link verifies the account and logs me in with a JWT token."

### 0:55 — Forgot password (short)
*Log out → Forgot password → inbox → reset linki göstərin (dəyişmək şərt deyil).*
"There's also a forgot-password flow with a one-hour reset link."

### 1:10 — Dashboard & pizza builder
*Dashboard → Build your pizza → 4 addımı keçin, 3–4 tərəvəz seçin, ölçünü dəyişin.*
"The dashboard shows available pizzas. In the custom builder I choose a base from five options, a sauce, a cheese and multiple vegetables. The preview updates live and the price is calculated as I go."

### 1:50 — Order summary & payment
*Add to cart & checkout → ünvan, telefon → "Online Payment (Card)" seçin → Place Order → Success.*
"The checkout shows the order summary with the delivery fee, and the server recalculates prices so they can't be changed in the browser. Customers can pay cash on delivery or online. Online payment uses the Razorpay test flow — clicking Success confirms the order."

### 2:20 — Real-time status (both windows)
*Sağ pəncərədə: yeni sifariş səslə gəlir → Start cooking → Send to delivery → Mark delivered. Sol pəncərədə tracker canlı dəyişir.*
"On the admin side, the new order appears instantly. When I move it to In the Kitchen and then Sent to Delivery, the customer's tracker updates in real time through WebSockets."

### 3:05 — Inventory & stock decrement
*Admin → Inventory: stokları göstərin, +10 basın, bir maddəni Edit edin.*
"Every paid order automatically decrements the stock of the base, sauce, cheese and vegetables used. The admin can restock or edit any item manually."

### 3:30 — Low-stock email (cron)
*"Run stock check now" → Admin → Emails → low-stock məktubunu açın.*
"A node-cron job checks stock every 15 minutes. When an item falls below its threshold, like Grilled Chicken here, the admin gets an email alert. I can also trigger the check manually."

### 3:55 — Settings / go-live
*Admin → Settings → checklist-i göstərin.*
"The Settings page switches the app from demo mode to real services: Razorpay keys, SMTP email and MongoDB Atlas. No code changes are needed."

### 4:05 — Hindi (optional)
*Yuxarıdakı "हिंदी" düyməsinə basın.*
"The whole store also works in Hindi with one click."

### 4:15 — Outro
"That's PizzaForge. The code is on my GitHub in the OIBSIP repository. Thanks to Oasis Infobyte for this internship!"

---

### LinkedIn post template
```
🍕 Built PizzaForge, a full-stack pizza delivery platform, for my Oasis Infobyte Web Development internship (Level 3)!

✅ Registration with email verification, JWT login and password reset
✅ 4-step custom pizza builder with a live preview
✅ Razorpay test checkout and real-time order tracking (Socket.IO)
✅ Admin panel: inventory, automatic stock deduction, low-stock email alerts (node-cron)

Tech: React · Node.js · Express · MongoDB

GitHub: <your OIBSIP repo link>

@Oasis Infobyte
#oasisinfobyte #webdevelopment #reactjs #nodejs #mongodb #mernstack #internship
```
*Postda Oasis Infobyte-ı mütləq tag edin (yazıb siyahıdan seçin).*
