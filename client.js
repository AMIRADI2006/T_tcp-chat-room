// ===================== Client پیام‌رسان =====================
// این برنامه دو کار می‌کند:
//   ۱) با یک سوکت TCP خالص به Server وصل می‌شود (ارتباط اصلی تمرین)
//   ۲) یک صفحه وب محلی (فقط روی همین کامپیوتر) به عنوان رابط کاربری باز می‌کند
// پس دریافت پیام از شبکه هیچ‌وقت رابط کاربری را قفل نمی‌کند.

const http = require('http');
const fs = require('fs');
const path = require('path');
const net = require('net');
const { WebSocketServer } = require('ws');
const { encode, Decoder } = require('./protocol');

const UI_PORT = Number(process.argv[2]) || 3001;

const server = http.createServer((req, res) => {
  if (req.url === '/' || req.url.startsWith('/?')) {
    fs.readFile(path.join(__dirname, 'client.html'), (err, data) => {
      if (err) { res.writeHead(500); return res.end('client.html not found'); }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(data);
    });
  } else { res.writeHead(404); res.end('Not found'); }
});

// رابط کاربری فقط روی همین سیستم در دسترس است
const ui = new WebSocketServer({ server });

ui.on('connection', (page) => {
  let tcp = null;          // سوکت TCP به Server
  let leaving = false;

  const toPage = (m) => page.readyState === 1 && page.send(JSON.stringify(m));

  page.on('message', (raw) => {
    let m; try { m = JSON.parse(raw); } catch { return; }

    if (m.cmd === 'connect') {
      if (tcp) tcp.destroy();
      leaving = false;
      const host = String(m.host || 'localhost').trim();
      const port = Number(m.port) || 5000;
      tcp = net.createConnection({ host, port }, () => {
        tcp.write(encode({ type: 'join', from: m.username }));
      });
      tcp.setNoDelay(true);
      const decoder = new Decoder(
        (msg) => toPage({ ev: 'tcp', msg }),
        (e) => toPage({ ev: 'error', text: e.message })
      );
      tcp.on('data', (c) => decoder.push(c));
      tcp.on('error', (e) => toPage({ ev: 'neterror', text: e.code || e.message }));
      tcp.on('close', () => { tcp = null; toPage({ ev: 'closed', byUser: leaving }); });
    }

    if (m.cmd === 'send' && tcp) {
      tcp.write(encode({ type: 'msg', to: m.to || '*', content: String(m.content) }));
    }

    if (m.cmd === 'leave' && tcp) {
      leaving = true;
      tcp.end(encode({ type: 'leave' }));   // خروج صحیح
    }
  });

  page.on('close', () => { if (tcp) tcp.destroy(); });
});

server.listen(UI_PORT, '127.0.0.1', () => {
  console.log(`💬 Client is ready. Open in your browser:  http://localhost:${UI_PORT}`);
}).on('error', (e) => {
  if (e.code === 'EADDRINUSE') console.log(`❌ Port ${UI_PORT} is busy; use another number:  node client.js 3005`);
  else console.log(e);
  process.exit(1);
});
