import { Droplet } from 'lucide-react';

export function LoadingSpinner({ label = 'Loading...' }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-14 text-slate-500">
      <div className="relative flex h-11 w-11 items-center justify-center">
        <div className="absolute inset-0 animate-spin rounded-full border-2 border-slate-200 border-t-[#D62828]" />
        <Droplet className="h-4 w-4 text-[#D62828]" />
      </div>
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}
