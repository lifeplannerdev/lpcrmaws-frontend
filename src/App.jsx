import { Suspense, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from 'react-hot-toast';
import { useAuth } from './context/AuthContext';
import { usePermissions } from './context/PermissionsContext';
import Login from './Pages/Login.jsx';
import DashboardOverview from './Pages/DashboardOverview.jsx';
import LeadsPage from './Pages/LeadsPage.jsx';
import LeadCommandCentre from './Pages/LeadCommandCentre.jsx';
import AddLeadPage from './Pages/AddLeadPage.jsx';
import EditLeadPage from './Pages/EditLeadPage.jsx';
import LeadDetailPage from './Pages/LeadDetailPage.jsx';
import StaffPage from './Pages/StaffPage.jsx';
import StaffDetailsPage from './Pages/StaffDetailsPage.jsx';
import AddStaffPage from './Pages/AddStaffPage.jsx';
import EditStaffPage from './Pages/EditStaffPage.jsx';
import TasksPage from './Pages/TasksPage.jsx';
import TaskFormPage from './Pages/TaskFormPage.jsx';
import TaskViewPage from "./Pages/TaskViewPage.jsx";
import RemindersPage from './Pages/RemindersPage.jsx';
import ReportsPage from './Pages/ReportsPage.jsx';
import ReportViewPage from "./Pages/ReportViewPage.jsx";

import MyReportsPage from "./Pages/MyReportsPage.jsx";
import ReportTimingSettingsPage from "./Pages/ReportTimingSettingsPage.jsx";


import AttendanceDocumentsPage from "./Pages/AttendanceDocumentsPage.jsx";
import PenaltyManagementPage from "./Pages/PenaltyManagementPage.jsx";
import PenaltyLibraryPage from "./Pages/PenaltyLibraryPage.jsx";
import CallAnalyticsPage from "./Pages/CallAnalyticsPage.jsx";
import ChatPage from "./Pages/ChatPage.jsx";
import AllFollowUpsPage from './Pages/AllFollowUpsPage';
import { MANAGE as CONTENT_MANAGE, MEMBER as CONTENT_MEMBER } from './Components/contentTasks/constants';
import { candidatesHome } from "./Components/candidates/access";
import { lazyPage } from "./Components/candidates/lazyPage";
import AssetManagementPage from "./Pages/AssetManagementPage.jsx";
import FeesManagementPage from "./Pages/FeesManagementPage.jsx";
import RoleManagementPage from "./Pages/RoleManagementPage.jsx";
import CredentialsVault from "./Pages/CredentialsVault.jsx";
import HandoverPage from "./Pages/Handover/HandoverPage.jsx";
import HandoverCasePage from "./Pages/Handover/HandoverCasePage.jsx";
import ProcessingStudentsPage from "./Pages/ProcessingStudentsPage.jsx";
import AssignedProgramsStudentsPage from "./Pages/AssignedProgramsStudentsPage.jsx";
import MailControlCenter from './Pages/MailCenter/MailControlCenter.jsx';
import MailSettingsPage from './Pages/MailCenter/MailSettingsPage.jsx';
import { MailComposeProvider } from './context/MailComposeContext.jsx';
import StudentMailPage from './Pages/MailCenter/StudentMailPage.jsx';
import FeedsPage from "./Pages/FeedsPage.jsx";
import ProgramsPage from "./Pages/ProgramsPage.jsx";
import VoxbayAIPage from "./Pages/VoxbayAIPage.jsx";
import StaffAnalysisPage from "./Pages/StaffAnalysisPage.jsx";
import StaffAnalysisReportPage from "./Pages/StaffAnalysisReportPage.jsx";
import DocumentDetailsPage from "./Pages/DocumentDetailsPage.jsx";
import GmailCallbackPage from "./Pages/GmailCallbackPage.jsx";
import DocumentExpiryNotifier from "./Components/dashboard/DocumentExpiryNotifier.jsx";
import GlobalReminderNotifier from "./Components/reminders/GlobalReminderNotifier.jsx";
import GlobalFollowUpNotifier from "./Components/followups/GlobalFollowUpNotifier.jsx";
import ChatPopupHost from "./Components/chat/ChatPopupHost.jsx";
import FdsDashboard from './Pages/FDS/FdsDashboard.jsx';
import FdsEnquiryPage from './Pages/FDS/FdsEnquiryPage.jsx';
import FdsTrialPage from './Pages/FDS/FdsTrialPage.jsx';
import FdsStudentRegistryPage from './Pages/FDS/FdsStudentRegistryPage.jsx';
import FdsBatchManagementPage from './Pages/FDS/FdsBatchManagementPage.jsx';
import FdsAttendancePage from './Pages/FDS/FdsAttendancePage.jsx';
import FdsFeesPage from './Pages/FDS/FdsFeesPage.jsx';
import FdsWeddingGroupsPage from './Pages/FDS/FdsWeddingGroupsPage.jsx';
import FdsFeePoliciesPage from './Pages/FDS/FdsFeePoliciesPage.jsx';
import FdsAnalysisPage from './Pages/FDS/FdsAnalysisPage.jsx';
import FdsWeeklyChecklistPage from './Pages/FDS/FdsWeeklyChecklistPage.jsx';
import FdsTaskManagementPage from './Pages/FDS/FdsTaskManagementPage.jsx';
import LiveCallModal from './Components/voxbay/LiveCallModal.jsx';

// ── FLAG: German Language Training ──
import FlagDashboard from './Pages/FLAG/DashboardPage.jsx';
import FlagBatchesPage from './Pages/FLAG/BatchesPage.jsx';
import FlagBatchFormPage from './Pages/FLAG/BatchFormPage.jsx';
import FlagBatchDetailPage from './Pages/FLAG/BatchDetailPage.jsx';
import FlagStudentsPage from './Pages/FLAG/StudentsPage.jsx';
import FlagStudentFormPage from './Pages/FLAG/StudentFormPage.jsx';
import FlagStudentProfilePage from './Pages/FLAG/StudentProfilePage.jsx';
import FlagAttendancePage from './Pages/FLAG/AttendancePage.jsx';
import FlagSettingsPage from './Pages/FLAG/SettingsPage.jsx';
import ReceiptVerifyPage from './Pages/ReceiptVerifyPage.jsx';
import ReceiptsMasterPage from './Pages/Fees/ReceiptsMasterPage.jsx';
import GlobalFeesPage from './Pages/Fees/GlobalFeesPage.jsx';

const ContentTasksPage = lazyPage(() => import('./Pages/Processing/ContentTasksPage'));

const CandidatesPage = lazyPage(() => import('./Pages/CandidatesPage'));
const CandidateDetailPage = lazyPage(() => import('./Pages/CandidateDetailPage'));
const CandidateFormPage = lazyPage(() => import('./Pages/CandidateFormPage'));
const CandidateOpeningsPage = lazyPage(() => import('./Pages/CandidateOpeningsPage'));
const MyInterviewsPage = lazyPage(() => import('./Pages/MyInterviewsPage'));

const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return null;
  return isAuthenticated ? children : <Navigate to="/login" replace />;
};

