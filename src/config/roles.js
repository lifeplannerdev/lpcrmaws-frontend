import {
  Users,
  UserCheck,
  ListTodo,
  FileText,
  GraduationCap,
  CalendarCheck,
  ShieldAlert,
  FolderClock,
  PhoneCall,
  CalendarClock,
  Monitor,
  IndianRupee,
  Key,
  Settings,
  BookOpen,
  Sparkles,
  Music,
  Star,
  Heart,
  BarChart2,
  Building2,
  Layers,
  Receipt,
  FileSpreadsheet,
  ArrowRightLeft,
  PenLine
} from "lucide-react";
import { PIPELINE_PERMISSIONS } from "../Components/candidates/access";

export const masterNavigation = [
  { id: "overview", label: "Overview", icon: FileText, path: "/", category: "overview", description: "Executive overview & quick stats" },
  
  // ── Sales & Telephony ──
  { id: "leads", label: "Leads", icon: Users, path: "/leads", requiredResource: "leads", allowWithPermission: "staff_analysis:admin", category: "sales", description: "Leads pipeline, follow-ups & status" },
  { id: "commandCentre", label: "Lead Command Centre", icon: Layers, path: "/leads/command-centre", requiredPermissions: ["staff_analysis:admin", "leads:read_any", "leads:read_tenant"], category: "sales", description: "Manage & transfer all leads across active & inactive staff" },
  { id: "call", label: "Voxbay", icon: PhoneCall, path: "/call-analytics", requiredResource: "voxbay", category: "sales", description: "Call records, agent analytics & logs" },
  { id: "voxbay_ai", label: "Voxbay AI", icon: PhoneCall, path: "/voxbay-ai", requiredPermissions: ["voxbay_ai:admin", "voxbay_ai:read_own"], category: "sales", description: "AI call summaries & sentiment analysis" },
  { id: "staffAnalysisReport", label: "Report Generator", icon: BarChart2, path: "/staff-analysis/report", requiredPermissions: ["staff_analysis:admin", "staff_analysis:kochi", "staff_analysis:kottayam"], category: "sales", description: "Generate performance reports with PDF export" },

  // ── Academics & Students ──
  { id: "registry", label: "Student Registry", icon: GraduationCap, path: "/registry", requiredPermissions: ["students:registry_manage"], category: "academics", description: "Master student database & records" },
  { id: "academicBatches", label: "Academic Batches", icon: GraduationCap, path: "/academic-batches", requiredPermissions: ["students:batch_manage"], category: "academics", description: "Batch scheduling & trainer allocations" },
  { id: "processingStudents", label: "Processing Students", icon: GraduationCap, path: "/processing-students", requiredResource: "processing_students", category: "academics", description: "Admissions & processing workflow" },
  { id: "assignedProgramStudents", label: "Assigned Programs & Students", icon: FileSpreadsheet, path: "/assigned-program-students", requiredPermissions: ["processing:prog_stud_manage", "processing:prog_stud_assigned"], category: "academics", description: "Assigned programs & assigned students database tracker" },
  { id: "mailCenter", label: "Mail Center", icon: FileText, path: "/mail-center", requiredPermissions: ["mail:manage", "mail:use"], category: "academics", description: "Role-scoped mailboxes, inbox, sent & templates" },
  { id: "mailSettings", label: "Mail Settings", icon: Settings, path: "/mail-settings", requiredPermissions: ["mail:manage", "mail:use"], category: "admin", description: "Role mail pairing, webmail aliases & access matrix" },
  { id: "myStudents",        label: "My Students",        icon: GraduationCap, path: "/my-students",         requiredPermissions: ["attendance:mark"], category: "academics", description: "Trainer assigned students roster" },
  { id: "markAttendance",    label: "Mark Attendance",    icon: CalendarCheck, path: "/attendance/mark",    requiredPermissions: ["attendance:mark"], category: "academics", description: "Daily student roll-call" },
  { id: "attendanceReports", label: "Attendance Reports", icon: CalendarCheck, path: "/attendance/reports",  requiredPermissions: ["attendance:mark", "attendance:approvals"], category: "academics", description: "Student attendance statistics" },
  { id: "programs", label: "Programs", icon: BookOpen, path: "/programs", requiredResource: "programs", category: "academics", description: "Academic programs & courses" },

  // ── HR & Operations ──
  { id: "staff", label: "Staff", icon: UserCheck, path: "/staff", requiredResource: "staff", category: "hr", description: "Team directory, profiles & credentials" },
  { id: "candidates", label: "Candidates", icon: Users, path: "/candidates", requiredPermissions: [...PIPELINE_PERMISSIONS, "candidates:manage_openings"], category: "hr", description: "Job applicants & hiring pipeline" },
  { id: "myInterviews", label: "My Interviews", icon: CalendarClock, path: "/candidates/my-interviews", requiredPermissions: ["candidates:interview"], category: "hr", description: "Candidates you interview & your feedback" },
  { id: "attendanceDocs", label: "Attendance Docs", icon: FolderClock, path: "/hr/attendance", requiredResource: "staff", category: "hr", description: "Staff monthly attendance & leave docs" },
  { id: "penalties", label: "Penalties", icon: ShieldAlert, path: "/hr/penalties", requiredResource: "penalties", category: "hr", description: "Staff disciplinary records & penalties" },
    { id: "penaltyLibrary", label: "Penalty Library", icon: ShieldAlert, path: "/hr/penalty-library", requiredResource: "penalties", category: "hr", description: "Manage penalty types and default amounts" },
  { id: "assets", label: "Assets", icon: Monitor, path: "/hr/assets", requiredResource: "assets", category: "hr", description: "Company equipment, devices & resources" },
  { id: "documents", label: "Document Registry", icon: FileText, path: "/hr/documents", requiredPermissions: ["license:admin"], category: "hr", description: "Company licenses, documents & expiries" },
  { id: "handover", label: "Handover", icon: ArrowRightLeft, path: "/handover", requiredPermissions: ["handover:view_own", "handover:view_all", "handover:manage"], category: "hr", description: "Employee responsibilities register & handover cases" },

  // ── Tasks & Collaboration ──
  { id: "myTasks", label: "My Tasks", icon: ListTodo, path: "/mytasks", requiredResource: "tasks", requiredSpecificPermission: "tasks:read_own", category: "tasks", description: "Personal assignments & to-dos" },
  { id: "allTasks", label: "Tasks", icon: ListTodo, path: "/staff/tasks", requiredResource: "tasks", requiredPermissions: ["tasks:read_all", "tasks:kochi", "tasks:kottayam", "tasks:documentation"], category: "tasks", description: "Company-wide task board" },
  { id: "processingWeeklyTasks", label: "Processing Weekly Tasks", icon: PenLine, path: "/processing/weekly-tasks", requiredPermissions: ["processing:weekly_tasks_admin", "processing:weekly_tasks_member"], category: "tasks", description: "Content research & writing for the Processing Team" },
  { id: "reminders", label: "Reminders", icon: CalendarClock, path: "/reminders", requiredPermissions: ["processing:reminders_admin", "processing:reminders_users"], category: "tasks", description: "Employee checklist & reminder workflow" },
  { id: "feeds", label: "Feeds", icon: UserCheck, path: "/feeds", category: "tasks", description: "Internal company feed & updates" },

  // ── Reports & Analytics ──
  { id: "reports", label: "Staff Reports", icon: FileText, path: "/daily/reports", requiredResource: "reports", requiredPermissions: ["reports:read_all", "reports:documentation", "reports:kochi", "reports:sales_all", "reports:approval-kochi", "reports:approval-kottayam"], requiredRoles: ['ADM_MANAGER', 'ADM_COUNSELLOR', 'FLAG_COORDINATOR'], category: "reports", description: "Daily multi-department staff submissions" },
  { id: "myReports", label: "My Reports", icon: FileText, path: "/myreports", category: "reports", description: "Your daily submitted work reports" },
  { id: "staffAnalysis", label: "Staff Analysis", icon: BarChart2, path: "/staff-analysis", requiredPermissions: ["staff_analysis:admin", "staff_analysis:kochi", "staff_analysis:kottayam"], category: "reports", description: "Staff performance & conversion metrics" },
  { id: "reportSettings", label: "Report Settings", icon: Settings, path: "/admin/reports/settings", requiredResource: "report_settings", requiredSpecificPermission: "report_settings:manage", requiredRoles: ['ADM_MANAGER'], category: "reports", description: "Report schedules & submission windows" },

  // ── FDS: FILMAATIC Dance Studio ──
  { id: "fds",           label: "FDS • Studio",     icon: Sparkles,      path: "/fds",          requiredPermissions: ["fds:admin","fds:admin_own","fds:view","fds_fees:view","fds:management"],  group: "fds", category: "divisions", description: "Dance studio overview & KPIs" },
  { id: "fdsTasks",      label: "My Checklist",     icon: ListTodo,      path: "/fds/my-tasks", requiredPermissions: ["fds:admin_own","fds:admin","fds:management"], group: "fds", category: "divisions", description: "Weekly task checklist" },
  { id: "fdsManageTasks",label: "Manage Tasks",     icon: Settings,      path: "/fds/manage-tasks", requiredPermissions: ["fds:management"], group: "fds", category: "divisions", description: "Review and manage weekly tasks" },
  { id: "fdsEnquiry",    label: "FDS Enquiries",    icon: Users,         path: "/fds/enquiries", requiredPermissions: ["fds:admin","fds:admin_own","fds:view","fds:management"],                group: "fds", category: "divisions", description: "Studio leads & walk-in enquiries" },
  { id: "fdsTrial",      label: "FDS Trials",       icon: Star,          path: "/fds/trials",    requiredPermissions: ["fds:admin","fds:admin_own","fds:view","fds:management"],                group: "fds", category: "divisions", description: "Trial dance sessions & bookings" },
  { id: "fdsStudents",   label: "FDS Students",     icon: GraduationCap, path: "/fds/students",  requiredPermissions: ["fds:admin","fds:admin_own","fds:view","fds:management"],                group: "fds", category: "divisions", description: "Active dance students directory" },
  { id: "fdsBatches",    label: "FDS Batches",      icon: Music,         path: "/fds/batches",   requiredPermissions: ["fds:admin","fds:admin_own","fds:view","fds:management"],                group: "fds", category: "divisions", description: "Dance styles, schedules & batches" },
  { id: "fdsAttendance", label: "FDS Attendance",   icon: CalendarCheck, path: "/fds/attendance",requiredPermissions: ["fds:admin","fds:admin_own","fds:view","fds:management"],                group: "fds", category: "divisions", description: "Student class attendance" },
  { id: "fdsFees",       label: "FDS Fees",         icon: IndianRupee,   path: "/fds/fees",      requiredPermissions: ["fds:admin","fds:admin_own","fds:view","fds_fees:view","fds:management"],group: "fds", category: "divisions", description: "Studio fee payments & dues" },
  { id: "fdsFeePolicies",label: "FDS Fee Policies", icon: Settings,      path: "/fds/fee-policies",requiredPermissions: ["fds:admin","fds:admin_own","fds:view","fds_fees:view","fds:management"],group: "fds", category: "divisions", description: "Pricing plans & payment policies" },
  { id: "fdsWeddings",   label: "FDS Weddings 💍",  icon: Heart,         path: "/fds/weddings",  requiredPermissions: ["fds:admin","fds:admin_own","fds:view","fds:management"],                group: "fds", category: "divisions", description: "Wedding choreography packages" },
  { id: "fdsAnalysis",  label: "FDS Analysis",     icon: BarChart2,     path: "/fds/analysis",  requiredPermissions: ["fds:management"],                         group: "fds", category: "divisions", description: "Management read-only cross-branch analytics" },

  // ── FLAG: German Language Training ──
  { id: "flag",          label: "FLAG Dashboard",   icon: FileText,      path: "/flag",          requiredPermissions: ["flag:admin","flag:trainer","flag:view","flag:fees"],  group: "flag", category: "divisions", description: "German academy overview & metrics" },
  { id: "flagBatches",   label: "FLAG Batches",     icon: BookOpen,      path: "/flag/batches",  requiredPermissions: ["flag:admin","flag:trainer","flag:view"],                group: "flag", category: "divisions", description: "Language levels (A1, A2, B1, B2)" },
  { id: "flagStudents",  label: "FLAG Students",    icon: Users,         path: "/flag/students", requiredPermissions: ["flag:admin","flag:trainer","flag:view"],                group: "flag", category: "divisions", description: "Enrolled language students" },
  { id: "flagAttendance",label: "FLAG Attendance",  icon: CalendarCheck, path: "/flag/attendance",requiredPermissions: ["flag:admin","flag:trainer"],                          group: "flag", category: "divisions", description: "Class session attendance" },
  { id: "flagFees",      label: "FLAG Fees",        icon: IndianRupee,   path: "/fees",          requiredPermissions: ["flag:admin","flag:fees"], allowWithResource: "fees",   group: "flag", category: "divisions", description: "Fee collections, receipts & balances" },
  { id: "flagSettings",  label: "FLAG Settings",    icon: Settings,      path: "/flag/settings", requiredPermissions: ["flag:admin"],                                         group: "flag", category: "divisions", description: "Academy parameters & configuration" },

  // ── Multi-Company Receipts & Invoices ──
  { id: "receiptsMaster", label: "Receipts & Invoices", icon: Receipt, path: "/receipts", requiredPermissions: ["fees:accounts", "fees:view", "fees:manage", "fees:flag", "fees:fds", "fees:lp"], category: "divisions", description: "Centralized multi-company digital receipts & invoices" },
  { id: "globalFees", label: "Global Fees", title: "Global Fees", icon: Receipt, path: "/accounts/global-fees", requiredPermissions: ["fees:accounts"], category: "accounts", description: "Centralized multi-company fee records, ledgers & receipt studio" },

  // ── System & Administration ──
  { id: "roles", label: "Role Management", icon: ShieldAlert, path: "/roles", requiredResource: "staff", requiredPermissions: ["staff:edit_any", "staff:edit_tenant"], category: "admin", description: "RBAC roles & permission matrix" },
  { id: "credentials", label: "Credentials Vault", icon: Key, path: "/credentials", requiredResource: "credentials", category: "admin", description: "Secure system credentials & tokens" },
];

