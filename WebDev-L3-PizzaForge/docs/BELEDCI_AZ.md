# PizzaForge: Azərbaycan dilində bələdçi

Bu sənəd layihəni işə salmaq, GitHub-a yükləmək və videoda izah etmək üçündür.

---

## 1. Kompüterdə işə salmaq

### Bir dəfəlik hazırlıq
1. **Node.js** yükləyin: <https://nodejs.org> → **LTS** versiyası → quraşdırın (hər yerdə "Next").
2. Yoxlayın: Terminal (Windows-da **PowerShell**) açıb yazın:
   ```
   node -v
   ```
   `v18` və ya daha yeni versiya görünməlidir.

### Layihəni açmaq
1. ZIP faylı açın (məsələn `Desktop\OIBSIP\WebDev-L3-PizzaForge`).
2. Həmin qovluqda terminal açın. Windows-da qovluğun içində ünvan sətrinə `powershell` yazıb Enter basa bilərsiniz.
3. Bu iki əmri yazın:
   ```
   npm run setup
   npm run dev
   ```
   - `npm run setup` ilk dəfə **5–10 dəqiqə** çəkə bilər, çünki lokal MongoDB-ni (~100 MB) yükləyir. Bu, yalnız bir dəfə olur.
   - `npm run dev` serveri və saytı birlikdə başladır. Terminalı **bağlamayın**.
4. Brauzerdə açın: **http://localhost:5173**

### Giriş məlumatları
| Kim | Ünvan | E-poçt | Şifrə |
|---|---|---|---|
| Müştəri (demo) | /login | demo@pizzaforge.dev | Demo@12345 |
| Admin | /admin | admin@pizzaforge.dev | Admin@12345 |

**Test e-poçt qutusu:** http://localhost:5173/dev/inbox. Qeydiyyatdan keçəndə təsdiq məktubu bura gəlir.

### Problem olarsa
| Problem | Həll |
|---|---|
| `npm` tanınmır | Node.js quraşdırılandan sonra terminalı bağlayıb yenidən açın |
| MongoDB yüklənmir / başlamır | İnternet bağlantısını yoxlayın, `npm run setup` əmrini yenidən işlədin. Windows-da "Microsoft Visual C++ Redistributable" quraşdırmaq lazım ola bilər |
| `Port 5000 is in use` | `server/.env.example` faylını `server/.env` adı ilə kopyalayın, `PORT=5001` yazın və `client/vite.config.js` faylında 5000-i 5001 edin |
| Bütün məlumatları sıfırlamaq | `npm run seed` |
| Başqa xəta | Terminaldakı qırmızı mesajın ekran şəklini mənə göndərin |

### Yeni imkanlar
- **Dil:** saytın yuxarısındakı **हिंदी / English** düyməsi ilə ingilis və Hind dili arasında keçid edilir.
- **Ödəniş:** checkout səhifəsində **Cash on Delivery** (qapıda nağd), **Online Payment (Card)** və **UPI / e-Wallet** seçimləri var.
- **Pizza şəkilləri:** `client/public/images/pizzas/` qovluğundadır. Daha keyfiyyətli şəkil istəyirsinizsə, Unsplash saytından pulsuz foto yükləyib **eyni adla** əvəz edin, ya da Admin → **Products** → **Edit** → **Upload Image** ilə yükləyin.

---

## 2. GitHub-a yükləmək

1. GitHub-da **OIBSIP** adlı repo (Public) yaradın.
2. **Add file → Upload files** seçin.
3. `WebDev-L3-PizzaForge` **qovluğunun özünü** sürükləyib atın.
   - ⚠️ `node_modules` və `server/data` qovluqlarını **yükləməyin**, çünki çox böyükdürlər. Ən asan yol: layihəni işə salmamışdan **əvvəl**, ZIP-dən təzə açılmış qovluğu yükləmək.
4. **Commit changes** düyməsini basın.

---

## 3. Layihə necə işləyir (video üçün sadə izah)

### Ümumi quruluş
- **client/** — saytın görünən hissəsi (**React**). İstifadəçinin gördüyü bütün səhifələr buradadır.
- **server/** — arxa hissə (**Node.js + Express**). Məlumatları yoxlayır, saxlayır və e-poçt göndərir.
- **MongoDB** — verilənlər bazası: istifadəçilər, sifarişlər, anbar.

### Əsas axın
1. **Qeydiyyat:** istifadəçi qeydiyyatdan keçir → şifrə **bcrypt** ilə şifrələnir → e-poçta təsdiq linki gedir → link basılmasa daxil olmaq mümkün deyil.
2. **Giriş:** düzgün şifrədən sonra server **JWT token** verir. Brauzer sonrakı hər sorğuda bu tokeni göndərir.
3. **Pizza qurucu:** 4 addım (əsas → sous → pendir → tərəvəz). Hər seçimdə pizza şəkli **canlı dəyişir** (SVG ilə çəkilir).
4. **Sifariş:** səbətdəki qiymətlər **serverdə yenidən hesablanır**, yəni brauzerdə qiyməti dəyişmək mümkün deyil.
5. **Ödəniş:** Cash on Delivery seçilsə, sifariş birbaşa mətbəxə gedir. Onlayn ödəniş seçilsə, test pəncərəsi açılır → **Success** → server ödənişi təsdiqləyir. Razorpay açarları əlavə olunanda əsl Razorpay işləyir.
6. **Anbar:** ödənişdən sonra hər inqrediyentin stoku **avtomatik azalır**.
7. **Xəbərdarlıq:** **node-cron** hər 15 dəqiqədən bir stoku yoxlayır. Hədddən aşağı düşən olsa, admin e-poçt alır.
8. **Canlı status:** admin statusu dəyişən kimi (**Socket.IO**) müştərinin ekranında dərhal yenilənir.

### Vacib fayllar (soruşulsa)
| Fayl | Nə edir |
|---|---|
| `server/src/routes/auth.js` | Qeydiyyat, giriş, e-poçt təsdiqi, şifrə bərpası |
| `server/src/routes/orders.js` | Sifariş yaratmaq, ödənişi təsdiqləmək |
| `server/src/routes/admin.js` | Admin paneli üçün bütün əməliyyatlar |
| `server/src/services/stockMonitor.js` | Cron ilə stoku yoxlamaq və e-poçt göndərmək |
| `server/src/services/payment.js` | Razorpay və test ödənişi |
| `client/src/pages/Builder.jsx` | 4 addımlı pizza qurucu |
| `client/src/components/PizzaArt.jsx` | Canlı pizza şəkli |
| `client/src/pages/admin/AdminSettings.jsx` | Real xidmətlərə keçid paneli |
| `client/src/pages/admin/AdminProducts.jsx` | Məhsul əlavə etmə/redaktə forması və şəkil yükləmə |
| `client/src/utils/i18n.jsx` | İngilis və Hind dili tərcümələri |

---

## 4. Sonra real xidmətlərə keçmək
Admin → **Settings** səhifəsində:
- **Razorpay:** açarları yapışdırın → *Test keys* → **Razorpay** seçin → *Save*
- **E-poçt:** Gmail presetini seçin, Gmail ünvanınızı və **App Password** yazın → *Save* → *Send test* → **SMTP** seçin
- **Verilənlər bazası:** `server/.env` faylında `MONGODB_URI` (MongoDB Atlas)

Ətraflı məlumat: `docs/GO_LIVE.md`
