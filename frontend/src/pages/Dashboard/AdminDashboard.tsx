import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AdminLayout from '@/layouts/admin-layout';
import { Mail, Send, CalendarDays, Box, ArrowUpRight, Plus, RefreshCw } from 'lucide-react';
import api from '@/lib/api';

interface IncomingLetterRow {
  id: number;
  incoming_number?: string;
  sender?: string;
  subject?: string;
  received_date?: string;
  status?: string;
}

interface OutgoingLetterRow {
  id: number;
  letter_number?: string;
  subject?: string;
  letter_date?: string;
  status?: string;
}

interface MeetingRow {
  id: number;
  meeting_number?: string;
  title?: string;
  meeting_date?: string;
  start_time?: string;
  end_time?: string;
  status?: string;
}

function formatTimeHHMM(raw?: string): string {
  if (!raw) return '';
  if (raw.includes('T')) {
    const part = raw.split('T')[1];
    return part ? part.slice(0, 5) : '';
  }
  return raw.slice(0, 5);
}

function formatDateID(raw?: string): string {
  if (!raw) return '—';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw.slice(0, 10);
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}

function getLetterStatusPill(status?: string) {
  const key = (status || '').toLowerCase();
  const map: Record<string, { label: string; cls: string }> = {
    new: { label: 'Baru', cls: 'bg-[var(--warn-tint)] text-[var(--warn-ink)]' },
    draft: { label: 'Draft', cls: 'bg-[var(--rail)] text-[var(--ink-2)]' },
    pending_signature: { label: 'Menunggu TTD', cls: 'bg-[var(--warn-tint)] text-[var(--warn-ink)]' },
    disposed: { label: 'Disposisi', cls: 'bg-[var(--staff-tint)] text-[var(--staff-ink)]' },
    in_progress: { label: 'Diproses', cls: 'bg-[var(--warn-tint)] text-[var(--warn-ink)]' },
    signed: { label: 'Ditandatangani', cls: 'bg-[var(--wa-tint)] text-[var(--wa)]' },
    sent: { label: 'Terkirim', cls: 'bg-[var(--wa-tint)] text-[var(--wa)]' },
    completed: { label: 'Selesai', cls: 'bg-[var(--wa-tint)] text-[var(--wa)]' },
    archived: { label: 'Diarsipkan', cls: 'bg-[var(--rail)] text-[var(--ink-2)]' },
  };
  const info = map[key] || { label: status || '—', cls: 'bg-[var(--rail)] text-[var(--ink-2)]' };
  return (
    <span className={`inline-block px-1.5 py-0.5 rounded-[4px] font-mono text-[10.5px] font-medium ${info.cls}`}>
      {info.label}
    </span>
  );
}

