export function Panel({
  title,
  description,
  children
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-[28px] border border-white/70 bg-[var(--panel)] p-5 shadow-soft backdrop-blur-sm">
      <div className="mb-4">
        <h2 className="text-sm font-semibold uppercase tracking-normal text-slate-600">{title}</h2>
        {description ? <p className="mt-1 text-sm text-slate-500">{description}</p> : null}
      </div>
      {children}
    </section>
  );
}
