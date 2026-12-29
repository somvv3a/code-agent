/* Code Agent — minimal ZIP writer (store only, no compression, UTF-8 names) */
(function () {
  var App = (window.App = window.App || {});

  var crcTable = (function () {
    var table = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    var c = 0xffffffff;
    for (var i = 0; i < bytes.length; i++) c = crcTable[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  function dosTime(d) {
    var time = ((d.getHours() & 0x1f) << 11) | ((d.getMinutes() & 0x3f) << 5) | ((d.getSeconds() / 2) & 0x1f);
    var date = (((d.getFullYear() - 1980) & 0x7f) << 9) | (((d.getMonth() + 1) & 0x0f) << 5) | (d.getDate() & 0x1f);
    return { time: time, date: date };
  }

  function Writer(size) {
    this.buf = new Uint8Array(size);
    this.pos = 0;
  }
  Writer.prototype.u16 = function (v) {
    this.buf[this.pos++] = v & 0xff;
    this.buf[this.pos++] = (v >>> 8) & 0xff;
  };
  Writer.prototype.u32 = function (v) {
    this.buf[this.pos++] = v & 0xff;
    this.buf[this.pos++] = (v >>> 8) & 0xff;
    this.buf[this.pos++] = (v >>> 16) & 0xff;
    this.buf[this.pos++] = (v >>> 24) & 0xff;
  };
  Writer.prototype.bytes = function (arr) {
    this.buf.set(arr, this.pos);
    this.pos += arr.length;
  };

  /**
   * files: [{ path: 'index.html', content: '...' }]
   * returns Uint8Array of a valid .zip
   */
  function build(files) {
    var enc = new TextEncoder();
    var now = dosTime(new Date());
    var entries = files.map(function (f) {
      var nameBytes = enc.encode(f.path);
      var dataBytes = enc.encode(f.content == null ? '' : f.content);
      return { name: nameBytes, data: dataBytes, crc: crc32(dataBytes), offset: 0 };
    });

    var localSize = entries.reduce(function (sum, e) {
      return sum + 30 + e.name.length + e.data.length;
    }, 0);
    var centralSize = entries.reduce(function (sum, e) {
      return sum + 46 + e.name.length;
    }, 0);
    var total = localSize + centralSize + 22;

    var w = new Writer(total);

    entries.forEach(function (e) {
      e.offset = w.pos;
      w.u32(0x04034b50);
      w.u16(20); // version needed
      w.u16(0x0800); // flags: UTF-8 names
      w.u16(0); // stored
      w.u16(now.time);
      w.u16(now.date);
      w.u32(e.crc);
      w.u32(e.data.length);
      w.u32(e.data.length);
      w.u16(e.name.length);
      w.u16(0);
      w.bytes(e.name);
      w.bytes(e.data);
    });

    var centralStart = w.pos;
    entries.forEach(function (e) {
      w.u32(0x02014b50);
      w.u16(20);
      w.u16(20);
      w.u16(0x0800);
      w.u16(0);
      w.u16(now.time);
      w.u16(now.date);
      w.u32(e.crc);
      w.u32(e.data.length);
      w.u32(e.data.length);
      w.u16(e.name.length);
      w.u16(0);
      w.u16(0);
      w.u16(0);
      w.u16(0);
      w.u32(0);
      w.u32(e.offset);
      w.bytes(e.name);
    });

    var centralEnd = w.pos;
    w.u32(0x06054b50);
    w.u16(0);
    w.u16(0);
    w.u16(entries.length);
    w.u16(entries.length);
    w.u32(centralEnd - centralStart);
    w.u32(centralStart);
    w.u16(0);

    return w.buf;
  }

  App.Zip = { build: build };
})();
