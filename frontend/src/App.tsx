import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from '@/components/ui/sonner';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';

import Login from './pages/Login';
import EmployeeIndex from './pages/HR/Employee/index';
import OrganizationIndex from './pages/HR/Organization/index';
import IncomingLetterIndex from './pages/HR/IncomingLetter/index';
import IncomingLetterCreate from './pages/HR/IncomingLetter/create';
import IncomingLetterShow from './pages/HR/IncomingLetter/show';
import IncomingLetterEdit from './pages/HR/IncomingLetter/edit';
import DispositionIndex from './pages/HR/Disposition/index';
import DispositionCreate from './pages/HR/Disposition/create';
import DispositionShow from './pages/HR/Disposition/show';
import OutgoingLetterIndex from './pages/HR/OutgoingLetter';
import OutgoingLetterCreate from './pages/HR/OutgoingLetter/create';
import OutgoingLetterEdit from './pages/HR/OutgoingLetter/edit';
import OutgoingLetterShow from './pages/HR/OutgoingLetter/show';
import OutgoingLetterPrint from './pages/HR/OutgoingLetter/print';
import Verify from './pages/Verify';

import DocumentTemplatesIndex from './pages/Arsip/DocumentTemplates/index';
import DocumentTemplatesCreate from './pages/Arsip/DocumentTemplates/create';
import DocumentTemplatesEdit from './pages/Arsip/DocumentTemplates/edit';
import DocumentTemplatesShow from './pages/Arsip/DocumentTemplates/show';
import DocumentTemplatesDuplicate from './pages/Arsip/DocumentTemplates/duplicate';
import EmployeeCreate from './pages/HR/Employee/create';
import EmployeeEdit from './pages/HR/Employee/edit';
import EmployeeShow from './pages/HR/Employee/show';
import WorkScheduleIndex from './pages/HR/WorkSchedule/index';
import WorkScheduleCreate from './pages/HR/WorkSchedule/create';
import WorkScheduleEdit from './pages/HR/WorkSchedule/edit';
import WorkScheduleShow from './pages/HR/WorkSchedule/show';
import EmployeeScheduleIndex from './pages/HR/EmployeeSchedule/index';
import EmployeeScheduleCreate from './pages/HR/EmployeeSchedule/create';
import RosterScheduleCreate from './pages/HR/RosterSchedule/create';
import RosterPlanner from './pages/HR/RosterSchedule/planner';
import ShiftExchangeIndex from './pages/HR/ShiftExchange/index';
import ShiftExchangeCreate from './pages/HR/ShiftExchange/create';
import OrganizationCreate from './pages/HR/Organization/create';
import OrganizationEdit from './pages/HR/Organization/edit';
import OrganizationShow from './pages/HR/Organization/show';
import OrganizationChart from './pages/HR/Organization/chart';
import HrLayout from './layouts/hr-layout';
import AdminLayout from './layouts/admin-layout';
import MeetingCheckin from './pages/MeetingCheckin/index';
import AttendanceIndex from './pages/HR/Attendance/index';
import MyAttendancePortal from './pages/HR/MyAttendance/index';
import LeaveMonitoring from './pages/HR/Leave/index';

import RoomIndex from './pages/Admin/Room/index';
import RoomCreate from './pages/Admin/Room/create';
import RoomEdit from './pages/Admin/Room/edit';
import MeetingIndex from './pages/Admin/Meeting/index';
import MeetingCreate from './pages/Admin/Meeting/create';
import MeetingShow from './pages/Admin/Meeting/show';
import MeetingEdit from './pages/Admin/Meeting/edit';
import MeetingAttendance from './pages/Admin/Meeting/attendance';
import MeetingMemo from './pages/Admin/Meeting/memo';
import SettingsPage from './pages/Admin/Settings/index';
import CheckinPage from './pages/Checkin/index';
import ApprovalCenterPage from './pages/Approvals/index';
import LeaveBalanceIndex from './pages/HR/LeaveBalance/index';
import OvertimeCorrectionIndex from './pages/HR/OvertimeCorrection/index';
import OvertimeCorrectionCreate from './pages/HR/OvertimeCorrection/create';
import OvertimeCorrectionShow from './pages/HR/OvertimeCorrection/show';
import OvertimeCorrectionEdit from './pages/HR/OvertimeCorrection/edit';
import CredentialsIndex from './pages/HR/Credentials/index';
import CredentialCreate from './pages/HR/Credentials/create';
import CredentialShow from './pages/HR/Credentials/show';
import CredentialEdit from './pages/HR/Credentials/edit';
import DocumentRepositoryIndex from './pages/Arsip/Repository/index';
import DocumentRepositoryCreate from './pages/Arsip/Repository/create';
import DocumentRepositoryShow from './pages/Arsip/Repository/show';
import DocumentRepositoryEdit from './pages/Arsip/Repository/edit';
import AuditLogIndex from './pages/Admin/AuditLog/index';
import PayrollIndex from './pages/HR/Payroll/index';
import PayrollCreate from './pages/HR/Payroll/create';
import PayrollItemShow from './pages/HR/Payroll/show';
import PayrollItemEdit from './pages/HR/Payroll/edit';
import KioskQRDisplay from './pages/HR/KioskQR/index';
import KioskQRScanPage from './pages/HR/KioskQR/scan';

