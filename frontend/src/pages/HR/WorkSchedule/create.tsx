import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import HrLayout from '@/layouts/hr-layout';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CalendarClock } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { FormCard, FormSection } from '@/components/ui/form-card';
import api from '@/lib/api';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

export default function WorkScheduleCreate() {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [alertMessage, setAlertMessage] = useState<string | null>(null);
    const [formData, setFormData] = useState({
        code: '', name: '', description: '',
        clock_in_time: '08:00', clock_out_time: '16:00',
        late_tolerance: 15, early_leave_tolerance: 0,
        is_flexible: false, is_special: false, is_active: true
    });

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const { name, value, type } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: type === 'number' ? parseInt(value) || 0 : value
        }));
    };

    const handleCheckedChange = (name: string, checked: boolean) => {
        setFormData(prev => ({ ...prev, [name]: checked }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        try {
            await api.post('/work-schedules', formData);
            navigate('/hr/work-schedules');
        } catch (error) {
            console.error(error);
            setAlertMessage('Gagal menyimpan shift.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <HrLayout>
            <FormCard
                title="Tambah Shift Baru"
                subtitle="Buat konfigurasi master data jam kerja dan shift karyawan"
                icon={CalendarClock}
                onBack={() => navigate('/hr/work-schedules')}
                onSubmit={handleSubmit}
                loading={loading}
                submitText="Simpan Shift"
                onCancel={() => navigate('/hr/work-schedules')}
            >
                <FormSection
                    title="Identitas & Jam Operasional Shift"
                    description="Tentukan nama shift, jam masuk, jam pulang, serta batas toleransi keterlambatan"
                >
                    <div className="space-y-1.5">
                        <Label htmlFor="name">
                            Nama Shift <span className="text-[var(--danger)]">*</span>
                        </Label>
                        <Input
                            id="name"
                            name="name"
                            value={formData.name}
                            onChange={handleChange}
                            required
                            placeholder="Shift Pagi"
                            className="h-9 text-sm"
                        />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="clock_in_time">
                                Jam Masuk <span className="text-[var(--danger)]">*</span>
                            </Label>
                            <Input
                                id="clock_in_time"
                                name="clock_in_time"
                                type="text"
                                pattern="^([0-1]?[0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$"
                                placeholder="08:00"
                                value={formData.clock_in_time}
                                onChange={handleChange}
                                required
                                className="h-9 text-sm font-mono"
                            />
                            <p className="text-[11px] text-[var(--ink-3)] font-mono">Format: HH:mm</p>
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="clock_out_time">
                                Jam Pulang <span className="text-[var(--danger)]">*</span>
                            </Label>
                            <Input
                                id="clock_out_time"
                                name="clock_out_time"
                                type="text"
                                pattern="^([0-1]?[0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$"
                                placeholder="16:00"
                                value={formData.clock_out_time}
                                onChange={handleChange}
                                required
                                className="h-9 text-sm font-mono"
                            />
                            <p className="text-[11px] text-[var(--ink-3)] font-mono">Format: HH:mm</p>
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="late_tolerance">Toleransi Terlambat (Menit)</Label>
                            <Input
                                id="late_tolerance"
                                name="late_tolerance"
                                type="number"
                                value={formData.late_tolerance}
                                onChange={handleChange}
                                required
                                className="h-9 text-sm font-mono"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="early_leave_tolerance">Toleransi Pulang Cepat</Label>
                            <Input
                                id="early_leave_tolerance"
                                name="early_leave_tolerance"
                                type="number"
                                value={formData.early_leave_tolerance}
                                onChange={handleChange}
                                required
                                className="h-9 text-sm font-mono"
                            />
                        </div>
                    </div>
                </FormSection>

                <FormSection
                    title="Keterangan & Pengaturan Shift"
                    description="Tambahkan catatan operasional serta status fleksibilitas dan keaktifan shift"
                >
                    <div className="space-y-1.5">
                        <Label htmlFor="description">Keterangan Shift</Label>
                        <Textarea
                            id="description"
                            name="description"
                            value={formData.description}
                            onChange={handleChange}
                            rows={3}
                            placeholder="Keterangan tambahan mengenai shift ini..."
                            className="text-sm"
                        />
                    </div>

                    <div className="rounded-[6px] border border-[var(--line)] p-4 bg-[var(--subtle)] space-y-3">
                        <span className="text-xs font-semibold text-[var(--ink)] block">
                            Opsi &amp; Status Shift
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <label className="flex items-center space-x-2.5 cursor-pointer">
                                <Checkbox
                                    id="is_special"
                                    checked={formData.is_special}
                                    onCheckedChange={(c) => handleCheckedChange('is_special', c as boolean)}
                                />
                                <span className="text-xs text-[var(--ink-2)] font-medium">Special Shift</span>
                            </label>
                            <label className="flex items-center space-x-2.5 cursor-pointer">
                                <Checkbox
                                    id="is_flexible"
                                    checked={formData.is_flexible}
                                    onCheckedChange={(c) => handleCheckedChange('is_flexible', c as boolean)}
                                    className="rounded-none"
                                />
                                <span className="text-xs text-neutral-700 dark:text-neutral-300 font-medium">Shift Fleksibel</span>
                            </label>
                            <label className="flex items-center space-x-2.5 cursor-pointer">
                                <Checkbox
                                    id="is_active"
                                    checked={formData.is_active}
                                    onCheckedChange={(c) => handleCheckedChange('is_active', c as boolean)}
                                    className="rounded-none"
                                />
                                <span className="text-xs text-neutral-700 dark:text-neutral-300 font-medium">Shift Aktif</span>
                            </label>
                        </div>
                    </div>
                </FormSection>
            </FormCard>

            <ConfirmDialog
                open={alertMessage !== null}
                onOpenChange={(open) => { if (!open) setAlertMessage(null); }}
                title="Pemberitahuan"
                description={alertMessage || ''}
                hideCancel
            />
        </HrLayout>
    );
}
