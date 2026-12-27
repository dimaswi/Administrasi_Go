import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminLayout from '@/layouts/admin-layout';
import { FormCard, FormSection } from '@/components/ui/form-card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { FolderArchive } from 'lucide-react';
import api from '@/lib/api';
import { toast } from 'sonner';

export default function DocumentRepositoryCreate() {
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [orgUnits, setOrgUnits] = useState<{ id: number; name: string }[]>([]);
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
      navigate('/arsip/repository');
    } catch {
      toast.error('Gagal mengunggah dokumen');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout>
      <FormCard
        title="Unggah Dokumen / SOP Internal"
        subtitle="Simpan SOP klinik, SK Direktur, dokumen akreditasi, atau pedoman kerja ke repositori"
        icon={FolderArchive}
        onBack={() => navigate('/arsip/repository')}
        onSubmit={handleSubmit}
        loading={saving}
        submitText="Simpan ke Arsip"
        onCancel={() => navigate('/arsip/repository')}
      >
        <FormSection
          title="Identitas & Klasifikasi Dokumen"
          description="Isi nomor dokumen, judul resmi, kategori arsip, unit terkait, serta versi dokumen"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Nomor Dokumen</Label>
              <Input value={form.document_number} onChange={(e) => setForm({ ...form, document_number: e.target.value })} placeholder="SOP/IGD/001/2026" className="h-9 font-mono" />
            </div>
            <div className="space-y-1.5">
              <Label>Kategori <span className="text-[var(--danger)]">*</span></Label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full h-9 px-3 text-sm rounded-[5px] border border-[var(--line-strong)] bg-[var(--canvas)]">
                <option value="SOP">SOP</option>
                <option value="SK">SK Direktur</option>
                <option value="AKREDITASI">Akreditasi</option>
                <option value="PEDOMAN">Pedoman / Panduan</option>
                <option value="PERATURAN">Peraturan Internal</option>
                <option value="LAINNYA">Lainnya</option>
              </select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Judul Dokumen <span className="text-[var(--danger)]">*</span></Label>
            <Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Contoh: SOP Penerimaan Pasien Gawat Darurat" className="h-9" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label>Unit Terkait</Label>
              <select value={form.organization_unit_id} onChange={(e) => setForm({ ...form, organization_unit_id: e.target.value })} className="w-full h-9 px-3 text-sm rounded-[5px] border border-[var(--line-strong)] bg-[var(--canvas)]">
                <option value="">Umum / Seluruh Unit</option>
                {orgUnits.map((u) => <option key={u.id} value={String(u.id)}>{u.name}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Versi Dokumen</Label>
              <Input value={form.version} onChange={(e) => setForm({ ...form, version: e.target.value })} placeholder="1.0" className="h-9 font-mono" />
            </div>
            <div className="space-y-1.5">
              <Label>Tanggal Berlaku</Label>
              <Input type="date" value={form.effective_date} onChange={(e) => setForm({ ...form, effective_date: e.target.value })} className="h-9" />
            </div>
          </div>
        </FormSection>

        <FormSection
          title="Berkas & Ringkasan Isi"
          description="Unggah file dokumen resmi dan tuliskan ringkasan singkat isi atau ruang lingkupnya"
        >
          <div className="space-y-1.5">
            <Label>Berkas Dokumen (PDF / DOCX / Excel / Gambar)</Label>
            <Input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg" onChange={(e) => setFile(e.target.files?.[0] || null)} className="h-9 text-xs" />
          </div>
          <div className="space-y-1.5">
            <Label>Ringkasan / Deskripsi</Label>
            <Textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Jelaskan ringkasan isi dan peruntukan dokumen..." />
          </div>
        </FormSection>
      </FormCard>
    </AdminLayout>
  );
}
