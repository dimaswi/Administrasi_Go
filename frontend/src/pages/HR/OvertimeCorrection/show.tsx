import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import HrLayout from '@/layouts/hr-layout';
import { DetailCard, FormSection } from '@/components/ui/form-card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Clock, Wrench, Edit, Check, X } from 'lucide-react';
import api from '@/lib/api';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';

export default function OvertimeCorrectionShow() {
  const { kind, id } = useParams();
  const isOvertime = kind !== 'correction';
  const navigate = useNavigate();
  const { hasPermission, isAdmin } = useAuth();
  const canEdit = isAdmin || hasPermission(isOvertime ? 'overtime.edit' : 'attendance_correction.edit');
  const canApprove = isAdmin || hasPermission(isOvertime ? 'overtime.approve' : 'attendance_correction.approve');

  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const fetchDetail = () => {
    setLoading(true);
    const endpoint = isOvertime ? `/overtime-requests/${id}` : `/attendance-corrections/${id}`;
    api.get(endpoint)
      .then((res) => setData(res.data))
      .catch(() => {
        toast.error('Data tidak ditemukan');
        navigate('/hr/overtime-corrections');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchDetail();
  }, [id, isOvertime]);

  const handleReview = async (status: 'approved' | 'rejected') => {
    try {
      const endpoint = isOvertime ? `/overtime-requests/${id}/review` : `/attendance-corrections/${id}/review`;
      await api.post(endpoint, { status });
      toast.success(status === 'approved' ? 'Pengajuan disetujui' : 'Pengajuan ditolak');
      fetchDetail();
    } catch {
      toast.error('Gagal memproses persetujuan');
    }
  };

  if (loading || !data) {
    return (
      <HrLayout>
        <div className="p-8 text-center text-xs font-mono text-[var(--ink-3)]">Memuat detail pengajuan...</div>
      </HrLayout>
    );
  }

  return (
    <HrLayout>
      <DetailCard
        title={isOvertime ? `Pengajuan Lembur — ${data.employee_name}` : `Koreksi Absensi — ${data.employee_name}`}
        subtitle={`Tanggal ${data.date} • Status: ${data.status}`}
        icon={isOvertime ? Clock : Wrench}
        onBack={() => navigate(isOvertime ? '/hr/overtime-corrections' : '/hr/overtime-corrections?tab=corrections')}
        badges={
          <Badge
            variant="outline"
            className={
              data.status === 'approved'
                ? 'bg-[var(--wa-tint)] text-[var(--wa)] border-[var(--wa)]/25'
                : data.status === 'rejected'
                ? 'bg-[var(--danger)]/10 text-[var(--danger)] border-[var(--danger)]/25'
                : 'bg-[var(--warn-tint)] text-[var(--warn-ink)] border-[var(--warn-ink)]/25'
            }
          >
            {data.status === 'approved' ? 'Disetujui' : data.status === 'rejected' ? 'Ditolak' : 'Menunggu ACC'}
          </Badge>
        }
        actions={
          <div className="flex items-center gap-2">
            {canEdit && data.status === 'pending' && (
              <Button size="sm" variant="outline" className="h-8 rounded-[5px] text-xs gap-1.5" onClick={() => navigate(`/hr/overtime-corrections/${isOvertime ? 'overtime' : 'correction'}/${id}/edit`)}>
                <Edit className="size-3.5" /> Edit
              </Button>
            )}
            {canApprove && data.status === 'pending' && (
              <>
                <Button size="sm" variant="outline" className="h-8 rounded-[5px] text-xs text-[var(--danger)] border-[var(--danger)]/30 gap-1" onClick={() => handleReview('rejected')}>
                  <X className="size-3.5" /> Tolak
                </Button>
                <Button size="sm" className="h-8 rounded-[5px] bg-[var(--wa)] hover:bg-[var(--wa-hover)] text-white text-xs font-semibold gap-1" onClick={() => handleReview('approved')}>
                  <Check className="size-3.5" /> Setujui (ACC)
                </Button>
              </>
            )}
          </div>
        }
      >
        <FormSection
          title="Rincian Pengajuan"
          description="Informasi pegawai, jadwal yang diajukan, dan alasan pengajuan"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div>
              <div className="text-[11px] text-[var(--ink-3)]">Nama Pegawai</div>
              <div className="font-semibold text-[13px] text-[var(--ink)] mt-0.5">{data.employee_name}</div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--ink-3)]">Tanggal</div>
              <div className="font-mono font-semibold text-[var(--ink)] mt-0.5">{data.date}</div>
            </div>
            {isOvertime ? (
              <div>
                <div className="text-[11px] text-[var(--ink-3)]">Jam &amp; Durasi</div>
                <div className="font-mono font-semibold text-[var(--ink)] mt-0.5">{data.start_time} – {data.end_time} ({data.duration_hours} jam)</div>
              </div>
            ) : (
              <div>
                <div className="text-[11px] text-[var(--ink-3)]">Jam Masuk / Pulang Diajukan</div>
                <div className="font-mono font-semibold text-[var(--ink)] mt-0.5">{data.requested_clock_in || '-'} / {data.requested_clock_out || '-'}</div>
              </div>
            )}
          </div>
          <div className="text-xs">
            <div className="text-[11px] text-[var(--ink-3)]">Alasan / Uraian Pekerjaan</div>
            <p className="text-[var(--ink)] mt-0.5 whitespace-pre-wrap">{data.reason || '-'}</p>
          </div>
        </FormSection>

        <FormSection
          title="Status Persetujuan"
          description="Informasi verifikator dan catatan keputusan atasan / HR"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <div className="text-[11px] text-[var(--ink-3)]">Diproses Oleh</div>
              <div className="font-medium text-[var(--ink)] mt-0.5">{data.approver_name || 'Belum diproses'}</div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--ink-3)]">Catatan Persetujuan</div>
              <div className="text-[var(--ink-2)] mt-0.5">{data.approval_notes || '-'}</div>
            </div>
          </div>
        </FormSection>
      </DetailCard>
    </HrLayout>
  );
}
