// ===================== Server پیام‌رسان (TCP خالص) =====================
const net = require('net');
const { encode, Decoder } = require('./protocol');

const PORT = Number(process.argv[2]) || 5000;

// فهرست کاربران آنلاین:  نام کاربری  →  سوکت
const clients = new Map();

function send(sock, msg) {
  if (!sock.destroyed && sock.writable) sock.write(encode(msg));
}
function broadcast(msg, except) {
  for (const [, sock] of clients) if (sock !== except) send(sock, msg);
}
function sendUserList() {
  broadcast({ type: 'users', content: [...clients.keys()] });
}
function log(...a) { console.log(new Date().toLocaleTimeString('en-GB'), ...a); }

// Socket شنونده (Listening Socket): فقط اتصال‌های جدید را می‌پذیرد
const server = net.createServer((sock) => {
  // برای هر Client یک سوکت جداگانه ساخته می‌شود
  const addr = `${sock.remoteAddress}:${sock.remotePort}`;
  let username = null;
  let saidGoodbye = false; // آیا خودش پیام leave فرستاد؟
  log('🔌 New connection from', addr);

  sock.setKeepAlive(true, 10000);
  sock.setNoDelay(true);

  const decoder = new Decoder(
    (msg) => handle(msg),
    (err) => {
      log('⚠️ Invalid data from', username || addr, '-', err.message);
      send(sock, { type: 'error', content: 'پیام نامعتبر؛ اتصال بسته شد' });
      sock.end();
    }
  );
  sock.on('data', (chunk) => decoder.push(chunk));

  function handle(msg) {
    if (!msg || typeof msg.type !== 'string') return;

    // ---- ورود: اولین پیام باید join باشد ----
    if (!username) {
      if (msg.type !== 'join') return send(sock, { type: 'error', content: 'ابتدا وارد شوید' });
      const name = String(msg.from || '').trim();
      if (!/^[\p{L}\p{N}_.-]{1,20}$/u.test(name)) {
        send(sock, { type: 'join_err', content: 'نام کاربری نامعتبر است (حداکثر ۲۰ حرف، بدون فاصله)' });
        return sock.end();
      }
      if (clients.has(name)) {
        log('⛔ Duplicate username rejected:', name);
        send(sock, { type: 'join_err', content: `نام «${name}» قبلاً گرفته شده است` });
        return sock.end();
      }
      username = name;
      clients.set(name, sock);
      log('✅ Joined:', name, '| online:', clients.size);
      send(sock, { type: 'join_ok', to: name });
      broadcast({ type: 'join', from: name }, sock);
      sendUserList();
      return;
    }

    // ---- پیام عمومی / خصوصی ----
    if (msg.type === 'msg') {
      const content = String(msg.content ?? '');
      if (!content) return;
      const out = { type: 'msg', from: username, length: Buffer.byteLength(content), content, time: Date.now() };

      if (!msg.to || msg.to === '*') {
        out.to = '*';
        log(`📢 ${username} → everyone (${out.length} bytes)`);
        broadcast(out, sock);            // به همه به‌جز خود فرستنده
      } else {
        const target = clients.get(msg.to); // پیدا کردن گیرنده با نام کاربری
        if (!target) {
          return send(sock, { type: 'error', content: `کاربر «${msg.to}» آنلاین نیست؛ پیام ارسال نشد` });
        }
        out.to = msg.to;
        log(`🔒 ${username} → ${msg.to} (${out.length} bytes)`);
        send(target, out);
      }
      send(sock, { type: 'ack', to: out.to, length: out.length }); // تأیید ارسال
      return;
    }

    // ---- خروج صحیح ----
    if (msg.type === 'leave') { saidGoodbye = true; sock.end(); return; }
  }

  // ---- قطع اتصال (چه عادی، چه ناگهانی) ----
  function cleanup(reason) {
    if (username && clients.get(username) === sock) {
      clients.delete(username);
      log(`👋 Left: ${username} (${reason === 'خروج عادی' ? 'normal exit' : 'sudden disconnect'}) | online:`, clients.size);
      broadcast({ type: 'leave', from: username, content: reason });
      sendUserList();
    }
    username = null;
  }
  // اگر قبل از بسته شدن، پیام leave نفرستاده باشد یعنی ناگهانی قطع شده (مثلاً با Task Manager بسته شده)
  sock.on('error', (e) => log('❗ Socket error', username || addr, e.code));
  sock.on('close', () => cleanup(saidGoodbye ? 'خروج عادی' : 'قطع ناگهانی'));
});

server.listen(PORT, '0.0.0.0', () => {
  log(`🚀 Server is ready on TCP port ${PORT}`);
  log(`   On this computer: localhost  |  On the network: this computer's IP`);
});

process.on('SIGINT', () => {
  log('⏹ Shutting down Server...');
  for (const [, s] of clients) s.destroy();
  server.close(() => process.exit(0));
});
