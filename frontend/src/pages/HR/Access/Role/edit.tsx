import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import HrLayout from '@/layouts/hr-layout';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Shield, ShieldCheck } from 'lucide-react';
import api from '@/lib/api';
import { FormCard, FormSection } from '@/components/ui/form-card';
import { RolePermissionPicker, type RolePermissionItem } from '@/components/RolePermissionPicker';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

export default function RoleEdit() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { hasPermission } = useAuth();
    const canManagePermissions = hasPermission('role.manage_permissions');

    const [loading, setLoading] = useState(false);
    const [permLoading, setPermLoading] = useState(false);
    const [permissions, setPermissions] = useState<RolePermissionItem[]>([]);
    const [assignedIds, setAssignedIds] = useState<Set<number>>(new Set());

    const [formData, setFormData] = useState({
        name: '',
        description: ''
    });

    useEffect(() => {
        const fetchData = async () => {
            try {
                const res = await api.get(`/roles/${id}`);
                const role = res.data.data;
                setFormData({
                    name: role.name || '',
                    description: role.description || ''
                });

                if (canManagePermissions) {
                    setPermLoading(true);
                    try {
                        const [permRes, assignedRes] = await Promise.all([
                            api.get('/permissions'),
                            api.get(`/roles/${id}/permissions`),
                        ]);
                        setPermissions(permRes.data.data || []);
                        setAssignedIds(new Set(assignedRes.data.data || []));
                    } finally {
                        setPermLoading(false);
                    }
                }
            } catch (err) {
                console.error(err);
                toast.error('Gagal memuat data role');
            }
        };
        fetchData();
    }, [id, canManagePermissions]);

    const handleToggle = (permId: number) => {
        setAssignedIds(prev => {
            const next = new Set(prev);
            if (next.has(permId)) {
                next.delete(permId);
            } else {
                next.add(permId);
            }
            return next;
        });
    };

    const handleSelectAllModule = (perms: RolePermissionItem[], selectAll: boolean) => {
        setAssignedIds(prev => {
            const next = new Set(prev);
            perms.forEach(p => {
                if (selectAll) {
                    next.add(p.id);
                } else {
                    next.delete(p.id);
                }
            });
            return next;
        });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        try {
            await api.put(`/roles/${id}`, formData);
            if (canManagePermissions) {
                await api.put(`/roles/${id}/permissions`, {
                    permission_ids: Array.from(assignedIds)
                });
            }
            toast.success('Role berhasil diperbarui');
            navigate('/hr/access/roles');
        } catch (error) {
            console.error(error);
            toast.error('Gagal memperbarui role');
        } finally {
            setLoading(false);
        }
    };

    return (
        <HrLayout>
            <FormCard
                title="Edit Role"
                subtitle="Perbarui nama peran dan deskripsi wewenang akses"
                icon={Shield}
                onBack={() => navigate('/hr/access/roles')}
                headerActions={
                    canManagePermissions ? (
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => navigate(`/hr/access/roles/${id}/permissions`)}
                            className="h-8 px-3 rounded-none border-neutral-200 dark:border-neutral-800 shadow-none text-xs font-semibold gap-1.5"
                        >
                            <ShieldCheck className="h-3.5 w-3.5 text-amber-500" />
                            Halaman Khusus Hak Akses
                        </Button>
                    ) : undefined
                }
                onSubmit={handleSubmit}
                loading={loading}
                submitText="Simpan Perubahan"
                onCancel={() => navigate('/hr/access/roles')}
            >
                <FormSection title="1. Identitas Role" description="Nama pengenal unik dan keterangan tujuan peran">
                    <div className="space-y-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="name" className="text-xs font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider block">
                                Nama Role <span className="text-rose-500">*</span>
                            </Label>
                            <Input
                                id="name"
                                required
                                value={formData.name}
                                onChange={e => setFormData({ ...formData, name: e.target.value })}
                                className="h-9 rounded-none border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-none text-sm font-mono"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="description" className="text-xs font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider block">
                                Deskripsi Peran
                            </Label>
                            <Textarea
                                id="description"
                                value={formData.description}
                                onChange={e => setFormData({ ...formData, description: e.target.value })}
                                rows={3}
                                className="rounded-none border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-none text-sm"
                            />
                        </div>
                    </div>
                </FormSection>

                {canManagePermissions && (
                    <FormSection
                        title={`2. Pemilihan Permission (${assignedIds.size} aktif)`}
                        description="Pilih modul & aksi yang diizinkan untuk role ini"
                    >
                        <RolePermissionPicker
                            permissions={permissions}
                            assignedIds={assignedIds}
                            loading={permLoading}
                            onToggle={handleToggle}
                            onSelectAllModule={handleSelectAllModule}
                        />
                    </FormSection>
                )}
            </FormCard>
        </HrLayout>
    );
}
