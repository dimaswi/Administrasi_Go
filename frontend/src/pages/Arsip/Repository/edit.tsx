import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import AdminLayout from '@/layouts/admin-layout';
import { FormCard, FormSection } from '@/components/ui/form-card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { SearchableSelect } from '@/components/SearchableSelect';
import { FolderArchive } from 'lucide-react';
import api from '@/lib/api';
import { toast } from 'sonner';

export default function DocumentRepositoryEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [orgUnits, setOrgUnits] = useState<{ id: number; name: string }[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [form, setForm] = useState({
    document_number: '',
    title: '',
    category: 'SOP',
    organization_unit_id: '',
    version: '1.0',
    effective_date: '',
    description: '',
  });

  useEffect(() => {
    Promise.all([
      api.get('/org-units?perPage=500'),
      api.get(`/document-repository/${id}`),
    ])
      .then(([uRes, dRes]) => {
        const list = uRes.data?.data || uRes.data || [];
        setOrgUnits(Array.isArray(list) ? list : []);
        const d = dRes.data;
        setForm({
          document_number: d.document_number || '',
          title: d.title || '',
          category: d.category || 'SOP',
          organization_unit_id: d.organization_unit_id ? String(d.organization_unit_id) : '',
          version: d.version || '1.0',
          effective_date: d.effective_date || '',
          description: d.description || '',
        });
      })
      .catch(() => {
        toast.error('Dokumen tidak ditemukan');
        navigate('/arsip/repository');
      })
      .finally(() => setLoading(false));
  }, [id, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (file) fd.append('file', file);
      await api.put(`/document-repository/${id}`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success('Dokumen berhasil diperbarui');
      navigate(`/arsip/repository/${id}`);
    } catch {
      toast.error('Gagal memperbarui dokumen');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout>
      <FormCard
        title="Edit Dokumen Arsip & SOP"
        subtitle="Perbarui metadata, versi dokumen, atau unggah revisi berkas terbaru"
        icon={FolderArchive}
        onBack={() => navigate(`/arsip/repository/${id}`)}
        onSubmit={handleSubmit}
        loading={saving || loading}
        submitText="Simpan Perubahan"
        onCancel={() => navigate(`/arsip/repository/${id}`)}
      >
        <FormSection
          title="Identitas & Klasifikasi Dokumen"
          description="Sesuaikan nomor, judul, kategori, unit terkait, versi, dan tanggal berlaku"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Nomor Dokumen</Label>
              <Input value={form.document_number} onChange={(e) => setForm({ ...form, document_number: e.target.value })} className="h-9 font-mono" />
            </div>
            <div className="space-y-1.5">
              <Label>Kategori <span className="text-[var(--danger)]">*</span></Label>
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
            <Label>Judul Dokumen <span className="text-[var(--danger)]">*</span></Label>
            <Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="h-9" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label>Unit Terkait</Label>
              <SearchableSelect
                value={form.organization_unit_id}
                onValueChange={(v) => setForm({ ...form, organization_unit_id: v || '' })}
                options={[
                  { value: '', label: 'Umum / Seluruh Unit' },
                  ...orgUnits.map((u) => ({ value: String(u.id), label: u.name })),
                ]}
                placeholder="Umum / Seluruh Unit"
                className="h-9 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Versi Dokumen</Label>
              <Input value={form.version} onChange={(e) => setForm({ ...form, version: e.target.value })} className="h-9 font-mono" />
            </div>
            <div className="space-y-1.5">
              <Label>Tanggal Berlaku</Label>
              <Input type="date" value={form.effective_date} onChange={(e) => setForm({ ...form, effective_date: e.target.value })} className="h-9" />
            </div>
          </div>
        </FormSection>

        <FormSection
          title="Berkas & Ringkasan Isi"
          description="Unggah berkas baru apabila ada revisi file, atau perbarui keterangan isi dokumen"
        >
          <div className="space-y-1.5">
            <Label>Ganti Berkas Dokumen (Opsional)</Label>
            <Input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg" onChange={(e) => setFile(e.target.files?.[0] || null)} className="h-9 text-xs" />
          </div>
          <div className="space-y-1.5">
            <Label>Ringkasan / Deskripsi</Label>
            <Textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
        </FormSection>
      </FormCard>
    </AdminLayout>
  );
}
