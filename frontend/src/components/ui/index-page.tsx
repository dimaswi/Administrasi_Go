import * as React from "react";
import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { SearchableSelect } from "@/components/ui/searchable-select";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
    ChevronLeft,
    ChevronRight,
    ChevronsLeft,
    ChevronsRight,
    Plus,
    Filter,
    ChevronDown,
    RotateCcw,
    Search,
    X,
    ArrowUpDown,
    ArrowUp,
    ArrowDown,
    Download,
    Printer,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { exportToExcelCSV, exportToPrintPDF } from "@/lib/export";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

// ============ Types ============

interface Column<T> {
    key: string;
    label: string;
    className?: string;
    sortable?: boolean;
    render?: (item: T) => React.ReactNode;
}

interface Pagination {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from?: number;
    to?: number;
}

interface FilterOption {
    value: string;
    label: string;
}

interface FilterField {
    key: string;
    label?: string;
    type: "text" | "select" | "date";
    placeholder?: string;
    options?: FilterOption[];
    className?: string;
}

interface PageAction {
    label: string;
    href?: string;
    onClick?: () => void;
    icon?: LucideIcon;
    variant?: "default" | "secondary" | "outline" | "ghost" | "destructive";
}

interface IndexPageProps<T> {
    // Header
    title: string;
    description?: string;
    actions?: PageAction[];

    // Data
    data: T[];
    columns: Column<T>[];

    // Pagination
    pagination?: Pagination;
    onPageChange?: (page: number) => void;
    onPerPageChange?: (perPage: number) => void;

    // Filter
    filterFields?: FilterField[];
    filterValues?: Record<string, string>;
    onFilterChange?: (key: string, value: string) => void;
    onFilterSubmit?: () => void;
    onFilterReset?: () => void;

    // Search
    searchValue?: string;
    searchPlaceholder?: string;
    onSearchChange?: (value: string) => void;

    // States
    emptyMessage?: string;
    emptyIcon?: LucideIcon;
    isLoading?: boolean;

    // Extra content in header
    headerExtra?: React.ReactNode;

    // Override table area (e.g. grid view)
    tableContent?: React.ReactNode;
}

// ============ Component ============