import JobCategoryIndex from './pages/HR/MasterData/JobCategory/index';
import JobCategoryCreate from './pages/HR/MasterData/JobCategory/create';
import JobCategoryEdit from './pages/HR/MasterData/JobCategory/edit';
import JobCategoryShow from './pages/HR/MasterData/JobCategory/show';
import EmploymentStatusIndex from './pages/HR/MasterData/EmploymentStatus/index';
import EmploymentStatusCreate from './pages/HR/MasterData/EmploymentStatus/create';
import EmploymentStatusEdit from './pages/HR/MasterData/EmploymentStatus/edit';
import EmploymentStatusShow from './pages/HR/MasterData/EmploymentStatus/show';
import EducationLevelIndex from './pages/HR/MasterData/EducationLevel/index';
import EducationLevelCreate from './pages/HR/MasterData/EducationLevel/create';
import EducationLevelEdit from './pages/HR/MasterData/EducationLevel/edit';
import EducationLevelShow from './pages/HR/MasterData/EducationLevel/show';
import LeaveTypeIndex from './pages/HR/MasterData/LeaveType/index';
import UserIndex from './pages/HR/Access/User/index';
import UserCreate from './pages/HR/Access/User/create';
import UserEdit from './pages/HR/Access/User/edit';
import RoleIndex from './pages/HR/Access/Role/index';
import RoleCreate from './pages/HR/Access/Role/create';
import RoleEdit from './pages/HR/Access/Role/edit';
import RolePermissions from './pages/HR/Access/Role/permissions';
import PermissionIndex from './pages/HR/Access/Permission/index';
import PermissionCreate from './pages/HR/Access/Permission/create';
import PermissionEdit from './pages/HR/Access/Permission/edit';
import LeaveTypeCreate from './pages/HR/MasterData/LeaveType/create';
import LeaveTypeEdit from './pages/HR/MasterData/LeaveType/edit';
import LeaveTypeShow from './pages/HR/MasterData/LeaveType/show';
import WorkLocationIndex from './pages/HR/MasterData/WorkLocation/index';
import AttendanceReport from './pages/HR/Reports/AttendanceReport';
import KpiCategoryIndex from './pages/HR/Kpi/Category/index';
import KpiCategoryCreate from './pages/HR/Kpi/Category/create';
import KpiCategoryEdit from './pages/HR/Kpi/Category/edit';
import KpiCategoryShow from './pages/HR/Kpi/Category/show';
import KpiTemplateIndex from './pages/HR/Kpi/Template/index';
import KpiTemplateCreate from './pages/HR/Kpi/Template/create';
import KpiTemplateEdit from './pages/HR/Kpi/Template/edit';
import KpiTemplateShow from './pages/HR/Kpi/Template/show';

import TrainingIndex from './pages/HR/Training/index';
import TrainingCreate from './pages/HR/Training/create';
import TrainingEdit from './pages/HR/Training/edit';
import TrainingShow from './pages/HR/Training/show';

import EmployeeTrainingIndex from './pages/HR/EmployeeTraining/index';
import EmployeeTrainingCreate from './pages/HR/EmployeeTraining/create';
import EmployeeTrainingEdit from './pages/HR/EmployeeTraining/edit';
import EmployeeTrainingShow from './pages/HR/EmployeeTraining/show';

