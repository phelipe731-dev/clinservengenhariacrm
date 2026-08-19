const toneClasses = {
  blue: "border-brand-100 bg-brand-50 text-brand-700",
  green: "border-emerald-100 bg-emerald-50 text-emerald-700",
  red: "border-rose-100 bg-rose-50 text-rose-700",
  yellow: "border-amber-100 bg-amber-50 text-amber-700",
  slate: "border-slate-200 bg-slate-100 text-slate-600"
};

type StatusPillProps = {
  children: React.ReactNode;
  tone?: keyof typeof toneClasses;
};

export function StatusPill({ children, tone = "slate" }: StatusPillProps) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium ${toneClasses[tone]}`}>
      {children}
    </span>
  );
}
