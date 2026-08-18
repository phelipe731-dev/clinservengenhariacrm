const toneClasses = {
  blue: "bg-sky-50 text-sky-700 ring-sky-100",
  green: "bg-emerald-50 text-emerald-700 ring-emerald-100",
  red: "bg-rose-50 text-rose-700 ring-rose-100",
  yellow: "bg-amber-50 text-amber-700 ring-amber-100",
  slate: "bg-slate-100 text-slate-600 ring-slate-200"
};

type StatusPillProps = {
  children: React.ReactNode;
  tone?: keyof typeof toneClasses;
};

export function StatusPill({ children, tone = "slate" }: StatusPillProps) {
  return (
    <span className={`inline-flex items-center rounded px-2 py-1 text-xs font-medium ring-1 ${toneClasses[tone]}`}>
      {children}
    </span>
  );
}
