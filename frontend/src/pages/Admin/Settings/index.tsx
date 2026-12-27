import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import AdminLayout from '@/layouts/admin-layout';
import HrLayout from '@/layouts/hr-layout';
import { FormCard, FormSection } from '@/components/ui/form-card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { UploadCloud, Image as ImageIcon, Settings, MapPin } from 'lucide-react';
import { useSettings } from '@/contexts/SettingsContext';
import { LocationPickerMap } from '@/components/LocationPickerMap';
import api from '@/lib/api';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';

export default function SettingsPage() {
    const navigate = useNavigate();
    const location = useLocation();
    const activeModule = (location.state as { module?: string } | null)?.module || sessionStorage.getItem('active_module') || 'admin';
    const Layout = activeModule === 'hr' ? HrLayout : AdminLayout;
    const { hasPermission, isAdmin } = useAuth();
    const canEdit = isAdmin || hasPermission('settings.edit');
    const { appName, appLogo, appIcon, refreshSettings } = useSettings();
    const [name, setName] = useState(appName);
    const [processing, setProcessing] = useState(false);

    // Office Location Settings State
    const [officeName, setOfficeName] = useState('Kantor Utama');
    const [officeLat, setOfficeLat] = useState('-6.200000');
    const [officeLon, setOfficeLon] = useState('106.816666');
    const [officeRadius, setOfficeRadius] = useState('100');

    // Local preview for files before upload
    const [logoFile, setLogoFile] = useState<File | null>(null);
    const [logoPreview, setLogoPreview] = useState<string | null>(null);

    const [iconFile, setIconFile] = useState<File | null>(null);
    const [iconPreview, setIconPreview] = useState<string | null>(null);

    useEffect(() => {
        const fetchOfficeSettings = async () => {
            try {
                const res = await api.get('/settings');
                if (res.data) {
                    if (res.data.office_name) setOfficeName(res.data.office_name);
                    if (res.data.office_latitude) setOfficeLat(res.data.office_latitude);
                    if (res.data.office_longitude) setOfficeLon(res.data.office_longitude);
                    if (res.data.office_radius) setOfficeRadius(res.data.office_radius);
                }
            } catch (e) {
                console.error(e);
            }
        };
        fetchOfficeSettings();
    }, []);

    const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const file = e.target.files[0];
            setLogoFile(file);
            setLogoPreview(URL.createObjectURL(file));
        }
    };

    const handleIconChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const file = e.target.files[0];
            setIconFile(file);
            setIconPreview(URL.createObjectURL(file));
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setProcessing(true);
        try {
            // Update settings
            const settingsPayload: Record<string, string> = {
                office_name: officeName,
                office_latitude: officeLat,
                office_longitude: officeLon,
                office_radius: officeRadius,
            };

            if (name !== appName) {
                settingsPayload.app_name = name;
            }

            await api.put('/settings', settingsPayload);

            // Upload logo
            if (logoFile) {
                const formData = new FormData();
                formData.append('file', logoFile);
                await api.post('/settings/upload-logo', formData, {
                    headers: { 'Content-Type': 'multipart/form-data' }
                });
            }

            // Upload icon
            if (iconFile) {
                const formData = new FormData();
                formData.append('file', iconFile);
                await api.post('/settings/upload-icon', formData, {
                    headers: { 'Content-Type': 'multipart/form-data' }
                });
            }

            toast.success('Pengaturan berhasil disimpan');
            setLogoFile(null);
            setIconFile(null);
            await refreshSettings();

        } catch (error) {
            console.error(error);
            toast.error('Terjadi kesalahan saat menyimpan pengaturan');
        } finally {
            setProcessing(false);
        }
    };

    return (
        <Layout>
            <FormCard
                title="Pengaturan Aplikasi"
                subtitle="Identitas aplikasi, logo branding, serta konfigurasi presensi GPS kantor"
                icon={Settings}
                onBack={() => navigate(activeModule === 'hr' ? '/hr/dashboard' : '/admin/dashboard')}
                onSubmit={canEdit ? handleSubmit : undefined}
                loading={processing}
                submitText="Simpan Pengaturan"
                footer={canEdit ? undefined : null}
            >
                <FormSection
                    title="Identitas Aplikasi"
                    description="Perubahan nama, logo, dan favicon akan langsung diterapkan ke seluruh sistem"
                >
                    <div className="space-y-1.5 max-w-xl">
                        <Label htmlFor="appName">Nama Aplikasi</Label>
                        <Input
                            id="appName"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Contoh: SIMKEP"
                            className="h-9 text-sm"
                        />
                        <p className="text-[11.5px] text-[var(--ink-3)]">Ditampilkan di header browser dan menu navigasi.</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        {/* Logo Upload */}
                        <div className="space-y-1.5">
                            <Label>Logo Aplikasi</Label>
                            <div className="border border-dashed border-[var(--line-strong)] rounded-[6px] p-5 text-center bg-[var(--subtle)] hover:bg-[var(--hover)]/50 transition-colors">
                                <div className="flex flex-col items-center justify-center gap-3">
                                    {logoPreview || appLogo ? (
                                        <div className="relative h-20 w-auto max-w-[200px]">
                                            <img
                                                src={logoPreview || appLogo}
                                                alt="Logo"
                                                className="h-full w-full object-contain"
                                            />
                                        </div>
                                    ) : (
                                        <div className="size-16 bg-[var(--rail)] border border-[var(--line)] rounded-[6px] flex items-center justify-center">
                                            <ImageIcon className="size-7 text-[var(--ink-3)]" />
                                        </div>
                                    )}
                                    <div>
                                        <Input
                                            type="file"
                                            id="logo"
                                            accept="image/*"
                                            className="hidden"
                                            onChange={handleLogoChange}
                                        />
                                        <Label htmlFor="logo" className="cursor-pointer inline-flex items-center justify-center whitespace-nowrap rounded-[5px] text-xs font-semibold border border-[var(--line-strong)] bg-[var(--canvas)] hover:bg-[var(--hover)] h-8 px-3 gap-1.5 text-[var(--ink)]">
                                            <UploadCloud className="size-3.5" /> Pilih File Logo
                                        </Label>
                                    </div>
                                    <p className="text-[11px] text-[var(--ink-3)]">Format PNG, JPG, SVG. Rasio landscape disarankan.</p>
                                </div>
                            </div>
                        </div>

                        {/* Icon Upload */}
                        <div className="space-y-1.5">
                            <Label>Ikon Aplikasi (Favicon)</Label>
                            <div className="border border-dashed border-[var(--line-strong)] rounded-[6px] p-5 text-center bg-[var(--subtle)] hover:bg-[var(--hover)]/50 transition-colors">
                                <div className="flex flex-col items-center justify-center gap-3">
                                    {iconPreview || appIcon ? (
                                        <div className="relative size-16">
                                            <img
                                                src={iconPreview || appIcon}
                                                alt="Icon"
                                                className="h-full w-full object-cover rounded-[5px]"
                                            />
                                        </div>
                                    ) : (
                                        <div className="size-16 bg-[var(--rail)] border border-[var(--line)] rounded-[6px] flex items-center justify-center">
                                            <ImageIcon className="size-7 text-[var(--ink-3)]" />
                                        </div>
                                    )}
                                    <div>
                                        <Input
                                            type="file"
                                            id="icon"
                                            accept="image/png, image/jpeg, image/x-icon, image/svg+xml"
                                            className="hidden"
                                            onChange={handleIconChange}
                                        />
                                        <Label htmlFor="icon" className="cursor-pointer inline-flex items-center justify-center whitespace-nowrap rounded-[5px] text-xs font-semibold border border-[var(--line-strong)] bg-[var(--canvas)] hover:bg-[var(--hover)] h-8 px-3 gap-1.5 text-[var(--ink)]">
                                            <UploadCloud className="size-3.5" /> Pilih File Ikon
                                        </Label>
                                    </div>
                                    <p className="text-[11px] text-[var(--ink-3)]">Ikon tab browser (rasio 1:1 / kotak).</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </FormSection>

                <FormSection
                    title="Lokasi Presensi Kantor (Geofencing GPS)"
                    description="Tentukan titik koordinat kantor utama dan radius toleransi jarak presensi pegawai"
                >
                    <div className="border border-[var(--line)] rounded-[6px] overflow-hidden">
                        <LocationPickerMap
                            latitude={officeLat}
                            longitude={officeLon}
                            radius={officeRadius}
                            onChange={(lat, lon) => {
                                setOfficeLat(lat.toFixed(6));
                                setOfficeLon(lon.toFixed(6));
                            }}
                        />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="officeName">Nama Lokasi Kantor</Label>
                            <Input
                                id="officeName"
                                value={officeName}
                                onChange={(e) => setOfficeName(e.target.value)}
                                placeholder="Contoh: Kantor Utama"
                                className="h-9 text-sm"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="officeRadius">Radius Toleransi (Meter)</Label>
                            <Input
                                id="officeRadius"
                                type="number"
                                value={officeRadius}
                                onChange={(e) => setOfficeRadius(e.target.value)}
                                placeholder="Contoh: 100"
                                className="h-9 text-sm font-mono"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="officeLat">Latitude Kantor</Label>
                            <Input
                                id="officeLat"
                                value={officeLat}
                                onChange={(e) => setOfficeLat(e.target.value)}
                                placeholder="Contoh: -6.200000"
                                className="h-9 text-sm font-mono"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="officeLon">Longitude Kantor</Label>
                            <Input
                                id="officeLon"
                                value={officeLon}
                                onChange={(e) => setOfficeLon(e.target.value)}
                                placeholder="Contoh: 106.816666"
                                className="h-9 text-sm font-mono"
                            />
                        </div>
                    </div>

                    <div>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => navigate('/hr/master-data/work-location')}
                            className="h-8 px-3 rounded-[5px] text-xs gap-1.5"
                        >
                            <MapPin className="size-3.5" />
                            <span>Kelola Master Lokasi (Multi Lokasi)</span>
                        </Button>
                    </div>
                </FormSection>
            </FormCard>
        </Layout>
    );
}
