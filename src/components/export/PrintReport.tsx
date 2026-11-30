'use client';

import type { GHDocument } from '@/lib/types/gh-schema';
import { analyzeDocument } from '@/lib/analysis/ai-export';
import { useViewerStore } from '@/store/useViewerStore';

interface PrintReportProps {
  document: GHDocument;
  fileName: string;
}

export default function PrintReport({ document, fileName }: PrintReportProps) {
  const { userComments, userGroups } = useViewerStore();
  const summary = analyzeDocument(document, userComments, userGroups);
  const compMap = new Map(document.components.map((c) => [c.instanceGuid, c]));
  const commentEntries = Object.entries(userComments);

  return (
    <div className="hidden print:block p-8 bg-white text-black space-y-6 text-sm">
      <div className="border-b border-neutral-300 pb-4">
        <div className="text-xs uppercase tracking-wider text-neutral-500">
          GH Visualiser — Definition Documentation Report
        </div>
        <h1 className="text-2xl font-bold mt-1">{document.metadata.name || fileName}</h1>
        <p className="text-xs text-neutral-600 mt-1">
          Source file: {fileName} · Archive v{document.metadata.archiveVersion || '0.2.2'}
        </p>
      </div>

      <section className="space-y-1.5">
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

      {userGroups.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-base font-semibold">Semantic Understanding Groups</h2>
          <div className="space-y-2">
            {userGroups.map((ug) => (
              <div key={ug.id} className="p-3 border border-neutral-300 rounded">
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
                <div key={compId} className="p-3 border border-neutral-300 rounded space-y-1">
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
    </div>
  );
}
