import type { GHAnnotation, GHComponent, GHDocument, GHGroup, GHParameter } from '@/lib/types/gh-schema';

const GROUP_TYPE_GUID = 'c552a431-af5b-46a9-a8a4-0fcbc27ef596';
const SCRIBBLE_TYPE_GUID = '7f5c6c55-f846-4a08-9c9a-cf348573b210';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function itemXml(
  name: string,
  typeName: string,
  typeCode: number,
  value: string | number | boolean,
): string {
  return `<item name="${escapeXml(name)}" type_name="${typeName}" type_code="${typeCode}">${escapeXml(String(value))}</item>`;
}

function renderParamChunk(
  param: GHParameter,
  kind: 'param_input' | 'param_output',
  index: number,
  sourceIds: string[],
): string {
  const mapping = param.flatten ? 1 : param.graft ? 2 : 0;
  const items: string[] = [
    itemXml('Name', 'gh_string', 10, param.name),
    itemXml('NickName', 'gh_string', 10, param.nickName || param.name),
    itemXml('InstanceGuid', 'gh_guid', 9, param.instanceGuid),
  ];
  if (mapping !== 0) items.push(itemXml('Mapping', 'gh_int32', 3, mapping));
  if (param.simplify) items.push(itemXml('SimplifyData', 'gh_bool', 1, true));
  if (param.reverse) items.push(itemXml('ReverseData', 'gh_bool', 1, true));
  for (const srcId of sourceIds) {
    items.push(itemXml('Source', 'gh_guid', 9, srcId));
  }

  return `<chunk name="${kind}" index="${index}">
  <items count="${items.length}">
    ${items.join('')}
  </items>
</chunk>`;
}

function hexToRgbString(hex: string): string | null {
  const clean = hex.trim().replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `255;${r};${g};${b}`;
}

function renderComponentChunk(
  comp: GHComponent,
  index: number,
  wireTargets: Map<string, string[]>,
  posOverride?: { x: number; y: number },
): string {
  const boundsX = posOverride?.x ?? comp.bounds.x;
  const boundsY = posOverride?.y ?? comp.bounds.y;
  const pivotX = boundsX + comp.bounds.width / 2;
  const pivotY = boundsY + comp.bounds.height / 2;

  const attrItems = [
    `<item name="Bounds" type_name="gh_drawing_rectanglef" type_code="35"><X>${boundsX}</X><Y>${boundsY}</Y><W>${comp.bounds.width}</W><H>${comp.bounds.height}</H></item>`,
    `<item name="Pivot" type_name="gh_drawing_pointf" type_code="31"><X>${pivotX}</X><Y>${pivotY}</Y></item>`,
  ];

  const containerItems = [
    itemXml('Name', 'gh_string', 10, comp.name),
    itemXml('NickName', 'gh_string', 10, comp.nickName || comp.name),
    itemXml('InstanceGuid', 'gh_guid', 9, comp.instanceGuid),
    itemXml('Enabled', 'gh_bool', 1, comp.isEnabled),
  ];
  if (comp.description) {
    containerItems.push(itemXml('Description', 'gh_string', 10, comp.description));
  }

  const embedded = comp.embeddedData;
  const extraChunks: string[] = [];

  if (embedded?.kind === 'panel' && typeof embedded.text === 'string') {
    containerItems.push(itemXml('UserText', 'gh_string', 10, embedded.text));
  } else if (embedded?.kind === 'toggle') {
    containerItems.push(itemXml('ToggleValue', 'gh_bool', 1, Boolean(embedded.value)));
  } else if (embedded?.kind === 'script' && typeof embedded.code === 'string') {
    containerItems.push(itemXml('CodeInput', 'gh_string', 10, embedded.code));
  } else if (embedded?.kind === 'swatch' && typeof embedded.color === 'string') {
    const argb = hexToRgbString(embedded.color);
    if (argb) containerItems.push(itemXml('SwatchColor', 'gh_drawing_color', 36, argb));
  } else if (embedded?.kind === 'valueList' && Array.isArray(embedded.items)) {
    const list = embedded.items as Array<{ name: string; expression?: string; selected?: boolean }>;
    const listChunks = list.map(
      (it, i) => `<chunk name="ListItem" index="${i}">
        <items count="3">
          ${itemXml('Name', 'gh_string', 10, it.name)}
          ${itemXml('Expression', 'gh_string', 10, it.expression ?? '')}
          ${itemXml('Selected', 'gh_bool', 1, Boolean(it.selected))}
        </items>
      </chunk>`,
    );
    extraChunks.push(`<chunk name="ListItems"><chunks count="${listChunks.length}">${listChunks.join('')}</chunks></chunk>`);
  } else if (embedded?.kind === 'slider') {
    extraChunks.push(`<chunk name="Slider">
        <items count="4">
          ${itemXml('Min', 'gh_double', 6, Number(embedded.min ?? 0))}
          ${itemXml('Max', 'gh_double', 6, Number(embedded.max ?? 100))}
          ${itemXml('Value', 'gh_double', 6, Number(embedded.value ?? 0))}
          ${itemXml('Digits', 'gh_int32', 3, Number(embedded.digits ?? 2))}
        </items>
      </chunk>`);
  }

  const paramChunks: string[] = [];
  comp.inputs.forEach((p, i) => {
    paramChunks.push(renderParamChunk(p, 'param_input', i, wireTargets.get(p.instanceGuid) ?? []));
  });
  comp.outputs.forEach((p, i) => {
    paramChunks.push(renderParamChunk(p, 'param_output', i, []));
  });

  const subChunks = [
    `<chunk name="Attributes"><items count="${attrItems.length}">${attrItems.join('')}</items></chunk>`,
    ...extraChunks,
    ...paramChunks,
  ];

  return `<chunk name="Object" index="${index}">
  <items count="2">
    ${itemXml('GUID', 'gh_guid', 9, comp.objectGuid || comp.instanceGuid)}
    ${itemXml('Name', 'gh_string', 10, comp.name)}
  </items>
  <chunks count="1">
    <chunk name="Container">
      <items count="${containerItems.length}">${containerItems.join('')}</items>
      <chunks count="${subChunks.length}">${subChunks.join('')}</chunks>
    </chunk>
  </chunks>
</chunk>`;
}