function getMeetingStatusPill(status?: string) {
  const key = (status || '').toLowerCase();
  const map: Record<string, { label: string; cls: string }> = {
    scheduled: { label: 'Terjadwal', cls: 'bg-[var(--staff-tint)] text-[var(--staff-ink)]' },
    ongoing: { label: 'Berlangsung', cls: 'bg-[var(--warn-tint)] text-[var(--warn-ink)]' },
    completed: { label: 'Selesai', cls: 'bg-[var(--wa-tint)] text-[var(--wa)]' },
    cancelled: { label: 'Dibatalkan', cls: 'bg-[var(--danger-tint)] text-[var(--danger)]' },
  };
  const info = map[key] || { label: status || '—', cls: 'bg-[var(--rail)] text-[var(--ink-2)]' };
  return (
    <span className={`shrink-0 px-1.5 py-0.5 rounded-[4px] font-mono text-[10.5px] font-medium ${info.cls}`}>
      {info.label}
    </span>
  );
}

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    incomingLetters: 0,
    outgoingLetters: 0,
    meetings: 0,
    rooms: 0,
  });
  const [recentIncoming, setRecentIncoming] = useState<IncomingLetterRow[]>([]);
  const [recentOutgoing, setRecentOutgoing] = useState<OutgoingLetterRow[]>([]);
  const [recentMeetings, setRecentMeetings] = useState<MeetingRow[]>([]);
  const [letterTab, setLetterTab] = useState<'incoming' | 'outgoing'>('outgoing');
  const [loading, setLoading] = useState(true);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const [inRes, outRes, meetRes, roomRes] = await Promise.allSettled([
        api.get('/incoming-letters?perPage=6'),
        api.get('/outgoing-letters?per_page=6'),
        api.get('/meetings?perPage=6'),
        api.get('/rooms?perPage=1'),
      ]);

      const extractTotal = (res: PromiseSettledResult<any>) => {
        if (res.status !== 'fulfilled') return 0;
        const d = res.value.data;
        if (typeof d?.total === 'number') return d.total;
        if (typeof d?.pagination_meta?.total === 'number') return d.pagination_meta.total;
        if (Array.isArray(d?.data)) return d.data.length;
        if (Array.isArray(d)) return d.length;
        return 0;
      };

      const extractList = <T,>(res: PromiseSettledResult<any>): T[] => {
        if (res.status !== 'fulfilled') return [];
        const d = res.value.data;
        if (Array.isArray(d?.data)) return d.data;
        if (Array.isArray(d)) return d;
        return [];
      };

      const incoming = extractList<IncomingLetterRow>(inRes).slice(0, 6);
      const outgoing = extractList<OutgoingLetterRow>(outRes).slice(0, 6);

      setStats({
        incomingLetters: extractTotal(inRes),
        outgoingLetters: extractTotal(outRes),
        meetings: extractTotal(meetRes),
        rooms: extractTotal(roomRes),
      });
      setRecentIncoming(incoming);
      setRecentOutgoing(outgoing);
      setRecentMeetings(extractList<MeetingRow>(meetRes).slice(0, 6));
      if (outgoing.length === 0 && incoming.length > 0) {
        setLetterTab('incoming');
      }
    } catch (error) {
      console.error('Failed to load dashboard stats', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const statItems = [
    {
      label: 'Surat Masuk',
      value: stats.incomingLetters,
      hint: 'Total surat diterima',
      icon: Mail,
      href: '/admin/incoming-letters',
    },
    {
      label: 'Surat Keluar',
      value: stats.outgoingLetters,
      hint: 'Total surat diterbitkan',
      icon: Send,
      href: '/admin/outgoing-letters',
    },
    {
      label: 'Agenda Rapat',
      value: stats.meetings,
      hint: 'Total jadwal rapat',
      icon: CalendarDays,
      href: '/admin/meetings',
    },
    {
      label: 'Ruangan',
      value: stats.rooms,
      hint: 'Ruangan terdaftar',
      icon: Box,
      href: '/admin/rooms',
    },
  ];

  return (
    <AdminLayout>
      <div className="w-full space-y-4 pb-10 font-sans">
        {/* Top Command Strip */}
        <div className="w-full rounded-[6px] border border-[var(--line)] bg-[var(--canvas)] overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--line)] flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="size-2 rounded-full bg-[var(--wa)] shrink-0" />
              <div className="min-w-0">
                <h1 className="text-[13.5px] font-bold tracking-[-0.015em] text-[var(--ink)] truncate">
                  Operasional Administrasi
                </h1>
                <p className="text-[11.5px] text-[var(--ink-3)] truncate">
                  Ringkasan langsung persuratan, agenda rapat, dan utilisasi ruangan
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={fetchDashboardData}
                disabled={loading}
                className="h-7 px-2.5 rounded-[5px] border border-[var(--line-strong)] bg-[var(--canvas)] hover:bg-[var(--subtle)] text-[11.5px] font-medium text-[var(--ink-2)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-55"
              >
                <RefreshCw className={`size-3 ${loading ? 'animate-spin' : ''}`} />
                <span>Muat Ulang</span>
              </button>
              <Link
                to="/admin/incoming-letters/create"
                className="h-7 px-2.5 rounded-[5px] bg-[var(--wa)] hover:bg-[var(--wa-hover)] text-white text-[11.5px] font-semibold inline-flex items-center gap-1"
              >
                <Plus className="size-3.5" />
                <span>Surat Masuk</span>
              </Link>
              <Link
                to="/admin/meetings/create"
                className="h-7 px-2.5 rounded-[5px] bg-[var(--ink)] hover:opacity-90 text-[var(--canvas)] text-[11.5px] font-semibold inline-flex items-center gap-1"
              >
                <Plus className="size-3.5" />
                <span>Agenda Rapat</span>
              </Link>
            </div>
          </div>

          {/* 4-Column Crisp Metric Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-[var(--line)]">
            {statItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.label}
                  to={item.href}
                  className="group p-4 bg-[var(--canvas)] hover:bg-[var(--subtle)] transition-colors flex flex-col justify-between gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--ink-2)]">
                      {item.label}
                    </span>
                    <Icon className="size-3.5 text-[var(--ink-3)] group-hover:text-[var(--wa)] transition-colors" />
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-2xl font-bold font-mono tracking-tight text-[var(--ink)] tabular-nums">
                      {loading ? '—' : item.value}
                    </span>
                    <span className="text-[11px] text-[var(--ink-3)] inline-flex items-center gap-0.5 group-hover:text-[var(--wa)]">
                      <span>Buka</span>
                      <ArrowUpRight className="size-3" />
                    </span>
                  </div>
                  <div className="text-[11px] text-[var(--ink-3)]">{item.hint}</div>
                </Link>
              );
            })}
          </div>
        </div>

        {/* 2-Pane Operational Workbench */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left Pane: Recent Letters Grid (Switcher: Surat Keluar / Surat Masuk) */}
          <div className="lg:col-span-7 rounded-[6px] border border-[var(--line)] bg-[var(--canvas)] overflow-hidden flex flex-col">
            <div className="h-[42px] px-3.5 border-b border-[var(--line)] flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1 bg-[var(--rail)] p-0.5 rounded-[5px] border border-[var(--line)]">
                <button
                  type="button"
                  onClick={() => setLetterTab('outgoing')}
                  className={`px-2.5 py-1 rounded-[4px] text-[11.5px] font-medium transition-colors cursor-pointer ${
                    letterTab === 'outgoing'
                      ? 'bg-[var(--canvas)] text-[var(--ink)] font-semibold border border-[var(--line)]'
                      : 'text-[var(--ink-2)] hover:text-[var(--ink)] border border-transparent'
                  }`}
                >
                  Surat Keluar ({stats.outgoingLetters})
                </button>
                <button
                  type="button"
                  onClick={() => setLetterTab('incoming')}
                  className={`px-2.5 py-1 rounded-[4px] text-[11.5px] font-medium transition-colors cursor-pointer ${
                    letterTab === 'incoming'
                      ? 'bg-[var(--canvas)] text-[var(--ink)] font-semibold border border-[var(--line)]'
                      : 'text-[var(--ink-2)] hover:text-[var(--ink)] border border-transparent'
                  }`}
                >
                  Surat Masuk ({stats.incomingLetters})
                </button>
              </div>
              <Link
                to={letterTab === 'outgoing' ? '/admin/outgoing-letters' : '/admin/incoming-letters'}
                className="text-[11.5px] font-medium text-[var(--wa)] hover:underline inline-flex items-center gap-0.5 shrink-0"
              >
                <span>Lihat semua</span>
                <ArrowUpRight className="size-3" />
              </Link>
            </div>

            <div className="overflow-x-auto">
              {letterTab === 'incoming' ? (
                <table className="w-full border-collapse text-[12px] tabular-nums">
                  <thead>
                    <tr className="bg-[var(--rail)]">
                      <th className="h-9 px-3.5 text-left text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)] border-r border-r-[var(--hover)] whitespace-nowrap">
                        No. Agenda
                      </th>
                      <th className="h-9 px-3.5 text-left text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)] border-r border-r-[var(--hover)] whitespace-nowrap">
                        Perihal
                      </th>
                      <th className="h-9 px-3.5 text-left text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)] border-r border-r-[var(--hover)] whitespace-nowrap">
                        Pengirim
                      </th>
                      <th className="h-9 px-3.5 text-left text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)] border-r border-r-[var(--hover)] whitespace-nowrap">
                        Tanggal
                      </th>
                      <th className="h-9 px-3.5 text-left text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)] whitespace-nowrap">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="[&_tr:last-child_td]:border-b-0">
                    {loading ? (
                      <tr>
                        <td colSpan={5} className="h-28 text-center text-[12px] font-mono text-[var(--ink-3)]">
                          Memuat surat masuk...
                        </td>
                      </tr>
                    ) : recentIncoming.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="h-28 text-center text-[12px] text-[var(--ink-3)]">
                          Belum ada surat masuk tercatat.
                        </td>
                      </tr>
                    ) : (
                      recentIncoming.map((item) => (
                        <tr
                          key={item.id}
                          onClick={() => navigate(`/admin/incoming-letters/${item.id}`)}
                          className="even:bg-[var(--subtle)] hover:bg-[var(--hover)] transition-colors cursor-pointer"
                        >
                          <td className="h-[38px] px-3.5 font-mono text-[11.5px] text-[var(--ink-2)] border-b border-[var(--line)] border-r border-r-[var(--hover)] whitespace-nowrap">
                            {item.incoming_number || `#${item.id}`}
                          </td>
                          <td className="h-[38px] px-3.5 border-b border-[var(--line)] border-r border-r-[var(--hover)] max-w-[200px] whitespace-nowrap">
                            <span className="font-medium text-[var(--ink)] truncate block max-w-[200px]" title={item.subject}>
                              {item.subject || '—'}
                            </span>
                          </td>
                          <td className="h-[38px] px-3.5 text-[var(--ink-2)] border-b border-[var(--line)] border-r border-r-[var(--hover)] max-w-[160px] whitespace-nowrap">
                            <span className="truncate block max-w-[160px]" title={item.sender}>
                              {item.sender || '—'}
                            </span>
                          </td>
                          <td className="h-[38px] px-3.5 font-mono text-[11.5px] text-[var(--ink-2)] border-b border-[var(--line)] border-r border-r-[var(--hover)] whitespace-nowrap">
                            {formatDateID(item.received_date)}
                          </td>
                          <td className="h-[38px] px-3.5 border-b border-[var(--line)] whitespace-nowrap">
                            {getLetterStatusPill(item.status)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              ) : (
                <table className="w-full border-collapse text-[12px] tabular-nums">
                  <thead>
                    <tr className="bg-[var(--rail)]">
                      <th className="h-9 px-3.5 text-left text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)] border-r border-r-[var(--hover)] whitespace-nowrap">
                        No. Surat
                      </th>
                      <th className="h-9 px-3.5 text-left text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)] border-r border-r-[var(--hover)] whitespace-nowrap">
                        Perihal
                      </th>
                      <th className="h-9 px-3.5 text-left text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)] border-r border-r-[var(--hover)] whitespace-nowrap">
                        Tanggal
                      </th>
                      <th className="h-9 px-3.5 text-left text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)] whitespace-nowrap">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="[&_tr:last-child_td]:border-b-0">
                    {loading ? (
                      <tr>
                        <td colSpan={4} className="h-28 text-center text-[12px] font-mono text-[var(--ink-3)]">
                          Memuat surat keluar...
                        </td>
                      </tr>
                    ) : recentOutgoing.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="h-28 text-center text-[12px] text-[var(--ink-3)]">
                          Belum ada surat keluar tercatat.
                        </td>
                      </tr>
                    ) : (
                      recentOutgoing.map((item) => (
                        <tr
                          key={item.id}
                          onClick={() => navigate(`/admin/outgoing-letters/${item.id}`)}
                          className="even:bg-[var(--subtle)] hover:bg-[var(--hover)] transition-colors cursor-pointer"
                        >
                          <td className="h-[38px] px-3.5 font-mono text-[11.5px] text-[var(--ink-2)] border-b border-[var(--line)] border-r border-r-[var(--hover)] whitespace-nowrap">
                            {item.letter_number || `#${item.id}`}
                          </td>
                          <td className="h-[38px] px-3.5 border-b border-[var(--line)] border-r border-r-[var(--hover)] max-w-[260px] whitespace-nowrap">
                            <span className="font-medium text-[var(--ink)] truncate block max-w-[260px]" title={item.subject}>
                              {item.subject || '—'}
                            </span>
                          </td>
                          <td className="h-[38px] px-3.5 font-mono text-[11.5px] text-[var(--ink-2)] border-b border-[var(--line)] border-r border-r-[var(--hover)] whitespace-nowrap">
                            {formatDateID(item.letter_date)}
                          </td>
                          <td className="h-[38px] px-3.5 border-b border-[var(--line)] whitespace-nowrap">
                            {getLetterStatusPill(item.status)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          {/* Right Pane: Recent Meetings Feed */}
          <div className="lg:col-span-5 rounded-[6px] border border-[var(--line)] bg-[var(--canvas)] overflow-hidden flex flex-col">
            <div className="h-[42px] px-4 border-b border-[var(--line)] flex items-center justify-between gap-2">
              <span className="text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[var(--ink-2)]">
                Agenda Rapat Terkini
              </span>
              <Link
                to="/admin/meetings"
                className="text-[11.5px] font-medium text-[var(--wa)] hover:underline inline-flex items-center gap-0.5"
              >
                <span>Semua rapat</span>
                <ArrowUpRight className="size-3" />
              </Link>
            </div>

            <div className="divide-y divide-[var(--line)] flex-1">
              {loading ? (
                <div className="h-28 flex items-center justify-center text-[12px] font-mono text-[var(--ink-3)]">
                  Memuat agenda rapat...
                </div>
              ) : recentMeetings.length === 0 ? (
                <div className="h-28 flex items-center justify-center text-[12px] text-[var(--ink-3)]">
                  Belum ada agenda rapat.
                </div>
              ) : (
                recentMeetings.map((m) => {
                  const start = formatTimeHHMM(m.start_time);
                  const end = formatTimeHHMM(m.end_time);
                  const timeStr = start && end ? `${start}–${end}` : start || '';
                  return (
                    <Link
                      key={m.id}
                      to={`/admin/meetings/${m.id}`}
                      className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-[var(--hover)] transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-[12.5px] font-semibold text-[var(--ink)] truncate">
                          {m.title && m.title.trim() !== '-' ? m.title : `Rapat #${m.id}`}
                        </div>
                        <div className="text-[11px] font-mono text-[var(--ink-3)] mt-0.5">
                          {formatDateID(m.meeting_date)}
                          {timeStr ? ` • ${timeStr}` : ''}
                        </div>
                      </div>
                      {getMeetingStatusPill(m.status)}
                    </Link>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