const PermissionRoute = ({ children, resources = [], permissions = [], roles = [] }) => {
  const { isAuthenticated, loading, user } = useAuth();
  const { hasPermission, hasAnyPermission } = usePermissions();
  
  if (loading) return null;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  
  let allowed = false;
  if (resources.length === 0 && permissions.length === 0 && roles.length === 0) {
    allowed = true;
  } else {
    const resourceAllowed = resources.some(res => hasAnyPermission(res));
    const permissionAllowed = permissions.some(perm => hasPermission(perm));
    const roleAllowed = user?.role_names?.some(r => roles.includes(r));
    allowed = resourceAllowed || permissionAllowed || roleAllowed;
  }
  
  return allowed ? children : <Navigate to="/" replace />;
};

// Someone who only interviews, or only manages openings, lands on the page they can use.
const CandidatesRoute = ({ children }) => {
  const { permissions } = usePermissions();
  const home = candidatesHome(permissions);
  return home === '/candidates' ? children : <Navigate to={home} replace />;
};

export default function App() {
  const { user, isAuthenticated } = useAuth();
  
  useEffect(() => {
    if (user?.company === 'FDS') {
      document.body.classList.add('fds-theme-global');
    } else {
      document.body.classList.remove('fds-theme-global');
    }
  }, [user]);

  return (
    <Router>
      <MailComposeProvider>
      <Toaster position="top-right" toastOptions={{ duration: 3500 }} />
      {isAuthenticated && <LiveCallModal />}
      <DocumentExpiryNotifier />
      <GlobalReminderNotifier />
      <GlobalFollowUpNotifier />
      {isAuthenticated && <ChatPopupHost />}
      <Suspense fallback={<div role="status" aria-label="Loading page" className="min-h-screen bg-gray-50" />}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/verify-receipt/:token" element={<ReceiptVerifyPage />} />
        <Route path="/verify/receipt/:token" element={<ReceiptVerifyPage />} />
        <Route path="/" element={<ProtectedRoute><DashboardOverview /></ProtectedRoute>} />
        <Route path="/feeds" element={<ProtectedRoute><FeedsPage /></ProtectedRoute>} />

        <Route path="/leads" element={<PermissionRoute resources={['leads']} permissions={['staff_analysis:admin']}><LeadsPage /></PermissionRoute>} />
        <Route path="/leads/:leadId" element={<PermissionRoute resources={['leads']} permissions={['staff_analysis:admin']}><LeadsPage /></PermissionRoute>} />
        <Route path="/leads/edit/:id" element={<PermissionRoute resources={['leads']} permissions={['staff_analysis:admin']}><EditLeadPage /></PermissionRoute>} />
        <Route path="/addnewlead" element={<PermissionRoute resources={['leads']} permissions={['staff_analysis:admin']}><AddLeadPage /></PermissionRoute>} />
        <Route path="/leads/view/:id" element={<PermissionRoute resources={['leads']} permissions={['staff_analysis:admin']}><LeadDetailPage /></PermissionRoute>} />
        <Route path="/followups" element={<PermissionRoute resources={['leads']} permissions={['staff_analysis:admin']}><AllFollowUpsPage /></PermissionRoute>} />
        <Route path="/leads/command-centre" element={<PermissionRoute permissions={['staff_analysis:admin', 'leads:read_any', 'leads:read_tenant']} resources={['leads']}><LeadCommandCentre /></PermissionRoute>} />


        <Route path="/staff" element={<PermissionRoute resources={['staff']}><StaffPage /></PermissionRoute>} />
        <Route path="/staff/view/:id" element={<PermissionRoute resources={['staff']}><StaffDetailsPage /></PermissionRoute>} />
        <Route path="/staff/create" element={<PermissionRoute permissions={['staff:edit_any', 'staff:edit_tenant']}><AddStaffPage /></PermissionRoute>} />
        <Route path="/staff/edit/:id" element={<PermissionRoute permissions={['staff:edit_any', 'staff:edit_tenant']}><EditStaffPage /></PermissionRoute>} />

        <Route path="/staff/tasks" element={<PermissionRoute resources={['tasks']}><TasksPage /></PermissionRoute>} />
        <Route path="/mytasks" element={<PermissionRoute resources={['tasks']}><TasksPage isMyTasks={true} /></PermissionRoute>} />
        <Route path="/reminders" element={<PermissionRoute permissions={['processing:reminders_admin', 'processing:reminders_users']}><RemindersPage /></PermissionRoute>} />
        <Route path="/processing/weekly-tasks" element={<PermissionRoute permissions={[CONTENT_MANAGE, CONTENT_MEMBER]}><ContentTasksPage /></PermissionRoute>} />
        <Route path="/tasks/new" element={<PermissionRoute resources={['tasks']}><TaskFormPage /></PermissionRoute>} />
        <Route path="/tasks/:id" element={<PermissionRoute resources={['tasks']}><TaskViewPage /></PermissionRoute>} />
        <Route path="/tasks/edit/:id" element={<PermissionRoute resources={['tasks']}><TaskFormPage /></PermissionRoute>} />

        <Route path="/daily/reports" element={<PermissionRoute resources={['reports']} permissions={['reports:read_all', 'reports:documentation', 'reports:kochi', 'reports:sales_all', 'reports:approval-kochi', 'reports:approval-kottayam']} roles={['ADM_MANAGER', 'ADM_COUNSELLOR', 'FLAG_COORDINATOR']}><ReportsPage /></PermissionRoute>} />
        <Route path="/admin/reports/settings" element={<PermissionRoute resources={['reports']} permissions={['report_settings:manage']} roles={['ADM_MANAGER']}><ReportTimingSettingsPage /></PermissionRoute>} />
        <Route path="/reports/view/:id" element={<ProtectedRoute><ReportViewPage /></ProtectedRoute>} />
        <Route path="/myreports/" element={<ProtectedRoute><MyReportsPage /></ProtectedRoute>} />

        <Route path="/processing-students" element={<PermissionRoute resources={['processing_students']}><ProcessingStudentsPage /></PermissionRoute>} />
        <Route path="/processing-students/:id/mail" element={<PermissionRoute resources={['processing_students']}><StudentMailPage /></PermissionRoute>} />
        <Route path="/assigned-program-students" element={<PermissionRoute permissions={['processing:prog_stud_manage', 'processing:prog_stud_assigned']}><AssignedProgramsStudentsPage /></PermissionRoute>} />
        <Route path="/mail-center" element={<PermissionRoute permissions={['mail:manage', 'mail:use']}><MailControlCenter /></PermissionRoute>} />
        <Route path="/mail-settings" element={<PermissionRoute permissions={['mail:manage', 'mail:use']}><MailSettingsPage /></PermissionRoute>} />
        <Route path="/gmail-callback" element={<ProtectedRoute><GmailCallbackPage /></ProtectedRoute>} />
        
        <Route path="/hr/documents" element={<PermissionRoute permissions={['license:admin']}><DocumentDetailsPage /></PermissionRoute>} />
        <Route path="/hr/attendance" element={<PermissionRoute resources={['staff']}><AttendanceDocumentsPage /></PermissionRoute>} />
        <Route path="/hr/penalties" element={<PermissionRoute resources={['penalties']}><PenaltyManagementPage /></PermissionRoute>} />
          <Route path="/hr/penalty-library" element={<PermissionRoute resources={['penalties']}><PenaltyLibraryPage /></PermissionRoute>} />
        <Route path="/candidates" element={<PermissionRoute resources={['candidates']}><CandidatesRoute><CandidatesPage /></CandidatesRoute></PermissionRoute>} />
        <Route path="/candidates/new" element={<PermissionRoute resources={['candidates']}><CandidatesRoute><CandidateFormPage /></CandidatesRoute></PermissionRoute>} />
        <Route path="/candidates/edit/:id" element={<PermissionRoute resources={['candidates']}><CandidatesRoute><CandidateFormPage /></CandidatesRoute></PermissionRoute>} />
        <Route path="/candidates/:id" element={<PermissionRoute resources={['candidates']}><CandidatesRoute><CandidateDetailPage /></CandidatesRoute></PermissionRoute>} />
        <Route path="/candidates/openings" element={<PermissionRoute resources={['candidates']}><CandidateOpeningsPage /></PermissionRoute>} />
        {/* Any signed-in person may open this; the server answers 403 to those without a right to interview, read or edit candidates. */}
        <Route path="/candidates/my-interviews" element={<ProtectedRoute><MyInterviewsPage /></ProtectedRoute>} />
        <Route path="/chat" element={<ProtectedRoute><ChatPage /></ProtectedRoute>} />
        
        <Route path="/call-analytics" element={<PermissionRoute resources={['voxbay']}><CallAnalyticsPage /></PermissionRoute>} />
        <Route path="/hr/assets" element={<PermissionRoute resources={['assets']}><AssetManagementPage /></PermissionRoute>} />
        <Route path="/fees" element={<PermissionRoute resources={['fees']} permissions={['flag:fees', 'flag:admin']}><FeesManagementPage /></PermissionRoute>} />
        <Route path="/receipts" element={<PermissionRoute permissions={['fees:accounts', 'fees:view', 'fees:manage', 'fees:flag', 'fees:fds', 'fees:lp']}><ReceiptsMasterPage /></PermissionRoute>} />
        <Route path="/accounts/global-fees" element={<PermissionRoute permissions={['fees:accounts']}><GlobalFeesPage /></PermissionRoute>} />
        <Route path="/fees/accounts" element={<Navigate to="/accounts/global-fees" replace />} />
        <Route path="/roles" element={<PermissionRoute permissions={['staff:edit_any', 'staff:edit_tenant']}><RoleManagementPage /></PermissionRoute>} />
        <Route path="/handover" element={<PermissionRoute permissions={['handover:view_own', 'handover:view_all', 'handover:manage']}><HandoverPage /></PermissionRoute>} />
        {/* The backend scopes case access (a named successor needs no handover permission) and 404s otherwise. */}
        <Route path="/handover/cases/:caseId" element={<ProtectedRoute><HandoverCasePage /></ProtectedRoute>} />
        <Route path="/credentials" element={<PermissionRoute resources={['credentials']}><CredentialsVault /></PermissionRoute>} />
        <Route path="/programs" element={<PermissionRoute permissions={['programs:view', 'programs:manage']}><ProgramsPage /></PermissionRoute>} />
        <Route path="/voxbay-ai" element={<PermissionRoute permissions={['voxbay_ai:admin', 'voxbay_ai:read_own']}><VoxbayAIPage /></PermissionRoute>} />
        <Route path="/staff-analysis/report" element={<PermissionRoute permissions={['staff_analysis:admin', 'staff_analysis:kochi', 'staff_analysis:kottayam']} resources={['leads']}><StaffAnalysisReportPage /></PermissionRoute>} />
        <Route path="/staff-analysis" element={<PermissionRoute permissions={['staff_analysis:admin', 'staff_analysis:kochi', 'staff_analysis:kottayam']} resources={['leads']}><StaffAnalysisPage /></PermissionRoute>} />

        {/* ── FDS: FILMAATIC Dance Studio ── */}
        <Route path="/fds" element={<PermissionRoute permissions={['fds:admin','fds:admin_own','fds:view','fds_fees:view','fds:management']}><FdsDashboard /></PermissionRoute>} />
        <Route path="/fds/my-tasks" element={<PermissionRoute permissions={['fds:admin_own','fds:admin','fds:management']}><FdsWeeklyChecklistPage /></PermissionRoute>} />
        <Route path="/fds/manage-tasks" element={<PermissionRoute permissions={['fds:management']}><FdsTaskManagementPage /></PermissionRoute>} />
        <Route path="/fds/enquiries" element={<PermissionRoute permissions={['fds:admin','fds:admin_own','fds:view','fds:management']}><FdsEnquiryPage /></PermissionRoute>} />
        <Route path="/fds/trials" element={<PermissionRoute permissions={['fds:admin','fds:admin_own','fds:view','fds:management']}><FdsTrialPage /></PermissionRoute>} />
        <Route path="/fds/students" element={<PermissionRoute permissions={['fds:admin','fds:admin_own','fds:view','fds:management']}><FdsStudentRegistryPage /></PermissionRoute>} />
        <Route path="/fds/batches" element={<PermissionRoute permissions={['fds:admin','fds:admin_own','fds:view','fds:management']}><FdsBatchManagementPage /></PermissionRoute>} />
        <Route path="/fds/attendance" element={<PermissionRoute permissions={['fds:admin','fds:admin_own','fds:view','fds:management']}><FdsAttendancePage /></PermissionRoute>} />
        <Route path="/fds/fees" element={<PermissionRoute permissions={['fds:admin','fds:admin_own','fds:view','fds_fees:view','fds:management']}><FdsFeesPage /></PermissionRoute>} />
        <Route path="/fds/fee-policies" element={<PermissionRoute permissions={['fds:admin','fds:admin_own','fds:view','fds_fees:view','fds:management']}><FdsFeePoliciesPage /></PermissionRoute>} />
        <Route path="/fds/weddings" element={<PermissionRoute permissions={['fds:admin','fds:admin_own','fds:view','fds:management']}><FdsWeddingGroupsPage /></PermissionRoute>} />
        <Route path="/fds/analysis" element={<PermissionRoute permissions={['fds:management']}><FdsAnalysisPage /></PermissionRoute>} />

        {/* ── FLAG: German Language Training ── */}
        <Route path="/flag" element={<PermissionRoute permissions={['flag:admin','flag:trainer','flag:view','flag:fees']}><FlagDashboard /></PermissionRoute>} />
        <Route path="/flag/batches" element={<PermissionRoute permissions={['flag:admin','flag:trainer','flag:view']}><FlagBatchesPage /></PermissionRoute>} />
        <Route path="/flag/batches/new" element={<PermissionRoute permissions={['flag:admin','flag:trainer']}><FlagBatchFormPage /></PermissionRoute>} />
        <Route path="/flag/batches/:id/edit" element={<PermissionRoute permissions={['flag:admin','flag:trainer']}><FlagBatchFormPage /></PermissionRoute>} />
        <Route path="/flag/batches/:id" element={<PermissionRoute permissions={['flag:admin','flag:trainer','flag:view']}><FlagBatchDetailPage /></PermissionRoute>} />
        <Route path="/flag/students" element={<PermissionRoute permissions={['flag:admin','flag:trainer','flag:view']}><FlagStudentsPage /></PermissionRoute>} />
        <Route path="/flag/students/new" element={<PermissionRoute permissions={['flag:admin']}><FlagStudentFormPage /></PermissionRoute>} />
        <Route path="/flag/students/:id/edit" element={<PermissionRoute permissions={['flag:admin','flag:trainer']}><FlagStudentFormPage /></PermissionRoute>} />
        <Route path="/flag/students/:id" element={<PermissionRoute permissions={['flag:admin','flag:trainer','flag:view']}><FlagStudentProfilePage /></PermissionRoute>} />
        <Route path="/flag/attendance" element={<PermissionRoute permissions={['flag:admin','flag:trainer']}><FlagAttendancePage /></PermissionRoute>} />
        <Route path="/flag/settings" element={<PermissionRoute permissions={['flag:admin']}><FlagSettingsPage /></PermissionRoute>} />

        <Route path="*" element={<div>404 Not Found</div>} />
      </Routes>
      </Suspense>
      </MailComposeProvider>
    </Router>
  );
}
