import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import HrLayout from '@/layouts/hr-layout';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Users,
  Clock,
  ShieldAlert,
  Bell,
  QrCode,
  ArrowUpRight,
  RefreshCw,
  CalendarDays,
  Wallet,
  CheckCircle2,
  ScanLine,
} from 'lucide-react';
import api from '@/lib/api';

interface HRStats {
  total_employees: number;
  present_today: number;
  late_today: number;
  pending_leaves: number;
  pending_overtimes: number;
  pending_corrections: number;
  expiring_credentials: number;
}

interface TodayAtt {
  id: number;
  employee_name: string;
  position: string;
  clock_in?: string;
  clock_out?: string;
  status: string;
  notes?: string;
}

export default function HrDashboard() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<HRStats>({
    total_employees: 0,
    present_today: 0,
    late_today: 0,
    pending_leaves: 0,
    pending_overtimes: 0,
    pending_corrections: 0,
    expiring_credentials: 0,
  });
  const [todayAtt, setTodayAtt] = useState<TodayAtt[]>([]);
  const [scopeLabel, setScopeLabel] = useState<string>('');

  const fetchSummary = async () => {
    setLoading(true);
    try {
      const res = await api.get('/hr/dashboard-summary');
      if (res.data?.stats) setStats(res.data.stats);
      setScopeLabel(res.data?.scope_label || '');
      setTodayAtt(res.data?.today_attendances || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSummary();
  }, []);

  const totalPendingApprovals =
    stats.pending_leaves + stats.pending_overtimes + stats.pending_corrections;

  const formatTime = (t?: string) => (t && t.length >= 5 ? t.substring(0, 5) : '-');

  return (
    <HrLayout>
      <div className="w-full space-y-4">
        {/* Top Operational Header + 4-Cell KPI Strip */}
        <div className="w-full rounded-[6px] border border-[var(--line)] bg-[var(--canvas)] overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--line)] flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="size-2 rounded-full bg-[var(--wa)] shrink-0" />
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-[14px] font-bold tracking-[-0.015em] text-[var(--ink)]">
                    Operasional Human Resources
                  </h1>
                  {scopeLabel && (
                    <Badge
                      variant="outline"
                      className="h-5 px-1.5 text-[10px] font-mono uppercase bg-[var(--wa-tint)] text-[var(--wa)] border-[var(--wa)]/25"
                    >
                      {scopeLabel}
                    </Badge>
                  )}
                </div>
                <p className="text-[11.5px] text-[var(--ink-3)]">
                  Ringkasan langsung kehadiran pegawai, antrean persetujuan, dan legalitas STR/SIP.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={fetchSummary}
                disabled={loading}
                className="h-8 rounded-[5px] text-[12px] gap-1.5"
              >
                <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
                Muat Ulang
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate('/hr/presensi-qr')}
                className="h-8 rounded-[5px] text-[12px] font-medium gap-1.5"
              >
                <ScanLine className="size-3.5 text-[var(--wa)]" />
                Presensi QR (Tanpa GPS)
              </Button>
              <Button
                size="sm"
                onClick={() => navigate('/hr/presensi')}
                className="h-8 px-3 rounded-[5px] bg-[var(--wa)] hover:bg-[var(--wa-hover)] text-white text-[12px] font-semibold gap-1.5"
              >
                <Clock className="size-3.5" />
                Portal Presensi
              </Button>
            </div>
          </div>

          {/* 4-Cell KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-x divide-y lg:divide-y-0 divide-[var(--line)]">
            <div className="p-4 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between text-[10.5px] font-mono uppercase text-[var(--ink-3)]">
                <span>Total Pegawai</span>
                <Users className="size-3.5 text-[var(--wa)]" />
              </div>
              <div className="flex items-end justify-between">
                <span className="text-2xl font-bold font-mono text-[var(--ink)] tabular-nums">{stats.total_employees}</span>
                <button type="button" onClick={() => navigate('/hr/employees')} className="text-[11.5px] font-medium text-[var(--wa)] hover:underline inline-flex items-center gap-0.5 cursor-pointer">
                  Buka <ArrowUpRight className="size-3" />
                </button>
              </div>
              <div className="text-[11px] text-[var(--ink-3)]">Pegawai aktif terdaftar</div>
            </div>

            <div className="p-4 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between text-[10.5px] font-mono uppercase text-[var(--ink-3)]">
                <span>Hadir Hari Ini</span>
                <CheckCircle2 className="size-3.5 text-[var(--wa)]" />
              </div>
              <div className="flex items-end justify-between">
                <span className="text-2xl font-bold font-mono text-[var(--ink)] tabular-nums">{stats.present_today}</span>
                <button type="button" onClick={() => navigate('/hr/attendances')} className="text-[11.5px] font-medium text-[var(--wa)] hover:underline inline-flex items-center gap-0.5 cursor-pointer">
                  Buka <ArrowUpRight className="size-3" />
                </button>
              </div>
              <div className="text-[11px] text-[var(--ink-3)]">
                {stats.late_today > 0 ? `${stats.late_today} pegawai terlambat` : 'Semua tepat waktu'}
              </div>
            </div>

            <div className="p-4 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between text-[10.5px] font-mono uppercase text-[var(--ink-3)]">
                <span>Menunggu ACC</span>
                <Bell className="size-3.5 text-[var(--warn-ink)]" />
              </div>
              <div className="flex items-end justify-between">
                <span className="text-2xl font-bold font-mono text-[var(--warn-ink)] tabular-nums">{totalPendingApprovals}</span>
                <button type="button" onClick={() => navigate('/approvals')} className="text-[11.5px] font-medium text-[var(--wa)] hover:underline inline-flex items-center gap-0.5 cursor-pointer">
                  Tinjau <ArrowUpRight className="size-3" />
                </button>
              </div>
              <div className="text-[11px] text-[var(--ink-3)]">
                {stats.pending_leaves} cuti • {stats.pending_overtimes} lembur • {stats.pending_corrections} koreksi
              </div>
            </div>

            <div className="p-4 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between text-[10.5px] font-mono uppercase text-[var(--ink-3)]">
                <span>STR / SIP ≤ 60 Hr</span>
                <ShieldAlert className="size-3.5 text-[var(--danger)]" />
              </div>
              <div className="flex items-end justify-between">
                <span className="text-2xl font-bold font-mono text-[var(--danger)] tabular-nums">{stats.expiring_credentials}</span>
                <button type="button" onClick={() => navigate('/hr/credentials')} className="text-[11.5px] font-medium text-[var(--wa)] hover:underline inline-flex items-center gap-0.5 cursor-pointer">
                  Pantau <ArrowUpRight className="size-3" />
                </button>
              </div>
              <div className="text-[11px] text-[var(--ink-3)]">Dokumen perlu perpanjangan</div>
            </div>
          </div>
        </div>

        {/* Lower 2-Column Body */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left: Kehadiran Hari Ini */}
          <div className="lg:col-span-7 rounded-[6px] border border-[var(--line)] bg-[var(--canvas)] overflow-hidden">
            <div className="h-11 px-4 border-b border-[var(--line)] bg-[var(--rail)] flex items-center justify-between">
              <span className="text-[11px] font-semibold font-mono uppercase tracking-wider text-[var(--ink-2)]">
                Kehadiran Terbaru Hari Ini
              </span>
              <button
                type="button"
                onClick={() => navigate('/hr/attendances')}
                className="text-[11.5px] font-medium text-[var(--wa)] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
              >
                Lihat semua <ArrowUpRight className="size-3" />
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[12px] tabular-nums">
                <thead>
                  <tr className="bg-[var(--subtle)]">
                    <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)]">Pegawai</th>
                    <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)]">Masuk</th>
                    <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)]">Pulang</th>
                    <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)]">Metode / Status</th>
                  </tr>
                </thead>
                <tbody>
                  {todayAtt.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-12 text-center text-xs text-[var(--ink-3)]">
                        Belum ada pegawai yang melakukan presensi hari ini.
                      </td>
                    </tr>
                  ) : (
                    todayAtt.map((row) => {
                      const isKiosk = row.notes?.includes('[QR Kiosk');
                      return (
                        <tr key={row.id} className="even:bg-[var(--subtle)] hover:bg-[var(--hover)]">
                          <td className="h-[38px] px-3.5 font-semibold text-[var(--ink)] border-b border-[var(--line)] whitespace-nowrap">
                            {row.employee_name}
                          </td>
                          <td className="h-[38px] px-3.5 font-mono text-[var(--ink)] border-b border-[var(--line)] whitespace-nowrap">
                            {formatTime(row.clock_in)}
                          </td>
                          <td className="h-[38px] px-3.5 font-mono text-[var(--ink-2)] border-b border-[var(--line)] whitespace-nowrap">
                            {formatTime(row.clock_out)}
                          </td>
                          <td className="h-[38px] px-3.5 border-b border-[var(--line)] whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <Badge
                                variant="outline"
                                className={
                                  row.status === 'late'
                                    ? 'bg-[var(--warn-tint)] text-[var(--warn-ink)] border-[var(--warn-ink)]/25'
                                    : 'bg-[var(--wa-tint)] text-[var(--wa)] border-[var(--wa)]/25'
                                }
                              >
                                {row.status === 'late' ? 'Terlambat' : 'Hadir'}
                              </Badge>
                              {isKiosk && (
                                <Badge variant="outline" className="bg-[var(--rail)] text-[var(--ink-2)] border-[var(--line)] font-mono text-[10px]">
                                  QR Kiosk
                                </Badge>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Right: Akses Cepat & Kiosk Presensi */}
          <div className="lg:col-span-5 rounded-[6px] border border-[var(--line)] bg-[var(--canvas)] overflow-hidden">
            <div className="h-11 px-4 border-b border-[var(--line)] bg-[var(--rail)] flex items-center justify-between">
              <span className="text-[11px] font-semibold font-mono uppercase tracking-wider text-[var(--ink-2)]">
                Pintasan Operasional HR
              </span>
            </div>

            <div className="divide-y divide-[var(--line)]">
              {[
                {
                  title: 'Portal Presensi Mandiri (GPS + Face AI)',
                  desc: 'Presensi masuk/pulang, jadwal kerja 5 hari, dan skor disiplin',
                  icon: Clock,
                  href: '/hr/presensi',
                },
                {
                  title: 'Scan QR Kiosk Presensi (Tanpa GPS)',
                  desc: 'Scan QR dinamis 30-detik di layar pos jaga/lobby + selfie',
                  icon: ScanLine,
                  href: '/hr/presensi-qr',
                },
                {
                  title: 'Tampilkan Layar Kiosk QR (Monitor Lobby)',
                  desc: 'Buka tampilan QR berotasi 30-detik untuk tablet/monitor kantor',
                  icon: QrCode,
                  href: '/hr/kiosk-qr',
                },
                {
                  title: 'Jadwal & Roster Karyawan',
                  desc: 'Atur shift harian, planner bulanan, dan tukar shift',
                  icon: CalendarDays,
                  href: '/hr/rosters/planner',
                },
                {
                  title: 'Penggajian Lite & Slip Gaji',
                  desc: 'Generate periode bulanan dan cetak slip gaji PDF pegawai',
                  icon: Wallet,
                  href: '/hr/payroll',
                },
              ].map((item) => (
                <button
                  key={item.href}
                  type="button"
                  onClick={() => navigate(item.href)}
                  className="w-full px-4 py-3 text-left hover:bg-[var(--hover)] transition-colors flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="size-8 rounded-[6px] bg-[var(--wa-tint)] text-[var(--wa)] border border-[var(--wa)]/15 flex items-center justify-center shrink-0 mt-0.5">
                      <item.icon className="size-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[12.5px] font-semibold text-[var(--ink)] truncate">{item.title}</div>
                      <div className="text-[11px] text-[var(--ink-3)] truncate mt-0.5">{item.desc}</div>
                    </div>
                  </div>
                  <ArrowUpRight className="size-4 text-[var(--ink-3)] shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </HrLayout>
  );
}
