import type { GHComponent, GHDocument, GHParameter } from '@/lib/types/gh-schema';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function itemXml(name: string, typeName: string, typeCode: number, value: string | number | boolean): string {
  return `<item name="${escapeXml(name)}" type_name="${typeName}" type_code="${typeCode}">${escapeXml(String(value))}</item>`;
}

function renderParamChunk(
  param: GHParameter,
  kind: 'param_input' | 'param_output',
  index: number,
  sourceIds: string[],
): string {
  const sourceItems = sourceIds.map((srcId) => itemXml('Source', 'gh_guid', 9, srcId)).join('');

  return `<chunk name="${kind}" index="${index}">
  <items count="${3 + sourceIds.length}">
    ${itemXml('Name', 'gh_string', 10, param.name)}
    ${itemXml('NickName', 'gh_string', 10, param.nickName || param.name)}
    ${itemXml('InstanceGuid', 'gh_guid', 9, param.instanceGuid)}
    ${sourceItems}
  </items>
</chunk>`;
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
  ];
  if (comp.description) {
    containerItems.push(itemXml('Description', 'gh_string', 10, comp.description));
  }

  const embedded = comp.embeddedData;
  if (embedded && typeof embedded.text === 'string') {
    containerItems.push(itemXml('UserText', 'gh_string', 10, embedded.text));
  }
  if (embedded && typeof embedded.expression === 'string') {
    containerItems.push(itemXml('Expression', 'gh_string', 10, embedded.expression));
  }

  const slider =
    embedded && embedded.slider && typeof embedded.slider === 'object'
      ? (embedded.slider as { min?: number; max?: number; value?: number; decimals?: number })
      : null;

  const sliderChunk = slider
    ? `<chunk name="Slider">
        <items count="4">
          ${itemXml('Min', 'gh_double', 6, slider.min ?? 0)}
          ${itemXml('Max', 'gh_double', 6, slider.max ?? 100)}
          ${itemXml('Value', 'gh_double', 6, slider.value ?? 0)}
          ${itemXml('Digits', 'gh_int32', 3, slider.decimals ?? 0)}
        </items>
      </chunk>`
    : '';

  const paramChunks: string[] = [];
  comp.inputs.forEach((p, i) => {
    paramChunks.push(renderParamChunk(p, 'param_input', i, wireTargets.get(p.instanceGuid) ?? []));
  });
  comp.outputs.forEach((p, i) => {
    paramChunks.push(renderParamChunk(p, 'param_output', i, []));
  });

  const subChunks = [
    `<chunk name="Attributes"><items count="${attrItems.length}">${attrItems.join('')}</items></chunk>`,
    sliderChunk,
    ...paramChunks,
  ].filter(Boolean);

  return `<chunk name="Object" index="${index}">
  <items count="2">
    ${itemXml('GUID', 'gh_guid', 9, comp.instanceGuid)}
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

  const objectChunks = components.map((comp, i) =>
    renderComponentChunk(comp, i, wireTargets, options?.nodePositions?.[comp.instanceGuid]),
  );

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
            ${itemXml('ObjectCount', 'gh_int32', 3, components.length)}
          </items>
          <chunks count="${objectChunks.length}">
            ${objectChunks.join('\n')}
          </chunks>
        </chunk>
      </chunks>
    </chunk>
  </chunks>
</Archive>`;
}
