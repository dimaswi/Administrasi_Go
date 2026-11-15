import { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { IndexPage } from '@/components/ui/index-page';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Eye, CheckCircle } from 'lucide-react';
import AdminLayout from '@/layouts/admin-layout';
import { getApiUrl } from '@/lib/api';

interface DispositionWithDetails {
    id: number;
    incoming_letter_id: number;
    from_user_id: number;
    to_user_id: number;
    instruction: string;
    priority: string;
    deadline?: string;
    status: string;
    created_at: string;
    from_user_name: string;
    incoming_number: string;
    incoming_subject: string;
    incoming_sender: string;
    incoming_received_date: string;
    incoming_classification: string;
    child_count?: number;
}

export default function DispositionIndex() {
    const [searchParams, setSearchParams] = useSearchParams();
    const navigate = useNavigate();

    const [dispositions, setDispositions] = useState<DispositionWithDetails[]>([]);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(false);

    const currentPage = parseInt(searchParams.get('page') || '1', 10);
    const perPage = parseInt(searchParams.get('per_page') || '10', 10);
    const statusQuery = searchParams.get('status') || '';
    const priorityQuery = searchParams.get('priority') || '';
    const searchQuery = searchParams.get('search') || '';

    const fetchDispositions = async () => {
        setLoading(true);
        try {
            const token = localStorage.getItem('token');
            const queryParams = new URLSearchParams({
                page: currentPage.toString(),
                per_page: perPage.toString(),
                status: statusQuery,
                priority: priorityQuery,
                search: searchQuery,
            }).toString();

            const res = await fetch(getApiUrl(`/api/dispositions?${queryParams}`), {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });
            const data = await res.json();
            if (res.ok) {
                setDispositions(data.data || []);
                setTotal(data.total || 0);
            } else {
                console.error("Failed to fetch dispositions:", data.error);
            }
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDispositions();
    }, [currentPage, perPage, statusQuery, priorityQuery, searchQuery]);

    const handlePageChange = (page: number) => {
        setSearchParams(prev => {
            prev.set('page', page.toString());
            return prev;
        });
    };

    const handleFilterChange = (key: string, value: string) => {
        setSearchParams(prev => {
            if (value) prev.set(key, value);
            else prev.delete(key);
            prev.set('page', '1');
            return prev;
        });
    };

    const handlePerPageChange = (perPageVal: number) => {
        setSearchParams(prev => {
            prev.set('per_page', perPageVal.toString());
            prev.set('page', '1');
            return prev;
        });
    };

    const handleFilterReset = () => {
        setSearchParams(new URLSearchParams());
    };

    const markAsRead = async (id: number) => {
        try {
            const token = localStorage.getItem('token');
            const res = await fetch(getApiUrl(`/api/dispositions/${id}/status`), {
                method: 'PUT',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ status: 'read' })
            });
            if (res.ok) {
                fetchDispositions();
            }
        } catch (error) {
            console.error(error);
        }
    };

    const columns = [
        {
            label: 'Surat',
            key: 'incoming_number',
            render: (item: DispositionWithDetails) => (
                <div className="max-w-[200px]">
                    <div className="font-medium text-blue-600 cursor-pointer hover:underline" onClick={() => navigate(`/admin/incoming-letters/${item.incoming_letter_id}`)}>
                        {item.incoming_number}
                    </div>
                    <div className="text-xs text-muted-foreground truncate" title={item.incoming_subject}>{item.incoming_subject}</div>
                    <div className="text-xs text-muted-foreground mt-1">Pengirim: {item.incoming_sender}</div>
                </div>
            )
        },
        {
            label: 'Dari',
            key: 'from_user_name',
            render: (item: DispositionWithDetails) => (
                <div>
                    <div className="font-medium">{item.from_user_name}</div>
                    <div className="text-xs text-muted-foreground">{new Date(item.created_at).toLocaleDateString('id-ID')}</div>
                </div>
            )
        },
        {
            label: 'Instruksi',
            key: 'instruction',
            render: (item: DispositionWithDetails) => {
                const isOverdue = item.deadline && item.status !== 'completed' && new Date(item.deadline) < new Date(new Date().toDateString());
                return (
                    <div className="max-w-[260px]">
                        <div className="text-sm font-medium text-neutral-900 dark:text-white">{item.instruction}</div>
                        <div className="flex flex-wrap items-center gap-2 mt-1">
                            {item.deadline && (
                                <span className={`text-[11px] font-mono ${isOverdue ? 'text-rose-600 font-semibold' : 'text-neutral-500'}`}>
                                    Batas: {new Date(item.deadline).toLocaleDateString('id-ID')}
                                    {isOverdue ? ' (Terlambat)' : ''}
                                </span>
                            )}
                            {(item.child_count || 0) > 0 && (
                                <Badge variant="outline" className="rounded-none text-[10px] font-mono px-1.5 py-0">
                                    {item.child_count} Sub-Disposisi
                                </Badge>
                            )}
                        </div>
                    </div>
                );
            }
        },
        {
            label: 'Prioritas & Status',
            key: 'priority',
            render: (item: DispositionWithDetails) => {
                const statusMap: Record<string, { label: string, variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
                    'pending': { label: 'Menunggu', variant: 'destructive' },
                    'read': { label: 'Sudah Dibaca', variant: 'secondary' },
                    'in_progress': { label: 'Dalam Proses', variant: 'outline' },
                    'completed': { label: 'Selesai', variant: 'default' }
                };
                const mappedStatus = statusMap[item.status] || { label: item.status, variant: 'outline' };

                const priorityMap: Record<string, { label: string; cls: string }> = {
                    'normal': { label: 'Normal', cls: 'bg-neutral-100 text-neutral-700 border-neutral-200 dark:bg-neutral-800 dark:text-neutral-300 dark:border-neutral-700' },
                    'high': { label: 'Tinggi', cls: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800' },
                    'urgent': { label: 'Mendesak', cls: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800' }
                };
                const pInfo = priorityMap[item.priority] || priorityMap['normal'];

                return (
                    <div className="flex flex-col gap-1.5 items-start">
                        <Badge variant={mappedStatus.variant} className="rounded-none text-[10px] uppercase">
                            {mappedStatus.label}
                        </Badge>
                        <span className={`text-[10px] px-2 py-0.5 rounded-none border font-mono uppercase font-medium ${pInfo.cls}`}>
                            {pInfo.label}
                        </span>
                    </div>
                );
            }
        },
        {
            label: 'Aksi',
            key: 'id',
            className: 'w-[120px] text-right',
            render: (item: DispositionWithDetails) => (
                <div className="flex items-center justify-end gap-1.5">
                    {item.status === 'pending' && (
                        <Button
                            variant="outline"
                            size="icon"
                            className="h-8 w-8 rounded-none border-neutral-200 dark:border-neutral-800 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                            onClick={() => markAsRead(item.id)}
                            title="Tandai Dibaca"
                        >
                            <CheckCircle className="h-4 w-4" />
                        </Button>
                    )}
                    <Button
                        variant="outline"
                        size="icon"
                        className="h-8 w-8 rounded-none border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                        onClick={() => navigate(`/admin/dispositions/${item.id}`)}
                        title="Lihat Detail Disposisi"
                    >
                        <Eye className="h-4 w-4" />
                    </Button>
                </div>
            )
        }
    ];

    return (
        <AdminLayout>
            <IndexPage
                title="Kotak Disposisi"
                description="Daftar disposisi surat yang ditugaskan kepada Anda."
                data={dispositions}
                columns={columns}
                pagination={{
                    current_page: currentPage,
                    per_page: perPage,
                    total: total,
                    last_page: Math.ceil(total / perPage) || 1,
                    from: total === 0 ? 0 : (currentPage - 1) * perPage + 1,
                    to: Math.min(currentPage * perPage, total)
                }}
                onPageChange={handlePageChange}
                onPerPageChange={handlePerPageChange}
                searchValue={searchQuery}
                onSearchChange={(v) => handleFilterChange('search', v)}
                isLoading={loading}
                emptyMessage="Tidak ada disposisi untuk Anda."
                filterFields={[
                    {
                        key: 'status',
                        label: 'Status',
                        type: 'select',
                        placeholder: 'Semua Status',
                        options: [
                            { value: 'pending', label: 'Menunggu' },
                            { value: 'read', label: 'Sudah Dibaca' },
                            { value: 'in_progress', label: 'Dalam Proses' },
                            { value: 'completed', label: 'Selesai' }
                        ]
                    },
                    {
                        key: 'priority',
                        label: 'Prioritas',
                        type: 'select',
                        placeholder: 'Semua Prioritas',
                        options: [
                            { value: 'normal', label: 'Normal' },
                            { value: 'high', label: 'Tinggi' },
                            { value: 'urgent', label: 'Mendesak' }
                        ]
                    }
                ]}
                filterValues={{
                    status: statusQuery,
                    priority: priorityQuery,
                }}
                onFilterChange={handleFilterChange}
                onFilterReset={handleFilterReset}
            />
        </AdminLayout>
    );
}
