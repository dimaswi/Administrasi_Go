import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import HrLayout from '@/layouts/hr-layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { SearchableSelect } from '@/components/SearchableSelect';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { ShieldAlert, Plus, Trash2, ExternalLink, Download, Printer, Eye, Edit } from 'lucide-react';
import api, { getApiUrl } from '@/lib/api';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { exportToExcelCSV, exportToPrintPDF } from '@/lib/export';
import { SimplePagination } from '@/components/ui/simple-pagination';

interface CredentialRow {
  id: number;
  employee_id: number;
  employee_name: string;
  nip: string;
  position: string;
  credential_type: string;
  document_number: string;
  issuer?: string;
  issue_date?: string;
  expiry_date?: string;
  days_remaining?: number | null;
  file_path?: string;
  notes?: string;
}

export default function CredentialsIndex() {
  const navigate = useNavigate();
  const { hasPermission, isAdmin } = useAuth();
  const canCreate = isAdmin || hasPermission('credential.create');
  const canEdit = isAdmin || hasPermission('credential.edit');
  const canDelete = isAdmin || hasPermission('credential.delete');

  const [rows, setRows] = useState<CredentialRow[]>([]);
  const [summary, setSummary] = useState({ total: 0, expired: 0, expiring_30: 0, expiring_90: 0 });
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('all');
  const [expiryFilter, setExpiryFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);

  const [employees, setEmployees] = useState<{ value: string; label: string }[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [form, setForm] = useState({
    employee_id: '',
    credential_type: 'STR',
    document_number: '',
    issuer: '',
    issue_date: '',
    expiry_date: '',
    notes: '',
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (typeFilter !== 'all') params.set('type', typeFilter);
      if (expiryFilter !== 'all') params.set('expiry', expiryFilter);
      if (search) params.set('search', search);
      const res = await api.get(`/employee-credentials?${params.toString()}`);
      setRows(res.data?.data || []);
      if (res.data?.summary) setSummary(res.data.summary);
    } catch {
      toast.error('Gagal memuat data STR/SIP/Kontrak');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [typeFilter, expiryFilter]);

  useEffect(() => {
    api.get('/employees?perPage=1000').then((res) => {
      const list = res.data?.data || [];
      setEmployees(list.map((e: any) => ({ value: String(e.id), label: `${e.first_name} ${e.last_name || ''}`.trim() })));
    }).catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.employee_id || !form.document_number) {
      toast.error('Pegawai dan nomor dokumen wajib diisi');
      return;
    }
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (file) fd.append('file', file);
      await api.post('/employee-credentials', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success('Dokumen berhasil disimpan');
      setModalOpen(false);
      setFile(null);
      setForm({ employee_id: '', credential_type: 'STR', document_number: '', issuer: '', issue_date: '', expiry_date: '', notes: '' });
      fetchData();
    } catch {
      toast.error('Gagal menyimpan dokumen');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Hapus dokumen kredensial ini?')) return;
    try {
      await api.delete(`/employee-credentials/${id}`);
      toast.success('Dokumen dihapus');
      fetchData();
    } catch {
      toast.error('Gagal menghapus dokumen');
    }
  };

  const renderExpiryBadge = (days?: number | null) => {
    if (days === null || days === undefined) {
      return <Badge variant="outline" className="bg-[var(--rail)] text-[var(--ink-2)] border-[var(--line)]">Seumur Hidup</Badge>;
    }
    if (days < 0) {
      return <Badge variant="outline" className="bg-[var(--danger)]/10 text-[var(--danger)] border-[var(--danger)]/25 font-mono">Kedaluwarsa ({Math.abs(days)} hr)</Badge>;
    }
    if (days <= 30) {
      return <Badge variant="outline" className="bg-[var(--danger)]/10 text-[var(--danger)] border-[var(--danger)]/25 font-mono">H-{days} (Kritis)</Badge>;
    }
    if (days <= 90) {
      return <Badge variant="outline" className="bg-[var(--warn-tint)] text-[var(--warn-ink)] border-[var(--warn-ink)]/25 font-mono">H-{days} (Perpanjang)</Badge>;
    }
    return <Badge variant="outline" className="bg-[var(--wa-tint)] text-[var(--wa)] border-[var(--wa)]/25 font-mono">Aktif ({days} hr)</Badge>;
  };

  const exportCols = [
    { header: 'Pegawai', accessor: (r: CredentialRow) => r.employee_name },
    { header: 'Jabatan', accessor: (r: CredentialRow) => r.position || '-' },
    { header: 'Jenis', accessor: (r: CredentialRow) => r.credential_type },
    { header: 'Nomor Dokumen', accessor: (r: CredentialRow) => r.document_number },
    { header: 'Penerbit', accessor: (r: CredentialRow) => r.issuer || '-' },
    { header: 'Berlaku S/D', accessor: (r: CredentialRow) => r.expiry_date || 'Seumur Hidup' },
    { header: 'Sisa Hari', accessor: (r: CredentialRow) => r.days_remaining ?? '-' },
  ];

  return (
    <HrLayout>
      <div className="w-full rounded-[6px] border border-[var(--line)] bg-[var(--canvas)] overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 border-b border-[var(--line)] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="size-8 rounded-[6px] bg-[var(--wa-tint)] text-[var(--wa)] border border-[var(--wa)]/15 flex items-center justify-center shrink-0">
              <ShieldAlert className="size-4" />
            </div>
            <div>
              <h1 className="text-[14px] font-bold tracking-[-0.015em] text-[var(--ink)]">
                Pelacakan STR, SIP &amp; Kontrak Kerja
              </h1>
              <p className="text-[11.5px] text-[var(--ink-3)]">
                Monitoring masa berlaku izin praktik tenaga medis, sertifikat kompetensi, dan kontrak PKWT.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" className="h-8 rounded-[5px] text-[12px] gap-1.5" onClick={() => exportToExcelCSV('str-sip-kontrak.csv', exportCols, rows)}>
              <Download className="size-3.5" /> Excel
            </Button>
            <Button variant="outline" size="sm" className="h-8 rounded-[5px] text-[12px] gap-1.5" onClick={() => exportToPrintPDF('Daftar Masa Berlaku STR, SIP & Kontrak', 'Pemantauan dokumen legalitas dan akreditasi klinik', exportCols, rows)}>
              <Printer className="size-3.5" /> PDF
            </Button>
            {canCreate && (
              <Button size="sm" onClick={() => navigate('/hr/credentials/create')} className="h-8 px-3 rounded-[5px] bg-[var(--wa)] hover:bg-[var(--wa-hover)] text-white text-[12px] font-semibold gap-1.5">
                <Plus className="size-3.5" /> Tambah Dokumen
              </Button>
            )}
          </div>
        </div>

        {/* 4-Cell Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-x divide-y lg:divide-y-0 divide-[var(--line)] border-b border-[var(--line)] bg-[var(--subtle)]">
          <button type="button" onClick={() => setExpiryFilter('all')} className="p-3.5 text-left hover:bg-[var(--hover)] transition-colors cursor-pointer">
            <div className="text-[10.5px] font-mono uppercase text-[var(--ink-3)]">Total Dokumen</div>
            <div className="text-xl font-bold font-mono text-[var(--ink)] mt-0.5 tabular-nums">{summary.total}</div>
          </button>
          <button type="button" onClick={() => setExpiryFilter('expired')} className="p-3.5 text-left hover:bg-[var(--hover)] transition-colors cursor-pointer">
            <div className="text-[10.5px] font-mono uppercase text-[var(--danger)]">Kedaluwarsa</div>
            <div className="text-xl font-bold font-mono text-[var(--danger)] mt-0.5 tabular-nums">{summary.expired}</div>
          </button>
          <button type="button" onClick={() => setExpiryFilter('30')} className="p-3.5 text-left hover:bg-[var(--hover)] transition-colors cursor-pointer">
            <div className="text-[10.5px] font-mono uppercase text-[var(--warn-ink)]">Habis ≤ 30 Hari</div>
            <div className="text-xl font-bold font-mono text-[var(--warn-ink)] mt-0.5 tabular-nums">{summary.expiring_30}</div>
          </button>
          <button type="button" onClick={() => setExpiryFilter('90')} className="p-3.5 text-left hover:bg-[var(--hover)] transition-colors cursor-pointer">
            <div className="text-[10.5px] font-mono uppercase text-[var(--wa)]">Habis 31–90 Hari</div>
            <div className="text-xl font-bold font-mono text-[var(--wa)] mt-0.5 tabular-nums">{summary.expiring_90}</div>
          </button>
        </div>

        {/* Filter Bar */}
        <div className="px-4 py-2.5 border-b border-[var(--line)] bg-[var(--rail)] flex flex-wrap items-center gap-2">
          <Input
            placeholder="Cari pegawai, nomor STR/SIP..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && fetchData()}
            className="h-8 w-full sm:w-64 text-[12px] bg-[var(--canvas)]"
          />
          <SearchableSelect
            value={typeFilter}
            onValueChange={(v) => setTypeFilter(v || 'all')}
            options={[
              { value: 'all', label: 'Semua Jenis' },
              { value: 'STR', label: 'STR' },
              { value: 'SIP', label: 'SIP' },
              { value: 'SIK', label: 'SIK' },
              { value: 'KONTRAK', label: 'Kontrak PKWT' },
              { value: 'SERTIFIKAT', label: 'Sertifikat (BTCLS/ACLS)' },
              { value: 'LAINNYA', label: 'Lainnya' },
            ]}
            placeholder="Semua Jenis"
            className="h-8 w-44 text-[12px]"
          />
          <SearchableSelect
            value={expiryFilter}
            onValueChange={(v) => setExpiryFilter(v || 'all')}
            options={[
              { value: 'all', label: 'Semua Masa Berlaku' },
              { value: 'expired', label: 'Sudah Kedaluwarsa' },
              { value: '30', label: 'Habis ≤ 30 Hari' },
              { value: '60', label: 'Habis ≤ 60 Hari' },
              { value: '90', label: 'Habis ≤ 90 Hari' },
              { value: 'valid', label: 'Aman (> 90 Hari)' },
            ]}
            placeholder="Semua Masa Berlaku"
            className="h-8 w-48 text-[12px]"
          />
          <Button size="sm" onClick={fetchData} className="h-8 px-3 rounded-[5px] bg-[var(--wa)] hover:bg-[var(--wa-hover)] text-white text-[12px]">
            Terapkan
          </Button>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[12px] tabular-nums">
            <thead>
              <tr className="bg-[var(--rail)]">
                <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)]">Pegawai</th>
                <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)]">Jenis</th>
                <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)]">Nomor Dokumen</th>
                <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)]">Penerbit</th>
                <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)]">Berlaku S/D</th>
                <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)]">Status</th>
                <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)] text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="py-12 text-center text-xs font-mono text-[var(--ink-3)]">Memuat data...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={7} className="py-12 text-center text-xs text-[var(--ink-3)]">Belum ada data dokumen STR, SIP, atau kontrak.</td></tr>
              ) : (
                rows.slice((page - 1) * perPage, page * perPage).map((r) => (
                  <tr key={r.id} className="even:bg-[var(--subtle)] hover:bg-[var(--hover)]">
                    <td className="h-[38px] px-3.5 font-semibold text-[var(--ink)] border-b border-[var(--line)] whitespace-nowrap">{r.employee_name}</td>
                    <td className="h-[38px] px-3.5 border-b border-[var(--line)] whitespace-nowrap">
                      <Badge variant="outline" className="bg-[var(--rail)] text-[var(--ink-2)] border-[var(--line)] font-mono">{r.credential_type}</Badge>
                    </td>
                    <td className="h-[38px] px-3.5 font-mono text-[var(--ink)] border-b border-[var(--line)] whitespace-nowrap">{r.document_number}</td>
                    <td className="h-[38px] px-3.5 text-[var(--ink-2)] border-b border-[var(--line)] truncate max-w-[180px]">{r.issuer || '-'}</td>
                    <td className="h-[38px] px-3.5 font-mono text-[var(--ink-2)] border-b border-[var(--line)] whitespace-nowrap">{r.expiry_date || 'Seumur Hidup'}</td>
                    <td className="h-[38px] px-3.5 border-b border-[var(--line)] whitespace-nowrap">{renderExpiryBadge(r.days_remaining)}</td>
                    <td className="h-[38px] px-3.5 border-b border-[var(--line)] text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <Button variant="outline" size="icon" className="size-7 rounded-[5px]" title="Detail" onClick={() => navigate(`/hr/credentials/${r.id}`)}>
                          <Eye className="size-3.5" />
                        </Button>
                        {canEdit && (
                          <Button variant="outline" size="icon" className="size-7 rounded-[5px]" title="Edit" onClick={() => navigate(`/hr/credentials/${r.id}/edit`)}>
                            <Edit className="size-3.5" />
                          </Button>
                        )}
                        {r.file_path && (
                          <a href={getApiUrl(r.file_path)} target="_blank" rel="noreferrer" className="size-7 rounded-[5px] border border-[var(--line)] inline-flex items-center justify-center text-[var(--ink-2)] hover:bg-[var(--hover)]" title="Lihat Berkas">
                            <ExternalLink className="size-3.5" />
                          </a>
                        )}
                        {canDelete && (
                          <Button variant="outline" size="icon" className="size-7 rounded-[5px] text-[var(--danger)]" onClick={() => handleDelete(r.id)}>
                            <Trash2 className="size-3.5" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <SimplePagination total={rows.length} page={page} perPage={perPage} onPageChange={setPage} onPerPageChange={setPerPage} />
      </div>

      {/* Modal Tambah Dokumen */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle><ShieldAlert className="size-4" /> Tambah Dokumen STR / SIP / Kontrak</DialogTitle>
            <DialogDescription>Catat masa berlaku dokumen legalitas pegawai untuk pemantauan otomatis.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="space-y-1.5">
              <Label>Pegawai *</Label>
              <SearchableSelect
                options={employees}
                value={form.employee_id}
                onValueChange={(v) => setForm({ ...form, employee_id: v || '' })}
                placeholder="Pilih Pegawai..."
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Jenis Dokumen *</Label>
                <SearchableSelect
                  value={form.credential_type}
                  onValueChange={(v) => setForm({ ...form, credential_type: v || 'STR' })}
                  options={[
                    { value: 'STR', label: 'STR' },
                    { value: 'SIP', label: 'SIP' },
                    { value: 'SIK', label: 'SIK' },
                    { value: 'KONTRAK', label: 'Kontrak PKWT' },
                    { value: 'SERTIFIKAT', label: 'Sertifikat (BTCLS/ACLS)' },
                    { value: 'LAINNYA', label: 'Lainnya' },
                  ]}
                  placeholder="Pilih Jenis Dokumen..."
                />
              </div>
              <div className="space-y-1.5">
                <Label>Nomor Dokumen *</Label>
                <Input required value={form.document_number} onChange={(e) => setForm({ ...form, document_number: e.target.value })} placeholder="No. STR / SIP / SK..." />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Lembaga Penerbit</Label>
              <Input value={form.issuer} onChange={(e) => setForm({ ...form, issuer: e.target.value })} placeholder="Contoh: KKI / Dinkes Kab. Bojonegoro" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Tanggal Terbit</Label>
                <Input type="date" value={form.issue_date} onChange={(e) => setForm({ ...form, issue_date: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Berlaku Sampai (Kosongkan jika Seumur Hidup)</Label>
                <Input type="date" value={form.expiry_date} onChange={(e) => setForm({ ...form, expiry_date: e.target.value })} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Lampiran Scan (PDF / Gambar)</Label>
              <Input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setFile(e.target.files?.[0] || null)} />
            </div>
            <div className="space-y-1.5">
              <Label>Catatan</Label>
              <Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Catatan tambahan..." />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Batal</Button>
              <Button type="submit" disabled={saving} className="bg-[var(--wa)] hover:bg-[var(--wa-hover)] text-white font-semibold">
                {saving ? 'Menyimpan...' : 'Simpan Dokumen'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </HrLayout>
  );
}
