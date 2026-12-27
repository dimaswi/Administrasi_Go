import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  SidebarProvider,
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarFooter,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubItem,
  SidebarMenuSubButton,
  SidebarGroup,
  SidebarInset,
  SidebarTrigger,
  useSidebar
} from '@/components/ui/sidebar';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuGroup,
} from '@/components/ui/dropdown-menu';

import { cn } from '@/lib/utils';
import {
  Building,
  Check,
  ChevronsUpDown,
  Users,
  LayoutDashboard,
  Clock,
  Settings2,
  LogOut,
  ChevronRight,
  Settings,
  Mail,
  UserCheck,
  FileSpreadsheet,
  Target,
  GraduationCap,
  Award,
  Sun,
  Moon,
} from 'lucide-react';

function ThemeToggle() {
  const [theme, setTheme] = React.useState<'light' | 'dark'>('light');

  React.useEffect(() => {
    const savedTheme = localStorage.getItem('theme') as 'light' | 'dark' | null;
    if (savedTheme) {
      setTheme(savedTheme);
      document.documentElement.classList.toggle('dark', savedTheme === 'dark');
      return;
    }
    const isDark = document.documentElement.classList.contains('dark');
    setTheme(isDark ? 'dark' : 'light');
  }, []);

  const toggleTheme = () => {
    const newTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(newTheme);
    localStorage.setItem('theme', newTheme);
    document.documentElement.classList.toggle('dark', newTheme === 'dark');
  };

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="size-8 rounded-[5px] border border-[var(--line-strong)] bg-[var(--canvas)] text-[var(--ink-2)] hover:bg-[var(--subtle)] hover:text-[var(--ink)] flex items-center justify-center transition-colors shadow-none cursor-pointer"
      title={theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
    >
      {theme === 'dark' ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
    </button>
  );
}
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import AppLogoIcon from '@/components/AppLogoIcon';
import { useSettings } from '@/contexts/SettingsContext';
import { useAuth } from '@/contexts/AuthContext';
import { EmployeeSearchDialog } from '@/components/EmployeeSearchDialog';
import { NotificationBell } from '@/components/NotificationBell';

// --- Workspace Switcher ---
const workspaces = [
  {
    id: 'administrasi',
    name: 'Administrasi',
    label: 'Administrasi',
    icon: Building,
    href: '/admin/dashboard',
  },
  {
    id: 'hr',
    name: 'Human Resources',
    label: 'Human Resources',
    icon: Users,
    href: '/hr/dashboard',
  },
];

function WorkspaceSwitcherHR() {
  const { state } = useSidebar();
  const { appName, appLogo } = useSettings();
  const currentWorkspace = workspaces[1]; // HR
  const isCollapsed = state === 'collapsed';

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton
                size="lg"
                className={cn(
                  "rounded-[6px] border border-transparent hover:bg-[var(--hover)] hover:border-[var(--line)] data-[state=open]:bg-[var(--canvas)] data-[state=open]:border-[var(--line-strong)] transition-colors group-data-[collapsible=icon]:!p-0 group-data-[collapsible=icon]:justify-center",
                  isCollapsed && "justify-center"
                )}
              >
                <div className={cn(
                  "flex aspect-square size-8 items-center justify-center rounded-[6px] overflow-hidden shrink-0 border border-[var(--line)] bg-[var(--canvas)]",
                  !appLogo && "bg-[var(--wa)] text-white border-[var(--wa)] font-bold"
                )}>
                  {appLogo ? (
                    <img src={appLogo} alt="Logo" className="size-full object-contain p-0.5" />
                  ) : (
                    <AppLogoIcon className="size-4" />
                  )}
                </div>
                <div className="grid flex-1 text-left leading-tight min-w-0 group-data-[collapsible=icon]:hidden">
                  <span className="truncate text-[13.5px] font-bold tracking-[-0.015em] text-[var(--ink)]">
                    {appName || currentWorkspace.name}
                  </span>
                  <span className="truncate text-[11px] text-[var(--ink-3)] font-medium">
                    Modul {currentWorkspace.label}
                  </span>
                </div>
                <ChevronsUpDown className="ml-auto size-3.5 text-[var(--ink-3)] shrink-0 group-data-[collapsible=icon]:hidden" />
              </SidebarMenuButton>
            }
          />
          <DropdownMenuContent
            className="w-[--radix-dropdown-menu-trigger-width] min-w-60 rounded-[7px] border border-[var(--line-strong)] bg-[var(--canvas)] shadow-[0_12px_28px_rgba(24,23,21,0.14)] p-1.5"
            align="start"
            side={isCollapsed ? "right" : "bottom"}
            sideOffset={6}
          >
            <div className="px-2.5 py-1.5 text-[10.5px] font-semibold font-mono text-[var(--ink-3)] uppercase tracking-wider">
              Modul Sistem
            </div>
            {workspaces.map((workspace) => {
              const isActive = workspace.id === currentWorkspace.id;
              return (
                <DropdownMenuItem
                  key={workspace.id}
                  render={<Link to={workspace.href} />}
                  className={cn(
                    "cursor-pointer gap-2.5 p-2 rounded-[5px] transition-colors",
                    isActive
                      ? "bg-[var(--wa-tint)] text-[var(--wa)] focus:bg-[var(--wa-tint)]"
                      : "hover:bg-[var(--hover)] focus:bg-[var(--hover)]"
                  )}
                >
                  <div className={cn(
                    "flex size-8 items-center justify-center rounded-[5px] border shrink-0",
                    isActive
                      ? "bg-[var(--wa)] text-white border-[var(--wa)]"
                      : "bg-[var(--subtle)] border-[var(--line)] text-[var(--ink-2)]"
                  )}>
                    <workspace.icon className="size-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[12.5px] font-semibold text-[var(--ink)] truncate">{workspace.name}</div>
                    <div className="text-[11px] text-[var(--ink-3)] truncate">Modul {workspace.label}</div>
                  </div>
                  {isActive && (
                    <Check className="size-4 text-[var(--wa)] shrink-0" />
                  )}
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

// --- Navigation ---
const navItems = [
  {
    title: 'Dashboard HR',
    href: '/hr/dashboard',
    icon: LayoutDashboard,
    permission: 'dashboard.view',
  },
  {
    title: 'Presensi',
    href: '/hr/presensi',
    icon: Clock,
    children: [
      { title: 'Portal Presensi (GPS)', href: '/hr/presensi' },
      { title: 'Scan QR Kiosk (Tanpa GPS)', href: '/hr/presensi-qr' },
      { title: 'Layar Kiosk QR (Monitor)', href: '/hr/kiosk-qr', permission: 'attendance.kiosk_display' },
    ],
  },
  {
    title: 'Karyawan',
    href: '/hr/employees',
    icon: Users,
    children: [
      { title: 'Data Karyawan', href: '/hr/employees', permission: 'employee.view' },
      { title: 'Jadwal Karyawan', href: '/hr/rosters/planner', permission: 'roster.view' },
      { title: 'Tukar Shift', href: '/hr/shift-exchanges', permission: 'shift_exchange.view' },
      { title: 'Riwayat Absensi (Admin)', href: '/hr/attendances', permission: 'attendance.view' },
      { title: 'Lembur & Koreksi', href: '/hr/overtime-corrections', permission: 'overtime.view' },
      { title: 'Izin & Cuti Karyawan', href: '/hr/leaves', permission: 'leave.view' },
      { title: 'Saldo Cuti Tahunan', href: '/hr/leave-balances', permission: 'leave_balance.view' },
      { title: 'STR, SIP & Kontrak', href: '/hr/credentials', permission: 'credential.view' },
    ],
  },
  {
    title: 'Rekap Absensi',
    href: '/hr/reports/attendance',
    icon: FileSpreadsheet,
    permission: 'report.view',
  },
  {
    title: 'Penggajian Lite',
    href: '/hr/payroll',
    icon: FileSpreadsheet,
    permission: 'payroll.view',
  },
  {
    title: 'Audit Log',
    href: '/audit-logs',
    icon: Settings2,
    permission: 'audit_log.view',
  },
  {
    title: 'Training',
    href: '/hr/trainings',
    icon: GraduationCap,
    children: [
      { title: 'Daftar Training', href: '/hr/trainings', permission: 'training.view' },
      { title: 'Peserta Training', href: '/hr/employee-trainings', permission: 'employee_training.view' },
    ],
  },
  {
    title: 'Kinerja',
    href: '/hr/my-performance',
    icon: Award,
    children: [
      { title: 'Penilaian Saya', href: '/hr/my-performance' },
      { title: 'Penilaian Tim / Penguji', href: '/hr/performance-reviews', permission: 'performance_review.manager_review' },
      { title: '360 Feedback', href: '/hr/feedback360', permission: 'feedback_360.view' },
      { title: 'Kalibrasi', href: '/hr/calibration', permission: 'calibration.view' },
      { title: 'Periode Penilaian', href: '/hr/performance-periods', permission: 'performance_period.view' },
      { title: 'Kategori & KPI', href: '/hr/kpi', permission: 'kpi.view' },
    ],
  },
  {
    title: 'Master Data',
    href: '/hr/access/users',
    icon: Settings2,
    children: [
      { title: 'Daftar User', href: '/hr/access/users', permission: 'user.view' },
      { title: 'Daftar Role', href: '/hr/access/roles', permission: 'role.view' },
      { title: 'Daftar Permission', href: '/hr/access/permissions', permission: 'permission.view' },
      { title: 'Unit Organisasi', href: '/hr/organizations', permission: 'organization.view' },
      { title: 'Kategori Pekerjaan', href: '/hr/master-data/jobcategory', permission: 'job_category.view' },
      { title: 'Status Kepegawaian', href: '/hr/master-data/employmentstatus', permission: 'employment_status.view' },
      { title: 'Tingkat Pendidikan', href: '/hr/master-data/educationlevel', permission: 'education_level.view' },
      { title: 'Jenis Cuti', href: '/hr/master-data/leavetype', permission: 'leave_type.view' },
      { title: 'Lokasi Presensi (GPS)', href: '/hr/master-data/work-location', permission: 'work_location.view' },
      { title: 'Master Shift', href: '/hr/work-schedules', permission: 'work_schedule.view' },
    ],
  },
];

function NavMain() {
  const location = useLocation();
  const url = location.pathname;
  const [openMenu, setOpenMenu] = React.useState<string | null>(null);
  const { hasPermission, isAdmin } = useAuth();

  React.useEffect(() => {
    // Set initial open menu based on active URL
    const activeItem = navItems.find(item => {
      if (item.children && item.children.length > 0) {
        return item.children.some((c: any) => {
          const pathOnly = c.href.split('?')[0];
          return url === pathOnly || url.startsWith(pathOnly + '/');
        });
      }
      return url === item.href || url.startsWith(item.href + '/');
    });
    if (activeItem && activeItem.children) {
      setOpenMenu(activeItem.title);
    }
  }, [url]);

  return (
    <SidebarGroup className="px-2 py-0">
      <SidebarMenu>
        {navItems.map((item) => {
          let itemChildren = item.children;
          if (itemChildren && !isAdmin) {
            itemChildren = itemChildren.filter((c: any) => !c.permission || hasPermission(c.permission));
          }

          if (itemChildren && itemChildren.length === 0) {
            return null;
          }

          if (item.permission && !isAdmin && !hasPermission(item.permission)) {
            return null;
          }

          const hasChildren = itemChildren && itemChildren.length > 0;
          let isActive = false;
          if (hasChildren) {
            isActive = itemChildren!.some((c: any) => {
              const pathOnly = c.href.split('?')[0];
              return url === pathOnly || url.startsWith(pathOnly + '/');
            });
          } else {
            isActive = url === item.href || url.startsWith(item.href + '/');
          }

          if (!hasChildren) {
            return (
              <SidebarMenuItem key={item.title}>
                <SidebarMenuButton
                  render={<Link to={item.href} />}
                  isActive={isActive}
                  tooltip={{ children: item.title }}
                  className={cn(
                    "w-full transition-colors",
                    isActive
                      ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-semibold hover:bg-neutral-800 dark:hover:bg-neutral-100 hover:text-white dark:hover:text-neutral-900"
                      : "text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-white"
                  )}
                >
                  {item.icon && <item.icon />}
                  <span>{item.title}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          }

          return (
            <SidebarMenuItem key={item.title}>
              <Collapsible
                open={openMenu === item.title}
                onOpenChange={(isOpen) => setOpenMenu(isOpen ? item.title : null)}
                className="group/collapsible w-full"
              >
                <CollapsibleTrigger render={<SidebarMenuButton
                  tooltip={{ children: item.title }}
                  isActive={isActive}
                  className={cn(
                    "w-full transition-colors",
                    isActive
                      ? "bg-neutral-100 dark:bg-neutral-800/80 text-neutral-900 dark:text-white font-semibold"
                      : "text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-white"
                  )}
                >
                  {item.icon && <item.icon />}
                  <span>{item.title}</span>
                  <ChevronRight className="ml-auto size-4 shrink-0 transition-transform duration-200 group-data-[open]/collapsible:rotate-90 group-data-[state=open]/collapsible:rotate-90" />
                </SidebarMenuButton>} />
                <CollapsibleContent className="group-data-[collapsible=icon]:hidden">
                  <SidebarMenuSub>
                    {itemChildren!.map((child) => {
                      const fullPath = location.pathname + location.search;
                      const childPath = child.href.split('?')[0];
                      const childActive = child.href.includes('?')
                        ? (fullPath === child.href || (location.pathname === childPath && location.search === '' && child.href.endsWith('?tab=daily')))
                        : (url === childPath || url.startsWith(childPath + '/'));
                      return (
                        <SidebarMenuSubItem key={child.title}>
                          <SidebarMenuSubButton
                            render={<Link to={child.href} />}
                            isActive={childActive}
                            className={cn(
                              "w-full transition-colors",
                              childActive
                                ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-semibold hover:bg-neutral-800 dark:hover:bg-neutral-100 hover:text-white dark:hover:text-neutral-900"
                                : "text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-white"
                            )}
                          >
                            <span>{child.title}</span>
                          </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                      );
                    })}
                  </SidebarMenuSub>
                </CollapsibleContent>
              </Collapsible>
            </SidebarMenuItem>
          );
        })}
      </SidebarMenu>
    </SidebarGroup>
  );
}

function NavUser() {
  const { state } = useSidebar();
  const navigate = useNavigate();
  const { user, logout, hasPermission, isAdmin } = useAuth();
  const isCollapsed = state === 'collapsed';

  const name = user?.name || 'Pengguna';
  const nipOrEmail = user?.nip || 'Pegawai';
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w: string) => w[0].toUpperCase())
    .join('') || 'US';

  const canAccessSettings = isAdmin || hasPermission('settings.view') || hasPermission('settings.edit');

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger render={<SidebarMenuButton size="lg" className="group rounded-[6px] border border-transparent hover:bg-[var(--hover)] hover:border-[var(--line)] data-[state=open]:bg-[var(--canvas)] data-[state=open]:border-[var(--line-strong)] transition-colors group-data-[collapsible=icon]:!p-0 group-data-[collapsible=icon]:justify-center">
            <div className="size-8 rounded-[6px] bg-[var(--wa)] text-white flex items-center justify-center font-semibold text-xs shrink-0">{initials}</div>
            <div className="grid flex-1 text-left leading-tight min-w-0 group-data-[collapsible=icon]:hidden">
              <span className="truncate text-[12.5px] font-semibold text-[var(--ink)]">{name}</span>
              <span className="truncate text-[11px] text-[var(--ink-3)] font-mono">{nipOrEmail}</span>
            </div>
            <ChevronsUpDown className="ml-auto size-3.5 text-[var(--ink-3)] shrink-0 group-data-[collapsible=icon]:hidden" />
          </SidebarMenuButton>} />
          <DropdownMenuContent
            className="w-[--radix-dropdown-menu-trigger-width] min-w-56 rounded-[7px] border border-[var(--line-strong)] bg-[var(--canvas)] shadow-[0_12px_28px_rgba(24,23,21,0.14)] p-1.5"
            align="end"
            side={isCollapsed ? 'right' : 'top'}
            sideOffset={6}
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel className="p-0 font-normal">
                <div className="flex items-center gap-2.5 px-2 py-1.5 text-left text-sm">
                  <div className="size-8 rounded-[6px] bg-[var(--wa)] text-white flex items-center justify-center font-semibold text-xs shrink-0">{initials}</div>
                  <div className="grid flex-1 min-w-0">
                    <span className="truncate text-[12.5px] font-semibold text-[var(--ink)]">{name}</span>
                    <span className="truncate text-[11px] text-[var(--ink-3)] font-mono">{nipOrEmail}</span>
                  </div>
                </div>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            {canAccessSettings && (
              <>
                <DropdownMenuGroup>
                  <DropdownMenuItem onClick={() => navigate('/settings', { state: { module: 'hr' } })} className="cursor-pointer rounded-[5px]">
                    <Settings className="mr-2 size-4 text-[var(--ink-2)]" />
                    Pengaturan
                  </DropdownMenuItem>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
              </>
            )}
            <DropdownMenuItem onClick={logout} className="cursor-pointer text-[var(--danger)] focus:text-[var(--danger)] rounded-[5px]">
              <LogOut className="mr-2 size-4" />
              Keluar
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

function HrBreadcrumbs() {
  const location = useLocation();
  const path = location.pathname;

  const crumbs = React.useMemo(() => {
    const list: { title: string; href?: string }[] = [
      { title: 'HR', href: '/hr/dashboard' },
    ];

    if (path === '/hr/dashboard' || path === '/hr') {
      list.push({ title: 'Dashboard HR' });
      return list;
    }
    if (path.startsWith('/hr/presensi-qr')) {
      list.push({ title: 'Presensi QR Kiosk (Tanpa GPS)' });
      return list;
    }
    if (path.startsWith('/hr/presensi')) {
      list.push({ title: 'Portal Presensi' });
      return list;
    }
    if (path.startsWith('/hr/kiosk-qr')) {
      list.push({ title: 'Layar Kiosk QR' });
      return list;
    }

    if (path.startsWith('/settings')) {
      list.push({ title: 'Pengaturan' });
      return list;
    }
    if (path.startsWith('/approvals')) {
      list.push({ title: 'Pusat Persetujuan' });
      return list;
    }
    if (path.startsWith('/audit-logs')) {
      list.push({ title: 'Audit Log' });
      return list;
    }
    if (path.startsWith('/hr/leave-balances')) {
      list.push({ title: 'Saldo Cuti Tahunan' });
      return list;
    }
    if (path.startsWith('/hr/overtime-corrections')) {
      list.push({ title: 'Lembur & Koreksi Absensi' });
      return list;
    }
    if (path.startsWith('/hr/credentials')) {
      list.push({ title: 'STR, SIP & Kontrak' });
      return list;
    }
    if (path.startsWith('/hr/payroll')) {
      list.push({ title: 'Penggajian Lite' });
      return list;
    }

    // 1. Training
    if (path.startsWith('/hr/employee-trainings')) {
      list.push({
        title: 'Peserta Training',
        href: path === '/hr/employee-trainings' ? undefined : '/hr/employee-trainings',
      });
      if (path === '/hr/employee-trainings/create') {
        list.push({ title: 'Tambah' });
      } else if (path.endsWith('/edit')) {
        list.push({ title: 'Edit' });
      } else if (path !== '/hr/employee-trainings') {
        list.push({ title: 'Detail' });
      }
      return list;
    }

    if (path.startsWith('/hr/trainings')) {
      list.push({
        title: 'Daftar Training',
        href: path === '/hr/trainings' ? undefined : '/hr/trainings',
      });
      if (path === '/hr/trainings/create') {
        list.push({ title: 'Tambah' });
      } else if (path.endsWith('/edit')) {
        list.push({ title: 'Edit' });
      } else if (path !== '/hr/trainings') {
        list.push({ title: 'Detail' });
      }
      return list;
    }

    // 2. Karyawan
    if (path.startsWith('/hr/employees')) {
      list.push({
        title: 'Data Karyawan',
        href: path === '/hr/employees' ? undefined : '/hr/employees',
      });
      if (path === '/hr/employees/create') {
        list.push({ title: 'Tambah' });
      } else if (path.endsWith('/edit')) {
        list.push({ title: 'Edit' });
      } else if (path !== '/hr/employees') {
        list.push({ title: 'Detail' });
      }
      return list;
    }

    if (path.startsWith('/hr/rosters')) {
      list.push({ title: 'Jadwal Karyawan' });
      return list;
    }

    if (path.startsWith('/hr/shift-exchanges')) {
      list.push({
        title: 'Tukar Shift',
        href: path === '/hr/shift-exchanges' ? undefined : '/hr/shift-exchanges',
      });
      if (path === '/hr/shift-exchanges/create') {
        list.push({ title: 'Tambah' });
      } else if (path.endsWith('/edit')) {
        list.push({ title: 'Edit' });
      } else if (path !== '/hr/shift-exchanges') {
        list.push({ title: 'Detail' });
      }
      return list;
    }

    if (path.startsWith('/hr/attendances')) {
      list.push({ title: 'Riwayat Absensi' });
      return list;
    }

    if (path.startsWith('/hr/reports/attendance')) {
      list.push({ title: 'Rekap Absensi' });
      return list;
    }

    if (path.startsWith('/hr/leaves')) {
      list.push({
        title: 'Izin & Cuti Karyawan',
        href: path === '/hr/leaves' ? undefined : '/hr/leaves',
      });
      if (path === '/hr/leaves/create') {
        list.push({ title: 'Tambah' });
      } else if (path.endsWith('/edit')) {
        list.push({ title: 'Edit' });
      } else if (path !== '/hr/leaves') {
        list.push({ title: 'Detail' });
      }
      return list;
    }

    if (path.startsWith('/hr/my-attendance')) {
      list.push({ title: 'Presensi Saya' });
      return list;
    }

    // 3. Kinerja
    if (path.startsWith('/hr/my-performance')) {
      list.push({
        title: 'Penilaian Saya',
        href: path === '/hr/my-performance' ? undefined : '/hr/my-performance',
      });
      if (path !== '/hr/my-performance') {
        list.push({ title: 'Detail' });
      }
      return list;
    }

    if (path.startsWith('/hr/performance-reviews')) {
      list.push({
        title: 'Penilaian Tim / Penguji',
        href: path === '/hr/performance-reviews' ? undefined : '/hr/performance-reviews',
      });
      if (path === '/hr/performance-reviews/create') {
        list.push({ title: 'Tambah' });
      } else if (path.endsWith('/edit')) {
        list.push({ title: 'Edit' });
      } else if (path !== '/hr/performance-reviews') {
        list.push({ title: 'Detail' });
      }
      return list;
    }

    if (path.startsWith('/hr/feedback360')) {
      list.push({ title: '360 Feedback' });
      return list;
    }

    if (path.startsWith('/hr/calibration')) {
      list.push({ title: 'Kalibrasi' });
      return list;
    }

    if (path.startsWith('/hr/performance-periods')) {
      list.push({
        title: 'Periode Penilaian',
        href: path === '/hr/performance-periods' ? undefined : '/hr/performance-periods',
      });
      if (path === '/hr/performance-periods/create') {
        list.push({ title: 'Tambah' });
      } else if (path.endsWith('/edit')) {
        list.push({ title: 'Edit' });
      } else if (path !== '/hr/performance-periods') {
        list.push({ title: 'Detail' });
      }
      return list;
    }

    if (path.startsWith('/hr/kpi')) {
      list.push({ title: 'Kategori & KPI' });
      return list;
    }

    // 4. Master Data
    if (path.startsWith('/hr/access/users')) {
      list.push({
        title: 'Daftar User',
        href: path === '/hr/access/users' ? undefined : '/hr/access/users',
      });
      if (path === '/hr/access/users/create') list.push({ title: 'Tambah' });
      else if (path.endsWith('/edit')) list.push({ title: 'Edit' });
      return list;
    }
    if (path.startsWith('/hr/access/roles')) {
      list.push({
        title: 'Daftar Role',
        href: path === '/hr/access/roles' ? undefined : '/hr/access/roles',
      });
      if (path === '/hr/access/roles/create') list.push({ title: 'Tambah' });
      else if (path.endsWith('/edit')) list.push({ title: 'Edit' });
      return list;
    }
    if (path.startsWith('/hr/access/permissions')) {
      list.push({ title: 'Daftar Permission' });
      return list;
    }
    if (path.startsWith('/hr/organizations')) {
      list.push({
        title: 'Unit Organisasi',
        href: path === '/hr/organizations' ? undefined : '/hr/organizations',
      });
      if (path === '/hr/organizations/create') list.push({ title: 'Tambah' });
      else if (path.endsWith('/edit')) list.push({ title: 'Edit' });
      return list;
    }
    if (path.startsWith('/hr/work-schedules')) {
      list.push({
        title: 'Master Shift',
        href: path === '/hr/work-schedules' ? undefined : '/hr/work-schedules',
      });
      if (path === '/hr/work-schedules/create') list.push({ title: 'Tambah' });
      else if (path.endsWith('/edit')) list.push({ title: 'Edit' });
      return list;
    }
    if (path.startsWith('/hr/master-data/jobcategory')) {
      list.push({ title: 'Kategori Pekerjaan' });
      return list;
    }
    if (path.startsWith('/hr/master-data/employmentstatus')) {
      list.push({ title: 'Status Kepegawaian' });
      return list;
    }
    if (path.startsWith('/hr/master-data/educationlevel')) {
      list.push({ title: 'Tingkat Pendidikan' });
      return list;
    }
    if (path.startsWith('/hr/master-data/leavetype')) {
      list.push({ title: 'Jenis Cuti' });
      return list;
    }
    if (path.startsWith('/hr/master-data/work-location')) {
      list.push({ title: 'Lokasi Presensi (GPS)' });
      return list;
    }
    if (path.startsWith('/hr/master-data/')) {
      list.push({ title: 'Master Data' });
      return list;
    }

    // Fallback: format segments gracefully
    const segments = path.replace(/^\/hr\/?/, '').split('/').filter(Boolean);
    segments.forEach((seg, i) => {
      const formatted = seg
        .replace(/-/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());
      const isLast = i === segments.length - 1;
      list.push({
        title: formatted === 'Create' ? 'Tambah' : formatted === 'Edit' ? 'Edit' : formatted,
        href: isLast ? undefined : `/hr/${segments.slice(0, i + 1).join('/')}`,
      });
    });

    return list;
  }, [path]);

  return (
    <Breadcrumb>
      <BreadcrumbList>
        {crumbs.map((crumb, idx) => {
          const isLast = idx === crumbs.length - 1;
          const isEarlyCrumb = idx < crumbs.length - 2; // hide root levels on mobile (Administrasi, HR)
          return (
            <React.Fragment key={idx}>
              <BreadcrumbItem className={cn(isEarlyCrumb ? 'hidden sm:inline-flex' : '')}>
                {isLast || !crumb.href ? (
                  <BreadcrumbPage className="font-semibold text-neutral-900 dark:text-neutral-100">{crumb.title}</BreadcrumbPage>
                ) : (
                  <BreadcrumbLink render={<Link to={crumb.href} />} className="text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors">
                    {crumb.title}
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
              {!isLast && (
                <BreadcrumbSeparator className={cn("text-neutral-400", isEarlyCrumb ? 'hidden sm:inline-flex' : '')} />
              )}
            </React.Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}

// --- Layout ---
export default function HrLayout({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  React.useEffect(() => {
    if (!location.pathname.startsWith('/settings') && !location.pathname.startsWith('/approvals') && !location.pathname.startsWith('/audit-logs')) {
      sessionStorage.setItem('active_module', 'hr');
    }
  }, [location.pathname]);

  return (
    <SidebarProvider>
      <Sidebar collapsible="icon">
        <SidebarHeader>
          <WorkspaceSwitcherHR />
        </SidebarHeader>

        <SidebarContent>
          <NavMain />
        </SidebarContent>

        <SidebarFooter className="border-t border-neutral-200 dark:border-neutral-800 p-2">
          <NavUser />
        </SidebarFooter>
      </Sidebar>

      <SidebarInset className="min-w-0 bg-[var(--subtle)]">
        <header className="sticky top-0 z-20 flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--canvas)] px-4 md:px-5 transition-[width,height] ease-linear">
          <div className="flex items-center gap-2.5">
            <SidebarTrigger className="-ml-1 rounded-[5px] text-[var(--ink-2)] hover:bg-[var(--hover)] hover:text-[var(--ink)]" />
            <div className="h-4 w-px bg-[var(--line)]" />
            <HrBreadcrumbs />
          </div>
          <div className="flex items-center gap-2">
            <EmployeeSearchDialog />
            <NotificationBell module="hr" />
            <ThemeToggle />
          </div>
        </header>
        <div className="flex-1 overflow-y-auto p-4 md:p-5 bg-[var(--subtle)] min-w-0">
          <main className="mx-auto max-w-full w-full flex flex-col gap-4 min-w-0">
            {children}
          </main>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
