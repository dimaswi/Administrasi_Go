import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import HrLayout from '@/layouts/hr-layout';
import { FormCard, FormSection } from '@/components/ui/form-card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Clock, Wrench } from 'lucide-react';
import api from '@/lib/api';
import { toast } from 'sonner';

export default function OvertimeCorrectionEdit() {
  const { kind, id } = useParams();
  const isOvertime = kind !== 'correction';
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('17:00');
  const [endTime, setEndTime] = useState('19:00');
  const [clockIn, setClockIn] = useState('');
  const [clockOut, setClockOut] = useState('');
  const [reason, setReason] = useState('');

  useEffect(() => {
    const endpoint = isOvertime ? `/overtime-requests/${id}` : `/attendance-corrections/${id}`;
    api.get(endpoint)
      .then((res) => {
        const d = res.data;
        setDate(d.date || '');
        setReason(d.reason || '');
        if (isOvertime) {
          setStartTime(d.start_time || '17:00');
          setEndTime(d.end_time || '19:00');
        } else {
          setClockIn(d.requested_clock_in || '');
          setClockOut(d.requested_clock_out || '');
        }
      })
      .catch(() => {
        toast.error('Data tidak ditemukan');
        navigate('/hr/overtime-corrections');
      })
      .finally(() => setLoading(false));
  }, [id, isOvertime, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (isOvertime) {
        await api.put(`/overtime-requests/${id}`, { date, start_time: startTime, end_time: endTime, reason });
      } else {
        await api.put(`/attendance-corrections/${id}`, {
          date,
          requested_clock_in: clockIn || null,
          requested_clock_out: clockOut || null,
          reason,
        });
      }
      toast.success('Pengajuan berhasil diperbarui');
      navigate(`/hr/overtime-corrections/${isOvertime ? 'overtime' : 'correction'}/${id}`);
    } catch {
      toast.error('Gagal memperbarui pengajuan');
    } finally {
      setSaving(false);
    }
  };

  return (
    <HrLayout>
      <FormCard
        title={isOvertime ? 'Edit Pengajuan Lembur' : 'Edit Koreksi Absensi'}
        subtitle="Perbarui jadwal dan alasan pengajuan selama status masih menunggu persetujuan"
        icon={isOvertime ? Clock : Wrench}
        onBack={() => navigate(`/hr/overtime-corrections/${isOvertime ? 'overtime' : 'correction'}/${id}`)}
        onSubmit={handleSubmit}
        loading={saving || loading}
        submitText="Simpan Perubahan"
        onCancel={() => navigate(`/hr/overtime-corrections/${isOvertime ? 'overtime' : 'correction'}/${id}`)}
      >
        <FormSection
          title={isOvertime ? 'Detail Waktu Lembur' : 'Detail Jam Kehadiran'}
          description="Sesuaikan tanggal, jam, serta alasan pengajuan Anda"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label>Tanggal <span className="text-[var(--danger)]">*</span></Label>
              <Input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className="h-9" />
            </div>
            {isOvertime ? (
              <>
                <div className="space-y-1.5">
                  <Label>Jam Mulai <span className="text-[var(--danger)]">*</span></Label>
                  <Input type="time" required value={startTime} onChange={(e) => setStartTime(e.target.value)} className="h-9 font-mono" />
                </div>
                <div className="space-y-1.5">
                  <Label>Jam Selesai <span className="text-[var(--danger)]">*</span></Label>
                  <Input type="time" required value={endTime} onChange={(e) => setEndTime(e.target.value)} className="h-9 font-mono" />
                </div>
              </>
            ) : (
              <>
                <div className="space-y-1.5">
                  <Label>Jam Masuk Seharusnya</Label>
                  <Input type="time" value={clockIn} onChange={(e) => setClockIn(e.target.value)} className="h-9 font-mono" />
                </div>
                <div className="space-y-1.5">
                  <Label>Jam Pulang Seharusnya</Label>
                  <Input type="time" value={clockOut} onChange={(e) => setClockOut(e.target.value)} className="h-9 font-mono" />
                </div>
              </>
            )}
          </div>
          <div className="space-y-1.5">
            <Label>Alasan / Keterangan <span className="text-[var(--danger)]">*</span></Label>
            <Textarea required rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
        </FormSection>
      </FormCard>
    </HrLayout>
  );
}
