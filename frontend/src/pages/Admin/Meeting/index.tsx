import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import AdminLayout from '@/layouts/admin-layout';
import { useAuth } from '@/contexts/AuthContext';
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
} from '@/components/ui/dialog';
import { Plus, Edit, Trash2, CalendarDays, List, Eye, Users } from 'lucide-react';
import api from '@/lib/api';
import { format, parseISO, startOfMonth, endOfMonth, addMonths } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';

interface Meeting {
    id: number;
    meeting_number: string;
    title: string;
    meeting_date: string;
    start_time: string;
    end_time: string;
    status: string;
    room_name?: string;
    room?: { name?: string };
}

export default function MeetingIndex() {
    const [searchParams, setSearchParams] = useSearchParams();
    const navigate = useNavigate();
    const { hasPermission } = useAuth();

    const [allData, setAllData] = useState<Meeting[]>([]);
    const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
    const [pagination, setPagination] = useState({
        current_page: 1,
        per_page: 10,
    });
    const [loading, setLoading] = useState(true);

    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [meetingToDelete, setMeetingToDelete] = useState<Meeting | null>(null);

    const [filterValues, setFilterValues] = useState({
        search: searchParams.get('search') || '',
    });

    useEffect(() => {
        const pageParam = parseInt(searchParams.get('page') || '1');
        setPagination(prev => ({ ...prev, current_page: pageParam }));
        fetchData();
    }, [searchParams]);

    const fetchData = async () => {
        setLoading(true);
        try {
            const res = await api.get('/meetings');
            let meetings = res.data;

            const search = searchParams.get('search') || '';
            if (search) {
                const lower = search.toLowerCase();
                meetings = meetings.filter((m: Meeting) =>
                    m.title.toLowerCase().includes(lower) ||
                    m.meeting_number.toLowerCase().includes(lower)
                );
            }

            setAllData(meetings);
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    const total = allData.length;
    const last_page = Math.ceil(total / pagination.per_page) || 1;
    const from = total > 0 ? (pagination.current_page - 1) * pagination.per_page + 1 : 0;
    const to = Math.min(total, pagination.current_page * pagination.per_page);
    
    const paginatedData = allData.slice(
        (pagination.current_page - 1) * pagination.per_page,
        pagination.current_page * pagination.per_page
    );

    const paginationInfo = {
        ...pagination,
        total,
        last_page,
        from,
        to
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

    const handleDeleteClick = (meeting: Meeting) => {
        setMeetingToDelete(meeting);
        setDeleteDialogOpen(true);
    };

    const handleDeleteConfirm = async () => {
        if (meetingToDelete) {
            try {
                await api.delete(`/meetings/${meetingToDelete.id}`);
                setDeleteDialogOpen(false);
                setMeetingToDelete(null);
                fetchData();
            } catch (error) {
                console.error("Failed to delete meeting", error);
            }
        }
    };

    const getStatusBadge = (status: string) => {
        switch (status) {
            case 'scheduled':
                return <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">Terjadwal</Badge>;
            case 'ongoing':
                return <Badge variant="outline" className="bg-orange-50 text-orange-700 border-orange-200">Sedang Berjalan</Badge>;
            case 'completed':
                return <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">Selesai</Badge>;
            case 'cancelled':
                return <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200">Dibatalkan</Badge>;
            case 'draft':
            default:
                return <Badge variant="outline" className="bg-gray-50 text-gray-700 border-gray-200">Draft</Badge>;
        }
    };

    const getDotColor = (status: string) => {
        switch (status) {
            case 'scheduled': return 'bg-blue-500';
            case 'ongoing': return 'bg-orange-500';
            case 'completed': return 'bg-green-500';
            case 'cancelled': return 'bg-red-500';
            case 'draft':
            default: return 'bg-slate-400';
        }
    };

    const formatTime = (timeStr: string) => {
        if (!timeStr) return '';
        if (timeStr.includes('T')) return timeStr.split('T')[1].substring(0, 5);
        return timeStr.substring(0, 5);
    };

    const columns = [
        {
            key: 'meeting_number',
            label: 'No. Rapat',
            className: 'w-[140px]',
            render: (m: Meeting) => (
                <span className="font-mono text-[12px] text-[var(--ink-2)]">{m.meeting_number}</span>
            ),
        },
        {
            key: 'title',
            label: 'Judul Rapat',
            render: (m: Meeting) => (
                <span className="font-semibold text-[var(--ink)]">{m.title}</span>
            ),
        },
        {
            key: 'datetime',
            label: 'Tanggal',
            className: 'w-[130px] whitespace-nowrap',
            render: (m: Meeting) => {
                const dateObj = parseISO(m.meeting_date);
                return (
                    <span className="font-mono text-[12px] text-[var(--ink-2)]">
                        {format(dateObj, 'dd MMM yyyy', { locale: idLocale })}
                    </span>
                );
            },
        },
        {
            key: 'time',
            label: 'Waktu',
            className: 'w-[120px] whitespace-nowrap',
            render: (m: Meeting) => (
                <span className="font-mono text-[12px] text-[var(--ink-2)]">
                    {formatTime(m.start_time)} – {formatTime(m.end_time)}
                </span>
            ),
        },
        {
            key: 'status',
            label: 'Status',
            className: 'w-[110px]',
            render: (m: Meeting) => getStatusBadge(m.status),
        },
        {
            key: 'actions',
            label: 'Aksi',
            className: 'w-[120px] text-right',
            render: (m: Meeting) => (
                <div className="flex items-center justify-end gap-2">
                    <Button
                        variant="outline"
                        size="icon"
                        className="h-8 w-8 text-indigo-500 border-indigo-200 hover:bg-indigo-50"
                        onClick={() => navigate(`/admin/meetings/${m.id}`)}
                        title="Lihat Detail"
                    >
                        <Eye className="h-4 w-4" />
                    </Button>
                    {hasPermission('meeting.edit') && (
                        <Button
                            variant="outline"
                            size="icon"
                            className="h-8 w-8 text-blue-500 border-blue-200 hover:bg-blue-50"
                            onClick={() => navigate(`/admin/meetings/${m.id}/edit`)}
                            title="Edit"
                        >
                            <Edit className="h-4 w-4" />
                        </Button>
                    )}
                    {hasPermission('meeting.delete') && (
                        <Button
                            variant="outline"
                            size="icon"
                            className="h-8 w-8 text-red-500 border-red-200 hover:bg-red-50"
                            onClick={() => handleDeleteClick(m)}
                            title="Hapus"
                        >
                            <Trash2 className="h-4 w-4" />
                        </Button>
                    )}
                </div>
            ),
        },
    ];

    const [currentMonth, setCurrentMonth] = useState(new Date());
    const [selectedDay, setSelectedDay] = useState<number | null>(new Date().getDate());

    // Calendar View rendering - Warm-Paper Editorial Workbench
    const renderCalendarView = () => {
        const startDate = startOfMonth(currentMonth);
        const endDate = endOfMonth(currentMonth);
        const startDay = startDate.getDay() === 0 ? 6 : startDate.getDay() - 1; // Mon = 0, Sun = 6
        const daysInMonth = endDate.getDate();

        const prevMonth = () => {
            setCurrentMonth(addMonths(currentMonth, -1));
            setSelectedDay(null);
        };
        const nextMonth = () => {
            setCurrentMonth(addMonths(currentMonth, 1));
            setSelectedDay(null);
        };
        const today = () => {
            const now = new Date();
            setCurrentMonth(now);
            setSelectedDay(now.getDate());
        };

        const monthMeetings = allData.filter(m => {
            if (!m.meeting_date) return false;
            const date = parseISO(m.meeting_date);
            return (
                date.getMonth() === currentMonth.getMonth() &&
                date.getFullYear() === currentMonth.getFullYear()
            );
        });

        const selectedDayMeetings = selectedDay
            ? monthMeetings
                .filter(m => parseISO(m.meeting_date).getDate() === selectedDay)
                .sort((a, b) => a.start_time.localeCompare(b.start_time))
            : [];

        return (
            <div className="flex flex-col bg-[var(--canvas)] overflow-hidden">
                {/* Calendar Header Sub-bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 border-b border-[var(--line)] bg-[var(--rail)]">
                    <div className="flex items-center gap-2.5">
                        <h2 className="text-[14px] font-bold tracking-[-0.015em] text-[var(--ink)] capitalize">
                            {format(currentMonth, 'MMMM yyyy', { locale: idLocale })}
                        </h2>
                        <span className="inline-flex items-center px-2 py-0.5 rounded-[4px] border border-[var(--line)] bg-[var(--canvas)] text-[11px] font-mono text-[var(--ink-2)] tabular-nums">
                            {monthMeetings.length} rapat
                        </span>
                    </div>

                    <div className="flex items-center gap-3">
                        {/* Subtle Status Legend */}
                        <div className="hidden lg:flex items-center gap-3 text-[11px] text-[var(--ink-3)] mr-1">
                            <span className="inline-flex items-center gap-1.5">
                                <span className="size-2 rounded-full bg-blue-500" /> Terjadwal
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <span className="size-2 rounded-full bg-amber-500" /> Berlangsung
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <span className="size-2 rounded-full bg-emerald-500" /> Selesai
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <span className="size-2 rounded-full bg-rose-500" /> Dibatalkan
                            </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={today}
                                className="text-[11.5px] font-medium h-7 px-2.5 rounded-[5px] border-[var(--line-strong)] bg-[var(--canvas)] text-[var(--ink)] hover:bg-[var(--hover)] shadow-none"
                            >
                                Hari Ini
                            </Button>
                            <div className="inline-flex items-center rounded-[5px] border border-[var(--line-strong)] bg-[var(--canvas)] overflow-hidden">
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={prevMonth}
                                    className="h-7 w-7 rounded-none text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--hover)]"
                                    title="Bulan Sebelumnya"
                                >
                                    <span className="sr-only">Previous month</span>
                                    <svg width="14" height="14" viewBox="0 0 15 15" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M8.84182 3.13514C9.04327 3.32401 9.05348 3.64042 8.86462 3.84188L5.43521 7.49991L8.86462 11.1579C9.05348 11.3594 9.04327 11.6758 8.84182 11.8647C8.64036 12.0535 8.32394 12.0433 8.13508 11.8419L4.38508 7.84188C4.20477 7.64955 4.20477 7.35027 4.38508 7.15794L8.13508 3.15794C8.32394 2.95648 8.64036 2.94628 8.84182 3.13514Z" fill="currentColor" fillRule="evenodd" clipRule="evenodd"></path></svg>
                                </Button>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={nextMonth}
                                    className="h-7 w-7 rounded-none border-l border-[var(--line)] text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--hover)]"
                                    title="Bulan Berikutnya"
                                >
                                    <span className="sr-only">Next month</span>
                                    <svg width="14" height="14" viewBox="0 0 15 15" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M6.1584 3.13508C5.95694 3.32394 5.94673 3.64036 6.1356 3.84182L9.565 7.49991L6.1356 11.158C5.94673 11.3595 5.95694 11.6759 6.1584 11.8648C6.35986 12.0536 6.67627 12.0434 6.86514 11.842L10.6151 7.84197C10.7954 7.64964 10.7954 7.35036 10.6151 7.15803L6.86514 3.15803C6.67627 2.95657 6.35986 2.94636 6.1584 3.13508Z" fill="currentColor" fillRule="evenodd" clipRule="evenodd"></path></svg>
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Calendar Grid */}
                <div className="flex-1 flex flex-col bg-[var(--canvas)]">
                    {/* Days Header */}
                    <div className="grid grid-cols-7 border-b border-[var(--line)] bg-[var(--subtle)] text-[10.5px] font-mono uppercase tracking-wider text-[var(--ink-3)]">
                        {[
                            { full: 'Senin', short: 'Sen' },
                            { full: 'Selasa', short: 'Sel' },
                            { full: 'Rabu', short: 'Rab' },
                            { full: 'Kamis', short: 'Kam' },
                            { full: 'Jumat', short: 'Jum' },
                            { full: 'Sabtu', short: 'Sab' },
                            { full: 'Minggu', short: 'Min' },
                        ].map((day, idx) => (
                            <div
                                key={day.full}
                                className={`py-2 text-center font-semibold ${idx >= 5 ? 'text-[var(--ink-3)]/80' : 'text-[var(--ink-2)]'}`}
                            >
                                <span className="hidden sm:inline">{day.full}</span>
                                <span className="sm:hidden">{day.short}</span>
                            </div>
                        ))}
                    </div>

                    {/* Days Grid */}
                    <div className="grid grid-cols-7">
                        {Array.from({ length: (startDay + daysInMonth > 35) ? 42 : 35 }).map((_, i) => {
                            const dayNum = i - startDay + 1;
                            const isCurrentMonth = dayNum > 0 && dayNum <= daysInMonth;
                            const isWeekend = i % 7 >= 5;

                            const dayMeetings = isCurrentMonth
                                ? monthMeetings
                                    .filter(m => parseISO(m.meeting_date).getDate() === dayNum)
                                    .sort((a, b) => a.start_time.localeCompare(b.start_time))
                                : [];

                            const now = new Date();
                            const isToday =
                                isCurrentMonth &&
                                dayNum === now.getDate() &&
                                currentMonth.getMonth() === now.getMonth() &&
                                currentMonth.getFullYear() === now.getFullYear();

                            const isSelected = isCurrentMonth && selectedDay === dayNum;

                            return (
                                <div
                                    key={i}
                                    onClick={() => isCurrentMonth && setSelectedDay(dayNum)}
                                    className={`
                                        relative min-h-[72px] sm:min-h-[104px] p-1.5 sm:p-2 border-b border-r border-[var(--line)] transition-colors flex flex-col gap-1.5
                                        ${i % 7 === 6 ? 'border-r-0' : ''}
                                        ${!isCurrentMonth
                                            ? 'bg-[var(--rail)]/55'
                                            : isSelected
                                            ? 'bg-[var(--wa-tint)]/45 cursor-pointer'
                                            : isToday
                                            ? 'bg-[var(--wa-tint)]/25 hover:bg-[var(--wa-tint)]/40 cursor-pointer'
                                            : isWeekend
                                            ? 'bg-[var(--subtle)]/75 hover:bg-[var(--hover)]/60 cursor-pointer'
                                            : 'bg-[var(--canvas)] hover:bg-[var(--subtle)] cursor-pointer'
                                        }
                                    `}
                                >
                                    <div className="flex items-center justify-between gap-1">
                                        {isCurrentMonth ? (
                                            <span
                                                className={`inline-flex items-center justify-center text-[11.5px] font-mono tabular-nums transition-colors ${
                                                    isToday
                                                        ? 'size-6 rounded-full bg-[var(--wa)] text-white font-semibold'
                                                        : isSelected
                                                        ? 'size-6 rounded-full bg-[var(--ink)] text-[var(--canvas)] font-semibold'
                                                        : isWeekend
                                                        ? 'px-1 text-[var(--ink-3)] font-medium'
                                                        : 'px-1 text-[var(--ink)] font-semibold'
                                                }`}
                                            >
                                                {dayNum}
                                            </span>
                                        ) : (
                                            <span className="h-6" />
                                        )}

                                        {dayMeetings.length > 0 && (
                                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-[4px] bg-[var(--rail)] border border-[var(--line)] text-[var(--ink-2)] tabular-nums">
                                                {dayMeetings.length}
                                            </span>
                                        )}
                                    </div>

                                    {isCurrentMonth && dayMeetings.length > 0 && (
                                        <>
                                            {/* Desktop: Event pills */}
                                            <div className="hidden sm:flex flex-col gap-1 overflow-hidden">
                                                {dayMeetings.slice(0, 3).map(meeting => (
                                                    <div
                                                        key={meeting.id}
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            navigate(`/admin/meetings/${meeting.id}`);
                                                        }}
                                                        className="flex items-center gap-1.5 px-1.5 py-1 text-[11px] bg-[var(--canvas)] hover:bg-[var(--wa-tint)]/50 border border-[var(--line)] hover:border-[var(--wa)]/35 rounded-[4px] cursor-pointer transition-colors"
                                                        title={`${formatTime(meeting.start_time)} • ${meeting.title}`}
                                                    >
                                                        <span className={`size-1.5 rounded-full shrink-0 ${getDotColor(meeting.status)}`} />
                                                        <span className="font-mono text-[10px] font-semibold text-[var(--ink-2)] shrink-0 tabular-nums">
                                                            {formatTime(meeting.start_time)}
                                                        </span>
                                                        <span className="truncate text-[var(--ink)] font-medium">{meeting.title}</span>
                                                    </div>
                                                ))}
                                                {dayMeetings.length > 3 && (
                                                    <div className="px-1.5 text-[10px] text-[var(--wa)] font-mono font-medium">
                                                        +{dayMeetings.length - 3} rapat lainnya
                                                    </div>
                                                )}
                                            </div>

                                            {/* Mobile: Compact status dots */}
                                            <div className="flex sm:hidden flex-wrap gap-1 pt-0.5">
                                                {dayMeetings.slice(0, 4).map(meeting => (
                                                    <span
                                                        key={meeting.id}
                                                        className={`size-2 rounded-full ${getDotColor(meeting.status)}`}
                                                    />
                                                ))}
                                            </div>
                                        </>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Selected Day Agenda Footer Strip (Helpful on both Mobile & Desktop) */}
                {selectedDay && (
                    <div className="border-t border-[var(--line)] bg-[var(--subtle)] px-4 py-3">
                        <div className="flex items-center justify-between gap-2 mb-2">
                            <span className="text-[11px] font-semibold font-mono uppercase tracking-wider text-[var(--ink-2)]">
                                Agenda {selectedDay} {format(currentMonth, 'MMMM yyyy', { locale: idLocale })}
                            </span>
                            <span className="text-[11px] font-mono text-[var(--ink-3)]">
                                {selectedDayMeetings.length} jadwal
                            </span>
                        </div>
                        {selectedDayMeetings.length === 0 ? (
                            <p className="text-[12px] text-[var(--ink-3)]">
                                Tidak ada jadwal rapat pada tanggal ini.
                            </p>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                                {selectedDayMeetings.map(meeting => (
                                    <div
                                        key={meeting.id}
                                        onClick={() => navigate(`/admin/meetings/${meeting.id}`)}
                                        className="flex items-center justify-between gap-3 px-3 py-2 rounded-[5px] border border-[var(--line)] bg-[var(--canvas)] hover:border-[var(--wa)]/40 hover:bg-[var(--hover)]/50 cursor-pointer transition-colors"
                                    >
                                        <div className="min-w-0 flex items-center gap-2">
                                            <span className={`size-2 rounded-full shrink-0 ${getDotColor(meeting.status)}`} />
                                            <div className="min-w-0">
                                                <div className="text-[12px] font-semibold text-[var(--ink)] truncate">{meeting.title}</div>
                                                <div className="text-[11px] font-mono text-[var(--ink-3)]">
                                                    {formatTime(meeting.start_time)}–{formatTime(meeting.end_time)}
                                                    {(meeting.room?.name || meeting.room_name) ? ` • ${meeting.room?.name || meeting.room_name}` : ''}
                                                </div>
                                            </div>
                                        </div>
                                        <Eye className="size-3.5 text-[var(--ink-3)] shrink-0" />
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </div>
        );
    };

    return (
        <AdminLayout>
            <IndexPage
                title="Manajemen Rapat"
                description="Kelola jadwal rapat resmi, koordinasi, notulensi, dan presensi peserta."
                headerExtra={
                    <div className="inline-flex items-center rounded-[6px] border border-[var(--line)] bg-[var(--rail)] p-0.5 gap-0.5">
                        <button
                            type="button"
                            className={`h-7 px-2.5 rounded-[4px] inline-flex items-center gap-1.5 text-[12px] transition-colors cursor-pointer ${
                                viewMode === 'list'
                                    ? 'bg-[var(--canvas)] text-[var(--wa)] font-semibold border border-[var(--line)] shadow-[0_1px_2px_rgba(24,23,21,0.05)]'
                                    : 'text-[var(--ink-2)] hover:text-[var(--ink)] font-medium border border-transparent'
                            }`}
                            onClick={() => setViewMode('list')}
                        >
                            <List className="size-3.5" /> List
                        </button>
                        <button
                            type="button"
                            className={`h-7 px-2.5 rounded-[4px] inline-flex items-center gap-1.5 text-[12px] transition-colors cursor-pointer ${
                                viewMode === 'calendar'
                                    ? 'bg-[var(--canvas)] text-[var(--wa)] font-semibold border border-[var(--line)] shadow-[0_1px_2px_rgba(24,23,21,0.05)]'
                                    : 'text-[var(--ink-2)] hover:text-[var(--ink)] font-medium border border-transparent'
                            }`}
                            onClick={() => setViewMode('calendar')}
                        >
                            <CalendarDays className="size-3.5" /> Kalender
                        </button>
                    </div>
                }
                actions={
                    hasPermission('meeting.create') ? [
                        {
                            label: 'Buat Rapat',
                            onClick: () => navigate('/admin/meetings/create'),
                            icon: Plus,
                        }
                    ] : []
                }
                data={paginatedData}
                columns={columns}
                pagination={viewMode === 'calendar' ? undefined : paginationInfo}
                onPageChange={(p) => {
                    const params = new URLSearchParams(searchParams);
                    params.set('page', p.toString());
                    setSearchParams(params);
                }}
                onPerPageChange={(pp) => setPagination({ ...pagination, per_page: pp, current_page: 1 })}
                searchValue={viewMode === 'list' ? filterValues.search : undefined}
                searchPlaceholder="Cari judul, No Rapat..."
                onSearchChange={viewMode === 'list' ? (val: string) => handleFilterChange('search', val) : undefined}
                onFilterSubmit={handleFilterSubmit}
                onFilterReset={handleFilterReset}
                emptyMessage="Belum ada data rapat"
                emptyIcon={CalendarDays}
                isLoading={loading}
                tableContent={viewMode === 'calendar' ? renderCalendarView() : undefined}
            />

            <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Hapus Rapat</DialogTitle>
                        <DialogDescription>
                            Apakah Anda yakin ingin menghapus jadwal rapat ini? Tindakan ini tidak dapat dibatalkan.
                        </DialogDescription>
                    </DialogHeader>
                    {meetingToDelete && (
                        <div className="py-4">
                            <div className="rounded-lg bg-muted p-4">
                                <p className="text-sm font-medium">{meetingToDelete.title}</p>
                                <p className="text-sm text-muted-foreground">No: {meetingToDelete.meeting_number}</p>
                            </div>
                        </div>
                    )}
                    <DialogFooter>
                        <Button
                            variant="outline"
                            onClick={() => {
                                setDeleteDialogOpen(false);
                                setMeetingToDelete(null);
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
        </AdminLayout>
    );
}
