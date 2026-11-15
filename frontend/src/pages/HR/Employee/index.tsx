import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import HrLayout from '@/layouts/hr-layout';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { IndexPage } from '@/components/ui/index-page';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogClose,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { SearchableSelect } from '@/components/SearchableSelect';
import { toast } from 'sonner';
import { Plus, MoreHorizontal, Edit, Trash2, Eye, Users, Key } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import api from '@/lib/api';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

interface Employee {
    id: number;
    employee_id: string;
    first_name: string;
    last_name?: string;
    gender: string;
    status: string;
    email?: string;
    phone?: string;
    user_id?: number | null;
}

export default function EmployeeIndex() {
    const [searchParams, setSearchParams] = useSearchParams();
    const navigate = useNavigate();
    const { hasPermission } = useAuth();
    
    // State
    const [data, setData] = useState<Employee[]>([]);
    const [pagination, setPagination] = useState({
        current_page: 1,
        last_page: 1,
        per_page: 10,
        total: 0,
        from: 0,
        to: 0
    });
    const [loading, setLoading] = useState(true);

    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [employeeToDelete, setEmployeeToDelete] = useState<Employee | null>(null);

    // Account Modal
    const [accountModalOpen, setAccountModalOpen] = useState(false);
    const [selectedEmployeeForAccount, setSelectedEmployeeForAccount] = useState<Employee | null>(null);
    const [accountPassword, setAccountPassword] = useState("");
    const [accountPasswordConfirm, setAccountPasswordConfirm] = useState("");
    const [accountRoleId, setAccountRoleId] = useState<number>(2); // Default to 'user' or 'pegawai'
    const [accountSubmitting, setAccountSubmitting] = useState(false);
    const [roles, setRoles] = useState<any[]>([]);
    const [users, setUsers] = useState<any[]>([]);
    const [accountLinkMode, setAccountLinkMode] = useState<"new"|"link">("new");
    const [selectedUserIdToLink, setSelectedUserIdToLink] = useState("");

    // Check Role
    const [isAdmin, setIsAdmin] = useState(false);

    useEffect(() => {
        const token = localStorage.getItem('token');
        if (token) {
            try {
                // JWT base64url might need padding before atob
                let base64Url = token.split('.')[1];
                let base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
                let jsonPayload = decodeURIComponent(atob(base64).split('').map(function(c) {
                    return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
                }).join(''));

                const decoded = JSON.parse(jsonPayload);
                console.log("Decoded Token:", decoded); // debug log

                // role_id 1 (administrator) or 7 (admin)
                if (Number(decoded.role_id) === 1 || Number(decoded.role_id) === 7) {
                    setIsAdmin(true);
                } else {
                    console.log("Bukan admin, role_id:", decoded.role_id);
                }
            } catch (e) {
                console.error("Gagal parse JWT:", e);
            }
        }
        fetchData();
        fetchRoles();
        fetchUsers();
    }, [searchParams]);

    const fetchRoles = async () => {
        try {
            const res = await api.get('/roles');
            setRoles(res.data?.data || []);
        } catch (e) {
            console.error("Failed to fetch roles", e);
        }
    };

    const fetchUsers = async () => {
        try {
            const res = await api.get('/users?perPage=1000');
            setUsers(res.data?.data || []);
        } catch (e) {
            console.error("Failed to fetch users", e);
        }
    };

    const [filterValues, setFilterValues] = useState({
        search: searchParams.get('search') || '',
    });



    const fetchData = async () => {
        setLoading(true);
        try {
            const page = searchParams.get('page') || '1';
            const perPage = searchParams.get('perPage') || '10';
            const search = searchParams.get('search') || '';

            const res = await api.get(`/employees?page=${page}&perPage=${perPage}&search=${search}`);
            setData(res.data.data);
            setPagination({
                current_page: res.data.current_page,
                last_page: res.data.last_page,
                per_page: res.data.per_page,
                total: res.data.total,
                from: res.data.from,
                to: res.data.to,
            });
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    const handleFilterChange = (key: string, value: string) => {
        setFilterValues(prev => ({ ...prev, [key]: value }));
    };

    const handleFilterSubmit = () => {
        const params = new URLSearchParams(searchParams);
        if (filterValues.search) params.set('search', filterValues.search);
        else params.delete('search');
        
        params.set('page', '1');
        setSearchParams(params);
    };

    const handleFilterReset = () => {
        setFilterValues({ search: '' });
        setSearchParams(new URLSearchParams());
    };

    const handlePageChange = (page: number) => {
        const params = new URLSearchParams(searchParams);
        params.set('page', page.toString());
        setSearchParams(params);
    };

    const handlePerPageChange = (perPage: number) => {
        const params = new URLSearchParams(searchParams);
        params.set('perPage', perPage.toString());
        params.set('page', '1');
        setSearchParams(params);
    };

    const handleDeleteClick = (emp: Employee) => {
        setEmployeeToDelete(emp);
        setDeleteDialogOpen(true);
    };

    const handleDeleteConfirm = () => {
        if (employeeToDelete) {
            // Call API delete here...
            setDeleteDialogOpen(false);
            setEmployeeToDelete(null);
            fetchData();
        }
    };

    const handleManageAccountClick = (emp: Employee) => {
        setSelectedEmployeeForAccount(emp);
        setAccountPassword("");
        setAccountPasswordConfirm("");
        setAccountLinkMode("new");
        setSelectedUserIdToLink("");

        // Populate role from linked user or default
        const linkedUser = users.find(u => u.id === emp.user_id);
        if (linkedUser && linkedUser.role_id) {
            setAccountRoleId(linkedUser.role_id);
        } else if (roles.length > 0) {
            setAccountRoleId(roles[0].id);
        } else {
            setAccountRoleId(0);
        }

        setAccountModalOpen(true);
    };

    const handleAccountSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedEmployeeForAccount) return;

        let payload: any = {};
        if (!selectedEmployeeForAccount.user_id && accountLinkMode === "link") {
            if (!selectedUserIdToLink) {
                toast.error("Pilih user yang ingin ditautkan!");
                return;
            }
            payload = { user_id: parseInt(selectedUserIdToLink) };
        } else {
            if (!selectedEmployeeForAccount.user_id && (!accountRoleId || accountRoleId <= 0)) {
                toast.error("Silakan pilih Role Akses terlebih dahulu!");
                return;
            }
            if (accountPassword !== accountPasswordConfirm) {
                toast.error("Password dan Konfirmasi Password tidak cocok!");
                return;
            }
            payload = {
                password: accountPassword,
                role_id: accountRoleId > 0 ? accountRoleId : undefined
            };
        }

        setAccountSubmitting(true);
        try {
            await api.post(`/employees/${selectedEmployeeForAccount.id}/account`, payload);
            toast.success(
                selectedEmployeeForAccount.user_id 
                ? "Password dan role berhasil diupdate!" 
                : (accountLinkMode === "link" ? "Akun berhasil ditautkan!" : "Akun berhasil dibuat dan disambungkan!")
            );
            setAccountModalOpen(false);
            fetchData();
            fetchUsers();
        } catch (error: any) {
            toast.error(error.response?.data?.error || "Gagal mengelola akun");
        } finally {
            setAccountSubmitting(false);
        }
    };

    const [unlinkConfirmOpen, setUnlinkConfirmOpen] = useState(false);

    const handleUnlinkAccount = () => {
        if (!selectedEmployeeForAccount) return;
        setUnlinkConfirmOpen(true);
    };

    const confirmUnlinkAccount = async () => {
        if (!selectedEmployeeForAccount) return;
        setAccountSubmitting(true);
        try {
            await api.post(`/employees/${selectedEmployeeForAccount.id}/account`, { action: "unlink" });
            toast.success("Tautan akun berhasil dilepaskan!");
            setUnlinkConfirmOpen(false);
            setAccountModalOpen(false);
            fetchData();
        } catch (error: any) {
            toast.error(error.response?.data?.error || "Gagal melepaskan tautan akun");
        } finally {
            setAccountSubmitting(false);
        }
    };

    const columns = [
        {
            key: 'employee_id',
            label: 'NIP',
            className: 'w-[200px]',
            render: (emp: Employee) => (
                <span className="font-mono text-sm">{emp.employee_id}</span>
            ),
        },
        {
            key: 'name',
            label: 'Nama Pegawai',
            className: 'w-[200px]',
            render: (emp: Employee) => (
                <div className="flex items-center">
                    <div className="h-8 w-8 rounded-full bg-violet-100 flex items-center justify-center text-violet-600 font-bold text-xs">
                        {emp.first_name.charAt(0)}{emp.last_name ? emp.last_name.charAt(0) : ''}
                    </div>
                    <div className="ml-3">
                        <div className="font-medium text-sm">{emp.first_name} {emp.last_name || ''}</div>
                    </div>
                </div>
            ),
        },
        {
            key: 'user_account',
            label: 'Akun Terhubung',
            className: 'w-[220px]',
            render: (emp: Employee) => {
                const linkedUser = users.find(u => u.id === emp.user_id);
                const role = roles.find(r => r.id === linkedUser?.role_id);

                return emp.user_id ? (
                    <div 
                        className={`flex flex-col gap-0.5 items-start ${isAdmin ? 'cursor-pointer group' : ''}`}
                        onClick={() => isAdmin && handleManageAccountClick(emp)}
                        title={isAdmin ? "Klik untuk kelola akun terhubung" : undefined}
                    >
                        <div className="flex items-center gap-1.5 flex-wrap">
                            <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[11px] font-medium py-0.5 px-2 flex items-center gap-1 group-hover:bg-emerald-100 transition-colors">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                Terhubung
                            </Badge>
                            {role?.name && (
                                <span className="text-[10px] text-muted-foreground font-mono bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                                    {role.name}
                                </span>
                            )}
                        </div>
                        <span className="text-xs font-mono text-slate-700 truncate max-w-[200px]">
                            {linkedUser?.name || linkedUser?.nip || `User #${emp.user_id}`}
                        </span>
                    </div>
                ) : (
                    <div 
                        className={isAdmin ? 'cursor-pointer inline-block' : 'inline-block'}
                        onClick={() => isAdmin && handleManageAccountClick(emp)}
                        title={isAdmin ? "Klik untuk menautkan akun user" : undefined}
                    >
                        <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 text-[11px] font-medium py-0.5 px-2 hover:bg-amber-100 transition-colors">
                            Belum Terhubung
                        </Badge>
                    </div>
                );
            },
        },
        {
            key: 'status',
            label: 'Status',
            className: 'w-[200px]',
            render: (emp: Employee) => (
                emp.status === 'active' ? (
                    <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                        Aktif
                    </Badge>
                ) : (
                    <Badge variant="outline" className="bg-gray-50 text-gray-700 border-gray-200">
                        {emp.status}
                    </Badge>
                )
            ),
        },
        {
            key: 'actions',
            label: '',
            className: 'w-[150px] text-right',
            render: (emp: Employee) => (
                <div className="flex items-center justify-end gap-2">
                    {(isAdmin || hasPermission('employee.manage_account')) && (
                        <Button 
                            variant="outline" 
                            size="icon" 
                            className="h-8 w-8 text-amber-500 border-amber-200 hover:bg-amber-50"
                            onClick={() => handleManageAccountClick(emp)}
                            title={emp.user_id ? "Ubah Password Akun" : "Buat Akun"}
                        >
                            <Key className="h-4 w-4" />
                        </Button>
                    )}
                    {hasPermission('employee.view') && (
                        <Button 
                            variant="outline" 
                            size="icon" 
                            className="h-8 w-8 text-indigo-500 border-indigo-200 hover:bg-indigo-50"
                            onClick={() => navigate(`/hr/employees/${emp.id}`)}
                            title="Lihat Detail"
                        >
                            <Eye className="h-4 w-4" />
                        </Button>
                    )}
                    {hasPermission('employee.edit') && (
                        <Button 
                            variant="outline" 
                            size="icon" 
                            className="h-8 w-8 text-blue-500 border-blue-200 hover:bg-blue-50"
                            onClick={() => navigate(`/hr/employees/${emp.id}/edit`)}
                            title="Edit"
                        >
                            <Edit className="h-4 w-4" />
                        </Button>
                    )}
                    {hasPermission('employee.delete') && (
                        <Button 
                            variant="outline" 
                            size="icon" 
                            className="h-8 w-8 text-red-500 border-red-200 hover:bg-red-50"
                            onClick={() => handleDeleteClick(emp)}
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
                title="Pegawai"
                description="Kelola data pegawai"
                actions={hasPermission('employee.create') ? [
                    {
                        label: 'Tambah Pegawai',
                        href: '/hr/employees/create',
                        icon: Plus,
                    },
                ] : undefined}
                data={data}
                columns={columns}
                pagination={pagination}
                onPageChange={handlePageChange}
                onPerPageChange={handlePerPageChange}
                searchValue={filterValues.search}
                searchPlaceholder="Cari NIP, nama..."
                onSearchChange={(val: string) => handleFilterChange('search', val)}
                onFilterSubmit={handleFilterSubmit}
                onFilterReset={handleFilterReset}
                emptyMessage="Belum ada data pegawai"
                emptyIcon={Users}
                isLoading={loading}
            />

            {/* Delete Confirmation Dialog */}
            <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Hapus Pegawai</DialogTitle>
                        <DialogDescription>
                            Apakah Anda yakin ingin menghapus data pegawai ini? Tindakan ini tidak dapat dibatalkan.
                        </DialogDescription>
                    </DialogHeader>
                    {employeeToDelete && (
                        <div className="py-4">
                            <div className="rounded-lg bg-muted p-4">
                                <p className="text-sm font-medium">{employeeToDelete.first_name} {employeeToDelete.last_name}</p>
                                <p className="text-sm text-muted-foreground">NIP: {employeeToDelete.employee_id}</p>
                            </div>
                        </div>
                    )}
                    <DialogFooter>
                        <Button
                            variant="outline"
                            onClick={() => {
                                setDeleteDialogOpen(false);
                                setEmployeeToDelete(null);
                            }}
                        >
                            Batal
                        </Button>
                        <Button variant="destructive" onClick={handleDeleteConfirm}>
                            <Trash2 className="h-4 w-4 mr-1.5" />
                            Hapus
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Account Manager Dialog */}
            <Dialog open={accountModalOpen} onOpenChange={setAccountModalOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>
                            {selectedEmployeeForAccount?.user_id ? "Pengaturan Akun" : "Buat Akun Baru"}
                        </DialogTitle>
                        <DialogDescription>
                            {selectedEmployeeForAccount?.user_id 
                                ? (
                                    <div className="mt-2 space-y-1">
                                        <p>Karyawan ini telah ditautkan ke akun user:</p>
                                        <p className="font-semibold text-primary">
                                            {users.find(u => u.id === selectedEmployeeForAccount.user_id)?.name || "Unknown"} 
                                            {" "}
                                            ({users.find(u => u.id === selectedEmployeeForAccount.user_id)?.nip || selectedEmployeeForAccount.employee_id})
                                        </p>
                                        <p className="text-xs pt-1">Anda dapat mereset kredensialnya di bawah ini.</p>
                                    </div>
                                ) 
                                : "Buat akun untuk karyawan ini. NIP akan digunakan sebagai username default."}
                        </DialogDescription>
                    </DialogHeader>
                    
                    {selectedEmployeeForAccount && (
                        <form onSubmit={handleAccountSubmit} className="space-y-4 py-2">
                            {!selectedEmployeeForAccount.user_id && (
                                <div className="space-y-2">
                                    <Label>Pilihan Akun</Label>
                                    <div className="flex gap-4">
                                        <label className="flex items-center gap-2 cursor-pointer">
                                            <input 
                                                type="radio" 
                                                name="linkMode" 
                                                checked={accountLinkMode === 'new'} 
                                                onChange={() => setAccountLinkMode('new')} 
                                            />
                                            <span className="text-sm">Buat Akun Baru</span>
                                        </label>
                                        <label className="flex items-center gap-2 cursor-pointer">
                                            <input 
                                                type="radio" 
                                                name="linkMode" 
                                                checked={accountLinkMode === 'link'} 
                                                onChange={() => setAccountLinkMode('link')} 
                                            />
                                            <span className="text-sm">Tautkan User yang Ada</span>
                                        </label>
                                    </div>
                                </div>
                            )}

                            {(!selectedEmployeeForAccount.user_id && accountLinkMode === 'link') ? (
                                <div className="space-y-2">
                                    <Label>Pilih User Lama</Label>
                                    <SearchableSelect 
                                        value={selectedUserIdToLink}
                                        onValueChange={setSelectedUserIdToLink}
                                        placeholder="Cari user yang ingin ditautkan..."
                                        options={users.map(u => ({ 
                                            value: u.id.toString(), 
                                            label: `${u.name || ''} ${u.nip ? `(${u.nip})` : ''}` 
                                        }))}
                                    />
                                    <p className="text-xs text-muted-foreground">Karyawan akan menggunakan kredensial dari User ini.</p>
                                </div>
                            ) : (
                                <>
                                    <div className="space-y-1.5">
                                        <Label>Username / NIP</Label>
                                        <Input 
                                            value={selectedEmployeeForAccount?.user_id ? (users.find(u => u.id === selectedEmployeeForAccount.user_id)?.nip || selectedEmployeeForAccount.employee_id) : selectedEmployeeForAccount.employee_id} 
                                            readOnly 
                                            className="bg-muted text-muted-foreground cursor-not-allowed border-dashed focus-visible:ring-0"
                                        />
                                        <p className="text-xs text-muted-foreground">Username tidak dapat diubah dari sini.</p>
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label>Password Baru</Label>
                                        <Input 
                                            type="password" 
                                            placeholder="Masukkan password..." 
                                            value={accountPassword}
                                            onChange={(e) => setAccountPassword(e.target.value)}
                                            required
                                            minLength={6}
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label>Konfirmasi Password</Label>
                                        <Input 
                                            type="password" 
                                            placeholder="Ulangi password..." 
                                            value={accountPasswordConfirm}
                                            onChange={(e) => setAccountPasswordConfirm(e.target.value)}
                                            required
                                            minLength={6}
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label>Role Akses</Label>
                                        <SearchableSelect 
                                            value={accountRoleId && accountRoleId > 0 ? accountRoleId.toString() : ""}
                                            onValueChange={(val) => setAccountRoleId(Number(val))}
                                            placeholder="Pilih Role..."
                                            options={roles.map(r => ({ value: r.id.toString(), label: r.name }))}
                                        />
                                    </div>
                                </>
                            )}

                            <div className="pt-4 flex flex-col-reverse sm:flex-row sm:justify-between sm:space-x-2">
                                <div>
                                    {selectedEmployeeForAccount.user_id && (
                                        <Button 
                                            type="button" 
                                            variant="destructive" 
                                            onClick={handleUnlinkAccount} 
                                            disabled={accountSubmitting}
                                            className="w-full sm:w-auto mt-2 sm:mt-0"
                                        >
                                            Lepaskan Tautan Akun
                                        </Button>
                                    )}
                                </div>
                                <div className="flex gap-2 justify-end w-full sm:w-auto">
                                    <DialogClose render={<Button type="button" variant="outline">Batal</Button>} />
                                    <Button type="submit" disabled={accountSubmitting}>
                                        {accountSubmitting ? "Memproses..." : "Simpan"}
                                    </Button>
                                </div>
                            </div>
                        </form>
                    )}
                </DialogContent>
            </Dialog>

            <ConfirmDialog
                open={unlinkConfirmOpen}
                onOpenChange={setUnlinkConfirmOpen}
                title="Lepaskan Tautan Akun"
                description="Apakah Anda yakin ingin melepaskan tautan akun ini dari karyawan? Karyawan ini tidak akan bisa login lagi sebelum ditautkan kembali."
                variant="destructive"
                confirmText="Lepaskan Tautan"
                loading={accountSubmitting}
                onConfirm={confirmUnlinkAccount}
            />
        </HrLayout>
    );
}
