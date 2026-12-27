import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import HrLayout from '@/layouts/hr-layout';
import { DetailCard, FormSection } from '@/components/ui/form-card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Award, UserCheck, CheckCircle2, Clock } from 'lucide-react';
import api from '@/lib/api';
import { toast } from 'sonner';

export default function MyPerformanceShow() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [review, setReview] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [selfModalOpen, setSelfModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [selfItems, setSelfItems] = useState<
    { id: number; name: string; target: string; unit: string; weight: number; actual: string; self_score: string; self_comment: string }[]
  >([]);
  const [employeeNotes, setEmployeeNotes] = useState('');

  const fetchDetail = () => {
    setLoading(true);
    api
      .get(`/performance-reviews/${id}`)
      .then((res) => {
        const d = res.data;
        setReview(d);
        setEmployeeNotes(d.employee_notes || '');
        setSelfItems(
          (d.items || []).map((it: any) => ({
            id: it.id,
            name: it.kpi_name || it.name || `Indikator #${it.id}`,
            target: it.target !== null && it.target !== undefined ? String(it.target) : '-',
            unit: it.unit || '',
            weight: Number(it.weight) || 0,
            actual: it.actual !== null && it.actual !== undefined ? String(it.actual) : '',
            self_score: it.self_score !== null && it.self_score !== undefined ? String(it.self_score) : '',
            self_comment: it.self_comment || '',
          }))
        );
      })
      .catch(() => {
        toast.error('Gagal memuat detail penilaian kinerja Anda');
        navigate('/hr/my-performance');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchDetail();
  }, [id]);

  const handleSubmitSelfReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post(`/performance-reviews/${id}/self-review`, {
        employee_notes: employeeNotes,
        items: selfItems.map((it) => ({
          id: it.id,
          actual: it.actual !== '' ? parseFloat(it.actual) : null,
          self_score: it.self_score !== '' ? parseFloat(it.self_score) : null,
          self_comment: it.self_comment,
        })),
      });
      toast.success('Self Review berhasil dikirim ke atasan penilai!');
      setSelfModalOpen(false);
      fetchDetail();
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Gagal mengirim Self Review');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !review) {
    return (
      <HrLayout>
        <div className="p-8 text-center text-xs font-mono text-[var(--ink-3)]">Memuat penilaian kinerja Anda...</div>
      </HrLayout>
    );
  }

  const canSelfReview = review.status === 'draft' || review.status === 'self_review';
  const isCompleted = review.status === 'completed';

  return (
    <HrLayout>
      <DetailCard
        title={`Penilaian Kinerja — ${review.period_name}`}
        subtitle={`Penilai: ${review.reviewer_name || 'Belum ditentukan'} • Pegawai: ${review.employee_name}`}
        icon={Award}
        onBack={() => navigate('/hr/my-performance')}
        badges={
          <Badge
            variant="outline"
            className={
              isCompleted
                ? 'bg-[var(--wa-tint)] text-[var(--wa)] border-[var(--wa)]/25'
                : canSelfReview
                ? 'bg-[var(--warn-tint)] text-[var(--warn-ink)] border-[var(--warn-ink)]/25'
                : 'bg-[var(--staff-tint)] text-[var(--staff-ink)] border-[var(--staff-ink)]/25'
            }
          >
            {isCompleted ? 'Selesai' : canSelfReview ? 'Perlu Isi Self Review' : 'Menunggu Evaluasi Atasan'}
          </Badge>
        }
        actions={
          canSelfReview ? (
            <Button
              size="sm"
              onClick={() => setSelfModalOpen(true)}
              className="h-8 px-3.5 rounded-[5px] bg-[var(--wa)] hover:bg-[var(--wa-hover)] text-white text-xs font-semibold gap-1.5"
            >
              <UserCheck className="size-3.5" /> Isi Self Review
            </Button>
          ) : undefined
        }
      >
        {/* 3-Step Workflow Tracker */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {[
            { num: '1', label: 'Self Review (Anda)', done: !canSelfReview, active: canSelfReview },
            { num: '2', label: 'Evaluasi Atasan', done: isCompleted, active: !canSelfReview && !isCompleted },
            { num: '3', label: 'Hasil Akhir & Grade', done: isCompleted, active: isCompleted },
          ].map((step) => (
            <div
              key={step.num}
              className={`px-3.5 py-2.5 rounded-[6px] border text-xs flex items-center gap-2.5 ${
                step.done
                  ? 'bg-[var(--wa-tint)] border-[var(--wa)]/25 text-[var(--wa)] font-semibold'
                  : step.active
                  ? 'bg-[var(--warn-tint)] border-[var(--warn-ink)]/25 text-[var(--warn-ink)] font-semibold'
                  : 'bg-[var(--subtle)] border-[var(--line)] text-[var(--ink-3)]'
              }`}
            >
              {step.done ? <CheckCircle2 className="size-4 shrink-0" /> : <Clock className="size-4 shrink-0" />}
              <span>
                {step.num}. {step.label}
              </span>
            </div>
          ))}
        </div>

        {/* KPI Items Table */}
        <FormSection
          title="Daftar Indikator KPI Anda"
          description="Target kinerja, bobot penilaian, serta capaian penilaian mandiri Anda"
        >
          <div className="overflow-x-auto border border-[var(--line)] rounded-[6px]">
            <table className="w-full text-left border-collapse text-[12px] tabular-nums">
              <thead>
                <tr className="bg-[var(--rail)]">
                  <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)]">Indikator KPI</th>
                  <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)] text-center">Bobot</th>
                  <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)] text-center">Target</th>
                  <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)] text-center">Capaian Anda</th>
                  <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)] text-center">Skor Mandiri</th>
                  {isCompleted && (
                    <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)] text-center">Skor Atasan</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {(review.items || []).map((it: any) => (
                  <tr key={it.id} className="even:bg-[var(--subtle)]">
                    <td className="h-[38px] px-3.5 font-medium text-[var(--ink)] border-b border-[var(--line)]">
                      {it.kpi_name || it.name || `Indikator #${it.id}`}
                    </td>
                    <td className="h-[38px] px-3.5 text-center font-mono text-[var(--ink-2)] border-b border-[var(--line)]">{it.weight}%</td>
                    <td className="h-[38px] px-3.5 text-center font-mono text-[var(--ink-2)] border-b border-[var(--line)]">
                      {it.target ?? '-'} {it.unit || ''}
                    </td>
                    <td className="h-[38px] px-3.5 text-center font-mono text-[var(--ink)] border-b border-[var(--line)]">{it.actual ?? '-'}</td>
                    <td className="h-[38px] px-3.5 text-center font-mono font-semibold text-[var(--ink)] border-b border-[var(--line)]">{it.self_score ?? '-'}</td>
                    {isCompleted && (
                      <td className="h-[38px] px-3.5 text-center font-mono font-bold text-[var(--wa)] border-b border-[var(--line)]">{it.manager_score ?? '-'}</td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </FormSection>

        {/* Results / Feedback Section */}
        <FormSection
          title="Ringkasan & Umpan Balik"
          description="Catatan refleksi diri Anda serta hasil evaluasi akhir dari atasan"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-[6px] border border-[var(--line)] bg-[var(--subtle)] space-y-1.5">
              <div className="text-[11px] font-semibold text-[var(--ink-2)]">Catatan Refleksi Anda</div>
              <p className="text-[var(--ink)] whitespace-pre-wrap">{review.employee_notes || 'Belum ada catatan refleksi.'}</p>
            </div>
            <div className="p-4 rounded-[6px] border border-[var(--line)] bg-[var(--subtle)] space-y-1.5">
              <div className="text-[11px] font-semibold text-[var(--ink-2)]">Hasil &amp; Catatan Atasan</div>
              {isCompleted ? (
                <div className="space-y-2">
                  <div className="text-lg font-bold font-mono text-[var(--wa)]">
                    Skor Akhir: {review.final_score ?? '-'} {review.final_grade ? `(Grade ${review.final_grade})` : ''}
                  </div>
                  <p className="text-[var(--ink)] whitespace-pre-wrap">{review.manager_notes || '-'}</p>
                  {review.development_plan && (
                    <p className="text-[var(--ink-2)] pt-1 border-t border-[var(--line)]">
                      <strong>Rencana Pengembangan:</strong> {review.development_plan}
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-[var(--ink-3)]">
                  Skor akhir dan catatan evaluasi atasan akan ditampilkan di sini setelah penilaian diselesaikan.
                </p>
              )}
            </div>
          </div>
        </FormSection>
      </DetailCard>

      {/* Self Review Modal */}
      <Dialog open={selfModalOpen} onOpenChange={setSelfModalOpen}>
        <DialogContent className="max-w-3xl max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              <UserCheck className="size-4" /> Formulir Penilaian Mandiri (Self Review)
            </DialogTitle>
            <DialogDescription>
              Isi capaian riil, skor mandiri (0–100), dan catatan pelaksanaan untuk tiap indikator KPI Anda.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmitSelfReview} className="space-y-4">
            <div className="overflow-x-auto border border-[var(--line)] rounded-[6px]">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[var(--rail)] border-b border-[var(--line)]">
                    <th className="py-2 px-3">Indikator KPI</th>
                    <th className="py-2 px-3 w-16 text-center">Bobot</th>
                    <th className="py-2 px-3 w-28">Capaian Riil</th>
                    <th className="py-2 px-3 w-24">Skor (0-100)</th>
                    <th className="py-2 px-3">Catatan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)]">
                  {selfItems.map((it, idx) => (
                    <tr key={it.id}>
                      <td className="py-2 px-3 font-medium text-[var(--ink)]">{it.name}</td>
                      <td className="py-2 px-3 text-center font-mono">{it.weight}%</td>
                      <td className="py-2 px-3">
                        <Input
                          type="number"
                          step="any"
                          value={it.actual}
                          onChange={(e) => {
                            const next = [...selfItems];
                            next[idx].actual = e.target.value;
                            setSelfItems(next);
                          }}
                          className="h-8 text-xs font-mono"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <Input
                          type="number"
                          min={0}
                          max={100}
                          step="any"
                          required
                          value={it.self_score}
                          onChange={(e) => {
                            const next = [...selfItems];
                            next[idx].self_score = e.target.value;
                            setSelfItems(next);
                          }}
                          className="h-8 text-xs font-mono font-bold"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <Input
                          value={it.self_comment}
                          onChange={(e) => {
                            const next = [...selfItems];
                            next[idx].self_comment = e.target.value;
                            setSelfItems(next);
                          }}
                          placeholder="Catatan..."
                          className="h-8 text-xs"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--ink-2)] block">Catatan Refleksi Diri Keseluruhan</label>
              <Textarea
                rows={3}
                value={employeeNotes}
                onChange={(e) => setEmployeeNotes(e.target.value)}
                placeholder="Tuliskan ringkasan pencapaian, kendala, atau usulan perbaikan kerja Anda..."
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setSelfModalOpen(false)}>Batal</Button>
              <Button type="submit" disabled={submitting} className="bg-[var(--wa)] hover:bg-[var(--wa-hover)] text-white font-semibold">
                {submitting ? 'Mengirim...' : 'Kirim Self Review'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </HrLayout>
  );
}
