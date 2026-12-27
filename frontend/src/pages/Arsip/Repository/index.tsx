import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminLayout from '@/layouts/admin-layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { FolderArchive, Plus, ExternalLink, Trash2, Download, Printer, Eye, Edit } from 'lucide-react';
import api, { getApiUrl } from '@/lib/api';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { exportToExcelCSV, exportToPrintPDF } from '@/lib/export';
import { SimplePagination } from '@/components/ui/simple-pagination';
import { SearchableSelect } from '@/components/SearchableSelect';

interface RepoDoc {
  id: number;
  document_number?: string;
  title: string;
  category: string;
  org_unit_name?: string;
  version?: string;
  effective_date?: string;
  description?: string;
  file_path?: string;
  file_name?: string;
  uploader_name?: string;
}

export default function DocumentRepositoryIndex() {
  const navigate = useNavigate();
  const { hasPermission, isAdmin } = useAuth();
  const canCreate = isAdmin || hasPermission('document_repository.create');
  const canEdit = isAdmin || hasPermission('document_repository.edit');
  const canDelete = isAdmin || hasPermission('document_repository.delete');
  const [rows, setRows] = useState<RepoDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [orgUnits, setOrgUnits] = useState<{ id: number; name: string }[]>([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [form, setForm] = useState({
    document_number: '',
    title: '',
    category: 'SOP',
    organization_unit_id: '',
    version: '1.0',
    effective_date: new Date().toISOString().substring(0, 10),
    description: '',
  });

  const fetchDocs = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (category !== 'all') params.set('category', category);
      if (search) params.set('search', search);
      const res = await api.get(`/document-repository?${params.toString()}`);
      setRows(res.data?.data || []);
    } catch {
      toast.error('Gagal memuat arsip dokumen');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocs();
  }, [category]);

  useEffect(() => {
    api.get('/org-units?perPage=500').then((res) => {
      const list = res.data?.data || res.data || [];
      setOrgUnits(Array.isArray(list) ? list : []);
    }).catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      toast.error('Judul dokumen wajib diisi');
      return;
    }
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (file) fd.append('file', file);
      await api.post('/document-repository', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success('Dokumen berhasil diarsipkan');
      setModalOpen(false);
      setFile(null);
      setForm({
        document_number: '',
        title: '',
        category: 'SOP',
        organization_unit_id: '',
        version: '1.0',
        effective_date: new Date().toISOString().substring(0, 10),
        description: '',
      });
      fetchDocs();
    } catch {
      toast.error('Gagal mengunggah dokumen');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Hapus dokumen ini dari arsip?')) return;
    try {
      await api.delete(`/document-repository/${id}`);
      toast.success('Dokumen dihapus');
      fetchDocs();
    } catch {
      toast.error('Gagal menghapus dokumen');
    }
  };

  const exportCols = [
    { header: 'Nomor Dokumen', accessor: (r: RepoDoc) => r.document_number || '-' },
    { header: 'Judul Dokumen', accessor: (r: RepoDoc) => r.title },
    { header: 'Kategori', accessor: (r: RepoDoc) => r.category },
    { header: 'Unit', accessor: (r: RepoDoc) => r.org_unit_name || 'Umum' },
    { header: 'Versi', accessor: (r: RepoDoc) => r.version || '1.0' },
    { header: 'Tanggal Berlaku', accessor: (r: RepoDoc) => r.effective_date || '-' },
  ];

  return (
    <AdminLayout>
      <div className="w-full rounded-[6px] border border-[var(--line)] bg-[var(--canvas)] overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 border-b border-[var(--line)] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="size-8 rounded-[6px] bg-[var(--wa-tint)] text-[var(--wa)] border border-[var(--wa)]/15 flex items-center justify-center shrink-0">
              <FolderArchive className="size-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-[14px] font-bold tracking-[-0.015em] text-[var(--ink)]">
                  Arsip Dokumen &amp; SOP Internal
                </h1>
                <span className="px-1.5 py-0.5 rounded-[4px] border border-[var(--line)] bg-[var(--rail)] font-mono text-[10.5px] text-[var(--ink-2)]">
                  {rows.length} Dokumen
                </span>
              </div>
              <p className="text-[11.5px] text-[var(--ink-3)]">
                Repositori terpusat untuk SOP klinik, SK Direktur, dokumen akreditasi, dan pedoman internal.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" className="h-8 rounded-[5px] text-[12px] gap-1.5" onClick={() => exportToExcelCSV('arsip-dokumen-sop.csv', exportCols, rows)}>
              <Download className="size-3.5" /> Excel
            </Button>
            <Button variant="outline" size="sm" className="h-8 rounded-[5px] text-[12px] gap-1.5" onClick={() => exportToPrintPDF('Daftar Arsip Dokumen & SOP Internal', 'Repositori SOP, SK, dan Akreditasi Klinik', exportCols, rows)}>
              <Printer className="size-3.5" /> PDF
            </Button>
            {canCreate && (
              <Button size="sm" onClick={() => navigate('/arsip/repository/create')} className="h-8 px-3 rounded-[5px] bg-[var(--wa)] hover:bg-[var(--wa-hover)] text-white text-[12px] font-semibold gap-1.5">
                <Plus className="size-3.5" /> Unggah Dokumen
              </Button>
            )}
          </div>
        </div>

        {/* Filter Bar */}
        <div className="px-4 py-2.5 border-b border-[var(--line)] bg-[var(--rail)] flex flex-wrap items-center gap-2">
          <Input
            placeholder="Cari judul atau nomor SOP/SK..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && fetchDocs()}
            className="h-8 w-full sm:w-64 text-[12px] bg-[var(--canvas)]"
          />
          <SearchableSelect
            value={category}
            onValueChange={(v) => setCategory(v || 'all')}
            options={[
              { value: 'all', label: 'Semua Kategori' },
              { value: 'SOP', label: 'SOP' },
              { value: 'SK', label: 'SK Direktur' },
              { value: 'AKREDITASI', label: 'Akreditasi' },
              { value: 'PEDOMAN', label: 'Pedoman / Panduan' },
              { value: 'PERATURAN', label: 'Peraturan Internal' },
              { value: 'LAINNYA', label: 'Lainnya' },
            ]}
            placeholder="Semua Kategori"
            className="h-8 w-44 text-[12px]"
          />
          <Button size="sm" onClick={fetchDocs} className="h-8 px-3 rounded-[5px] bg-[var(--wa)] hover:bg-[var(--wa-hover)] text-white text-[12px]">
            Terapkan
          </Button>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[12px] tabular-nums">
            <thead>
              <tr className="bg-[var(--rail)]">
                <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)]">Nomor</th>
                <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)]">Judul Dokumen</th>
                <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)]">Kategori</th>
                <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)]">Unit Terkait</th>
                <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)] text-center">Versi</th>
                <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)]">Tgl Berlaku</th>
                <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)] text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="py-12 text-center text-xs font-mono text-[var(--ink-3)]">Memuat arsip...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={7} className="py-12 text-center text-xs text-[var(--ink-3)]">Belum ada dokumen diarsipkan.</td></tr>
              ) : (
                rows.slice((page - 1) * perPage, page * perPage).map((r) => (
                  <tr key={r.id} className="even:bg-[var(--subtle)] hover:bg-[var(--hover)]">
                    <td className="h-[38px] px-3.5 font-mono text-[var(--ink-2)] border-b border-[var(--line)] whitespace-nowrap">{r.document_number || '-'}</td>
                    <td className="h-[38px] px-3.5 font-semibold text-[var(--ink)] border-b border-[var(--line)] max-w-sm truncate" title={r.title}>{r.title}</td>
                    <td className="h-[38px] px-3.5 border-b border-[var(--line)] whitespace-nowrap">
                      <Badge variant="outline" className="bg-[var(--wa-tint)] text-[var(--wa)] border-[var(--wa)]/20 font-mono">{r.category}</Badge>
                    </td>
                    <td className="h-[38px] px-3.5 text-[var(--ink-2)] border-b border-[var(--line)] whitespace-nowrap">{r.org_unit_name || 'Umum / Seluruh Unit'}</td>
                    <td className="h-[38px] px-3.5 text-center font-mono text-[var(--ink-2)] border-b border-[var(--line)] whitespace-nowrap">v{r.version || '1.0'}</td>
                    <td className="h-[38px] px-3.5 font-mono text-[var(--ink-2)] border-b border-[var(--line)] whitespace-nowrap">{r.effective_date || '-'}</td>
                    <td className="h-[38px] px-3.5 border-b border-[var(--line)] text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <Button variant="outline" size="icon" className="size-7 rounded-[5px]" title="Detail" onClick={() => navigate(`/arsip/repository/${r.id}`)}>
                          <Eye className="size-3.5" />
                        </Button>
                        {canEdit && (
                          <Button variant="outline" size="icon" className="size-7 rounded-[5px]" title="Edit" onClick={() => navigate(`/arsip/repository/${r.id}/edit`)}>
                            <Edit className="size-3.5" />
                          </Button>
                        )}
                        {r.file_path && (
                          <a href={getApiUrl(r.file_path)} target="_blank" rel="noreferrer" className="size-7 rounded-[5px] border border-[var(--line)] inline-flex items-center justify-center text-[var(--wa)] hover:bg-[var(--wa-tint)]" title="Buka / Unduh Berkas">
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

      {/* Upload Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle><FolderArchive className="size-4" /> Unggah Dokumen / SOP Internal</DialogTitle>
            <DialogDescription>Simpan SOP, SK, atau dokumen akreditasi ke repositori internal.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Nomor Dokumen</Label>
                <Input value={form.document_number} onChange={(e) => setForm({ ...form, document_number: e.target.value })} placeholder="SOP/IGD/001/2026" />
              </div>
              <div className="space-y-1.5">
                <Label>Kategori *</Label>
                <SearchableSelect
                  value={form.category}
                  onValueChange={(v) => setForm({ ...form, category: v || 'SOP' })}
                  options={[
                    { value: 'SOP', label: 'SOP' },
                    { value: 'SK', label: 'SK Direktur' },
                    { value: 'AKREDITASI', label: 'Akreditasi' },
                    { value: 'PEDOMAN', label: 'Pedoman / Panduan' },
                    { value: 'PERATURAN', label: 'Peraturan Internal' },
                    { value: 'LAINNYA', label: 'Lainnya' },
                  ]}
                  placeholder="Pilih kategori..."
                  className="h-9 text-sm"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Judul Dokumen *</Label>
              <Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Contoh: SOP Penerimaan Pasien Gawat Darurat" />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label>Unit Terkait</Label>
                <SearchableSelect
                  value={form.organization_unit_id}
                  onValueChange={(v) => setForm({ ...form, organization_unit_id: v || '' })}
                  options={[
                    { value: '', label: 'Umum' },
                    ...orgUnits.map((u) => ({ value: String(u.id), label: u.name })),
                  ]}
                  placeholder="Umum"
                  className="h-9 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Versi</Label>
                <Input value={form.version} onChange={(e) => setForm({ ...form, version: e.target.value })} placeholder="1.0" />
              </div>
              <div className="space-y-1.5">
                <Label>Tgl Berlaku</Label>
                <Input type="date" value={form.effective_date} onChange={(e) => setForm({ ...form, effective_date: e.target.value })} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Berkas Dokumen (PDF / DOCX / Gambar)</Label>
              <Input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg" onChange={(e) => setFile(e.target.files?.[0] || null)} />
            </div>
            <div className="space-y-1.5">
              <Label>Ringkasan / Catatan</Label>
              <Textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Deskripsi singkat isi dokumen..." />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Batal</Button>
              <Button type="submit" disabled={saving} className="bg-[var(--wa)] hover:bg-[var(--wa-hover)] text-white font-semibold">
                {saving ? 'Mengunggah...' : 'Simpan ke Arsip'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
