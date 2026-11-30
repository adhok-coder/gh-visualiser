/**
 * Lightweight category classifier for Grasshopper components.
 * Maps known component names / plugin prefixes to Grasshopper ribbon tabs.
 */

const EXACT_CATEGORY: Record<string, [string, string]> = {
  'number slider': ['Params', 'Input'],
  'panel': ['Params', 'Input'],
  'boolean toggle': ['Params', 'Input'],
  'value list': ['Params', 'Input'],
  'colour swatch': ['Params', 'Input'],
  'button': ['Params', 'Input'],
  'md slider': ['Params', 'Input'],
  'graph mapper': ['Params', 'Input'],
  'relay': ['Params', 'Util'],
  'data': ['Params', 'Util'],
  'scribble': ['Params', 'Util'],
  'group': ['Params', 'Util'],
  'cluster': ['Params', 'Util'],
  'point': ['Params', 'Geometry'],
  'curve': ['Params', 'Geometry'],
  'brep': ['Params', 'Geometry'],
  'mesh': ['Params', 'Geometry'],
  'surface': ['Params', 'Geometry'],
  'vector': ['Params', 'Geometry'],
  'plane': ['Params', 'Geometry'],
  'number': ['Params', 'Primitive'],
  'integer': ['Params', 'Primitive'],
  'text': ['Params', 'Primitive'],
  'boolean': ['Params', 'Primitive'],
  'geometry': ['Params', 'Geometry'],
  'addition': ['Maths', 'Operators'],
  'subtraction': ['Maths', 'Operators'],
  'multiplication': ['Maths', 'Operators'],
  'division': ['Maths', 'Operators'],
  'series': ['Sets', 'Sequence'],
  'range': ['Sets', 'Sequence'],
  'list item': ['Sets', 'List'],
  'list length': ['Sets', 'List'],
  'sort list': ['Sets', 'List'],
  'merge': ['Sets', 'Tree'],
  'entwine': ['Sets', 'Tree'],
  'flatten tree': ['Sets', 'Tree'],
  'graft tree': ['Sets', 'Tree'],
  'simplify tree': ['Sets', 'Tree'],
  'shift list': ['Sets', 'List'],
  'cull pattern': ['Sets', 'Sequence'],
  'bounds': ['Maths', 'Domain'],
  'construct domain': ['Maths', 'Domain'],
  'deconstruct domain': ['Maths', 'Domain'],
  'remap numbers': ['Maths', 'Domain'],
  'xy plane': ['Vector', 'Plane'],
  'xz plane': ['Vector', 'Plane'],
  'yz plane': ['Vector', 'Plane'],
  'unit x': ['Vector', 'Vector'],
  'unit y': ['Vector', 'Vector'],
  'unit z': ['Vector', 'Vector'],
  'vector length': ['Vector', 'Vector'],
  'vector display ex': ['Display', 'Vector'],
  'construct point': ['Vector', 'Point'],
  'deconstruct': ['Vector', 'Point'],
  'distance': ['Vector', 'Point'],
  'move': ['Transform', 'Euclidean'],
  'rotate': ['Transform', 'Euclidean'],
  'scale': ['Transform', 'Affine'],
  'orient': ['Transform', 'Euclidean'],
  'line': ['Curve', 'Primitive'],
  'circle': ['Curve', 'Primitive'],
  'polyline': ['Curve', 'Spline'],
  'interpolate': ['Curve', 'Spline'],
  'divide curve': ['Curve', 'Division'],
  'extrude': ['Surface', 'Freeform'],
  'loft': ['Surface', 'Freeform'],
  'deconstruct brep': ['Surface', 'Analysis'],
  'boundary surfaces': ['Surface', 'Freeform'],
  'mesh edges': ['Mesh', 'Analysis'],
  'gradient': ['Params', 'Input'],
  'custom preview': ['Display', 'Preview'],
  'custom material preview': ['Display', 'Preview'],
  'python 3 script': ['Maths', 'Script'],
  'ghpython script': ['Maths', 'Script'],
  'c# script': ['Maths', 'Script'],
  'vb script': ['Maths', 'Script'],
};

const KEYWORD_CATEGORIES: Array<[RegExp, string]> = [
  [/\b(lb|ladybug)\b/i, 'Ladybug'],
  [/\b(hb|honeybee)\b/i, 'Honeybee'],
  [/\b(kangaroo|k2|solver|goal)\b/i, 'Kangaroo'],
  [/\b(python|c#|script|expression|evaluate)\b/i, 'Script'],
  [/\b(mesh|face|vertex|vertices|quad|triangul)\b/i, 'Mesh'],
  [/\b(brep|surface|loft|extrude|pipe|offset surface)\b/i, 'Surface'],
  [/\b(curve|line|circle|arc|polyline|spline|fillet)\b/i, 'Curve'],
  [/\b(vector|plane|point|grid|attractor)\b/i, 'Vector'],
  [/\b(intersect|split|trim|boolean|region)\b/i, 'Intersect'],
  [/\b(move|rotate|scale|mirror|orient|array|morph|box)\b/i, 'Transform'],
  [/\b(list|tree|branch|item|merge|graft|flatten|sort|cull|series|range|dispatch|partition)\b/i, 'Sets'],
  [/\b(preview|display|colour|color|swatch|gradient|legend)\b/i, 'Display'],
  [/\b(add|subtract|multiply|divide|domain|remap|mass|sin|cos|min|max|round)\b/i, 'Maths'],
];

export function classifyComponent(name: string): { category: string; subCategory: string } {
  const lower = name.trim().toLowerCase();
  if (EXACT_CATEGORY[lower]) {
    return { category: EXACT_CATEGORY[lower][0], subCategory: EXACT_CATEGORY[lower][1] };
  }
  for (const [pattern, cat] of KEYWORD_CATEGORIES) {
    if (pattern.test(name)) {
      return { category: cat, subCategory: '' };
    }
  }
  return { category: 'Component', subCategory: '' };
}
