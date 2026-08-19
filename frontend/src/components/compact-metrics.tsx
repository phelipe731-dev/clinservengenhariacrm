import type { LucideIcon } from "lucide-react";

type MetricTone = "default" | "green" | "yellow" | "red" | "blue" | "slate";

type MetricItem = {
  label: string;
  value: React.ReactNode;
  icon?: LucideIcon;
  tone?: MetricTone;
};

const toneClasses: Record<MetricTone, string> = {
  default: "text-slate-600 bg-slate-100",
  blue: "text-brand-700 bg-brand-50",
  green: "text-emerald-700 bg-emerald-50",
  yellow: "text-amber-700 bg-amber-50",
  red: "text-rose-700 bg-rose-50",
  slate: "text-slate-600 bg-slate-100",
};

export function CompactMetrics({ items }: { items: MetricItem[] }) {
  return (
    <section className="surface overflow-hidden">
      <div className="flex min-w-full divide-x divide-slate-200 overflow-x-auto">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="flex min-w-[220px] flex-1 items-center gap-3 px-4 py-3">
              {Icon ? (
                <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${toneClasses[item.tone ?? "default"]}`}>
                  <Icon className="h-4 w-4" />
                </div>
              ) : null}
              <div className="min-w-0">
                <div className="text-lg font-semibold text-slate-950">{item.value}</div>
                <div className="truncate text-sm text-slate-500">{item.label}</div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
