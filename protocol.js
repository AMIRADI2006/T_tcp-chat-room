// ---------- پروتکل پیام (Message Framing) ----------
// TCP «جریان بایت» است، نه «پیام». پس خودمان مرز پیام‌ها را مشخص می‌کنیم:
//   [ ۴ بایت طول پیام (Big-Endian) ][ بدنه پیام به صورت JSON (UTF-8) ]
// بدنه:  { type, from, to, length, content }

const MAX_MESSAGE = 1024 * 1024; // حداکثر ۱ مگابایت برای هر پیام

function encode(msg) {
  const body = Buffer.from(JSON.stringify(msg), 'utf8');
  const header = Buffer.alloc(4);
  header.writeUInt32BE(body.length, 0);
  return Buffer.concat([header, body]);
}

// برای هر سوکت یک Decoder می‌سازیم تا تکه‌های رسیده را کنار هم بچیند
class Decoder {
  constructor(onMessage, onError) {
    this.buffer = Buffer.alloc(0);
    this.onMessage = onMessage;
    this.onError = onError;
  }
  push(chunk) {
    this.buffer = Buffer.concat([this.buffer, chunk]);
    // تا وقتی حداقل یک پیام کامل در بافر هست، جدایش کن
    while (this.buffer.length >= 4) {
      const len = this.buffer.readUInt32BE(0);
      if (len > MAX_MESSAGE) {
        this.onError(new Error('Invalid message length: ' + len));
        this.buffer = Buffer.alloc(0);
        return;
      }
      if (this.buffer.length < 4 + len) return; // هنوز کامل نرسیده، صبر کن
      const body = this.buffer.subarray(4, 4 + len);
      this.buffer = this.buffer.subarray(4 + len);
      let msg;
      try { msg = JSON.parse(body.toString('utf8')); }
      catch { this.onError(new Error('Invalid JSON')); continue; }
      this.onMessage(msg);
    }
  }
}

module.exports = { encode, Decoder, MAX_MESSAGE };
