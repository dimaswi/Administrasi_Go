import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import AdminLayout from '@/layouts/admin-layout';
import { FormCard, FormSection } from '@/components/ui/form-card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { SearchableSelect } from '@/components/SearchableSelect';
import { Send, Loader2, Mail, GitBranch } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import api from '@/lib/api';
import { toast } from 'sonner';

const QUICK_INSTRUCTIONS = [
    'Untuk diketahui',
    'Untuk ditindaklanjuti',
    'Untuk dipelajari',
    'Untuk koordinasi',
    'Untuk perhatian',
    'Untuk diselesaikan',
    'Mohon saran/pendapat',
    'Segera ditindaklanjuti',
];

export default function DispositionCreate() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const { user } = useAuth();

    const incomingLetterIdParam = searchParams.get('incoming_letter_id');
    const parentDispositionIdParam = searchParams.get('parent_disposition_id');

    const [loadingData, setLoadingData] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [incomingLetter, setIncomingLetter] = useState<any>(null);
    const [parentDisposition, setParentDisposition] = useState<any>(null);
    const [users, setUsers] = useState<{ value: string; label: string }[]>([]);

    const [toUserId, setToUserId] = useState('');
    const [instruction, setInstruction] = useState('');
    const [priority, setPriority] = useState('normal');
    const [deadline, setDeadline] = useState('');
    const [notes, setNotes] = useState('');

    useEffect(() => {
        const fetchData = async () => {
            setLoadingData(true);
            try {
                const usersRes = await api.get('/users?perPage=1000');
                const userList = usersRes.data?.data || usersRes.data || [];
                setUsers(
                    userList.map((u: any) => ({
                        value: u.id.toString(),
                        label: `${u.name}${u.position ? ` — ${u.position}` : ''}`,
                    }))
                );

                if (parentDispositionIdParam) {
                    const dispRes = await api.get(`/dispositions/${parentDispositionIdParam}`);
                    const disp = dispRes.data?.data;
                    if (disp) {
                        setParentDisposition(disp);
                        setIncomingLetter({
                            id: disp.incoming_letter_id,
                            incoming_number: disp.incoming_number,
                            original_number: disp.original_number,
                            subject: disp.incoming_subject,
                            sender: disp.incoming_sender,
                            received_date: disp.incoming_received_date,
                        });
                    }
                } else if (incomingLetterIdParam) {
                    const letterRes = await api.get(`/incoming-letters/${incomingLetterIdParam}`);
                    setIncomingLetter(letterRes.data?.data || letterRes.data);
                }
            } catch (err: any) {
                console.error(err);
                toast.error(err.response?.data?.error || 'Gagal memuat data disposisi');
            } finally {
                setLoadingData(false);
            }
        };

        fetchData();
    }, [incomingLetterIdParam, parentDispositionIdParam, user?.id]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!incomingLetter?.id) {
            toast.error('Data surat masuk tidak ditemukan');
            return;
        }
        if (!toUserId || !instruction.trim()) {
            toast.error('Penerima disposisi dan instruksi wajib diisi');
            return;
        }

        setSubmitting(true);
        try {
            await api.post('/dispositions', {
                incoming_letter_id: Number(incomingLetter.id),
                parent_disposition_id: parentDispositionIdParam ? Number(parentDispositionIdParam) : null,
                to_user_id: Number(toUserId),
                instruction: instruction.trim(),
                priority,
                deadline: deadline || null,
                notes: notes.trim() || null,
            });
            toast.success('Disposisi berhasil dikirim');
            if (parentDispositionIdParam) {
                navigate(`/admin/dispositions/${parentDispositionIdParam}`);
            } else {
                navigate(`/admin/incoming-letters/${incomingLetter.id}`);
            }
        } catch (err: any) {
            toast.error(err.response?.data?.error || 'Gagal mengirim disposisi');
        } finally {
            setSubmitting(false);
        }
    };

    const backUrl = parentDispositionIdParam
        ? `/admin/dispositions/${parentDispositionIdParam}`
        : incomingLetterIdParam
            ? `/admin/incoming-letters/${incomingLetterIdParam}`
            : '/admin/dispositions';

    if (loadingData) {
        return (
            <AdminLayout>
                <div className="w-full border border-neutral-200 dark:border-neutral-800 rounded-none bg-white dark:bg-neutral-950 p-12 text-center text-sm text-neutral-500 font-mono">
                    <Loader2 className="size-5 animate-spin mx-auto mb-2 text-neutral-400" />
                    Memuat data disposisi...
                </div>
            </AdminLayout>
        );
    }

    return (
        <AdminLayout>
            <FormCard
                title={parentDisposition ? 'Buat Sub-Disposisi' : 'Buat Disposisi Baru'}
                subtitle={
                    parentDisposition
                        ? 'Teruskan atau delegasikan instruksi disposisi ke pegawai lain'
                        : 'Berikan instruksi tindak lanjut atas surat masuk'
                }
                icon={parentDisposition ? GitBranch : Send}
                onBack={() => navigate(backUrl)}
                onSubmit={handleSubmit}
                loading={submitting}
                submitText="Kirim Disposisi"
                onCancel={() => navigate(backUrl)}
            >
                {incomingLetter && (
                    <FormSection title="1. Informasi Surat Masuk" description="Referensi surat yang didisposisikan">
                        <div className="border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-900/40 p-4 rounded-none grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                            <div>
                                <div className="text-neutral-500 uppercase font-semibold tracking-wider mb-1">Nomor Agenda</div>
                                <div className="font-mono font-semibold text-neutral-900 dark:text-white flex items-center gap-1.5">
                                    <Mail className="size-3.5 text-neutral-500" />
                                    {incomingLetter.incoming_number}
                                </div>
                            </div>
                            <div>
                                <div className="text-neutral-500 uppercase font-semibold tracking-wider mb-1">Pengirim</div>
                                <div className="font-medium text-neutral-900 dark:text-white">{incomingLetter.sender}</div>
                            </div>
                            <div>
                                <div className="text-neutral-500 uppercase font-semibold tracking-wider mb-1">Tanggal Diterima</div>
                                <div className="font-mono text-neutral-900 dark:text-white">
                                    {incomingLetter.received_date ? new Date(incomingLetter.received_date).toLocaleDateString('id-ID') : '-'}
                                </div>
                            </div>
                            <div className="md:col-span-3">
                                <div className="text-neutral-500 uppercase font-semibold tracking-wider mb-1">Perihal</div>
                                <div className="font-semibold text-neutral-900 dark:text-white text-sm">{incomingLetter.subject}</div>
                            </div>
                        </div>

                        {parentDisposition && (
                            <div className="mt-3 border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-3.5 rounded-none text-xs space-y-1.5">
                                <div className="flex items-center justify-between">
                                    <span className="font-semibold uppercase tracking-wider text-neutral-600 dark:text-neutral-300">
                                        Disposisi Induk
                                    </span>
                                    <Badge variant="outline" className="rounded-none text-[10px] font-mono uppercase">
                                        Dari: {parentDisposition.from_user_name}
                                    </Badge>
                                </div>
                                <div className="text-sm font-medium text-neutral-900 dark:text-white">
                                    {parentDisposition.instruction}
                                </div>
                            </div>
                        )}
                    </FormSection>
                )}

                <FormSection title="2. Tujuan & Instruksi Disposisi" description="Pilih penerima, prioritas, dan instruksi tindak lanjut">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5 md:col-span-2">
                            <Label className="text-xs font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider block">
                                Tujuan Disposisi (Penerima) <span className="text-rose-500">*</span>
                            </Label>
                            <SearchableSelect
                                value={toUserId}
                                onValueChange={setToUserId}
                                options={users}
                                placeholder="Pilih pegawai penerima disposisi..."
                                searchPlaceholder="Cari nama atau jabatan pegawai..."
                                className="h-9 rounded-none border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-none text-sm"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <Label className="text-xs font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider block">
                                Prioritas <span className="text-rose-500">*</span>
                            </Label>
                            <SearchableSelect
                                value={priority}
                                onValueChange={setPriority}
                                options={[
                                    { value: 'normal', label: 'Normal' },
                                    { value: 'high', label: 'Tinggi' },
                                    { value: 'urgent', label: 'Mendesak' },
                                ]}
                                placeholder="Pilih prioritas..."
                                searchPlaceholder="Cari prioritas..."
                                className="h-9 rounded-none border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-none text-sm"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="deadline" className="text-xs font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider block">
                                Batas Waktu (Opsional)
                            </Label>
                            <Input
                                id="deadline"
                                type="date"
                                value={deadline}
                                onChange={(e) => setDeadline(e.target.value)}
                                className="h-9 rounded-none border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-none text-sm"
                            />
                        </div>

                        <div className="space-y-2 md:col-span-2">
                            <Label htmlFor="instruction" className="text-xs font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider block">
                                Instruksi Disposisi <span className="text-rose-500">*</span>
                            </Label>
                            <div className="flex flex-wrap gap-1.5">
                                {QUICK_INSTRUCTIONS.map((item) => (
                                    <button
                                        key={item}
                                        type="button"
                                        onClick={() => setInstruction(item)}
                                        className={`px-2.5 py-1 text-xs border rounded-none transition-colors ${
                                            instruction === item
                                                ? 'bg-neutral-900 text-white border-neutral-900 dark:bg-white dark:text-neutral-900 dark:border-white font-medium'
                                                : 'bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                                        }`}
                                    >
                                        {item}
                                    </button>
                                ))}
                            </div>
                            <Input
                                id="instruction"
                                required
                                value={instruction}
                                onChange={(e) => setInstruction(e.target.value)}
                                placeholder="Pilih instruksi cepat di atas atau ketik instruksi..."
                                className="h-9 rounded-none border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-none text-sm"
                            />
                        </div>

                        <div className="space-y-1.5 md:col-span-2">
                            <Label htmlFor="notes" className="text-xs font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider block">
                                Catatan Tambahan (Opsional)
                            </Label>
                            <Textarea
                                id="notes"
                                rows={3}
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                                placeholder="Arahan atau catatan tambahan untuk penerima disposisi..."
                                className="rounded-none border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-none text-sm"
                            />
                        </div>
                    </div>
                </FormSection>
            </FormCard>
        </AdminLayout>
    );
}
