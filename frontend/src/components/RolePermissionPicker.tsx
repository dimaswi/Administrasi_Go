import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Search } from 'lucide-react';

export interface RolePermissionItem {
    id: number;
    name: string;
    display_name: string;
    description: string;
    module: string;
}

interface RolePermissionPickerProps {
    permissions: RolePermissionItem[];
    assignedIds: Set<number>;
    loading?: boolean;
    onToggle: (permId: number) => void;
    onSelectAllModule: (perms: RolePermissionItem[], selectAll: boolean) => void;
}

export function RolePermissionPicker({
    permissions,
    assignedIds,
    loading = false,
    onToggle,
    onSelectAllModule,
}: RolePermissionPickerProps) {
    const [search, setSearch] = useState('');

    const filteredPermissions = permissions.filter((p) => {
        const q = search.trim().toLowerCase();
        if (!q) return true;
        return (
            p.name.toLowerCase().includes(q) ||
            p.display_name.toLowerCase().includes(q) ||
            (p.description || '').toLowerCase().includes(q) ||
            (p.module || '').toLowerCase().includes(q)
        );
    });

    const groupedPermissions = filteredPermissions.reduce((acc, curr) => {
        const mod = curr.module || 'Lainnya';
        if (!acc[mod]) acc[mod] = [];
        acc[mod].push(curr);
        return acc;
    }, {} as Record<string, RolePermissionItem[]>);

    return (
        <div className="space-y-4">
            <div className="relative max-w-sm">
                <Search className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
                <Input
                    type="text"
                    placeholder="Cari permission atau modul..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="h-9 pl-8 rounded-none border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-none text-xs"
                />
            </div>

            {loading ? (
                <div className="flex items-center justify-center h-32">
                    <div className="h-5 w-5 animate-spin rounded-full border-2 border-neutral-900 dark:border-white border-t-transparent" />
                </div>
            ) : Object.keys(groupedPermissions).length === 0 ? (
                <div className="py-8 text-center text-xs text-neutral-500 border border-dashed border-neutral-200 dark:border-neutral-800">
                    Tidak ada permission yang cocok dengan pencarian.
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {Object.entries(groupedPermissions).map(([module, perms]) => {
                        const isAllSelected = perms.every((p) => assignedIds.has(p.id));
                        return (
                            <div key={module} className="border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950">
                                <div className="px-3.5 py-2.5 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-900/50 flex items-center justify-between">
                                    <div>
                                        <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-900 dark:text-white">
                                            {module.replace(/_/g, ' ')}
                                        </h4>
                                        <p className="text-[11px] text-neutral-500 font-mono">{perms.length} hak akses</p>
                                    </div>
                                    <Switch
                                        checked={isAllSelected}
                                        onCheckedChange={(checked) => onSelectAllModule(perms, checked)}
                                        className="data-[state=checked]:bg-neutral-900 dark:data-[state=checked]:bg-white"
                                    />
                                </div>
                                <div className="flex flex-col divide-y divide-neutral-200 dark:divide-neutral-800 max-h-72 overflow-y-auto">
                                    {perms.map((perm) => (
                                        <div
                                            key={perm.id}
                                            className="flex items-start justify-between p-3 hover:bg-neutral-50 dark:hover:bg-neutral-900/60 transition-colors cursor-pointer"
                                            onClick={() => onToggle(perm.id)}
                                        >
                                            <div className="flex-1 pr-3">
                                                <p className="text-xs font-semibold text-neutral-900 dark:text-white leading-tight">
                                                    {perm.display_name}
                                                </p>
                                                {perm.description && (
                                                    <p className="text-[11px] text-neutral-500 mt-0.5 leading-snug">
                                                        {perm.description}
                                                    </p>
                                                )}
                                                <p className="text-[10px] font-mono text-neutral-400 mt-1">{perm.name}</p>
                                            </div>
                                            <Switch
                                                checked={assignedIds.has(perm.id)}
                                                onCheckedChange={() => onToggle(perm.id)}
                                                onClick={(e) => e.stopPropagation()}
                                                className="data-[state=checked]:bg-neutral-900 dark:data-[state=checked]:bg-white"
                                            />
                                        </div>
                                    ))}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
