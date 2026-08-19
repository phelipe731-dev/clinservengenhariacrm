import { Search } from "lucide-react";

export function SearchInput({
  value,
  onChange,
  placeholder = "Buscar",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="surface flex h-11 min-w-0 flex-1 items-center gap-3 px-3">
      <Search className="h-4 w-4 shrink-0 text-slate-400" />
      <input
        className="min-w-0 flex-1 border-0 bg-transparent p-0 text-sm text-slate-900 placeholder:text-slate-400"
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}
