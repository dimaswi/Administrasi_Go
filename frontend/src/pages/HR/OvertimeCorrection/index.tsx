import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import HrLayout from '@/layouts/hr-layout';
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
import { Clock, Check, X, Plus, Wrench, Download, Printer, Eye, Edit } from 'lucide-react';
import api from '@/lib/api';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { exportToExcelCSV, exportToPrintPDF } from '@/lib/export';
import { SimplePagination } from '@/components/ui/simple-pagination';
import { SearchableSelect } from '@/components/SearchableSelect';

interface OvertimeRow {
  id: number;
  employee_id: number;
  employee_name: string;
  date: string;
  start_time: string;
  end_time: string;
  duration_hours: number;
  reason: string;
  status: string;
  approver_name?: string;
}

interface CorrectionRow {
  id: number;
  employee_id: number;
  employee_name: string;
  date: string;
  correction_type: string;
  requested_clock_in?: string;
  requested_clock_out?: string;
  reason: string;
  status: string;
  approver_name?: string;
}

export default function OvertimeCorrectionIndex() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { hasPermission, isAdmin } = useAuth();
  const canCreateOvertime = isAdmin || hasPermission('overtime.create');
  const canEditOvertime = isAdmin || hasPermission('overtime.edit');
  const canApproveOvertime = isAdmin || hasPermission('overtime.approve');
  const canCreateCorrection = isAdmin || hasPermission('attendance_correction.create');
  const canEditCorrection = isAdmin || hasPermission('attendance_correction.edit');
  const canApproveCorrection = isAdmin || hasPermission('attendance_correction.approve');

  const [tab, setTab] = useState<'overtime' | 'corrections'>(
    searchParams.get('tab') === 'corrections' ? 'corrections' : 'overtime'
  );
  const [statusFilter, setStatusFilter] = useState('all');
  const [overtimes, setOvertimes] = useState<OvertimeRow[]>([]);
  const [corrections, setCorrections] = useState<CorrectionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);

  const [otModal, setOtModal] = useState(false);
  const [corrModal, setCorrModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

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

  const fetchData = async () => {
    setLoading(true);
    try {
      const [otRes, corrRes] = await Promise.all([
        api.get(`/overtime-requests?status=${statusFilter}`),
        api.get(`/attendance-corrections?status=${statusFilter}`),
      ]);
      setOvertimes(otRes.data?.data || []);
      setCorrections(corrRes.data?.data || []);
    } catch {
      toast.error('Gagal memuat data lembur & koreksi');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [statusFilter]);

  const handleCreateOvertime = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/overtime-requests', otForm);
      toast.success('Pengajuan lembur berhasil dikirim');
      setOtModal(false);
      setOtForm({ ...otForm, reason: '' });
      fetchData();
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Gagal mengajukan lembur');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/attendance-corrections', corrForm);
      toast.success('Pengajuan koreksi absensi berhasil dikirim');
      setCorrModal(false);
      setCorrForm({ ...corrForm, reason: '' });
      fetchData();
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Gagal mengajukan koreksi absensi');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReview = async (kind: 'overtime' | 'correction', id: number, status: 'approved' | 'rejected') => {
    try {
      const endpoint =
        kind === 'overtime'
          ? `/overtime-requests/${id}/review`
          : `/attendance-corrections/${id}/review`;
      await api.post(endpoint, { status });
      toast.success(status === 'approved' ? 'Pengajuan disetujui' : 'Pengajuan ditolak');
      fetchData();
    } catch {
      toast.error('Gagal memproses persetujuan');
    }
  };

  const renderStatusBadge = (status: string) => {
    if (status === 'approved') {
      return (
        <Badge variant="outline" className="bg-[var(--wa-tint)] text-[var(--wa)] border-[var(--wa)]/25">
          Disetujui
        </Badge>
      );
    }
    if (status === 'rejected') {
      return (
        <Badge variant="outline" className="bg-[var(--danger)]/10 text-[var(--danger)] border-[var(--danger)]/25">
          Ditolak
        </Badge>
      );
    }
    return (
      <Badge variant="outline" className="bg-[var(--warn-tint)] text-[var(--warn-ink)] border-[var(--warn-ink)]/25">
        Menunggu ACC
      </Badge>
    );
  };

  return (
    <HrLayout>
      <div className="w-full rounded-[6px] border border-[var(--line)] bg-[var(--canvas)] overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 border-b border-[var(--line)] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="size-8 rounded-[6px] bg-[var(--wa-tint)] text-[var(--wa)] border border-[var(--wa)]/15 flex items-center justify-center shrink-0">
              <Clock className="size-4" />
            </div>
            <div>
              <h1 className="text-[14px] font-bold tracking-[-0.015em] text-[var(--ink)]">
                Lembur &amp; Koreksi Absensi
              </h1>
              <p className="text-[11.5px] text-[var(--ink-3)]">
                Ajukan jam lembur atau koreksi jam masuk/pulang beserta persetujuan atasan &amp; HR.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <SearchableSelect
              value={statusFilter}
              onValueChange={(v) => setStatusFilter(v || 'all')}
              options={[
                { value: 'all', label: 'Semua Status' },
                { value: 'pending', label: 'Menunggu ACC' },
                { value: 'approved', label: 'Disetujui' },
                { value: 'rejected', label: 'Ditolak' },
              ]}
              placeholder="Semua Status"
              className="h-8 w-40 text-[12px]"
            />
            <Button
              variant="outline"
              size="sm"
              className="h-8 rounded-[5px] text-[12px] gap-1.5"
              onClick={() => {
                if (tab === 'overtime') {
                  exportToExcelCSV('laporan-lembur.csv', [
                    { header: 'Pegawai', accessor: (r: OvertimeRow) => r.employee_name },
                    { header: 'Tanggal', accessor: (r: OvertimeRow) => r.date },
                    { header: 'Jam', accessor: (r: OvertimeRow) => `${r.start_time} - ${r.end_time}` },
                    { header: 'Durasi (Jam)', accessor: (r: OvertimeRow) => r.duration_hours },
                    { header: 'Alasan', accessor: (r: OvertimeRow) => r.reason },
                    { header: 'Status', accessor: (r: OvertimeRow) => r.status },
                  ], overtimes);
                } else {
                  exportToExcelCSV('laporan-koreksi-absensi.csv', [
                    { header: 'Pegawai', accessor: (r: CorrectionRow) => r.employee_name },
                    { header: 'Tanggal', accessor: (r: CorrectionRow) => r.date },
                    { header: 'Masuk Baru', accessor: (r: CorrectionRow) => r.requested_clock_in || '-' },
                    { header: 'Pulang Baru', accessor: (r: CorrectionRow) => r.requested_clock_out || '-' },
                    { header: 'Alasan', accessor: (r: CorrectionRow) => r.reason },
                    { header: 'Status', accessor: (r: CorrectionRow) => r.status },
                  ], corrections);
                }
              }}
            >
              <Download className="size-3.5" /> Excel
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-8 rounded-[5px] text-[12px] gap-1.5"
              onClick={() => {
                if (tab === 'overtime') {
                  exportToPrintPDF('Laporan Pengajuan Lembur', 'Rekap lembur pegawai', [
                    { header: 'Pegawai', accessor: (r: OvertimeRow) => r.employee_name },
                    { header: 'Tanggal', accessor: (r: OvertimeRow) => r.date },
                    { header: 'Jam', accessor: (r: OvertimeRow) => `${r.start_time} - ${r.end_time}` },
                    { header: 'Durasi', accessor: (r: OvertimeRow) => `${r.duration_hours} jam` },
                    { header: 'Status', accessor: (r: OvertimeRow) => r.status },
                  ], overtimes);
                } else {
                  exportToPrintPDF('Laporan Koreksi Absensi', 'Rekap koreksi absensi pegawai', [
                    { header: 'Pegawai', accessor: (r: CorrectionRow) => r.employee_name },
                    { header: 'Tanggal', accessor: (r: CorrectionRow) => r.date },
                    { header: 'Masuk', accessor: (r: CorrectionRow) => r.requested_clock_in || '-' },
                    { header: 'Pulang', accessor: (r: CorrectionRow) => r.requested_clock_out || '-' },
                    { header: 'Status', accessor: (r: CorrectionRow) => r.status },
                  ], corrections);
                }
              }}
            >
              <Printer className="size-3.5" /> PDF
            </Button>
            {(tab === 'overtime' ? canCreateOvertime : canCreateCorrection) && (
              <Button
                size="sm"
                onClick={() => navigate(tab === 'overtime' ? '/hr/overtime-corrections/create?type=overtime' : '/hr/overtime-corrections/create?type=correction')}
                className="h-8 px-3 rounded-[5px] bg-[var(--wa)] hover:bg-[var(--wa-hover)] text-white text-[12px] font-semibold gap-1.5"
              >
                <Plus className="size-3.5" />
                {tab === 'overtime' ? 'Ajukan Lembur' : 'Ajukan Koreksi'}
              </Button>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="h-11 px-4 border-b border-[var(--line)] bg-[var(--rail)] flex items-stretch gap-1">
          <button
            type="button"
            onClick={() => {
              setTab('overtime');
              setSearchParams({});
            }}
            className={`h-full px-3.5 inline-flex items-center gap-1.5 text-[12px] border-b-2 transition-colors cursor-pointer ${
              tab === 'overtime'
                ? 'border-[var(--wa)] text-[var(--ink)] font-semibold bg-[var(--canvas)]'
                : 'border-transparent text-[var(--ink-3)] hover:text-[var(--ink)]'
            }`}
          >
            <Clock className="size-3.5" />
            <span>Pengajuan Lembur ({overtimes.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('corrections');
              setSearchParams({ tab: 'corrections' });
            }}
            className={`h-full px-3.5 inline-flex items-center gap-1.5 text-[12px] border-b-2 transition-colors cursor-pointer ${
              tab === 'corrections'
                ? 'border-[var(--wa)] text-[var(--ink)] font-semibold bg-[var(--canvas)]'
                : 'border-transparent text-[var(--ink-3)] hover:text-[var(--ink)]'
            }`}
          >
            <Wrench className="size-3.5" />
            <span>Koreksi Absensi ({corrections.length})</span>
          </button>
        </div>

        {/* Table Content */}
        <div className="overflow-x-auto">
          {loading ? (
            <div className="py-12 text-center text-xs font-mono text-[var(--ink-3)]">Memuat data...</div>
          ) : tab === 'overtime' ? (
            <table className="w-full text-left border-collapse text-[12px] tabular-nums">
              <thead>
                <tr className="bg-[var(--rail)]">
                  <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)]">Pegawai</th>
                  <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)]">Tanggal</th>
                  <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)]">Jam Lembur</th>
                  <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)] text-center">Durasi</th>
                  <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)]">Alasan / Pekerjaan</th>
                  <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)]">Status</th>
                  <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)] text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {overtimes.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-xs text-[var(--ink-3)]">
                      Belum ada pengajuan lembur.
                    </td>
                  </tr>
                ) : (
                  overtimes.slice((page - 1) * perPage, page * perPage).map((row) => (
                    <tr key={row.id} className="even:bg-[var(--subtle)] hover:bg-[var(--hover)]">
                      <td className="h-[38px] px-3.5 font-semibold text-[var(--ink)] border-b border-[var(--line)] whitespace-nowrap">{row.employee_name}</td>
                      <td className="h-[38px] px-3.5 font-mono text-[var(--ink-2)] border-b border-[var(--line)] whitespace-nowrap">{row.date}</td>
                      <td className="h-[38px] px-3.5 font-mono text-[var(--ink)] border-b border-[var(--line)] whitespace-nowrap">{row.start_time} – {row.end_time}</td>
                      <td className="h-[38px] px-3.5 font-mono font-semibold text-center border-b border-[var(--line)] whitespace-nowrap">{row.duration_hours} jam</td>
                      <td className="h-[38px] px-3.5 text-[var(--ink-2)] max-w-xs truncate border-b border-[var(--line)]" title={row.reason}>{row.reason}</td>
                      <td className="h-[38px] px-3.5 border-b border-[var(--line)] whitespace-nowrap">{renderStatusBadge(row.status)}</td>
                      <td className="h-[38px] px-3.5 border-b border-[var(--line)] text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Button variant="outline" size="icon" className="size-7 rounded-[5px]" title="Detail" onClick={() => navigate(`/hr/overtime-corrections/overtime/${row.id}`)}>
                            <Eye className="size-3.5" />
                          </Button>
                          {row.status === 'pending' && canEditOvertime && (
                            <Button variant="outline" size="icon" className="size-7 rounded-[5px]" title="Edit" onClick={() => navigate(`/hr/overtime-corrections/overtime/${row.id}/edit`)}>
                              <Edit className="size-3.5" />
                            </Button>
                          )}
                          {row.status === 'pending' && canApproveOvertime && (
                            <>
                              <Button size="sm" className="h-7 px-2 text-[11px] bg-[var(--wa)] hover:bg-[var(--wa-hover)] text-white" onClick={() => handleReview('overtime', row.id, 'approved')}>
                                <Check className="size-3 mr-1" /> ACC
                              </Button>
                              <Button size="sm" variant="outline" className="h-7 px-2 text-[11px] text-[var(--danger)] border-[var(--danger)]/30" onClick={() => handleReview('overtime', row.id, 'rejected')}>
                                <X className="size-3" />
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left border-collapse text-[12px] tabular-nums">
              <thead>
                <tr className="bg-[var(--rail)]">
                  <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)]">Pegawai</th>
                  <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)]">Tanggal</th>
                  <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)]">Jam Masuk</th>
                  <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)]">Jam Pulang</th>
                  <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)]">Alasan Koreksi</th>
                  <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)]">Status</th>
                  <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)] text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {corrections.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-xs text-[var(--ink-3)]">
                      Belum ada pengajuan koreksi absensi.
                    </td>
                  </tr>
                ) : (
                  corrections.slice((page - 1) * perPage, page * perPage).map((row) => (
                    <tr key={row.id} className="even:bg-[var(--subtle)] hover:bg-[var(--hover)]">
                      <td className="h-[38px] px-3.5 font-semibold text-[var(--ink)] border-b border-[var(--line)] whitespace-nowrap">{row.employee_name}</td>
                      <td className="h-[38px] px-3.5 font-mono text-[var(--ink-2)] border-b border-[var(--line)] whitespace-nowrap">{row.date}</td>
                      <td className="h-[38px] px-3.5 font-mono text-[var(--ink)] border-b border-[var(--line)] whitespace-nowrap">{row.requested_clock_in || '-'}</td>
                      <td className="h-[38px] px-3.5 font-mono text-[var(--ink)] border-b border-[var(--line)] whitespace-nowrap">{row.requested_clock_out || '-'}</td>
                      <td className="h-[38px] px-3.5 text-[var(--ink-2)] max-w-xs truncate border-b border-[var(--line)]" title={row.reason}>{row.reason}</td>
                      <td className="h-[38px] px-3.5 border-b border-[var(--line)] whitespace-nowrap">{renderStatusBadge(row.status)}</td>
                      <td className="h-[38px] px-3.5 border-b border-[var(--line)] text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Button variant="outline" size="icon" className="size-7 rounded-[5px]" title="Detail" onClick={() => navigate(`/hr/overtime-corrections/correction/${row.id}`)}>
                            <Eye className="size-3.5" />
                          </Button>
                          {row.status === 'pending' && canEditCorrection && (
                            <Button variant="outline" size="icon" className="size-7 rounded-[5px]" title="Edit" onClick={() => navigate(`/hr/overtime-corrections/correction/${row.id}/edit`)}>
                              <Edit className="size-3.5" />
                            </Button>
                          )}
                          {row.status === 'pending' && canApproveCorrection && (
                            <>
                              <Button size="sm" className="h-7 px-2 text-[11px] bg-[var(--wa)] hover:bg-[var(--wa-hover)] text-white" onClick={() => handleReview('correction', row.id, 'approved')}>
                                <Check className="size-3 mr-1" /> ACC
                              </Button>
                              <Button size="sm" variant="outline" className="h-7 px-2 text-[11px] text-[var(--danger)] border-[var(--danger)]/30" onClick={() => handleReview('correction', row.id, 'rejected')}>
                                <X className="size-3" />
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
        <SimplePagination
          total={tab === 'overtime' ? overtimes.length : corrections.length}
          page={page}
          perPage={perPage}
          onPageChange={setPage}
          onPerPageChange={setPerPage}
        />
      </div>

      {/* Modal Ajukan Lembur */}
      <Dialog open={otModal} onOpenChange={setOtModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              <Clock className="size-4" /> Ajukan Lembur
            </DialogTitle>
            <DialogDescription>
              Catat rencana atau realisasi jam lembur untuk persetujuan atasan / HR.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateOvertime} className="space-y-3.5">
            <div className="space-y-1.5">
              <Label>Tanggal Lembur *</Label>
              <Input type="date" required value={otForm.date} onChange={(e) => setOtForm({ ...otForm, date: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Jam Mulai *</Label>
                <Input type="time" required value={otForm.start_time} onChange={(e) => setOtForm({ ...otForm, start_time: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Jam Selesai *</Label>
                <Input type="time" required value={otForm.end_time} onChange={(e) => setOtForm({ ...otForm, end_time: e.target.value })} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Keterangan Pekerjaan *</Label>
              <Textarea required rows={3} placeholder="Jelaskan pekerjaan lembur yang dilakukan..." value={otForm.reason} onChange={(e) => setOtForm({ ...otForm, reason: e.target.value })} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOtModal(false)}>Batal</Button>
              <Button type="submit" disabled={submitting} className="bg-[var(--wa)] hover:bg-[var(--wa-hover)] text-white font-semibold">
                {submitting ? 'Mengirim...' : 'Kirim Pengajuan'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Koreksi Absensi */}
      <Dialog open={corrModal} onOpenChange={setCorrModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              <Wrench className="size-4" /> Ajukan Koreksi Absensi
            </DialogTitle>
            <DialogDescription>
              Setelah disetujui HR, jam masuk/pulang pada riwayat absensi akan diperbarui otomatis.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateCorrection} className="space-y-3.5">
            <div className="space-y-1.5">
              <Label>Tanggal Absensi *</Label>
              <Input type="date" required value={corrForm.date} onChange={(e) => setCorrForm({ ...corrForm, date: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Jam Masuk Seharusnya</Label>
                <Input type="time" value={corrForm.requested_clock_in} onChange={(e) => setCorrForm({ ...corrForm, requested_clock_in: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Jam Pulang Seharusnya</Label>
                <Input type="time" value={corrForm.requested_clock_out} onChange={(e) => setCorrForm({ ...corrForm, requested_clock_out: e.target.value })} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Alasan Koreksi *</Label>
              <Textarea required rows={3} placeholder="Contoh: Lupa melakukan clock-out saat pergantian shift..." value={corrForm.reason} onChange={(e) => setCorrForm({ ...corrForm, reason: e.target.value })} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCorrModal(false)}>Batal</Button>
              <Button type="submit" disabled={submitting} className="bg-[var(--wa)] hover:bg-[var(--wa-hover)] text-white font-semibold">
                {submitting ? 'Mengirim...' : 'Kirim Koreksi'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </HrLayout>
  );
}
