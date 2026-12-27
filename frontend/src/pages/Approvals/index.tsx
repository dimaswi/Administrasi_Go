import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import AdminLayout from '@/layouts/admin-layout';
import HrLayout from '@/layouts/hr-layout';
import {
  Bell,
  CheckCircle2,
  Clock,
  FileSignature,
  Mail,
  ShieldAlert,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import api from '@/lib/api';

interface InboxItem {
  id: string;
  category: string;
  title: string;
  subtitle: string;
  status: string;
  date: string;
  link: string;
  priority: string;
}

const CATEGORY_LABELS: Record<string, string> = {
  all: 'Semua',
  leave: 'Cuti & Izin',
  shift_exchange: 'Tukar Shift',
  overtime: 'Lembur',
  attendance_correction: 'Koreksi Absensi',
  outgoing_letter: 'TTD Surat',
  disposition: 'Disposisi',
  credential: 'STR / SIP Habis',
};

export default function ApprovalCenterPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const activeModule =
    (location.state as { module?: string } | null)?.module ||
    sessionStorage.getItem('active_module') ||
    'hr';
  const Layout = activeModule === 'admin' ? AdminLayout : HrLayout;

  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<InboxItem[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [activeCategory, setActiveCategory] = useState<string>('all');

  const fetchInbox = async () => {
    setLoading(true);
    try {
      const res = await api.get('/approvals/inbox');
      setItems(res.data?.items || []);
      setCounts(res.data?.counts || {});
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInbox();
  }, []);

  const filtered =
    activeCategory === 'all'
      ? items
      : items.filter((item) => item.category === activeCategory);

  const getIcon = (cat: string) => {
    switch (cat) {
      case 'outgoing_letter':
        return <FileSignature className="size-4 text-[var(--wa)] shrink-0" />;
      case 'disposition':
        return <Mail className="size-4 text-[var(--staff-ink)] shrink-0" />;
      case 'credential':
        return <ShieldAlert className="size-4 text-[var(--danger)] shrink-0" />;
      default:
        return <Clock className="size-4 text-[var(--warn-ink)] shrink-0" />;
    }
  };

  return (
    <Layout>
      <div className="w-full rounded-[6px] border border-[var(--line)] bg-[var(--canvas)] overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 border-b border-[var(--line)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="size-8 rounded-[6px] bg-[var(--wa-tint)] text-[var(--wa)] border border-[var(--wa)]/15 flex items-center justify-center shrink-0">
              <Bell className="size-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-[14px] font-bold tracking-[-0.015em] text-[var(--ink)]">
                  Pusat Persetujuan &amp; Notifikasi
                </h1>
                <span className="px-1.5 py-0.5 rounded-[4px] border border-[var(--line)] bg-[var(--rail)] font-mono text-[10.5px] text-[var(--ink-2)]">
                  {items.length} Tertunda
                </span>
              </div>
              <p className="text-[11.5px] text-[var(--ink-3)]">
                Seluruh pengajuan cuti, lembur, koreksi absensi, disposisi, tanda tangan surat, dan pengingat STR/SIP dalam satu tempat.
              </p>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={fetchInbox}
            disabled={loading}
            className="h-8 rounded-[5px] text-[12px] gap-1.5 self-start sm:self-auto"
          >
            <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
            Muat Ulang
          </Button>
        </div>

        {/* Category Tabs */}
        <div className="px-4 border-b border-[var(--line)] bg-[var(--rail)] flex items-stretch gap-1 overflow-x-auto no-scrollbar h-11">
          {Object.entries(CATEGORY_LABELS).map(([key, label]) => {
            const count = key === 'all' ? items.length : counts[key] || 0;
            const isActive = activeCategory === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setActiveCategory(key)}
                className={`h-full px-3 inline-flex items-center gap-1.5 text-[11.5px] border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'border-[var(--wa)] text-[var(--ink)] font-semibold bg-[var(--canvas)]'
                    : 'border-transparent text-[var(--ink-3)] hover:text-[var(--ink)] font-medium'
                }`}
              >
                <span>{label}</span>
                {count > 0 && (
                  <span className="px-1.5 py-0.2 rounded-[4px] bg-[var(--subtle)] border border-[var(--line)] font-mono text-[10px] text-[var(--ink-2)]">
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* List */}
        {loading ? (
          <div className="py-16 text-center text-xs font-mono text-[var(--ink-3)]">
            Memuat daftar persetujuan...
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center text-[var(--ink-3)] space-y-1.5">
            <CheckCircle2 className="size-8 mx-auto text-[var(--wa)] opacity-60" />
            <p className="text-[13px] font-semibold text-[var(--ink)]">Tidak ada item tertunda</p>
            <p className="text-[11.5px]">Semua tugas persetujuan pada kategori ini sudah selesai diproses.</p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--line)]">
            {filtered.map((item) => (
              <div
                key={item.id}
                onClick={() => navigate(item.link)}
                className="px-4 py-3 hover:bg-[var(--hover)] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 cursor-pointer"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="mt-0.5 size-8 rounded-[6px] bg-[var(--subtle)] border border-[var(--line)] flex items-center justify-center shrink-0">
                    {getIcon(item.category)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[13px] font-semibold text-[var(--ink)]">
                        {item.title}
                      </span>
                      <Badge
                        variant="outline"
                        className={
                          item.priority === 'urgent'
                            ? 'bg-[var(--danger)]/10 text-[var(--danger)] border-[var(--danger)]/25'
                            : item.priority === 'high'
                            ? 'bg-[var(--warn-tint)] text-[var(--warn-ink)] border-[var(--warn-ink)]/25'
                            : 'bg-[var(--rail)] text-[var(--ink-2)] border-[var(--line)]'
                        }
                      >
                        {CATEGORY_LABELS[item.category] || item.category}
                      </Badge>
                    </div>
                    <p className="text-[11.5px] text-[var(--ink-3)] mt-0.5">{item.subtitle}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 self-end sm:self-center shrink-0">
                  <span className="text-[11px] font-mono text-[var(--ink-3)]">{item.date}</span>
                  <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[var(--wa)]">
                    Tinjau <ArrowRight className="size-3.5" />
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
