import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminLayout from '@/layouts/admin-layout';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { DoorOpen } from 'lucide-react';
import { FormCard, FormSection } from '@/components/ui/form-card';
import api from '@/lib/api';

export default function RoomCreate() {
    const navigate = useNavigate();
    const [submitting, setSubmitting] = useState(false);
    
    const [formData, setFormData] = useState({
        code: '',
        name: '',
        building: '',
        floor: '',
        capacity: '',
        facilities: '',
        description: '',
        is_active: true
    });

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSwitchChange = (checked: boolean) => {
        setFormData(prev => ({ ...prev, is_active: checked }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            const payload = {
                ...formData,
                capacity: formData.capacity ? parseInt(formData.capacity) : null,
            };
            await api.post('/rooms', payload);
            navigate('/admin/rooms');
        } catch (error) {
            console.error(error);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <AdminLayout>
            <FormCard
                title="Tambah Ruangan Baru"
                subtitle="Daftarkan ruangan pertemuan atau fasilitas gedung baru"
                icon={DoorOpen}
                onBack={() => navigate('/admin/rooms')}
                onSubmit={handleSubmit}
                loading={submitting}
                submitText="Simpan Ruangan"
                onCancel={() => navigate('/admin/rooms')}
            >
                <FormSection
                    title="Identitas & Lokasi Ruangan"
                    description="Tentukan nama ruangan, lokasi gedung, lantai, dan kapasitas maksimal peserta"
                >
                    <div className="space-y-1.5">
                        <Label htmlFor="name">
                            Nama Ruangan <span className="text-[var(--danger)]">*</span>
                        </Label>
                        <Input 
                            id="name" 
                            name="name" 
                            required 
                            value={formData.name} 
                            onChange={handleChange} 
                            placeholder="Contoh: Ruang Rapat Utama"
                            className="h-9 text-sm"
                        />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="building">Gedung / Lokasi</Label>
                            <Input 
                                id="building" 
                                name="building" 
                                value={formData.building} 
                                onChange={handleChange} 
                                placeholder="Contoh: Gedung A"
                                className="h-9 text-sm"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="floor">Lantai</Label>
                            <Input 
                                id="floor" 
                                name="floor" 
                                value={formData.floor} 
                                onChange={handleChange} 
                                placeholder="Contoh: Lantai 2"
                                className="h-9 text-sm"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="capacity">Kapasitas (Orang)</Label>
                            <Input 
                                id="capacity" 
                                name="capacity" 
                                type="number"
                                value={formData.capacity} 
                                onChange={handleChange} 
                                placeholder="Contoh: 20"
                                className="h-9 text-sm font-mono"
                            />
                        </div>
                    </div>
                </FormSection>

                <FormSection
                    title="Fasilitas & Status Operasional"
                    description="Catat kelengkapan sarana ruangan dan status ketersediaan untuk jadwal rapat"
                >
                    <div className="space-y-1.5">
                        <Label htmlFor="facilities">Fasilitas</Label>
                        <Textarea 
                            id="facilities" 
                            name="facilities" 
                            value={formData.facilities} 
                            onChange={handleChange} 
                            placeholder="Contoh: Proyektor, AC, Whiteboard, Sound System, TV Display"
                            rows={3}
                            className="text-sm"
                        />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="description">Keterangan Tambahan</Label>
                        <Textarea 
                            id="description" 
                            name="description" 
                            value={formData.description} 
                            onChange={handleChange} 
                            rows={3}
                            placeholder="Catatan penggunaan ruangan..."
                            className="text-sm"
                        />
                    </div>

                    <div className="flex items-center justify-between rounded-[6px] border border-[var(--line)] p-3.5 bg-[var(--subtle)]">
                        <div>
                            <span className="text-xs font-semibold text-[var(--ink)] block">
                                Status Ruangan
                            </span>
                            <p className="text-xs text-[var(--ink-3)]">
                                {formData.is_active ? 'Ruangan aktif dan dapat dipilih untuk peminjaman rapat' : 'Ruangan dinonaktifkan / dalam perawatan'}
                            </p>
                        </div>
                        <Switch 
                            id="is_active" 
                            checked={formData.is_active}
                            onCheckedChange={handleSwitchChange}
                        />
                    </div>
                </FormSection>
            </FormCard>
        </AdminLayout>
    );
}
