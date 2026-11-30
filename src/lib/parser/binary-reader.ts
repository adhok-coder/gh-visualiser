/**
 * Binary .gh reader.
 *
 * Real .gh files are raw Deflate streams (no zlib/gzip wrapper) containing
 * GH_IO.dll's binary chunk/item tree. For resilience we try raw Deflate first,
 * then standard zlib/gzip inflate, and finally UTF-8 XML fallback.
 */

import { inflate, inflateRaw } from 'pako';
import type { GHChunkNode, GHItemNode } from './chunk-types';

const MAX_DECOMPRESSED_BYTES = 25 * 1024 * 1024; // 25 MB decompression bomb cap
const MAX_CHUNK_DEPTH = 64;
const MAX_CHILDREN_PER_CHUNK = 50_000;

interface Cursor {
  offset: number;
}

class BinaryReader {
  private readonly view: DataView;
  private readonly bytes: Uint8Array;
  private readonly decoder = new TextDecoder('utf-8');
  private readonly cur: Cursor = { offset: 0 };

  constructor(bytes: Uint8Array) {
    this.bytes = bytes;
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }

  readByte(): number {
    if (this.cur.offset >= this.bytes.length) {
      throw new Error(`Unexpected EOF at byte ${this.cur.offset}`);
    }
    return this.bytes[this.cur.offset++];
  }

  readInt32(): number {
    const val = this.view.getInt32(this.cur.offset, true);
    this.cur.offset += 4;
    return val;
  }

  readInt64String(): string {
    const low = this.view.getUint32(this.cur.offset, true);
    const high = this.view.getInt32(this.cur.offset + 4, true);
    this.cur.offset += 8;
    const big = (BigInt(high) << BigInt(32)) | BigInt(low);
    return big.toString();
  }

  readFloat32(): number {
    const val = this.view.getFloat32(this.cur.offset, true);
    this.cur.offset += 4;
    return val;
  }

  readFloat64(): number {
    const val = this.view.getFloat64(this.cur.offset, true);
    this.cur.offset += 8;
    return val;
  }

  read7BitEncodedInt(): number {
    let num = 0;
    let shift = 0;
    while (true) {
      const b = this.readByte();
      num |= (b & 0x7f) << shift;
      if ((b & 0x80) === 0) break;
      shift += 7;
      if (shift > 35) throw new Error('Corrupt 7-bit encoded integer');
    }
    return num;
  }

  readString(): string {
    const len = this.read7BitEncodedInt();
    if (len === 0) return '';
    if (this.cur.offset + len > this.bytes.length) {
      throw new Error(`String length ${len} exceeds buffer at ${this.cur.offset}`);
    }
    const slice = this.bytes.subarray(this.cur.offset, this.cur.offset + len);
    this.cur.offset += len;
    return this.decoder.decode(slice);
  }

  readGuid(): string {
    const d1 = this.view.getUint32(this.cur.offset, true).toString(16).padStart(8, '0');
    const d2 = this.view.getUint16(this.cur.offset + 4, true).toString(16).padStart(4, '0');
    const d3 = this.view.getUint16(this.cur.offset + 6, true).toString(16).padStart(4, '0');
    let d4 = '';
    for (let i = 8; i < 10; i++) {
      d4 += this.bytes[this.cur.offset + i].toString(16).padStart(2, '0');
    }
    let d5 = '';
    for (let i = 10; i < 16; i++) {
      d5 += this.bytes[this.cur.offset + i].toString(16).padStart(2, '0');
    }
    this.cur.offset += 16;
    return `${d1}-${d2}-${d3}-${d4}-${d5}`;
  }

  skip(bytes: number): void {
    this.cur.offset += bytes;
  }

  readChunk(depth = 0): GHChunkNode {
    if (depth > MAX_CHUNK_DEPTH) {
      throw new Error(`Archive nesting exceeds maximum depth (${MAX_CHUNK_DEPTH}).`);
    }
    const name = this.readString();
    const index = this.readInt32();
    const itemCount = this.readInt32();
    const chunkCount = this.readInt32();
    if (
      itemCount < 0 ||
      chunkCount < 0 ||
      itemCount > MAX_CHILDREN_PER_CHUNK ||
      chunkCount > MAX_CHILDREN_PER_CHUNK
    ) {
      throw new Error(`Invalid archive counts on chunk "${name}".`);
    }

    const items: GHItemNode[] = [];
    for (let i = 0; i < itemCount; i++) {
      items.push(this.readItem());
    }

    const chunks: GHChunkNode[] = [];
    for (let i = 0; i < chunkCount; i++) {
      chunks.push(this.readChunk(depth + 1));
    }

    return { name, index, items, chunks };
  }

