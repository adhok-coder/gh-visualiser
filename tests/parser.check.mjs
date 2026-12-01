import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import Module from 'node:module';
import { execSync } from 'node:child_process';

const rootDir = path.resolve(import.meta.dirname, '..');
const outDir = path.join(rootDir, '.test-build');
const tmpTsConfig = path.join(rootDir, '.tsconfig.test.json');

fs.rmSync(outDir, { recursive: true, force: true });
fs.writeFileSync(
  tmpTsConfig,
  JSON.stringify({
    compilerOptions: {
      target: 'ES2020',
      module: 'commonjs',
      moduleResolution: 'node',
      esModuleInterop: true,
      skipLibCheck: true,
      strict: true,
      outDir,
      rootDir: path.join(rootDir, 'src'),
      baseUrl: rootDir,
      paths: { '@/*': ['src/*'] },
    },
    include: ['src/lib/**/*.ts'],
  }),
);

try {
  execSync(`npx tsc -p "${tmpTsConfig}"`, { stdio: 'inherit', cwd: rootDir });

  // Resolve @/* path aliases inside compiled CommonJS modules
  const origResolve = Module._resolveFilename;
  Module._resolveFilename = function (request, parent, isMain, options) {
    if (request.startsWith('@/')) {
      request = path.join(outDir, request.slice(2));
    }
    return origResolve.call(this, request, parent, isMain, options);
  };

  const require = Module.createRequire(import.meta.url);
  const { parseGHFile, parseGHXFile } = require(path.join(outDir, 'lib/parser/index.js'));
  const { analyzeDocument, buildAIExportJson } = require(path.join(outDir, 'lib/analysis/ai-export.js'));
  const { buildAnnotatedBundle, parseAnnotatedBundle } = require(path.join(outDir, 'lib/analysis/bundle.js'));
  const { analyzeTopology } = require(path.join(outDir, 'lib/analysis/topology.js'));
  const { diffDocuments } = require(path.join(outDir, 'lib/analysis/diff.js'));
  const { sanitizeBundle, sanitizeDownloadName, checkRateLimit } = require(path.join(outDir, 'lib/security/sanitize.js'));

  // 1. Real binary .gh file with components, sliders, panels, groups, and wires
  const icoBuf = fs.readFileSync(path.join(rootDir, 'public/samples/icosahedron-weave.gh'));
  const icoDoc = parseGHFile(icoBuf.buffer.slice(icoBuf.byteOffset, icoBuf.byteOffset + icoBuf.byteLength));
  assert.equal(icoDoc.components.length, 29, `Expected 29 components, got ${icoDoc.components.length}`);
  assert.ok(icoDoc.wires.length >= 25, `Expected >=25 resolved wires, got ${icoDoc.wires.length}`);
  assert.equal(icoDoc.groups.length, 31, `Expected 31 author groups, got ${icoDoc.groups.length}`);
  assert.ok(
    icoDoc.components.some((c) => c.embeddedData?.kind === 'slider'),
    'Expected at least one parsed Number Slider with embedded data',
  );
  assert.ok(
    icoDoc.components.some((c) => c.embeddedData?.kind === 'panel'),
    'Expected at least one parsed Panel with embedded text',
  );

  // 2. Real binary .gh parametric massing file
  const massBuf = fs.readFileSync(path.join(rootDir, 'public/samples/parametric-massing.gh'));
  const massDoc = parseGHFile(massBuf.buffer.slice(massBuf.byteOffset, massBuf.byteOffset + massBuf.byteLength));
  assert.ok(massDoc.components.length > 0, 'Expected components in parametric-massing.gh');
  assert.ok(massDoc.wires.length > 0, 'Expected wires in parametric-massing.gh');

  // 3. Binary .gh Ladybug Sunpath sample
  const ladybugBuf = fs.readFileSync(path.join(rootDir, 'public/samples/ladybug-sunpath.gh'));
  const ladybugDoc = parseGHFile(ladybugBuf.buffer.slice(ladybugBuf.byteOffset, ladybugBuf.byteOffset + ladybugBuf.byteLength));
  assert.ok(ladybugDoc.components.length > 0, `Expected components in ladybug-sunpath.gh, got ${ladybugDoc.components.length}`);
  assert.ok(ladybugDoc.wires.length > 0, `Expected wires in ladybug-sunpath.gh, got ${ladybugDoc.wires.length}`);

  // 4. Real binary .gh file containing nested Cluster(s)
  const clusterBuf = fs.readFileSync(path.join(rootDir, 'public/samples/wind-cluster-sample.gh'));
  const clusterDoc = parseGHFile(clusterBuf.buffer.slice(clusterBuf.byteOffset, clusterBuf.byteOffset + clusterBuf.byteLength));
  const clusterNode = clusterDoc.components.find((c) => c.clusterDocument);
  assert.ok(clusterNode?.clusterDocument, 'Expected at least one parsed nested Cluster document');
  assert.ok(clusterNode.clusterDocument.components.length > 0, 'Expected components inside Cluster');

  // 5. AI analysis & export + annotated bundle round-trip
  const summary = analyzeDocument(icoDoc);
  assert.ok(summary.plainEnglishSummary.includes('components'));
  const aiJson = buildAIExportJson(icoDoc, {}, []);
  assert.equal(aiJson.schema, 'gh-visualiser/ai-graph/v1');
  assert.equal(aiJson.nodes.length, icoDoc.components.length);
  assert.equal(aiJson.connections.length, icoDoc.wires.length);

  const bundle = buildAnnotatedBundle(icoDoc, 'icosahedron-weave.gh', {}, [], {});
  const restored = parseAnnotatedBundle(JSON.stringify(bundle));
  assert.equal(restored.document.components.length, icoDoc.components.length);
  assert.equal(restored.fileName, 'icosahedron-weave.gh');

  // 6. Topological analysis
  const topo = analyzeTopology(icoDoc);
  assert.ok(topo.criticalPathNodeIds.length >= 3, `Expected critical path >= 3 nodes, got ${topo.criticalPathNodeIds.length}`);
  assert.equal(topo.cycleNodeIds.length, 0, 'Expected DAG with 0 cycles in icosahedron-weave.gh');

  // 7. Version diff (self-diff = 0 changes, mutated clone = 1 modified)
  const selfDiff = diffDocuments(icoDoc, icoDoc);
  assert.equal(selfDiff.added.length, 0);
  assert.equal(selfDiff.removed.length, 0);
  assert.equal(selfDiff.modified.length, 0);
  const modifiedClone = structuredClone(icoDoc);
  const sliderIdx = modifiedClone.components.findIndex((c) => c.embeddedData?.kind === 'slider');
  modifiedClone.components[sliderIdx].embeddedData.value = 999;
  const modDiff = diffDocuments(icoDoc, modifiedClone);
  assert.equal(modDiff.modified.length, 1);

  // 8. Security & sanitization checks
  assert.throws(() => parseGHFile(new Uint8Array(256).buffer), /Corrupted \.gh file/);
  assert.equal(sanitizeDownloadName('../../evil<script>.gh'), 'evil_script');
  const polluted = JSON.parse(JSON.stringify(bundle));
  polluted['__proto__'] = { admin: true };
  const cleaned = sanitizeBundle(polluted);
  assert.equal(Object.prototype.hasOwnProperty.call(cleaned, '__proto__'), false);
  const rl1 = checkRateLimit('test-ip', 2, 60000);
  const rl2 = checkRateLimit('test-ip', 2, 60000);
  const rl3 = checkRateLimit('test-ip', 2, 60000);
  assert.equal(rl1.allowed, true);
  assert.equal(rl2.allowed, true);
  assert.equal(rl3.allowed, false);

  console.log('ALL PARSER & ANALYSIS CHECKS PASSED:');
  console.log(` - icosahedron-weave.gh: ${icoDoc.components.length} components, ${icoDoc.wires.length} wires, ${icoDoc.groups.length} groups`);
  console.log(` - parametric-massing.gh: ${massDoc.components.length} components, ${massDoc.wires.length} wires, ${massDoc.groups.length} groups`);
  console.log(` - ladybug-sunpath.gh: ${ladybugDoc.components.length} components, ${ladybugDoc.wires.length} wires, ${ladybugDoc.groups.length} groups`);
  console.log(` - wind-cluster-sample.gh: ${clusterDoc.components.length} components, cluster "${clusterNode.nickName}" has ${clusterNode.clusterDocument.components.length} inner components`);
} finally {
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.rmSync(tmpTsConfig, { force: true });
}