export function IndexPage<T extends { id: number | string }>({
    title,
    description,
    actions,
    data,
    columns,
    pagination,
    onPageChange,
    onPerPageChange,
    filterFields,
    filterValues = {},
    onFilterChange,
    onFilterSubmit,
    onFilterReset,
    searchValue,
    searchPlaceholder = "Cari data...",
    onSearchChange,
    emptyMessage = "Tidak ada data",
    emptyIcon: EmptyIcon,
    isLoading = false,
    headerExtra,
    tableContent,
}: IndexPageProps<T>) {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const [filterOpen, setFilterOpen] = React.useState(false);
    const [sortKey, setSortKey] = React.useState<string | null>(null);
    const [sortDir, setSortDir] = React.useState<"asc" | "desc" | null>(null);

    // Keep ref to latest onFilterSubmit to avoid stale closures in debounce effect
    const onFilterSubmitRef = React.useRef(onFilterSubmit);
    onFilterSubmitRef.current = onFilterSubmit;
    const isFirstRender = React.useRef(true);
    const prevSearchValRef = React.useRef(searchValue);

    // Live search debounced auto-submit (otomatis cari tanpa perlu tekan Enter)
    React.useEffect(() => {
        if (isFirstRender.current) {
            isFirstRender.current = false;
            prevSearchValRef.current = searchValue;
            return;
        }

        if (prevSearchValRef.current === searchValue) {
            return;
        }
        prevSearchValRef.current = searchValue;

        if (!onFilterSubmitRef.current) return;

        const timer = setTimeout(() => {
            onFilterSubmitRef.current?.();
        }, 350);

        return () => clearTimeout(timer);
    }, [searchValue]);

    const handleSort = (key: string) => {
        if (sortKey !== key) {
            setSortKey(key);
            setSortDir("asc");
        } else if (sortDir === "asc") {
            setSortDir("desc");
        } else if (sortDir === "desc") {
            setSortKey(null);
            setSortDir(null);
        }
    };

    const sortedData = React.useMemo(() => {
        const safeData = data || [];
        if (!sortKey || !sortDir) return safeData;
        return [...safeData].sort((a, b) => {
            const aVal = (a as any)[sortKey];
            const bVal = (b as any)[sortKey];
            if (aVal == null) return 1;
            if (bVal == null) return -1;
            const cmp = String(aVal).localeCompare(String(bVal), undefined, { numeric: true });
            return sortDir === "asc" ? cmp : -cmp;
        });
    }, [data, sortKey, sortDir]);

    const activeFilterEntries = Object.entries(filterValues).filter(
        ([key, v]) => key !== 'search' && v && v !== "" && v !== "all"
    );

    const hasActiveFilters = activeFilterEntries.length > 0;
    const activeFilterCount = activeFilterEntries.length;

    const getFilterDisplayLabel = (key: string, val: string) => {
        const field = filterFields?.find((f) => f.key === key);
        const fieldLabel = field?.label || field?.placeholder || key;
        if (field?.type === "select" && field.options) {
            const matched = field.options.find((o) => o.value === val);
            return `${fieldLabel}: ${matched ? matched.label : val}`;
        }
        return `${fieldLabel}: ${val}`;
    };

    const fromCount = pagination && pagination.total > 0
        ? (pagination.from && pagination.from > 0 ? pagination.from : (pagination.current_page - 1) * pagination.per_page + 1)
        : 0;
    const toCount = pagination && pagination.total > 0
        ? (pagination.to && pagination.to > 0 ? pagination.to : Math.min(pagination.current_page * pagination.per_page, pagination.total))
        : (data?.length || 0);
    const totalCount = pagination?.total ?? (data?.length || 0);

    return (
        <div className="w-full max-w-full space-y-3">
            {/* ─── Unified Workbench Table Frame ─── */}
            <div className="w-full rounded-[6px] border border-[var(--line)] bg-[var(--canvas)] shadow-none overflow-hidden">
                
                {/* 1. Header Bar */}
                <div className="px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[var(--line)] bg-[var(--canvas)]">
                    <div className="flex items-center gap-2.5">
                        <div className="size-8 rounded-[6px] bg-[var(--wa-tint)] text-[var(--wa)] border border-[var(--wa)]/15 flex items-center justify-center shrink-0">
                            {EmptyIcon ? <EmptyIcon className="size-4" /> : <Search className="size-4" />}
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h1 className="text-[13.5px] font-bold tracking-[-0.015em] text-[var(--ink)]">
                                    {title}
                                </h1>
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded-[4px] text-[10.5px] font-mono border border-[var(--line)] bg-[var(--rail)] text-[var(--ink-2)]">
                                    {totalCount} Data
                                </span>
                            </div>
                            {description && (
                                <p className="text-[11.5px] text-[var(--ink-3)] mt-0.5">
                                    {description}
                                </p>
                            )}
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                        {/* Search Input in Header Bar */}
                        {onSearchChange && (
                            <div className="relative flex-1 min-w-[160px] sm:flex-initial sm:w-56 md:w-64">
                                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-[var(--ink-3)] pointer-events-none" />
                                <Input
                                    placeholder={searchPlaceholder}
                                    value={searchValue || ""}
                                    onChange={(e) => {
                                        onSearchChange(e.target.value);
                                        onPageChange?.(1);
                                    }}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter") {
                                            e.preventDefault();
                                            onFilterSubmitRef.current?.();
                                        }
                                    }}
                                    className="h-8 pl-8 pr-7 text-[12px] rounded-[5px] border border-[var(--line-strong)] bg-[var(--canvas)] text-[var(--ink)] placeholder:text-[var(--ink-3)] shadow-none focus-visible:border-[var(--ink)]"
                                />
                                {searchValue && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            onSearchChange("");
                                            onPageChange?.(1);
                                            const newParams = new URLSearchParams(searchParams);
                                            newParams.delete('search');
                                            newParams.set('page', '1');
                                            navigate(`?${newParams.toString()}`);
                                            if (onFilterSubmitRef.current) {
                                                setTimeout(() => onFilterSubmitRef.current?.(), 0);
                                            }
                                        }}
                                        className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--ink-3)] hover:text-[var(--ink)] cursor-pointer"
                                        title="Hapus pencarian"
                                    >
                                        <X className="size-3.5" />
                                    </button>
                                )}
                            </div>
                        )}

                        {/* Extra Toolbar Actions */}
                        {headerExtra}

                        {/* Universal Export Excel / PDF Button */}
                        {!tableContent && sortedData.length > 0 && (
                            <DropdownMenu>
                                <DropdownMenuTrigger
                                    render={
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            className="h-8 rounded-[5px] border border-[var(--line-strong)] bg-[var(--canvas)] text-[12px] font-medium gap-1.5 px-2.5 text-[var(--ink)] hover:bg-[var(--subtle)] shadow-none"
                                            title="Export data tabel"
                                        >
                                            <Download className="size-3.5" />
                                            <span className="hidden sm:inline">Export</span>
                                        </Button>
                                    }
                                />
                                <DropdownMenuContent align="end" className="w-44 rounded-[6px] border border-[var(--line-strong)] bg-[var(--canvas)] p-1 shadow-[0_10px_24px_rgba(24,23,21,0.12)]">
                                    <DropdownMenuItem
                                        className="cursor-pointer rounded-[4px] text-[12px] gap-2"
                                        onClick={() => {
                                            const exportCols = columns
                                                .filter((c) => c.label && !['actions', 'aksi'].includes(c.key.toLowerCase()))
                                                .map((c) => ({
                                                    header: c.label,
                                                    accessor: (item: T) => {
                                                        const raw = (item as any)[c.key];
                                                        if (raw === null || raw === undefined) return '-';
                                                        if (typeof raw === 'object') return raw.name || raw.title || JSON.stringify(raw);
                                                        return raw;
                                                    },
                                                }));
                                            const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
                                            exportToExcelCSV(`${slug}.csv`, exportCols, sortedData);
                                        }}
                                    >
                                        <Download className="size-3.5 text-[var(--wa)]" />
                                        Export Excel (.csv)
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                        className="cursor-pointer rounded-[4px] text-[12px] gap-2"
                                        onClick={() => {
                                            const exportCols = columns
                                                .filter((c) => c.label && !['actions', 'aksi'].includes(c.key.toLowerCase()))
                                                .map((c) => ({
                                                    header: c.label,
                                                    accessor: (item: T) => {
                                                        const raw = (item as any)[c.key];
                                                        if (raw === null || raw === undefined) return '-';
                                                        if (typeof raw === 'object') return raw.name || raw.title || JSON.stringify(raw);
                                                        return raw;
                                                    },
                                                }));
                                            exportToPrintPDF(title, description || 'Laporan Data', exportCols, sortedData);
                                        }}
                                    >
                                        <Printer className="size-3.5 text-[var(--ink-2)]" />
                                        Cetak / PDF
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        )}

                        {/* Filter Trigger Button */}
                        {filterFields && filterFields.length > 0 && (
                            <Collapsible open={filterOpen} onOpenChange={setFilterOpen}>
                                <CollapsibleTrigger
                                    className={cn(
                                        buttonVariants({ variant: "outline", size: "sm" }),
                                        "h-8 rounded-[5px] border border-[var(--line-strong)] bg-[var(--canvas)] text-[12px] font-medium gap-1.5 px-3 text-[var(--ink)] hover:bg-[var(--subtle)] shadow-none",
                                        filterOpen && "bg-[var(--active)]"
                                    )}
                                >
                                    <Filter className="size-3.5" />
                                    <span>Filter</span>
                                    {activeFilterCount > 0 && (
                                        <span className="flex h-4 min-w-4 px-1 items-center justify-center rounded-[4px] bg-[var(--wa)] text-[10px] text-white font-mono font-semibold">
                                            {activeFilterCount}
                                        </span>
                                    )}
                                    <ChevronDown className={cn("size-3.5 transition-transform duration-200", filterOpen && "rotate-180")} />
                                </CollapsibleTrigger>
                            </Collapsible>
                        )}

                        {/* Header Action Buttons (e.g. Tambah Data) */}
                        {actions && actions.map((action, index) => {
                            const Icon = action.icon || Plus;
                            const isPrimary = !action.variant || action.variant === "default";
                            const btnClass = cn(
                                "h-8 px-3 rounded-[5px] text-[12px] font-semibold gap-1.5 shadow-none transition-colors inline-flex items-center justify-center",
                                isPrimary
                                    ? "bg-[var(--wa)] text-white border border-[var(--wa)] hover:bg-[var(--wa-hover)]"
                                    : "border border-[var(--line-strong)] bg-[var(--canvas)] text-[var(--ink)] hover:bg-[var(--subtle)]"
                            );

                            if (action.href) {
                                return (
                                    <Link key={index} to={action.href} className={btnClass}>
                                        <Icon className="size-3.5" />
                                        {action.label}
                                    </Link>
                                );
                            }
                            return (
                                <Button 
                                    key={index} 
                                    variant={action.variant || "default"} 
                                    size="sm" 
                                    onClick={action.onClick}
                                    className={btnClass}
                                >
                                    <Icon className="size-3.5" />
                                    {action.label}
                                </Button>
                            );
                        })}
                    </div>
                </div>

                {/* 2. Compact Inline Filter Bar */}
                {filterFields && filterFields.length > 0 && (
                    <Collapsible open={filterOpen} onOpenChange={setFilterOpen}>
                        <CollapsibleContent>
                            <div className="border-b border-[var(--line)] bg-[var(--rail)] px-4 py-3">
                                <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-end gap-2.5">
                                    {filterFields.map((field) => (
                                        <div
                                            key={field.key}
                                            className={cn(
                                                "space-y-1 w-full",
                                                field.type === "date"
                                                    ? "sm:w-40"
                                                    : "sm:w-48 md:w-52"
                                            )}
                                        >
                                            {field.label && (
                                                <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--ink-3)] font-mono block">
                                                    {field.label}
                                                </label>
                                            )}
                                            {field.type === "select" && field.options && (
                                                <SearchableSelect
                                                    options={field.options}
                                                    value={filterValues[field.key] || "all"}
                                                    onChange={(val) => onFilterChange?.(field.key, val === "all" || !val ? "" : val)}
                                                    placeholder={field.placeholder || "Pilih..."}
                                                    className={cn("h-8 bg-[var(--canvas)]", field.className)}
                                                />
                                            )}
                                            {field.type === "text" && (
                                                <Input
                                                    value={filterValues[field.key] || ""}
                                                    onChange={(e) => onFilterChange?.(field.key, e.target.value)}
                                                    onKeyDown={(e) => e.key === "Enter" && onFilterSubmit?.()}
                                                    placeholder={field.placeholder}
                                                    className={cn("h-8 rounded-[5px] bg-[var(--canvas)] text-[12px]", field.className)}
                                                />
                                            )}
                                            {field.type === "date" && (
                                                <Input
                                                    type="date"
                                                    value={filterValues[field.key] || ""}
                                                    onChange={(e) => onFilterChange?.(field.key, e.target.value)}
                                                    className={cn("h-8 w-full rounded-[5px] bg-[var(--canvas)] text-[12px]", field.className)}
                                                />
                                            )}
                                        </div>
                                    ))}
                                    <div className="flex items-center gap-2 sm:ml-auto pt-1 sm:pt-0 shrink-0 justify-end">
                                        {hasActiveFilters && (
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={() => {
                                                    onFilterReset?.();
                                                }}
                                                className="h-8 rounded-[5px] text-[12px] gap-1 bg-[var(--canvas)]"
                                            >
                                                <RotateCcw className="size-3.5" />
                                                Reset
                                            </Button>
                                        )}
                                        <Button
                                            type="button"
                                            onClick={() => {
                                                onFilterSubmit?.();
                                                setFilterOpen(false);
                                            }}
                                            size="sm"
                                            className="h-8 px-3.5 rounded-[5px] text-[12px] font-semibold bg-[var(--wa)] text-white hover:bg-[var(--wa-hover)] border border-[var(--wa)] shadow-none"
                                        >
                                            Terapkan
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        </CollapsibleContent>
                    </Collapsible>
                )}

                {/* 2b. Active Filter Chips (shown when filter rail is closed) */}
                {filterFields && filterFields.length > 0 && hasActiveFilters && !filterOpen && (
                    <div className="border-b border-[var(--line)] bg-[var(--subtle)] px-4 py-2 flex flex-wrap items-center gap-1.5">
                        <span className="text-[10.5px] font-mono uppercase tracking-wider text-[var(--ink-3)] mr-1">
                            Filter aktif:
                        </span>
                        {activeFilterEntries.map(([key, val]) => (
                            <span
                                key={key}
                                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[4px] border border-[var(--wa)]/25 bg-[var(--wa-tint)] text-[var(--wa)] text-[11px] font-medium"
                            >
                                <span>{getFilterDisplayLabel(key, val)}</span>
                                <button
                                    type="button"
                                    onClick={() => {
                                        onFilterChange?.(key, "");
                                        setTimeout(() => onFilterSubmitRef.current?.(), 0);
                                    }}
                                    className="hover:opacity-75 cursor-pointer"
                                    title="Hapus filter"
                                >
                                    <X className="size-3" />
                                </button>
                            </span>
                        ))}
                        {onFilterReset && (
                            <button
                                type="button"
                                onClick={onFilterReset}
                                className="text-[11px] font-medium text-[var(--ink-3)] hover:text-[var(--ink)] ml-1 underline-offset-2 hover:underline cursor-pointer"
                            >
                                Reset semua
                            </button>
                        )}
                    </div>
                )}

                {/* 3. Table or Custom Content */}
                {tableContent ?? (
                    <div className="relative w-full overflow-x-auto select-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                        <Table className="w-full">
                            <TableHeader>
                                <TableRow className="bg-[var(--rail)] hover:bg-[var(--rail)]">
                                    {columns.map((column) => (
                                        <TableHead
                                            key={column.key}
                                            className={cn(
                                                "h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] select-none",
                                                column.sortable !== false && column.label && "cursor-pointer hover:text-[var(--ink)] transition-colors",
                                                column.className
                                            )}
                                            onClick={() => column.sortable !== false && column.label ? handleSort(column.key) : undefined}
                                        >
                                            {column.label ? (
                                                <span className="inline-flex items-center gap-1">
                                                    {column.label}
                                                    {column.sortable !== false && (
                                                        sortKey === column.key ? (
                                                            sortDir === "asc"
                                                                ? <ArrowUp className="size-3 text-[var(--wa)]" />
                                                                : <ArrowDown className="size-3 text-[var(--wa)]" />
                                                        ) : (
                                                            <ArrowUpDown className="size-3 opacity-30 hover:opacity-70 transition-opacity" />
                                                        )
                                                    )}
                                                </span>
                                            ) : null}
                                        </TableHead>
                                    ))}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {isLoading ? (
                                    <TableRow className="border-0">
                                        <TableCell colSpan={columns.length} className="h-32 text-center">
                                            <div className="flex flex-col items-center justify-center gap-2 text-[var(--ink-3)]">
                                                <div className="size-4 animate-spin rounded-full border-2 border-[var(--wa)] border-t-transparent" />
                                                <span className="text-[11.5px] font-mono">Memuat data...</span>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ) : sortedData.length === 0 ? (
                                    <TableRow className="border-0">
                                        <TableCell colSpan={columns.length} className="h-36 text-center">
                                            <div className="flex flex-col items-center justify-center gap-1.5 text-[var(--ink-3)]">
                                                {EmptyIcon ? (
                                                    <EmptyIcon className="size-7 opacity-35 mb-0.5" />
                                                ) : (
                                                    <div className="size-9 rounded-[6px] bg-[var(--rail)] flex items-center justify-center mb-0.5">
                                                        <Search className="size-4 opacity-45" />
                                                    </div>
                                                )}
                                                <span className="text-[12.5px] font-semibold text-[var(--ink)]">{emptyMessage}</span>
                                                <p className="text-[11.5px] text-[var(--ink-3)] max-w-sm">
                                                    Tidak ada data yang cocok dengan kriteria pencarian atau filter yang dipilih.
                                                </p>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    sortedData.map((item) => (
                                        <TableRow
                                            key={item.id}
                                            className="even:bg-[var(--subtle)] hover:bg-[var(--hover)] transition-colors"
                                        >
                                            {columns.map((column) => (
                                                <TableCell key={column.key} className={cn("px-3.5 py-1.5 text-[12px] text-[var(--ink)]", column.className)}>
                                                    {column.render
                                                        ? column.render(item)
                                                        : (item as any)[column.key]}
                                                </TableCell>
                                            ))}
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </div>
                )}

                {/* 4. Footer Pagination Bar */}
                {pagination && pagination.total > 0 && (
                    <div className="px-4 py-2.5 border-t border-[var(--line)] bg-[var(--canvas)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[12px] text-[var(--ink-3)]">
                        {/* Left: Summary */}
                        <div className="tabular-nums">
                            Menampilkan <span className="font-semibold text-[var(--ink)]">{fromCount}</span> – <span className="font-semibold text-[var(--ink)]">{toCount}</span> dari <span className="font-semibold text-[var(--ink)]">{totalCount}</span> data
                        </div>

                        {/* Right: Controls */}
                        <div className="flex items-center gap-3 self-end sm:self-center">
                            <div className="flex items-center gap-1.5">
                                <span className="text-[11.5px]">Baris:</span>
                                {onPerPageChange ? (
                                    <Select
                                        value={pagination.per_page.toString()}
                                        onValueChange={(val) => val && onPerPageChange(parseInt(val))}
                                    >
                                        <SelectTrigger className="h-7 w-18 text-[11.5px] font-mono rounded-[5px] border border-[var(--line-strong)] bg-[var(--canvas)] shadow-none">
                                            <SelectValue placeholder="10" />
                                        </SelectTrigger>
                                        <SelectContent className="rounded-[6px] border-[var(--line-strong)] bg-[var(--canvas)] shadow-md">
                                            <SelectItem value="10">10</SelectItem>
                                            <SelectItem value="25">25</SelectItem>
                                            <SelectItem value="50">50</SelectItem>
                                            <SelectItem value="100">100</SelectItem>
                                            <SelectItem value="200">200</SelectItem>
                                            <SelectItem value="500">500</SelectItem>
                                        </SelectContent>
                                    </Select>
                                ) : (
                                    <span className="font-semibold text-[var(--ink)] font-mono text-[11.5px]">{pagination.per_page}</span>
                                )}
                            </div>

                            <div className="whitespace-nowrap font-mono text-[11.5px] text-[var(--ink-2)] tabular-nums">
                                Hal {pagination.total === 0 ? 0 : pagination.current_page} / {pagination.total === 0 ? 0 : pagination.last_page}
                            </div>

                            <div className="flex items-center gap-1">
                                <Button
                                    variant="outline"
                                    size="icon"
                                    className="size-7 rounded-[5px] p-0"
                                    title="Halaman pertama"
                                    onClick={() => onPageChange?.(1)}
                                    disabled={pagination.current_page <= 1}
                                >
                                    <ChevronsLeft className="size-3.5" />
                                </Button>
                                <Button
                                    variant="outline"
                                    size="icon"
                                    className="size-7 rounded-[5px] p-0"
                                    title="Halaman sebelumnya"
                                    onClick={() => onPageChange?.(pagination.current_page - 1)}
                                    disabled={pagination.current_page <= 1}
                                >
                                    <ChevronLeft className="size-3.5" />
                                </Button>
                                <Button
                                    variant="outline"
                                    size="icon"
                                    className="size-7 rounded-[5px] p-0"
                                    title="Halaman berikutnya"
                                    onClick={() => onPageChange?.(pagination.current_page + 1)}
                                    disabled={pagination.current_page >= pagination.last_page || pagination.total === 0}
                                >
                                    <ChevronRight className="size-3.5" />
                                </Button>
                                <Button
                                    variant="outline"
                                    size="icon"
                                    className="size-7 rounded-[5px] p-0"
                                    title="Halaman terakhir"
                                    onClick={() => onPageChange?.(pagination.last_page)}
                                    disabled={pagination.current_page >= pagination.last_page || pagination.total === 0}
                                >
                                    <ChevronsRight className="size-3.5" />
                                </Button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
