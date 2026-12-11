import { Sparkles } from 'lucide-react';

export default function Logo({ compact = false }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-royal-700 via-royal-600 to-skycalm-500 text-white shadow-sm">
        <Sparkles className="h-5 w-5" />
      </div>
      {!compact && (
        <div className="leading-tight">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900">
            Mind<span className="text-royal-700">Ease</span>
          </span>
          <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
            Wellness Intelligence
          </p>
        </div>
      )}
    </div>
  );
}

