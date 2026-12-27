import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCircle2, Clock, FileSignature, Mail, ShieldAlert, ArrowRight } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import api from '@/lib/api';

interface InboxItem {
  id: string;
  category: string;
  title: string;
  subtitle: string;
  date: string;
  link: string;
  priority: string;
}

interface UserNotif {
  id: number;
  title: string;
  message?: string | null;
  type: string;
  link?: string | null;
  is_read: boolean;
  created_at: string;
}

export function NotificationBell({ module }: { module: 'hr' | 'admin' }) {
  const navigate = useNavigate();
  const [totalPending, setTotalPending] = useState(0);
  const [unreadNotifs, setUnreadNotifs] = useState(0);
  const [items, setItems] = useState<InboxItem[]>([]);
  const [notifs, setNotifs] = useState<UserNotif[]>([]);

  const fetchInbox = async () => {
    try {
      const res = await api.get('/approvals/inbox', {
        headers: { 'X-Silent-Error': '1' },
      });
      setTotalPending(res.data?.total_pending || 0);
      setUnreadNotifs(res.data?.unread_notifications || 0);
      setItems((res.data?.items || []).slice(0, 6));
      setNotifs((res.data?.notifications || []).slice(0, 5));
    } catch {
      // silent
    }
  };

  useEffect(() => {
    fetchInbox();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchInbox();
      }
    }, 15000);
    const onFocus = () => fetchInbox();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') fetchInbox();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const badgeCount = totalPending + unreadNotifs;

  const getIcon = (cat: string) => {
    switch (cat) {
      case 'outgoing_letter':
        return <FileSignature className="size-3.5 text-[var(--wa)] shrink-0" />;
      case 'disposition':
        return <Mail className="size-3.5 text-[var(--staff-ink)] shrink-0" />;
      case 'credential':
        return <ShieldAlert className="size-3.5 text-[var(--danger)] shrink-0" />;
      default:
        return <Clock className="size-3.5 text-[var(--warn-ink)] shrink-0" />;
    }
  };

  return (
    <DropdownMenu onOpenChange={(open) => { if (open) fetchInbox(); }}>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            className="relative size-8 rounded-[5px] border border-[var(--line-strong)] bg-[var(--canvas)] text-[var(--ink-2)] hover:bg-[var(--subtle)] hover:text-[var(--ink)] flex items-center justify-center transition-colors shadow-none cursor-pointer"
            title="Notifikasi & Pusat Persetujuan"
          >
            <Bell className="size-3.5" />
            {badgeCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[var(--danger)] text-white text-[9.5px] font-mono font-bold flex items-center justify-center">
                {badgeCount > 99 ? '99+' : badgeCount}
              </span>
            )}
          </button>
        }
      />
      <DropdownMenuContent
        align="end"
        sideOffset={6}
        className="w-80 sm:w-96 p-0 rounded-[7px] border border-[var(--line-strong)] bg-[var(--canvas)] shadow-[0_12px_28px_rgba(24,23,21,0.14)] overflow-hidden"
      >
        <div className="px-3.5 py-2.5 border-b border-[var(--line)] bg-[var(--rail)] flex items-center justify-between">
          <span className="text-[12px] font-bold text-[var(--ink)]">
            Pusat Persetujuan &amp; Notifikasi
          </span>
          <span className="text-[10.5px] font-mono px-1.5 py-0.5 rounded-[4px] bg-[var(--canvas)] border border-[var(--line)] text-[var(--ink-2)]">
            {badgeCount} baru
          </span>
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-[var(--line)]">
          {items.length === 0 && notifs.length === 0 ? (
            <div className="py-8 px-4 text-center text-[var(--ink-3)] space-y-1.5">
              <CheckCircle2 className="size-6 mx-auto text-[var(--wa)] opacity-70" />
              <p className="text-[12px] font-medium text-[var(--ink)]">Semua beres!</p>
              <p className="text-[11px]">Tidak ada persetujuan atau notifikasi tertunda.</p>
            </div>
          ) : (
            <>
              {notifs.map((n) => (
                <button
                  key={`notif-${n.id}`}
                  type="button"
                  onClick={async () => {
                    if (!n.is_read) {
                      try {
                        await api.post(`/notifications/${n.id}/read`);
                      } catch {
                        // silent
                      }
                      fetchInbox();
                    }
                    if (n.link) navigate(n.link);
                  }}
                  className={`w-full text-left px-3.5 py-2.5 hover:bg-[var(--hover)] transition-colors flex items-start gap-2.5 cursor-pointer ${
                    !n.is_read ? 'bg-[var(--wa-tint)]/35' : ''
                  }`}
                >
                  <span
                    className={`size-2 rounded-full mt-1.5 shrink-0 ${
                      !n.is_read ? 'bg-[var(--wa)]' : 'bg-[var(--line-strong)]'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[12px] font-semibold text-[var(--ink)] truncate">{n.title}</div>
                    {n.message && (
                      <div className="text-[11px] text-[var(--ink-3)] truncate mt-0.5">{n.message}</div>
                    )}
                  </div>
                </button>
              ))}
              {items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.link)}
                  className="w-full text-left px-3.5 py-2.5 hover:bg-[var(--hover)] transition-colors flex items-start gap-2.5 cursor-pointer"
                >
                  <div className="mt-0.5">{getIcon(item.category)}</div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[12px] font-semibold text-[var(--ink)] truncate">{item.title}</div>
                    <div className="text-[11px] text-[var(--ink-3)] truncate mt-0.5">{item.subtitle}</div>
                  </div>
                  <span className="text-[10px] font-mono text-[var(--ink-3)] shrink-0 mt-0.5">{item.date}</span>
                </button>
              ))}
            </>
          )}
        </div>

        <div className="px-3.5 py-2 border-t border-[var(--line)] bg-[var(--subtle)]">
          <button
            type="button"
            onClick={() => navigate('/approvals', { state: { module } })}
            className="w-full text-[11.5px] font-semibold text-[var(--wa)] hover:underline flex items-center justify-center gap-1 cursor-pointer"
          >
            <span>Buka Approval Center Lengkap</span>
            <ArrowRight className="size-3.5" />
          </button>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
