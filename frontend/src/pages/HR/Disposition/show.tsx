import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import AdminLayout from '@/layouts/admin-layout';
import { DetailCard } from '@/components/ui/form-card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { SearchableSelect } from '@/components/SearchableSelect';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    Mail,
    Send,
    Play,
    CheckCircle2,
    GitBranch,
    Trash2,
    Plus,
    Download,
    ExternalLink,
    Loader2,
    Calendar,
    FileText,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import api, { getApiUrl } from '@/lib/api';
import { toast } from 'sonner';

const FOLLOW_UP_TYPES = [
    { value: 'surat_balasan', label: 'Surat Balasan' },
    { value: 'rapat', label: 'Rapat / Pertemuan' },
    { value: 'kunjungan', label: 'Kunjungan / Peninjauan' },
    { value: 'telepon', label: 'Koordinasi Telepon / Chat' },
    { value: 'tidak_perlu', label: 'Tidak Perlu Tindak Lanjut' },
    { value: 'lainnya', label: 'Lainnya' },
];

const FOLLOW_UP_LABELS: Record<string, string> = {
    surat_balasan: 'Surat Balasan',
    rapat: 'Rapat / Pertemuan',
    kunjungan: 'Kunjungan / Peninjauan',
    telepon: 'Koordinasi Telepon / Chat',
    tidak_perlu: 'Tidak Perlu Tindak Lanjut',
    lainnya: 'Lainnya',
};

