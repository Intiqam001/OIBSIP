# 🚀 Going live with PizzaForge

PizzaForge starts in **demo mode**: built-in database, built-in test checkout and a built-in email inbox.
Each service can be switched to a real provider independently. The **Admin → Settings** page shows a
*Go-live checklist* with the current state of each one.

---

## 1. Real payments — Razorpay

1. Create an account at <https://dashboard.razorpay.com> (test mode is available immediately).
2. Dashboard → **Account & Settings → API Keys → Generate Test Key**.
3. In PizzaForge: **Admin → Settings → Payments**
   - paste **Key ID** (`rzp_test_…`) and **Key Secret**
   - click **Test keys** (should say *valid (test mode)*)
   - select **Razorpay** and click **Save payment settings**
4. Place an order: the real Razorpay Checkout opens. In test mode use the test UPI / card details
   shown on Razorpay's checkout (or the "Success" option of netbanking test banks).
5. For real money later: generate **Live** keys (`rzp_live_…`) after Razorpay activates your account and paste them the same way.

> The Key Secret is stored on the server only. The panel shows it masked and never sends it to the browser.
> Alternatively, put `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` in `server/.env` (they override the panel).

> **Currency:** the store uses **USD** by default. Razorpay accepts INR on every account; other currencies need *International payments* enabled in your Razorpay dashboard. Change the store currency in **Admin → Settings → Store & pricing** if needed.

## 2. Real emails — SMTP

**Admin → Settings → Email delivery**, choose a preset:

| Provider | Host | Port | Username | Password |
|---|---|---|---|---|
| Gmail | smtp.gmail.com | 587 | your Gmail address | a 16-character **App Password** (Google Account → Security → 2-Step Verification → App passwords) |
| Brevo (free 300/day) | smtp-relay.brevo.com | 587 | your Brevo login | SMTP key from Brevo → SMTP & API |
| Outlook / M365 | smtp.office365.com | 587 | your email | password / app password |

Then **Save → Send test** → select **SMTP** → **Save** again.
Set *Low-stock alerts → Send alerts to* to the inbox that should receive stock warnings.

## 3. Real database — MongoDB Atlas

1. Create a free **M0** cluster at <https://www.mongodb.com/atlas>.
2. *Database Access* → add a user with a password.
3. *Network Access* → allow your server's IP (or `0.0.0.0/0` for testing).
4. *Connect → Drivers* → copy the connection string, add a database name:
   `mongodb+srv://USER:PASS@cluster0.xxxxx.mongodb.net/pizzaforge`
5. Put it in `server/.env`:
   ```env
   MONGODB_URI=mongodb+srv://USER:PASS@cluster0.xxxxx.mongodb.net/pizzaforge
   ```
6. Restart. The admin account, demo user and starter inventory are created automatically.

## 4. Security before going public

In `server/.env`:
```env
NODE_ENV=production
JWT_SECRET=<a long random string, e.g. 64 random characters>
ADMIN_EMAIL=you@yourdomain.com
ADMIN_PASSWORD=<a strong password>
CLIENT_URL=https://your-domain.com
```
> `ADMIN_EMAIL`/`ADMIN_PASSWORD` are used only when **no admin exists yet** (first start on a new database).

## 5. Deploying (one service, free tier) — Render

The server serves the built React app, so a single web service is enough.

1. Push the project to GitHub.
2. <https://render.com> → **New → Web Service** → select the repo, **Root directory**: `WebDev-L3-PizzaForge`.
3. Settings:
   - **Build command:** `npm run setup && npm run build`
   - **Start command:** `npm start`
   - **Environment variables:** everything from step 4, plus `MONGODB_URI`, plus
     `MONGOMS_DISABLE_POSTINSTALL=1` (skips downloading the local MongoDB, not needed online)
4. Deploy. Open the URL, log in to `/admin`, configure Razorpay and SMTP in Settings.

> Free Render services sleep when idle; the cron job runs only while the service is awake.
> For always-on alerts use a paid instance or any VPS.

---

### Checklist
- [ ] Razorpay keys tested and mode = Razorpay
- [ ] SMTP tested and mode = SMTP
- [ ] `MONGODB_URI` set (Atlas)
- [ ] `JWT_SECRET`, `NODE_ENV=production`, strong admin password
- [ ] `CLIENT_URL` matches the public URL (used in email links)
