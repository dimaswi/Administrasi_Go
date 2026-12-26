import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import HrLayout from '@/layouts/hr-layout';
import { IndexPage } from '@/components/ui/index-page';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Plus, MoreHorizontal, Edit, Trash2, Shield, ShieldCheck } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import api from '@/lib/api';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

interface Role {
    id: number;
    name: string;
    description: string;
}

export default function RoleIndex() {
    const [searchParams, setSearchParams] = useSearchParams();
    const navigate = useNavigate();
    const { hasPermission } = useAuth();
    
    const [data, setData] = useState<Role[]>([]);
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
            const res = await api.get('/roles');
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
            await api.delete(`/roles/${deleteId}`);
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
            label: 'Nama Role',
            className: 'w-[220px]',
            render: (row: Role) => <span className="font-mono font-semibold text-[var(--ink)]">{row.name}</span>,
        },
        {
            key: 'description',
            label: 'Deskripsi',
            render: (row: Role) => <span className="text-[var(--ink-2)]">{row.description || '-'}</span>,
        },
        {
            key: 'actions',
            label: 'Aksi',
            className: 'w-[120px] text-right',
            render: (row: Role) => (
                <div className="flex items-center justify-end gap-2">
                    {hasPermission('role.manage_permissions') && (
                        <Button 
                            variant="outline" 
                            size="icon" 
                            className="h-8 w-8 text-amber-500 border-amber-200 hover:bg-amber-50"
                            onClick={() => navigate(`/hr/access/roles/${row.id}/permissions`)}
                            title="Atur Hak Akses"
                        >
                            <ShieldCheck className="h-4 w-4" />
                        </Button>
                    )}
                    {hasPermission('role.edit') && (
                        <Button 
                            variant="outline" 
                            size="icon" 
                            className="h-8 w-8 text-blue-500 border-blue-200 hover:bg-blue-50"
                            onClick={() => navigate(`/hr/access/roles/${row.id}/edit`)}
                            title="Edit"
                        >
                            <Edit className="h-4 w-4" />
                        </Button>
                    )}
                    {hasPermission('role.delete') && (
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
                title="Daftar Role"
                description="Kelola peran dan grup otorisasi pengguna"
                actions={hasPermission('role.create') ? [
                    {
                        label: 'Tambah Role',
                        href: '/hr/access/roles/create',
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
                emptyMessage="Belum ada data role"
                emptyIcon={Shield}
                isLoading={loading}
            />

            <ConfirmDialog
                open={deleteId !== null}
                onOpenChange={(open) => { if (!open) setDeleteId(null); }}
                title="Hapus Role"
                description="Yakin ingin menghapus role ini?"
                variant="destructive"
                confirmText="Hapus"
                loading={deleting}
                onConfirm={confirmDelete}
            />
        </HrLayout>
    );
}
