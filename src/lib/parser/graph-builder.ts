/**
 * Graph builder: transforms a GHChunkNode archive tree into the public GHDocument
 * structure consumed by the React Flow canvas and inspector.
 */

import type {
  GHAnnotation,
  GHBounds,
  GHComponent,
  GHDocument,
  GHDocumentMetadata,
  GHGroup,
  GHParameter,
  GHWire,
} from '@/lib/types/gh-schema';
import {
  findChunk,
  findChunks,
  getBool,
  getColor,
  getItem,
  getItems,
  getNumber,
  getRect,
  getString,
  type GHChunkNode,
  type GHColorValue,
} from './chunk-types';
import { classifyComponent } from './category-map';
import { parseBinaryGH } from './binary-reader';
import { parseXmlGHX } from './xml-reader';

const GROUP_TYPE_GUID = 'c552a431-af5b-46a9-a8a4-0fcbc27ef596';
const SCRIBBLE_TYPE_GUID = '7f5c6c55-f846-4a08-9c9a-cfdc28f469d4';
const ZERO_GUID = '00000000-0000-0000-0000-000000000000';
const MAX_CLUSTER_DEPTH = 5;

function accessLabel(code: number): 'item' | 'list' | 'tree' {
  if (code === 1) return 'list';
  if (code === 2) return 'tree';
  return 'item';
}

function colorToRgba(c: GHColorValue | undefined, defaultAlpha = 0.22): string {
  if (!c) return `rgba(100, 150, 75, ${defaultAlpha})`;
  // Grasshopper Group colours often store a=0 in ARGB when serialized without alpha;
  // normalize to a readable translucent tint.
  const rawAlpha = c.a === 0 ? defaultAlpha : c.a / 255;
  const alpha = Math.min(0.4, Math.max(0.14, rawAlpha));
  return `rgba(${c.r}, ${c.g}, ${c.b}, ${alpha.toFixed(2)})`;
}

function extractSourceGuids(chunk: GHChunkNode): string[] {
  const guids: string[] = [];
  for (const item of chunk.items) {
    if (item.name === 'Source' || /^Source_?\d*$/i.test(item.name)) {
      const g = String(item.value ?? '').trim();
      if (g && g !== ZERO_GUID) guids.push(g);
    }
  }
  const sourcesChunk = findChunk(chunk, 'Sources');
  if (sourcesChunk) {
    for (const item of sourcesChunk.items) {
      const g = String(item.value ?? '').trim();
      if (g && g !== ZERO_GUID) guids.push(g);
    }
  }
  return Array.from(new Set(guids));
}

function parseParameterChunk(chunk: GHChunkNode, isInput: boolean): GHParameter {
  const name = getString(chunk, 'Name', isInput ? 'Input' : 'Output');
  const nickName = getString(chunk, 'NickName', name);
  const instanceGuid = getString(chunk, 'InstanceGuid', '');
  const typeName = getString(chunk, 'TypeHintID', '') || getString(chunk, 'Description', '');
  const access = accessLabel(getNumber(chunk, 'Access', 0));
  const mapping = getNumber(chunk, 'Mapping', 0);
  const flatten = mapping === 1 || getBool(chunk, 'Flatten', false);
  const graft = mapping === 2 || getBool(chunk, 'Graft', false);
  const simplify = getBool(chunk, 'SimplifyData', false) || getBool(chunk, 'Simplify', false);
  const reverse = getBool(chunk, 'ReverseData', false) || getBool(chunk, 'Reverse', false);
  const sourceGuids = isInput ? extractSourceGuids(chunk) : [];

  return {
    instanceGuid,
    name,
    nickName,
    typeName,
    isInput,
    sourceGuids,
    access,
    ...(flatten ? { flatten } : {}),
    ...(graft ? { graft } : {}),
    ...(simplify ? { simplify } : {}),
    ...(reverse ? { reverse } : {}),
  };
}

function extractParameters(container: GHChunkNode): {
  inputs: GHParameter[];
  outputs: GHParameter[];
} {
  const inputs: GHParameter[] = [];
  const outputs: GHParameter[] = [];

  for (const child of container.chunks) {
    const n = child.name.toLowerCase();
    if (n === 'param_input' || n.startsWith('param_input_')) {
      inputs.push(parseParameterChunk(child, true));
    } else if (n === 'param_output' || n.startsWith('param_output_')) {
      outputs.push(parseParameterChunk(child, false));
    } else if (n === 'parameterdata') {
      for (const pc of child.chunks) {
        const pn = pc.name.toLowerCase();
        if (pn === 'inputparam' || pn.startsWith('param_input')) {
          inputs.push(parseParameterChunk(pc, true));
        } else if (pn === 'outputparam' || pn.startsWith('param_output')) {
          outputs.push(parseParameterChunk(pc, false));
        }
      }
    }
  }

  return { inputs, outputs };
}

