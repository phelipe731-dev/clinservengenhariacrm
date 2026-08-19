"use client";

import { ArrowUpDown, ChevronDown, ChevronUp } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";

import { EmptyState } from "./empty-state";
import { LoadingSkeleton } from "./loading-skeleton";
import { Pagination } from "./pagination";

export type DataTableColumn<T> = {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  sortValue?: (row: T) => string | number | null | undefined;
  className?: string;
  headerClassName?: string;
};

type DataTableProps<T> = {
  columns: DataTableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string | number;
  loading?: boolean;
  onRowClick?: (row: T) => void;
  renderMobileRow?: (row: T) => ReactNode;
  emptyState?: ReactNode;
  pageSizeOptions?: number[];
  defaultPageSize?: number;
};

export function DataTable<T extends object,>({
  columns,
  rows,
  rowKey,
  loading = false,
  onRowClick,
  renderMobileRow,
  emptyState,
  pageSizeOptions = [10, 20, 50],
  defaultPageSize = 10,
}: DataTableProps<T>) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");

  useEffect(() => {
    setPage(1);
  }, [rows.length, pageSize]);

  const sortedRows = [...rows];
  const sortColumn = columns.find((column) => column.key === sortKey);
  if (sortColumn?.sortValue) {
    sortedRows.sort((left, right) => {
      const leftValue = sortColumn.sortValue?.(left);
      const rightValue = sortColumn.sortValue?.(right);
      if (leftValue == null && rightValue == null) return 0;
      if (leftValue == null) return 1;
      if (rightValue == null) return -1;
      if (leftValue < rightValue) return sortDirection === "asc" ? -1 : 1;
      if (leftValue > rightValue) return sortDirection === "asc" ? 1 : -1;
      return 0;
    });
  }

  const totalPages = Math.max(1, Math.ceil(sortedRows.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const visibleRows = sortedRows.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  function toggleSort(column: DataTableColumn<T>) {
    if (!column.sortValue) return;
    if (sortKey === column.key) {
      setSortDirection((direction) => (direction === "asc" ? "desc" : "asc"));
      return;
    }
    setSortKey(column.key);
    setSortDirection("asc");
  }

  if (loading) {
    return <LoadingSkeleton rows={6} columns={Math.max(columns.length, 3)} />;
  }

  if (!rows.length) {
    return emptyState ? <>{emptyState}</> : <EmptyState title="Nenhum registro encontrado" description="Ajuste os filtros ou crie um novo registro para iniciar esta lista." />;
  }

  return (
    <div className="surface overflow-hidden">
      <div className="hidden overflow-x-auto md:block">
        <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead className="bg-slate-50/90 text-slate-500">
            <tr>
              {columns.map((column) => {
                const isActiveSort = sortKey === column.key;
                return (
                  <th key={column.key} className={`px-4 py-3 text-xs font-semibold uppercase tracking-wide ${column.headerClassName ?? ""}`}>
                    {column.sortValue ? (
                      <button className="inline-flex items-center gap-2 text-left" type="button" onClick={() => toggleSort(column)}>
                        {column.header}
                        {isActiveSort ? (sortDirection === "asc" ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />) : <ArrowUpDown className="h-4 w-4 text-slate-400" />}
                      </button>
                    ) : (
                      column.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {visibleRows.map((row) => (
              <tr
                key={rowKey(row)}
                className={onRowClick ? "cursor-pointer bg-white hover:bg-slate-50" : "bg-white"}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
              >
                {columns.map((column) => (
                  <td key={column.key} className={`px-4 py-4 align-middle text-slate-700 ${column.className ?? ""}`}>
                    {column.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="divide-y divide-slate-200 md:hidden">
        {visibleRows.map((row) => (
          <div
            key={rowKey(row)}
            className={onRowClick ? "bg-white px-4 py-4 hover:bg-slate-50" : "bg-white px-4 py-4"}
            onClick={onRowClick ? () => onRowClick(row) : undefined}
          >
            {renderMobileRow ? (
              renderMobileRow(row)
            ) : (
              <div className="space-y-2">
                {columns.map((column) => (
                  <div key={column.key}>
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{column.header}</div>
                    <div className="mt-1 text-sm text-slate-700">{column.render(row)}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      <Pagination
        page={currentPage}
        totalPages={totalPages}
        onPageChange={setPage}
        pageSize={pageSize}
        pageSizeOptions={pageSizeOptions}
        onPageSizeChange={setPageSize}
      />
    </div>
  );
}
