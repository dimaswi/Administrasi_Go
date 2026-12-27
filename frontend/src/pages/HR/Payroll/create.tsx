import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import HrLayout from '@/layouts/hr-layout';
import { FormCard, FormSection } from '@/components/ui/form-card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Wallet } from 'lucide-react';
import api from '@/lib/api';
import { toast } from 'sonner';

export default function PayrollCreate() {
  const navigate = useNavigate();
  const now = new Date();
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [month, setMonth] = useState(String(now.getMonth() + 1));
  const [year, setYear] = useState(String(now.getFullYear()));
  const [notes, setNotes] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/payroll/periods', {
        name: name || undefined,
        month: parseInt(month),
        year: parseInt(year),
        notes,
      });
      toast.success('Periode & draf slip gaji berhasil digenerate');
      navigate('/hr/payroll');
    } catch {
      toast.error('Gagal membuat periode gaji');
    } finally {
      setSaving(false);
    }
  };

  return (
    <HrLayout>
      <FormCard
        title="Generate Periode Penggajian Baru"
        subtitle="Sistem otomatis menyinkronkan jumlah hadir, keterlambatan, lembur disetujui, dan cuti pegawai"
        icon={Wallet}
        onBack={() => navigate('/hr/payroll')}
        onSubmit={handleSubmit}
        loading={saving}
        submitText="Generate Draf Gaji"
        onCancel={() => navigate('/hr/payroll')}
      >
        <FormSection
          title="Identitas Periode Gaji"
          description="Tentukan nama periode, bulan, dan tahun penggajian yang akan digenerate"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5 md:col-span-1">
              <Label>Nama Periode (Opsional)</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Contoh: Gaji Desember 2026" className="h-9" />
            </div>
            <div className="space-y-1.5">
              <Label>Bulan <span className="text-[var(--danger)]">*</span></Label>
              <Input type="number" min={1} max={12} required value={month} onChange={(e) => setMonth(e.target.value)} className="h-9 font-mono" />
            </div>
            <div className="space-y-1.5">
              <Label>Tahun <span className="text-[var(--danger)]">*</span></Label>
              <Input type="number" min={2020} max={2035} required value={year} onChange={(e) => setYear(e.target.value)} className="h-9 font-mono" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Catatan Periode</Label>
            <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Catatan tambahan untuk periode penggajian ini..." />
          </div>
        </FormSection>
      </FormCard>
    </HrLayout>
  );
}
