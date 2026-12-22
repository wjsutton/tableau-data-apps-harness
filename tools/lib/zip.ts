// The files in a .zip or .twbx, read without unpacking it.
import { inflateRawSync } from 'node:zlib';

export function* zipEntries(file: Buffer): Generator<[name: string, read: () => Buffer]> {
  const end = file.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (end < 0) throw new Error('not a zip file');
  let at = file.readUInt32LE(end + 16);
  for (let i = file.readUInt16LE(end + 10); i > 0; i--) {
    const entry = at;
    const nameLength = file.readUInt16LE(entry + 28);
    yield [file.toString('utf8', entry + 46, entry + 46 + nameLength), () => {
      const local = file.readUInt32LE(entry + 42);
      const start = local + 30 + file.readUInt16LE(local + 26) + file.readUInt16LE(local + 28);
      const data = file.subarray(start, start + file.readUInt32LE(entry + 20));
      return file.readUInt16LE(entry + 10) === 0 ? data : inflateRawSync(data);
    }];
    at += 46 + nameLength + file.readUInt16LE(entry + 30) + file.readUInt16LE(entry + 32);
  }
}