function renderGroupChunk(group: GHGroup, index: number, includedCompIds: Set<string>): string | null {
  const members = group.memberGuids.filter((id) => includedCompIds.has(id));
  if (members.length === 0) return null;

  const items = [
    itemXml('Name', 'gh_string', 10, 'Group'),
    itemXml('NickName', 'gh_string', 10, group.nickName || group.name || 'Group'),
    itemXml('InstanceGuid', 'gh_guid', 9, group.instanceGuid),
    ...members.map((id) => itemXml('ID', 'gh_guid', 9, id)),
  ];

  return `<chunk name="Object" index="${index}">
  <items count="2">
    ${itemXml('GUID', 'gh_guid', 9, GROUP_TYPE_GUID)}
    ${itemXml('Name', 'gh_string', 10, 'Group')}
  </items>
  <chunks count="1">
    <chunk name="Container">
      <items count="${items.length}">${items.join('')}</items>
    </chunk>
  </chunks>
</chunk>`;
}

function renderScribbleChunk(
  ann: GHAnnotation,
  index: number,
  posOverride?: { x: number; y: number },
): string {
  const x = posOverride?.x ?? ann.position.x;
  const y = posOverride?.y ?? ann.position.y;
  return `<chunk name="Object" index="${index}">
  <items count="2">
    ${itemXml('GUID', 'gh_guid', 9, SCRIBBLE_TYPE_GUID)}
    ${itemXml('Name', 'gh_string', 10, 'Scribble')}
  </items>
  <chunks count="1">
    <chunk name="Container">
      <items count="4">
        ${itemXml('Name', 'gh_string', 10, 'Scribble')}
        ${itemXml('NickName', 'gh_string', 10, 'Scribble')}
        ${itemXml('InstanceGuid', 'gh_guid', 9, ann.instanceGuid)}
        ${itemXml('Text', 'gh_string', 10, ann.text)}
      </items>
      <chunks count="1">
        <chunk name="Attributes">
          <items count="2">
            <item name="Bounds" type_name="gh_drawing_rectanglef" type_code="35"><X>${x}</X><Y>${y}</Y><W>120</W><H>30</H></item>
            <item name="Pivot" type_name="gh_drawing_pointf" type_code="31"><X>${x}</X><Y>${y}</Y></item>
          </items>
        </chunk>
      </chunks>
    </chunk>
  </chunks>
</chunk>`;
}

export function isGrasshopperXmlClipboard(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed.startsWith('<')) return false;
  return (
    trimmed.includes('<Archive') &&
    (trimmed.includes('<chunk') || trimmed.includes('DefinitionObjects') || trimmed.includes('GH_Document'))
  );
}

export function serializeDocumentToGhx(
  doc: GHDocument,
  options?: { selectedIds?: string[]; nodePositions?: Record<string, { x: number; y: number }> },
): string {
  const selectedSet =
    options?.selectedIds && options.selectedIds.length > 0 ? new Set(options.selectedIds) : null;

  const components = selectedSet
    ? doc.components.filter((c) => selectedSet.has(c.instanceGuid))
    : doc.components;

  const includedCompIds = new Set(components.map((c) => c.instanceGuid));

  const wireTargets = new Map<string, string[]>();
  for (const w of doc.wires) {
    if (!includedCompIds.has(w.sourceComponentId) || !includedCompIds.has(w.targetComponentId)) {
      continue;
    }
    const list = wireTargets.get(w.targetParamId) ?? [];
    list.push(w.sourceParamId);
    wireTargets.set(w.targetParamId, list);
  }

  const chunks: string[] = components.map((comp, i) =>
    renderComponentChunk(comp, i, wireTargets, options?.nodePositions?.[comp.instanceGuid]),
  );

  for (const g of doc.groups) {
    const gc = renderGroupChunk(g, chunks.length, includedCompIds);
    if (gc) chunks.push(gc);
  }

  if (!selectedSet) {
    for (const ann of doc.annotations) {
      chunks.push(
        renderScribbleChunk(
          ann,
          chunks.length,
          options?.nodePositions?.[`scribble-${ann.instanceGuid}`],
        ),
      );
    }
  }

  return `<?xml version="1.0" encoding="utf-8" standalone="yes"?>
<Archive name="Archive">
  <items count="1">
    ${itemXml('ArchiveVersion', 'gh_version', 80, doc.metadata.archiveVersion || '0.2.2')}
  </items>
  <chunks count="1">
    <chunk name="Definition">
      <chunks count="1">
        <chunk name="DefinitionObjects">
          <items count="1">
            ${itemXml('ObjectCount', 'gh_int32', 3, chunks.length)}
          </items>
          <chunks count="${chunks.length}">
            ${chunks.join('\n')}
          </chunks>
        </chunk>
      </chunks>
    </chunk>
  </chunks>
</Archive>`;
}
