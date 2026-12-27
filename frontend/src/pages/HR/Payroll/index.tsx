import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import HrLayout from '@/layouts/hr-layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Wallet,
  Plus,
  Printer,
  Download,
  CheckCircle2,
  Eye,
  Trash2,
  SlidersHorizontal,
  Search,
  Loader2,
  TrendingUp,
  TrendingDown,
} from 'lucide-react';
import api from '@/lib/api';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { exportToExcelCSV } from '@/lib/export';
import { SimplePagination } from '@/components/ui/simple-pagination';
import { SearchableSelect } from '@/components/SearchableSelect';

interface PayrollPeriod {
  id: number;
  name: string;
  month: number;
  year: number;
  status: string;
  employee_count: number;
  total_net: number;
}

interface PayrollColumn {
  id: number;
  code: string;
  name: string;
  kind: 'earning' | 'deduction';
  sort_order: number;
}

interface PayrollItem {
  id: number;
  period_id: number;
  period_name: string;
  month: number;
  year: number;
  employee_id: number;
  employee_name: string;
  nip: string;
  position: string;
  base_salary: number;
  allowance: number;
  overtime_pay: number;
  bonus: number;
  late_deduction: number;
  bpjs_deduction: number;
  other_deduction: number;
  custom_components: Record<string, number>;
  net_salary: number;
  present_days: number;
  late_count: number;
  overtime_hours: number;
  leave_days: number;
  notes?: string;
}

type BuiltinField =
  | 'base_salary'
  | 'allowance'
  | 'overtime_pay'
  | 'bonus'
  | 'late_deduction'
  | 'bpjs_deduction'
  | 'other_deduction';

const BUILTIN_EARNINGS: { key: BuiltinField; label: string }[] = [
  { key: 'base_salary', label: 'GAJI POKOK' },
  { key: 'allowance', label: 'TUNJANGAN' },
  { key: 'overtime_pay', label: 'LEMBUR' },
  { key: 'bonus', label: 'BONUS' },
];

const BUILTIN_DEDUCTIONS: { key: BuiltinField; label: string }[] = [
  { key: 'late_deduction', label: 'POT. TELAT' },
  { key: 'bpjs_deduction', label: 'BPJS' },
  { key: 'other_deduction', label: 'POT. LAIN' },
];

const formatIDR = (n: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n || 0);

function calcTotals(item: PayrollItem, columns: PayrollColumn[]) {
  const custom = item.custom_components || {};
  let customEarn = 0;
  let customDed = 0;
  for (const col of columns) {
    const val = Number(custom[col.code]) || 0;
    if (col.kind === 'deduction') customDed += val;
    else customEarn += val;
  }
  const gross =
    (Number(item.base_salary) || 0) +
    (Number(item.allowance) || 0) +
    (Number(item.overtime_pay) || 0) +
    (Number(item.bonus) || 0) +
    customEarn;
  const deduction =
    (Number(item.late_deduction) || 0) +
    (Number(item.bpjs_deduction) || 0) +
    (Number(item.other_deduction) || 0) +
    customDed;
  return { gross, deduction, net: gross - deduction };
}

