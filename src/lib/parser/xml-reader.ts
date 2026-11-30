/**
 * XML .ghx reader.
 *
 * Parses .ghx XML into the exact same GHChunkNode tree produced by binary-reader.ts.
 * Handles both standard GH_IO XML (<Archive><items><item ... type_code="..."> and
 * <chunks><chunk ...>) as well as simplified hand-authored .ghx files.
 */

import { XMLParser } from 'fast-xml-parser';
import type { GHChunkNode, GHItemNode } from './chunk-types';

type OrderedNode = {
  ':@'?: Record<string, string>;
  '#text'?: string;
  [tag: string]: OrderedNode[] | Record<string, string> | string | undefined;
};

const MAX_XML_LENGTH = 30 * 1024 * 1024;
const MAX_XML_CHUNK_DEPTH = 64;

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '',
  attributesGroupName: ':@',
  preserveOrder: true,
  parseTagValue: false,
  trimValues: false,
  allowBooleanAttributes: true,
  processEntities: false,
});

function getTagName(node: OrderedNode): string | undefined {
  return Object.keys(node).find((k) => k !== ':@' && k !== '#text');
}

function getText(children: OrderedNode[] | undefined): string {
  if (!children) return '';
  for (const child of children) {
    if (typeof child['#text'] === 'string') return child['#text'];
  }
  return '';
}

function getSubTagText(children: OrderedNode[] | undefined, tag: string): string | undefined {
  if (!children) return undefined;
  for (const child of children) {
    if (Array.isArray(child[tag])) {
      return getText(child[tag] as OrderedNode[]);
    }
  }
  return undefined;
}

function parseXmlItemValue(
  typeCode: number,
  typeName: string,
  children: OrderedNode[] | undefined,
): unknown {
  const t = typeName.toLowerCase();
  const raw = getText(children).trim();

  if (typeCode === 1 || t === 'gh_bool' || t === 'boolean' || t === 'bool') {
    return raw.toLowerCase() === 'true' || raw === '1';
  }
  if (typeCode === 2 || typeCode === 3 || t === 'gh_int32' || t === 'integer' || t === 'int') {
    const n = parseInt(raw, 10);
    return Number.isFinite(n) ? n : 0;
  }
  if (typeCode === 5 || typeCode === 6 || t === 'gh_single' || t === 'gh_double' || t === 'double' || t === 'single') {
    const n = parseFloat(raw);
    return Number.isFinite(n) ? n : 0;
  }
  if (
    typeCode === 34 ||
    typeCode === 35 ||
    t === 'gh_drawing_rectangle' ||
    t === 'gh_drawing_rectanglef' ||
    t === 'rectangle'
  ) {
    return {
      x: parseFloat(getSubTagText(children, 'X') ?? '0'),
      y: parseFloat(getSubTagText(children, 'Y') ?? '0'),
      width: parseFloat(
        getSubTagText(children, 'Width') ?? getSubTagText(children, 'W') ?? '0',
      ),
      height: parseFloat(
        getSubTagText(children, 'Height') ?? getSubTagText(children, 'H') ?? '0',
      ),
    };
  }
  if (typeCode === 30 || typeCode === 31 || t === 'gh_drawing_point' || t === 'gh_drawing_pointf' || t === 'point') {
    return {
      x: parseFloat(getSubTagText(children, 'X') ?? '0'),
      y: parseFloat(getSubTagText(children, 'Y') ?? '0'),
    };
  }
  if (typeCode === 36 || t === 'gh_drawing_color' || t === 'color') {
    const argbAttr = getSubTagText(children, 'ARGB');
    if (argbAttr) {
      const argb = parseInt(argbAttr, 10);
      return {
        b: argb & 0xff,
        g: (argb >> 8) & 0xff,
        r: (argb >> 16) & 0xff,
        a: (argb >>> 24) & 0xff,
      };
    }
    return {
      a: parseInt(getSubTagText(children, 'A') ?? '255', 10),
      r: parseInt(getSubTagText(children, 'R') ?? '128', 10),
      g: parseInt(getSubTagText(children, 'G') ?? '128', 10),
      b: parseInt(getSubTagText(children, 'B') ?? '128', 10),
    };
  }
  if (typeCode === 80 || t === 'gh_version') {
    const major = getSubTagText(children, 'Major') ?? '0';
    const minor = getSubTagText(children, 'Minor') ?? '0';
    const rev = getSubTagText(children, 'Revision') ?? '0';
    return `${major}.${minor}.${rev}`;
  }

  return getText(children);
}

function readChunkElement(node: OrderedNode, tagName: string, depth = 0): GHChunkNode {
  if (depth > MAX_XML_CHUNK_DEPTH) {
    throw new Error(`XML archive nesting exceeds maximum depth (${MAX_XML_CHUNK_DEPTH}).`);
  }
  const attrs = node[':@'] ?? {};
  const name = attrs.name ?? tagName;
  const index = attrs.index !== undefined ? parseInt(attrs.index, 10) : -1;
  const children = (node[tagName] as OrderedNode[] | undefined) ?? [];

  const items: GHItemNode[] = [];
  const chunks: GHChunkNode[] = [];

  for (const child of children) {
    const childTag = getTagName(child);
    if (!childTag) continue;

    if (childTag === 'items') {
      const inner = (child['items'] as OrderedNode[] | undefined) ?? [];
      for (const itemNode of inner) {
        if (getTagName(itemNode) === 'item') {
          items.push(readItemElement(itemNode));
        }
      }
    } else if (childTag === 'item') {
      items.push(readItemElement(child));
    } else if (childTag === 'chunks') {
      const inner = (child['chunks'] as OrderedNode[] | undefined) ?? [];
      for (const chunkNode of inner) {
        if (getTagName(chunkNode) === 'chunk') {
          chunks.push(readChunkElement(chunkNode, 'chunk', depth + 1));
        }
      }
    } else if (childTag === 'chunk') {
      chunks.push(readChunkElement(child, 'chunk', depth + 1));
    }
  }

  return { name, index, items, chunks };
}

function readItemElement(node: OrderedNode): GHItemNode {
  const attrs = node[':@'] ?? {};
  const name = attrs.name ?? '';
  const index = attrs.index !== undefined ? parseInt(attrs.index, 10) : -1;
  const typeCode = attrs.type_code !== undefined ? parseInt(attrs.type_code, 10) : 0;
  const typeName = attrs.type_name ?? attrs.type ?? '';
  const children = node['item'] as OrderedNode[] | undefined;

  return {
    name,
    index,
    typeCode,
    value: parseXmlItemValue(typeCode, typeName, children),
  };
}

export function parseXmlGHX(xmlText: string): GHChunkNode {
  if (xmlText.length > MAX_XML_LENGTH) {
    throw new Error('XML file exceeds maximum allowed size (30 MB).');
  }
  const trimmed = xmlText.trim();
  if (!trimmed.startsWith('<')) {
    throw new Error('Invalid .ghx file: expected XML content.');
  }

  const parsed = xmlParser.parse(trimmed) as OrderedNode[];
  if (!Array.isArray(parsed)) {
    throw new Error('Failed to parse .ghx XML.');
  }

  const archiveNode = parsed.find((n) => 'Archive' in n || 'archive' in n);
  if (!archiveNode) {
    throw new Error('Invalid .ghx file: missing <Archive> root element.');
  }

  const tag = 'Archive' in archiveNode ? 'Archive' : 'archive';
  return readChunkElement(archiveNode, tag);
}
