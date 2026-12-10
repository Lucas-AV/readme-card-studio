// Smallest useful zip writer: files are stored, not compressed. Enough for a folder of SVGs.
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
export function crc32(bytes) {
  let c = ~0;
  for (const b of bytes) c = TABLE[(c ^ b) & 255] ^ (c >>> 8);
  return ~c >>> 0;
}

/** @param files name => text */
export function zip(files) {
  const text = new TextEncoder(), body = [], directory = [];
  let offset = 0, directorySize = 0;
  const record = (size, fill) => { const v = new DataView(new ArrayBuffer(size)); fill(v); return new Uint8Array(v.buffer); };
  for (const [path, content] of Object.entries(files)) {
    const name = text.encode(path), data = text.encode(content), crc = crc32(data);
    // fields both headers share; 0x0800: names are UTF-8; 0x0021: 1 January 1980, the zip epoch
    const common = (v, at) => { v.setUint16(at, 20, true); v.setUint16(at + 2, 0x0800, true); v.setUint16(at + 8, 0x0021, true); v.setUint32(at + 10, crc, true); v.setUint32(at + 14, data.length, true); v.setUint32(at + 18, data.length, true); v.setUint16(at + 22, name.length, true); };
    const start = offset;
    body.push(record(30, (v) => { v.setUint32(0, 0x04034b50, true); common(v, 4); }), name, data);
    offset += 30 + name.length + data.length;
    directory.push(record(46, (v) => { v.setUint32(0, 0x02014b50, true); v.setUint16(4, 20, true); common(v, 6); v.setUint32(42, start, true); }), name);
    directorySize += 46 + name.length;
  }
  const count = Object.keys(files).length;
  const end = record(22, (v) => { v.setUint32(0, 0x06054b50, true); v.setUint16(8, count, true); v.setUint16(10, count, true); v.setUint32(12, directorySize, true); v.setUint32(16, offset, true); });
  return new Blob([...body, ...directory, end], { type: 'application/zip' });
}