export default function PayrollIndex() {
  const navigate = useNavigate();
  const { hasPermission, isAdmin } = useAuth();
  const canCreate = isAdmin || hasPermission('payroll.create');
  const canEdit = isAdmin || hasPermission('payroll.edit');
  const canFinalize = isAdmin || hasPermission('payroll.finalize');

  const [periods, setPeriods] = useState<PayrollPeriod[]>([]);
  const [selectedPeriodId, setSelectedPeriodId] = useState<number | null>(null);
  const [columns, setColumns] = useState<PayrollColumn[]>([]);
  const [items, setItems] = useState<PayrollItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);

  // Inline save tracking
  const [savingRowIds, setSavingRowIds] = useState<Record<number, boolean>>({});
  const dirtyRowsRef = useRef<Set<number>>(new Set());

  // Dynamic Column Modal
  const [colModalOpen, setColModalOpen] = useState(false);
  const [newColName, setNewColName] = useState('');
  const [newColKind, setNewColKind] = useState<'earning' | 'deduction'>('earning');
  const [addingCol, setAddingCol] = useState(false);

  // Delete Row Confirm
  const [deleteTarget, setDeleteTarget] = useState<PayrollItem | null>(null);
  const [deletingRow, setDeletingRow] = useState(false);

  const fetchColumns = async () => {
    try {
      const res = await api.get('/payroll/columns');
      setColumns(Array.isArray(res.data?.data) ? res.data.data : []);
    } catch {
      // handled globally
    }
  };

  const fetchPeriods = async () => {
    setLoading(true);
    try {
      const res = await api.get('/payroll/periods');
      const list: PayrollPeriod[] = res.data?.data || [];
      setPeriods(list);
      if (list.length > 0 && !selectedPeriodId) {
        setSelectedPeriodId(list[0].id);
      }
    } catch {
      // handled globally
    } finally {
      setLoading(false);
    }
  };

  const fetchItems = async (pid: number) => {
    try {
      const res = await api.get(`/payroll/periods/${pid}/items`);
      const list: PayrollItem[] = (res.data?.data || []).map((row: PayrollItem) => ({
        ...row,
        custom_components: row.custom_components || {},
      }));
      setItems(list);
    } catch {
      // handled globally
    }
  };

  useEffect(() => {
    fetchColumns();
    fetchPeriods();
  }, []);

  useEffect(() => {
    if (selectedPeriodId) {
      fetchItems(selectedPeriodId);
      setPage(1);
    }
  }, [selectedPeriodId]);

  const selectedPeriod = periods.find((p) => p.id === selectedPeriodId);
  const isDraft = !selectedPeriod || selectedPeriod.status === 'draft';
  const editable = canEdit && isDraft;

  const earningCols = useMemo(() => columns.filter((c) => c.kind === 'earning'), [columns]);
  const deductionCols = useMemo(() => columns.filter((c) => c.kind === 'deduction'), [columns]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        (i.employee_name || '').toLowerCase().includes(q) ||
        (i.nip || '').toLowerCase().includes(q) ||
        (i.position || '').toLowerCase().includes(q)
    );
  }, [items, search]);

  const paginatedItems = useMemo(
    () => filteredItems.slice((page - 1) * perPage, page * perPage),
    [filteredItems, page, perPage]
  );

  const summary = useMemo(() => {
    return items.reduce(
      (acc, item) => {
        const t = calcTotals(item, columns);
        acc.gross += t.gross;
        acc.deduction += t.deduction;
        acc.net += t.net;
        return acc;
      },
      { gross: 0, deduction: 0, net: 0 }
    );
  }, [items, columns]);

  const updateLocalBuiltin = (itemId: number, field: BuiltinField, rawValue: string) => {
    const num = rawValue === '' ? 0 : Number(rawValue);
    if (Number.isNaN(num)) return;
    dirtyRowsRef.current.add(itemId);
    setItems((prev) =>
      prev.map((row) => {
        if (row.id !== itemId) return row;
        const next = { ...row, [field]: num };
        const t = calcTotals(next, columns);
        return { ...next, net_salary: t.net };
      })
    );
  };

  const updateLocalCustom = (itemId: number, colCode: string, rawValue: string) => {
    const num = rawValue === '' ? 0 : Number(rawValue);
    if (Number.isNaN(num)) return;
    dirtyRowsRef.current.add(itemId);
    setItems((prev) =>
      prev.map((row) => {
        if (row.id !== itemId) return row;
        const nextCustom = { ...(row.custom_components || {}), [colCode]: num };
        const next = { ...row, custom_components: nextCustom };
        const t = calcTotals(next, columns);
        return { ...next, net_salary: t.net };
      })
    );
  };

  const persistRow = async (itemId: number) => {
    if (!dirtyRowsRef.current.has(itemId)) return;
    const row = items.find((i) => i.id === itemId);
    if (!row) return;

    dirtyRowsRef.current.delete(itemId);
    setSavingRowIds((prev) => ({ ...prev, [itemId]: true }));
    try {
      const res = await api.put(`/payroll/items/${row.id}`, {
        base_salary: Number(row.base_salary) || 0,
        allowance: Number(row.allowance) || 0,
        overtime_pay: Number(row.overtime_pay) || 0,
        bonus: Number(row.bonus) || 0,
        late_deduction: Number(row.late_deduction) || 0,
        bpjs_deduction: Number(row.bpjs_deduction) || 0,
        other_deduction: Number(row.other_deduction) || 0,
        custom_components: row.custom_components || {},
        notes: row.notes || '',
      });
      if (typeof res.data?.net_salary === 'number') {
        setItems((prev) =>
          prev.map((r) => (r.id === itemId ? { ...r, net_salary: res.data.net_salary } : r))
        );
      }
    } catch {
      // global toast already handles error; refetch to restore accurate DB state
      if (selectedPeriodId) fetchItems(selectedPeriodId);
    } finally {
      setSavingRowIds((prev) => ({ ...prev, [itemId]: false }));
    }
  };

  const handleCellKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, itemId: number) => {
    if (e.key === 'Enter') {
      e.currentTarget.blur();
      persistRow(itemId);
    }
  };

  const handleAddColumn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newColName.trim()) {
      toast.error('Nama kolom wajib diisi');
      return;
    }
    setAddingCol(true);
    try {
      await api.post('/payroll/columns', { name: newColName.trim(), kind: newColKind });
      toast.success(`Kolom "${newColName.trim()}" berhasil ditambahkan`);
      setNewColName('');
      await fetchColumns();
    } catch {
      // handled globally
    } finally {
      setAddingCol(false);
    }
  };

  const handleDeleteColumn = async (col: PayrollColumn) => {
    try {
      await api.delete(`/payroll/columns/${col.id}`);
      toast.success(`Kolom "${col.name}" dihapus`);
      await fetchColumns();
    } catch {
      // handled globally
    }
  };

  const handleConfirmDeleteRow = async () => {
    if (!deleteTarget) return;
    setDeletingRow(true);
    try {
      await api.delete(`/payroll/items/${deleteTarget.id}`);
      toast.success(`Baris gaji ${deleteTarget.employee_name} dihapus`);
      setItems((prev) => prev.filter((i) => i.id !== deleteTarget.id));
      setDeleteTarget(null);
      fetchPeriods();
    } catch {
      // handled globally
    } finally {
      setDeletingRow(false);
    }
  };

  const handleFinalize = async (status: 'finalized' | 'paid') => {
    if (!selectedPeriodId) return;
    try {
      await api.put(`/payroll/periods/${selectedPeriodId}/status`, { status });
      toast.success(status === 'paid' ? 'Periode ditandai Dibayar' : 'Periode difinalisasi');
      fetchPeriods();
    } catch {
      // handled globally
    }
  };

  const printPayslip = (item: PayrollItem) => {
    const win = window.open('', '_blank', 'width=760,height=720');
    if (!win) return;
    const t = calcTotals(item, columns);
    const customEarnRows = earningCols
      .filter((c) => Number(item.custom_components?.[c.code]) > 0)
      .map((c) => `<tr><td>${c.name}</td><td class="r">${formatIDR(item.custom_components[c.code])}</td></tr>`)
      .join('');
    const customDedRows = deductionCols
      .filter((c) => Number(item.custom_components?.[c.code]) > 0)
      .map((c) => `<tr><td>${c.name}</td><td class="r">${formatIDR(item.custom_components[c.code])}</td></tr>`)
      .join('');

    win.document.write(`<!doctype html>
<html lang="id"><head><meta charset="utf-8" /><title>Slip Gaji - ${item.employee_name}</title>
<style>
  body { font-family: 'Plus Jakarta Sans', system-ui, sans-serif; color: #181715; margin: 28px; font-size: 12px; }
  .box { border: 1px solid #d4d0c5; border-radius: 6px; padding: 20px; }
  .head { border-bottom: 2px solid #0e6f56; padding-bottom: 10px; margin-bottom: 14px; display: flex; justify-content: space-between; }
  h1 { margin: 0; font-size: 16px; color: #0e6f56; }
  table { width: 100%; border-collapse: collapse; margin-top: 10px; }
  td, th { padding: 6px 8px; border-bottom: 1px solid #e6e3da; }
  .r { text-align: right; font-family: monospace; }
  .total { font-weight: 700; background: #e8f5f0; color: #0e6f56; font-size: 14px; }
</style></head><body>
<div class="box">
  <div class="head">
    <div><h1>SLIP GAJI PEGAWAI</h1><div>${item.period_name}</div></div>
    <div style="text-align:right"><strong>${item.employee_name}</strong><br/>NIP: ${item.nip || '-'} • ${item.position || '-'}</div>
  </div>
  <div>Hadir: <b>${item.present_days} hr</b> • Terlambat: <b>${item.late_count}x</b> • Lembur: <b>${item.overtime_hours} jam</b> • Cuti: <b>${item.leave_days} hr</b></div>
  <table>
    <tr><th colspan="2" style="text-align:left;background:#f7f6f2;">PENERIMAAN</th></tr>
    <tr><td>Gaji Pokok</td><td class="r">${formatIDR(item.base_salary)}</td></tr>
    <tr><td>Tunjangan</td><td class="r">${formatIDR(item.allowance)}</td></tr>
    <tr><td>Upah Lembur</td><td class="r">${formatIDR(item.overtime_pay)}</td></tr>
    <tr><td>Bonus / Insentif</td><td class="r">${formatIDR(item.bonus)}</td></tr>
    ${customEarnRows}
    <tr><td><strong>Total Bruto (Penerimaan)</strong></td><td class="r"><strong>${formatIDR(t.gross)}</strong></td></tr>
    <tr><th colspan="2" style="text-align:left;background:#f7f6f2;">POTONGAN</th></tr>
    <tr><td>Potongan Keterlambatan</td><td class="r">${formatIDR(item.late_deduction)}</td></tr>
    <tr><td>Potongan BPJS</td><td class="r">${formatIDR(item.bpjs_deduction)}</td></tr>
    <tr><td>Potongan Lainnya</td><td class="r">${formatIDR(item.other_deduction)}</td></tr>
    ${customDedRows}
    <tr><td><strong>Total Potongan</strong></td><td class="r"><strong>${formatIDR(t.deduction)}</strong></td></tr>
    <tr class="total"><td>GAJI BERSIH (NETTO)</td><td class="r">${formatIDR(t.net)}</td></tr>
  </table>
</div>
<script>window.onload = function(){ window.print(); };</script>
</body></html>`);
    win.document.close();
  };

  const handleExportExcel = () => {
    const exportCols = [
      { header: 'Nama Pegawai', accessor: (r: PayrollItem) => r.employee_name },
      { header: 'NIP', accessor: (r: PayrollItem) => r.nip || '-' },
      ...BUILTIN_EARNINGS.map((c) => ({
        header: c.label,
        accessor: (r: PayrollItem) => Number(r[c.key]) || 0,
      })),
      ...earningCols.map((c) => ({
        header: `${c.name} (+)`,
        accessor: (r: PayrollItem) => Number(r.custom_components?.[c.code]) || 0,
      })),
      ...BUILTIN_DEDUCTIONS.map((c) => ({
        header: c.label,
        accessor: (r: PayrollItem) => Number(r[c.key]) || 0,
      })),
      ...deductionCols.map((c) => ({
        header: `${c.name} (-)`,
        accessor: (r: PayrollItem) => Number(r.custom_components?.[c.code]) || 0,
      })),
      { header: 'Total Bruto', accessor: (r: PayrollItem) => calcTotals(r, columns).gross },
      { header: 'Total Potongan', accessor: (r: PayrollItem) => calcTotals(r, columns).deduction },
      { header: 'Gaji Bersih (Netto)', accessor: (r: PayrollItem) => calcTotals(r, columns).net },
    ];
    exportToExcelCSV(`Penggajian_${selectedPeriod?.name || 'Periode'}`, exportCols, filteredItems);
  };

  return (
    <HrLayout>
      <div className="w-full rounded-[6px] border border-[var(--line)] bg-[var(--canvas)] overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 border-b border-[var(--line)] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="size-8 rounded-[6px] bg-[var(--wa-tint)] text-[var(--wa)] border border-[var(--wa)]/15 flex items-center justify-center shrink-0">
              <Wallet className="size-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-[14px] font-bold tracking-[-0.015em] text-[var(--ink)]">
                  Penggajian &amp; Slip Gaji
                </h1>
                {selectedPeriod && (
                  <Badge
                    variant="outline"
                    className="h-5 px-1.5 text-[10px] font-mono uppercase bg-[var(--subtle)] text-[var(--ink-2)] border-[var(--line-strong)]"
                  >
                    {selectedPeriod.status}
                  </Badge>
                )}
              </div>
              <p className="text-[11.5px] text-[var(--ink-3)]">
                Inline-edit komponen gaji bulanan dengan kolom pendapatan &amp; potongan dinamis.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {periods.length > 0 && (
              <SearchableSelect
                value={selectedPeriodId ? String(selectedPeriodId) : ''}
                onValueChange={(val) => val && setSelectedPeriodId(parseInt(val, 10))}
                options={periods.map((p) => ({
                  value: String(p.id),
                  label: `${p.name} (${p.status})`,
                }))}
                placeholder="Pilih Periode..."
                className="h-8 w-52 text-[12px]"
              />
            )}

            {canEdit && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setColModalOpen(true)}
                className="h-8 rounded-[5px] text-[12px] gap-1.5 border-[var(--line-strong)]"
              >
                <SlidersHorizontal className="size-3.5 text-[var(--wa)]" />
                Kelola Kolom
                {columns.length > 0 && (
                  <span className="ml-0.5 px-1 rounded-[3px] bg-[var(--wa-tint)] text-[var(--wa)] font-mono text-[10px] font-bold">
                    +{columns.length}
                  </span>
                )}
              </Button>
            )}

            {items.length > 0 && (
              <Button
                size="sm"
                variant="outline"
                onClick={handleExportExcel}
                className="h-8 rounded-[5px] text-[12px] gap-1.5"
              >
                <Download className="size-3.5" /> Excel
              </Button>
            )}

            {selectedPeriod?.status === 'draft' && canFinalize && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleFinalize('finalized')}
                className="h-8 rounded-[5px] text-[12px] gap-1.5 border-[var(--wa)] text-[var(--wa)]"
              >
                <CheckCircle2 className="size-3.5" /> Finalisasi
              </Button>
            )}

            {selectedPeriod?.status === 'finalized' && canFinalize && (
              <Button
                size="sm"
                onClick={() => handleFinalize('paid')}
                className="h-8 rounded-[5px] bg-[var(--wa)] hover:bg-[var(--wa-hover)] text-white text-[12px] gap-1.5"
              >
                <CheckCircle2 className="size-3.5" /> Tandai Dibayar
              </Button>
            )}

            {canCreate && (
              <Button
                size="sm"
                onClick={() => navigate('/hr/payroll/create')}
                className="h-8 rounded-[5px] bg-[var(--wa)] hover:bg-[var(--wa-hover)] text-white text-[12px] font-semibold gap-1.5"
              >
                <Plus className="size-3.5" /> Periode Baru
              </Button>
            )}
          </div>
        </div>

        {/* Summary & Search Toolbar */}
        {selectedPeriod && (
          <div className="px-4 py-2.5 border-b border-[var(--line)] bg-[var(--subtle)] flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4 text-[12px]">
              <div>
                <span className="text-[var(--ink-3)]">Pegawai: </span>
                <strong className="font-mono text-[var(--ink)]">{items.length}</strong>
              </div>
              <div>
                <span className="text-[var(--ink-3)]">Bruto: </span>
                <strong className="font-mono text-blue-700 dark:text-blue-300">{formatIDR(summary.gross)}</strong>
              </div>
              <div>
                <span className="text-[var(--ink-3)]">Potongan: </span>
                <strong className="font-mono text-rose-700 dark:text-rose-300">{formatIDR(summary.deduction)}</strong>
              </div>
              <div>
                <span className="text-[var(--ink-3)]">Total Netto: </span>
                <strong className="font-mono text-[var(--wa)]">{formatIDR(summary.net)}</strong>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {editable && (
                <span className="hidden xl:inline text-[11px] text-[var(--ink-3)]">
                  Klik angka untuk edit langsung • Enter / keluar sel untuk simpan
                </span>
              )}
              <div className="relative w-full md:w-60">
                <Search className="size-3.5 text-[var(--ink-3)] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <Input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Cari nama pegawai atau NIP..."
                  className="h-8 pl-8 text-[12px] bg-[var(--canvas)] rounded-[5px]"
                />
              </div>
            </div>
          </div>
        )}

        {/* Spreadsheet Inline-Edit Table */}
        {loading ? (
          <div className="p-10 text-center text-xs font-mono text-[var(--ink-3)]">
            Memuat data penggajian...
          </div>
        ) : periods.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <p className="text-[13px] font-semibold text-[var(--ink)]">Belum ada periode penggajian.</p>
            <p className="text-[11.5px] text-[var(--ink-3)]">
              Klik "Periode Baru" untuk menggenerate draf gaji otomatis dari data kehadiran, keterlambatan, dan lembur.
            </p>
          </div>
        ) : (
          <div className="overflow-auto max-h-[calc(100vh-245px)] relative isolate">
            <table className="table-fixed w-max min-w-full text-left border-separate border-spacing-0 text-[12px] tabular-nums">
              <colgroup>
                <col style={{ width: '44px' }} />
                <col style={{ width: '220px' }} />
                {BUILTIN_EARNINGS.map((c) => (
                  <col key={`cg-${c.key}`} style={{ width: '112px' }} />
                ))}
                {earningCols.map((c) => (
                  <col key={`cg-${c.code}`} style={{ width: '124px' }} />
                ))}
                {BUILTIN_DEDUCTIONS.map((c) => (
                  <col key={`cg-${c.key}`} style={{ width: '112px' }} />
                ))}
                {deductionCols.map((c) => (
                  <col key={`cg-${c.code}`} style={{ width: '124px' }} />
                ))}
                <col style={{ width: '136px' }} />
                <col style={{ width: '140px' }} />
                <col style={{ width: '160px' }} />
                <col style={{ width: '108px' }} />
              </colgroup>
              <thead className="sticky top-0 z-[3]">
                <tr className="bg-[var(--rail)] text-[10.5px] font-semibold uppercase tracking-wider text-[var(--ink-2)]">
                  {/* Sticky Left: NO */}
                  <th className="h-10 px-2 text-center sticky left-0 z-[4] bg-[var(--rail)] border-b border-r border-[var(--line)]">
                    NO
                  </th>
                  {/* Sticky Left: NAMA PEGAWAI & NIP */}
                  <th className="h-10 px-3.5 sticky left-[44px] z-[4] bg-[var(--rail)] border-b border-r border-b-[var(--line)] border-r-[var(--line-strong)] shadow-[4px_0_8px_-4px_rgba(24,23,21,0.10)]">
                    NAMA PEGAWAI &amp; NIP
                  </th>

                  {/* Built-in Earnings */}
                  {BUILTIN_EARNINGS.map((col) => (
                    <th
                      key={col.key}
                      className="h-10 px-3 text-right whitespace-nowrap bg-[var(--rail)] border-b border-r border-[var(--line)] truncate"
                    >
                      {col.label}
                    </th>
                  ))}

                  {/* Dynamic Earnings */}
                  {earningCols.map((col) => (
                    <th
                      key={col.code}
                      className="h-10 px-3 text-right whitespace-nowrap bg-[var(--rail)] border-b border-r border-[var(--line)] truncate"
                      title={`Pendapatan: ${col.name}`}
                    >
                      <span className="inline-flex items-center gap-1 justify-end max-w-full truncate">
                        <span className="size-1.5 rounded-full bg-[var(--wa)] shrink-0" />
                        <span className="truncate">{col.name}</span>
                      </span>
                    </th>
                  ))}

                  {/* Built-in Deductions */}
                  {BUILTIN_DEDUCTIONS.map((col) => (
                    <th
                      key={col.key}
                      className="h-10 px-3 text-right whitespace-nowrap bg-[var(--rail)] border-b border-r border-[var(--line)] text-rose-700/80 dark:text-rose-300/80 truncate"
                    >
                      {col.label}
                    </th>
                  ))}

                  {/* Dynamic Deductions */}
                  {deductionCols.map((col) => (
                    <th
                      key={col.code}
                      className="h-10 px-3 text-right whitespace-nowrap bg-[var(--rail)] border-b border-r border-[var(--line)] text-rose-700/80 dark:text-rose-300/80 truncate"
                      title={`Potongan: ${col.name}`}
                    >
                      <span className="inline-flex items-center gap-1 justify-end max-w-full truncate">
                        <span className="size-1.5 rounded-full bg-rose-500 shrink-0" />
                        <span className="truncate">{col.name}</span>
                      </span>
                    </th>
                  ))}

                  {/* Sticky Right Totals & Actions (exact colgroup widths: 136 + 140 + 160 + 108) */}
                  <th className="h-10 px-3 text-right whitespace-nowrap sticky right-[408px] z-[4] border-b border-l border-r border-b-[var(--line)] border-l-[var(--line-strong)] border-r-[var(--line)] bg-[#eff6ff] dark:bg-[#142033] text-blue-700 dark:text-blue-300 shadow-[-4px_0_8px_-4px_rgba(24,23,21,0.10)]">
                    TOTAL BRUTO
                  </th>
                  <th className="h-10 px-3 text-right whitespace-nowrap sticky right-[268px] z-[4] border-b border-r border-[var(--line)] bg-[#fdf2f4] dark:bg-[#2a1519] text-rose-700 dark:text-rose-300">
                    TOTAL POTONGAN
                  </th>
                  <th className="h-10 px-3 text-right whitespace-nowrap sticky right-[108px] z-[4] border-b border-r border-[var(--line)] bg-[#e8f5f0] dark:bg-[#0f2620] text-[var(--wa)]">
                    GAJI BERSIH (NETTO)
                  </th>
                  <th className="h-10 px-2 text-center whitespace-nowrap sticky right-0 z-[4] border-b border-[var(--line)] bg-[var(--rail)]">
                    AKSI
                  </th>
                </tr>
              </thead>

              <tbody>
                {paginatedItems.map((item, idx) => {
                  const rowNum = (page - 1) * perPage + idx + 1;
                  const t = calcTotals(item, columns);
                  const isSaving = Boolean(savingRowIds[item.id]);
                  const isEven = idx % 2 === 1;
                  const stickyRowBg = isEven ? 'bg-[var(--subtle)]' : 'bg-[var(--canvas)]';

                  return (
                    <tr
                      key={item.id}
                      className={`group ${stickyRowBg} hover:bg-[var(--hover)] transition-colors`}
                    >
                      {/* Sticky Left: NO */}
                      <td className={`px-2 py-2 text-center font-mono text-[11px] text-[var(--ink-3)] sticky left-0 z-[1] ${stickyRowBg} group-hover:bg-[var(--hover)] border-b border-r border-[var(--line)]`}>
                        {isSaving ? (
                          <Loader2 className="size-3.5 animate-spin text-[var(--wa)] mx-auto" />
                        ) : (
                          rowNum
                        )}
                      </td>

                      {/* Sticky Left: NAMA PEGAWAI & NIP */}
                      <td className={`px-3.5 py-2 sticky left-[44px] z-[1] ${stickyRowBg} group-hover:bg-[var(--hover)] border-b border-r border-b-[var(--line)] border-r-[var(--line-strong)] shadow-[4px_0_8px_-4px_rgba(24,23,21,0.10)]`}>
                        <div className="font-semibold text-[var(--ink)] text-[12px] leading-tight truncate">
                          {item.employee_name}
                        </div>
                        <div className="font-mono text-[10.5px] text-[var(--ink-3)] mt-0.5">
                          NIP: {item.nip || '-'}
                        </div>
                      </td>

                      {/* Built-in Earnings Cells */}
                      {BUILTIN_EARNINGS.map((col) => (
                        <td
                          key={col.key}
                          className="p-0 border-b border-r border-[var(--line)] align-middle"
                        >
                          {editable ? (
                            <input
                              type="number"
                              min={0}
                              step="any"
                              value={item[col.key] ?? 0}
                              onChange={(e) => updateLocalBuiltin(item.id, col.key, e.target.value)}
                              onBlur={() => persistRow(item.id)}
                              onKeyDown={(e) => handleCellKeyDown(e, item.id)}
                              className="w-full h-11 px-3 text-right font-mono text-[12px] text-[var(--ink)] bg-transparent border-0 outline-none focus:bg-[var(--canvas)] focus:ring-2 focus:ring-inset focus:ring-[var(--wa)]/50 transition-shadow [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            />
                          ) : (
                            <div className="px-3 py-2 text-right font-mono text-[12px] text-[var(--ink)]">
                              {Number(item[col.key] || 0).toLocaleString('id-ID')}
                            </div>
                          )}
                        </td>
                      ))}

                      {/* Dynamic Earnings Cells */}
                      {earningCols.map((col) => {
                        const val = item.custom_components?.[col.code] ?? 0;
                        return (
                          <td
                            key={col.code}
                            className="p-0 border-b border-r border-[var(--line)] align-middle"
                          >
                            {editable ? (
                              <input
                                type="number"
                                min={0}
                                step="any"
                                value={val}
                                onChange={(e) => updateLocalCustom(item.id, col.code, e.target.value)}
                                onBlur={() => persistRow(item.id)}
                                onKeyDown={(e) => handleCellKeyDown(e, item.id)}
                                className="w-full h-11 px-3 text-right font-mono text-[12px] text-[var(--ink)] bg-transparent border-0 outline-none focus:bg-[var(--canvas)] focus:ring-2 focus:ring-inset focus:ring-[var(--wa)]/50 transition-shadow [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                              />
                            ) : (
                              <div className="px-3 py-2 text-right font-mono text-[12px] text-[var(--ink)]">
                                {Number(val || 0).toLocaleString('id-ID')}
                              </div>
                            )}
                          </td>
                        );
                      })}

                      {/* Built-in Deductions Cells */}
                      {BUILTIN_DEDUCTIONS.map((col) => (
                        <td
                          key={col.key}
                          className="p-0 border-b border-r border-[var(--line)] align-middle"
                        >
                          {editable ? (
                            <input
                              type="number"
                              min={0}
                              step="any"
                              value={item[col.key] ?? 0}
                              onChange={(e) => updateLocalBuiltin(item.id, col.key, e.target.value)}
                              onBlur={() => persistRow(item.id)}
                              onKeyDown={(e) => handleCellKeyDown(e, item.id)}
                              className="w-full h-11 px-3 text-right font-mono text-[12px] text-rose-700 dark:text-rose-300 bg-transparent border-0 outline-none focus:bg-[var(--canvas)] focus:ring-2 focus:ring-inset focus:ring-rose-400/50 transition-shadow [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            />
                          ) : (
                            <div className="px-3 py-2 text-right font-mono text-[12px] text-rose-700 dark:text-rose-300">
                              {Number(item[col.key] || 0).toLocaleString('id-ID')}
                            </div>
                          )}
                        </td>
                      ))}

                      {/* Dynamic Deductions Cells */}
                      {deductionCols.map((col) => {
                        const val = item.custom_components?.[col.code] ?? 0;
                        return (
                          <td
                            key={col.code}
                            className="p-0 border-b border-r border-[var(--line)] align-middle"
                          >
                            {editable ? (
                              <input
                                type="number"
                                min={0}
                                step="any"
                                value={val}
                                onChange={(e) => updateLocalCustom(item.id, col.code, e.target.value)}
                                onBlur={() => persistRow(item.id)}
                                onKeyDown={(e) => handleCellKeyDown(e, item.id)}
                                className="w-full h-11 px-3 text-right font-mono text-[12px] text-rose-700 dark:text-rose-300 bg-transparent border-0 outline-none focus:bg-[var(--canvas)] focus:ring-2 focus:ring-inset focus:ring-rose-400/50 transition-shadow [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                              />
                            ) : (
                              <div className="px-3 py-2 text-right font-mono text-[12px] text-rose-700 dark:text-rose-300">
                                {Number(val || 0).toLocaleString('id-ID')}
                              </div>
                            )}
                          </td>
                        );
                      })}

                      {/* Sticky Right Totals & Actions */}
                      <td className="px-3 py-2 text-right font-mono font-semibold text-blue-700 dark:text-blue-300 sticky right-[408px] z-[1] bg-[#f4f8ff] dark:bg-[#142033] border-b border-l border-r border-b-[var(--line)] border-l-[var(--line-strong)] border-r-[var(--line)] whitespace-nowrap shadow-[-4px_0_8px_-4px_rgba(24,23,21,0.10)]">
                        {formatIDR(t.gross)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-semibold text-rose-700 dark:text-rose-300 sticky right-[268px] z-[1] bg-[#fef6f7] dark:bg-[#2a1519] border-b border-r border-[var(--line)] whitespace-nowrap">
                        {formatIDR(t.deduction)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-bold text-[var(--wa)] sticky right-[108px] z-[1] bg-[#eef8f4] dark:bg-[#0f2620] border-b border-r border-[var(--line)] whitespace-nowrap">
                        {formatIDR(t.net)}
                      </td>

                      {/* Sticky Right Actions */}
                      <td className={`px-2 py-1.5 text-center whitespace-nowrap sticky right-0 z-[1] border-b border-[var(--line)] ${stickyRowBg} group-hover:bg-[var(--hover)]`}>
                        <div className="inline-flex items-center gap-0.5">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-7 text-[var(--ink-3)] hover:text-[var(--ink)]"
                            onClick={() => navigate(`/hr/payroll/items/${item.id}`)}
                            title="Detail Slip Gaji"
                          >
                            <Eye className="size-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-7 text-[var(--ink-3)] hover:text-[var(--wa)]"
                            onClick={() => printPayslip(item)}
                            title="Cetak Slip Gaji"
                          >
                            <Printer className="size-3.5" />
                          </Button>
                          {editable && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-7 text-[var(--ink-3)] hover:text-[var(--danger)]"
                              onClick={() => setDeleteTarget(item)}
                              title="Hapus Baris Gaji"
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {filteredItems.length > 0 && (
          <SimplePagination
            page={page}
            total={filteredItems.length}
            perPage={perPage}
            onPageChange={setPage}
            onPerPageChange={(n) => {
              setPerPage(n);
              setPage(1);
            }}
          />
        )}
      </div>

      {/* Modal: Kelola Kolom Dinamis (Pendapatan & Potongan) */}
      <Dialog open={colModalOpen} onOpenChange={setColModalOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-[var(--ink)]">
              <SlidersHorizontal className="size-4 text-[var(--wa)]" />
              Kelola Kolom Pendapatan &amp; Potongan
            </DialogTitle>
            <DialogDescription>
              Tambahkan kolom komponen gaji dinamis (misal: Tunj. SIA, Transport, Jabatan, Jaga Utama, Koperasi) yang otomatis masuk ke perhitungan Bruto, Potongan, dan Netto.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleAddColumn} className="space-y-3 pt-1 border-b border-[var(--line)] pb-4">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
              <div className="sm:col-span-6 space-y-1">
                <Label className="text-xs font-semibold">Nama Kolom *</Label>
                <Input
                  value={newColName}
                  onChange={(e) => setNewColName(e.target.value)}
                  placeholder="Contoh: Tunj. SIA, Transport, Koperasi"
                  className="h-9 text-xs"
                  required
                />
              </div>
              <div className="sm:col-span-4 space-y-1">
                <Label className="text-xs font-semibold">Kategori *</Label>
                <SearchableSelect
                  value={newColKind}
                  onValueChange={(v) => setNewColKind((v as 'earning' | 'deduction') || 'earning')}
                  options={[
                    { value: 'earning', label: 'Pendapatan (+)' },
                    { value: 'deduction', label: 'Potongan (-)' },
                  ]}
                  placeholder="Pilih kategori..."
                  className="h-9 text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <Button
                  type="submit"
                  disabled={addingCol}
                  className="w-full h-9 bg-[var(--wa)] hover:bg-[var(--wa-hover)] text-white text-xs font-semibold"
                >
                  {addingCol ? <Loader2 className="size-3.5 animate-spin" /> : 'Tambah'}
                </Button>
              </div>
            </div>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-1 max-h-[300px] overflow-y-auto">
            {/* Pendapatan */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider font-semibold text-[var(--wa)]">
                <TrendingUp className="size-3.5" /> Kolom Pendapatan ({earningCols.length})
              </div>
              {earningCols.length === 0 ? (
                <p className="text-[11.5px] text-[var(--ink-3)] italic">Belum ada kolom pendapatan tambahan.</p>
              ) : (
                <div className="space-y-1.5">
                  {earningCols.map((col) => (
                    <div
                      key={col.id}
                      className="flex items-center justify-between gap-2 rounded-[5px] border border-[var(--line)] bg-[var(--subtle)] px-2.5 py-1.5 text-xs"
                    >
                      <span className="font-medium text-[var(--ink)] truncate">{col.name}</span>
                      <button
                        type="button"
                        onClick={() => handleDeleteColumn(col)}
                        className="text-[var(--ink-3)] hover:text-[var(--danger)] cursor-pointer p-0.5"
                        title="Hapus kolom"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Potongan */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider font-semibold text-rose-600 dark:text-rose-400">
                <TrendingDown className="size-3.5" /> Kolom Potongan ({deductionCols.length})
              </div>
              {deductionCols.length === 0 ? (
                <p className="text-[11.5px] text-[var(--ink-3)] italic">Belum ada kolom potongan tambahan.</p>
              ) : (
                <div className="space-y-1.5">
                  {deductionCols.map((col) => (
                    <div
                      key={col.id}
                      className="flex items-center justify-between gap-2 rounded-[5px] border border-[var(--line)] bg-[var(--subtle)] px-2.5 py-1.5 text-xs"
                    >
                      <span className="font-medium text-[var(--ink)] truncate">{col.name}</span>
                      <button
                        type="button"
                        onClick={() => handleDeleteColumn(col)}
                        className="text-[var(--ink-3)] hover:text-[var(--danger)] cursor-pointer p-0.5"
                        title="Hapus kolom"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setColModalOpen(false)}>
              Selesai
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal: Konfirmasi Hapus Baris Gaji */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Hapus Baris Gaji Pegawai</DialogTitle>
            <DialogDescription>
              Hapus data gaji <strong>{deleteTarget?.employee_name}</strong> dari periode{' '}
              <strong>{selectedPeriod?.name}</strong>?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setDeleteTarget(null)}>
              Batal
            </Button>
            <Button
              variant="destructive"
              size="sm"
              disabled={deletingRow}
              onClick={handleConfirmDeleteRow}
            >
              {deletingRow ? 'Menghapus...' : 'Hapus'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </HrLayout>
  );
}