import PerformancePeriodIndex from './pages/HR/PerformancePeriod/index';
import PerformancePeriodCreate from './pages/HR/PerformancePeriod/create';
import PerformancePeriodEdit from './pages/HR/PerformancePeriod/edit';
import PerformancePeriodShow from './pages/HR/PerformancePeriod/show';

import PerformanceReviewIndex from './pages/HR/PerformanceReview/index';
import PerformanceReviewCreate from './pages/HR/PerformanceReview/create';
import PerformanceReviewEdit from './pages/HR/PerformanceReview/edit';
import PerformanceReviewShow from './pages/HR/PerformanceReview/show';
import MyPerformanceIndex from './pages/HR/MyPerformance/index';
import MyPerformanceShow from './pages/HR/MyPerformance/show';

import Feedback360Index from './pages/HR/Feedback360/index';
import Feedback360Create from './pages/HR/Feedback360/create';
import Feedback360Edit from './pages/HR/Feedback360/edit';
import Feedback360Show from './pages/HR/Feedback360/show';

import CalibrationIndex from './pages/HR/Calibration/index';
import CalibrationCreate from './pages/HR/Calibration/create';
import CalibrationEdit from './pages/HR/Calibration/edit';
import CalibrationShow from './pages/HR/Calibration/show';

// Protected Route wrapper
function ProtectedRoute({ children, permission }: { children: React.ReactNode; permission?: string }) {
  const { loading, user, hasPermission, isAdmin } = useAuth();

  if (loading) {
    return <div className="flex h-screen w-screen items-center justify-center">Loading...</div>;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (permission && !isAdmin && !hasPermission(permission)) {
    return <Navigate to="/hr/my-attendance" replace />;
  }

  return <>{children}</>;
}

import AdminDashboard from './pages/Dashboard/AdminDashboard';
import HrDashboard from './pages/Dashboard/HrDashboard';

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/verify/:id" element={<Verify />} />

          <Route path="/meetings/checkin/:token" element={<MeetingCheckin />} />
          <Route path="/checkin" element={<CheckinPage />} />

          <Route path="/dashboard" element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="/hr" element={<Navigate to="/hr/dashboard" replace />} />
          <Route path="/admin/dashboard" element={<ProtectedRoute><AdminDashboard /></ProtectedRoute>} />
          <Route path="/hr/dashboard" element={<ProtectedRoute><HrDashboard /></ProtectedRoute>} />
          <Route path="/hr/presensi" element={<ProtectedRoute><MyAttendancePortal /></ProtectedRoute>} />
          <Route path="/hr/presensi-qr" element={<ProtectedRoute><KioskQRScanPage /></ProtectedRoute>} />
          <Route path="/hr/kiosk-qr" element={<ProtectedRoute permission="attendance.kiosk_display"><KioskQRDisplay /></ProtectedRoute>} />

          {/* Settings (Module-aware: preserves active HR or Admin sidebar) */}
          <Route path="/settings" element={<ProtectedRoute permission="settings.view"><SettingsPage /></ProtectedRoute>} />
          <Route path="/admin/settings" element={<Navigate to="/settings" replace />} />

          {/* New Enterprise HR & Admin Modules */}
          <Route path="/approvals" element={<ProtectedRoute><ApprovalCenterPage /></ProtectedRoute>} />
          <Route path="/audit-logs" element={<ProtectedRoute permission="audit_log.view"><AuditLogIndex /></ProtectedRoute>} />
          <Route path="/arsip/repository" element={<ProtectedRoute permission="document_repository.view"><DocumentRepositoryIndex /></ProtectedRoute>} />
          <Route path="/arsip/repository/create" element={<ProtectedRoute permission="document_repository.create"><DocumentRepositoryCreate /></ProtectedRoute>} />
          <Route path="/arsip/repository/:id" element={<ProtectedRoute permission="document_repository.view"><DocumentRepositoryShow /></ProtectedRoute>} />
          <Route path="/arsip/repository/:id/edit" element={<ProtectedRoute permission="document_repository.edit"><DocumentRepositoryEdit /></ProtectedRoute>} />
          <Route path="/hr/leave-balances" element={<ProtectedRoute permission="leave_balance.view"><LeaveBalanceIndex /></ProtectedRoute>} />
          <Route path="/hr/overtime-corrections" element={<ProtectedRoute permission="overtime.view"><OvertimeCorrectionIndex /></ProtectedRoute>} />
          <Route path="/hr/overtime-corrections/create" element={<ProtectedRoute permission="overtime.create"><OvertimeCorrectionCreate /></ProtectedRoute>} />
          <Route path="/hr/overtime-corrections/:kind/:id" element={<ProtectedRoute permission="overtime.view"><OvertimeCorrectionShow /></ProtectedRoute>} />
          <Route path="/hr/overtime-corrections/:kind/:id/edit" element={<ProtectedRoute permission="overtime.edit"><OvertimeCorrectionEdit /></ProtectedRoute>} />
          <Route path="/hr/credentials" element={<ProtectedRoute permission="credential.view"><CredentialsIndex /></ProtectedRoute>} />
          <Route path="/hr/credentials/create" element={<ProtectedRoute permission="credential.create"><CredentialCreate /></ProtectedRoute>} />
          <Route path="/hr/credentials/:id" element={<ProtectedRoute permission="credential.view"><CredentialShow /></ProtectedRoute>} />
          <Route path="/hr/credentials/:id/edit" element={<ProtectedRoute permission="credential.edit"><CredentialEdit /></ProtectedRoute>} />
          <Route path="/hr/payroll" element={<ProtectedRoute permission="payroll.view"><PayrollIndex /></ProtectedRoute>} />
          <Route path="/hr/payroll/create" element={<ProtectedRoute permission="payroll.create"><PayrollCreate /></ProtectedRoute>} />
          <Route path="/hr/payroll/items/:id" element={<ProtectedRoute permission="payroll.view"><PayrollItemShow /></ProtectedRoute>} />
          <Route path="/hr/payroll/items/:id/edit" element={<ProtectedRoute permission="payroll.edit"><PayrollItemEdit /></ProtectedRoute>} />

          {/* Admin Routes */}
          <Route path="/admin/rooms" element={<ProtectedRoute><RoomIndex /></ProtectedRoute>} />
          <Route path="/admin/rooms/create" element={<ProtectedRoute><RoomCreate /></ProtectedRoute>} />
          <Route path="/admin/rooms/:id/edit" element={<ProtectedRoute><RoomEdit /></ProtectedRoute>} />

          <Route path="/admin/meetings" element={<ProtectedRoute><MeetingIndex /></ProtectedRoute>} />
          <Route path="/admin/meetings/create" element={<ProtectedRoute><MeetingCreate /></ProtectedRoute>} />
          <Route path="/admin/meetings/:id" element={<ProtectedRoute><MeetingShow /></ProtectedRoute>} />
          <Route path="/admin/meetings/:id/edit" element={<ProtectedRoute><MeetingEdit /></ProtectedRoute>} />
          <Route path="/admin/meetings/:id/attendance" element={<ProtectedRoute><MeetingAttendance /></ProtectedRoute>} />
          <Route path="/admin/meetings/:id/memo" element={<ProtectedRoute><MeetingMemo /></ProtectedRoute>} />

          {/* Access Management */}
          <Route path="/hr/access/users" element={<UserIndex />} />
          <Route path="/hr/access/users/create" element={<UserCreate />} />
          <Route path="/hr/access/users/:id/edit" element={<UserEdit />} />
          <Route path="/hr/access/roles" element={<RoleIndex />} />
          <Route path="/hr/access/roles/create" element={<RoleCreate />} />
          <Route path="/hr/access/roles/:id/edit" element={<RoleEdit />} />
          <Route path="/hr/access/roles/:id/permissions" element={<RolePermissions />} />
          <Route path="/hr/access/permissions" element={<PermissionIndex />} />
          <Route path="/hr/access/permissions/create" element={<PermissionCreate />} />
          <Route path="/hr/access/permissions/:id/edit" element={<PermissionEdit />} />

          {/* HR Routes */}
          <Route path="/hr/employees" element={<ProtectedRoute><EmployeeIndex /></ProtectedRoute>} />
          <Route path="/hr/employees/create" element={<ProtectedRoute><EmployeeCreate /></ProtectedRoute>} />
          <Route path="/hr/employees/:id" element={<ProtectedRoute><EmployeeShow /></ProtectedRoute>} />
          <Route path="/hr/employees/:id/edit" element={<ProtectedRoute><EmployeeEdit /></ProtectedRoute>} />
          <Route path="/hr/organizations" element={<ProtectedRoute><OrganizationIndex /></ProtectedRoute>} />
          <Route path="/hr/organizations/chart" element={<ProtectedRoute><OrganizationChart /></ProtectedRoute>} />
          <Route path="/hr/organizations/create" element={<ProtectedRoute><OrganizationCreate /></ProtectedRoute>} />
          <Route path="/hr/organizations/:id" element={<ProtectedRoute><OrganizationShow /></ProtectedRoute>} />
          <Route path="/hr/organizations/:id/edit" element={<ProtectedRoute><OrganizationEdit /></ProtectedRoute>} />
          <Route path="/hr/work-schedules" element={<ProtectedRoute><WorkScheduleIndex /></ProtectedRoute>} />
          <Route path="/hr/work-schedules/create" element={<ProtectedRoute><WorkScheduleCreate /></ProtectedRoute>} />
          <Route path="/hr/work-schedules/:id" element={<ProtectedRoute><WorkScheduleShow /></ProtectedRoute>} />
          <Route path="/hr/work-schedules/:id/edit" element={<ProtectedRoute><WorkScheduleEdit /></ProtectedRoute>} />
          <Route path="/hr/employee-schedules" element={<ProtectedRoute><EmployeeScheduleIndex /></ProtectedRoute>} />
          <Route path="/hr/employee-schedules/create" element={<ProtectedRoute><EmployeeScheduleCreate /></ProtectedRoute>} />
          <Route path="/hr/rosters" element={<Navigate to="/hr/rosters/planner" replace />} />
          <Route path="/hr/rosters/create" element={<ProtectedRoute><RosterScheduleCreate /></ProtectedRoute>} />
          <Route path="/hr/rosters/planner" element={<ProtectedRoute><RosterPlanner /></ProtectedRoute>} />
          <Route path="/hr/shift-exchanges" element={<ProtectedRoute><ShiftExchangeIndex /></ProtectedRoute>} />
          <Route path="/hr/shift-exchanges/create" element={<ProtectedRoute><ShiftExchangeCreate /></ProtectedRoute>} />
          <Route path="/hr/attendances" element={<ProtectedRoute><AttendanceIndex /></ProtectedRoute>} />
          <Route path="/hr/my-attendance" element={<ProtectedRoute><MyAttendancePortal /></ProtectedRoute>} />
          <Route path="/my-attendance" element={<ProtectedRoute><MyAttendancePortal /></ProtectedRoute>} />
          <Route path="/hr/leaves" element={<ProtectedRoute><LeaveMonitoring /></ProtectedRoute>} />
          <Route path="/hr/reports/attendance" element={<ProtectedRoute><AttendanceReport /></ProtectedRoute>} />

          <Route path="/admin/incoming-letters" element={<ProtectedRoute><IncomingLetterIndex /></ProtectedRoute>} />
          <Route path="/admin/incoming-letters/create" element={<ProtectedRoute><IncomingLetterCreate /></ProtectedRoute>} />
          <Route path="/admin/incoming-letters/:id" element={<ProtectedRoute><IncomingLetterShow /></ProtectedRoute>} />
          <Route path="/admin/incoming-letters/:id/edit" element={<ProtectedRoute><IncomingLetterEdit /></ProtectedRoute>} />

          <Route path="/admin/dispositions" element={<ProtectedRoute><DispositionIndex /></ProtectedRoute>} />
          <Route path="/admin/dispositions/create" element={<ProtectedRoute><DispositionCreate /></ProtectedRoute>} />
          <Route path="/admin/dispositions/:id" element={<ProtectedRoute><DispositionShow /></ProtectedRoute>} />

          <Route path="/admin/outgoing-letters" element={<ProtectedRoute><OutgoingLetterIndex /></ProtectedRoute>} />
          <Route path="/admin/outgoing-letters/create" element={<ProtectedRoute><OutgoingLetterCreate /></ProtectedRoute>} />
          <Route path="/admin/outgoing-letters/:id/edit" element={<ProtectedRoute><OutgoingLetterEdit /></ProtectedRoute>} />
          <Route path="/admin/outgoing-letters/:id" element={<ProtectedRoute><OutgoingLetterShow /></ProtectedRoute>} />
          <Route path="/admin/outgoing-letters/print/:id" element={<OutgoingLetterPrint />} />

          {/* Document Templates */}
          <Route path="/arsip/document-templates" element={<ProtectedRoute><DocumentTemplatesIndex /></ProtectedRoute>} />
          <Route path="/arsip/document-templates/create" element={<ProtectedRoute><DocumentTemplatesCreate /></ProtectedRoute>} />
          <Route path="/arsip/document-templates/:id" element={<ProtectedRoute><DocumentTemplatesShow /></ProtectedRoute>} />
          <Route path="/arsip/document-templates/:id/edit" element={<ProtectedRoute><DocumentTemplatesEdit /></ProtectedRoute>} />
          <Route path="/arsip/document-templates/:id/duplicate" element={<ProtectedRoute><DocumentTemplatesDuplicate /></ProtectedRoute>} />

          {/* Master Data */}
          <Route path="/hr/master-data/jobcategory" element={<ProtectedRoute><JobCategoryIndex /></ProtectedRoute>} />
          <Route path="/hr/master-data/jobcategory/create" element={<ProtectedRoute><JobCategoryCreate /></ProtectedRoute>} />
          <Route path="/hr/master-data/jobcategory/:id" element={<ProtectedRoute><JobCategoryShow /></ProtectedRoute>} />
          <Route path="/hr/master-data/jobcategory/:id/edit" element={<ProtectedRoute><JobCategoryEdit /></ProtectedRoute>} />
          <Route path="/hr/master-data/employmentstatus" element={<ProtectedRoute><EmploymentStatusIndex /></ProtectedRoute>} />
          <Route path="/hr/master-data/employmentstatus/create" element={<ProtectedRoute><EmploymentStatusCreate /></ProtectedRoute>} />
          <Route path="/hr/master-data/employmentstatus/:id" element={<ProtectedRoute><EmploymentStatusShow /></ProtectedRoute>} />
          <Route path="/hr/master-data/employmentstatus/:id/edit" element={<ProtectedRoute><EmploymentStatusEdit /></ProtectedRoute>} />
          <Route path="/hr/master-data/educationlevel" element={<ProtectedRoute><EducationLevelIndex /></ProtectedRoute>} />
          <Route path="/hr/master-data/educationlevel/create" element={<ProtectedRoute><EducationLevelCreate /></ProtectedRoute>} />
          <Route path="/hr/master-data/educationlevel/:id" element={<ProtectedRoute><EducationLevelShow /></ProtectedRoute>} />
          <Route path="/hr/master-data/educationlevel/:id/edit" element={<ProtectedRoute><EducationLevelEdit /></ProtectedRoute>} />
          <Route path="/hr/master-data/leavetype" element={<ProtectedRoute><LeaveTypeIndex /></ProtectedRoute>} />
          <Route path="/hr/master-data/leavetype/create" element={<ProtectedRoute><LeaveTypeCreate /></ProtectedRoute>} />
          <Route path="/hr/master-data/leavetype/:id" element={<ProtectedRoute><LeaveTypeShow /></ProtectedRoute>} />
          <Route path="/hr/master-data/leavetype/:id/edit" element={<ProtectedRoute><LeaveTypeEdit /></ProtectedRoute>} />
          <Route path="/hr/master-data/work-location" element={<ProtectedRoute><WorkLocationIndex /></ProtectedRoute>} />

          {/* KPI Management */}
          <Route path="/hr/kpi" element={<Navigate to="/hr/kpi/templates" replace />} />
          <Route path="/hr/kpi/categories" element={<ProtectedRoute permission="kpi.view"><KpiCategoryIndex /></ProtectedRoute>} />
          <Route path="/hr/kpi/categories/create" element={<ProtectedRoute permission="kpi.create"><KpiCategoryCreate /></ProtectedRoute>} />
          <Route path="/hr/kpi/categories/:id" element={<ProtectedRoute permission="kpi.view"><KpiCategoryShow /></ProtectedRoute>} />
          <Route path="/hr/kpi/categories/:id/edit" element={<ProtectedRoute permission="kpi.edit"><KpiCategoryEdit /></ProtectedRoute>} />
          <Route path="/hr/kpi/templates" element={<ProtectedRoute permission="kpi.view"><KpiTemplateIndex /></ProtectedRoute>} />
          <Route path="/hr/kpi/templates/create" element={<ProtectedRoute permission="kpi.create"><KpiTemplateCreate /></ProtectedRoute>} />
          <Route path="/hr/kpi/templates/:id" element={<ProtectedRoute permission="kpi.view"><KpiTemplateShow /></ProtectedRoute>} />
          <Route path="/hr/kpi/templates/:id/edit" element={<ProtectedRoute permission="kpi.edit"><KpiTemplateEdit /></ProtectedRoute>} />

          {/* Training */}
          <Route path="/hr/trainings" element={<ProtectedRoute permission="training.view"><TrainingIndex /></ProtectedRoute>} />
          <Route path="/hr/trainings/create" element={<ProtectedRoute permission="training.create"><TrainingCreate /></ProtectedRoute>} />
          <Route path="/hr/trainings/:id" element={<ProtectedRoute permission="training.view"><TrainingShow /></ProtectedRoute>} />
          <Route path="/hr/trainings/:id/edit" element={<ProtectedRoute permission="training.edit"><TrainingEdit /></ProtectedRoute>} />

          <Route path="/hr/employee-trainings" element={<ProtectedRoute permission="employee_training.view"><EmployeeTrainingIndex /></ProtectedRoute>} />
          <Route path="/hr/employee-trainings/create" element={<ProtectedRoute permission="employee_training.create"><EmployeeTrainingCreate /></ProtectedRoute>} />
          <Route path="/hr/employee-trainings/:id" element={<ProtectedRoute permission="employee_training.view"><EmployeeTrainingShow /></ProtectedRoute>} />
          <Route path="/hr/employee-trainings/:id/edit" element={<ProtectedRoute permission="employee_training.edit"><EmployeeTrainingEdit /></ProtectedRoute>} />

          {/* Kinerja & Performance */}
          <Route path="/hr/performance-periods" element={<ProtectedRoute permission="performance_period.view"><PerformancePeriodIndex /></ProtectedRoute>} />
          <Route path="/hr/performance-periods/create" element={<ProtectedRoute permission="performance_period.create"><PerformancePeriodCreate /></ProtectedRoute>} />
          <Route path="/hr/performance-periods/:id" element={<ProtectedRoute permission="performance_period.view"><PerformancePeriodShow /></ProtectedRoute>} />
          <Route path="/hr/performance-periods/:id/edit" element={<ProtectedRoute permission="performance_period.edit"><PerformancePeriodEdit /></ProtectedRoute>} />

          <Route path="/hr/my-performance" element={<ProtectedRoute><MyPerformanceIndex /></ProtectedRoute>} />
          <Route path="/hr/my-performance/:id" element={<ProtectedRoute><MyPerformanceShow /></ProtectedRoute>} />

          <Route path="/hr/performance-reviews" element={<ProtectedRoute permission="performance_review.view"><PerformanceReviewIndex /></ProtectedRoute>} />
          <Route path="/hr/performance-reviews/create" element={<ProtectedRoute permission="performance_review.create"><PerformanceReviewCreate /></ProtectedRoute>} />
          <Route path="/hr/performance-reviews/:id" element={<ProtectedRoute permission="performance_review.view"><PerformanceReviewShow /></ProtectedRoute>} />
          <Route path="/hr/performance-reviews/:id/edit" element={<ProtectedRoute permission="performance_review.edit"><PerformanceReviewEdit /></ProtectedRoute>} />

          <Route path="/hr/feedback360" element={<ProtectedRoute permission="feedback_360.view"><Feedback360Index /></ProtectedRoute>} />
          <Route path="/hr/feedback360/create" element={<ProtectedRoute permission="feedback_360.create"><Feedback360Create /></ProtectedRoute>} />
          <Route path="/hr/feedback360/:id" element={<ProtectedRoute permission="feedback_360.view"><Feedback360Show /></ProtectedRoute>} />
          <Route path="/hr/feedback360/:id/edit" element={<ProtectedRoute permission="feedback_360.edit"><Feedback360Edit /></ProtectedRoute>} />

          <Route path="/hr/calibration" element={<ProtectedRoute permission="calibration.view"><CalibrationIndex /></ProtectedRoute>} />
          <Route path="/hr/calibration/create" element={<ProtectedRoute permission="calibration.create"><CalibrationCreate /></ProtectedRoute>} />
          <Route path="/hr/calibration/:id" element={<ProtectedRoute permission="calibration.view"><CalibrationShow /></ProtectedRoute>} />
          <Route path="/hr/calibration/:id/edit" element={<ProtectedRoute permission="calibration.edit"><CalibrationEdit /></ProtectedRoute>} />

          <Route path="/" element={<Navigate to="/dashboard" replace />} />
        </Routes>
        <Toaster />
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