function extractEmbeddedData(
  name: string,
  container: GHChunkNode,
): Record<string, unknown> | undefined {
  const data: Record<string, unknown> = {};

  const sliderChunk = findChunk(container, 'Slider');
  if (sliderChunk) {
    data.kind = 'slider';
    data.min = getNumber(sliderChunk, 'Min', 0);
    data.max = getNumber(sliderChunk, 'Max', 1);
    data.value = getNumber(sliderChunk, 'Value', 0);
    data.digits = getNumber(sliderChunk, 'Digits', 0);
    return data;
  }

  // Simplified .ghx sliders store Min/Max/Value directly on the object
  if (name.toLowerCase().includes('slider') || getItem(container, 'Value')) {
    if (getItem(container, 'Value') && (getItem(container, 'Min') || getItem(container, 'Max'))) {
      data.kind = 'slider';
      data.min = getNumber(container, 'Min', 0);
      data.max = getNumber(container, 'Max', 1);
      data.value = getNumber(container, 'Value', 0);
      return data;
    }
  }

  const userText = getItem(container, 'UserText');
  if (userText) {
    data.kind = 'panel';
    data.text = String(userText.value ?? '');
    return data;
  }

  const toggleVal = getItem(container, 'ToggleValue');
  if (toggleVal || name.toLowerCase().includes('boolean toggle')) {
    data.kind = 'toggle';
    data.value = toggleVal ? Boolean(toggleVal.value) : false;
    return data;
  }

  const listItemsChunk = findChunk(container, 'ListItems');
  if (listItemsChunk || name.toLowerCase().includes('value list')) {
    const items: Array<{ name: string; expression: string; selected: boolean }> = [];
    if (listItemsChunk) {
      for (const itemChunk of findChunks(listItemsChunk, 'ListItem')) {
        items.push({
          name: getString(itemChunk, 'Name', 'Item'),
          expression: getString(itemChunk, 'Expression', ''),
          selected: getBool(itemChunk, 'Selected', false),
        });
      }
    }
    const selIdx = Math.max(
      0,
      items.findIndex((x) => x.selected),
    );
    data.kind = 'valueList';
    data.items = items;
    data.selectedIndex = selIdx;
    return data;
  }

  const swatchColor =
    getColor(container, 'SwatchColor') ??
    (name.toLowerCase().includes('swatch') ? getColor(container, 'Colour') : null);
  if (swatchColor || name.toLowerCase().includes('swatch')) {
    const c = swatchColor ?? { r: 255, g: 255, b: 255, a: 255 };
    const toHex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
    data.kind = 'swatch';
    data.color = `#${toHex(c.r)}${toHex(c.g)}${toHex(c.b)}`;
    return data;
  }

  if (name.toLowerCase() === 'button') {
    data.kind = 'button';
    data.pressed = getBool(container, 'Pressed', false);
    return data;
  }

  const codeInput =
    getItem(container, 'CodeInput') ??
    getItem(container, 'ScriptSource') ??
    getItem(container, 'Code');
  if (codeInput) {
    data.kind = 'script';
    data.code = String(codeInput.value ?? '');
    return data;
  }

  return undefined;
}

function extractBounds(container: GHChunkNode, objChunk: GHChunkNode, index: number): GHBounds {
  const attr = findChunk(container, 'Attributes') ?? findChunk(objChunk, 'Attributes');
  const rect = getRect(attr, 'Bounds');
  if (rect && (rect.width > 0 || rect.height > 0)) {
    return rect;
  }
  const pivotItem = getItem(attr, 'Pivot');
  if (pivotItem?.value && typeof pivotItem.value === 'object') {
    const p = pivotItem.value as Record<string, unknown>;
    const px = Number(p.x ?? p.X ?? 0);
    const py = Number(p.y ?? p.Y ?? 0);
    if (Number.isFinite(px) && Number.isFinite(py)) {
      return { x: px - 50, y: py - 20, width: 120, height: 48 };
    }
  }
  // Fallback grid layout if a hand-crafted file omitted Bounds
  return {
    x: (index % 5) * 240,
    y: Math.floor(index / 5) * 140,
    width: 140,
    height: 60,
  };
}

