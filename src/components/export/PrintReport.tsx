'use client';

import { Printer, X } from 'lucide-react';
import type { GHDocument } from '@/lib/types/gh-schema';
import { analyzeDocument } from '@/lib/analysis/ai-export';
import { useViewerStore } from '@/store/useViewerStore';

interface PrintReportProps {
  document: GHDocument;
  fileName: string;
}

function formatEntryValue(embedded?: Record<string, unknown>): string | null {
  if (!embedded) return null;
  const slider = embedded.slider as { value?: unknown } | undefined;
  if (slider && slider.value !== undefined) return String(slider.value);
  if (typeof embedded.text === 'string' && embedded.text.trim()) return embedded.text.trim().slice(0, 40);
  if (embedded.value !== undefined) return String(embedded.value);
  return null;
}

export default function PrintReport({ document, fileName }: PrintReportProps) {
  const { userComments, userGroups, pdfReportOpen, pdfCanvasImage, closePdfReport } =
    useViewerStore();
  const summary = analyzeDocument(document, userComments, userGroups);
  const compMap = new Map(document.components.map((c) => [c.instanceGuid, c]));
  const commentEntries = Object.entries(userComments);

  return (
    <div
      className={
        pdfReportOpen
          ? 'fixed inset-0 z-50 overflow-y-auto bg-black/80 p-4 md:p-8 print:static print:inset-auto print:bg-white print:p-0 print:overflow-visible'
          : 'hidden print:block'
      }
    >
      {pdfReportOpen && (
        <div className="max-w-4xl mx-auto mb-4 flex items-center justify-between gap-3 bg-surface border border-border rounded-lg px-4 py-2.5 text-foreground print:hidden">
          <span className="text-xs text-muted">
            PDF Report Preview — choose <strong className="text-foreground">Save as PDF</strong> in
            your browser print dialog.
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-accent text-black hover:bg-accent-muted transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / Save PDF
            </button>
            <button
              onClick={closePdfReport}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs border border-border hover:bg-surface-hover transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              Close
            </button>
          </div>
        </div>
      )}

      <div className="max-w-4xl mx-auto p-8 bg-white text-black space-y-6 text-sm rounded-lg shadow-2xl print:max-w-none print:shadow-none print:rounded-none print:p-6">
        <div className="border-b border-neutral-300 pb-4">
          <div className="text-xs uppercase tracking-wider text-neutral-500">
            GH Visualiser — Definition Documentation Report
          </div>
          <h1 className="text-2xl font-bold mt-1">{document.metadata.name || fileName}</h1>
          <p className="text-xs text-neutral-600 mt-1">
            Source file: {fileName} · Archive v{document.metadata.archiveVersion || '0.2.2'}
          </p>
        </div>

        {pdfCanvasImage && (
          <section className="space-y-2 break-inside-avoid">
            <h2 className="text-base font-semibold">Canvas Diagram</h2>
            <div className="border border-neutral-300 rounded-lg overflow-hidden bg-neutral-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={pdfCanvasImage}
                alt={`Grasshopper canvas for ${fileName}`}
                className="w-full h-auto block"
              />
            </div>
          </section>
        )}

        <section className="space-y-1.5 break-inside-avoid">
          <h2 className="text-base font-semibold">Summary</h2>
          <p className="text-neutral-800 leading-relaxed">{summary.plainEnglishSummary}</p>
          <div className="grid grid-cols-4 gap-3 pt-2 text-xs">
            <div className="p-2 border border-neutral-300 rounded">
              <div className="text-neutral-500">Components</div>
              <div className="text-lg font-bold">{summary.totalComponents}</div>
            </div>
            <div className="p-2 border border-neutral-300 rounded">
              <div className="text-neutral-500">Wires</div>
              <div className="text-lg font-bold">{summary.totalWires}</div>
            </div>
            <div className="p-2 border border-neutral-300 rounded">
              <div className="text-neutral-500">Author Groups</div>
              <div className="text-lg font-bold">{summary.totalAuthorGroups}</div>
            </div>
            <div className="p-2 border border-neutral-300 rounded">
              <div className="text-neutral-500">Comments / Groups</div>
              <div className="text-lg font-bold">
                {summary.totalComments} / {summary.totalUserGroups}
              </div>
            </div>
          </div>
        </section>

        {summary.entryInputs.length > 0 && (
          <section className="space-y-2 break-inside-avoid">
            <h2 className="text-base font-semibold">
              Entry Parameters ({summary.entryInputs.length})
            </h2>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {summary.entryInputs.slice(0, 24).map((inp, idx) => (
                <div
                  key={`${inp.name}-${idx}`}
                  className="px-2.5 py-1.5 border border-neutral-300 rounded flex items-center justify-between gap-2"
                >
                  <span className="font-medium truncate">{inp.nickName || inp.name}</span>
                  <span className="text-neutral-600 truncate">
                    {formatEntryValue(inp.embeddedData) ?? inp.category}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {userGroups.length > 0 && (
          <section className="space-y-2">
            <h2 className="text-base font-semibold">Semantic Understanding Groups</h2>
            <div className="space-y-2">
              {userGroups.map((ug) => (
                <div key={ug.id} className="p-3 border border-neutral-300 rounded break-inside-avoid">
                  <div className="font-semibold">{ug.name}</div>
                  {ug.description && <p className="text-xs text-neutral-700 mt-0.5">{ug.description}</p>}
                  <div className="text-xs text-neutral-600 mt-1">
                    Members ({ug.memberIds.length}):{' '}
                    {ug.memberIds.map((id) => compMap.get(id)?.name ?? id).join(', ')}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {commentEntries.length > 0 && (
          <section className="space-y-2">
            <h2 className="text-base font-semibold">Component Comments</h2>
            <div className="space-y-2">
              {commentEntries.map(([compId, list]) => {
                const comp = compMap.get(compId);
                return (
                  <div key={compId} className="p-3 border border-neutral-300 rounded space-y-1 break-inside-avoid">
                    <div className="font-semibold">
                      {comp?.name ?? compId}{' '}
                      {comp?.nickName && comp.nickName !== comp.name ? `(${comp.nickName})` : ''}
                    </div>
                    {list.map((cm) => (
                      <div key={cm.id} className="text-xs text-neutral-800 pl-2 border-l-2 border-neutral-400">
                        {cm.text}
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <section className="space-y-2">
          <h2 className="text-base font-semibold">
            Component Inventory ({document.components.length})
          </h2>
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-neutral-300 text-left text-neutral-600">
                <th className="py-1.5 pr-3">Component</th>
                <th className="py-1.5 pr-3">Nickname</th>
                <th className="py-1.5 pr-3">Category</th>
                <th className="py-1.5 text-right">Ports (In/Out)</th>
              </tr>
            </thead>
            <tbody>
              {document.components.map((c) => (
                <tr key={c.instanceGuid} className="border-b border-neutral-200">
                  <td className="py-1 pr-3 font-medium">{c.name}</td>
                  <td className="py-1 pr-3 text-neutral-600">{c.nickName || '—'}</td>
                  <td className="py-1 pr-3 text-neutral-600">{c.category}</td>
                  <td className="py-1 text-right text-neutral-600">
                    {c.inputs.length} / {c.outputs.length}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}