export default function DispositionShow() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user, hasPermission, isAdmin } = useAuth();

    const [detail, setDetail] = useState<any>(null);
    const [meetings, setMeetings] = useState<{ value: string; label: string }[]>([]);
    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState(false);

    const [followUpOpen, setFollowUpOpen] = useState(false);
    const [submittingFollowUp, setSubmittingFollowUp] = useState(false);
    const [followUpDate, setFollowUpDate] = useState(new Date().toISOString().split('T')[0]);
    const [followUpType, setFollowUpType] = useState('surat_balasan');
    const [followUpMeetingId, setFollowUpMeetingId] = useState('');
    const [followUpDesc, setFollowUpDesc] = useState('');
    const [followUpFile, setFollowUpFile] = useState<File | null>(null);

    const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

    const fetchDetail = async () => {
        setLoading(true);
        try {
            const res = await api.get(`/dispositions/${id}`);
            setDetail(res.data?.data);
        } catch (err: any) {
            toast.error(err.response?.data?.error || 'Gagal memuat detail disposisi');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDetail();
        api.get('/meetings?perPage=100')
            .then((res) => {
                const list = res.data?.data || res.data || [];
                setMeetings(
                    list.map((m: any) => ({
                        value: m.id.toString(),
                        label: `${m.meeting_number ? `[${m.meeting_number}] ` : ''}${m.title}`,
                    }))
                );
            })
            .catch(() => {});
    }, [id]);

    const handleStatusChange = async (newStatus: 'in_progress' | 'completed') => {
        setActionLoading(true);
        try {
            await api.put(`/dispositions/${id}/status`, { status: newStatus });
            toast.success(
                newStatus === 'in_progress'
                    ? 'Status disposisi diperbarui menjadi Dalam Proses'
                    : 'Disposisi berhasil diselesaikan'
            );
            fetchDetail();
        } catch (err: any) {
            toast.error(err.response?.data?.error || 'Gagal memperbarui status disposisi');
        } finally {
            setActionLoading(false);
        }
    };

    const handleDelete = async () => {
        setActionLoading(true);
        try {
            await api.delete(`/dispositions/${id}`);
            toast.success('Disposisi berhasil dibatalkan');
            navigate('/admin/dispositions');
        } catch (err: any) {
            toast.error(err.response?.data?.error || 'Gagal membatalkan disposisi');
        } finally {
            setActionLoading(false);
            setDeleteConfirmOpen(false);
        }
    };

    const handleSubmitFollowUp = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!followUpDesc.trim()) {
            toast.error('Deskripsi tindak lanjut wajib diisi');
            return;
        }
        setSubmittingFollowUp(true);
        try {
            const formData = new FormData();
            formData.append('follow_up_date', followUpDate);
            formData.append('follow_up_type', followUpType);
            formData.append('description', followUpDesc.trim());
            if (followUpType === 'rapat' && followUpMeetingId) {
                formData.append('meeting_id', followUpMeetingId);
            }
            if (followUpFile) {
                formData.append('file', followUpFile);
            }

            const token = localStorage.getItem('token');
            const res = await fetch(getApiUrl(`/api/dispositions/${id}/follow-ups`), {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`,
                },
                body: formData,
            });
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error || 'Gagal menyimpan tindak lanjut');
            }

            toast.success('Tindak lanjut berhasil ditambahkan');
            setFollowUpOpen(false);
            setFollowUpDesc('');
            setFollowUpMeetingId('');
            setFollowUpFile(null);
            fetchDetail();
        } catch (err: any) {
            toast.error(err.message || 'Gagal menambahkan tindak lanjut');
        } finally {
            setSubmittingFollowUp(false);
        }
    };

    if (loading) {
        return (
            <AdminLayout>
                <div className="w-full border border-neutral-200 dark:border-neutral-800 rounded-none bg-white dark:bg-neutral-950 p-12 text-center text-sm text-neutral-500 font-mono">
                    <Loader2 className="size-5 animate-spin mx-auto mb-2 text-neutral-400" />
                    Memuat detail disposisi...
                </div>
            </AdminLayout>
        );
    }

    if (!detail) {
        return (
            <AdminLayout>
                <div className="w-full border border-neutral-200 dark:border-neutral-800 rounded-none bg-white dark:bg-neutral-950 p-12 text-center text-sm text-neutral-500 font-mono">
                    Disposisi tidak ditemukan.
                </div>
            </AdminLayout>
        );
    }

    const statusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
        pending: { label: 'Menunggu', variant: 'destructive' },
        read: { label: 'Sudah Dibaca', variant: 'secondary' },
        in_progress: { label: 'Dalam Proses', variant: 'outline' },
        completed: { label: 'Selesai', variant: 'default' },
    };
    const priorityConfig: Record<string, { label: string; cls: string }> = {
        normal: { label: 'Normal', cls: 'bg-neutral-100 text-neutral-700 border-neutral-200 dark:bg-neutral-800 dark:text-neutral-300 dark:border-neutral-700' },
        high: { label: 'Tinggi', cls: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800' },
        urgent: { label: 'Mendesak', cls: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800' },
    };

    const currStatus = statusConfig[detail.status] || { label: detail.status, variant: 'outline' };
    const currPriority = priorityConfig[detail.priority] || priorityConfig.normal;
    const isOverdue = detail.deadline && detail.status !== 'completed' && new Date(detail.deadline) < new Date(new Date().toDateString());

    const isRecipient = user?.id === detail.to_user_id;
    const isSender = user?.id === detail.from_user_id;

    const canUpdateStatus = (isRecipient || isAdmin) && hasPermission('disposition.update_status') && detail.status !== 'completed';
    const canAddFollowUp = (isRecipient || isAdmin) && hasPermission('disposition.add_follow_up') && detail.status !== 'completed';
    const canCreateChild = (isRecipient || isAdmin) && hasPermission('disposition.create_child') && detail.status !== 'completed';
    const canDelete = (isSender || isAdmin) && hasPermission('disposition.delete') && detail.status === 'pending' && (detail.child_dispositions?.length || 0) === 0;

    return (
        <AdminLayout>
            <DetailCard
                title={`Disposisi Surat: ${detail.incoming_number}`}
                subtitle={`Dari: ${detail.from_user_name} → Kepada: ${detail.to_user_name}`}
                icon={Send}
                onBack={() => navigate('/admin/dispositions')}
                statusBadge={
                    <div className="flex items-center gap-1.5">
                        <Badge variant={currStatus.variant} className="rounded-none uppercase text-[10px]">
                            {currStatus.label}
                        </Badge>
                        <span className={`text-[10px] px-2 py-0.5 rounded-none border font-mono uppercase font-semibold ${currPriority.cls}`}>
                            {currPriority.label}
                        </span>
                        {isOverdue && (
                            <Badge variant="destructive" className="rounded-none uppercase text-[10px]">
                                Terlambat
                            </Badge>
                        )}
                    </div>
                }
                actions={
                    <div className="flex flex-wrap items-center gap-2">
                        {canUpdateStatus && (detail.status === 'pending' || detail.status === 'read') && (
                            <Button
                                size="sm"
                                disabled={actionLoading}
                                onClick={() => handleStatusChange('in_progress')}
                                className="h-8 rounded-none bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 text-xs font-semibold shadow-none"
                            >
                                <Play className="h-3.5 w-3.5 mr-1.5" /> Proses Disposisi
                            </Button>
                        )}
                        {canAddFollowUp && detail.status === 'in_progress' && (
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setFollowUpOpen(true)}
                                className="h-8 rounded-none border-neutral-200 dark:border-neutral-800 text-xs font-semibold shadow-none"
                            >
                                <Plus className="h-3.5 w-3.5 mr-1.5" /> Tambah Tindak Lanjut
                            </Button>
                        )}
                        {canUpdateStatus && detail.status === 'in_progress' && (
                            <Button
                                size="sm"
                                disabled={actionLoading}
                                onClick={() => handleStatusChange('completed')}
                                className="h-8 rounded-none bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-none"
                            >
                                <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" /> Selesaikan
                            </Button>
                        )}
                        {canCreateChild && (
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={() => navigate(`/admin/dispositions/create?parent_disposition_id=${detail.id}`)}
                                className="h-8 rounded-none border-neutral-200 dark:border-neutral-800 text-xs font-semibold shadow-none"
                            >
                                <GitBranch className="h-3.5 w-3.5 mr-1.5" /> Sub-Disposisi
                            </Button>
                        )}
                        {canDelete && (
                            <Button
                                size="sm"
                                variant="destructive"
                                disabled={actionLoading}
                                onClick={() => setDeleteConfirmOpen(true)}
                                className="h-8 rounded-none text-xs font-semibold shadow-none"
                            >
                                <Trash2 className="h-3.5 w-3.5 mr-1.5" /> Batalkan
                            </Button>
                        )}
                    </div>
                }
            >
                <div className="space-y-8">
                    {/* Informasi Surat Masuk */}
                    <div>
                        <div className="flex items-center justify-between mb-4 border-b border-neutral-200 dark:border-neutral-800 pb-2">
                            <h3 className="text-xs font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">
                                Informasi Surat Masuk
                            </h3>
                            <div className="flex items-center gap-2">
                                {detail.incoming_file_path && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => window.open(getApiUrl(detail.incoming_file_path), '_blank')}
                                        className="h-7 text-xs rounded-none border-neutral-200 dark:border-neutral-800 shadow-none"
                                    >
                                        <Download className="size-3 mr-1.5" /> Berkas Surat
                                    </Button>
                                )}
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => navigate(`/admin/incoming-letters/${detail.incoming_letter_id}`)}
                                    className="h-7 text-xs rounded-none border-neutral-200 dark:border-neutral-800 shadow-none"
                                >
                                    <ExternalLink className="size-3 mr-1.5" /> Buka Surat
                                </Button>
                            </div>
                        </div>

                        <dl className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                            <div>
                                <dt className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-1">Nomor Agenda</dt>
                                <dd className="text-sm font-mono font-semibold text-neutral-900 dark:text-white flex items-center gap-1.5">
                                    <Mail className="size-3.5 text-neutral-500" />
                                    {detail.incoming_number}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-1">Nomor Surat Asli</dt>
                                <dd className="text-sm font-mono font-medium text-neutral-900 dark:text-white">{detail.original_number}</dd>
                            </div>
                            <div>
                                <dt className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-1">Pengirim</dt>
                                <dd className="text-sm font-medium text-neutral-900 dark:text-white">{detail.incoming_sender}</dd>
                            </div>
                            <div>
                                <dt className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-1">Tanggal Diterima</dt>
                                <dd className="text-sm font-mono text-neutral-900 dark:text-white">
                                    {new Date(detail.incoming_received_date).toLocaleDateString('id-ID')}
                                </dd>
                            </div>
                            <div className="md:col-span-2 lg:col-span-4">
                                <dt className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-1">Perihal</dt>
                                <dd className="text-sm font-semibold text-neutral-900 dark:text-white">{detail.incoming_subject}</dd>
                            </div>
                        </dl>
                    </div>

                    {/* Detail Disposisi */}
                    <div>
                        <h3 className="text-xs font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider mb-4 border-b border-neutral-200 dark:border-neutral-800 pb-2">
                            Detail Instruksi Disposisi
                        </h3>

                        {detail.parent_disposition && (
                            <div
                                onClick={() => navigate(`/admin/dispositions/${detail.parent_disposition.id}`)}
                                className="mb-4 p-3 border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-900/40 rounded-none cursor-pointer hover:bg-neutral-100/70 dark:hover:bg-neutral-900 transition-colors"
                            >
                                <div className="text-[11px] font-mono uppercase text-neutral-500 mb-1">
                                    Merupakan Sub-Disposisi Dari: {detail.parent_disposition.from_user_name} → {detail.parent_disposition.to_user_name}
                                </div>
                                <div className="text-xs font-semibold text-neutral-900 dark:text-white">
                                    {detail.parent_disposition.instruction}
                                </div>
                            </div>
                        )}

                        <dl className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                            <div>
                                <dt className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-1">Dari</dt>
                                <dd className="text-sm font-medium text-neutral-900 dark:text-white">{detail.from_user_name}</dd>
                            </div>
                            <div>
                                <dt className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-1">Kepada</dt>
                                <dd className="text-sm font-medium text-neutral-900 dark:text-white">{detail.to_user_name}</dd>
                            </div>
                            <div>
                                <dt className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-1">Batas Waktu</dt>
                                <dd className={`text-sm font-mono ${isOverdue ? 'text-rose-600 font-semibold' : 'text-neutral-900 dark:text-white'}`}>
                                    {detail.deadline ? new Date(detail.deadline).toLocaleDateString('id-ID') : '-'}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-1">Waktu Dibuat</dt>
                                <dd className="text-sm font-mono text-neutral-900 dark:text-white">
                                    {new Date(detail.created_at).toLocaleString('id-ID')}
                                </dd>
                            </div>
                            <div className="md:col-span-2 lg:col-span-4">
                                <dt className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-1">Instruksi</dt>
                                <dd className="text-sm font-semibold text-neutral-900 dark:text-white bg-neutral-50 dark:bg-neutral-900 p-3 border border-neutral-200 dark:border-neutral-800 rounded-none">
                                    {detail.instruction}
                                </dd>
                            </div>
                            {detail.notes && (
                                <div className="md:col-span-2 lg:col-span-4">
                                    <dt className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-1">Catatan</dt>
                                    <dd className="text-xs sm:text-sm text-neutral-700 dark:text-neutral-300 bg-neutral-50 dark:bg-neutral-900 p-3 border border-neutral-200 dark:border-neutral-800 rounded-none whitespace-pre-wrap">
                                        {detail.notes}
                                    </dd>
                                </div>
                            )}
                        </dl>
                    </div>

                    {/* Sub-Disposisi */}
                    {detail.child_dispositions && detail.child_dispositions.length > 0 && (
                        <div>
                            <h3 className="text-xs font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider mb-4 border-b border-neutral-200 dark:border-neutral-800 pb-2">
                                Sub-Disposisi ({detail.child_dispositions.length})
                            </h3>
                            <div className="space-y-2.5">
                                {detail.child_dispositions.map((child: any) => {
                                    const cStatus = statusConfig[child.status] || { label: child.status, variant: 'outline' };
                                    return (
                                        <div
                                            key={child.id}
                                            onClick={() => navigate(`/admin/dispositions/${child.id}`)}
                                            className="p-3.5 border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 rounded-none flex items-center justify-between gap-4 cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-900 transition-colors"
                                        >
                                            <div className="min-w-0">
                                                <div className="text-xs font-semibold text-neutral-900 dark:text-white">
                                                    Kepada: {child.to_user_name}
                                                </div>
                                                <div className="text-xs text-neutral-600 dark:text-neutral-300 mt-0.5 truncate">
                                                    {child.instruction}
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2 shrink-0">
                                                <span className="text-[11px] font-mono text-neutral-500">
                                                    {new Date(child.created_at).toLocaleDateString('id-ID')}
                                                </span>
                                                <Badge variant={cStatus.variant} className="rounded-none text-[10px] uppercase">
                                                    {cStatus.label}
                                                </Badge>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* Riwayat Tindak Lanjut */}
                    <div>
                        <div className="flex items-center justify-between mb-4 border-b border-neutral-200 dark:border-neutral-800 pb-2">
                            <h3 className="text-xs font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">
                                Riwayat Tindak Lanjut ({detail.follow_ups?.length || 0})
                            </h3>
                            {canAddFollowUp && (
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setFollowUpOpen(true)}
                                    className="h-7 text-xs rounded-none border-neutral-200 dark:border-neutral-800 shadow-none"
                                >
                                    <Plus className="size-3 mr-1" /> Tambah Tindak Lanjut
                                </Button>
                            )}
                        </div>

                        {!detail.follow_ups || detail.follow_ups.length === 0 ? (
                            <div className="text-center py-8 bg-neutral-50/70 dark:bg-neutral-900/40 rounded-none border border-dashed border-neutral-200 dark:border-neutral-800">
                                <p className="text-xs font-mono text-neutral-500">
                                    Belum ada catatan tindak lanjut. Tambahkan tindak lanjut sebelum menyelesaikan disposisi.
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {detail.follow_ups.map((fu: any) => (
                                    <div
                                        key={fu.id}
                                        className="p-4 border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/40 rounded-none space-y-2"
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div className="flex items-center gap-2">
                                                <Badge variant="outline" className="rounded-none text-[10px] uppercase font-mono">
                                                    {FOLLOW_UP_LABELS[fu.follow_up_type] || fu.follow_up_type}
                                                </Badge>
                                                <span className="text-xs font-mono text-neutral-500 flex items-center gap-1">
                                                    <Calendar className="size-3" />
                                                    {new Date(fu.follow_up_date).toLocaleDateString('id-ID')}
                                                </span>
                                            </div>
                                            <span className="text-[11px] font-mono text-neutral-500">
                                                Oleh: {fu.creator_name}
                                            </span>
                                        </div>

                                        <p className="text-sm text-neutral-800 dark:text-neutral-200 whitespace-pre-wrap">
                                            {fu.description}
                                        </p>

                                        <div className="flex flex-wrap items-center gap-2 pt-1">
                                            {fu.meeting_title && (
                                                <Badge variant="secondary" className="rounded-none text-[11px] font-mono">
                                                    Rapat: {fu.meeting_number ? `[${fu.meeting_number}] ` : ''}{fu.meeting_title}
                                                </Badge>
                                            )}
                                            {fu.file_path && (
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => window.open(getApiUrl(fu.file_path), '_blank')}
                                                    className="h-7 text-xs rounded-none border-neutral-200 dark:border-neutral-800 shadow-none"
                                                >
                                                    <FileText className="size-3 mr-1.5" /> Lihat Lampiran
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </DetailCard>

            {/* Modal Tambah Tindak Lanjut */}
            <Dialog open={followUpOpen} onOpenChange={setFollowUpOpen}>
                <DialogContent className="sm:max-w-[540px] rounded-none border-neutral-200 dark:border-neutral-800">
                    <DialogHeader>
                        <DialogTitle className="text-sm font-semibold uppercase tracking-tight">
                            Tambah Tindak Lanjut Disposisi
                        </DialogTitle>
                        <DialogDescription className="sr-only">
                            Catat hasil tindak lanjut atas instruksi disposisi.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleSubmitFollowUp} className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="follow_up_date" className="text-xs font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider block">
                                    Tanggal Tindak Lanjut <span className="text-rose-500">*</span>
                                </Label>
                                <Input
                                    id="follow_up_date"
                                    type="date"
                                    required
                                    value={followUpDate}
                                    onChange={(e) => setFollowUpDate(e.target.value)}
                                    className="h-9 rounded-none border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-none text-sm"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-xs font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider block">
                                    Jenis Tindak Lanjut <span className="text-rose-500">*</span>
                                </Label>
                                <SearchableSelect
                                    value={followUpType}
                                    onValueChange={setFollowUpType}
                                    options={FOLLOW_UP_TYPES}
                                    placeholder="Pilih jenis..."
                                    searchPlaceholder="Cari jenis..."
                                    className="h-9 rounded-none border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-none text-sm"
                                />
                            </div>
                        </div>

                        {followUpType === 'rapat' && (
                            <div className="space-y-1.5">
                                <Label className="text-xs font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider block">
                                    Tautkan Rapat (Opsional)
                                </Label>
                                <SearchableSelect
                                    value={followUpMeetingId}
                                    onValueChange={setFollowUpMeetingId}
                                    options={meetings}
                                    placeholder="Pilih rapat terkait..."
                                    searchPlaceholder="Cari rapat..."
                                    className="h-9 rounded-none border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-none text-sm"
                                />
                            </div>
                        )}

                        <div className="space-y-1.5">
                            <Label htmlFor="fu_description" className="text-xs font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider block">
                                Deskripsi / Hasil Tindak Lanjut <span className="text-rose-500">*</span>
                            </Label>
                            <Textarea
                                id="fu_description"
                                required
                                rows={3}
                                value={followUpDesc}
                                onChange={(e) => setFollowUpDesc(e.target.value)}
                                placeholder="Jelaskan hasil tindak lanjut yang sudah dilakukan..."
                                className="rounded-none border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-none text-sm"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="fu_file" className="text-xs font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider block">
                                Lampiran Bukti (Opsional)
                            </Label>
                            <Input
                                id="fu_file"
                                type="file"
                                accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                                onChange={(e) => setFollowUpFile(e.target.files?.[0] || null)}
                                className="h-9 rounded-none border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-none text-xs file:mr-3 file:py-1 file:px-2 file:rounded-none file:border-0 file:bg-neutral-900 file:text-white dark:file:bg-white dark:file:text-neutral-900"
                            />
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                className="rounded-none border-neutral-200 dark:border-neutral-800"
                                onClick={() => setFollowUpOpen(false)}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={submittingFollowUp}
                                className="rounded-none bg-neutral-900 text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
                            >
                                {submittingFollowUp && <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />}
                                Simpan Tindak Lanjut
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <ConfirmDialog
                open={deleteConfirmOpen}
                onOpenChange={setDeleteConfirmOpen}
                title="Batalkan Disposisi"
                description="Apakah Anda yakin ingin membatalkan disposisi ini? Tindakan ini tidak dapat dibatalkan."
                confirmText="Ya, Batalkan"
                cancelText="Kembali"
                variant="destructive"
                onConfirm={handleDelete}
                loading={actionLoading}
            />
        </AdminLayout>
    );
}