function computeGroupBounds(
  memberGuids: string[],
  componentByGuid: Map<string, GHComponent>,
): GHBounds | undefined {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let matched = 0;

  for (const guid of memberGuids) {
    const comp = componentByGuid.get(guid);
    if (!comp) continue;
    matched++;
    minX = Math.min(minX, comp.bounds.x);
    minY = Math.min(minY, comp.bounds.y);
    maxX = Math.max(maxX, comp.bounds.x + Math.max(comp.bounds.width, 40));
    maxY = Math.max(maxY, comp.bounds.y + Math.max(comp.bounds.height, 20));
  }

  if (matched === 0) return undefined;
  const pad = 12;
  return {
    x: minX - pad,
    y: minY - pad - 14,
    width: maxX - minX + pad * 2,
    height: maxY - minY + pad * 2 + 14,
  };
}

export function buildDocumentFromArchive(root: GHChunkNode, clusterDepth = 0): GHDocument {
  const archiveVersion = getString(root, 'ArchiveVersion', '0.2.2');
  const definition = findChunk(root, 'Definition') ?? root;
  const defHeader = findChunk(definition, 'DefinitionHeader');
  const defProps = findChunk(definition, 'DefinitionProperties');
  const defObjects = findChunk(definition, 'DefinitionObjects');

  const metadata: GHDocumentMetadata = {
    name:
      getString(defProps, 'Name') ||
      getString(defHeader, 'Name') ||
      'Untitled Definition',
    description:
      getString(defProps, 'Description') ||
      getString(defHeader, 'Description') ||
      '',
    dateCreated: getString(defProps, 'Date', ''),
    archiveVersion,
  };

  const objectChunks = findChunks(defObjects, 'Object');
  const components: GHComponent[] = [];
  const rawGroups: GHGroup[] = [];
  const annotations: GHAnnotation[] = [];

  objectChunks.forEach((objChunk, idx) => {
    const container = findChunk(objChunk, 'Container') ?? objChunk;
    const typeGuid = getString(objChunk, 'GUID', '').toLowerCase();
    const name = getString(container, 'Name') || getString(objChunk, 'Name', 'Unknown');
    const nickName = getString(container, 'NickName') || getString(objChunk, 'NickName') || name;
    const instanceGuid =
      getString(container, 'InstanceGuid') ||
      getString(objChunk, 'InstanceGuid') ||
      `obj-${idx}-${typeGuid || 'unknown'}`;

    // 1. Groups
    if (name === 'Group' || typeGuid === GROUP_TYPE_GUID) {
      const color = getColor(container, 'Colour');
      const memberGuids = getItems(container, 'ID')
        .map((i) => String(i.value ?? '').trim())
        .filter((g) => g && g !== ZERO_GUID);

      rawGroups.push({
        instanceGuid,
        name: nickName || 'Group',
        nickName: nickName || 'Group',
        color: colorToRgba(color),
        memberGuids,
      });
      return;
    }

    // 2. Scribbles / Annotations
    if (name === 'Scribble' || typeGuid === SCRIBBLE_TYPE_GUID) {
      const bounds = extractBounds(container, objChunk, idx);
      const text = getString(container, 'Text', nickName || '');
      const color = getColor(container, 'Colour');
      annotations.push({
        instanceGuid,
        text,
        position: { x: bounds.x, y: bounds.y },
        fontSize: getNumber(container, 'FontSize', 14),
        color: color ? `rgb(${color.r}, ${color.g}, ${color.b})` : '#e5e5e5',
      });
      return;
    }

    // 3. Regular or standalone-param components
    const description = getString(container, 'Description') || getString(objChunk, 'Description', '');
    const bounds = extractBounds(container, objChunk, idx);
    const locked = getBool(container, 'Locked', false);
    const enabled = getBool(container, 'Enabled', !locked);
    const { category, subCategory } = classifyComponent(name);
    const embeddedData = extractEmbeddedData(name, container);

    const { inputs, outputs } = extractParameters(container);

    // 3b. Parse nested Cluster document if present (bounded recursion)
    let clusterDocument: GHDocument | undefined;
    if (name === 'Cluster' && clusterDepth < MAX_CLUSTER_DEPTH) {
      const clusterItem = getItem(container, 'ClusterDocument');
      if (clusterItem?.value) {
        try {
          if (clusterItem.value instanceof Uint8Array) {
            clusterDocument = buildDocumentFromArchive(
              parseBinaryGH(clusterItem.value),
              clusterDepth + 1,
            );
          } else if (typeof clusterItem.value === 'string' && clusterItem.value.trim()) {
            const raw = atob(clusterItem.value.trim());
            const bytes = new Uint8Array(raw.length);
            for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
            const head = new TextDecoder().decode(bytes.subarray(0, 16)).trimStart();
            if (head.startsWith('<')) {
              clusterDocument = buildDocumentFromArchive(
                parseXmlGHX(new TextDecoder().decode(bytes)),
                clusterDepth + 1,
              );
            } else {
              clusterDocument = buildDocumentFromArchive(parseBinaryGH(bytes), clusterDepth + 1);
            }
          }
        } catch {
          // Non-fatal: still render Cluster shell if nested bytes are unreadable
        }
      }
      if (clusterDocument) {
        clusterDocument.metadata.name = nickName || 'Cluster';
      }
    }

    // Standalone parameters (Number Slider, Panel, Relay, Curve, Geometry, etc.)
    // have no param_input/param_output chunks: Container itself IS the parameter.
    if (inputs.length === 0 && outputs.length === 0) {
      const directSources = extractSourceGuids(container);
      const isSourceOnly =
        name.toLowerCase().includes('slider') ||
        name.toLowerCase().includes('toggle') ||
        name.toLowerCase().includes('value list') ||
        name.toLowerCase().includes('swatch');

      if (!isSourceOnly) {
        inputs.push({
          instanceGuid,
          name: nickName || name,
          nickName: nickName || name,
          typeName: name,
          isInput: true,
          sourceGuids: directSources,
          access: 'item',
        });
      }

      outputs.push({
        instanceGuid,
        name: nickName || name,
        nickName: nickName || name,
        typeName: name,
        isInput: false,
        sourceGuids: [],
        access: 'item',
      });
    }

    components.push({
      instanceGuid,
      ...(typeGuid ? { objectGuid: typeGuid } : {}),
      name,
      nickName,
      description,
      category,
      subCategory,
      isEnabled: enabled,
      bounds,
      inputs,
      outputs,
      embeddedData,
      ...(clusterDocument ? { clusterDocument } : {}),
    });
  });

  // Build lookup tables for wire resolution & group bounding
  const componentByGuid = new Map<string, GHComponent>();
  const outputParamOwner = new Map<string, { componentId: string; paramId: string }>();

  for (const comp of components) {
    componentByGuid.set(comp.instanceGuid, comp);
    for (const out of comp.outputs) {
      if (out.instanceGuid) {
        outputParamOwner.set(out.instanceGuid, {
          componentId: comp.instanceGuid,
          paramId: out.instanceGuid,
        });
      }
    }
    // Also register the component's own InstanceGuid as a fallback source target
    if (!outputParamOwner.has(comp.instanceGuid) && comp.outputs[0]) {
      outputParamOwner.set(comp.instanceGuid, {
        componentId: comp.instanceGuid,
        paramId: comp.outputs[0].instanceGuid || comp.instanceGuid,
      });
    }
  }

  // Resolve wires from every input parameter's sourceGuids
  const wires: GHWire[] = [];
  const seenWires = new Set<string>();

  for (const targetComp of components) {
    for (const inputParam of targetComp.inputs) {
      for (const sourceGuid of inputParam.sourceGuids) {
        const source = outputParamOwner.get(sourceGuid);
        if (!source) continue;
        const id = `${source.componentId}:${source.paramId}->${targetComp.instanceGuid}:${inputParam.instanceGuid}`;
        if (seenWires.has(id)) continue;
        seenWires.add(id);
        wires.push({
          id,
          sourceComponentId: source.componentId,
          sourceParamId: source.paramId,
          targetComponentId: targetComp.instanceGuid,
          targetParamId: inputParam.instanceGuid,
        });
      }
    }
  }

  // Compute group bounds from member components
  const groups: GHGroup[] = rawGroups.map((g) => ({
    ...g,
    bounds: computeGroupBounds(g.memberGuids, componentByGuid),
  }));

  return {
    metadata,
    components,
    wires,
    groups,
    annotations,
  };
}
