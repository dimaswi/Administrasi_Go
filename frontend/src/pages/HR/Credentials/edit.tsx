import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import HrLayout from '@/layouts/hr-layout';
import { FormCard, FormSection } from '@/components/ui/form-card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { SearchableSelect } from '@/components/SearchableSelect';
import { ShieldAlert } from 'lucide-react';
import api from '@/lib/api';
import { toast } from 'sonner';

export default function CredentialEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [employees, setEmployees] = useState<{ value: string; label: string }[]>([]);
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

  useEffect(() => {
    Promise.all([
      api.get('/employees?perPage=1000'),
      api.get(`/employee-credentials/${id}`),
    ])
      .then(([empRes, credRes]) => {
        const list = empRes.data?.data || [];
        setEmployees(list.map((e: any) => ({ value: String(e.id), label: `${e.first_name} ${e.last_name || ''}`.trim() })));
        const d = credRes.data;
        setForm({
          employee_id: String(d.employee_id || ''),
          credential_type: d.credential_type || 'STR',
          document_number: d.document_number || '',
          issuer: d.issuer || '',
          issue_date: d.issue_date || '',
          expiry_date: d.expiry_date || '',
          notes: d.notes || '',
        });
      })
      .catch(() => {
        toast.error('Gagal memuat data dokumen');
        navigate('/hr/credentials');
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
      await api.put(`/employee-credentials/${id}`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success('Dokumen berhasil diperbarui');
      navigate(`/hr/credentials/${id}`);
    } catch {
      toast.error('Gagal memperbarui dokumen');
    } finally {
      setSaving(false);
    }
  };

  return (
    <HrLayout>
      <FormCard
        title="Edit Dokumen STR / SIP / Kontrak"
        subtitle="Perbarui nomor dokumen, masa berlaku, atau unggah berkas perpanjangan terbaru"
        icon={ShieldAlert}
        onBack={() => navigate(`/hr/credentials/${id}`)}
        onSubmit={handleSubmit}
        loading={saving || loading}
        submitText="Simpan Perubahan"
        onCancel={() => navigate(`/hr/credentials/${id}`)}
      >
        <FormSection
          title="Identitas Pegawai & Dokumen"
          description="Perbarui kepemilikan pegawai, kategori dokumen, nomor, dan penerbit"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Pegawai <span className="text-[var(--danger)]">*</span></Label>
              <SearchableSelect
                options={employees}
                value={form.employee_id}
                onValueChange={(v) => setForm({ ...form, employee_id: v || '' })}
                placeholder="Pilih Pegawai..."
              />
            </div>
            <div className="space-y-1.5">
              <Label>Jenis Dokumen <span className="text-[var(--danger)]">*</span></Label>
              <select
                value={form.credential_type}
                onChange={(e) => setForm({ ...form, credential_type: e.target.value })}
                className="w-full h-9 px-3 text-sm rounded-[5px] border border-[var(--line-strong)] bg-[var(--canvas)] text-[var(--ink)]"
              >
                <option value="STR">STR</option>
                <option value="SIP">SIP</option>
                <option value="SIK">SIK</option>
                <option value="KONTRAK">Kontrak PKWT</option>
                <option value="SERTIFIKAT">Sertifikat (BTCLS/ACLS)</option>
                <option value="LAINNYA">Lainnya</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Nomor Dokumen <span className="text-[var(--danger)]">*</span></Label>
              <Input required value={form.document_number} onChange={(e) => setForm({ ...form, document_number: e.target.value })} className="h-9 font-mono" />
            </div>
            <div className="space-y-1.5">
              <Label>Lembaga Penerbit</Label>
              <Input value={form.issuer} onChange={(e) => setForm({ ...form, issuer: e.target.value })} className="h-9" />
            </div>
          </div>
        </FormSection>

        <FormSection
          title="Masa Berlaku & Lampiran"
          description="Sesuaikan tanggal terbit dan berakhir; unggah file baru jika ingin mengganti lampiran lama"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Tanggal Terbit</Label>
              <Input type="date" value={form.issue_date} onChange={(e) => setForm({ ...form, issue_date: e.target.value })} className="h-9" />
            </div>
            <div className="space-y-1.5">
              <Label>Berlaku Sampai</Label>
              <Input type="date" value={form.expiry_date} onChange={(e) => setForm({ ...form, expiry_date: e.target.value })} className="h-9" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Ganti Lampiran Scan (Opsional)</Label>
            <Input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setFile(e.target.files?.[0] || null)} className="h-9 text-xs" />
          </div>
          <div className="space-y-1.5">
            <Label>Catatan Tambahan</Label>
            <Textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
        </FormSection>
      </FormCard>
    </HrLayout>
  );
}
