پیام‌رسان چندکاربره با TCP Socket — تمرین سوم

نصب (فقط بار اول، داخل همین پوشه):
  npm install

اجرا روی یک سیستم (هر دستور در یک ترمینال جدا):
  node server.js          ← Server روی پورت TCP 5000
  node client.js 3001     ← کاربر اول  → در مرورگر: http://localhost:3001
  node client.js 3002     ← کاربر دوم  → http://localhost:3002
  node client.js 3003     ← کاربر سوم  → http://localhost:3003
  node client.js 3004     ← کاربر چهارم (برای تست نام تکراری)

در صفحه ورود: نام کاربری را بنویسید، آدرس Server را localhost بگذارید و «ورود» بزنید.
برای پیام خصوصی روی نام کاربر در فهرست آنلاین کلیک کنید؛ برای پیام عمومی روی «همه».

اجرا روی دو سیستم:
  سیستم ۱: server.js و یک یا دو client.js
  سیستم ۲: فقط client.js ها؛ در صفحه ورود به‌جای localhost، IP سیستم ۱ را بنویسید.
  پورت 5000 (TCP) باید در فایروال سیستم ۱ باز باشد.

فایل‌ها:
  server.js    Server اصلی (ماژول net، TCP خالص)
  client.js    Client: با TCP به Server وصل می‌شود و یک رابط کاربری محلی در مرورگر باز می‌کند
  client.html  ظاهر برنامه (تم آبی نفتی)
  protocol.js  قالب پیام‌ها: ۴ بایت طول + JSON  (Message Framing)
