import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import HrLayout from '@/layouts/hr-layout';
import { FormCard, FormSection } from '@/components/ui/form-card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Clock, Wrench } from 'lucide-react';
import api from '@/lib/api';
import { toast } from 'sonner';

export default function OvertimeCorrectionCreate() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialKind = searchParams.get('type') === 'correction' ? 'correction' : 'overtime';
  const [kind, setKind] = useState<'overtime' | 'correction'>(initialKind);
  const [saving, setSaving] = useState(false);

  const [otForm, setOtForm] = useState({
    date: new Date().toISOString().substring(0, 10),
    start_time: '17:00',
    end_time: '19:00',
    reason: '',
  });

  const [corrForm, setCorrForm] = useState({
    date: new Date().toISOString().substring(0, 10),
    correction_type: 'both',
    requested_clock_in: '08:00',
    requested_clock_out: '16:00',
    reason: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (kind === 'overtime') {
        await api.post('/overtime-requests', otForm);
        toast.success('Pengajuan lembur berhasil dikirim');
        navigate('/hr/overtime-corrections');
      } else {
        await api.post('/attendance-corrections', corrForm);
        toast.success('Pengajuan koreksi absensi berhasil dikirim');
        navigate('/hr/overtime-corrections?tab=corrections');
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Gagal menyimpan pengajuan');
    } finally {
      setSaving(false);
    }
  };

  return (
    <HrLayout>
      <FormCard
        title={kind === 'overtime' ? 'Ajukan Lembur Baru' : 'Ajukan Koreksi Absensi'}
        subtitle={
          kind === 'overtime'
            ? 'Catat jadwal lembur kerja untuk persetujuan atasan unit dan HR'
            : 'Ajukan perbaikan jam masuk/pulang apabila terjadi kendala presensi'
        }
        icon={kind === 'overtime' ? Clock : Wrench}
        onBack={() => navigate('/hr/overtime-corrections')}
        onSubmit={handleSubmit}
        loading={saving}
        submitText="Kirim Pengajuan"
        onCancel={() => navigate('/hr/overtime-corrections')}
      >
        <FormSection
          title="Jenis Pengajuan"
          description="Pilih apakah Anda ingin mengajukan jam lembur atau koreksi jam kehadiran"
        >
          <div className="grid grid-cols-2 gap-2 max-w-md">
            <button
              type="button"
              onClick={() => setKind('overtime')}
              className={`h-9 px-3 rounded-[5px] border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                kind === 'overtime'
                  ? 'bg-[var(--wa)] text-white border-[var(--wa)]'
                  : 'bg-[var(--canvas)] text-[var(--ink-2)] border-[var(--line-strong)] hover:bg-[var(--hover)]'
              }`}
            >
              <Clock className="size-3.5" /> Pengajuan Lembur
            </button>
            <button
              type="button"
              onClick={() => setKind('correction')}
              className={`h-9 px-3 rounded-[5px] border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                kind === 'correction'
                  ? 'bg-[var(--wa)] text-white border-[var(--wa)]'
                  : 'bg-[var(--canvas)] text-[var(--ink-2)] border-[var(--line-strong)] hover:bg-[var(--hover)]'
              }`}
            >
              <Wrench className="size-3.5" /> Koreksi Absensi
            </button>
          </div>
        </FormSection>

        {kind === 'overtime' ? (
          <FormSection
            title="Detail Waktu & Pekerjaan Lembur"
            description="Tentukan tanggal, jam mulai, jam selesai, dan uraian pekerjaan yang dilakukan"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label>Tanggal Lembur <span className="text-[var(--danger)]">*</span></Label>
                <Input type="date" required value={otForm.date} onChange={(e) => setOtForm({ ...otForm, date: e.target.value })} className="h-9" />
              </div>
              <div className="space-y-1.5">
                <Label>Jam Mulai <span className="text-[var(--danger)]">*</span></Label>
                <Input type="time" required value={otForm.start_time} onChange={(e) => setOtForm({ ...otForm, start_time: e.target.value })} className="h-9 font-mono" />
              </div>
              <div className="space-y-1.5">
                <Label>Jam Selesai <span className="text-[var(--danger)]">*</span></Label>
                <Input type="time" required value={otForm.end_time} onChange={(e) => setOtForm({ ...otForm, end_time: e.target.value })} className="h-9 font-mono" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Keterangan Pekerjaan <span className="text-[var(--danger)]">*</span></Label>
              <Textarea required rows={3} placeholder="Jelaskan pekerjaan lembur yang dilaksanakan..." value={otForm.reason} onChange={(e) => setOtForm({ ...otForm, reason: e.target.value })} />
            </div>
          </FormSection>
        ) : (
          <FormSection
            title="Detail Koreksi Jam Kehadiran"
            description="Setelah disetujui HR, jam masuk dan/atau pulang pada riwayat absensi akan diperbarui otomatis"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label>Tanggal Absensi <span className="text-[var(--danger)]">*</span></Label>
                <Input type="date" required value={corrForm.date} onChange={(e) => setCorrForm({ ...corrForm, date: e.target.value })} className="h-9" />
              </div>
              <div className="space-y-1.5">
                <Label>Jam Masuk Seharusnya</Label>
                <Input type="time" value={corrForm.requested_clock_in} onChange={(e) => setCorrForm({ ...corrForm, requested_clock_in: e.target.value })} className="h-9 font-mono" />
              </div>
              <div className="space-y-1.5">
                <Label>Jam Pulang Seharusnya</Label>
                <Input type="time" value={corrForm.requested_clock_out} onChange={(e) => setCorrForm({ ...corrForm, requested_clock_out: e.target.value })} className="h-9 font-mono" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Alasan Koreksi <span className="text-[var(--danger)]">*</span></Label>
              <Textarea required rows={3} placeholder="Contoh: Lupa melakukan clock-out saat pergantian shift..." value={corrForm.reason} onChange={(e) => setCorrForm({ ...corrForm, reason: e.target.value })} />
            </div>
          </FormSection>
        )}
      </FormCard>
    </HrLayout>
  );
}