export const CATEGORIES = [
  { id: "sales", label: "Sales", icon: Users, description: "Leads, calling analytics & pipelines" },
  { id: "academics", label: "Academics", icon: GraduationCap, description: "Students, batches & attendance" },
  { id: "accounts", label: "Accounts", icon: Receipt, description: "Multi-company fee records, ledgers & receipts" },
  { id: "hr", label: "HR & Ops", icon: UserCheck, description: "Staff roster, recruitment & assets" },
  { id: "tasks", label: "Tasks", icon: ListTodo, description: "Personal & team task management" },
  { id: "reports", label: "Reports", icon: BarChart2, description: "Staff reports & performance analytics" },
  { id: "divisions", label: "Divisions", icon: Sparkles, description: "Specialized portals (FDS & FLAG)" },
  { id: "admin", label: "Admin", icon: Settings, description: "System roles, vault & settings" },
];

export const getFilteredMenu = (hasAnyPermission, hasPermission, user) => {
  if (typeof hasAnyPermission !== 'function') return [];
  return masterNavigation.filter((item) => {
    let allowed = true;
    
    // If allowWithResource is provided and matched, grant access
    if (item.allowWithResource && hasAnyPermission(item.allowWithResource)) {
      return true;
    }

    // If allowWithPermission is provided and matched, grant access
    if (item.allowWithPermission && typeof hasPermission === 'function' && hasPermission(item.allowWithPermission)) {
      return true;
    }

    // Default to true, and we verify if there's any restriction
    if (item.requiredResource && !hasAnyPermission(item.requiredResource)) allowed = false;
    
    if (allowed && item.requiredSpecificPermission && typeof hasPermission === 'function') {
      if (!hasPermission(item.requiredSpecificPermission)) allowed = false;
    }
    
    if (allowed && item.requiredPermissions && typeof hasPermission === 'function') {
      if (!item.requiredPermissions.some(perm => hasPermission(perm))) allowed = false;
    }
    
    // If the item provides an alternative way to grant access via roles, override previous denials
    if (item.requiredRoles && user && user.role_names) {
       const hasRole = item.requiredRoles.some(role => user.role_names.includes(role));
       if (hasRole) allowed = true;
    }
    
    return allowed;
  });
};

/**
 * Returns structured categorized navigation based on permitted items and user context
 */
export const getCategorizedMenu = (allowedItems, user) => {
  const isFds = user?.company === 'FDS';
  const overviewItem = allowedItems.find(item => item.id === 'overview' || item.category === 'overview');

  const categories = CATEGORIES.map(cat => {
    let catLabel = cat.label;
    if (cat.id === 'divisions' && isFds) {
      catLabel = 'FDS Studio';
    }

    const items = allowedItems.filter(item => {
      if (item.category === cat.id) return true;
      if (cat.id === 'divisions' && (item.group === 'fds' || item.group === 'flag')) return true;
      return false;
    });

    return {
      ...cat,
      label: catLabel,
      items
    };
  }).filter(cat => cat.items.length > 0);

  return {
    overviewItem,
    categories,
    allAllowedItems: allowedItems
  };
};

// Fallback for legacy imports until fully removed
export const getMenuForRole = () => {
  console.warn("getMenuForRole is deprecated. Use getMenuForPermissions instead.");
  return [];
};
