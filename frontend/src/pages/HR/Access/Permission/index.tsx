import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import HrLayout from '@/layouts/hr-layout';
import { IndexPage } from '@/components/ui/index-page';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Plus, MoreHorizontal, Edit, Trash2, Key } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/contexts/AuthContext';
import api from '@/lib/api';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

interface Permission {
    id: number;
    name: string;
    description: string;
    module: string;
    action: string;
}

export default function PermissionIndex() {
    const [searchParams, setSearchParams] = useSearchParams();
    const navigate = useNavigate();
    const { hasPermission } = useAuth();
    
    const [data, setData] = useState<Permission[]>([]);
    const [loading, setLoading] = useState(true);

    // Pagination state
    const [page, setPage] = useState(1);
    const [perPage, setPerPage] = useState(10);
    
    // Search state
    const [searchTerm, setSearchTerm] = useState('');

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        setLoading(true);
        try {
            const res = await api.get('/permissions');
            setData(res.data.data || []);
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    // Derived paginated data
    const filteredData = data.filter(item => 
        (item.name?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
        (item.module?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
        (item.action?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
        (item.description?.toLowerCase() || '').includes(searchTerm.toLowerCase())
    );

    const total = filteredData.length;
    const lastPage = Math.ceil(total / perPage) || 1;
    const paginatedData = filteredData.slice((page - 1) * perPage, page * perPage);
    
    const pagination = {
        current_page: page,
        last_page: lastPage,
        per_page: perPage,
        total: total,
        from: total === 0 ? 0 : (page - 1) * perPage + 1,
        to: Math.min(page * perPage, total)
    };

    const [deleteId, setDeleteId] = useState<number | null>(null);
    const [deleting, setDeleting] = useState(false);

    const handleDelete = (id: number) => {
        setDeleteId(id);
    };

    const confirmDelete = async () => {
        if (deleteId === null) return;
        setDeleting(true);
        try {
            await api.delete(`/permissions/${deleteId}`);
            fetchData();
            setDeleteId(null);
        } catch (error) {
            console.error(error);
        } finally {
            setDeleting(false);
        }
    };

    const columns = [
        {
            key: 'name',
            label: 'Nama Permission',
            className: 'w-[240px]',
            render: (row: Permission) => <span className="font-mono font-semibold text-[var(--ink)]">{row.name}</span>,
        },
        {
            key: 'module',
            label: 'Modul',
            className: 'w-[160px]',
            render: (row: Permission) => <Badge variant="secondary">{row.module || '-'}</Badge>,
        },
        {
            key: 'action',
            label: 'Aksi',
            className: 'w-[130px]',
            render: (row: Permission) => <span className="font-mono text-[var(--ink-2)]">{row.action || '-'}</span>,
        },
        {
            key: 'description',
            label: 'Deskripsi',
            render: (row: Permission) => <span className="text-[var(--ink-2)]">{row.description || '-'}</span>,
        },
        {
            key: 'actions',
            label: 'Aksi',
            className: 'w-[100px] text-right',
            render: (row: Permission) => (
                <div className="flex items-center justify-end gap-2">
                    {hasPermission('permission.edit') && (
                        <Button 
                            variant="outline" 
                            size="icon" 
                            className="h-8 w-8 text-blue-500 border-blue-200 hover:bg-blue-50"
                            onClick={() => navigate(`/hr/access/permissions/${row.id}/edit`)}
                            title="Edit"
                        >
                            <Edit className="h-4 w-4" />
                        </Button>
                    )}
                    {hasPermission('permission.delete') && (
                        <Button 
                            variant="outline" 
                            size="icon" 
                            className="h-8 w-8 text-red-500 border-red-200 hover:bg-red-50"
                            onClick={() => handleDelete(row.id)}
                            title="Hapus"
                        >
                            <Trash2 className="h-4 w-4" />
                        </Button>
                    )}
                </div>
            ),
        },
    ];

    return (
        <HrLayout>
            <IndexPage
                title="Daftar Permission"
                description="Kelola hak akses spesifik sistem"
                actions={hasPermission('permission.create') ? [
                    {
                        label: 'Tambah Permission',
                        href: '/hr/access/permissions/create',
                        icon: Plus,
                    },
                ] : undefined}
                data={paginatedData}
                columns={columns}
                pagination={pagination}
                onPageChange={(p) => setPage(p)}
                onPerPageChange={(p) => { setPerPage(p); setPage(1); }}
                searchValue={searchTerm}
                onSearchChange={(v) => { setSearchTerm(v); setPage(1); }}
                emptyMessage="Belum ada data permission"
                emptyIcon={Key}
                isLoading={loading}
            />

            <ConfirmDialog
                open={deleteId !== null}
                onOpenChange={(open) => { if (!open) setDeleteId(null); }}
                title="Hapus Permission"
                description="Yakin ingin menghapus permission ini?"
                variant="destructive"
                confirmText="Hapus"
                loading={deleting}
                onConfirm={confirmDelete}
            />
        </HrLayout>
    );
}
