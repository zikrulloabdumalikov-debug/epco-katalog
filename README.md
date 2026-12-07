# Elektron narxlar katalogi

Statik sayt, GitHub Pages'da bepul ishlaydi. Server yoki ma'lumotlar bazasi kerak emas.

| Fayl | Nima |
|---|---|
| `index.html` | Katalog (agentlar va mijozlar uchun) |
| `admin.html` | Admin panel: narx, rasm, belgilar, sozlamalar |
| `products.json` | Barcha mahsulotlar, narxlar va sozlamalar |
| `img/p/` | Mahsulot rasmlari |
| `assets/` | Umumiy CSS va JS |

## GitHub'ga joylash (bir marta)

1. GitHub'da yangi repozitoriy oching, masalan `katalog`.
2. Shu papkadagi hamma fayllarni repozitoriyga yuklang: `index.html`, `admin.html`, `products.json`, `README.md`, hamda `assets/` va `img/` papkalari. Eski `dizayn-*.html` fayllari kerak emas.
3. Repozitoriy → **Settings → Pages** → Source: *Deploy from a branch*, Branch: `main`, papka `/ (root)` → Save.
4. 1–2 daqiqadan keyin katalog `https://<username>.github.io/katalog/` manzilida ochiladi. Admin panel shu manzilning `admin.html` sahifasi.

## Admin panelni ulash

1. GitHub → Settings → Developer settings → Fine-grained tokens → Generate new token.
2. Repository access: faqat `katalog`. Permissions → Contents: **Read and write**.
3. `admin.html` → "GitHub ulanish" bo'limida username, repozitoriy, branch (`main`) va tokenni kiriting.

Token faqat o'sha qurilma brauzerida saqlanadi. Tokenni hech kimga bermang. Telefon yo'qolsa, tokenni GitHub'da o'chirib qo'ying.

## Qoidalar

- Rasmi yo'q mahsulot katalogda ko'rinmaydi.
- Rasm birinchi marta qo'yilganda mahsulot "Yangi" belgisi bilan chiqadi. Belgi Sozlamalardagi kunlar soni o'tgach o'zi yo'qoladi.
- "Eski narx" kiritilsa, katalogda chizilgan eski narx, chegirma foizi va "Aksiya" belgisi chiqadi.
- 60 L va 209 L bochkalar narxi 1 litr uchun deb hisoblanadi. Savat summasi narx × litr bo'yicha chiqadi.
- Admin panelga `admin.html` (yoki `/admin`) orqali parol bilan kiriladi.
- Narxlarni Excel orqali yangilash: admin → "Excel shablon" → faylda "Narx ($)" va "Eski narx ($)" ustunlarini o'zgartiring → "Exceldan narx yuklash". GitHub ulangan bo'lsa, o'zgarishlar darhol saqlanadi.
- Katalog har ochilganda va mijoz sahifaga qaytganda narxlarni qaytadan o'qiydi. Savat saqlanib qoladi, lekin narxlar har doim yangisi bo'yicha hisoblanadi.
- Nakladnoy doim AQSh dollarida, sana va vaqt bilan. Telegramga PNG rasm, yoki PDF fayl qilib yuboriladi.
- Har xil seriyalar (AG, GB, GO, SD) alohida mahsulot sifatida turadi.