  private readItem(): GHItemNode {
    const name = this.readString();
    const index = this.readInt32();
    const typeCode = this.readInt32();
    let value: unknown = null;

    switch (typeCode) {
      case 0: // gh_unset
        break;
      case 1: // gh_bool
        value = this.readByte() !== 0;
        break;
      case 2: // gh_byte
        value = this.readByte();
        break;
      case 3: // gh_int32
        value = this.readInt32();
        break;
      case 4: // gh_int64
        value = this.readInt64String();
        break;
      case 5: // gh_single
        value = this.readFloat32();
        break;
      case 6: // gh_double
        value = this.readFloat64();
        break;
      case 7: // gh_decimal (16 bytes)
        this.skip(16);
        break;
      case 8: // gh_date (.NET DateTime binary / ticks)
        value = this.readDateIso();
        break;
      case 9: // gh_guid
        value = this.readGuid();
        break;
      case 10: // gh_string
        value = this.readString();
        break;
      case 20: // gh_bytearray
      case 37: { // gh_drawing_bitmap
        const len = this.readInt32();
        if (len > 0) {
          if (typeCode === 37 || name === 'ClusterDocument') {
            value = this.bytes.slice(this.cur.offset, this.cur.offset + len);
          }
          this.skip(len);
        }
        break;
      }
      case 21: { // gh_doublearray
        const len = this.readInt32();
        const arr: number[] = [];
        for (let i = 0; i < len; i++) arr.push(this.readFloat64());
        value = arr;
        break;
      }
      case 30: // gh_drawing_point
        value = { x: this.readInt32(), y: this.readInt32() };
        break;
      case 31: // gh_drawing_pointf
        value = { x: this.readFloat32(), y: this.readFloat32() };
        break;
      case 32: // gh_drawing_size
        value = { width: this.readInt32(), height: this.readInt32() };
        break;
      case 33: // gh_drawing_sizef
        value = { width: this.readFloat32(), height: this.readFloat32() };
        break;
      case 34: // gh_drawing_rectangle
        value = {
          x: this.readInt32(),
          y: this.readInt32(),
          width: this.readInt32(),
          height: this.readInt32(),
        };
        break;
      case 35: // gh_drawing_rectanglef
        value = {
          x: this.readFloat32(),
          y: this.readFloat32(),
          width: this.readFloat32(),
          height: this.readFloat32(),
        };
        break;
      case 36: { // gh_drawing_color (ARGB int32 LE -> B, G, R, A)
        const argb = this.readInt32();
        value = {
          b: argb & 0xff,
          g: (argb >> 8) & 0xff,
          r: (argb >> 16) & 0xff,
          a: (argb >>> 24) & 0xff,
        };
        break;
      }
      case 50: // gh_point2d
        value = { x: this.readFloat64(), y: this.readFloat64() };
        break;
      case 51: // gh_point3d
        value = { x: this.readFloat64(), y: this.readFloat64(), z: this.readFloat64() };
        break;
      case 52: // gh_point4d
        value = {
          x: this.readFloat64(),
          y: this.readFloat64(),
          z: this.readFloat64(),
          w: this.readFloat64(),
        };
        break;
      case 60: // gh_interval1d
        this.skip(16);
        break;
      case 61: // gh_interval2d
        this.skip(32);
        break;
      case 70: // gh_line
        this.skip(48);
        break;
      case 71: // gh_boundingbox
        this.skip(48);
        break;
      case 72: // gh_plane
        this.skip(72);
        break;
      case 80: { // gh_version
        const major = this.readInt32();
        const minor = this.readInt32();
        const revision = this.readInt32();
        value = `${major}.${minor}.${revision}`;
        break;
      }
      default:
        throw new Error(`Unsupported GH binary type_code ${typeCode} on item "${name}"`);
    }

    return { name, index, typeCode, value };
  }

  private readDateIso(): string {
    const low = this.view.getUint32(this.cur.offset, true);
    const high = this.view.getUint32(this.cur.offset + 4, true);
    this.cur.offset += 8;
    // .NET DateTime.ToBinary(): top 2 bits are DateTimeKind, lower 62 bits are 100ns ticks since 0001-01-01
    const raw = (BigInt(high) << BigInt(32)) | BigInt(low);
    const ticks = raw & BigInt('0x3fffffffffffffff');
    const unixEpochTicks = BigInt('621355968000000000');
    const ms = Number((ticks - unixEpochTicks) / BigInt(10000));
    if (!Number.isFinite(ms) || ms < -8.64e15 || ms > 8.64e15) return '';
    return new Date(ms).toISOString();
  }
}

export function decompressGHBytes(buffer: ArrayBuffer | Uint8Array): Uint8Array {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  if (bytes.length === 0) {
    throw new Error('Empty .gh file.');
  }

  // Detect zero-filled / corrupted uploads early for a clear error message
  const probeLen = Math.min(bytes.length, 512);
  let allZero = true;
  for (let i = 0; i < probeLen; i++) {
    if (bytes[i] !== 0) {
      allZero = false;
      break;
    }
  }
  if (allZero) {
    throw new Error('Corrupted .gh file: header contains only null bytes (0x00).');
  }

  // Real .gh files are raw Deflate streams. Try inflateRaw first.
  let out: Uint8Array;
  try {
    out = inflateRaw(bytes);
  } catch {
    // Fallback: try standard zlib/gzip inflate (in case of wrapped streams)
    const gzipIdx = findGzipMagic(bytes);
    if (gzipIdx >= 0) {
      out = inflate(bytes.subarray(gzipIdx));
    } else {
      try {
        out = inflate(bytes);
      } catch {
        throw new Error(
          'Unable to decompress .gh file: not a valid Deflate/GZip Grasshopper archive.',
        );
      }
    }
  }

  if (out.byteLength > MAX_DECOMPRESSED_BYTES) {
    throw new Error(
      `Decompressed archive exceeds maximum allowed size (${MAX_DECOMPRESSED_BYTES / (1024 * 1024)} MB).`,
    );
  }
  return out;
}

function findGzipMagic(bytes: Uint8Array): number {
  const limit = Math.min(bytes.length - 1, 1024);
  for (let i = 0; i <= limit; i++) {
    if (bytes[i] === 0x1f && bytes[i + 1] === 0x8b) return i;
  }
  return -1;
}

export function parseBinaryGH(buffer: ArrayBuffer | Uint8Array): GHChunkNode {
  const decompressed = decompressGHBytes(buffer);
  const reader = new BinaryReader(decompressed);
  return reader.readChunk();
}
