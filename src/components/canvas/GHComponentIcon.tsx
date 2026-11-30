'use client';

import {
  Box,
  Calculator,
  Compass,
  Code2,
  Crosshair,
  Eye,
  GitBranch,
  Grid3x3,
  Layers,
  ListOrdered,
  Move,
  Palette,
  RotateCw,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  Spline,
  Sun,
  ToggleLeft,
  Triangle,
  Waypoints,
} from 'lucide-react';

interface GHComponentIconProps {
  name: string;
  category: string;
  className?: string;
}

export function GHComponentIcon({
  name,
  category,
  className = 'w-3 h-3 shrink-0',
}: GHComponentIconProps) {
  const lower = name.toLowerCase();

  // Specific component matches first
  if (lower.includes('slider')) return <SlidersHorizontal className={className} />;
  if (lower.includes('toggle')) return <ToggleLeft className={className} />;
  if (lower.includes('plane')) return <Grid3x3 className={className} />;
  if (lower.includes('point') || lower.includes('construct point')) return <Crosshair className={className} />;
  if (lower.includes('vector')) return <Compass className={className} />;
  if (lower.includes('move')) return <Move className={className} />;
  if (lower.includes('rotate') || lower.includes('orient')) return <RotateCw className={className} />;
  if (lower.includes('list') || lower.includes('sort') || lower.includes('series') || lower.includes('shift')) {
    return <ListOrdered className={className} />;
  }
  if (lower.includes('merge') || lower.includes('entwine') || lower.includes('graft') || lower.includes('flatten')) {
    return <GitBranch className={className} />;
  }
  if (lower.includes('divide') || lower.includes('line') || lower.includes('curve') || lower.includes('polyline') || lower.includes('pipe')) {
    return <Spline className={className} />;
  }
  if (lower.includes('icosahedron') || lower.includes('mesh') || lower.includes('platonic')) {
    return <Triangle className={className} />;
  }
  if (lower.includes('brep') || lower.includes('extrude') || lower.includes('loft') || lower.includes('surface')) {
    return <Box className={className} />;
  }
  if (lower.includes('gradient') || lower.includes('colour') || lower.includes('color')) {
    return <Palette className={className} />;
  }
  if (lower.includes('preview') || lower.includes('bifocals')) {
    return <Eye className={className} />;
  }
  if (lower.includes('python') || lower.includes('script') || lower.includes('c#')) {
    return <Code2 className={className} />;
  }
  if (lower.includes('kangaroo') || lower.includes('solver') || lower.includes('goal')) {
    return <Sparkles className={className} />;
  }
  if (lower.includes('sun') || lower.includes('wind') || lower.includes('radiation') || lower.includes('ladybug')) {
    return <Sun className={className} />;
  }

  // Category fallbacks
  switch (category) {
    case 'Maths':
      return <Calculator className={className} />;
    case 'Sets':
      return <ListOrdered className={className} />;
    case 'Vector':
      return <Compass className={className} />;
    case 'Curve':
      return <Spline className={className} />;
    case 'Surface':
      return <Box className={className} />;
    case 'Mesh':
      return <Triangle className={className} />;
    case 'Intersect':
      return <Scissors className={className} />;
    case 'Transform':
      return <Move className={className} />;
    case 'Display':
      return <Eye className={className} />;
    case 'Script':
      return <Code2 className={className} />;
    case 'Params':
      return <Waypoints className={className} />;
    default:
      return <Layers className={className} />;
  }
}
