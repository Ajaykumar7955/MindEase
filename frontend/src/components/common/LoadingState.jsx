import { Loader2 } from 'lucide-react';

export default function LoadingState({ message = 'Loading your wellness insights...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-lavender-100 text-royal-700 mb-3">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
      <p className="text-sm font-medium text-slate-600">{message}</p>
    </div>
  );
}

