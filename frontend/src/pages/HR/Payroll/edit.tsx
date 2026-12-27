import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import HrLayout from '@/layouts/hr-layout';
import { FormCard, FormSection } from '@/components/ui/form-card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Wallet } from 'lucide-react';
import api from '@/lib/api';
import { toast } from 'sonner';

export default function PayrollItemEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [item, setItem] = useState<any>(null);

  useEffect(() => {
    api.get(`/payroll/items/${id}`)
      .then((res) => setItem(res.data))
      .catch(() => {
        toast.error('Slip gaji tidak ditemukan');
        navigate('/hr/payroll');
      })
      .finally(() => setLoading(false));
  }, [id, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!item) return;
    setSaving(true);
    try {
      await api.put(`/payroll/items/${id}`, {
        base_salary: Number(item.base_salary) || 0,
        allowance: Number(item.allowance) || 0,
        overtime_pay: Number(item.overtime_pay) || 0,
        bonus: Number(item.bonus) || 0,
        late_deduction: Number(item.late_deduction) || 0,
        bpjs_deduction: Number(item.bpjs_deduction) || 0,
        other_deduction: Number(item.other_deduction) || 0,
        notes: item.notes || '',
      });
      toast.success('Komponen slip gaji berhasil diperbarui');
      navigate(`/hr/payroll/items/${id}`);
    } catch {
      toast.error('Gagal menyimpan slip gaji');
    } finally {
      setSaving(false);
    }
  };

  return (
    <HrLayout>
      <FormCard
        title={`Edit Slip Gaji: ${item?.employee_name || ''}`}
        subtitle={`${item?.period_name || ''} • Sesuaikan komponen penerimaan dan potongan`}
        icon={Wallet}
        onBack={() => navigate(`/hr/payroll/items/${id}`)}
        onSubmit={handleSubmit}
        loading={saving || loading}
        submitText="Simpan Perubahan"
        onCancel={() => navigate(`/hr/payroll/items/${id}`)}
      >
        {item && (
          <>
            <FormSection
              title="Komponen Penerimaan"
              description="Sesuaikan gaji pokok, tunjangan tetap, upah lembur, serta bonus / insentif"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Gaji Pokok (Rp)</Label>
                  <Input type="number" value={item.base_salary} onChange={(e) => setItem({ ...item, base_salary: Number(e.target.value) })} className="h-9 font-mono" />
                </div>
                <div className="space-y-1.5">
                  <Label>Tunjangan (Rp)</Label>
                  <Input type="number" value={item.allowance} onChange={(e) => setItem({ ...item, allowance: Number(e.target.value) })} className="h-9 font-mono" />
                </div>
                <div className="space-y-1.5">
                  <Label>Upah Lembur (Rp)</Label>
                  <Input type="number" value={item.overtime_pay} onChange={(e) => setItem({ ...item, overtime_pay: Number(e.target.value) })} className="h-9 font-mono" />
                </div>
                <div className="space-y-1.5">
                  <Label>Bonus / Insentif (Rp)</Label>
                  <Input type="number" value={item.bonus} onChange={(e) => setItem({ ...item, bonus: Number(e.target.value) })} className="h-9 font-mono" />
                </div>
              </div>
            </FormSection>

            <FormSection
              title="Komponen Potongan & Catatan"
              description="Sesuaikan potongan keterlambatan, iuran BPJS, potongan lainnya, dan catatan slip"
            >
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label>Potongan Terlambat (Rp)</Label>
                  <Input type="number" value={item.late_deduction} onChange={(e) => setItem({ ...item, late_deduction: Number(e.target.value) })} className="h-9 font-mono" />
                </div>
                <div className="space-y-1.5">
                  <Label>Potongan BPJS (Rp)</Label>
                  <Input type="number" value={item.bpjs_deduction} onChange={(e) => setItem({ ...item, bpjs_deduction: Number(e.target.value) })} className="h-9 font-mono" />
                </div>
                <div className="space-y-1.5">
                  <Label>Potongan Lainnya (Rp)</Label>
                  <Input type="number" value={item.other_deduction} onChange={(e) => setItem({ ...item, other_deduction: Number(e.target.value) })} className="h-9 font-mono" />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Catatan Slip Gaji</Label>
                <Textarea rows={2} value={item.notes || ''} onChange={(e) => setItem({ ...item, notes: e.target.value })} />
              </div>
            </FormSection>
          </>
        )}
      </FormCard>
    </HrLayout>
  );
}
