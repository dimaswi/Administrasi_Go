import React, { useEffect, useState } from 'react';
import HrLayout from '@/layouts/hr-layout';
import { IndexPage } from '@/components/ui/index-page';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { CalendarCheck2, Edit, RefreshCw } from 'lucide-react';
import { SearchableSelect } from '@/components/SearchableSelect';
import api from '@/lib/api';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';

interface LeaveBalance {
  id: number;
  employee_id: number;
  employee_name: string;
  nip: string;
  leave_type_id: number;
  leave_type_name: string;
  leave_type_code: string;
  year: number;
  quota: number;
  carry_over: number;
  used: number;
  pending: number;
  remaining: number;
}

export default function LeaveBalanceIndex() {
  const { hasPermission, isAdmin } = useAuth();
  const canEdit = isAdmin || hasPermission('leave_balance.edit');
  const currentYear = new Date().getFullYear();

  const [year, setYear] = useState<string>(String(currentYear));
  const [search, setSearch] = useState('');
  const [data, setData] = useState<LeaveBalance[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);

  const [editItem, setEditItem] = useState<LeaveBalance | null>(null);
  const [quotaVal, setQuotaVal] = useState('12');
  const [carryOverVal, setCarryOverVal] = useState('0');
  const [saving, setSaving] = useState(false);

  const fetchBalances = async (targetYear = year, targetSearch = search) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ year: targetYear });
      if (targetSearch) params.set('search', targetSearch);
      const res = await api.get(`/leave-balances?${params.toString()}`);
      setData(res.data?.data || []);
    } catch {
      toast.error('Gagal memuat saldo cuti');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBalances();
  }, [year]);

  const handleSyncYear = async () => {
    try {
      await api.post('/leave-balances/reset-year', { year: parseInt(year) });
      toast.success(`Kuota cuti tahun ${year} berhasil disinkronkan`);
      fetchBalances();
    } catch {
      toast.error('Gagal sinkronisasi kuota tahunan');
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editItem) return;
    setSaving(true);
    try {
      await api.put(`/leave-balances/${editItem.id}`, {
        quota: parseInt(quotaVal) || 0,
        carry_over: parseInt(carryOverVal) || 0,
      });
      toast.success('Kuota cuti berhasil diperbarui');
      setEditItem(null);
      fetchBalances();
    } catch {
      toast.error('Gagal menyimpan perubahan kuota');
    } finally {
      setSaving(false);
    }
  };

  const lastPage = Math.max(1, Math.ceil(data.length / perPage));
  const safePage = Math.min(page, lastPage);
  const paginatedData = data.slice((safePage - 1) * perPage, safePage * perPage);

  const columns = [
    {
      key: 'employee_name',
      label: 'Pegawai',
      render: (r: LeaveBalance) => (
        <span className="font-semibold text-[var(--ink)] whitespace-nowrap">{r.employee_name}</span>
      ),
    },
    {
      key: 'nip',
      label: 'NIP',
      render: (r: LeaveBalance) => <span className="font-mono text-[var(--ink-2)]">{r.nip || '-'}</span>,
    },
    {
      key: 'leave_type_name',
      label: 'Jenis Cuti',
      render: (r: LeaveBalance) => (
        <Badge variant="outline" className="bg-[var(--rail)] text-[var(--ink-2)] border-[var(--line)]">
          {r.leave_type_name}
        </Badge>
      ),
    },
    {
      key: 'quota',
      label: 'Kuota',
      className: 'text-center',
      render: (r: LeaveBalance) => <span className="font-mono font-semibold">{r.quota} hr</span>,
    },
    {
      key: 'carry_over',
      label: 'Carry Over',
      className: 'text-center',
      render: (r: LeaveBalance) => <span className="font-mono text-[var(--ink-2)]">{r.carry_over} hr</span>,
    },
    {
      key: 'used',
      label: 'Terpakai',
      className: 'text-center',
      render: (r: LeaveBalance) => <span className="font-mono text-[var(--ink-2)]">{r.used} hr</span>,
    },
    {
      key: 'pending',
      label: 'Pending',
      className: 'text-center',
      render: (r: LeaveBalance) => (
        <span className={`font-mono ${r.pending > 0 ? 'text-[var(--warn-ink)] font-semibold' : 'text-[var(--ink-3)]'}`}>
          {r.pending} hr
        </span>
      ),
    },
    {
      key: 'remaining',
      label: 'Sisa Saldo',
      className: 'text-center',
      render: (r: LeaveBalance) => (
        <Badge
          variant="outline"
          className={
            r.remaining <= 0
              ? 'bg-[var(--danger)]/10 text-[var(--danger)] border-[var(--danger)]/25 font-mono'
              : 'bg-[var(--wa-tint)] text-[var(--wa)] border-[var(--wa)]/25 font-mono'
          }
        >
          {r.remaining} hari
        </Badge>
      ),
    },
    ...(canEdit
      ? [
          {
            key: 'actions',
            label: 'Aksi',
            sortable: false,
            className: 'text-right w-20',
            render: (r: LeaveBalance) => (
              <Button
                variant="outline"
                size="icon"
                className="size-7 rounded-[5px]"
                title="Sesuaikan Kuota"
                onClick={() => {
                  setEditItem(r);
                  setQuotaVal(String(r.quota));
                  setCarryOverVal(String(r.carry_over));
                }}
              >
                <Edit className="size-3.5" />
              </Button>
            ),
          },
        ]
      : []),
  ];

  return (
    <HrLayout>
      <IndexPage
        title="Saldo Cuti Tahunan"
        description="Pantau kuota cuti, carry-over, pengajuan pending, dan sisa saldo cuti setiap pegawai"
        data={paginatedData}
        columns={columns}
        pagination={{
          current_page: safePage,
          last_page: lastPage,
          per_page: perPage,
          total: data.length,
        }}
        onPageChange={setPage}
        onPerPageChange={(pp) => {
          setPerPage(pp);
          setPage(1);
        }}
        isLoading={loading}
        emptyIcon={CalendarCheck2}
        emptyMessage="Belum ada data saldo cuti"
        searchValue={search}
        searchPlaceholder="Cari nama pegawai atau NIP..."
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        onFilterSubmit={() => fetchBalances(year, search)}
        headerExtra={
          <SearchableSelect
            value={year}
            onValueChange={(v) => {
              if (v) {
                setYear(v);
                setPage(1);
              }
            }}
            options={[currentYear - 1, currentYear, currentYear + 1].map((y) => ({
              value: String(y),
              label: `Tahun ${y}`,
            }))}
            placeholder="Pilih Tahun..."
            className="h-8 w-32 text-[12px] font-mono"
          />
        }
        actions={
          canEdit
            ? [
                {
                  label: 'Sinkron Kuota',
                  icon: RefreshCw,
                  onClick: handleSyncYear,
                },
              ]
            : undefined
        }
      />

      <Dialog open={!!editItem} onOpenChange={(o) => !o && setEditItem(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              <CalendarCheck2 className="size-4" /> Sesuaikan Kuota Cuti
            </DialogTitle>
            <DialogDescription>
              {editItem?.employee_name} — {editItem?.leave_type_name} ({editItem?.year})
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <Label>Kuota Tahunan (Hari)</Label>
                <Input
                  type="number"
                  min={0}
                  value={quotaVal}
                  onChange={(e) => setQuotaVal(e.target.value)}
                  className="h-9 font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Carry Over Tahun Lalu</Label>
                <Input
                  type="number"
                  min={0}
                  value={carryOverVal}
                  onChange={(e) => setCarryOverVal(e.target.value)}
                  className="h-9 font-mono"
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditItem(null)}>
                Batal
              </Button>
              <Button type="submit" disabled={saving} className="bg-[var(--wa)] hover:bg-[var(--wa-hover)] text-white font-semibold">
                {saving ? 'Menyimpan...' : 'Simpan Kuota'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </HrLayout>
  );
}
