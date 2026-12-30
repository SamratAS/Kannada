// Store already-compressed JPEGs and small text files without a network upload.
async function zipCards(entries) {
  const encoder = new TextEncoder(),
    records = [],
    index = [];
  const table = Array.from({ length: 256 }, (_, v) => {
    for (let i = 0; i < 8; i++) v = (v >>> 1) ^ (v & 1 ? 0xedb88320 : 0);
    return v >>> 0;
  });
  const two = (n) => [n & 255, (n >>> 8) & 255],
    four = (n) => [...two(n), ...two(n >>> 16)];
  let offset = 0,
    size = 0;
  for (const [key, file] of entries) {
    const name = encoder.encode(key);
    const bytes =
      typeof file === 'string' ? encoder.encode(file) : new Uint8Array(await file.arrayBuffer());
    let crc = -1;
    for (const b of bytes) crc = (crc >>> 8) ^ table[(crc ^ b) & 255];
    const now = new Date();
    const d = (now.getFullYear() - 1980) * 512 + (now.getMonth() + 1) * 32 + now.getDate();
    const info = [
      ...two(20),
      ...two(2048),
      ...two(0),
      ...two(0),
      ...two(d),
      ...four(~crc),
      ...four(bytes.length),
      ...four(bytes.length),
      ...two(name.length),
      ...two(0),
    ];
    const entry = new Uint8Array([80, 75, 3, 4, ...info, ...name]);
    const listing = new Uint8Array([
      80,
      75,
      1,
      2,
      ...two(20),
      ...info,
      ...two(0),
      ...two(0),
      ...two(0),
      ...four(0),
      ...four(offset),
      ...name,
    ]);
    records.push(entry, bytes);
    index.push(listing);
    offset += entry.length + bytes.length;
    size += listing.length;
  }
  const end = new Uint8Array([
    80,
    75,
    5,
    6,
    0,
    0,
    0,
    0,
    ...two(entries.length),
    ...two(entries.length),
    ...four(size),
    ...four(offset),
    0,
    0,
  ]);
  return new Blob([...records, ...index, end], { type: 'application/zip' });
}
if (typeof module !== 'undefined') module.exports = zipCards;
