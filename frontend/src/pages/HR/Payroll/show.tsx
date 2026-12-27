import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import HrLayout from '@/layouts/hr-layout';
import { DetailCard, FormSection } from '@/components/ui/form-card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Wallet, Edit, Printer } from 'lucide-react';
import api from '@/lib/api';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';

const formatIDR = (n: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n || 0);

export default function PayrollItemShow() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { hasPermission, isAdmin } = useAuth();
  const canEdit = isAdmin || hasPermission('payroll.edit');
  const [item, setItem] = useState<any>(null);
  const [columns, setColumns] = useState<{ id: number; code: string; name: string; kind: 'earning' | 'deduction' }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.get(`/payroll/items/${id}`), api.get('/payroll/columns')])
      .then(([itemRes, colRes]) => {
        setItem(itemRes.data);
        setColumns(Array.isArray(colRes.data?.data) ? colRes.data.data : []);
      })
      .catch(() => {
        toast.error('Slip gaji tidak ditemukan');
        navigate('/hr/payroll');
      })
      .finally(() => setLoading(false));
  }, [id, navigate]);

  const handlePrint = () => {
    if (!item) return;
    window.print();
  };

  if (loading || !item) {
    return (
      <HrLayout>
        <div className="p-8 text-center text-xs font-mono text-[var(--ink-3)]">Memuat detail slip gaji...</div>
      </HrLayout>
    );
  }

  const customComponents: Record<string, number> = item.custom_components || {};
  const customEarnings = columns.filter((c) => c.kind === 'earning');
  const customDeductions = columns.filter((c) => c.kind === 'deduction');
  const totalCustomEarn = customEarnings.reduce((s, c) => s + (Number(customComponents[c.code]) || 0), 0);
  const totalCustomDed = customDeductions.reduce((s, c) => s + (Number(customComponents[c.code]) || 0), 0);
  const totalIncome = item.base_salary + item.allowance + item.overtime_pay + item.bonus + totalCustomEarn;
  const totalDed = item.late_deduction + item.bpjs_deduction + item.other_deduction + totalCustomDed;

  return (
    <HrLayout>
      <DetailCard
        title={`Slip Gaji — ${item.employee_name}`}
        subtitle={`${item.period_name} • NIP ${item.nip || '-'} • ${item.position || '-'}`}
        icon={Wallet}
        onBack={() => navigate('/hr/payroll')}
        badges={
          <Badge variant="outline" className="font-mono uppercase bg-[var(--wa-tint)] text-[var(--wa)] border-[var(--wa)]/25">
            {item.period_status}
          </Badge>
        }
        actions={
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" className="h-8 rounded-[5px] text-xs gap-1.5" onClick={handlePrint}>
              <Printer className="size-3.5" /> Cetak PDF
            </Button>
            {canEdit && (
              <Button size="sm" className="h-8 rounded-[5px] bg-[var(--wa)] hover:bg-[var(--wa-hover)] text-white text-xs font-semibold gap-1.5" onClick={() => navigate(`/hr/payroll/items/${id}/edit`)}>
                <Edit className="size-3.5" /> Edit Komponen
              </Button>
            )}
          </div>
        }
      >
        <FormSection
          title="Ringkasan Kehadiran Periode"
          description="Data otomatis dari modul presensi, lembur disetujui, dan cuti"
        >
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
            <div>
              <div className="text-[11px] text-[var(--ink-3)]">Total Hadir</div>
              <div className="font-mono font-bold text-[15px] text-[var(--ink)] mt-0.5">{item.present_days} hari</div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--ink-3)]">Keterlambatan</div>
              <div className="font-mono font-bold text-[15px] text-[var(--warn-ink)] mt-0.5">{item.late_count} kali</div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--ink-3)]">Lembur Disetujui</div>
              <div className="font-mono font-bold text-[15px] text-[var(--ink)] mt-0.5">{item.overtime_hours} jam</div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--ink-3)]">Cuti Disetujui</div>
              <div className="font-mono font-bold text-[15px] text-[var(--ink)] mt-0.5">{item.leave_days} hari</div>
            </div>
          </div>
        </FormSection>

        <FormSection
          title="Rincian Penerimaan & Potongan"
          description="Perhitungan gaji bersih (Take Home Pay) yang diterima pegawai"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
            <div className="space-y-2">
              <div className="font-semibold text-[var(--ink)] pb-1 border-b border-[var(--line)]">Penerimaan</div>
              <div className="flex justify-between"><span>Gaji Pokok</span><span className="font-mono">{formatIDR(item.base_salary)}</span></div>
              <div className="flex justify-between"><span>Tunjangan</span><span className="font-mono">{formatIDR(item.allowance)}</span></div>
              <div className="flex justify-between"><span>Upah Lembur</span><span className="font-mono">{formatIDR(item.overtime_pay)}</span></div>
              <div className="flex justify-between"><span>Bonus / Insentif</span><span className="font-mono">{formatIDR(item.bonus)}</span></div>
              {customEarnings.map((col) => (
                <div key={col.code} className="flex justify-between">
                  <span>{col.name}</span>
                  <span className="font-mono">{formatIDR(Number(customComponents[col.code]) || 0)}</span>
                </div>
              ))}
              <div className="flex justify-between pt-2 border-t border-[var(--line)] font-bold">
                <span>Total Penerimaan</span><span className="font-mono">{formatIDR(totalIncome)}</span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="font-semibold text-[var(--ink)] pb-1 border-b border-[var(--line)]">Potongan</div>
              <div className="flex justify-between"><span>Potongan Keterlambatan</span><span className="font-mono text-[var(--danger)]">-{formatIDR(item.late_deduction)}</span></div>
              <div className="flex justify-between"><span>Potongan BPJS</span><span className="font-mono text-[var(--danger)]">-{formatIDR(item.bpjs_deduction)}</span></div>
              <div className="flex justify-between"><span>Potongan Lainnya</span><span className="font-mono text-[var(--danger)]">-{formatIDR(item.other_deduction)}</span></div>
              {customDeductions.map((col) => (
                <div key={col.code} className="flex justify-between">
                  <span>{col.name}</span>
                  <span className="font-mono text-[var(--danger)]">-{formatIDR(Number(customComponents[col.code]) || 0)}</span>
                </div>
              ))}
              <div className="flex justify-between pt-2 border-t border-[var(--line)] font-bold text-[var(--danger)]">
                <span>Total Potongan</span><span className="font-mono">-{formatIDR(totalDed)}</span>
              </div>
            </div>
          </div>

          <div className="mt-4 p-4 rounded-[6px] bg-[var(--wa-tint)] border border-[var(--wa)]/25 flex items-center justify-between">
            <span className="text-[13px] font-bold text-[var(--wa)]">GAJI BERSIH (TAKE HOME PAY)</span>
            <span className="text-[18px] font-bold font-mono text-[var(--wa)] tabular-nums">{formatIDR(item.net_salary)}</span>
          </div>
        </FormSection>
      </DetailCard>
    </HrLayout>
  );
}
