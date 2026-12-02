// Shared TypeScript interfaces for the parsed Grasshopper document model.
// The parser produces a GHDocument; the canvas consumes it.

export interface GHBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface GHParameter {
  instanceGuid: string;
  name: string;
  nickName: string;
  typeName: string;
  isInput: boolean;
  /** Only populated for input parameters – GUIDs of connected source params. */
  sourceGuids: string[];
  persistentData?: unknown;
  access: 'item' | 'list' | 'tree';
  flatten?: boolean;
  graft?: boolean;
  simplify?: boolean;
  reverse?: boolean;
}

export interface GHComponent {
  instanceGuid: string;
  objectGuid?: string;
  name: string;
  nickName: string;
  description: string;
  category: string;
  subCategory: string;
  isEnabled: boolean;
  bounds: GHBounds;
  inputs: GHParameter[];
  outputs: GHParameter[];
  embeddedData?: Record<string, unknown>;
  /** Parsed internal definition if this component is a Grasshopper Cluster. */
  clusterDocument?: GHDocument;
}

export interface GHWire {
  id: string;
  sourceComponentId: string;
  sourceParamId: string;
  targetComponentId: string;
  targetParamId: string;
}

export interface GHGroup {
  instanceGuid: string;
  name: string;
  nickName: string;
  color: string;
  memberGuids: string[];
  bounds?: GHBounds;
}

export interface GHAnnotation {
  instanceGuid: string;
  text: string;
  position: { x: number; y: number };
  fontSize: number;
  color: string;
}

export interface GHDocumentMetadata {
  name: string;
  description: string;
  dateCreated: string;
  archiveVersion: string;
  thumbnail?: string;
}

export interface GHDocument {
  metadata: GHDocumentMetadata;
  components: GHComponent[];
  wires: GHWire[];
  groups: GHGroup[];
  annotations: GHAnnotation[];
}
