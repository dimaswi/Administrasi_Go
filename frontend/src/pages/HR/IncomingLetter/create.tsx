import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SearchableSelect } from '@/components/SearchableSelect';
import { Textarea } from '@/components/ui/textarea';
import AdminLayout from '@/layouts/admin-layout';
import { Mail, ArrowLeft, Save, Loader2 } from 'lucide-react';
import { FormSection } from '@/components/ui/form-card';
import { LetterFilePreview } from '@/components/incoming-letter/letter-file-preview';
import api, { getApiUrl } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';

export default function IncomingLetterCreate() {
    const navigate = useNavigate();
    const { user } = useAuth();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [category, setCategory] = useState<string>('Undangan');
    const [classification, setClassification] = useState<string>('biasa');
    const [orgUnits, setOrgUnits] = useState<{ value: string; label: string }[]>([]);
    const [organizationUnitId, setOrganizationUnitId] = useState<string>('');
    const [selectedFile, setSelectedFile] = useState<{ url: string; name: string; type: string } | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        api.get('/org-units?perPage=1000')
            .then((res) => {
                const list = res.data?.data || res.data || [];
                const opts = list.map((u: any) => ({
                    value: u.id.toString(),
                    label: u.name,
                }));
                setOrgUnits(opts);
                if (opts.length > 0) {
                    setOrganizationUnitId((prev) => prev || opts[0].value);
                }
            })
            .catch((err) => console.error('Failed to load org units:', err));
    }, []);

    useEffect(() => {
        return () => {
            if (selectedFile?.url) {
                URL.revokeObjectURL(selectedFile.url);
            }
        };
    }, [selectedFile]);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (selectedFile?.url) {
            URL.revokeObjectURL(selectedFile.url);
        }
        if (file) {
            setSelectedFile({
                url: URL.createObjectURL(file),
                name: file.name,
                type: file.type,
            });
        } else {
            setSelectedFile(null);
        }
    };

    const handleClearFile = () => {
        if (selectedFile?.url) {
            URL.revokeObjectURL(selectedFile.url);
        }
        setSelectedFile(null);
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setLoading(true);
        setError(null);

        try {
            const token = localStorage.getItem('token');
            const formData = new FormData(e.currentTarget);

            if (organizationUnitId) {
                formData.set('organization_unit_id', organizationUnitId);
            }
            if (user?.id) {
                formData.set('registered_by', user.id.toString());
            }

            const res = await fetch(getApiUrl('/api/incoming-letters'), {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`
                },
                body: formData
            });

            if (res.ok) {
                navigate('/admin/incoming-letters');
            } else {
                const data = await res.json();
                setError(data.error || 'Terjadi kesalahan saat menyimpan.');
            }
        } catch (err) {
            console.error(err);
            setError('Gagal terhubung ke server.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <AdminLayout>
            <div className="w-full border border-neutral-200 dark:border-neutral-800 rounded-none bg-white dark:bg-neutral-950 shadow-none overflow-hidden flex flex-col lg:h-[calc(100vh-120px)]">
                {/* Unified Header */}
                <div className="px-4 py-3 border-b border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 flex items-center justify-between shrink-0">
                    <div className="flex items-center gap-3 min-w-0">
                        <Button
                            variant="outline"
                            size="sm"
                            className="h-8 w-8 p-0 rounded-none border border-neutral-200 dark:border-neutral-800 shadow-none text-neutral-700 dark:text-neutral-300 shrink-0"
                            type="button"
                            onClick={() => navigate('/admin/incoming-letters')}
                        >
                            <ArrowLeft className="h-4 w-4" />
                        </Button>
                        <div className="flex items-center gap-2.5 min-w-0">
                            <div className="size-8 bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 flex items-center justify-center font-bold text-sm shrink-0">
                                <Mail className="size-4" />
                            </div>
                            <div className="min-w-0">
                                <h1 className="text-sm font-bold uppercase tracking-tight text-neutral-900 dark:text-white truncate">
                                    Catat Surat Masuk
                                </h1>
                                <p className="text-[11px] text-neutral-500 font-mono truncate">
                                    Registrasi nomor agenda, pengirim, perihal, dan unggah berkas fisik surat masuk
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Unified 2-Column Body */}
                <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 min-h-0 items-stretch overflow-hidden">
                    {/* Left Column: Form Fields */}
                    <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-neutral-200 dark:border-neutral-800 flex flex-col h-full min-h-0 bg-white dark:bg-neutral-950 overflow-hidden">
                        <form id="incoming-letter-form" onSubmit={handleSubmit} className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-5 space-y-6">
                            {error && (
                                <div className="bg-destructive/15 text-destructive px-4 py-3 rounded-none border border-destructive/20 text-sm">
                                    {error}
                                </div>
                            )}

                            <FormSection title="1. Identitas & Penomoran Surat" description="Nomor agenda penerimaan dan tanggal surat asli">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="space-y-1.5">
                                        <Label htmlFor="incoming_number" className="text-xs font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider block">
                                            Nomor Agenda (Masuk) <span className="text-rose-500">*</span>
                                        </Label>
                                        <Input id="incoming_number" name="incoming_number" required placeholder="Contoh: 001/AGENDA/2026" className="h-9 rounded-none border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-none text-sm font-mono" />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="original_number" className="text-xs font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider block">
                                            Nomor Surat Asli <span className="text-rose-500">*</span>
                                        </Label>
                                        <Input id="original_number" name="original_number" required placeholder="Nomor tertera pada surat fisik" className="h-9 rounded-none border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-none text-sm font-mono" />
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label htmlFor="original_date" className="text-xs font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider block">
                                            Tanggal Surat Asli <span className="text-rose-500">*</span>
                                        </Label>
                                        <Input id="original_date" name="original_date" type="date" required className="h-9 rounded-none border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-none text-sm" />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="received_date" className="text-xs font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider block">
                                            Tanggal Diterima <span className="text-rose-500">*</span>
                                        </Label>
                                        <Input id="received_date" name="received_date" type="date" required defaultValue={new Date().toISOString().split('T')[0]} className="h-9 rounded-none border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-none text-sm" />
                                    </div>
                                </div>
                            </FormSection>

                            <FormSection title="2. Isi & Berkas Surat" description="Keterangan pengirim, hal/perihal, dan lampiran dokumen scan">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="space-y-1.5 md:col-span-2">
                                        <Label htmlFor="sender" className="text-xs font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider block">
                                            Instansi / Pengirim <span className="text-rose-500">*</span>
                                        </Label>
                                        <Input id="sender" name="sender" required placeholder="Nama instansi, kementerian, atau perorangan pengirim" className="h-9 rounded-none border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-none text-sm" />
                                    </div>

                                    <div className="space-y-1.5 md:col-span-2">
                                        <Label htmlFor="subject" className="text-xs font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider block">
                                            Perihal / Judul Surat <span className="text-rose-500">*</span>
                                        </Label>
                                        <Input id="subject" name="subject" required placeholder="Perihal atau ringkasan isi surat..." className="h-9 rounded-none border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-none text-sm" />
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label htmlFor="category" className="text-xs font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider block">
                                            Kategori Surat
                                        </Label>
                                        <input type="hidden" name="category" value={category} />
                                        <SearchableSelect
                                            value={category}
                                            onValueChange={setCategory}
                                            options={[
                                                { value: 'Undangan', label: 'Undangan' },
                                                { value: 'Edaran', label: 'Edaran' },
                                                { value: 'Pemberitahuan', label: 'Pemberitahuan' },
                                                { value: 'Permohonan', label: 'Permohonan' },
                                                { value: 'Keputusan', label: 'Keputusan' },
                                                { value: 'Surat Tugas', label: 'Surat Tugas' },
                                                { value: 'Lainnya', label: 'Lainnya' },
                                            ]}
                                            placeholder="Pilih kategori surat..."
                                            searchPlaceholder="Cari kategori..."
                                            className="h-9 rounded-none border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-none text-sm"
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="classification" className="text-xs font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider block">
                                            Klasifikasi Sifat <span className="text-rose-500">*</span>
                                        </Label>
                                        <input type="hidden" name="classification" value={classification} />
                                        <SearchableSelect
                                            value={classification}
                                            onValueChange={setClassification}
                                            options={[
                                                { value: 'biasa', label: 'Biasa' },
                                                { value: 'penting', label: 'Penting' },
                                                { value: 'segera', label: 'Segera' },
                                                { value: 'rahasia', label: 'Rahasia' },
                                            ]}
                                            placeholder="Pilih klasifikasi..."
                                            searchPlaceholder="Cari klasifikasi..."
                                            className="h-9 rounded-none border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-none text-sm"
                                        />
                                    </div>

                                    <div className="space-y-1.5 md:col-span-2">
                                        <Label htmlFor="organization_unit_id" className="text-xs font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider block">
                                            Unit Kerja Penerima <span className="text-rose-500">*</span>
                                        </Label>
                                        <SearchableSelect
                                            value={organizationUnitId}
                                            onValueChange={setOrganizationUnitId}
                                            options={orgUnits}
                                            placeholder="Pilih unit kerja..."
                                            searchPlaceholder="Cari unit kerja..."
                                            className="h-9 rounded-none border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-none text-sm"
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label htmlFor="attachment_count" className="text-xs font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider block">
                                            Jumlah Berkas Lampiran
                                        </Label>
                                        <Input id="attachment_count" name="attachment_count" type="number" min="0" defaultValue="0" required className="h-9 rounded-none border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-none text-sm font-mono" />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="file" className="text-xs font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider block">
                                            Unggah File Scan (PDF / Gambar)
                                        </Label>
                                        <Input
                                            ref={fileInputRef}
                                            id="file"
                                            name="file"
                                            type="file"
                                            accept=".pdf,.jpg,.jpeg,.png"
                                            onChange={handleFileChange}
                                            className="h-9 rounded-none border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-none text-xs file:mr-3 file:py-1 file:px-2 file:rounded-none file:border-0 file:bg-neutral-900 file:text-white dark:file:bg-white dark:file:text-neutral-900"
                                        />
                                    </div>

                                    <div className="space-y-1.5 md:col-span-2">
                                        <Label htmlFor="notes" className="text-xs font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider block">
                                            Catatan Tambahan (Opsional)
                                        </Label>
                                        <Textarea id="notes" name="notes" placeholder="Catatan khusus atau disposisi awal..." rows={2} className="rounded-none border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-none text-sm" />
                                    </div>
                                </div>
                            </FormSection>
                        </form>
                    </div>

                    {/* Right Column: Live File Preview */}
                    <LetterFilePreview
                        previewUrl={selectedFile?.url || null}
                        fileName={selectedFile?.name}
                        fileType={selectedFile?.type}
                        onClearFile={handleClearFile}
                    />
                </div>

                {/* Unified Card Footer */}
                <div className="px-4 py-3 bg-neutral-50/70 dark:bg-neutral-900/40 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-end gap-2.5 shrink-0">
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 px-4 rounded-none border border-neutral-200 dark:border-neutral-800 text-xs font-semibold shadow-none"
                        onClick={() => navigate('/admin/incoming-letters')}
                        disabled={loading}
                    >
                        Batal
                    </Button>
                    <Button
                        type="submit"
                        size="sm"
                        className="h-8 px-5 rounded-none bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 hover:bg-neutral-800 text-xs font-semibold shadow-none gap-1.5"
                        disabled={loading}
                        form="incoming-letter-form"
                    >
                        {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                        <span>{loading ? 'Menyimpan...' : 'Simpan Surat Masuk'}</span>
                    </Button>
                </div>
            </div>
        </AdminLayout>
    );
}
