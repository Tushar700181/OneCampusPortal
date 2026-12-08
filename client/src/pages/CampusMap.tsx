import { ExternalLink } from 'lucide-react';
import { PageHeader } from '@/components/ui';

/** The interactive building/floor maps from v1 are kept as-is and embedded here. */
export default function CampusMap() {
  return (
    <>
      <PageHeader
        title="Campus map"
        description="Pick a building on the left to see its floors and rooms, with directions."
        actions={
          <a href="/maps/index.html" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">
            <ExternalLink className="size-4" /> Open full screen
          </a>
        }
      />
      <div className="card overflow-hidden">
        <iframe src="/maps/index.html" title="Campus map" className="h-[75vh] w-full border-0 bg-white" />
      </div>
    </>
  );
}
