import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import HrLayout from '@/layouts/hr-layout';
import { useAuth } from '@/contexts/AuthContext';
import api, { getApiUrl } from '@/lib/api';
import { toast } from 'sonner';
import {
  Clock,
  MapPin,
  Camera,
  LogIn,
  LogOut,
  Zap,
  QrCode,
  CalendarPlus,
  CheckCircle2,
  AlertCircle,
  Calendar,
  Sparkles,
  RefreshCw,
  Search,
  Filter,
  Eye,
  User,
  ShieldCheck,
  ShieldAlert,
  ChevronLeft,
  ChevronRight,
  Info,
  Building,
  Check,
  XCircle,
  Briefcase,
  FileText,
  History,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { SearchableSelect } from '@/components/SearchableSelect';
import { LeaveLetterAttachmentPicker, LeaveLetterBadge, type LeaveLetterValue } from '@/components/LeaveLetterAttachmentPicker';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { WebcamCapture } from '@/components/attendance/WebcamCapture';
import { QRScanner } from '@/components/attendance/QRScanner';
import { cn } from '@/lib/utils';

interface WorkLocation {
  id: number;
  name: string;
  latitude: float64;
  longitude: float64;
  radius: number;
}

type float64 = number;

const DAY_NAMES = ['MIN', 'SEN', 'SEL', 'RAB', 'KAM', 'JUM', 'SAB'];
const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

// Real-time Live Clock Badge (Isolated component to prevent re-rendering the entire 2800-line portal every second)
const LiveClockBadge = React.memo(function LiveClockBadge() {
  const [time, setTime] = useState<Date>(new Date());

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const formatClock = (date: Date) => {
    const h = String(date.getHours()).padStart(2, '0');
    const m = String(date.getMinutes()).padStart(2, '0');
    const s = String(date.getSeconds()).padStart(2, '0');
    return `${h}:${m}:${s}`;
  };

  return (
    <div className="flex items-center justify-between sm:justify-end gap-2.5 px-3 py-1.5 rounded-[5px] border border-[var(--line)] bg-[var(--subtle)] text-xs shadow-none font-mono w-full sm:w-auto tabular-nums">
      <div className="flex items-center gap-2">
        <span className="size-2 rounded-full bg-[var(--wa)] shrink-0" />
        <Clock className="size-3.5 text-[var(--ink-2)] shrink-0" />
        <span className="font-bold text-[var(--ink)] text-[13.5px] tracking-wider">{formatClock(time)}</span>
        <span className="text-[10px] font-semibold text-[var(--ink-2)] border border-[var(--line)] bg-[var(--canvas)] px-1.5 py-0.5 rounded-[4px]">WIB</span>
      </div>
      <span className="text-[var(--ink-3)] font-sans text-[11.5px] border-l border-[var(--line)] pl-2.5 truncate">
        {time.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
      </span>
    </div>
  );
});

export default function MyAttendancePortal() {
  const navigate = useNavigate();
  const { user } = useAuth();

  // Employee details
  const [employee, setEmployee] = useState<any>(null);
  const [isLoadingEmployee, setIsLoadingEmployee] = useState(true);

  // Today's Attendance State
  const [todayAttendance, setTodayAttendance] = useState<any>(null);
  const [todayAttendances, setTodayAttendances] = useState<any[]>([]);
  const [todaySchedule, setTodaySchedule] = useState<any>(null);
  const [todayStatusInfo, setTodayStatusInfo] = useState<any>(null);
  const [isLoadingToday, setIsLoadingToday] = useState(true);

  // GPS & Geofence State
  const [coords, setCoords] = useState<{ latitude: number; longitude: number; accuracy?: number } | null>(null);
  const [locationName, setLocationName] = useState<string>('Mencari lokasi GPS...');
  const [isInsideGeofence, setIsInsideGeofence] = useState<boolean | null>(null);
  const [closestDistance, setClosestDistance] = useState<number | null>(null);
  const [workLocations, setWorkLocations] = useState<WorkLocation[]>([]);
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [isMockDetected, setIsMockDetected] = useState<boolean>(false);
  const [mockReason, setMockReason] = useState<string>('');
  const lastLocationRef = useRef<{ latitude: number; longitude: number; timestamp: number } | null>(null);

  // History Tab & Filter State
  const [activeTab, setActiveTab] = useState<'attendance' | 'leaves' | 'profile'>('attendance');
  const [attendanceHistory, setAttendanceHistory] = useState<any[]>([]);
  const [attendanceTotal, setAttendanceTotal] = useState<number>(0);
  const [attendancePage, setAttendancePage] = useState<number>(1);
  const [attendancePerPage] = useState<number>(10);
  const [attendanceFilter, setAttendanceFilter] = useState<string>('all');
  const [attendanceSearch, setAttendanceSearch] = useState<string>('');
  const [isLoadingHistory, setIsLoadingHistory] = useState<boolean>(false);
  const [historyModalOpen, setHistoryModalOpen] = useState<boolean>(false);

  // Jadwal Kerja & Skor Disiplin States
  const [selectedScheduleDate, setSelectedScheduleDate] = useState<Date>(new Date());
  const [scheduleCenterDate, setScheduleCenterDate] = useState<Date>(new Date());
  const [disciplineMonthDate, setDisciplineMonthDate] = useState<Date>(new Date());
  const [allAttendances, setAllAttendances] = useState<any[]>([]);
  const [rosterSchedules, setRosterSchedules] = useState<any[]>([]);
  const [employeeSchedules, setEmployeeSchedules] = useState<any[]>([]);
  const [workSchedules, setWorkSchedules] = useState<any[]>([]);

  // Leave History & Form State
  const [leaveHistory, setLeaveHistory] = useState<any[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<any[]>([]);
  const [colleagues, setColleagues] = useState<any[]>([]);
  const [isLoadingLeaves, setIsLoadingLeaves] = useState<boolean>(false);

  // Modals State
  const [checkinModalOpen, setCheckinModalOpen] = useState(false);
  const [checkoutModalOpen, setCheckoutModalOpen] = useState(false);
  const [earlyLeaveModalOpen, setEarlyLeaveModalOpen] = useState(false);
  const [meetingModalOpen, setMeetingModalOpen] = useState(false);
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [selectedDetail, setSelectedDetail] = useState<any>(null);

  // Action Inputs
  const [capturedPhoto, setCapturedPhoto] = useState<string>('');
  const [actionNotes, setActionNotes] = useState<string>('');
  const [earlyReason, setEarlyReason] = useState<string>('');
  const [meetingToken, setMeetingToken] = useState<string>('');
  const [meetingMethod, setMeetingMethod] = useState<'scan' | 'manual'>('scan');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Leave Form Inputs
  const [leaveForm, setLeaveForm] = useState({
    leave_type_id: '',
    start_date: new Date().toISOString().substring(0, 10),
    end_date: new Date().toISOString().substring(0, 10),
    reason: '',
    emergency_phone: '',
    delegation_to: '',
  });
  const [leaveLetter, setLeaveLetter] = useState<LeaveLetterValue>({
    letter_source: 'none',
    letter_ref_id: null,
    attachment: null,
    attachment_name: null,
  });

  // Haversine formula for client-side geofencing distance check
  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371000; // meters
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  // Anti-Fake GPS Detection Engine (Clean & Accurate without False Positives)
  const analyzeMockLocation = (
    pos: GeolocationPosition
  ): { isMock: boolean; reason: string } => {
    const c = pos.coords as any;
    const accuracy = c.accuracy;

    // 1. Direct browser / OS mock flag (Android WebView / custom browser flag)
    if (
      c.isMock === true ||
      c.mocked === true ||
      (pos as any).isMock === true ||
      (pos as any).mocked === true
    ) {
      return { isMock: true, reason: 'Aplikasi Mock Location (Fake GPS) terdeteksi aktif pada perangkat.' };
    }

    // 2. Unrealistic zero or negative accuracy
    if (accuracy !== undefined && accuracy !== null && accuracy <= 0) {
      return { isMock: true, reason: 'Akurasi sinyal GPS 0m (injeksi koordinat tiruan).' };
    }

    return { isMock: false, reason: '' };
  };

  // Fetch Geolocation
  const refreshLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Browser Anda tidak mendukung Geolocation.');
      setLocationName('Geolocation tidak didukung browser');
      return;
    }

    // Clear any stale teleportation test data
    try {
      localStorage.removeItem('anti_fake_gps_last_pos');
    } catch {}

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const userLat = pos.coords.latitude;
        const userLon = pos.coords.longitude;
        const accuracy = Math.round(pos.coords.accuracy);

        // Run Anti-Fake GPS Detection
        const mockResult = analyzeMockLocation(pos);
        setIsMockDetected(mockResult.isMock);
        setMockReason(mockResult.reason);

        setCoords({ latitude: userLat, longitude: userLon, accuracy });

        if (mockResult.isMock) {
          toast.error('⚠️ Fake GPS Terdeteksi!', {
            description: mockResult.reason,
          });
        }

        // Compare with work locations
        if (workLocations.length > 0) {
          let minDistance = Infinity;
          let inside = false;
          let nearestLoc = workLocations[0];

          for (const loc of workLocations) {
            const dist = calculateDistance(userLat, userLon, loc.latitude, loc.longitude);
            if (dist < minDistance) {
              minDistance = dist;
              nearestLoc = loc;
            }
            if (dist <= loc.radius) {
              inside = true;
            }
          }

          setClosestDistance(Math.round(minDistance));
          setIsInsideGeofence(inside);
          if (inside) {
            setLocationName(`Di dalam area: ${nearestLoc.name} (${Math.round(minDistance)}m dari titik pusat)`);
          } else {
            setLocationName(`Di luar radius: ${Math.round(minDistance)}m dari ${nearestLoc.name} (Maks. ${nearestLoc.radius}m)`);
          }
        } else {
          setLocationName(`Koordinat: ${userLat.toFixed(5)}, ${userLon.toFixed(5)}`);
          setIsInsideGeofence(true);
        }

        setIsLocating(false);
      },
      (err) => {
        console.warn('Geolocation error:', err);
        let msg = 'Gagal mendeteksi lokasi GPS.';
        if (err.code === 1) msg = 'Izin akses lokasi (GPS) ditolak.';
        else if (err.code === 2) msg = 'Posisi lokasi tidak tersedia.';
        else if (err.code === 3) msg = 'Deteksi lokasi timeout.';
        toast.error(msg);
        setLocationName('Lokasi GPS belum terdeteksi (Izinkan akses lokasi)');
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 }
    );
  };

  // Initial load: Fetch Employee, Work Locations, Leave Types, Colleagues
  useEffect(() => {
    const initData = async () => {
      if (!user?.id) return;
      setIsLoadingEmployee(true);

      try {
        // 1. Fetch Employee record
        const empRes = await api.get(`/employees/by-user/${user.id}`);
        const emp = empRes.data?.data || empRes.data;
        setEmployee(emp);

        // 2. Fetch Work Locations
        try {
          const locRes = await api.get('/work-locations');
          const locs = locRes.data?.data || locRes.data || [];
          setWorkLocations(Array.isArray(locs) ? locs.filter((l: any) => l.is_active) : []);
        } catch (e) { }

        // 3. Fetch Leave Types
        try {
          const ltRes = await api.get('/leave-types');
          setLeaveTypes(ltRes.data?.data || ltRes.data || []);
        } catch (e) { }
      } catch (err) {
        console.error('Failed to load profile', err);
      } finally {
        setIsLoadingEmployee(false);
      }
    };

    initData();
  }, [user]);

  // Lazy-fetch colleagues for leave delegation on-demand
  const fetchColleagues = async () => {
    if (colleagues.length > 0) return;
    try {
      const colRes = await api.get('/employees?perPage=100');
      setColleagues(colRes.data?.data || colRes.data || []);
    } catch (e) { }
  };

  // Once work locations are loaded, trigger GPS refresh
  useEffect(() => {
    refreshLocation();
  }, [workLocations]);

  // Fetch Today's Attendance & Shift
  const fetchTodayData = async () => {
    if (!employee?.id) return;
    setIsLoadingToday(true);

    try {
      const todayStr = new Date().toLocaleDateString('en-CA');

      // Check current day attendance
      const res = await api.get(`/attendances?employee_id=${employee.id}&page=1&perPage=50`);
      const allToday = (res.data?.data || []).filter((a: any) => a.date?.substring(0, 10) === todayStr);
      setTodayAttendances(allToday);

      const openSession = allToday.find((a: any) => a.clock_in && !a.clock_out);
      const latestSession = allToday[0] || null;
      setTodayAttendance(openSession || latestSession);

      // Check Roster / Work Schedule for today
      try {
        const rosterRes = await api.get(`/roster-schedules?employee_id=${employee.id}&date=${todayStr}`);
        const rosters = (rosterRes.data?.data || rosterRes.data || []).filter(
          (r: any) => (r.date || '').substring(0, 10) === todayStr
        );
        if (rosters.length > 0) {
          if (openSession?.work_schedule_id) {
            const matched = rosters.find((r: any) => r.work_schedule_id === openSession.work_schedule_id);
            setTodaySchedule(matched || rosters[0]);
          } else {
            const completedWSIds = allToday.filter((a: any) => a.clock_out).map((a: any) => a.work_schedule_id);
            const remaining = rosters.filter((r: any) => !completedWSIds.includes(r.work_schedule_id));
            setTodaySchedule(remaining.length > 0 ? remaining[0] : null);
          }
        } else {
          setTodaySchedule(null);
        }
      } catch (e) {
        setTodaySchedule(null);
      }

      // Check Today's Schedule & Attendance Status from backend
      try {
        const statusRes = await api.get(`/attendances/today-status?employee_id=${employee.id}&date=${todayStr}`);
        const sInfo = statusRes.data?.data || statusRes.data;
        if (sInfo) {
          setTodayStatusInfo(sInfo);
        }
      } catch (e) { }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoadingToday(false);
    }
  };

  // Fetch Attendance History
  const fetchAttendanceHistory = async () => {
    if (!employee?.id) return;
    setIsLoadingHistory(true);
    try {
      let url = `/attendances?employee_id=${employee.id}&page=${attendancePage}&perPage=${attendancePerPage}`;
      if (attendanceSearch) {
        url += `&search=${encodeURIComponent(attendanceSearch)}`;
      }

      const res = await api.get(url);
      let list = Array.isArray(res.data?.data) ? res.data.data : (Array.isArray(res.data) ? res.data : []);

      // If allAttendances is empty, sync with list
      setAllAttendances((prev) => (prev.length === 0 && list.length > 0 ? list : prev));

      // Apply client-side filter for tabs if needed
      if (attendanceFilter === 'early_leave') {
        list = list.filter((item: any) => item.status === 'early_leave' || (item.notes && item.notes.includes('Pulang Cepat')));
      } else if (attendanceFilter === 'late') {
        list = list.filter((item: any) => item.status === 'late' || (item.late_minutes && item.late_minutes > 0));
      }

      setAttendanceHistory(list);
      setAttendanceTotal(res.data?.total || list.length);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoadingHistory(false);
    }
  };

  // Fetch Leave History
  const fetchLeaveHistory = async () => {
    if (!employee?.id) return;
    setIsLoadingLeaves(true);
    try {
      const res = await api.get(`/leaves?employee_id=${employee.id}&perPage=50`);
      setLeaveHistory(res.data?.data || res.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoadingLeaves(false);
    }
  };

  // Fetch All Attendances for Calendar Strip & Discipline Score
  const fetchAllAttendances = async (empId?: number) => {
    const targetId = empId || employee?.id;
    if (!targetId) return;
    try {
      const res = await api.get(`/attendances?employee_id=${targetId}&page=1&perPage=200`);
      const list = Array.isArray(res.data?.data) ? res.data.data : (Array.isArray(res.data) ? res.data : []);
      setAllAttendances(list);
    } catch (err) {
      console.error('Failed to load all attendances', err);
    }
  };

  // Fetch Roster Schedules, Employee Weekly Schedules, and Master Work Schedules
  const fetchSchedules = async (empId?: number, usrId?: number) => {
    const targetEmpId = empId || employee?.id;
    const targetUserId = usrId || employee?.user_id || user?.id;
    if (!targetEmpId) return;

    try {
      const [rosterRes, empSchedRes, wsRes] = await Promise.allSettled([
        api.get(`/roster-schedules?employee_id=${targetEmpId}&per_page=1000`),
        targetUserId ? api.get(`/employee-schedules?user_id=${targetUserId}`) : Promise.resolve({ data: [] } as any),
        api.get('/work-schedules'),
      ]);

      if (rosterRes.status === 'fulfilled') {
        const raw = rosterRes.value.data;
        const list = Array.isArray(raw?.data) ? raw.data : (Array.isArray(raw) ? raw : []);
        setRosterSchedules(list);
      }
      if (empSchedRes.status === 'fulfilled') {
        const raw = empSchedRes.value.data;
        const list = Array.isArray(raw?.data) ? raw.data : (Array.isArray(raw) ? raw : []);
        setEmployeeSchedules(list);
      }
      if (wsRes.status === 'fulfilled') {
        const raw = wsRes.value.data;
        const list = Array.isArray(raw?.data) ? raw.data : (Array.isArray(raw) ? raw : []);
        setWorkSchedules(list);
      }
    } catch (e) {
      console.error('Failed to load schedules', e);
    }
  };

  useEffect(() => {
    if (employee?.id) {
      fetchTodayData();
      fetchAttendanceHistory();
      fetchLeaveHistory();
      fetchAllAttendances();
      fetchSchedules();
    }
  }, [employee, attendancePage, attendanceFilter]);

  // -------------------------------------------------------------
  // ACTION HANDLERS
  // -------------------------------------------------------------

  // 1. Handle Check-In Submission
  const handleCheckIn = async () => {
    if (isMockDetected) {
      toast.error('⚠️ Presensi Ditolak: Fake GPS Terdeteksi!', {
        description: mockReason || 'Harap matikan aplikasi Fake GPS / Mock Location terlebih dahulu.',
      });
      return;
    }

    if (!capturedPhoto) {
      toast.error('Harap ambil foto selfie wajah terlebih dahulu.');
      return;
    }

    setIsSubmitting(true);
    try {
      const now = new Date();
      const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
      const dateStr = now.toLocaleDateString('en-CA');

      const payload: any = {
        employee_id: employee?.id,
        date: dateStr,
        clock_in_time: timeStr,
        photo: capturedPhoto,
        is_mocked: isMockDetected,
      };

      if (coords) {
        payload.latitude = coords.latitude;
        payload.longitude = coords.longitude;
      }
      if (actionNotes) {
        payload.notes = actionNotes;
      }

      const res = await api.post('/attendances/check-in', payload);

      toast.success('🎉 Presensi Masuk (Check-In) Berhasil Dicatat!');
      setCheckinModalOpen(false);
      setCapturedPhoto('');
      setActionNotes('');
      fetchTodayData();
      fetchAttendanceHistory();
      fetchAllAttendances();
    } catch (err: any) {
      const errorMsg = err?.response?.data?.error || 'Gagal melakukan check-in.';
      toast.error(errorMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // 2. Handle Check-Out Submission
  const handleCheckOut = async () => {
    if (isMockDetected) {
      toast.error('⚠️ Presensi Ditolak: Fake GPS Terdeteksi!', {
        description: mockReason || 'Harap matikan aplikasi Fake GPS / Mock Location terlebih dahulu.',
      });
      return;
    }

    if (!capturedPhoto) {
      toast.error('Harap ambil foto selfie wajah terlebih dahulu.');
      return;
    }

    setIsSubmitting(true);
    try {
      const now = new Date();
      const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
      const dateStr = now.toLocaleDateString('en-CA');

      const payload: any = {
        employee_id: employee?.id,
        date: dateStr,
        clock_out_time: timeStr,
        photo: capturedPhoto,
        is_mocked: isMockDetected,
      };

      if (coords) {
        payload.latitude = coords.latitude;
        payload.longitude = coords.longitude;
      }
      if (actionNotes) {
        payload.notes = actionNotes;
      }

      await api.post('/attendances/check-out', payload);

      toast.success('🎉 Presensi Pulang (Check-Out) Berhasil!');
      setCheckoutModalOpen(false);
      setCapturedPhoto('');
      setActionNotes('');
      fetchTodayData();
      fetchAttendanceHistory();
      fetchAllAttendances();
    } catch (err: any) {
      const errorMsg = err?.response?.data?.error || 'Gagal melakukan check-out.';
      toast.error(errorMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // 3. Handle Early Leave (Pulang Cepat) Submission
  const handleEarlyLeave = async () => {
    if (isMockDetected) {
      toast.error('⚠️ Pengajuan Ditolak: Fake GPS Terdeteksi!', {
        description: mockReason || 'Harap matikan aplikasi Fake GPS / Mock Location terlebih dahulu.',
      });
      return;
    }

    if (!earlyReason.trim()) {
      toast.error('Alasan pulang cepat wajib diisi.');
      return;
    }
    if (!capturedPhoto) {
      toast.error('Harap ambil foto selfie wajah sebagai bukti kehadiran.');
      return;
    }

    setIsSubmitting(true);
    try {
      const now = new Date();
      const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
      const dateStr = now.toLocaleDateString('en-CA');

      const payload: any = {
        employee_id: employee?.id,
        date: dateStr,
        clock_out_time: timeStr,
        status: 'early_leave',
        notes: `[Pulang Cepat - Menunggu ACC HR] ${earlyReason.trim()}`,
        photo: capturedPhoto,
        is_mocked: isMockDetected,
      };

      if (coords) {
        payload.latitude = coords.latitude;
        payload.longitude = coords.longitude;
      }

      await api.post('/attendances/check-out', payload);

      toast.success('⚡ Pulang Cepat Berhasil Diajukan!', {
        description: 'Pengajuan telah dicatat dan sedang menunggu persetujuan (ACC) HR.',
      });
      setEarlyLeaveModalOpen(false);
      setCapturedPhoto('');
      setEarlyReason('');
      fetchTodayData();
      fetchAttendanceHistory();
      fetchAllAttendances();
    } catch (err: any) {
      const errorMsg = err?.response?.data?.error || 'Gagal mengajukan pulang cepat.';
      toast.error(errorMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Helper to extract clean token from URL or raw string
  const extractMeetingToken = (raw: string): string => {
    const text = raw.trim();
    try {
      if (text.startsWith('http://') || text.startsWith('https://')) {
        const url = new URL(text);
        const queryToken = url.searchParams.get('token');
        if (queryToken) return queryToken.trim();
        const segments = url.pathname.split('/').filter(Boolean);
        if (segments.length > 0) return segments[segments.length - 1].trim();
      }
    } catch (e) {
      // fallback
    }
    return text;
  };

  // 4. Handle Meeting Check-In by Token or QR Code
  const handleMeetingCheckin = async (e?: React.FormEvent, overrideToken?: string) => {
    if (e) e.preventDefault();
    const targetToken = (overrideToken || meetingToken || '').trim();
    if (!targetToken) {
      toast.error('Token rapat tidak boleh kosong.');
      return;
    }

    setIsSubmitting(true);
    try {
      const cleanToken = extractMeetingToken(targetToken);
      const res = await api.post(`/meetings/check-in-by-token?token=${encodeURIComponent(cleanToken)}`, {
        user_id: user?.id,
      });

      toast.success('🎉 Presensi Rapat Berhasil!', {
        description: `Kehadiran Anda pada rapat "${res.data.meeting_title || 'Agenda Rapat'}" telah dicatat.`,
      });
      setMeetingModalOpen(false);
      setMeetingToken('');
    } catch (err: any) {
      const errorMsg = err?.response?.data?.error || 'Token QR Code rapat tidak valid atau sudah kedaluwarsa.';
      toast.error(errorMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // 5. Handle Leave Request Submission
  const handleLeaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveForm.leave_type_id) {
      toast.error('Pilih jenis cuti/izin.');
      return;
    }
    if (!leaveForm.reason.trim()) {
      toast.error('Alasan cuti/izin wajib diisi.');
      return;
    }

    // Calculate total days
    const start = new Date(leaveForm.start_date);
    const end = new Date(leaveForm.end_date);
    const diffTime = Math.abs(end.getTime() - start.getTime());
    const totalDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

    setIsSubmitting(true);
    try {
      await api.post('/leaves', {
        employee_id: employee?.id,
        leave_type_id: parseInt(leaveForm.leave_type_id),
        start_date: leaveForm.start_date,
        end_date: leaveForm.end_date,
        total_days: totalDays > 0 ? totalDays : 1,
        reason: leaveForm.reason.trim(),
        attachment: leaveLetter.letter_source === 'upload' ? leaveLetter.attachment : null,
        letter_source: leaveLetter.letter_source === 'none' ? null : leaveLetter.letter_source,
        letter_ref_id:
          leaveLetter.letter_source === 'outgoing_letter' || leaveLetter.letter_source === 'incoming_letter'
            ? leaveLetter.letter_ref_id
            : null,
        emergency_phone: leaveForm.emergency_phone.trim() || null,
        delegation_to: leaveForm.delegation_to ? parseInt(leaveForm.delegation_to) : null,
        status: 'pending',
      });

      toast.success('Pengajuan Cuti / Izin Berhasil Dikirim!', {
        description: 'Menunggu peninjauan dan persetujuan dari pihak HR.',
      });
      setLeaveModalOpen(false);
      setLeaveForm({
        leave_type_id: '',
        start_date: new Date().toISOString().substring(0, 10),
        end_date: new Date().toISOString().substring(0, 10),
        reason: '',
        emergency_phone: '',
        delegation_to: '',
      });
      setLeaveLetter({ letter_source: 'none', letter_ref_id: null, attachment: null, attachment_name: null });
      fetchLeaveHistory();
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Gagal mengirim pengajuan cuti.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Status Styling Configuration
  const statusConfig: Record<string, { label: string; className: string }> = {
    present: { label: 'Hadir', className: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
    late: { label: 'Terlambat', className: 'bg-amber-100 text-amber-800 border-amber-200' },
    early_leave: { label: 'Pulang Cepat', className: 'bg-orange-100 text-orange-800 border-orange-200' },
    late_early_leave: { label: 'Terlambat & Pulang Awal', className: 'bg-rose-100 text-rose-800 border-rose-200' },
    sick: { label: 'Sakit', className: 'bg-blue-100 text-blue-800 border-blue-200' },
    permit: { label: 'Izin', className: 'bg-purple-100 text-purple-800 border-purple-200' },
    leave: { label: 'Cuti', className: 'bg-indigo-100 text-indigo-800 border-indigo-200' },
    absent: { label: 'Absen', className: 'bg-red-100 text-red-800 border-red-200' },
  };

  // Helper date formatters
  const formatTime = (t: string | null) => (t ? (t.length >= 5 ? t.substring(0, 5) : t) : '-');
  const formatDate = (d: string | null) =>
    d
      ? new Date(d).toLocaleDateString('id-ID', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
      : '-';

  const formatClock = (date: Date) => {
    const h = String(date.getHours()).padStart(2, '0');
    const m = String(date.getMinutes()).padStart(2, '0');
    const s = String(date.getSeconds()).padStart(2, '0');
    return `${h}:${m}:${s}`;
  };

  const hasActiveSession = !!todayAttendance && !!todayAttendance.clock_in && !todayAttendance.clock_out;

  return (
    <HrLayout>
      <div className="w-full space-y-4 pb-20 font-sans">
        {/* =========================================================
            UNIFIED TOP CARD: Header, Clock & Quick Action Toolbar
        ========================================================= */}
        <div className="w-full border border-[var(--line)] rounded-[6px] bg-[var(--canvas)] shadow-none overflow-hidden flex flex-col">
          {/* Top Header */}
          <div className="px-4 py-3 border-b border-[var(--line)] bg-[var(--canvas)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
            <div className="flex items-start sm:items-center gap-2.5 min-w-0">
              <div className="size-8 rounded-[6px] bg-[var(--wa-tint)] text-[var(--wa)] border border-[var(--wa)]/15 flex items-center justify-center shrink-0">
                <Clock className="size-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-[14px] font-bold tracking-[-0.015em] text-[var(--ink)] truncate">
                    Portal Presensi
                  </h1>
                  <Badge variant="secondary" className="rounded-[4px] border border-[var(--line)] bg-[var(--rail)] text-[var(--ink-2)] font-mono text-[10.5px] font-medium py-0.5 px-1.5">
                    {employee?.position || 'Karyawan'}
                  </Badge>
                  <button
                    type="button"
                    onClick={() => navigate('/hr/presensi-qr')}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] border border-[var(--wa)]/30 bg-[var(--wa-tint)] text-[var(--wa)] text-[10.5px] font-semibold hover:opacity-85 cursor-pointer"
                    title="Presensi tanpa GPS dengan memindai QR dinamis di lokasi"
                  >
                    <QrCode className="size-3" /> QR Kiosk (Tanpa GPS)
                  </button>
                </div>
                <p className="text-[11.5px] text-[var(--ink-3)] font-mono truncate mt-0.5">
                  <span className="font-sans font-semibold text-[var(--ink)]">{employee ? `${employee.first_name} ${employee.last_name || ''}` : user?.name || 'Pegawai'}</span> • NIK {employee?.nik || employee?.employee_id || '-'}
                </p>
              </div>
            </div>

            <LiveClockBadge />
          </div>

          {/* Mobile-First Action Deck */}
          <div className="p-3.5 sm:p-4 bg-[var(--subtle)] border-b border-[var(--line)] space-y-2.5">
            {/* Primary Thumb-Friendly Attendance Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <Button
                disabled={todayStatusInfo ? (!todayStatusInfo.can_check_in || todayStatusInfo.is_on_leave) : hasActiveSession}
                onClick={() => {
                  setCapturedPhoto('');
                  setActionNotes('');
                  setCheckinModalOpen(true);
                  refreshLocation();
                }}
                className={cn(
                  "h-10 sm:h-11 text-[13px] font-semibold gap-2 w-full px-4 rounded-[5px] shadow-none transition-colors",
                  todayStatusInfo?.is_on_leave
                    ? "bg-[var(--warn-tint)] text-[var(--warn-ink)] border border-[var(--warn-ink)]/25 cursor-not-allowed hover:bg-[var(--warn-tint)]"
                    : todayStatusInfo?.is_day_off || todayStatusInfo?.all_completed
                    ? "bg-[var(--rail)] text-[var(--ink-3)] border border-[var(--line)] cursor-not-allowed hover:bg-[var(--rail)]"
                    : hasActiveSession
                    ? "bg-[var(--wa-tint)] text-[var(--wa)] border border-[var(--wa)]/25 cursor-not-allowed hover:bg-[var(--wa-tint)]"
                    : "bg-[var(--wa)] hover:bg-[var(--wa-hover)] text-white border border-[var(--wa)]"
                )}
              >
                <LogIn className="size-4 shrink-0" />
                <span className="truncate">
                  {todayStatusInfo?.is_on_leave
                    ? 'Sedang Cuti'
                    : todayStatusInfo?.is_day_off
                    ? 'Hari Libur'
                    : todayStatusInfo?.all_completed
                    ? 'Shift Hari Ini Selesai'
                    : hasActiveSession
                    ? 'Sesi Presensi Berjalan'
                    : todayStatusInfo?.completed_count > 0
                    ? 'Presensi Shift Berikutnya'
                    : 'Presensi Masuk'}
                </span>
              </Button>

              <Button
                disabled={!hasActiveSession}
                onClick={() => {
                  setCapturedPhoto('');
                  setActionNotes('');
                  setCheckoutModalOpen(true);
                  refreshLocation();
                }}
                className={cn(
                  "h-10 sm:h-11 text-[13px] font-semibold gap-2 w-full px-4 rounded-[5px] shadow-none transition-colors",
                  hasActiveSession
                    ? "bg-[var(--danger)] hover:opacity-90 text-white border border-[var(--danger)]"
                    : "bg-[var(--rail)] text-[var(--ink-3)] border border-[var(--line)] cursor-not-allowed hover:bg-[var(--rail)]"
                )}
              >
                <LogOut className="size-4 shrink-0" />
                <span className="truncate">Presensi Pulang</span>
              </Button>
            </div>

            {/* Secondary Quick Utilities */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
              <Button
                variant="outline"
                disabled={!hasActiveSession}
                onClick={() => {
                  setCapturedPhoto('');
                  setEarlyReason('');
                  setEarlyLeaveModalOpen(true);
                }}
                className="h-9 text-[12px] font-medium gap-1.5 w-full px-3 min-w-0 rounded-[5px] border-[var(--line)] bg-[var(--canvas)] text-[var(--ink)] hover:bg-[var(--hover)] shadow-none justify-start sm:justify-center"
              >
                <Zap className="size-3.5 text-[var(--warn-ink)] shrink-0" />
                <span className="truncate">Pulang Cepat</span>
              </Button>

              <Button
                variant="outline"
                onClick={() => {
                  setMeetingToken('');
                  setMeetingModalOpen(true);
                }}
                className="h-9 text-[12px] font-medium gap-1.5 w-full px-3 min-w-0 rounded-[5px] border-[var(--line)] bg-[var(--canvas)] text-[var(--ink)] hover:bg-[var(--hover)] shadow-none justify-start sm:justify-center"
              >
                <QrCode className="size-3.5 text-[var(--ink-2)] shrink-0" />
                <span className="truncate">Presensi Rapat</span>
              </Button>

              <Button
                variant="outline"
                onClick={() => {
                  fetchColleagues();
                  setLeaveModalOpen(true);
                }}
                className="h-9 text-[12px] font-medium gap-1.5 w-full px-3 min-w-0 rounded-[5px] border-[var(--line)] bg-[var(--canvas)] text-[var(--ink)] hover:bg-[var(--hover)] shadow-none justify-start sm:justify-center"
              >
                <CalendarPlus className="size-3.5 text-[var(--ink-2)] shrink-0" />
                <span className="truncate">Ajukan Cuti</span>
              </Button>

              <Button
                variant="outline"
                onClick={() => {
                  setActiveTab('leaves');
                  setHistoryModalOpen(true);
                }}
                className="h-9 text-[12px] font-medium gap-1.5 w-full px-3 min-w-0 rounded-[5px] border-[var(--line)] bg-[var(--canvas)] text-[var(--ink)] hover:bg-[var(--hover)] shadow-none justify-start sm:justify-center"
              >
                <History className="size-3.5 text-[var(--ink-2)] shrink-0" />
                <span className="truncate">Pantau Cuti</span>
                {leaveHistory.filter((l: any) => l.status === 'pending').length > 0 && (
                  <span className="inline-flex items-center justify-center min-w-4 h-4 px-1 rounded-[4px] bg-[var(--warn-tint)] text-[var(--warn-ink)] border border-[var(--warn-ink)]/25 text-[10px] font-mono font-semibold ml-auto sm:ml-0.5">
                    {leaveHistory.filter((l: any) => l.status === 'pending').length}
                  </span>
                )}
              </Button>
            </div>
          </div>

          {/* 4-Cell Live Telemetry Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 bg-[var(--canvas)]">
            {/* Cell 1: Clock In */}
            <div className="p-3.5 sm:p-4 space-y-1.5 border-b lg:border-b-0 border-r border-[var(--line)]">
              <div className="flex items-center justify-between gap-1.5">
                <span className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider font-mono text-[var(--ink-3)] truncate">
                  <LogIn className="size-3.5 text-[var(--wa)] shrink-0" /> Masuk
                </span>
                {todayAttendance ? (
                  <Badge
                    variant="outline"
                    className={cn("rounded-[4px] font-mono text-[10px] uppercase font-semibold py-0 px-1.5", statusConfig[todayAttendance.status]?.className)}
                  >
                    {statusConfig[todayAttendance.status]?.label || todayAttendance.status}
                  </Badge>
                ) : todayStatusInfo?.is_on_leave ? (
                  <span className="text-[10px] font-mono uppercase font-semibold text-[var(--warn-ink)] bg-[var(--warn-tint)] px-1.5 py-0.5 rounded-[4px] border border-[var(--warn-ink)]/20">
                    Cuti
                  </span>
                ) : todayStatusInfo?.is_day_off ? (
                  <span className="text-[10px] font-mono uppercase font-semibold text-[var(--staff-ink)] bg-[var(--staff-tint)] px-1.5 py-0.5 rounded-[4px] border border-[var(--staff-ink)]/20">
                    Libur
                  </span>
                ) : todayStatusInfo?.all_completed ? (
                  <span className="text-[10px] font-mono uppercase font-semibold text-[var(--wa)] bg-[var(--wa-tint)] px-1.5 py-0.5 rounded-[4px] border border-[var(--wa)]/20">
                    Selesai
                  </span>
                ) : (
                  <span className="text-[10px] font-mono uppercase text-[var(--ink-3)] bg-[var(--rail)] px-1.5 py-0.5 rounded-[4px] border border-[var(--line)]">
                    Belum
                  </span>
                )}
              </div>
              <div className="text-xl sm:text-2xl font-bold font-mono text-[var(--ink)] tracking-tight tabular-nums">
                {formatTime(todayAttendance?.clock_in)}
              </div>
              <div className="text-[11px] text-[var(--ink-3)] truncate">
                {todayAttendance?.late_minutes > 0 ? (
                  <span className="text-[var(--danger)] font-medium">Terlambat {todayAttendance.late_minutes} mnt</span>
                ) : todayStatusInfo?.is_on_leave ? (
                  <span className="text-[var(--warn-ink)] font-medium">
                    Sedang Cuti: {todayStatusInfo?.leave_name || 'Cuti'}
                  </span>
                ) : todayStatusInfo?.is_day_off ? (
                  <span className="text-[var(--staff-ink)] font-medium">Hari ini libur (tidak ada jadwal)</span>
                ) : todayStatusInfo?.all_completed ? (
                  <span className="text-[var(--wa)] font-medium">Semua shift selesai</span>
                ) : (
                  `Shift: ${todayAttendance?.work_schedule_name || todayStatusInfo?.shift_name || todaySchedule?.work_schedule_name || todaySchedule?.name || 'Sesuai Jadwal'}`
                )}
              </div>
            </div>

            {/* Cell 2: Clock Out */}
            <div className="p-3.5 sm:p-4 space-y-1.5 border-b lg:border-b-0 lg:border-r border-[var(--line)]">
              <div className="flex items-center justify-between gap-1.5">
                <span className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider font-mono text-[var(--ink-3)] truncate">
                  <LogOut className="size-3.5 text-[var(--danger)] shrink-0" /> Pulang
                </span>
                {todayAttendance?.status === 'early_leave' && (
                  <span className="text-[10px] font-mono uppercase font-semibold px-1.5 py-0.5 rounded-[4px] bg-[var(--warn-tint)] text-[var(--warn-ink)] border border-[var(--warn-ink)]/20">
                    Pulang Cepat
                  </span>
                )}
              </div>
              <div className="text-xl sm:text-2xl font-bold font-mono text-[var(--ink)] tracking-tight tabular-nums">
                {formatTime(todayAttendance?.clock_out)}
              </div>
              <div className="text-[11px] text-[var(--ink-3)] truncate">
                {todayAttendance?.clock_out ? 'Tercatat Selesai' : (todayAttendance?.clock_in ? 'Sedang Bekerja' : todayStatusInfo?.is_day_off ? 'Tidak Bekerja' : 'Menunggu presensi')}
              </div>
            </div>

            {/* Cell 3: Location / Geofence */}
            <div className="p-3.5 sm:p-4 space-y-1.5 border-r border-[var(--line)]">
              <div className="flex items-center justify-between gap-1.5">
                <span className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider font-mono text-[var(--ink-3)] truncate">
                  <MapPin className="size-3.5 text-[var(--ink-2)] shrink-0" /> Lokasi GPS
                </span>
                <button
                  type="button"
                  onClick={refreshLocation}
                  disabled={isLocating}
                  className="text-[var(--ink-3)] hover:text-[var(--ink)] p-1 rounded-[4px] hover:bg-[var(--hover)] transition-colors cursor-pointer shrink-0"
                  title="Segarkan GPS"
                >
                  <RefreshCw className={`size-3.5 ${isLocating ? 'animate-spin text-[var(--wa)]' : ''}`} />
                </button>
              </div>
              <div className="flex items-center gap-1.5 pt-0.5">
                <span className={`size-2 rounded-full shrink-0 ${isInsideGeofence === true ? 'bg-[var(--wa)]' : isInsideGeofence === false ? 'bg-[var(--warn-ink)]' : 'bg-[var(--ink-3)]'}`} />
                <span className={`text-[13px] font-bold tracking-tight truncate ${isInsideGeofence === true ? 'text-[var(--wa)]' : isInsideGeofence === false ? 'text-[var(--warn-ink)]' : 'text-[var(--ink)]'}`}>
                  {isLocating ? 'Mendeteksi...' : isInsideGeofence === true ? 'Dalam Radius' : isInsideGeofence === false ? 'Luar Radius' : 'Mencari...'}
                </span>
              </div>
              <div className="text-[11px] text-[var(--ink-3)] truncate font-mono" title={locationName}>
                {locationName || 'Mencari sinyal GPS...'}
              </div>
            </div>

            {/* Cell 4: AI Face Status */}
            <div className="p-3.5 sm:p-4 space-y-1.5">
              <div className="flex items-center justify-between gap-1.5">
                <span className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider font-mono text-[var(--ink-3)] truncate">
                  <ShieldCheck className="size-3.5 text-[var(--ink-2)] shrink-0" /> Face AI
                </span>
                <span className={`text-[10px] font-mono uppercase font-semibold px-1.5 py-0.5 border rounded-[4px] ${employee?.photo ? 'bg-[var(--wa-tint)] text-[var(--wa)] border-[var(--wa)]/20' : 'bg-[var(--warn-tint)] text-[var(--warn-ink)] border-[var(--warn-ink)]/20'}`}>
                  {employee?.photo ? 'Aktif' : 'Daftar'}
                </span>
              </div>
              <div className="flex items-center gap-2 min-w-0 pt-0.5">
                <div className="size-6 rounded-[4px] border border-[var(--line)] bg-[var(--rail)] text-[var(--ink-2)] flex items-center justify-center font-bold text-[10px] overflow-hidden shrink-0">
                  {employee?.photo ? (
                    <img src={employee.photo.startsWith('http') || employee.photo.startsWith('data:') ? employee.photo : getApiUrl(employee.photo)} alt="Face" className="w-full h-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                  ) : (
                    <User className="size-3.5" />
                  )}
                </div>
                <span className="text-[13px] font-bold tracking-tight truncate text-[var(--ink)]">
                  {employee?.photo ? 'Wajah Terdaftar' : 'Belum Terdaftar'}
                </span>
              </div>
              <div className="text-[11px] text-[var(--ink-3)] truncate">
                {employee?.photo ? 'Model AI terverifikasi' : 'Ambil selfie saat presensi'}
              </div>
            </div>
          </div>
        </div>

        {/* Features: Jadwal Kerja & Skor Disiplin (Sesuai Fitur Gambar 2, Desain Konsisten Dashboard) */}
        {(() => {
          // Robust date parser for DB strings like "YYYY-MM-DD..." or ISO format
          const getAttendanceDateParts = (dateInput: any) => {
            if (!dateInput) return null;
            const str = String(dateInput).substring(0, 10);
            const match = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
            if (match) {
              return {
                year: parseInt(match[1], 10),
                month: parseInt(match[2], 10) - 1,
                day: parseInt(match[3], 10),
                key: str,
              };
            }
            const d = new Date(dateInput);
            if (!isNaN(d.getTime())) {
              return {
                year: d.getFullYear(),
                month: d.getMonth(),
                day: d.getDate(),
                key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
              };
            }
            return null;
          };

          // Combine all sources: allAttendances, attendanceHistory, todayAttendance
          const combinedList: any[] = Array.from(
            new Map(
              [
                ...(todayAttendance ? [todayAttendance] : []),
                ...(attendanceHistory || []),
                ...(allAttendances || []),
              ].map((item: any) => [item.id || item.date, item])
            ).values()
          );

          // Calculation for Jadwal Kerja
          const calendarDays = [-2, -1, 0, 1, 2].map((offset) => {
            const d = new Date(scheduleCenterDate);
            d.setDate(scheduleCenterDate.getDate() + offset);
            return d;
          });

          const selectedDateKey = `${selectedScheduleDate.getFullYear()}-${String(selectedScheduleDate.getMonth() + 1).padStart(2, '0')}-${String(selectedScheduleDate.getDate()).padStart(2, '0')}`;
          const selectedAtt = combinedList.find((a: any) => {
            const p = getAttendanceDateParts(a.date);
            return p && p.key === selectedDateKey;
          });
          const isSelectedDateToday = selectedScheduleDate.toDateString() === new Date().toDateString();

          const getLeaveForDay = (date: Date) => {
            const dateKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
            return leaveHistory.find((l: any) => {
              if (l.status !== 'approved') return false;
              const start = (l.start_date || '').substring(0, 10);
              const end = (l.end_date || '').substring(0, 10);
              return dateKey >= start && dateKey <= end;
            });
          };

          const selectedLeave = getLeaveForDay(selectedScheduleDate);

          // Resolve schedule for any date (from roster or regular weekly shifts)
          const getScheduleForDay = (date: Date) => {
            const dateKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

            // 1. Check roster schedule
            const roster = rosterSchedules.find((r: any) => (r.date || '').substring(0, 10) === dateKey);
            if (roster) {
              const ws = workSchedules.find((w: any) => w.id === roster.work_schedule_id);
              return {
                name: roster.work_schedule_name || ws?.name || 'Shift Roster',
                clockIn: roster.clock_in_time || ws?.clock_in_time || '08:00',
                clockOut: roster.clock_out_time || ws?.clock_out_time || '16:00',
                isRoster: true,
              };
            }

            // 2. Check regular weekly employee schedule
            const dayOfWeek = date.getDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
            const shiftColMap = [
              'sunday_shift_id',
              'monday_shift_id',
              'tuesday_shift_id',
              'wednesday_shift_id',
              'thursday_shift_id',
              'friday_shift_id',
              'saturday_shift_id',
            ];
            const colName = shiftColMap[dayOfWeek];

            const matchedES = employeeSchedules.find((es: any) => {
              const start = (es.start_date || '').substring(0, 10);
              const end = (es.end_date || '').substring(0, 10);
              if (start && dateKey < start) return false;
              if (end && dateKey > end) return false;
              return true;
            });

            if (matchedES && matchedES[colName]) {
              const wsId = matchedES[colName];
              const ws = workSchedules.find((w: any) => w.id === wsId);
              if (ws) {
                return {
                  name: ws.name,
                  clockIn: ws.clock_in_time,
                  clockOut: ws.clock_out_time,
                  isRoster: false,
                };
              }
            }

            return null;
          };

          const selectedSchedule = getScheduleForDay(selectedScheduleDate);

          const getDayStatusDot = (date: Date) => {
            const leaveOnDay = getLeaveForDay(date);
            if (leaveOnDay) return 'bg-amber-500';

            const dateKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
            const att = combinedList.find((a: any) => {
              const p = getAttendanceDateParts(a.date);
              return p && p.key === dateKey;
            });
            const isToday = date.toDateString() === new Date().toDateString();

            if (att) {
              if (att.late_minutes > 0 || att.status === 'late') return 'bg-amber-500';
              if (att.status === 'early_leave') return 'bg-orange-500';
              return 'bg-emerald-500';
            }
            if (isToday) {
              if (todayAttendance?.clock_in) return 'bg-emerald-500';
              return 'bg-primary';
            }

            const sched = getScheduleForDay(date);
            if (sched) {
              return 'bg-blue-500';
            }

            return 'bg-slate-300 dark:bg-slate-700';
          };

          // Calculation for Skor Disiplin
          const targetYear = disciplineMonthDate.getFullYear();
          const targetMonth = disciplineMonthDate.getMonth();

          const monthAttendances = combinedList.filter((a: any) => {
            const p = getAttendanceDateParts(a.date);
            return p && p.year === targetYear && p.month === targetMonth;
          });

          const totalPresent = monthAttendances.length;
          const onTimeCount = monthAttendances.filter(
            (a: any) => (!a.late_minutes || a.late_minutes === 0) && a.status !== 'late'
          ).length;
          const lateCount = monthAttendances.filter(
            (a: any) => (a.late_minutes && a.late_minutes > 0) || a.status === 'late'
          ).length;
          const earlyLeaveCount = monthAttendances.filter(
            (a: any) => a.status === 'early_leave'
          ).length;

          const hasData = totalPresent > 0;
          const scoreValue = hasData
            ? ((onTimeCount / totalPresent) * 100).toFixed(2)
            : '0.00';

          return (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Panel 1: JADWAL KERJA */}
              <div className="lg:col-span-7 border border-[var(--line)] rounded-[6px] bg-[var(--canvas)] shadow-none overflow-hidden flex flex-col justify-between">
                <div>
                  <div className="h-11 px-4 border-b border-[var(--line)] bg-[var(--rail)] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-[11.5px] font-semibold tracking-wider uppercase font-mono text-[var(--ink-2)]">
                        Jadwal Kerja
                      </span>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="outline"
                          size="icon"
                          className="size-7 rounded-[5px] border-[var(--line)] bg-[var(--canvas)] text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--hover)]"
                          onClick={() => {
                            const d = new Date(scheduleCenterDate);
                            d.setDate(d.getDate() - 5);
                            setScheduleCenterDate(d);
                          }}
                          title="5 Hari Sebelumnya"
                        >
                          <ChevronLeft className="size-3.5" />
                        </Button>
                        <Button
                          variant="outline"
                          size="icon"
                          className="size-7 rounded-[5px] border-[var(--line)] bg-[var(--canvas)] text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--hover)]"
                          onClick={() => {
                            const d = new Date(scheduleCenterDate);
                            d.setDate(d.getDate() + 5);
                            setScheduleCenterDate(d);
                          }}
                          title="5 Hari Berikutnya"
                        >
                          <ChevronRight className="size-3.5" />
                        </Button>
                      </div>
                    </div>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setHistoryModalOpen(true)}
                      className="h-7 text-[11.5px] gap-1.5 px-2.5 rounded-[5px] border-[var(--line)] bg-[var(--canvas)] shadow-none text-[var(--ink)] hover:bg-[var(--hover)] font-medium"
                    >
                      <History className="size-3.5" />
                      Riwayat
                    </Button>
                  </div>

                  {/* Mobile-Friendly Horizontal 5-Day Strip */}
                  <div className="grid grid-cols-5 gap-1.5 sm:gap-2 p-3.5 sm:p-4">
                    {calendarDays.map((d) => {
                      const dayName = DAY_NAMES[d.getDay()];
                      const dayNum = String(d.getDate()).padStart(2, '0');
                      const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                      const isSelected = selectedScheduleDate.toDateString() === d.toDateString();
                      const dotColor = getDayStatusDot(d);

                      return (
                        <button
                          key={dateKey}
                          type="button"
                          onClick={() => setSelectedScheduleDate(d)}
                          className={cn(
                            'flex flex-col items-center justify-center py-2.5 px-1 sm:px-2 rounded-[6px] border transition-colors text-center cursor-pointer',
                            isSelected
                              ? 'bg-[var(--wa)] text-white border-[var(--wa)] font-semibold'
                              : 'bg-[var(--subtle)] hover:bg-[var(--hover)] text-[var(--ink)] border-[var(--line)]'
                          )}
                        >
                          <span
                            className={cn(
                              'text-[10px] font-semibold tracking-wider uppercase font-mono',
                              isSelected ? 'text-white/80' : 'text-[var(--ink-3)]'
                            )}
                          >
                            {dayName}
                          </span>
                          <span
                            className={cn(
                              'text-base sm:text-lg font-bold font-mono leading-tight mt-0.5 tabular-nums',
                              isSelected ? 'text-white' : 'text-[var(--ink)]'
                            )}
                          >
                            {dayNum}
                          </span>
                          <span
                            className={cn(
                              'size-1.5 rounded-full mt-1.5 shrink-0',
                              isSelected ? 'bg-white' : dotColor
                            )}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Selected Day Details Strip (Flattened, no card-inside-card) */}
                <div className="border-t border-[var(--line)] bg-[var(--subtle)]">
                  <div className="px-4 py-2.5 border-b border-[var(--line)] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--ink)] min-w-0">
                      <Calendar className="size-3.5 text-[var(--ink-3)] shrink-0" />
                      <span className="truncate">
                        {selectedScheduleDate.toLocaleDateString('id-ID', {
                          weekday: 'long',
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                        })}
                      </span>
                    </div>
                    {isSelectedDateToday ? (
                      <span className="shrink-0 rounded-[4px] bg-[var(--wa-tint)] text-[var(--wa)] border border-[var(--wa)]/20 font-mono text-[10px] uppercase font-semibold px-1.5 py-0.5">
                        Hari Ini
                      </span>
                    ) : (
                      <span className="shrink-0 rounded-[4px] bg-[var(--rail)] text-[var(--ink-3)] border border-[var(--line)] font-mono text-[10px] uppercase font-semibold px-1.5 py-0.5">
                        {selectedScheduleDate > new Date() ? 'Mendatang' : 'Riwayat'}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--line)] text-xs">
                    <div className="col-span-2 sm:col-span-1 px-4 py-3">
                      <span className="text-[10px] uppercase font-semibold tracking-wider font-mono text-[var(--ink-3)] block">Jadwal / Shift</span>
                      <span className="font-semibold text-[12.5px] text-[var(--ink)] truncate block mt-0.5">
                        {selectedLeave ? (
                          <span className="text-[var(--warn-ink)] font-medium">
                            Cuti: {selectedLeave.leave_type_name || 'Cuti Tahunan'} ({selectedLeave.reason || 'Izin Cuti'})
                          </span>
                        ) : isSelectedDateToday ? (
                          todayStatusInfo?.is_on_leave ? (
                            <span className="text-[var(--warn-ink)] font-medium">
                              Cuti: {todayStatusInfo?.leave_name || 'Cuti'}
                            </span>
                          ) : todayStatusInfo?.is_day_off ? (
                            <span className="text-[var(--staff-ink)] font-medium">Libur (Tidak Ada Jadwal)</span>
                          ) : (
                            todayAttendance?.work_schedule_name || todayStatusInfo?.shift_name || todaySchedule?.work_schedule_name || selectedSchedule?.name || 'Shift Terjadwal'
                          )
                        ) : selectedAtt ? (
                          selectedAtt.work_schedule_name || selectedSchedule?.name || 'Shift Terjadwal'
                        ) : selectedSchedule ? (
                          <span className="text-[var(--ink)]">{selectedSchedule.name}</span>
                        ) : (
                          <span className="text-[var(--ink-3)]">Tidak Ada Jadwal / Libur</span>
                        )}
                      </span>
                    </div>
                    <div className="px-4 py-3 border-r sm:border-r-0 border-[var(--line)]">
                      <span className="text-[10px] uppercase font-semibold tracking-wider font-mono text-[var(--ink-3)] block">Jam Masuk</span>
                      <span className="font-semibold text-[13px] text-[var(--ink)] font-mono tabular-nums block mt-0.5">
                        {selectedLeave ? (
                          <span className="text-xs text-[var(--warn-ink)] font-sans">--:-- (Cuti)</span>
                        ) : isSelectedDateToday ? (
                          todayAttendance?.clock_in
                            ? formatTime(todayAttendance.clock_in)
                            : todayStatusInfo?.is_on_leave
                              ? '--:-- (Cuti)'
                              : todayStatusInfo?.is_day_off
                                ? '--:--'
                                : todayStatusInfo?.clock_in_time
                                  ? formatTime(todayStatusInfo.clock_in_time)
                                  : selectedSchedule?.clockIn
                                    ? formatTime(selectedSchedule.clockIn)
                                    : '--:--'
                        ) : selectedAtt?.clock_in ? (
                          formatTime(selectedAtt.clock_in)
                        ) : selectedSchedule?.clockIn ? (
                          formatTime(selectedSchedule.clockIn)
                        ) : (
                          '--:--'
                        )}
                        {selectedAtt?.late_minutes > 0 && (
                          <span className="text-[10.5px] text-[var(--warn-ink)] font-sans block">
                            +{selectedAtt.late_minutes}m terlambat
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="px-4 py-3">
                      <span className="text-[10px] uppercase font-semibold tracking-wider font-mono text-[var(--ink-3)] block">Jam Pulang</span>
                      <span className="font-semibold text-[13px] text-[var(--ink)] font-mono tabular-nums block mt-0.5">
                        {selectedLeave ? (
                          <span className="text-xs text-[var(--warn-ink)] font-sans">--:-- (Cuti)</span>
                        ) : isSelectedDateToday ? (
                          todayAttendance?.clock_out
                            ? formatTime(todayAttendance.clock_out)
                            : todayStatusInfo?.is_on_leave
                              ? '--:-- (Cuti)'
                              : todayStatusInfo?.is_day_off
                                ? '--:--'
                                : todayStatusInfo?.clock_out_time
                                  ? formatTime(todayStatusInfo.clock_out_time)
                                  : selectedSchedule?.clockOut
                                    ? formatTime(selectedSchedule.clockOut)
                                    : '--:--'
                        ) : selectedAtt?.clock_out ? (
                          formatTime(selectedAtt.clock_out)
                        ) : selectedSchedule?.clockOut ? (
                          formatTime(selectedSchedule.clockOut)
                        ) : (
                          '--:--'
                        )}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Panel 2: SKOR DISIPLIN */}
              <div className="lg:col-span-5 border border-[var(--line)] rounded-[6px] bg-[var(--canvas)] shadow-none overflow-hidden flex flex-col justify-between">
                <div>
                  <div className="h-11 px-4 border-b border-[var(--line)] bg-[var(--rail)] flex items-center justify-between">
                    <span className="text-[11.5px] font-semibold tracking-wider uppercase font-mono text-[var(--ink-2)]">
                      Skor Disiplin
                    </span>

                    <div className="flex items-center gap-1">
                      <Button
                        variant="outline"
                        size="icon"
                        className="size-7 rounded-[5px] border-[var(--line)] bg-[var(--canvas)] text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--hover)]"
                        onClick={() => {
                          const d = new Date(disciplineMonthDate);
                          d.setMonth(d.getMonth() - 1);
                          setDisciplineMonthDate(d);
                        }}
                        title="Bulan Sebelumnya"
                      >
                        <ChevronLeft className="size-3.5" />
                      </Button>
                      <Button
                        variant="outline"
                        size="icon"
                        className="size-7 rounded-[5px] border-[var(--line)] bg-[var(--canvas)] text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--hover)]"
                        onClick={() => {
                          const d = new Date(disciplineMonthDate);
                          d.setMonth(d.getMonth() + 1);
                          setDisciplineMonthDate(d);
                        }}
                        title="Bulan Berikutnya"
                      >
                        <ChevronRight className="size-3.5" />
                      </Button>
                    </div>
                  </div>

                  {/* Circular Indicator & Score */}
                  <div className="p-4 sm:p-5 flex items-center gap-4">
                    <div className="relative size-16 sm:size-20 shrink-0 flex items-center justify-center">
                      <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
                        <path
                          className="text-[var(--line)]"
                          strokeWidth="3"
                          stroke="currentColor"
                          fill="none"
                          d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                        />
                        {hasData && parseFloat(scoreValue) > 0 && (
                          <path
                            className={cn(
                              "transition-all duration-500 ease-out",
                              parseFloat(scoreValue) >= 80
                                ? "text-[var(--wa)]"
                                : parseFloat(scoreValue) >= 50
                                  ? "text-[var(--warn-ink)]"
                                  : "text-[var(--danger)]"
                            )}
                            strokeDasharray={`${Math.min(100, Math.max(0, parseFloat(scoreValue)))}, 100`}
                            strokeWidth="3"
                            strokeLinecap="round"
                            stroke="currentColor"
                            fill="none"
                            d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                          />
                        )}
                      </svg>
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div
                          className={cn(
                            "size-8 rounded-[5px] flex items-center justify-center border",
                            !hasData
                              ? "bg-[var(--rail)] text-[var(--ink-3)] border-[var(--line)]"
                              : parseFloat(scoreValue) >= 80
                                ? "bg-[var(--wa-tint)] text-[var(--wa)] border-[var(--wa)]/20"
                                : parseFloat(scoreValue) >= 50
                                  ? "bg-[var(--warn-tint)] text-[var(--warn-ink)] border-[var(--warn-ink)]/20"
                                  : "bg-[var(--danger)]/10 text-[var(--danger)] border-[var(--danger)]/20"
                          )}
                        >
                          {!hasData ? (
                            <Clock className="size-4" />
                          ) : parseFloat(scoreValue) >= 80 ? (
                            <Check className="size-4" />
                          ) : (
                            <AlertCircle className="size-4" />
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-0.5 min-w-0">
                      <div className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--ink)] font-mono tabular-nums">
                        {hasData ? `${scoreValue}%` : '0.00%'}
                      </div>
                      <div className="text-[12.5px] font-medium text-[var(--ink-2)]">
                        {MONTH_NAMES[disciplineMonthDate.getMonth()]} {disciplineMonthDate.getFullYear()}
                      </div>
                      <div className="text-[11px] pt-0.5">
                        {!hasData ? (
                          <span className="text-[var(--ink-3)] flex items-center gap-1">
                            <Info className="size-3.5 shrink-0" /> Belum ada data presensi
                          </span>
                        ) : parseFloat(scoreValue) >= 95 ? (
                          <span className="text-[var(--wa)] font-semibold inline-flex items-center gap-1 font-mono text-[10.5px] uppercase tracking-wide">
                            <ShieldCheck className="size-3.5" /> Sangat Disiplin
                          </span>
                        ) : parseFloat(scoreValue) >= 80 ? (
                          <span className="text-[var(--wa)] font-semibold inline-flex items-center gap-1 font-mono text-[10.5px] uppercase tracking-wide">
                            <Check className="size-3.5" /> Disiplin Baik
                          </span>
                        ) : parseFloat(scoreValue) >= 50 ? (
                          <span className="text-[var(--warn-ink)] font-semibold inline-flex items-center gap-1 font-mono text-[10.5px] uppercase tracking-wide">
                            <AlertCircle className="size-3.5" /> Cukup Disiplin
                          </span>
                        ) : (
                          <span className="text-[var(--danger)] font-semibold inline-flex items-center gap-1 font-mono text-[10.5px] uppercase tracking-wide">
                            <AlertCircle className="size-3.5" /> Perlu Evaluasi
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* 3-Stats Breakdown (Flattened hairline-divided footer strip) */}
                <div className="border-t border-[var(--line)] bg-[var(--subtle)]">
                  <div className="grid grid-cols-3 divide-x divide-[var(--line)] text-center">
                    <div className="py-3 px-2">
                      <div className="text-[10px] uppercase font-semibold font-mono text-[var(--ink-3)] tracking-wider">Hadir</div>
                      <div className="text-[14px] font-bold text-[var(--ink)] font-mono tabular-nums mt-0.5">
                        {totalPresent} <span className="text-[10px] font-normal text-[var(--ink-3)]">hr</span>
                      </div>
                    </div>
                    <div className="py-3 px-2">
                      <div className="text-[10px] uppercase font-semibold font-mono text-[var(--ink-3)] tracking-wider">Tepat</div>
                      <div className="text-[14px] font-bold text-[var(--wa)] font-mono tabular-nums mt-0.5">
                        {onTimeCount} <span className="text-[10px] font-normal text-[var(--ink-3)]">hr</span>
                      </div>
                    </div>
                    <div className="py-3 px-2">
                      <div className="text-[10px] uppercase font-semibold font-mono text-[var(--ink-3)] tracking-wider">Terlambat</div>
                      <div className="text-[14px] font-bold text-[var(--warn-ink)] font-mono tabular-nums mt-0.5">
                        {lateCount} <span className="text-[10px] font-normal text-[var(--ink-3)]">x</span>
                      </div>
                    </div>
                  </div>
                  <div className="px-3 py-2 border-t border-[var(--line)] text-[10.5px] font-mono text-[var(--ink-3)] text-center">
                    {hasData
                      ? `(${onTimeCount} tepat waktu / ${totalPresent} total hadir) × 100%`
                      : `Belum ada riwayat pada ${MONTH_NAMES[disciplineMonthDate.getMonth()]} ${disciplineMonthDate.getFullYear()}`}
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Modal Dialog: Aktivitas & Riwayat Pegawai (Riwayat Absensi, Cuti & Profil) */}
        <Dialog open={historyModalOpen} onOpenChange={setHistoryModalOpen}>
          <DialogContent className="max-w-4xl max-h-[90dvh] p-0 gap-0 overflow-hidden flex flex-col">
            {/* 1. Clean Dedicated Header (Never collides with × close button) */}
            <div className="px-5 py-4 pr-12 border-b border-[var(--line)] bg-[var(--canvas)] shrink-0">
              <DialogTitle>
                <History className="size-4 shrink-0" />
                <span>Aktivitas &amp; Riwayat Pegawai</span>
              </DialogTitle>
              <DialogDescription className="mt-0.5">
                Catatan kehadiran harian, pemantauan permohonan cuti, dan profil kepegawaian Anda.
              </DialogDescription>
            </div>

            {/* 2. Dedicated Tab Navigation Strip */}
            <div className="h-11 px-4 sm:px-5 border-b border-[var(--line)] bg-[var(--rail)] flex items-stretch gap-1 overflow-x-auto no-scrollbar shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('attendance')}
                className={cn(
                  'h-full px-3.5 inline-flex items-center gap-1.5 text-[12px] border-b-2 transition-colors cursor-pointer shrink-0 whitespace-nowrap',
                  activeTab === 'attendance'
                    ? 'border-[var(--wa)] text-[var(--ink)] font-semibold bg-[var(--canvas)]'
                    : 'border-transparent text-[var(--ink-3)] hover:text-[var(--ink)] font-medium'
                )}
              >
                <Clock className="size-3.5 shrink-0" />
                <span>Riwayat Absensi</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('leaves')}
                className={cn(
                  'h-full px-3.5 inline-flex items-center gap-1.5 text-[12px] border-b-2 transition-colors cursor-pointer shrink-0 whitespace-nowrap',
                  activeTab === 'leaves'
                    ? 'border-[var(--wa)] text-[var(--ink)] font-semibold bg-[var(--canvas)]'
                    : 'border-transparent text-[var(--ink-3)] hover:text-[var(--ink)] font-medium'
                )}
              >
                <CalendarPlus className="size-3.5 shrink-0" />
                <span>Pantau Cuti &amp; Izin</span>
                {leaveHistory.filter((l: any) => l.status === 'pending').length > 0 && (
                  <span className="inline-flex items-center justify-center min-w-4 h-4 px-1 rounded-[4px] bg-[var(--warn-tint)] text-[var(--warn-ink)] border border-[var(--warn-ink)]/25 text-[10px] font-mono font-semibold">
                    {leaveHistory.filter((l: any) => l.status === 'pending').length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                className={cn(
                  'h-full px-3.5 inline-flex items-center gap-1.5 text-[12px] border-b-2 transition-colors cursor-pointer shrink-0 whitespace-nowrap',
                  activeTab === 'profile'
                    ? 'border-[var(--wa)] text-[var(--ink)] font-semibold bg-[var(--canvas)]'
                    : 'border-transparent text-[var(--ink-3)] hover:text-[var(--ink)] font-medium'
                )}
              >
                <User className="size-3.5 shrink-0" />
                <span>Profil Pegawai</span>
              </button>
            </div>

            {/* 3. Scrollable Tab Body */}
            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar bg-[var(--canvas)]">
              {activeTab === 'attendance' && (
                <div>
                  {/* Filter & Search Bar */}
                  <div className="px-4 sm:px-5 py-2.5 border-b border-[var(--line)] bg-[var(--subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0 no-scrollbar">
                      <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--ink-3)] mr-1 flex items-center gap-1 shrink-0">
                        <Filter className="size-3" /> Filter:
                      </span>
                      {[
                        { id: 'all', label: 'Semua' },
                        { id: 'early_leave', label: 'Pulang Cepat' },
                        { id: 'late', label: 'Terlambat' },
                      ].map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setAttendanceFilter(f.id)}
                          className={cn(
                            'text-[11.5px] px-2.5 py-1 rounded-[5px] border transition-colors shrink-0 cursor-pointer',
                            attendanceFilter === f.id
                              ? 'bg-[var(--wa)] text-white border-[var(--wa)] font-semibold'
                              : 'bg-[var(--canvas)] text-[var(--ink-2)] border-[var(--line)] hover:bg-[var(--hover)]'
                          )}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>

                    <div className="relative w-full sm:w-60">
                      <Search className="size-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-3)]" />
                      <Input
                        type="text"
                        placeholder="Cari catatan / tanggal..."
                        value={attendanceSearch}
                        onChange={(e) => setAttendanceSearch(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && fetchAttendanceHistory()}
                        className="h-8 text-[12px] pl-8 pr-3 rounded-[5px] bg-[var(--canvas)]"
                      />
                    </div>
                  </div>

                  {/* Loading State */}
                  {isLoadingHistory && (
                    <div className="py-14 text-center text-[var(--ink-3)] space-y-2">
                      <RefreshCw className="size-5 animate-spin mx-auto text-[var(--wa)]" />
                      <p className="text-xs font-mono">Memuat data riwayat absensi...</p>
                    </div>
                  )}

                  {/* Empty State */}
                  {!isLoadingHistory && attendanceHistory.length === 0 && (
                    <div className="py-14 text-center text-[var(--ink-3)] space-y-1.5">
                      <Calendar className="size-8 mx-auto opacity-35" />
                      <p className="text-[12.5px] font-semibold text-[var(--ink)]">Belum ada data absensi ditemukan.</p>
                      <p className="text-[11.5px]">Coba ubah kata kunci pencarian atau filter.</p>
                    </div>
                  )}

                  {/* MOBILE VIEW: Flat Hairline-Divided Rows */}
                  {!isLoadingHistory && attendanceHistory.length > 0 && (
                    <div className="block md:hidden divide-y divide-[var(--line)]">
                      {attendanceHistory.map((row: any) => {
                        const isEarly =
                          row.status === 'early_leave' ||
                          (row.notes && row.notes.includes('Pulang Cepat'));
                        const isAcc = row.notes && row.notes.includes('Disetujui HR');

                        return (
                          <div key={row.id} className="p-4 space-y-2.5 bg-[var(--canvas)]">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 font-semibold text-[var(--ink)] text-[12.5px]">
                                <Calendar className="size-3.5 text-[var(--wa)] shrink-0" />
                                <span>{formatDate(row.date)}</span>
                              </div>
                              <Badge
                                variant="outline"
                                className={statusConfig[row.status]?.className || 'text-[10.5px]'}
                              >
                                {statusConfig[row.status]?.label || row.status}
                              </Badge>
                            </div>

                            <div className="grid grid-cols-2 divide-x divide-[var(--line)] rounded-[5px] border border-[var(--line)] bg-[var(--subtle)] text-xs">
                              <div className="p-2.5 space-y-0.5">
                                <span className="text-[10px] font-mono uppercase text-[var(--ink-3)] flex items-center gap-1">
                                  <LogIn className="size-3 text-[var(--wa)] shrink-0" /> Masuk
                                </span>
                                <span className="font-mono font-bold text-[var(--ink)] text-sm block tabular-nums">
                                  {formatTime(row.clock_in)}
                                </span>
                                {row.late_minutes > 0 && (
                                  <span className="text-[10.5px] text-[var(--warn-ink)] font-medium block">
                                    +{row.late_minutes}m terlambat
                                  </span>
                                )}
                              </div>

                              <div className="p-2.5 space-y-0.5">
                                <span className="text-[10px] font-mono uppercase text-[var(--ink-3)] flex items-center gap-1">
                                  <LogOut className="size-3 text-[var(--danger)] shrink-0" /> Pulang
                                </span>
                                <span className="font-mono font-bold text-[var(--ink)] text-sm block tabular-nums">
                                  {formatTime(row.clock_out)}
                                </span>
                                {isEarly && (
                                  <span className="text-[10.5px] text-[var(--warn-ink)] font-medium block">
                                    Pulang Cepat
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="text-[11.5px] text-[var(--ink-3)] truncate flex items-center gap-1.5">
                                <Briefcase className="size-3.5 shrink-0" />
                                <span className="truncate">{row.work_schedule_name || 'Reguler'}</span>
                              </span>

                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setSelectedDetail(row);
                                  setDetailModalOpen(true);
                                }}
                                className="h-7 text-[11.5px] px-2.5 rounded-[5px] gap-1"
                              >
                                <Eye className="size-3.5" />
                                <span>Detail</span>
                              </Button>
                            </div>

                            {row.notes && (
                              <div className="text-[11.5px] text-[var(--ink-2)] bg-[var(--subtle)] px-2.5 py-2 rounded-[5px] border border-[var(--line)] space-y-1">
                                <p className="line-clamp-2">{row.notes}</p>
                                {isEarly && (
                                  <span
                                    className={`inline-block text-[10px] px-1.5 py-0.5 rounded-[4px] font-semibold ${
                                      isAcc
                                        ? 'bg-[var(--wa-tint)] text-[var(--wa)]'
                                        : 'bg-[var(--warn-tint)] text-[var(--warn-ink)]'
                                    }`}
                                  >
                                    {isAcc ? 'Disetujui HR' : 'Menunggu ACC HR'}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* DESKTOP VIEW: Warm-Paper Workbench Table */}
                  {!isLoadingHistory && attendanceHistory.length > 0 && (
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left border-collapse text-[12px] tabular-nums">
                        <thead>
                          <tr className="bg-[var(--rail)]">
                            <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)] border-r border-r-[var(--hover)]">Tanggal</th>
                            <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)] border-r border-r-[var(--hover)]">Shift / Jadwal</th>
                            <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)] border-r border-r-[var(--hover)]">Jam Masuk</th>
                            <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)] border-r border-r-[var(--hover)]">Jam Pulang</th>
                            <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)] border-r border-r-[var(--hover)]">Status</th>
                            <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)] border-r border-r-[var(--hover)]">Catatan</th>
                            <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)] text-center">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="[&_tr:last-child_td]:border-b-0">
                          {attendanceHistory.map((row: any) => {
                            const isEarly =
                              row.status === 'early_leave' ||
                              (row.notes && row.notes.includes('Pulang Cepat'));
                            const isAcc = row.notes && row.notes.includes('Disetujui HR');

                            return (
                              <tr key={row.id} className="even:bg-[var(--subtle)] hover:bg-[var(--hover)] transition-colors">
                                <td className="h-[38px] py-1.5 px-3.5 font-medium text-[var(--ink)] whitespace-nowrap border-b border-[var(--line)] border-r border-r-[var(--hover)]">
                                  {formatDate(row.date)}
                                </td>
                                <td className="h-[38px] py-1.5 px-3.5 text-[var(--ink-2)] whitespace-nowrap border-b border-[var(--line)] border-r border-r-[var(--hover)]">
                                  {row.work_schedule_name || '-'}
                                </td>
                                <td className="h-[38px] py-1.5 px-3.5 font-mono font-medium text-[var(--ink)] whitespace-nowrap border-b border-[var(--line)] border-r border-r-[var(--hover)]">
                                  {formatTime(row.clock_in)}
                                  {row.late_minutes > 0 && (
                                    <span className="ml-1.5 text-[10.5px] text-[var(--warn-ink)] font-sans font-normal">
                                      (+{row.late_minutes}m)
                                    </span>
                                  )}
                                </td>
                                <td className="h-[38px] py-1.5 px-3.5 font-mono font-medium text-[var(--ink)] whitespace-nowrap border-b border-[var(--line)] border-r border-r-[var(--hover)]">
                                  {formatTime(row.clock_out)}
                                </td>
                                <td className="h-[38px] py-1.5 px-3.5 whitespace-nowrap border-b border-[var(--line)] border-r border-r-[var(--hover)]">
                                  <Badge
                                    variant="outline"
                                    className={statusConfig[row.status]?.className || 'bg-[var(--rail)] text-[var(--ink-2)]'}
                                  >
                                    {statusConfig[row.status]?.label || row.status}
                                  </Badge>
                                </td>
                                <td className="h-[38px] py-1.5 px-3.5 text-[var(--ink-2)] max-w-[220px] truncate border-b border-[var(--line)] border-r border-r-[var(--hover)]" title={row.notes || ''}>
                                  {row.notes ? (
                                    <span className="truncate">
                                      {row.notes}
                                      {isEarly && (
                                        <span className={`ml-1.5 text-[10px] font-semibold ${isAcc ? 'text-[var(--wa)]' : 'text-[var(--warn-ink)]'}`}>
                                          ({isAcc ? 'ACC' : 'Menunggu'})
                                        </span>
                                      )}
                                    </span>
                                  ) : (
                                    '-'
                                  )}
                                </td>
                                <td className="h-[38px] py-1.5 px-3.5 text-center border-b border-[var(--line)]">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => {
                                      setSelectedDetail(row);
                                      setDetailModalOpen(true);
                                    }}
                                    className="h-7 text-[11.5px] px-2.5 rounded-[5px]"
                                  >
                                    <Eye className="size-3.5 mr-1 text-[var(--ink-3)]" /> Detail
                                  </Button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Pagination Footer Strip */}
                  <div className="px-4 sm:px-5 py-2.5 border-t border-[var(--line)] bg-[var(--subtle)] flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs text-[var(--ink-3)]">
                    <span className="tabular-nums">
                      Menampilkan <strong className="text-[var(--ink)]">{attendanceHistory.length}</strong> dari{' '}
                      <strong className="text-[var(--ink)]">{attendanceTotal}</strong> data
                    </span>

                    <div className="flex items-center gap-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={attendancePage <= 1}
                        onClick={() => setAttendancePage((p) => Math.max(1, p - 1))}
                        className="h-7 text-[11.5px] px-2.5 rounded-[5px]"
                      >
                        <ChevronLeft className="size-3.5 mr-0.5" /> Sebelumnya
                      </Button>
                      <span className="px-2.5 py-1 rounded-[5px] bg-[var(--canvas)] border border-[var(--line)] font-mono font-semibold text-[var(--ink)] text-[11.5px]">
                        Hal {attendancePage}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={attendanceHistory.length < attendancePerPage}
                        onClick={() => setAttendancePage((p) => p + 1)}
                        className="h-7 text-[11.5px] px-2.5 rounded-[5px]"
                      >
                        Berikutnya <ChevronRight className="size-3.5 ml-0.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'leaves' && (
                <div>
                  {/* Summary Bar + Quick Create Leave */}
                  <div className="border-b border-[var(--line)] bg-[var(--subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-5 py-3">
                    <div className="grid grid-cols-4 gap-3 sm:gap-5 text-xs">
                      <div>
                        <div className="text-[10px] font-mono uppercase text-[var(--ink-3)]">Total</div>
                        <div className="text-[14px] font-bold font-mono text-[var(--ink)] tabular-nums">{leaveHistory.length}</div>
                      </div>
                      <div>
                        <div className="text-[10px] font-mono uppercase text-[var(--ink-3)]">Menunggu</div>
                        <div className="text-[14px] font-bold font-mono text-[var(--warn-ink)] tabular-nums">
                          {leaveHistory.filter((l: any) => l.status === 'pending').length}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] font-mono uppercase text-[var(--ink-3)]">Disetujui</div>
                        <div className="text-[14px] font-bold font-mono text-[var(--wa)] tabular-nums">
                          {leaveHistory.filter((l: any) => l.status === 'approved').length}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] font-mono uppercase text-[var(--ink-3)]">Ditolak</div>
                        <div className="text-[14px] font-bold font-mono text-[var(--danger)] tabular-nums">
                          {leaveHistory.filter((l: any) => l.status === 'rejected').length}
                        </div>
                      </div>
                    </div>

                    <Button
                      size="sm"
                      onClick={() => {
                        setHistoryModalOpen(false);
                        fetchColleagues();
                        setLeaveModalOpen(true);
                      }}
                      className="h-8 px-3 rounded-[5px] bg-[var(--wa)] hover:bg-[var(--wa-hover)] text-white text-[12px] font-semibold gap-1.5 shrink-0 w-full sm:w-auto"
                    >
                      <CalendarPlus className="size-3.5" />
                      Ajukan Cuti Baru
                    </Button>
                  </div>

                  {/* Loading State */}
                  {isLoadingLeaves && (
                    <div className="py-14 text-center text-[var(--ink-3)] space-y-2">
                      <RefreshCw className="size-5 animate-spin mx-auto text-[var(--wa)]" />
                      <p className="text-xs font-mono">Memuat data riwayat cuti...</p>
                    </div>
                  )}

                  {/* Empty State */}
                  {!isLoadingLeaves && leaveHistory.length === 0 && (
                    <div className="py-14 text-center text-[var(--ink-3)] space-y-1.5">
                      <CalendarPlus className="size-8 mx-auto opacity-35" />
                      <p className="text-[12.5px] font-semibold text-[var(--ink)]">Belum ada pengajuan cuti yang tercatat.</p>
                      <p className="text-[11.5px]">Klik "Ajukan Cuti Baru" untuk membuat permohonan cuti atau izin.</p>
                    </div>
                  )}

                  {/* MOBILE VIEW: Flat Hairline-Divided Leave List */}
                  {!isLoadingLeaves && leaveHistory.length > 0 && (
                    <div className="block md:hidden divide-y divide-[var(--line)]">
                      {leaveHistory.map((leave: any) => (
                        <div key={leave.id} className="p-4 space-y-2 bg-[var(--canvas)]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[var(--ink)] text-[12.5px]">
                              {leave.leave_type_name || `Jenis Cuti #${leave.leave_type_id}`}
                            </span>
                            <Badge
                              variant="outline"
                              className={
                                leave.status === 'approved'
                                  ? 'bg-[var(--wa-tint)] text-[var(--wa)] border-[var(--wa)]/25 text-[10.5px]'
                                  : leave.status === 'rejected'
                                  ? 'bg-[var(--danger)]/10 text-[var(--danger)] border-[var(--danger)]/25 text-[10.5px]'
                                  : 'bg-[var(--warn-tint)] text-[var(--warn-ink)] border-[var(--warn-ink)]/25 text-[10.5px]'
                              }
                            >
                              {leave.status === 'approved'
                                ? 'Disetujui'
                                : leave.status === 'rejected'
                                ? 'Ditolak'
                                : 'Menunggu ACC'}
                            </Badge>
                          </div>

                          <div className="flex items-center justify-between text-[11.5px] text-[var(--ink-2)]">
                            <span className="font-mono">
                              {formatDate(leave.start_date)} – {formatDate(leave.end_date)}
                            </span>
                            <span className="font-mono font-semibold text-[var(--ink)] px-1.5 py-0.5 rounded-[4px] bg-[var(--rail)] border border-[var(--line)]">
                              {leave.total_days} Hari
                            </span>
                          </div>

                          {leave.reason && (
                            <p className="text-[11.5px] text-[var(--ink-3)] line-clamp-2">
                              {leave.reason}
                            </p>
                          )}

                          {(leave.attachment || leave.letter_ref_id) && (
                            <div className="pt-0.5">
                              <LeaveLetterBadge
                                compact
                                attachment={leave.attachment}
                                letterSource={leave.letter_source}
                                letterRefId={leave.letter_ref_id}
                                letterNumber={leave.letter_number}
                                letterSubject={leave.letter_subject}
                              />
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* DESKTOP VIEW: Warm-Paper Workbench Table */}
                  {!isLoadingLeaves && leaveHistory.length > 0 && (
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left border-collapse text-[12px] tabular-nums">
                        <thead>
                          <tr className="bg-[var(--rail)]">
                            <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)] border-r border-r-[var(--hover)]">Jenis Cuti / Izin</th>
                            <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)] border-r border-r-[var(--hover)]">Mulai</th>
                            <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)] border-r border-r-[var(--hover)]">Selesai</th>
                            <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)] border-r border-r-[var(--hover)] text-center">Durasi</th>
                            <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)] border-r border-r-[var(--hover)]">Alasan</th>
                            <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)] border-r border-r-[var(--hover)]">Surat</th>
                            <th className="h-9 px-3.5 text-[11px] font-semibold text-[var(--ink-2)] border-b border-[var(--line)]">Status</th>
                          </tr>
                        </thead>
                        <tbody className="[&_tr:last-child_td]:border-b-0">
                          {leaveHistory.map((leave: any) => (
                            <tr key={leave.id} className="even:bg-[var(--subtle)] hover:bg-[var(--hover)] transition-colors">
                              <td className="h-[38px] py-1.5 px-3.5 font-semibold text-[var(--ink)] whitespace-nowrap border-b border-[var(--line)] border-r border-r-[var(--hover)]">
                                {leave.leave_type_name || `Jenis Cuti #${leave.leave_type_id}`}
                              </td>
                              <td className="h-[38px] py-1.5 px-3.5 font-mono text-[var(--ink-2)] whitespace-nowrap border-b border-[var(--line)] border-r border-r-[var(--hover)]">
                                {formatDate(leave.start_date)}
                              </td>
                              <td className="h-[38px] py-1.5 px-3.5 font-mono text-[var(--ink-2)] whitespace-nowrap border-b border-[var(--line)] border-r border-r-[var(--hover)]">
                                {formatDate(leave.end_date)}
                              </td>
                              <td className="h-[38px] py-1.5 px-3.5 text-center font-mono font-semibold text-[var(--ink)] whitespace-nowrap border-b border-[var(--line)] border-r border-r-[var(--hover)]">
                                {leave.total_days} Hari
                              </td>
                              <td className="h-[38px] py-1.5 px-3.5 text-[var(--ink-2)] max-w-xs truncate border-b border-[var(--line)] border-r border-r-[var(--hover)]" title={leave.reason || ''}>
                                {leave.reason || '-'}
                              </td>
                              <td className="h-[38px] py-1.5 px-3.5 whitespace-nowrap border-b border-[var(--line)] border-r border-r-[var(--hover)]">
                                <LeaveLetterBadge
                                  compact
                                  attachment={leave.attachment}
                                  letterSource={leave.letter_source}
                                  letterRefId={leave.letter_ref_id}
                                  letterNumber={leave.letter_number}
                                  letterSubject={leave.letter_subject}
                                />
                              </td>
                              <td className="h-[38px] py-1.5 px-3.5 whitespace-nowrap border-b border-[var(--line)]">
                                <Badge
                                  variant="outline"
                                  className={
                                    leave.status === 'approved'
                                      ? 'bg-[var(--wa-tint)] text-[var(--wa)] border-[var(--wa)]/25'
                                      : leave.status === 'rejected'
                                      ? 'bg-[var(--danger)]/10 text-[var(--danger)] border-[var(--danger)]/25'
                                      : 'bg-[var(--warn-tint)] text-[var(--warn-ink)] border-[var(--warn-ink)]/25'
                                  }
                                >
                                  {leave.status === 'approved'
                                    ? 'Disetujui'
                                    : leave.status === 'rejected'
                                    ? 'Ditolak'
                                    : 'Menunggu ACC'}
                                </Badge>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'profile' && (
                <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[var(--line)]">
                  {/* Data Pribadi */}
                  <div className="p-5 space-y-3.5">
                    <div className="flex items-center gap-2 text-[var(--wa)] font-semibold text-[12px] uppercase tracking-wider font-mono pb-2 border-b border-[var(--line)]">
                      <User className="size-3.5" /> Data Pribadi
                    </div>
                    <dl className="space-y-2.5 text-xs">
                      <div>
                        <dt className="text-[11px] text-[var(--ink-3)]">Nama Lengkap</dt>
                        <dd className="font-semibold text-[var(--ink)] mt-0.5">{employee?.first_name} {employee?.last_name || ''}</dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[var(--ink-3)]">NIK / NIP</dt>
                        <dd className="font-semibold font-mono text-[var(--ink)] mt-0.5">{employee?.nik || employee?.employee_id || user?.nip || '-'}</dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[var(--ink-3)]">Jenis Kelamin</dt>
                        <dd className="font-medium text-[var(--ink)] mt-0.5">{employee?.gender === 'M' ? 'Laki-laki' : (employee?.gender === 'F' ? 'Perempuan' : '-')}</dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[var(--ink-3)]">Tempat, Tanggal Lahir</dt>
                        <dd className="font-medium text-[var(--ink)] mt-0.5">{employee?.place_of_birth || '-'}, {employee?.date_of_birth ? employee.date_of_birth.substring(0, 10) : '-'}</dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[var(--ink-3)]">Agama</dt>
                        <dd className="font-medium text-[var(--ink)] mt-0.5">{employee?.religion || '-'}</dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[var(--ink-3)]">Status Perkawinan</dt>
                        <dd className="font-medium text-[var(--ink)] mt-0.5">{employee?.marital_status || '-'}</dd>
                      </div>
                    </dl>
                  </div>

                  {/* Data Pekerjaan */}
                  <div className="p-5 space-y-3.5">
                    <div className="flex items-center gap-2 text-[var(--wa)] font-semibold text-[12px] uppercase tracking-wider font-mono pb-2 border-b border-[var(--line)]">
                      <Briefcase className="size-3.5" /> Data Pekerjaan
                    </div>
                    <dl className="space-y-2.5 text-xs">
                      <div>
                        <dt className="text-[11px] text-[var(--ink-3)]">Jabatan</dt>
                        <dd className="font-semibold text-[var(--ink)] mt-0.5">{employee?.position || '-'}</dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[var(--ink-3)]">Unit Organisasi</dt>
                        <dd className="font-medium text-[var(--ink)] mt-0.5">{employee?.organization_unit?.name || '-'}</dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[var(--ink-3)]">Kategori Pekerjaan</dt>
                        <dd className="font-medium text-[var(--ink)] mt-0.5">{employee?.job_category?.name || '-'}</dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[var(--ink-3)]">Status Kepegawaian</dt>
                        <dd className="font-medium text-[var(--ink)] mt-0.5">{employee?.employment_status?.name || '-'}</dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[var(--ink-3)]">Shift / Jadwal Aktif</dt>
                        <dd className="font-medium text-[var(--ink)] mt-0.5">{todaySchedule?.work_schedule_name || 'Reguler'}</dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[var(--ink-3)]">Tanggal Masuk</dt>
                        <dd className="font-medium font-mono text-[var(--ink)] mt-0.5">{employee?.join_date ? employee.join_date.substring(0, 10) : '-'}</dd>
                      </div>
                    </dl>
                  </div>

                  {/* Kontak & Dokumen */}
                  <div className="p-5 space-y-3.5">
                    <div className="flex items-center gap-2 text-[var(--wa)] font-semibold text-[12px] uppercase tracking-wider font-mono pb-2 border-b border-[var(--line)]">
                      <FileText className="size-3.5" /> Kontak &amp; Dokumen
                    </div>
                    <dl className="space-y-2.5 text-xs">
                      <div>
                        <dt className="text-[11px] text-[var(--ink-3)]">Email</dt>
                        <dd className="font-medium text-[var(--ink)] mt-0.5">{employee?.email || (user as any)?.email || '-'}</dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[var(--ink-3)]">Nomor Telepon</dt>
                        <dd className="font-medium font-mono text-[var(--ink)] mt-0.5">{employee?.phone || '-'}</dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[var(--ink-3)]">Alamat</dt>
                        <dd className="font-medium text-[var(--ink)] mt-0.5">{employee?.address || '-'}</dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[var(--ink-3)]">NPWP</dt>
                        <dd className="font-medium font-mono text-[var(--ink)] mt-0.5">{employee?.npwp_number || '-'}</dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[var(--ink-3)]">BPJS Kesehatan</dt>
                        <dd className="font-medium font-mono text-[var(--ink)] mt-0.5">{employee?.bpjs_kesehatan_number || '-'}</dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[var(--ink-3)]">BPJS Ketenagakerjaan</dt>
                        <dd className="font-medium font-mono text-[var(--ink)] mt-0.5">{employee?.bpjs_ketenagakerjaan_number || '-'}</dd>
                      </div>
                    </dl>
                  </div>
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* ======================================================= */}
      {/* 1. MODAL PRESENSI MASUK (CHECK-IN) */}
      {/* ======================================================= */}
      <Dialog open={checkinModalOpen} onOpenChange={setCheckinModalOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader className="space-y-1">
            <DialogTitle className="text-base sm:text-lg font-bold flex items-center gap-2 text-emerald-700">
              <LogIn className="w-5 h-5 text-emerald-600" /> Presensi Masuk (Check-In)
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Posisikan wajah Anda pada kamera untuk verifikasi wajah dan validasi lokasi kantor.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3.5 py-1">
            {todayStatusInfo?.is_day_off && (
              <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-blue-600" />
                <span>Hari ini Anda tercatat <strong>Libur</strong> (tidak memiliki jadwal kerja). Presensi masuk tidak dapat diproses.</span>
              </div>
            )}
            {todayStatusInfo?.all_completed && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                <span>Semua sesi jadwal shift presensi Anda untuk hari ini sudah selesai tercatat.</span>
              </div>
            )}

            {/* Live Camera View */}
            <WebcamCapture
              onCapture={(b64) => setCapturedPhoto(b64)}
              onRetake={() => setCapturedPhoto('')}
              initialPhoto={capturedPhoto || null}
            />

            {/* GPS Feedback & Anti-Fake GPS Card */}
            <div className="bg-slate-50 border border-slate-200/80 p-3 rounded-xl space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <MapPin className={`w-4 h-4 shrink-0 ${isInsideGeofence ? 'text-emerald-600' : 'text-amber-600'}`} />
                  <span className="font-semibold text-slate-800 truncate">
                    {isInsideGeofence ? 'Lokasi Valid' : 'Lokasi Terdeteksi'}
                  </span>
                  {/* Anti Fake GPS Status Chip */}
                  {isMockDetected ? (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-700 border border-rose-200 shrink-0">
                      <ShieldAlert className="w-3 h-3 text-rose-600" /> Fake GPS
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-100 text-emerald-700 border border-emerald-200 shrink-0">
                      <ShieldCheck className="w-3 h-3 text-emerald-600" /> GPS Valid
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={refreshLocation}
                    disabled={isLocating}
                    className="h-7 px-2.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border-slate-200 shadow-2xs shrink-0 flex items-center gap-1 cursor-pointer"
                    title="Segarkan Lokasi GPS"
                  >
                    <RefreshCw className={`w-3 h-3 text-slate-500 ${isLocating ? 'animate-spin text-teal-600' : ''}`} />
                    <span>Refresh</span>
                  </Button>
                </div>
              </div>

              {/* Location Detail & Accuracy */}
              <div className="bg-white/80 p-2 rounded-lg border border-slate-200/70 text-[11px] text-slate-600 space-y-0.5">
                <div className="truncate font-medium text-slate-700" title={locationName}>
                  {locationName}
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-400">
                  <span>Akurasi: {coords?.accuracy ? `±${coords.accuracy}m` : '-'}</span>
                  {coords && (
                    <span>{coords.latitude.toFixed(5)}, {coords.longitude.toFixed(5)}</span>
                  )}
                </div>
              </div>

              {/* Fake GPS Warning Box if detected */}
              {isMockDetected && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-rose-900">Fake GPS / Mock Location Terdeteksi!</div>
                    <div className="text-[11px] text-rose-700 mt-0.5">
                      {mockReason || 'Sistem mendeteksi penggunaan aplikasi manipulasi GPS. Presensi diblokir.'}
                    </div>
                    <div className="text-[10px] text-rose-500 mt-1">
                      Harap matikan "Mock Location" / Fake GPS di Pengaturan Pengembang HP Anda.
                    </div>
                  </div>
                </div>
              )}

            </div>

            {/* Optional Notes */}
            <div className="space-y-1">
              <Label className="text-xs font-medium text-slate-700">Catatan Masuk (Opsional)</Label>
              <Input
                type="text"
                placeholder="Contoh: Bekerja di unit administrasi..."
                value={actionNotes}
                onChange={(e) => setActionNotes(e.target.value)}
                className="text-xs h-9"
              />
            </div>
          </div>

          <DialogFooter className="pt-3 border-t mt-4 flex flex-col-reverse sm:flex-row gap-2 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCheckinModalOpen(false)}
              className="text-xs w-full sm:w-auto"
            >
              Batal
            </Button>
            <Button
              type="button"
              onClick={handleCheckIn}
              disabled={!capturedPhoto || isSubmitting || isMockDetected || isLocating || todayStatusInfo?.is_day_off || todayStatusInfo?.all_completed}
              className={cn(
                "text-xs font-semibold px-5 w-full sm:w-auto",
                isMockDetected
                  ? "bg-rose-600 hover:bg-rose-700 text-white cursor-not-allowed opacity-90"
                  : todayStatusInfo?.is_day_off || todayStatusInfo?.all_completed
                  ? "bg-slate-400 text-white cursor-not-allowed"
                  : "bg-emerald-600 hover:bg-emerald-700 text-white"
              )}
            >
              {isMockDetected ? (
                <>
                  <ShieldAlert className="w-3.5 h-3.5 mr-1.5" /> Fake GPS Terdeteksi
                </>
              ) : isLocating ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin mr-1.5" /> Validasi GPS...
                </>
              ) : isSubmitting ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin mr-1.5" /> Memverifikasi...
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5 mr-1.5" /> Konfirmasi Masuk
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ======================================================= */}
      {/* 2. MODAL PRESENSI PULANG (CHECK-OUT) */}
      {/* ======================================================= */}
      <Dialog open={checkoutModalOpen} onOpenChange={setCheckoutModalOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader className="space-y-1">
            <DialogTitle className="text-base sm:text-lg font-bold flex items-center gap-2 text-blue-700">
              <LogOut className="w-5 h-5 text-blue-600" /> Presensi Pulang (Check-Out)
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Ambil foto selfie untuk menyelesaikan jam kerja Anda hari ini.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3.5 py-1">
            <WebcamCapture
              onCapture={(b64) => setCapturedPhoto(b64)}
              onRetake={() => setCapturedPhoto('')}
              initialPhoto={capturedPhoto || null}
            />

            {/* GPS Feedback & Anti-Fake GPS Card */}
            <div className="bg-slate-50 border border-slate-200/80 p-3 rounded-xl space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <MapPin className="w-4 h-4 text-blue-600 shrink-0" />
                  <span className="font-semibold text-slate-800 truncate">
                    {isInsideGeofence ? 'Lokasi Valid' : 'Lokasi Terdeteksi'}
                  </span>
                  {/* Anti Fake GPS Status Chip */}
                  {isMockDetected ? (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-700 border border-rose-200 shrink-0">
                      <ShieldAlert className="w-3 h-3 text-rose-600" /> Fake GPS
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-100 text-emerald-700 border border-emerald-200 shrink-0">
                      <ShieldCheck className="w-3 h-3 text-emerald-600" /> GPS Valid
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={refreshLocation}
                    disabled={isLocating}
                    className="h-7 px-2.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border-slate-200 shadow-2xs shrink-0 flex items-center gap-1 cursor-pointer"
                    title="Segarkan Lokasi GPS"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 text-slate-500 ${isLocating ? 'animate-spin text-blue-600' : ''}`} />
                    <span>Refresh</span>
                  </Button>
                </div>
              </div>

              {/* Location Detail & Accuracy */}
              <div className="bg-white/80 p-2 rounded-lg border border-slate-200/70 text-[11px] text-slate-600 space-y-0.5">
                <div className="truncate font-medium text-slate-700" title={locationName}>
                  {locationName}
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-400">
                  <span>Akurasi: {coords?.accuracy ? `±${coords.accuracy}m` : '-'}</span>
                  {coords && (
                    <span>{coords.latitude.toFixed(5)}, {coords.longitude.toFixed(5)}</span>
                  )}
                </div>
              </div>

              {/* Fake GPS Warning Box if detected */}
              {isMockDetected && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-rose-900">Fake GPS / Mock Location Terdeteksi!</div>
                    <div className="text-[11px] text-rose-700 mt-0.5">
                      {mockReason || 'Sistem mendeteksi penggunaan aplikasi manipulasi GPS. Presensi diblokir.'}
                    </div>
                    <div className="text-[10px] text-rose-500 mt-1">
                      Harap matikan "Mock Location" / Fake GPS di Pengaturan Pengembang HP Anda.
                    </div>
                  </div>
                </div>
              )}

            </div>

            <div className="space-y-1">
              <Label className="text-xs font-medium text-slate-700">Catatan Pulang (Opsional)</Label>
              <Input
                type="text"
                placeholder="Pekerjaan hari ini telah selesai..."
                value={actionNotes}
                onChange={(e) => setActionNotes(e.target.value)}
                className="text-xs h-9"
              />
            </div>
          </div>

          <DialogFooter className="pt-3 border-t mt-4 flex flex-col-reverse sm:flex-row gap-2 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCheckoutModalOpen(false)}
              className="text-xs w-full sm:w-auto"
            >
              Batal
            </Button>
            <Button
              type="button"
              onClick={handleCheckOut}
              disabled={!capturedPhoto || isSubmitting || isMockDetected || isLocating}
              className={cn(
                "text-xs font-semibold px-5 w-full sm:w-auto",
                isMockDetected
                  ? "bg-rose-600 hover:bg-rose-700 text-white cursor-not-allowed opacity-90"
                  : "bg-blue-600 hover:bg-blue-700 text-white"
              )}
            >
              {isMockDetected ? (
                <>
                  <ShieldAlert className="w-3.5 h-3.5 mr-1.5" /> Fake GPS Terdeteksi
                </>
              ) : isLocating ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin mr-1.5" /> Validasi GPS...
                </>
              ) : isSubmitting ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin mr-1.5" /> Memproses...
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5 mr-1.5" /> Konfirmasi Pulang
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ======================================================= */}
      {/* 3. MODAL PULANG CEPAT (EARLY LEAVE) */}
      {/* ======================================================= */}
      <Dialog open={earlyLeaveModalOpen} onOpenChange={setEarlyLeaveModalOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader className="space-y-1">
            <DialogTitle className="text-base sm:text-lg font-bold flex items-center gap-2 text-amber-700">
              <Zap className="w-5 h-5 text-amber-600" /> Pengajuan Pulang Cepat
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Jika Anda harus meninggalkan pekerjaan sebelum shift berakhir, mohon sertakan alasan yang jelas.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3.5 py-1">
            <div className="bg-amber-50 border border-amber-200 text-amber-900 p-3 rounded-xl text-xs space-y-1">
              <div className="font-semibold flex items-center gap-1.5">
                <Info className="w-4 h-4 text-amber-700" /> Memerlukan Persetujuan (ACC) HR
              </div>
              <p className="text-[11px] text-amber-800 leading-relaxed">
                Pengajuan pulang cepat akan masuk ke antrean verifikasi HR dan berstatus Menunggu ACC sampai disetujui.
              </p>
            </div>

            {/* Webcam Selfie */}
            <WebcamCapture
              onCapture={(b64) => setCapturedPhoto(b64)}
              onRetake={() => setCapturedPhoto('')}
              initialPhoto={capturedPhoto || null}
            />

            {/* Mandatory Reason */}
            <div className="space-y-1">
              <Label className="text-xs font-semibold text-slate-800">
                Alasan Pulang Cepat <span className="text-rose-500">*</span>
              </Label>
              <Textarea
                placeholder="Jelaskan alasan mendesak pulang lebih awal (misal: sakit, urusan keluarga mendadak)..."
                value={earlyReason}
                onChange={(e) => setEarlyReason(e.target.value)}
                className="text-xs min-h-[70px]"
                required
              />
            </div>
          </div>

          <DialogFooter className="pt-3 border-t mt-4 flex flex-col-reverse sm:flex-row gap-2 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEarlyLeaveModalOpen(false)}
              className="text-xs w-full sm:w-auto"
            >
              Batal
            </Button>
            <Button
              type="button"
              onClick={handleEarlyLeave}
              disabled={!capturedPhoto || !earlyReason.trim() || isSubmitting}
              className="bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold px-5 w-full sm:w-auto"
            >
              {isSubmitting ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin mr-1.5" /> Mengirim...
                </>
              ) : (
                <>
                  <Zap className="w-3.5 h-3.5 mr-1.5" /> Kirim Pengajuan Pulang Cepat
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ======================================================= */}
      {/* 4. MODAL PRESENSI RAPAT (MEETING CHECK-IN) */}
      {/* ======================================================= */}
      <Dialog
        open={meetingModalOpen}
        onOpenChange={(open) => {
          setMeetingModalOpen(open);
          if (open) setMeetingMethod('scan');
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader className="space-y-1">
            <DialogTitle className="text-base sm:text-lg font-bold flex items-center gap-2 text-purple-700">
              <QrCode className="w-5 h-5 text-purple-600" /> Presensi Rapat (Check-In)
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Pindai QR Code di layar proyektor atau masukkan token rapat untuk konfirmasi kehadiran.
            </DialogDescription>
          </DialogHeader>

          {/* Mode Switcher Tabs */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl my-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setMeetingMethod('scan')}
              className={cn(
                'py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 transition-all text-xs font-medium cursor-pointer',
                meetingMethod === 'scan'
                  ? 'bg-white text-purple-700 shadow-sm font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              )}
            >
              <Camera className="w-3.5 h-3.5 text-purple-600" /> Pindai QR Kamera
            </button>
            <button
              type="button"
              onClick={() => setMeetingMethod('manual')}
              className={cn(
                'py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 transition-all text-xs font-medium cursor-pointer',
                meetingMethod === 'manual'
                  ? 'bg-white text-purple-700 shadow-sm font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              )}
            >
              <FileText className="w-3.5 h-3.5 text-slate-600" /> Input Manual Kode
            </button>
          </div>

          {meetingMethod === 'scan' ? (
            <div className="space-y-3 pt-1">
              <QRScanner
                isProcessing={isSubmitting}
                onScan={(scanned) => {
                  const token = extractMeetingToken(scanned);
                  setMeetingToken(token);
                  handleMeetingCheckin(undefined, token);
                }}
              />
              <p className="text-[11px] text-center text-slate-500 leading-tight">
                Arahkan kamera ke QR Code rapat di monitor atau layar proyektor.
              </p>
              <DialogFooter className="pt-2 border-t flex flex-col-reverse sm:flex-row gap-2 sm:justify-between items-center">
                <button
                  type="button"
                  onClick={() => setMeetingMethod('manual')}
                  className="text-purple-600 hover:text-purple-800 text-[11px] font-medium underline underline-offset-2"
                >
                  Kamera bermasalah? Masukkan kode secara manual
                </button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setMeetingModalOpen(false)}
                  className="text-xs h-8 w-full sm:w-auto"
                >
                  Batal
                </Button>
              </DialogFooter>
            </div>
          ) : (
            <form onSubmit={(e) => handleMeetingCheckin(e)} className="space-y-3.5 pt-1">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-800">
                  Kode / Token Rapat <span className="text-rose-500">*</span>
                </Label>
                <div className="flex gap-2">
                  <Input
                    type="text"
                    placeholder="Masukkan token UUID rapat..."
                    value={meetingToken}
                    onChange={(e) => setMeetingToken(e.target.value)}
                    className="text-xs h-9 font-mono flex-1"
                    required
                    autoFocus
                  />
                  {typeof navigator !== 'undefined' && navigator.clipboard && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={async () => {
                        try {
                          const text = await navigator.clipboard.readText();
                          if (text) {
                            setMeetingToken(extractMeetingToken(text));
                            toast.info('Tautan/token ditempel dari clipboard');
                          }
                        } catch (err) {
                          // ignore clipboard error
                        }
                      }}
                      className="h-9 text-xs px-2.5 shrink-0"
                      title="Tempel dari Clipboard"
                    >
                      Tempel
                    </Button>
                  )}
                </div>
                <p className="text-[11px] text-slate-500">
                  Token bisa Anda dapatkan dari tampilan proyektor rapat atau link moderator.
                </p>
              </div>

              <DialogFooter className="pt-3 border-t mt-4 flex flex-col-reverse sm:flex-row gap-2 sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setMeetingModalOpen(false)}
                  className="text-xs w-full sm:w-auto"
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  disabled={!meetingToken.trim() || isSubmitting}
                  className="bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold px-4 w-full sm:w-auto"
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin mr-1.5" /> Memproses...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" /> Konfirmasi Hadir Rapat
                    </>
                  )}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* ======================================================= */}
      {/* 5. MODAL PENGAJUAN CUTI / IZIN */}
      {/* ======================================================= */}
      <Dialog open={leaveModalOpen} onOpenChange={setLeaveModalOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader className="space-y-1">
            <DialogTitle className="text-base sm:text-lg font-bold flex items-center gap-2 text-teal-700">
              <CalendarPlus className="w-5 h-5 text-teal-600" /> Formulir Permohonan Cuti / Izin
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Ajukan cuti tahunan, sakit, atau izin dengan mengisi detail permohonan berikut.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleLeaveSubmit} className="space-y-3.5 pt-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1 sm:col-span-2">
                <Label className="text-xs font-medium text-slate-700">Jenis Cuti / Izin *</Label>
                <SearchableSelect
                  options={leaveTypes.map((lt: any) => ({
                    value: lt.id.toString(),
                    label: lt.name + (lt.default_quota > 0 ? ` (Maks ${lt.default_quota} Hari)` : ''),
                  }))}
                  value={leaveForm.leave_type_id}
                  onValueChange={(val) => setLeaveForm({ ...leaveForm, leave_type_id: val || '' })}
                  placeholder="-- Pilih Jenis Cuti / Izin --"
                  searchPlaceholder="Cari jenis cuti atau izin..."
                  className="h-9 text-xs"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-medium text-slate-700">Tanggal Mulai *</Label>
                <Input
                  type="date"
                  value={leaveForm.start_date}
                  onChange={(e) => setLeaveForm({ ...leaveForm, start_date: e.target.value })}
                  className="h-9 text-xs"
                  required
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-medium text-slate-700">Tanggal Selesai *</Label>
                <Input
                  type="date"
                  value={leaveForm.end_date}
                  onChange={(e) => setLeaveForm({ ...leaveForm, end_date: e.target.value })}
                  className="h-9 text-xs"
                  required
                />
              </div>

              <div className="space-y-1 sm:col-span-2">
                <Label className="text-xs font-medium text-slate-700">Alasan Permohonan *</Label>
                <Textarea
                  placeholder="Tuliskan keterangan dan alasan keperluan cuti..."
                  value={leaveForm.reason}
                  onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
                  className="text-xs min-h-[65px]"
                  required
                />
              </div>

              <div className="sm:col-span-2">
                <LeaveLetterAttachmentPicker value={leaveLetter} onChange={setLeaveLetter} />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-medium text-slate-700">Nomor Telepon Darurat</Label>
                <Input
                  type="text"
                  placeholder="08123456789"
                  value={leaveForm.emergency_phone}
                  onChange={(e) => setLeaveForm({ ...leaveForm, emergency_phone: e.target.value })}
                  className="h-9 text-xs"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-medium text-slate-700">Delegasi Tugas (Rekan Kerja)</Label>
                <SearchableSelect
                  options={colleagues
                    .filter((c: any) => c.id !== employee?.id)
                    .map((c: any) => ({
                      value: c.id.toString(),
                      label: `${c.first_name} ${c.last_name || ''}`.trim(),
                    }))}
                  value={leaveForm.delegation_to}
                  onValueChange={(val) => setLeaveForm({ ...leaveForm, delegation_to: val || '' })}
                  placeholder="-- Pilih Rekan Kerja --"
                  searchPlaceholder="Cari rekan kerja..."
                  className="h-9 text-xs"
                />
              </div>
            </div>

            <DialogFooter className="pt-3 border-t mt-4 flex flex-col-reverse sm:flex-row gap-2 sm:justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => setLeaveModalOpen(false)}
                className="text-xs w-full sm:w-auto"
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting || !leaveForm.leave_type_id || !leaveForm.reason.trim()}
                className="bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold px-5 w-full sm:w-auto"
              >
                {isSubmitting ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin mr-1.5" /> Mengirim...
                  </>
                ) : (
                  <>
                    <CalendarPlus className="w-3.5 h-3.5 mr-1.5" /> Kirim Pengajuan
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ======================================================= */}
      {/* 6. MODAL DETAIL ABSENSI */}
      {/* ======================================================= */}
      <Dialog open={detailModalOpen} onOpenChange={setDetailModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader className="space-y-1">
            <DialogTitle className="text-base sm:text-lg font-bold flex items-center gap-2 text-slate-800">
              <Info className="w-5 h-5 text-indigo-600" /> Detail Catatan Absensi
            </DialogTitle>
          </DialogHeader>

          {selectedDetail && (
            <div className="space-y-3 py-1 text-xs">
              <div className="bg-slate-50 p-4 rounded-xl space-y-2.5 border border-slate-100">
                <div className="flex justify-between border-b border-slate-200/60 pb-2">
                  <span className="text-slate-500 font-medium">Tanggal:</span>
                  <span className="font-semibold text-slate-800">{formatDate(selectedDetail.date)}</span>
                </div>
                <div className="flex justify-between border-b border-slate-200/60 pb-2">
                  <span className="text-slate-500 font-medium">Shift / Jadwal:</span>
                  <span className="font-semibold text-slate-800">{selectedDetail.work_schedule_name || '-'}</span>
                </div>
                <div className="flex justify-between border-b border-slate-200/60 pb-2">
                  <span className="text-slate-500 font-medium">Jam Masuk (Clock In):</span>
                  <span className="font-mono font-bold text-slate-800">{formatTime(selectedDetail.clock_in)}</span>
                </div>
                <div className="flex justify-between border-b border-slate-200/60 pb-2">
                  <span className="text-slate-500 font-medium">Jam Pulang (Clock Out):</span>
                  <span className="font-mono font-bold text-slate-800">{formatTime(selectedDetail.clock_out)}</span>
                </div>
                <div className="flex justify-between border-b border-slate-200/60 pb-2 items-center">
                  <span className="text-slate-500 font-medium">Status Kehadiran:</span>
                  <Badge
                    variant="outline"
                    className={statusConfig[selectedDetail.status]?.className || 'bg-slate-100 text-slate-800'}
                  >
                    {statusConfig[selectedDetail.status]?.label || selectedDetail.status}
                  </Badge>
                </div>
                <div className="pt-1">
                  <span className="text-slate-500 font-medium block mb-1">Catatan / Keterangan:</span>
                  <div className="bg-white p-2.5 rounded-lg border border-slate-200 text-slate-700 leading-relaxed font-mono text-[11px]">
                    {selectedDetail.notes || 'Tidak ada catatan.'}
                  </div>
                </div>
              </div>
            </div>
          )}

          <DialogFooter className="pt-3 border-t mt-4">
            <Button
              type="button"
              onClick={() => setDetailModalOpen(false)}
              className="w-full text-xs"
            >
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </HrLayout>
  );
}
