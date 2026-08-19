import { ChevronDown } from "lucide-react";

export function FilterButton({
  label,
  active = false,
  onClick,
}: {
  label: string;
  active?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      className={`inline-flex h-10 items-center gap-2 rounded-lg border px-3 text-sm font-medium ${
        active ? "border-brand-300 bg-brand-50 text-brand-700" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
      }`}
      type="button"
      onClick={onClick}
    >
      {label}
      <ChevronDown className="h-4 w-4" />
    </button>
  );
}
