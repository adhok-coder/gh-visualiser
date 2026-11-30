/**
 * Public API for parsing Grasshopper (.gh binary and .ghx XML) files.
 */

import type { GHDocument } from '@/lib/types/gh-schema';
import { parseBinaryGH } from './binary-reader';
import { parseXmlGHX } from './xml-reader';
import { buildDocumentFromArchive } from './graph-builder';

export function parseGHFile(buffer: ArrayBuffer): GHDocument {
  const bytes = new Uint8Array(buffer);
  // Some files saved with .gh extension may actually be plain XML
  const head = new TextDecoder('utf-8').decode(bytes.subarray(0, Math.min(32, bytes.length))).trimStart();
  if (head.startsWith('<')) {
    return parseGHXFile(new TextDecoder('utf-8').decode(bytes));
  }
  const archive = parseBinaryGH(bytes);
  return buildDocumentFromArchive(archive);
}

export function parseGHXFile(xmlText: string): GHDocument {
  const archive = parseXmlGHX(xmlText);
  return buildDocumentFromArchive(archive);
}
