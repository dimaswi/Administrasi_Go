import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import AdminLayout from '@/layouts/admin-layout';
import HrLayout from '@/layouts/hr-layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ShieldCheck, RefreshCw, Download, Printer } from 'lucide-react';
import api from '@/lib/api';
import { toast } from 'sonner';
import { exportToExcelCSV, exportToPrintPDF } from '@/lib/export';
import { SimplePagination } from '@/components/ui/simple-pagination';
import { SearchableSelect } from '@/components/SearchableSelect';

interface AuditRow {
  id: number;
  user_id?: number;
  user_name?: string;
  method: string;
  path: string;
  module?: string;
  action?: string;
  status_code: number;
  ip_address?: string;
  summary?: string;
  created_at: string;
}

export default function AuditLogIndex() {
  const location = useLocation();
  const activeModule =
    (location.state as { module?: string } | null)?.module ||
    sessionStorage.getItem('active_module') ||
    'hr';
  const Layout = activeModule === 'admin' ? AdminLayout : HrLayout;

  const [rows, setRows] = useState<AuditRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionFilter, setActionFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (actionFilter !== 'all') params.set('action', actionFilter);
      if (search) params.set('search', search);
      const res = await api.get(`/audit-logs?${params.toString()}`);
      setRows(res.data?.data || []);
    } catch {
      toast.error('Gagal memuat audit log');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [actionFilter]);

  const exportCols = [
    { header: 'Waktu', accessor: (r: AuditRow) => new Date(r.created_at).toLocaleString('id-ID') },
    { header: 'Pengguna', accessor: (r: AuditRow) => r.user_name || `User #${r.user_id || '-'}` },
    { header: 'Aksi', accessor: (r: AuditRow) => r.action || r.method },
    { header: 'Modul', accessor: (r: AuditRow) => r.module || '-' },
    { header: 'Endpoint', accessor: (r: AuditRow) => r.path },
    { header: 'Status', accessor: (r: AuditRow) => r.status_code },
    { header: 'IP Address', accessor: (r: AuditRow) => r.ip_address || '-' },
  ];

  return (
    <Layout>
      <div className="w-full rounded-[6px] border border-[var(--line)] bg-[var(--canvas)] overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--line)] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="size-8 rounded-[6px] bg-[var(--wa-tint)] text-[var(--wa)] border border-[var(--wa)]/15 flex items-center justify-center shrink-0">
              <ShieldCheck className="size-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-[14px] font-bold tracking-[-0.015em] text-[var(--ink)]">
                  Audit Log Aktivitas Sistem
                </h1>
                <span className="px-1.5 py-0.5 rounded-[4px] border border-[var(--line)] bg-[var(--rail)] font-mono text-[10.5px] text-[var(--ink-2)]">
                  {rows.length} Catatan
                </span>
              </div>
              <p className="text-[11.5px] text-[var(--ink-3)]">
                Rekam jejak otomatis seluruh perubahan data, persetujuan, dan aktivitas pengguna pada sistem.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" className="h-8 rounded-[5px] text-[12px] gap-1.5" onClick={() => exportToExcelCSV('audit-log.csv', exportCols, rows)}>
              <Download className="size-3.5" /> Excel
            </Button>
            <Button variant="outline" size="sm" className="h-8 rounded-[5px] text-[12px] gap-1.5" onClick={() => exportToPrintPDF('Audit Log Aktivitas Sistem', 'Riwayat perubahan data dan persetujuan sistem', exportCols, rows)}>
              <Printer className="size-3.5" /> PDF
            </Button>
            <Button variant="outline" size="sm" className="h-8 rounded-[5px] text-[12px] gap-1.5" onClick={fetchLogs}>
              <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} /> Muat Ulang
            </Button>
          </div>
        </div>

        <div className="px-4 py-2.5 border-b border-[var(--line)] bg-[var(--rail)] flex flex-wrap items-center gap-2">
          <Input
            placeholder="Cari nama pengguna atau endpoint..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && fetchLogs()}
            className="h-8 w-full sm:w-64 text-[12px] bg-[var(--canvas)]"
          />
          <SearchableSelect
            value={actionFilter}
            onValueChange={(v) => setActionFilter(v || 'all')}
            options={[
              { value: 'all', label: 'Semua Aksi' },
              { value: 'CREATE', label: 'CREATE (POST)' },
              { value: 'UPDATE', label: 'UPDATE (PUT/PATCH)' },
              { value: 'DELETE', label: 'DELETE' },
            ]}
            placeholder="Semua Aksi"
            className="h-8 w-44 text-[12px]"
          />
          <Button size="sm" onClick={fetchLogs} className="h-8 px-3 rounded-[5px] bg-[var(--wa)] hover:bg-[var(--wa-hover)] text-white text-[12px]">
            Terapkan
          </Button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[12px] tabular-nums">
            <thead>
              <tr className="bg-[var(--rail)]">
                <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)]">Waktu</th>
                <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)]">Pengguna</th>
                <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)]">Aksi</th>
                <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)]">Modul</th>
                <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)]">Endpoint</th>
                <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)] text-center">HTTP</th>
                <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)]">IP</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="py-12 text-center text-xs font-mono text-[var(--ink-3)]">Memuat audit log...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={7} className="py-12 text-center text-xs text-[var(--ink-3)]">Belum ada aktivitas tercatat.</td></tr>
              ) : (
                rows.slice((page - 1) * perPage, page * perPage).map((r) => (
                  <tr key={r.id} className="even:bg-[var(--subtle)] hover:bg-[var(--hover)]">
                    <td className="h-[38px] px-3.5 font-mono text-[11.5px] text-[var(--ink-2)] border-b border-[var(--line)] whitespace-nowrap">
                      {new Date(r.created_at).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="h-[38px] px-3.5 font-semibold text-[var(--ink)] border-b border-[var(--line)] whitespace-nowrap">
                      {r.user_name || (r.user_id ? `User #${r.user_id}` : 'System')}
                    </td>
                    <td className="h-[38px] px-3.5 border-b border-[var(--line)] whitespace-nowrap">
                      <Badge
                        variant="outline"
                        className={
                          r.action === 'DELETE'
                            ? 'bg-[var(--danger)]/10 text-[var(--danger)] border-[var(--danger)]/25 font-mono'
                            : r.action === 'CREATE'
                            ? 'bg-[var(--wa-tint)] text-[var(--wa)] border-[var(--wa)]/25 font-mono'
                            : 'bg-[var(--warn-tint)] text-[var(--warn-ink)] border-[var(--warn-ink)]/25 font-mono'
                        }
                      >
                        {r.action || r.method}
                      </Badge>
                    </td>
                    <td className="h-[38px] px-3.5 font-mono text-[var(--ink-2)] border-b border-[var(--line)] whitespace-nowrap">{r.module || '-'}</td>
                    <td className="h-[38px] px-3.5 font-mono text-[11.5px] text-[var(--ink)] border-b border-[var(--line)] max-w-xs truncate" title={r.path}>{r.path}</td>
                    <td className="h-[38px] px-3.5 font-mono text-center border-b border-[var(--line)] whitespace-nowrap">
                      <span className={r.status_code >= 400 ? 'text-[var(--danger)] font-semibold' : 'text-[var(--wa)] font-semibold'}>
                        {r.status_code}
                      </span>
                    </td>
                    <td className="h-[38px] px-3.5 font-mono text-[11.5px] text-[var(--ink-3)] border-b border-[var(--line)] whitespace-nowrap">{r.ip_address || '-'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <SimplePagination total={rows.length} page={page} perPage={perPage} onPageChange={setPage} onPerPageChange={setPerPage} />
      </div>
    </Layout>
  );
}
