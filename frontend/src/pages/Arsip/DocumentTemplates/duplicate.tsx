import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AdminLayout from '@/layouts/admin-layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { SearchableSelect } from '@/components/SearchableSelect';
import { getApiUrl } from '@/lib/api';
import { toast } from 'sonner';
import {
    ArrowLeft,
    Copy,
    Share2,
    FilePlus2,
    Building2,
    Hash,
    Link2,
    Loader2,
} from 'lucide-react';

interface TemplateItem {
    id: number;
    name: string;
    code: string;
    category: string | null;
    organization_unit_id: number;
    organization_unit_name?: string | null;
    numbering_group_id?: number | null;
    numbering_format: string | null;
    description: string | null;
}

interface OrgUnit {
    id: number;
    name: string;
    code?: string;
}

export default function DocumentTemplatesDuplicate() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();

    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    const [sourceTemplate, setSourceTemplate] = useState<TemplateItem | null>(null);
    const [linkedTemplates, setLinkedTemplates] = useState<TemplateItem[]>([]);
    const [currentLetterCount, setCurrentLetterCount] = useState(0);
    const [orgUnits, setOrgUnits] = useState<OrgUnit[]>([]);

    const [isNewTemplate, setIsNewTemplate] = useState(false);
    const [name, setName] = useState('');
    const [code, setCode] = useState('');
    const [organizationUnitId, setOrganizationUnitId] = useState('');
    const [numberingFormat, setNumberingFormat] = useState('');

    useEffect(() => {
        const fetchData = async () => {
            setLoading(true);
            try {
                const token = localStorage.getItem('token');
                const [infoRes, orgRes] = await Promise.all([
                    fetch(getApiUrl(`/api/document-templates/${id}/duplicate-info`), {
                        headers: { Authorization: `Bearer ${token}` },
                    }),
                    fetch(getApiUrl('/api/org-units?perPage=1000'), {
                        headers: { Authorization: `Bearer ${token}` },
                    }),
                ]);

                if (!infoRes.ok) {
                    toast.error('Gagal memuat data template asal');
                    navigate('/arsip/document-templates');
                    return;
                }

                const infoJson = await infoRes.json();
                const data = infoJson.data;
                const tpl: TemplateItem = data.template;

                setSourceTemplate(tpl);
                setLinkedTemplates(data.linked_templates || []);
                setCurrentLetterCount(data.current_letter_count || 0);

                setName(`${tpl.name} (Salinan)`);
                setCode(tpl.code);
                setNumberingFormat(tpl.numbering_format || '{no}/{code}/{month}/{year}');

                if (orgRes.ok) {
                    const orgJson = await orgRes.json();
                    setOrgUnits(orgJson.data || []);
                }
            } catch (err) {
                console.error(err);
                toast.error('Terjadi kesalahan saat memuat data');
            } finally {
                setLoading(false);
            }
        };

        if (id) {
            fetchData();
        }
    }, [id, navigate]);

    const handleModeChange = (newMode: boolean) => {
        setIsNewTemplate(newMode);
        if (!newMode && sourceTemplate) {
            setCode(sourceTemplate.code);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!name.trim()) {
            toast.error('Nama template wajib diisi');
            return;
        }
        if (!code.trim()) {
            toast.error('Kode template wajib diisi');
            return;
        }
        if (!organizationUnitId) {
            toast.error('Unit organisasi tujuan wajib dipilih');
            return;
        }

        setSubmitting(true);
        try {
            const token = localStorage.getItem('token');
            const res = await fetch(getApiUrl(`/api/document-templates/${id}/duplicate`), {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    name: name.trim(),
                    code: code.trim(),
                    organization_unit_id: Number(organizationUnitId),
                    numbering_format: numberingFormat.trim() || null,
                    is_new_template: isNewTemplate,
                }),
            });

            const json = await res.json();
            if (!res.ok) {
                toast.error(json.error || 'Gagal menduplikasi template');
                return;
            }

            toast.success(
                isNewTemplate
                    ? 'Template baru berhasil dibuat'
                    : 'Template berhasil dibagikan ke unit organisasi tujuan'
            );
            navigate(`/arsip/document-templates/${json.data?.id || ''}`);
        } catch (err) {
            console.error(err);
            toast.error('Gagal menduplikasi template');
        } finally {
            setSubmitting(false);
        }
    };

    const romanMonth = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][
        new Date().getMonth()
    ];
    const nextNumber = isNewTemplate ? 1 : currentLetterCount + 1;
    const previewNumber = (numberingFormat || '{no}/{code}/{month}/{year}')
        .replace('{no}', String(nextNumber).padStart(3, '0'))
        .replace('{code}', code || 'KODE')
        .replace('{month}', romanMonth)
        .replace('{year}', String(new Date().getFullYear()));

    return (
        <AdminLayout>
            <div className="w-full max-w-full space-y-4">
                <div className="rounded-none border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950">
                    {/* Header Bar */}
                    <div className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-200 dark:border-neutral-800">
                        <div className="flex items-center gap-2.5">
                            <Link to="/arsip/document-templates">
                                <Button
                                    variant="outline"
                                    size="icon"
                                    className="h-8 w-8 rounded-none border-neutral-200 dark:border-neutral-800 shadow-none"
                                >
                                    <ArrowLeft className="size-4" />
                                </Button>
                            </Link>
                            <div>
                                <h1 className="text-sm font-semibold tracking-tight text-neutral-900 dark:text-neutral-100 uppercase">
                                    Duplikat &amp; Share Template
                                </h1>
                                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                                    Bagikan template ke unit organisasi lain atau buat salinan independen
                                </p>
                            </div>
                        </div>
                    </div>

                    {loading ? (
                        <div className="p-12 flex items-center justify-center text-xs text-neutral-500 gap-2">
                            <Loader2 className="size-4 animate-spin" />
                            <span>Memuat informasi template...</span>
                        </div>
                    ) : (
                        <form onSubmit={handleSubmit} className="p-4 grid grid-cols-1 lg:grid-cols-3 gap-4">
                            {/* Left 2 Columns: Form */}
                            <div className="lg:col-span-2 space-y-5">
                                {/* Mode Selection */}
                                <div className="space-y-2">
                                    <Label className="text-[11px] font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-400">
                                        1. Mode Duplikasi / Share
                                    </Label>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <button
                                            type="button"
                                            onClick={() => handleModeChange(false)}
                                            className={`text-left p-3.5 border rounded-none transition-colors ${
                                                !isNewTemplate
                                                    ? 'border-neutral-900 bg-neutral-50 dark:border-white dark:bg-neutral-900'
                                                    : 'border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50/60 dark:hover:bg-neutral-900/40'
                                            }`}
                                        >
                                            <div className="flex items-center justify-between mb-1">
                                                <div className="flex items-center gap-2 font-semibold text-xs text-neutral-900 dark:text-neutral-100">
                                                    <Share2 className="size-3.5" />
                                                    <span>Share Template (Terhubung)</span>
                                                </div>
                                                {!isNewTemplate && (
                                                    <Badge className="rounded-none text-[10px] font-mono">Dipilih</Badge>
                                                )}
                                            </div>
                                            <p className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-relaxed">
                                                Penomoran surat berlanjut bersama template asal di tahun berjalan. Kode template tetap sama.
                                            </p>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => handleModeChange(true)}
                                            className={`text-left p-3.5 border rounded-none transition-colors ${
                                                isNewTemplate
                                                    ? 'border-neutral-900 bg-neutral-50 dark:border-white dark:bg-neutral-900'
                                                    : 'border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50/60 dark:hover:bg-neutral-900/40'
                                            }`}
                                        >
                                            <div className="flex items-center justify-between mb-1">
                                                <div className="flex items-center gap-2 font-semibold text-xs text-neutral-900 dark:text-neutral-100">
                                                    <FilePlus2 className="size-3.5" />
                                                    <span>Template Baru (Terpisah)</span>
                                                </div>
                                                {isNewTemplate && (
                                                    <Badge className="rounded-none text-[10px] font-mono">Dipilih</Badge>
                                                )}
                                            </div>
                                            <p className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-relaxed">
                                                Memiliki grup penomoran sendiri mulai dari nomor 1. Kode template dapat disesuaikan.
                                            </p>
                                        </button>
                                    </div>
                                </div>

                                {/* Target Fields */}
                                <div className="space-y-4 border-t border-neutral-200 dark:border-neutral-800 pt-4">
                                    <Label className="text-[11px] font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-400 block">
                                        2. Konfigurasi Template Tujuan
                                    </Label>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div className="space-y-1.5">
                                            <Label htmlFor="name" className="text-xs font-medium">
                                                Nama Template <span className="text-rose-500">*</span>
                                            </Label>
                                            <Input
                                                id="name"
                                                value={name}
                                                onChange={(e) => setName(e.target.value)}
                                                placeholder="Nama template di unit tujuan"
                                                className="h-9 rounded-none text-xs"
                                                required
                                            />
                                        </div>

                                        <div className="space-y-1.5">
                                            <Label htmlFor="code" className="text-xs font-medium">
                                                Kode Template <span className="text-rose-500">*</span>
                                            </Label>
                                            <Input
                                                id="code"
                                                value={code}
                                                onChange={(e) => setCode(e.target.value)}
                                                readOnly={!isNewTemplate}
                                                placeholder="Kode unik template"
                                                className={`h-9 rounded-none text-xs font-mono ${
                                                    !isNewTemplate ? 'bg-neutral-100 dark:bg-neutral-900 text-neutral-500' : ''
                                                }`}
                                                required
                                            />
                                            {!isNewTemplate && (
                                                <p className="text-[10px] text-neutral-500">
                                                    Terkunci mengikuti template asal untuk sinkronisasi nomor surat.
                                                </p>
                                            )}
                                        </div>
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label className="text-xs font-medium">
                                            Unit Organisasi Tujuan <span className="text-rose-500">*</span>
                                        </Label>
                                        <SearchableSelect
                                            options={orgUnits.map((ou) => ({
                                                value: String(ou.id),
                                                label: ou.code ? `${ou.code} - ${ou.name}` : ou.name,
                                            }))}
                                            value={organizationUnitId}
                                            onValueChange={setOrganizationUnitId}
                                            placeholder="Pilih unit organisasi tujuan..."
                                            searchPlaceholder="Cari unit organisasi..."
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label htmlFor="numbering_format" className="text-xs font-medium">
                                            Format Penomoran
                                        </Label>
                                        <Input
                                            id="numbering_format"
                                            value={numberingFormat}
                                            onChange={(e) => setNumberingFormat(e.target.value)}
                                            placeholder="{no}/{code}/{month}/{year}"
                                            className="h-9 rounded-none text-xs font-mono"
                                        />
                                        <p className="text-[10px] text-neutral-500">
                                            Placeholder yang tersedia: <code>{'{no}'}</code>, <code>{'{code}'}</code>,{' '}
                                            <code>{'{month}'}</code>, <code>{'{year}'}</code>
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-200 dark:border-neutral-800">
                                    <Link to="/arsip/document-templates">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            className="h-9 rounded-none text-xs"
                                        >
                                            Batal
                                        </Button>
                                    </Link>
                                    <Button
                                        type="submit"
                                        disabled={submitting}
                                        className="h-9 rounded-none text-xs font-semibold gap-1.5 bg-neutral-900 text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900"
                                    >
                                        {submitting ? (
                                            <Loader2 className="size-3.5 animate-spin" />
                                        ) : (
                                            <Copy className="size-3.5" />
                                        )}
                                        <span>
                                            {isNewTemplate ? 'Buat Template Baru' : 'Share Template ke Unit'}
                                        </span>
                                    </Button>
                                </div>
                            </div>

                            {/* Right Column: Info & Linked Templates */}
                            <div className="lg:col-span-1 space-y-4">
                                <div className="border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-900/40 p-4 space-y-3">
                                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300">
                                        <Hash className="size-3.5" />
                                        <span>Informasi Penomoran</span>
                                    </div>

                                    <div className="space-y-2 text-xs">
                                        <div>
                                            <div className="text-[10px] uppercase text-neutral-500 font-semibold">
                                                Template Asal
                                            </div>
                                            <div className="font-semibold text-neutral-900 dark:text-neutral-100">
                                                {sourceTemplate?.name}
                                            </div>
                                            <div className="text-[11px] text-neutral-500 flex items-center gap-1 mt-0.5">
                                                <Building2 className="size-3" />
                                                <span>{sourceTemplate?.organization_unit_name || '-'}</span>
                                            </div>
                                        </div>

                                        <div className="border-t border-neutral-200 dark:border-neutral-800 pt-2">
                                            <div className="text-[10px] uppercase text-neutral-500 font-semibold">
                                                Surat Terbit Tahun Ini (Grup)
                                            </div>
                                            <div className="text-lg font-mono font-bold text-neutral-900 dark:text-neutral-100">
                                                {currentLetterCount}
                                            </div>
                                        </div>

                                        <div className="border-t border-neutral-200 dark:border-neutral-800 pt-2">
                                            <div className="text-[10px] uppercase text-neutral-500 font-semibold">
                                                Pratinjau Nomor Berikutnya
                                            </div>
                                            <code className="mt-1 inline-block text-xs font-mono font-semibold bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 px-2 py-1">
                                                {previewNumber}
                                            </code>
                                        </div>
                                    </div>
                                </div>

                                <div className="border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-4 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300">
                                            <Link2 className="size-3.5" />
                                            <span>Unit Terhubung ({linkedTemplates.length})</span>
                                        </div>
                                    </div>

                                    {linkedTemplates.length === 0 ? (
                                        <p className="text-xs text-neutral-500">
                                            Belum ada unit organisasi lain yang terhubung.
                                        </p>
                                    ) : (
                                        <div className="space-y-2 max-h-64 overflow-y-auto">
                                            {linkedTemplates.map((lt) => (
                                                <div
                                                    key={lt.id}
                                                    className="p-2.5 border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30 text-xs"
                                                >
                                                    <div className="font-semibold text-neutral-900 dark:text-neutral-100">
                                                        {lt.name}
                                                    </div>
                                                    <div className="flex items-center justify-between mt-1 text-[11px] text-neutral-500">
                                                        <span className="truncate">{lt.organization_unit_name || '-'}</span>
                                                        <code className="font-mono text-[10px] bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5">
                                                            {lt.code}
                                                        </code>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </form>
                    )}
                </div>
            </div>
        </AdminLayout>
    );
}
