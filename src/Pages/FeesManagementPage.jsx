import { useEffect, useMemo, useState } from 'react';
import Navbar from '../Components/layouts/Navbar';
import FeesAnalyticsWorkspace from './FeesAnalyticsWorkspace';
import FeesGridWorkspace from './FeesGridWorkspace';
import ReceiptsWorkspace from '../Components/fees/ReceiptsWorkspace';
import ReceiptStudioModal from '../Components/fees/ReceiptStudioModal';
import { useAuth } from '../context/AuthContext';
import { usePermissions } from '../context/PermissionsContext';
import { serverMessage } from '../utils/serverMessage';
import { TrendingUp, RefreshCw, Plus, Receipt, AlertTriangle, Repeat, IndianRupee, Download, CheckCircle, Edit2, Trash2, ShieldCheck, FileCheck2, Sparkles, ExternalLink } from 'lucide-react';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const currency = (value) => {
  const num = Number(value || 0);
  return `₹${num.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
};

const emptyPayment = {
  amount: '',
  installment: '',
  payment_method: 'CASH',
  payment_date: new Date().toISOString().slice(0, 16),
  reference: '',
  notes: '',
};

const emptyRestructure = {
  plan_type: 'INSTALLMENT',
  total_due: '',
  registration_amount: '',
  due_day: 10,
  notes: '',
  next_due_date: '',
  template_id: '',
};

export default function FeesManagementPage() {
  const { accessToken, refreshAccessToken, user } = useAuth();
  const { hasPermission, hasAnyPermission } = usePermissions();
  const [templates, setTemplates] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [students, setStudents] = useState([]);
  const [summaryData, setSummaryData] = useState([]);
  const [pendingAttendances, setPendingAttendances] = useState([]);
  const [pendingStudents, setPendingStudents] = useState([]);
  const [selectedAccountId, setSelectedAccountId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const [feePolicy, setFeePolicy] = useState({ block_without_fee_account: false, pending_if_overdue: false });
  const [search, setSearch] = useState('');
  const [paymentForm, setPaymentForm] = useState(emptyPayment);
  const [restructureForm, setRestructureForm] = useState(emptyRestructure);
  const [createForm, setCreateForm] = useState({
    student: '',
    template: '',
    plan_code: '',
    plan_name: '',
    plan_type: 'CUSTOM',
    total_due: '',
    registration_amount: '',
    due_day: 10,
    notes: '',
    source_label: 'manual',
    company: 'FLAG',
  });
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('recordPayment');
  const [mainTab, setMainTab] = useState('accounts');
  const [workspace, setWorkspace] = useState('accounting');
  const [editingTemplateId, setEditingTemplateId] = useState(null);
  const [newTemplateForm, setNewTemplateForm] = useState({
    company: user?.company || 'FLAG',
    code: '',
    name: '',
    plan_type: 'PACKAGE',
    course_label: '',
    total_amount: '',
    registration_amount: '',
    installment_amount: '',
    installment_count: '',
    monthly_amount: '',
    duration_months: '',
    due_day: 10,
    start_date: '',
    first_installment_date: '',
    notes: '',
  });
  const [editingEntity, setEditingEntity] = useState(null);
  const [receiptStudioState, setReceiptStudioState] = useState({
    isOpen: false,
    initialReceipt: null,
    initialPayment: null,
    initialAccount: null,
    initialStudent: null,
    autoDownloadOnLoad: false,
  });

  const canManageFees = hasPermission('fees:manage') || hasPermission('flag:fees') || hasPermission('flag:admin');
  const canRestructureFees = hasPermission('fees:restructure') || canManageFees;
  // The server takes payments only from these two; flag:fees and flag:admin are refused.
  const canRecordPayment = hasPermission('fees:manage') || hasPermission('fees:partial_payment');
  const canViewFees = hasAnyPermission('fees') || hasPermission('flag:fees') || hasPermission('flag:admin');
  const canViewAnalytics = hasPermission('fees:analytics') || hasPermission('fees:manage') || hasPermission('flag:admin');

  const shownTab = activeTab === 'recordPayment' && !canRecordPayment ? 'installments' : activeTab;

  const selectedAccount = useMemo(
    () => accounts.find((account) => account.id === selectedAccountId) || null,
    [accounts, selectedAccountId]
  );

  const applyTemplateToFeeForm = (template, setter) => {
    setter((prev) => {
      if (!template) {
        return {
          ...prev,
          template: '',
          plan_code: '',
          plan_name: '',
          plan_type: 'CUSTOM',
          total_due: '',
          registration_amount: '',
          due_day: 10,
        };
      }

      return {
        ...prev,
        template: String(template.id),
        plan_code: template.code || '',
        plan_name: template.name || '',
        plan_type: template.plan_type || 'CUSTOM',
        total_due: template.total_amount ? String(template.total_amount) : prev.total_due,
        registration_amount: template.registration_amount ? String(template.registration_amount) : prev.registration_amount,
        due_day: template.due_day || 10,
      };
    });
  };

  const selectedCreateTemplate = useMemo(
    () => templates.find((template) => String(template.id) === String(createForm.template)) || null,
    [templates, createForm.template]
  );

  const selectedRestructureTemplate = useMemo(
    () => templates.find((template) => String(template.id) === String(restructureForm.template_id)) || null,
    [templates, restructureForm.template_id]
  );

  const getToken = async () => accessToken || await refreshAccessToken();

  const fetchData = async () => {
    try {
      setLoading(true);
      const token = await getToken();
      if (!token) return;

      const companyParam = 'company=FLAG';

      const [templatesRes, accountsRes, studentsRes, summaryRes, pendingRes, policyRes, pendingStudentsRes] = await Promise.all([
        fetch(`${API_BASE_URL}/fees/catalog/?${companyParam}`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API_BASE_URL}/fees/accounts/?${companyParam}${search ? `&search=${encodeURIComponent(search)}` : ''}`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API_BASE_URL}/fees/students/?${companyParam}`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API_BASE_URL}/fees/summary/?${companyParam}`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API_BASE_URL}/students/attendance-records/?status=pending`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API_BASE_URL}/fees/policy/`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API_BASE_URL}/fees/students/?pending_only=true`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);

      const templatesData = templatesRes.ok ? await templatesRes.json().catch(() => []) : [];
      const accountsData = accountsRes.ok ? await accountsRes.json().catch(() => []) : [];
      const studentsData = studentsRes.ok ? await studentsRes.json().catch(() => []) : [];
      const summaryJson = summaryRes.ok ? await summaryRes.json().catch(() => []) : [];
      const pendingData = pendingRes.ok ? await pendingRes.json().catch(() => []) : [];
      const policyData = policyRes && policyRes.ok ? await policyRes.json().catch(() => ({})) : {};
      const pendingStudentsData = pendingStudentsRes.ok ? await pendingStudentsRes.json().catch(() => []) : [];

      setTemplates(templatesData.results !== undefined ? templatesData.results : (Array.isArray(templatesData) ? templatesData : []));
      setAccounts(accountsData.results !== undefined ? accountsData.results : (Array.isArray(accountsData) ? accountsData : []));
      setStudents(studentsData.results !== undefined ? studentsData.results : (Array.isArray(studentsData) ? studentsData : []));
      setSummaryData(summaryJson.results !== undefined ? summaryJson.results : (Array.isArray(summaryJson) ? summaryJson : []));
      setPendingAttendances(pendingData.results !== undefined ? pendingData.results : (Array.isArray(pendingData) ? pendingData : []));
      setPendingStudents(pendingStudentsData.results !== undefined ? pendingStudentsData.results : (Array.isArray(pendingStudentsData) ? pendingStudentsData : []));
      if(policyData.company) setFeePolicy(policyData);
      if (!selectedAccountId && Array.isArray(accountsData) && accountsData.length > 0) {
        setSelectedAccountId(accountsData[0].id);
      }
    } catch (err) {
      console.error('Failed to fetch fees data', err);
      setMessage({ type: 'error', text: 'Failed to load fees data.' });
    } finally {
      setLoading(false);
    }
  };

  const dashboardStats = useMemo(() => {
    return summaryData.reduce(
      (acc, curr) => {
        acc.totalDue += Number(curr.total_due || 0);
        acc.totalPaid += Number(curr.total_paid || 0);
        const isExited = curr.status === 'EXITED' || curr.student_status === 'exited';
        if (!isExited) {
          acc.balanceDue += Number(curr.balance_due || 0);
          acc.overdueAmount += Number(curr.overdue_amount || 0);
        }
        return acc;
      },
      { totalDue: 0, totalPaid: 0, balanceDue: 0, overdueAmount: 0 }
    );
  }, [summaryData]);

  useEffect(() => {
    if (canViewFees) {
      fetchData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, canViewFees]);

  const postJson = async (url, body) => {
    const token = await getToken();
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(serverMessage(data, 'Request failed'));
    }
    return data;
  };

  const patchJson = async (url, body) => {
    const token = await getToken();
    const res = await fetch(url, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(serverMessage(data, 'Request failed'));
    return data;
  };

  const fetchDelete = async (url) => {
    const token = await getToken();
    const res = await fetch(url, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(serverMessage(data, 'Delete failed'));
    }
  };

  const handleDeleteEntity = async (type, accountId, id) => {
    if (!window.confirm('Are you sure you want to delete this record? This action cannot be undone.')) return;
    try {
      if (type === 'ACCOUNT') {
        await fetchDelete(`${API_BASE_URL}/fees/accounts/${accountId}/`);
        setSelectedAccountId(null);
      } else if (type === 'INSTALLMENT') {
        await fetchDelete(`${API_BASE_URL}/fees/accounts/${accountId}/installments/${id}/`);
      } else if (type === 'PAYMENT') {
        await fetchDelete(`${API_BASE_URL}/fees/accounts/${accountId}/payments/${id}/`);
      }
      setMessage({ type: 'success', text: `${type} deleted successfully.` });
      fetchData();
    } catch (err) {
      console.error(err);
      setMessage({ type: 'error', text: err.message });
    }
  };

  const handleEditEntity = (type, entity) => {
    setEditingEntity({ type, original: entity, data: { ...entity } });
  };

  const handleSaveEditEntity = async (e) => {
    e.preventDefault();
    if (!editingEntity) return;
    setSaving(true);
    try {
      let url = '';
      let body = editingEntity.data;
      if (editingEntity.type === 'ACCOUNT') {
        url = `${API_BASE_URL}/fees/accounts/${editingEntity.data.id}/`;
      } else if (editingEntity.type === 'INSTALLMENT') {
        url = `${API_BASE_URL}/fees/accounts/${selectedAccountId}/installments/${editingEntity.data.id}/`;
        // An unchanged amount is left out: the server refuses some old ones, such as zero.
        body = Object.fromEntries(Object.entries(body).filter(([key, value]) => value !== editingEntity.original[key]));
      } else if (editingEntity.type === 'PAYMENT') {
        url = `${API_BASE_URL}/fees/accounts/${selectedAccountId}/payments/${editingEntity.data.id}/`;
      }
      await patchJson(url, body);
      setMessage({ type: 'success', text: `${editingEntity.type} updated successfully.` });
      setEditingEntity(null);
      fetchData();
    } catch (err) {
      console.error(err);
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleCreateAccount = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await postJson(`${API_BASE_URL}/fees/accounts/`, {
        ...createForm,
        student: Number(createForm.student),
        template: createForm.template ? Number(createForm.template) : null,
        total_due: createForm.total_due ? createForm.total_due : '0.00',
        registration_amount: createForm.registration_amount ? createForm.registration_amount : '0.00',
        start_date: createForm.start_date ? createForm.start_date : undefined,
        first_installment_date: createForm.first_installment_date ? createForm.first_installment_date : undefined,
      });
      setCreateForm({
        student: '',
        template: '',
        plan_code: '',
        plan_name: '',
        plan_type: 'CUSTOM',
        total_due: '',
        registration_amount: '',
        due_day: 10,
        notes: '',
        source_label: 'manual',
        company: 'FLAG',
      });
      setMessage({ type: 'success', text: 'Fee account created.' });
      await fetchData();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTemplate = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const token = await getToken();
      const payload = {
        ...newTemplateForm,
        total_amount: newTemplateForm.total_amount || '0.00',
        registration_amount: newTemplateForm.registration_amount || '0.00',
        installment_amount: newTemplateForm.installment_amount || '0.00',
        monthly_amount: newTemplateForm.monthly_amount || '0.00',
        installment_count: newTemplateForm.installment_count ? Number(newTemplateForm.installment_count) : null,
        duration_months: newTemplateForm.duration_months ? Number(newTemplateForm.duration_months) : null,
        due_day: newTemplateForm.due_day ? Number(newTemplateForm.due_day) : 10,
      };

      let res;
      if (editingTemplateId) {
        res = await fetch(`${API_BASE_URL}/fees/catalog/${editingTemplateId}/`, {
          method: 'PATCH',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
      } else {
        res = await fetch(`${API_BASE_URL}/fees/catalog/`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
      }

      if (!res.ok) throw new Error(serverMessage(await res.json().catch(() => null), 'Failed to save template'));

      setNewTemplateForm({
        company: user?.company || 'FLAG',
        code: '',
        name: '',
        plan_type: 'PACKAGE',
        course_label: '',
        total_amount: '',
        registration_amount: '',
        installment_amount: '',
        installment_count: '',
        monthly_amount: '',
        duration_months: '',
        due_day: 10,
        notes: '',
      });
      setEditingTemplateId(null);
      setIsTemplateModalOpen(false);
      setMessage({ type: 'success', text: editingTemplateId ? 'Template updated successfully.' : 'Template created successfully.' });
      await fetchData();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleEditTemplateClick = (template) => {
    setNewTemplateForm({
      company: template.company,
      code: template.code,
      name: template.name,
      plan_type: template.plan_type,
      course_label: template.course_label || '',
      total_amount: template.total_amount || '',
      registration_amount: template.registration_amount || '',
      installment_amount: template.installment_amount || '',
      installment_count: template.installment_count || '',
      monthly_amount: template.monthly_amount || '',
      duration_months: template.duration_months || '',
      due_day: template.due_day || 10,
      notes: template.notes || '',
    });
    setEditingTemplateId(template.id);
    setIsTemplateModalOpen(true);
  };

  const handleDeleteTemplate = async (templateId) => {
    if (!window.confirm('Are you sure you want to delete this template?')) return;
    try {
      const token = await getToken();
      const res = await fetch(`${API_BASE_URL}/fees/catalog/${templateId}/`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to delete template');
      setMessage({ type: 'success', text: 'Template deleted successfully.' });
      await fetchData();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  };

  const handleCreateTemplateChange = (e) => {
    const templateId = e.target.value;
    if (!templateId) {
      applyTemplateToFeeForm(null, setCreateForm);
      return;
    }
    const template = templates.find((item) => String(item.id) === String(templateId));
    applyTemplateToFeeForm(template, setCreateForm);
  };

  const handleRestructureTemplateChange = (e) => {
    const templateId = e.target.value;
    if (!templateId || templateId === 'custom') {
      applyTemplateToFeeForm(null, setRestructureForm);
      setRestructureForm((prev) => ({ ...prev, template_id: '', plan_type: 'CUSTOM' }));
      return;
    }
    const template = templates.find((item) => String(item.id) === String(templateId));
    if (template) {
      setRestructureForm((prev) => ({
        ...prev,
        template_id: String(template.id),
        plan_type: template.plan_type || prev.plan_type,
        total_due: template.total_amount ? String(template.total_amount) : prev.total_due,
        registration_amount: template.registration_amount ? String(template.registration_amount) : prev.registration_amount,
        due_day: template.due_day || prev.due_day,
      }));
    }
  };

  const openReceiptStudio = (opts = {}) => {
    setReceiptStudioState({
      isOpen: true,
      initialReceipt: opts.initialReceipt || null,
      initialPayment: opts.initialPayment || null,
      initialAccount: opts.initialAccount || null,
      initialStudent: opts.initialStudent || null,
      autoDownloadOnLoad: Boolean(opts.autoDownloadOnLoad),
    });
  };

  const handlePaymentSubmit = async (e, openReceiptAfter = false) => {
    if (e) e.preventDefault();
    if (!selectedAccount) return;
    setSaving(true);
    setMessage(null);
    try {
      const createdPayment = await postJson(`${API_BASE_URL}/fees/accounts/${selectedAccount.id}/payments/`, {
        ...paymentForm,
        account: selectedAccount.id,
        installment: paymentForm.installment ? Number(paymentForm.installment) : null,
        amount: paymentForm.amount,
        payment_date: new Date(paymentForm.payment_date).toISOString(),
      });
      setPaymentForm(emptyPayment);
      setMessage({ type: 'success', text: 'Payment recorded.' });
      await fetchData();
      if (openReceiptAfter && createdPayment?.id) {
        openReceiptStudio({ initialPayment: createdPayment, initialAccount: selectedAccount });
      }
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleRestructureSubmit = async (e) => {
    e.preventDefault();
    if (!selectedAccount) return;
    setSaving(true);
    setMessage(null);
    try {
      await postJson(`${API_BASE_URL}/fees/accounts/${selectedAccount.id}/restructure/`, {
        ...restructureForm,
        template_id: restructureForm.template_id ? Number(restructureForm.template_id) : null,
        total_due: restructureForm.total_due ? restructureForm.total_due : null,
        registration_amount: restructureForm.registration_amount ? restructureForm.registration_amount : null,
      });
      setRestructureForm(emptyRestructure);
      setMessage({ type: 'success', text: 'Fee plan restructured.' });
      await fetchData();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async () => {
    try {
      const token = await getToken();
      const res = await fetch(`${API_BASE_URL}/fees/export/admissions/`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to export');
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'admissions_report.xlsx';
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch {
      setMessage({ type: 'error', text: 'Export failed' });
    }
  };

  
  const handleSavePolicy = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const token = await getToken();
      const res = await fetch(`${API_BASE_URL}/fees/policy/`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(feePolicy)
      });
      if (!res.ok) throw new Error('Failed to update fee policy');
      setMessage({ type: 'success', text: 'Fee policy updated successfully.' });
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleApproveAttendance = async (attendanceId) => {
    try {
      const token = await getToken();
      const res = await fetch(`${API_BASE_URL}/students/attendance-records/${attendanceId}/`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'present' })
      });
      if (!res.ok) throw new Error('Failed to regularize attendance');
      setMessage({ type: 'success', text: 'Attendance regularized successfully.' });
      fetchData();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  };

  const selectedInstallments = selectedAccount?.installments || [];
  const selectedPayments = selectedAccount?.payments || [];
  const selectedAdjustments = selectedAccount?.adjustments || [];
  const createFormLocked = !!selectedCreateTemplate && createForm.plan_type !== 'CUSTOM';
  const restructureFormLocked = !!selectedRestructureTemplate && restructureForm.plan_type !== 'CUSTOM';

  if (!canViewFees) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
        <Navbar />
        <div className="max-w-5xl mx-auto px-4 py-16">
          <div className="bg-white border border-gray-100 rounded-3xl p-10 shadow-lg">
            <div className="flex items-center gap-3 text-red-600 font-semibold mb-3">
              <AlertTriangle size={20} />
              Access denied
            </div>
            <p className="text-gray-600">Your role does not include fee access.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
      <Navbar />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
          <div>
            {canViewAnalytics ? (
              <div className="inline-flex bg-white rounded-full p-1 border border-indigo-100 shadow-sm mb-4">
                <button
                  onClick={() => setWorkspace('accounting')}
                  className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors flex items-center gap-2 ${workspace === 'accounting' ? 'bg-indigo-50 text-indigo-700' : 'text-gray-500 hover:text-gray-700'}`}
                >
                  <IndianRupee size={16} /> Accounting Workspace
                </button>
                <button
                  onClick={() => setWorkspace('analytics')}
                  className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors flex items-center gap-2 ${workspace === 'analytics' ? 'bg-indigo-50 text-indigo-700' : 'text-gray-500 hover:text-gray-700'}`}
                >
                  <TrendingUp size={16} /> Analytics Workspace
                </button>
              </div>
            ) : (
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-indigo-100 text-indigo-700 text-sm font-medium shadow-sm mb-4">
                <IndianRupee size={16} />
                Accounting Workspace
              </div>
            )}
            <h1 className="text-4xl font-extrabold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
              Fees Management
            </h1>
            <p className="text-gray-600 mt-2">Manage fee plans, balances, partial payments, digital receipts, and restructures from one place.</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {canManageFees && (
              <button
                type="button"
                onClick={() => openReceiptStudio({ initialAccount: selectedAccount })}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-bold shadow-md text-sm"
              >
                <Sparkles size={16} />
                Receipt & Invoice Studio
              </button>
            )}
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white border border-gray-200 text-gray-700 shadow-sm"
            >
              <Download size={16} />
              Export
            </button>
            <button
              type="button"
              onClick={fetchData}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white border border-gray-200 text-gray-700 shadow-sm"
            >
              <RefreshCw size={16} />
              Refresh
            </button>
          </div>
        </div>

        {message && (
          <div className={`rounded-2xl px-4 py-3 text-sm font-medium ${message.type === 'success' ? 'bg-green-50 text-green-700 border border-green-100' : 'bg-red-50 text-red-700 border border-red-100'}`}>
            {message.text}
          </div>
        )}

{workspace === 'analytics' ? (
          <FeesAnalyticsWorkspace />
        ) : (
          <>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
            <p className="text-sm text-gray-500 font-medium mb-1">Total Due</p>
            <p className="text-2xl font-bold text-gray-900">{currency(dashboardStats.totalDue)}</p>
          </div>
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
            <p className="text-sm text-gray-500 font-medium mb-1">Total Paid</p>
            <p className="text-2xl font-bold text-green-600">{currency(dashboardStats.totalPaid)}</p>
          </div>
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
            <p className="text-sm text-gray-500 font-medium mb-1">Balance Due</p>
            <p className="text-2xl font-bold text-indigo-600">{currency(dashboardStats.balanceDue)}</p>
          </div>
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
            <p className="text-sm text-gray-500 font-medium mb-1">Overdue</p>
            <p className="text-2xl font-bold text-red-600">{currency(dashboardStats.overdueAmount)}</p>
          </div>
        </div>


        {/* Top-Level Tabs */}
        <div className="flex space-x-1 bg-white p-1 rounded-2xl shadow-sm border border-gray-100 mb-6 overflow-x-auto">
          <button onClick={() => setMainTab('accounts')} className={`whitespace-nowrap px-4 py-3 text-sm font-semibold rounded-xl transition-all ${mainTab === 'accounts' ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-500 hover:text-gray-900 hover:bg-slate-50'}`}>Accounts & Payments</button>
          <button onClick={() => setMainTab('receipts')} className={`whitespace-nowrap px-4 py-3 text-sm font-semibold rounded-xl transition-all flex items-center gap-1.5 ${mainTab === 'receipts' ? 'bg-indigo-600 text-white shadow-md' : 'text-indigo-700 bg-indigo-50/60 hover:bg-indigo-100/80'}`}>
            <FileCheck2 size={15} /> Receipts & Invoices Studio
          </button>
          <button onClick={() => setMainTab('grid')} className={`whitespace-nowrap px-4 py-3 text-sm font-semibold rounded-xl transition-all ${mainTab === 'grid' ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-500 hover:text-gray-900 hover:bg-slate-50'}`}>Spreadsheet View</button>
          <button onClick={() => setMainTab('pending_attendances')} className={`whitespace-nowrap px-4 py-3 text-sm font-semibold rounded-xl transition-all ${mainTab === 'pending_attendances' ? 'bg-orange-600 text-white shadow-md' : 'text-gray-500 hover:text-gray-900 hover:bg-slate-50'}`}>Pending Attendances {pendingAttendances.length > 0 && <span className="ml-1 bg-white text-orange-600 px-2 py-0.5 rounded-full text-xs">{pendingAttendances.length}</span>}</button>
          <button onClick={() => setMainTab('pending_students')} className={`whitespace-nowrap px-4 py-3 text-sm font-semibold rounded-xl transition-all ${mainTab === 'pending_students' ? 'bg-red-600 text-white shadow-md' : 'text-gray-500 hover:text-gray-900 hover:bg-slate-50'}`}>Pending Students {pendingStudents.length > 0 && <span className="ml-1 bg-white text-red-600 px-2 py-0.5 rounded-full text-xs">{pendingStudents.length}</span>}</button>
          <button onClick={() => setMainTab('all_fees')} className={`whitespace-nowrap px-4 py-3 text-sm font-semibold rounded-xl transition-all ${mainTab === 'all_fees' ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-500 hover:text-gray-900 hover:bg-slate-50'}`}>All Fees</button>
          <button onClick={() => setMainTab('catalog')} className={`whitespace-nowrap px-4 py-3 text-sm font-semibold rounded-xl transition-all ${mainTab === 'catalog' ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-500 hover:text-gray-900 hover:bg-slate-50'}`}>Fee Catalog</button>
          <button onClick={() => setMainTab('policies')} className={`whitespace-nowrap px-4 py-3 text-sm font-semibold rounded-xl transition-all ${mainTab === 'policies' ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-500 hover:text-gray-900 hover:bg-slate-50'}`}>Settings & Policies</button>
        </div>

        {mainTab === 'receipts' && (
          <ReceiptsWorkspace
            getToken={getToken}
            company="FLAG"
            accounts={accounts}
            students={students}
            canManageFees={canManageFees}
            canManageSettings={canManageFees}
            canCreateReceipts={canRecordPayment || canManageFees}
          />
        )}

        {mainTab === 'grid' && (
          <div className="space-y-6">
            <FeesGridWorkspace
              onOpenReceiptForPayment={(paymentObj, autoDownload = false) =>
                openReceiptStudio({ initialPayment: paymentObj, autoDownloadOnLoad: autoDownload })
              }
            />
          </div>
        )}

        {mainTab === 'pending_students' && (
          <div className="space-y-6">
            <div className="bg-white rounded-3xl shadow-lg border border-gray-100 p-6">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="text-xl font-bold text-gray-900">Pending Students (No Fee Account)</h2>
                  <p className="text-sm text-gray-500">Students enrolled in FLAG but missing an active fee account.</p>
                </div>
                {pendingStudents.length > 0 && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-100 text-red-700 text-sm font-bold rounded-xl border border-red-200">
                    <AlertTriangle size={14} />
                    {pendingStudents.length} Missing
                  </span>
                )}
              </div>

              {pendingStudents.length === 0 ? (
                <div className="py-16 text-center flex flex-col items-center gap-3">
                  <ShieldCheck size={48} className="text-green-400 opacity-60" />
                  <h3 className="text-lg font-bold text-gray-800">All clear!</h3>
                  <p className="text-sm text-gray-500">Every student has a fee account created.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {pendingStudents.map(student => (
                    <div key={student.id} className="p-4 rounded-2xl border border-gray-200 bg-white hover:border-indigo-300 transition-colors shadow-sm">
                      <div className="flex flex-col h-full">
                        <div className="flex-1">
                          <h4 className="font-bold text-gray-900 text-lg">{student.name}</h4>
                          <p className="text-sm text-gray-500">{student.phone}</p>
                          <div className="mt-2 space-y-1">
                            <p className="text-xs text-gray-500"><span className="font-medium text-gray-700">Batch:</span> {student.batch_name || 'N/A'}</p>
                            <p className="text-xs text-gray-500"><span className="font-medium text-gray-700">Campus:</span> {student.branch_name || 'N/A'}</p>
                          </div>
                        </div>
                        {canManageFees && (
                          <div className="mt-4 pt-3 border-t border-gray-100 flex gap-2">
                            <button
                              onClick={() => {
                                setCreateForm(prev => ({ ...prev, student: student.id }));
                                setIsCreateModalOpen(true);
                              }}
                              className="w-full flex justify-center items-center gap-2 py-2 px-3 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded-lg text-sm font-semibold transition-colors"
                            >
                              <Plus size={16} /> Create Account
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {mainTab === 'pending_attendances' && (
          <div className="space-y-6">
            <div className="bg-white rounded-3xl shadow-lg border border-gray-100 p-6">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="text-xl font-bold text-gray-900">Accounts Regularization</h2>
                  <p className="text-sm text-gray-500">Approve attendance for students with pending fee dues under Strict policies.</p>
                </div>
                {pendingAttendances.length > 0 && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-orange-100 text-orange-700 text-sm font-bold rounded-xl border border-orange-200">
                    <AlertTriangle size={14} />
                    {pendingAttendances.length} Pending
                  </span>
                )}
              </div>

              {pendingAttendances.length === 0 ? (
                <div className="py-16 text-center flex flex-col items-center gap-3">
                  <ShieldCheck size={48} className="text-green-400 opacity-60" />
                  <h3 className="text-lg font-bold text-gray-800">All clear!</h3>
                  <p className="text-sm text-gray-500">There are no pending attendances requiring regularization.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4">
                  {pendingAttendances.map(record => (
                    <div key={record.id} className="flex flex-col md:flex-row justify-between items-center gap-6 p-5 rounded-2xl border border-l-4 border-yellow-400 bg-white shadow-sm hover:shadow-md transition-shadow">
                      <div className="flex items-start gap-4 w-full md:w-auto">
                        <div className="bg-yellow-100 p-3 rounded-full text-yellow-600 flex-shrink-0">
                          <AlertTriangle size={22} />
                        </div>
                        <div>
                          <h3 className="text-lg font-bold text-gray-900">{record.student_name}</h3>
                          <div className="text-sm text-gray-500 mt-1 flex flex-wrap gap-x-4 gap-y-1">
                            <span>Date: <span className="font-semibold text-gray-700">{record.session_date || record.date}</span></span>
                            <span>Status Marked: <span className="font-semibold text-gray-700">{record.status}</span></span>
                            {record.trainer_name && (
                              <span>Trainer: <span className="font-semibold text-gray-700">{record.trainer_name}</span></span>
                            )}
                          </div>
                          <div className="mt-2 text-xs text-gray-400 bg-slate-50 rounded-lg px-3 py-1.5 border border-gray-100 inline-block">
                            Attendance marked but fee account was overdue — pending regularization.
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-3 w-full md:w-auto flex-shrink-0">
                        <button
                          onClick={() => handleApproveAttendance(record.id)}
                          className="w-full md:w-auto px-6 py-2.5 bg-green-600 hover:bg-green-500 text-white font-semibold rounded-xl shadow-md transition-all flex items-center justify-center gap-2"
                        >
                          <ShieldCheck size={18} /> Regularize
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {mainTab === 'policies' && (
          <div className="bg-white rounded-3xl shadow-lg border border-gray-100 p-6 max-w-3xl">
            <div className="mb-6">
              <h2 className="text-xl font-bold text-gray-900">Fee Attendance Policies</h2>
              <p className="text-sm text-gray-500 mt-1">Configure how student fee statuses affect trainer attendance marking.</p>
            </div>
            
            <form onSubmit={handleSavePolicy} className="space-y-6">
              <div className="p-5 border border-gray-100 rounded-2xl bg-slate-50">
                <label className="flex items-start gap-4 cursor-pointer">
                  <div className="pt-0.5">
                    <input 
                      type="checkbox" 
                      checked={feePolicy.block_without_fee_account}
                      onChange={(e) => setFeePolicy(p => ({ ...p, block_without_fee_account: e.target.checked }))}
                      className="w-5 h-5 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <div className="font-bold text-gray-900 text-base">Block attendance for students without a Fee Structure</div>
                    <div className="text-sm text-gray-500 mt-1">If enabled, trainers cannot mark attendance for any student who has not been assigned a fee account. The API will reject the request.</div>
                  </div>
                </label>
              </div>

              <div className="p-5 border border-gray-100 rounded-2xl bg-slate-50">
                <label className="flex items-start gap-4 cursor-pointer">
                  <div className="pt-0.5">
                    <input 
                      type="checkbox" 
                      checked={feePolicy.pending_if_overdue}
                      onChange={(e) => setFeePolicy(p => ({ ...p, pending_if_overdue: e.target.checked }))}
                      className="w-5 h-5 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <div className="font-bold text-gray-900 text-base">Send to Pending if Fee Account is Overdue</div>
                    <div className="text-sm text-gray-500 mt-1">If enabled, when a trainer marks an overdue student as "PRESENT", the attendance status will automatically become "PENDING FEE APPROVAL". Absences are recorded normally.</div>
                  </div>
                </label>
              </div>
              
              <div className="pt-4 border-t border-gray-100 flex justify-end">
                <button 
                  type="submit" 
                  disabled={saving || !canManageFees}
                  className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold shadow-md transition-colors disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save Policies'}
                </button>
              </div>
            </form>
          </div>
        )}

        {mainTab === 'catalog' && (
          <div>
        {/* Fee Catalog Section */}
        <div className="bg-white rounded-3xl shadow-lg border border-gray-100 p-6 mb-6">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="text-xl font-bold text-gray-900">Fee Catalog</h2>
                  <p className="text-sm text-gray-500">Template plans imported from the spreadsheet and image rules.</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm text-gray-500">{templates.length} templates</span>
                  {canManageFees && (
                    <button
                      onClick={() => {
                        setEditingTemplateId(null);
                        setNewTemplateForm({
                          company: user?.company || 'FLAG',
                          code: '',
                          name: '',
                          plan_type: 'PACKAGE',
                          course_label: '',
                          total_amount: '',
                          registration_amount: '',
                          installment_amount: '',
                          installment_count: '',
                          monthly_amount: '',
                          duration_months: '',
                          due_day: 10,
                          notes: '',
                        });
                        setIsTemplateModalOpen(true);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-sm font-medium"
                    >
                      <Plus size={16} className="inline mr-1" />
                      New
                    </button>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {templates.map((template) => (
                  <div key={template.id} className="rounded-2xl border border-gray-100 bg-gradient-to-br from-white to-slate-50 p-4 relative group">
                    {canManageFees && (
                      <div className="absolute top-4 right-4 hidden group-hover:flex items-center gap-2 bg-white/90 px-2 py-1 rounded shadow-sm">
                        <button onClick={() => handleEditTemplateClick(template)} className="text-gray-500 hover:text-indigo-600 transition-colors">
                          <Edit2 size={16} />
                        </button>
                        <button onClick={() => handleDeleteTemplate(template.id)} className="text-gray-500 hover:text-red-600 transition-colors">
                          <Trash2 size={16} />
                        </button>
                      </div>
                    )}
                    <div className="flex items-start justify-between">
                      <div className="pr-12">
                        <p className="text-sm text-gray-500">{template.code}</p>
                        <h3 className="font-semibold text-gray-900">{template.name}</h3>
                        <p className="text-sm text-gray-500 mt-1">{template.plan_type} {template.course_label ? `• ${template.course_label}` : ''}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-gray-500">Total</p>
                        <p className="font-bold text-indigo-700">{currency(template.total_amount)}</p>
                      </div>
                    </div>
                    <div className="mt-3 text-xs text-gray-500 flex flex-wrap gap-3">
                      {template.registration_amount ? <span>Registration {currency(template.registration_amount)}</span> : null}
                      {template.installment_amount ? <span>Installment {currency(template.installment_amount)}</span> : null}
                      {template.monthly_amount ? <span>Monthly {currency(template.monthly_amount)}</span> : null}
                    </div>
                  </div>
                ))}
              </div>
        </div>

          </div>
        )}

        {mainTab === 'all_fees' && (
          <div className="bg-white rounded-3xl shadow-lg border border-gray-100 p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-xl font-bold text-gray-900">All Fees Overview</h2>
                <p className="text-sm text-gray-500">View of all student fee accounts.</p>
              </div>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search student or plan..."
                className="px-4 py-2 rounded-xl border border-gray-200 bg-slate-50 text-sm w-64"
              />
            </div>
            
            {loading ? (
              <div className="py-20 text-center text-gray-500">Loading fee accounts...</div>
            ) : accounts.length === 0 ? (
              <div className="py-20 text-center text-gray-500">No fee accounts found</div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-gray-100">
                <table className="min-w-full divide-y divide-gray-100">
                  <thead className="bg-slate-50 whitespace-nowrap">
                    <tr className="text-left text-xs uppercase tracking-wider text-gray-500">
                      <th className="px-4 py-3">Student Name</th>
                      <th className="px-4 py-3">Branch</th>
                      <th className="px-4 py-3">Trainer</th>
                      <th className="px-4 py-3">Plan</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Total Due</th>
                      <th className="px-4 py-3 text-right">Total Paid</th>
                      <th className="px-4 py-3 text-right">Balance Due</th>
                      <th className="px-4 py-3 text-right">Overdue</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-100 whitespace-nowrap">
                    {accounts.map((account) => (
                      <tr key={account.id} onClick={() => { setSelectedAccountId(account.id); setMainTab('accounts'); }} className="hover:bg-indigo-50 cursor-pointer transition-colors">
                        <td className="px-4 py-3 font-semibold text-gray-900">{account.student_name}</td>
                        <td className="px-4 py-3 text-sm text-gray-500">{account.branch_name || '-'}</td>
                        <td className="px-4 py-3 text-sm text-gray-500">{account.trainer_name || '-'}</td>
                        <td className="px-4 py-3 text-sm font-medium text-gray-900">{account.plan_name || account.plan_code || '-'}</td>
                        <td className="px-4 py-3 text-sm text-gray-500">{account.plan_type}</td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-1 rounded text-xs font-semibold ${
                            account.status === 'EXITED' || account.student_status === 'exited'
                              ? 'bg-amber-100 text-amber-800 border border-amber-200'
                              : 'bg-slate-100 text-slate-700'
                          }`}>
                            {account.status === 'EXITED' || account.student_status === 'exited' ? 'EXITED' : account.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">{currency(account.total_due)}</td>
                        <td className="px-4 py-3 text-right text-green-600">{currency(account.total_paid)}</td>
                        <td className="px-4 py-3 text-right font-semibold text-indigo-700">{currency((account.status === 'EXITED' || account.student_status === 'exited') ? 0 : account.balance_due)}</td>
                        <td className="px-4 py-3 text-right font-semibold text-red-600">{currency((account.status === 'EXITED' || account.student_status === 'exited') ? 0 : account.overdue_amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}


        {/* Master Detail Section */}
        {mainTab === 'accounts' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Left Column (Master - Fee Accounts) */}
          <div className="xl:col-span-1 space-y-6">
            <div className="bg-white rounded-3xl shadow-lg border border-gray-100 p-6">
              <div className="flex flex-col gap-4 mb-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">Fee Accounts</h2>
                    <p className="text-sm text-gray-500">Select to view details</p>
                  </div>
                  {canManageFees && (
                    <button
                      onClick={() => setIsCreateModalOpen(true)}
                      className="px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-sm font-medium"
                    >
                      <Plus size={16} className="inline mr-1" />
                      New
                    </button>
                  )}
                </div>
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search student or plan..."
                  className="w-full px-4 py-2 rounded-xl border border-gray-200 bg-slate-50 text-sm"
                />
              </div>

              {loading ? (
                <div className="py-20 text-center text-gray-500">Loading fee accounts...</div>
              ) : accounts.length === 0 ? (
                <div className="py-20 text-center text-gray-500">
                  <Receipt className="mx-auto mb-3 text-gray-300" size={32} />
                  No fee accounts found
                </div>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-gray-100">
                  <table className="min-w-full divide-y divide-gray-100">
                    <thead className="bg-slate-50">
                      <tr className="text-left text-xs uppercase tracking-wider text-gray-500">
                        <th className="px-4 py-3">Student</th>
                        <th className="px-4 py-3">Plan</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Balance</th>
                        <th className="px-4 py-3">Overdue</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-100">
                      {accounts.map((account) => (
                        <tr
                          key={account.id}
                          onClick={() => setSelectedAccountId(account.id)}
                          className={`cursor-pointer hover:bg-indigo-50/40 ${selectedAccountId === account.id ? 'bg-indigo-50/60' : ''}`}
                        >
                          <td className="px-4 py-4">
                            <div className="font-semibold text-gray-900">{account.student_name}</div>
                            <div className="text-xs text-gray-500">{account.branch_name || 'No branch'} • {account.trainer_name || 'No trainer'}</div>
                          </td>
                          <td className="px-4 py-4">
                            <div className="text-sm font-medium text-gray-900">{account.plan_name || account.plan_code || account.plan_type}</div>
                            <div className="text-xs text-gray-500">{account.plan_type}</div>
                          </td>
                          <td className="px-4 py-4">
                            <span className={`inline-flex px-3 py-1 rounded-full text-xs font-semibold ${
                              account.status === 'EXITED' || account.student_status === 'exited'
                                ? 'bg-amber-100 text-amber-800 border border-amber-200'
                                : 'bg-slate-100 text-slate-700'
                            }`}>
                              {account.status === 'EXITED' || account.student_status === 'exited' ? 'EXITED' : account.status}
                            </span>
                          </td>
                          <td className="px-4 py-4 font-semibold text-indigo-700">{currency((account.status === 'EXITED' || account.student_status === 'exited') ? 0 : account.balance_due)}</td>
                          <td className="px-4 py-4 font-semibold text-red-600">{currency((account.status === 'EXITED' || account.student_status === 'exited') ? 0 : account.overdue_amount)}</td>
                          <td className="px-4 py-4 text-right">
                            {canManageFees && (
                              <div className="flex items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                                <button onClick={() => handleEditEntity('ACCOUNT', account)} className="p-1.5 text-gray-400 hover:text-indigo-600 rounded bg-white shadow-sm border border-gray-200">
                                  <Edit2 size={14} />
                                </button>
                                <button onClick={() => handleDeleteEntity('ACCOUNT', account.id)} className="p-1.5 text-gray-400 hover:text-red-600 rounded bg-white shadow-sm border border-gray-200">
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Right Column (Detail - Selected Account) */}
          <div className="xl:col-span-2 space-y-6">


            <div className="bg-white rounded-3xl shadow-lg border border-gray-100 p-6 min-h-[500px]">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-bold text-gray-900">Selected Account Details</h2>
                {selectedAccount && (canRecordPayment || canManageFees) && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => openReceiptStudio({ initialAccount: selectedAccount })}
                      className="px-3 py-1.5 text-sm font-bold bg-indigo-50 border border-indigo-200 text-indigo-700 hover:bg-indigo-100 rounded-lg shadow-sm flex items-center gap-1.5"
                    >
                      <FileCheck2 size={14} /> Receipt / Proforma Studio
                    </button>
                    {canManageFees && (
                      <>
                        <button onClick={() => handleEditEntity('ACCOUNT', selectedAccount)} className="px-3 py-1.5 text-sm font-medium bg-white border border-gray-200 text-gray-700 hover:text-indigo-600 rounded-lg shadow-sm">
                          Edit
                        </button>
                        <button onClick={() => handleDeleteEntity('ACCOUNT', selectedAccount.id)} className="px-3 py-1.5 text-sm font-medium bg-white border border-gray-200 text-red-600 hover:bg-red-50 rounded-lg shadow-sm">
                          Delete
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
              {!selectedAccount ? (
                <p className="text-gray-500">Select an account to view balance, payment history, and restructure controls.</p>
              ) : (
                <div className="space-y-4">
                  <div className="rounded-2xl bg-slate-50 p-4">
                    <div className="flex items-center justify-between">
                      <div className="font-semibold text-gray-900">{selectedAccount.student_name}</div>
                      {(selectedAccount.status === 'EXITED' || selectedAccount.student_status === 'exited') && (
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
                          STUDENT EXITED
                        </span>
                      )}
                    </div>
                    <div className="text-sm text-gray-500">{selectedAccount.plan_name || selectedAccount.plan_code || selectedAccount.plan_type}</div>
                    <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <div className="text-gray-500">Due</div>
                        <div className="font-bold text-gray-900">{currency(selectedAccount.total_due)}</div>
                      </div>
                      <div>
                        <div className="text-gray-500">Paid</div>
                        <div className="font-bold text-green-700">{currency(selectedAccount.total_paid)}</div>
                      </div>
                      <div>
                        <div className="text-gray-500">Balance</div>
                        <div className="font-bold text-indigo-700">
                          {currency((selectedAccount.status === 'EXITED' || selectedAccount.student_status === 'exited') ? 0 : selectedAccount.balance_due)}
                        </div>
                      </div>
                      <div>
                        <div className="text-gray-500">Overdue</div>
                        <div className="font-bold text-red-600">
                          {currency((selectedAccount.status === 'EXITED' || selectedAccount.student_status === 'exited') ? 0 : selectedAccount.overdue_amount)}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap border-b border-gray-200 mb-6 gap-2">
                    {canRecordPayment && (
                      <button onClick={() => setActiveTab('recordPayment')} className={`px-4 py-2 font-medium text-sm border-b-2 ${shownTab === 'recordPayment' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>Record Payment</button>
                    )}
                    <button onClick={() => setActiveTab('restructure')} className={`px-4 py-2 font-medium text-sm border-b-2 ${shownTab === 'restructure' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>Restructure</button>
                    <button onClick={() => setActiveTab('installments')} className={`px-4 py-2 font-medium text-sm border-b-2 ${shownTab === 'installments' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>Installments</button>
                    <button onClick={() => setActiveTab('payments')} className={`px-4 py-2 font-medium text-sm border-b-2 ${shownTab === 'payments' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>Payments</button>
                    <button onClick={() => setActiveTab('adjustments')} className={`px-4 py-2 font-medium text-sm border-b-2 ${shownTab === 'adjustments' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>Adjustments</button>
                  </div>

                  {shownTab === 'recordPayment' && (
                  <div>
                    <h3 className="font-semibold text-gray-900 mb-4 hidden">Record Payment</h3>
                    <form className="space-y-3" onSubmit={(e) => handlePaymentSubmit(e, false)}>
                      <div className="grid grid-cols-2 gap-3">
                        <input value={paymentForm.amount} onChange={(e) => setPaymentForm((p) => ({ ...p, amount: e.target.value }))} placeholder="Amount" className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-slate-50" />
                        <select value={paymentForm.installment} onChange={(e) => setPaymentForm((p) => ({ ...p, installment: e.target.value }))} className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-slate-50">
                          <option value="">No installment</option>
                          {selectedInstallments.map((item) => <option key={item.id} value={item.id}>#{item.sequence_number} {item.label ? `- ${item.label}` : ''} - {currency(item.balance_amount)} left</option>)}
                        </select>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <select value={paymentForm.payment_method} onChange={(e) => setPaymentForm((p) => ({ ...p, payment_method: e.target.value }))} className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-slate-50">
                          <option value="CASH">Cash</option>
                          <option value="BANK_TRANSFER">Bank Transfer</option>
                          <option value="UPI">UPI</option>
                          <option value="CHEQUE">Cheque</option>
                          <option value="CARD">Card</option>
                          <option value="OTHER">Other</option>
                        </select>
                        <input type="datetime-local" value={paymentForm.payment_date} onChange={(e) => setPaymentForm((p) => ({ ...p, payment_date: e.target.value }))} className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-slate-50" />
                      </div>
                      <input value={paymentForm.reference} onChange={(e) => setPaymentForm((p) => ({ ...p, reference: e.target.value }))} placeholder="Reference" className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-slate-50" />
                      <textarea value={paymentForm.notes} onChange={(e) => setPaymentForm((p) => ({ ...p, notes: e.target.value }))} placeholder="Payment notes" className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-slate-50 min-h-20" />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <button type="submit" disabled={saving || !canRecordPayment} className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold disabled:opacity-50">
                          <Receipt size={16} />
                          Save Payment
                        </button>
                        <button
                          type="button"
                          disabled={saving || !canRecordPayment}
                          onClick={(e) => handlePaymentSubmit(e, true)}
                          className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold shadow-md disabled:opacity-50"
                        >
                          <Sparkles size={16} />
                          Save & Generate Receipt PDF
                        </button>
                      </div>
                    </form>
                  </div>

                  )}
                  {shownTab === 'restructure' && (
                  <div>
                    <h3 className="font-semibold text-gray-900 mb-4 hidden">Restructure Plan</h3>
                    <form className="space-y-3" onSubmit={handleRestructureSubmit}>
                      <div className="grid grid-cols-1 gap-3">
                        <select value={restructureForm.template_id || (restructureForm.plan_type === 'CUSTOM' ? 'custom' : '')} onChange={handleRestructureTemplateChange} className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-slate-50">
                          <option value="">Choose template...</option>
                          <option value="custom">Custom (No Template)</option>
                          {templates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
                        </select>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <input value={restructureForm.total_due} onChange={(e) => setRestructureForm((p) => ({ ...p, total_due: e.target.value }))} placeholder="New total due" className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-slate-50" readOnly={restructureFormLocked} />
                        <input value={restructureForm.registration_amount} onChange={(e) => setRestructureForm((p) => ({ ...p, registration_amount: e.target.value }))} placeholder="Registration" className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-slate-50" readOnly={restructureFormLocked} />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <input value={restructureForm.due_day} onChange={(e) => setRestructureForm((p) => ({ ...p, due_day: e.target.value }))} placeholder="Due day" className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-slate-50" readOnly={restructureFormLocked} />
                        <input type="date" value={restructureForm.next_due_date} onChange={(e) => setRestructureForm((p) => ({ ...p, next_due_date: e.target.value }))} className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-slate-50" />
                      </div>
                      {selectedRestructureTemplate ? (
                        <div className="rounded-2xl border border-purple-100 bg-purple-50 px-4 py-3 text-sm text-purple-700">
                          Restructure template: <span className="font-semibold">{selectedRestructureTemplate.name}</span>.
                        </div>
                      ) : null}
                      <textarea value={restructureForm.notes} onChange={(e) => setRestructureForm((p) => ({ ...p, notes: e.target.value }))} placeholder="Why is this being restructured?" className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-slate-50 min-h-20" />
                      <button disabled={saving || !canRestructureFees} className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-purple-600 text-white font-semibold disabled:opacity-50">
                        <Repeat size={16} />
                        Restructure Plan
                      </button>
                    </form>
                  </div>

                  )}
                  {shownTab === 'installments' && (
                  <div>
                    <h3 className="font-semibold text-gray-900 mb-4 hidden">Installments</h3>
                    <div className="space-y-2">
                      {selectedInstallments.length === 0 ? (
                        <p className="text-sm text-gray-500">No installments configured.</p>
                      ) : selectedInstallments.map((installment) => (
                        <div key={installment.id} className="rounded-2xl border border-gray-100 p-3 bg-slate-50">
                          <div className="flex items-center justify-between">
                            <div>
                              <div className="font-medium text-gray-900">#{installment.sequence_number} {installment.label}</div>
                              <div className="text-xs text-gray-500">{installment.due_date} • {installment.status}</div>
                            </div>
                            <div className="text-right flex flex-col items-end gap-2">
                              <div>
                                <div className="text-sm font-semibold text-gray-900">{currency(installment.scheduled_amount)}</div>
                                <div className="text-xs text-gray-500">{currency(installment.balance_amount)} left</div>
                              </div>
                              {canManageFees && (
                                <div className="flex items-center gap-2">
                                  <button onClick={() => handleEditEntity('INSTALLMENT', installment)} className="p-1 text-gray-400 hover:text-indigo-600 rounded bg-white border border-gray-200">
                                    <Edit2 size={14} />
                                  </button>
                                  <button onClick={() => handleDeleteEntity('INSTALLMENT', selectedAccount.id, installment.id)} className="p-1 text-gray-400 hover:text-red-600 rounded bg-white border border-gray-200">
                                    <Trash2 size={14} />
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  )}
                  {shownTab === 'payments' && (
                  <div>
                    <h3 className="font-semibold text-gray-900 mb-4 hidden">Payments</h3>
                    <div className="space-y-2">
                      {selectedPayments.length === 0 ? (
                        <p className="text-sm text-gray-500">No payments recorded.</p>
                      ) : selectedPayments.map((payment) => (
                        <div key={payment.id} className="rounded-2xl border border-gray-100 p-3.5 bg-white hover:border-indigo-200 transition-colors">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                              <div className="font-bold text-gray-900 flex items-center gap-2">
                                <span>{payment.latest_receipt_number || payment.receipt_number}</span>
                                {payment.latest_receipt_id && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    Digital Receipt Issued
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-gray-500 mt-0.5">
                                {payment.payment_method} {payment.reference ? `• Ref: ${payment.reference}` : ''} • {new Date(payment.payment_date).toLocaleString()}
                              </div>
                            </div>
                            <div className="flex flex-col sm:items-end gap-2">
                              <div className="font-extrabold text-green-700 text-base">{currency(payment.amount)}</div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openReceiptStudio({ initialPayment: payment, initialAccount: selectedAccount, autoDownloadOnLoad: false })}
                                  className="px-2.5 py-1 text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg border border-indigo-200 flex items-center gap-1"
                                >
                                  <FileCheck2 size={12} /> Preview / Customize Receipt
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openReceiptStudio({ initialPayment: payment, initialAccount: selectedAccount, autoDownloadOnLoad: true })}
                                  className="px-2.5 py-1 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg border border-emerald-200 flex items-center gap-1"
                                  title="Download Official Receipt PDF"
                                >
                                  <Download size={12} /> PDF
                                </button>
                                {payment.latest_receipt_token && (
                                  <a
                                    href={`/verify-receipt/${payment.latest_receipt_token}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="p-1 text-slate-500 hover:text-indigo-600 rounded bg-slate-50 border border-slate-200"
                                    title="Open Public Verification Page"
                                  >
                                    <ExternalLink size={13} />
                                  </a>
                                )}
                                {canManageFees && (
                                  <>
                                    <button onClick={() => handleEditEntity('PAYMENT', payment)} className="p-1 text-gray-400 hover:text-indigo-600 rounded bg-gray-50 border border-gray-200">
                                      <Edit2 size={14} />
                                    </button>
                                    <button onClick={() => handleDeleteEntity('PAYMENT', selectedAccount.id, payment.id)} className="p-1 text-gray-400 hover:text-red-600 rounded bg-gray-50 border border-gray-200">
                                      <Trash2 size={14} />
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  )}
                  {shownTab === 'adjustments' && (
                  <div>
                    <h3 className="font-semibold text-gray-900 mb-4 hidden">Adjustments</h3>
                    <div className="space-y-2">
                      {selectedAdjustments.length === 0 ? (
                        <p className="text-sm text-gray-500">No adjustments recorded.</p>
                      ) : selectedAdjustments.map((adjustment) => (
                        <div key={adjustment.id} className="rounded-2xl border border-gray-100 p-3 bg-white">
                          <div className="flex items-center justify-between">
                            <div>
                              <div className="font-medium text-gray-900">{adjustment.adjustment_type}</div>
                              <div className="text-xs text-gray-500">{adjustment.reason}</div>
                            </div>
                            <div className="font-bold text-indigo-700">{currency(adjustment.amount_delta)}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
        )}
          </>
        )}
      </div>

      {/* Template Creation Modal */}
              {isCreateModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="bg-white rounded-3xl shadow-xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
              <div className="shrink-0 p-6 border-b border-gray-100 flex items-center justify-between bg-white rounded-t-3xl z-10">
                <h2 className="text-2xl font-bold text-gray-900">Create Fee Account</h2>
                <button onClick={() => setIsCreateModalOpen(false)} className="text-gray-400 hover:text-gray-600">✕</button>
              </div>
              <div className="p-6 overflow-y-auto flex-1">
                <form className="space-y-4" onSubmit={handleCreateAccount} id="create-fee-form">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Select Student *</label>
                    <select
                      value={createForm.student}
                      onChange={(e) => setCreateForm((p) => ({ ...p, student: e.target.value }))}
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-white text-gray-900 font-medium focus:ring-2 focus:ring-indigo-500 shadow-xs"
                      required
                    >
                      <option value="" className="text-gray-400">Select student...</option>
                      {students.map((s) => {
                        const sName = s.name || s.student_name || `Student #${s.id}`;
                        const sBranch = s.branch_name || s.division || '';
                        const isExited = s.status === 'EXITED' || s.student_status === 'exited';
                        return (
                          <option key={s.id} value={s.id} className="text-gray-900 bg-white py-1">
                            {sName} {sBranch ? `(${sBranch})` : ''} {isExited ? '— [EXITED]' : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Fee Plan Template</label>
                    <select
                      value={createForm.template}
                      onChange={handleCreateTemplateChange}
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-white text-gray-900 font-medium focus:ring-2 focus:ring-indigo-500 shadow-xs"
                    >
                      <option value="" className="text-gray-400">Select template (Optional)...</option>
                      {templates.map((template) => (
                        <option key={template.id} value={template.id} className="text-gray-900 bg-white py-1">
                          {template.name} ({template.company})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Plan Name</label>
                    <input
                      value={createForm.plan_name}
                      onChange={(e) => setCreateForm((p) => ({ ...p, plan_name: e.target.value }))}
                      placeholder="Plan name"
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-white text-gray-900 focus:ring-2 focus:ring-indigo-500"
                      readOnly={createFormLocked}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Plan Type</label>
                    <select
                      value={createForm.plan_type}
                      onChange={(e) => setCreateForm((p) => ({ ...p, plan_type: e.target.value }))}
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-white text-gray-900 focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="CUSTOM">Custom</option>
                      <option value="ONE_TIME">One Time</option>
                      <option value="INSTALLMENT">Installment</option>
                      <option value="MONTHLY">Monthly</option>
                      <option value="PACKAGE">Package</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">Total Fee Amount (₹)</label>
                      <input
                        value={createForm.total_due}
                        onChange={(e) => setCreateForm((p) => ({ ...p, total_due: e.target.value }))}
                        placeholder="Total due (₹)"
                        className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-white text-gray-900 focus:ring-2 focus:ring-indigo-500"
                        readOnly={createFormLocked}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">Registration Fee (₹)</label>
                      <input
                        value={createForm.registration_amount}
                        onChange={(e) => setCreateForm((p) => ({ ...p, registration_amount: e.target.value }))}
                        placeholder="Registration (₹)"
                        className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-white text-gray-900 focus:ring-2 focus:ring-indigo-500"
                        readOnly={createFormLocked}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">Plan Code</label>
                      <input
                        value={createForm.plan_code}
                        onChange={(e) => setCreateForm((p) => ({ ...p, plan_code: e.target.value }))}
                        placeholder="Plan code"
                        className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-white text-gray-900 focus:ring-2 focus:ring-indigo-500"
                        readOnly={createFormLocked}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">Monthly Due Day</label>
                      <input
                        value={createForm.due_day}
                        onChange={(e) => setCreateForm((p) => ({ ...p, due_day: e.target.value }))}
                        placeholder="Due day (1-31)"
                        className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-white text-gray-900 focus:ring-2 focus:ring-indigo-500"
                        readOnly={createFormLocked}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">Registration Date (Start)</label>
                      <input
                        type="date"
                        value={createForm.start_date}
                        onChange={(e) => setCreateForm((p) => ({ ...p, start_date: e.target.value }))}
                        className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-white text-gray-900 text-sm focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">First Installment Date</label>
                      <input
                        type="date"
                        value={createForm.first_installment_date}
                        onChange={(e) => setCreateForm((p) => ({ ...p, first_installment_date: e.target.value }))}
                        className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-white text-gray-900 text-sm focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Notes / Remarks</label>
                    <textarea
                      value={createForm.notes}
                      onChange={(e) => setCreateForm((p) => ({ ...p, notes: e.target.value }))}
                      placeholder="Notes or internal remarks"
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-white text-gray-900 min-h-24 focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  {selectedCreateTemplate ? (
                    <div className="rounded-2xl border border-indigo-100 bg-indigo-50 px-4 py-3 text-sm text-indigo-700">
                      Template selected: <span className="font-semibold">{selectedCreateTemplate.name}</span>. Standard fields are auto-filled; switch to Custom to override.
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-700">
                      No template selected yet. Choose one from the catalog to auto-fill the fee plan.
                    </div>
                  )}
                </form>
              </div>
              <div className="shrink-0 p-6 border-t border-gray-100 bg-white flex items-center justify-end gap-3 rounded-b-3xl z-10">
                <button type="button" onClick={() => setIsCreateModalOpen(false)} className="px-5 py-2.5 rounded-xl font-medium text-gray-700 hover:bg-gray-50 border border-gray-200">Cancel</button>
                <button type="submit" form="create-fee-form" disabled={saving || !canManageFees} className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white font-semibold disabled:opacity-50">
                  {saving ? 'Creating...' : 'Create Account'}
                </button>
              </div>
            </div>
          </div>
        )}

        {isTemplateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="shrink-0 p-6 border-b border-gray-100 flex items-center justify-between bg-white rounded-t-3xl z-10">
              <h2 className="text-2xl font-bold text-gray-900">{editingTemplateId ? 'Edit Fee Template' : 'Create Fee Template'}</h2>
              <button onClick={() => setIsTemplateModalOpen(false)} className="text-gray-400 hover:text-gray-600">✕</button>
            </div>
            <div className="p-6 overflow-y-auto flex-1">
              <form onSubmit={handleSaveTemplate} className="space-y-4" id="fee-template-form">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Company</label>
                    <select value={newTemplateForm.company} onChange={(e) => setNewTemplateForm({ ...newTemplateForm, company: e.target.value })} className="w-full px-4 py-2 rounded-xl border border-gray-200 bg-slate-50" required>
                      <option value="FLAG">FLAG</option>
                      <option value="LP">LP</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Plan Type</label>
                    <select value={newTemplateForm.plan_type} onChange={(e) => setNewTemplateForm({ ...newTemplateForm, plan_type: e.target.value })} className="w-full px-4 py-2 rounded-xl border border-gray-200 bg-slate-50" required>
                      <option value="PACKAGE">Package</option>
                      <option value="ONE_TIME">One Time</option>
                      <option value="INSTALLMENT">Installment</option>
                      <option value="MONTHLY">Monthly</option>
                      <option value="CUSTOM">Custom</option>
                    </select>
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Code</label>
                    <input value={newTemplateForm.code} onChange={(e) => setNewTemplateForm({ ...newTemplateForm, code: e.target.value })} placeholder="e.g. FLAG-A1-B2" className="w-full px-4 py-2 rounded-xl border border-gray-200 bg-slate-50" required />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
                    <input value={newTemplateForm.name} onChange={(e) => setNewTemplateForm({ ...newTemplateForm, name: e.target.value })} placeholder="e.g. FLAG A1-B2 Package" className="w-full px-4 py-2 rounded-xl border border-gray-200 bg-slate-50" required />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Course Label</label>
                  <input value={newTemplateForm.course_label} onChange={(e) => setNewTemplateForm({ ...newTemplateForm, course_label: e.target.value })} placeholder="e.g. A1-B2" className="w-full px-4 py-2 rounded-xl border border-gray-200 bg-slate-50" />
                </div>

                <div className="bg-slate-50 p-4 rounded-2xl border border-gray-100 space-y-4">
                  <h3 className="text-sm font-semibold text-gray-900">Pricing Details</h3>
                  
                  {['ONE_TIME', 'PACKAGE', 'INSTALLMENT', 'MONTHLY', 'CUSTOM'].includes(newTemplateForm.plan_type) && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Total Amount</label>
                      <input value={newTemplateForm.total_amount} onChange={(e) => setNewTemplateForm({ ...newTemplateForm, total_amount: e.target.value })} placeholder="0.00" type="number" step="0.01" className="w-full px-4 py-2 rounded-lg border border-gray-200 bg-white" />
                    </div>
                  )}

                  {['MONTHLY', 'CUSTOM'].includes(newTemplateForm.plan_type) && (
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Registration Amount</label>
                        <input value={newTemplateForm.registration_amount} onChange={(e) => setNewTemplateForm({ ...newTemplateForm, registration_amount: e.target.value })} placeholder="0.00" type="number" step="0.01" className="w-full px-4 py-2 rounded-lg border border-gray-200 bg-white" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Monthly Amount</label>
                        <input value={newTemplateForm.monthly_amount} onChange={(e) => setNewTemplateForm({ ...newTemplateForm, monthly_amount: e.target.value })} placeholder="0.00" type="number" step="0.01" className="w-full px-4 py-2 rounded-lg border border-gray-200 bg-white" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Duration (Months)</label>
                        <input value={newTemplateForm.duration_months} onChange={(e) => setNewTemplateForm({ ...newTemplateForm, duration_months: e.target.value })} placeholder="e.g. 10" type="number" className="w-full px-4 py-2 rounded-lg border border-gray-200 bg-white" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Due Day</label>
                        <input value={newTemplateForm.due_day} onChange={(e) => setNewTemplateForm({ ...newTemplateForm, due_day: e.target.value })} placeholder="e.g. 10" type="number" className="w-full px-4 py-2 rounded-lg border border-gray-200 bg-white" />
                      </div>
                    </div>
                  )}

                  {['INSTALLMENT', 'CUSTOM'].includes(newTemplateForm.plan_type) && (
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Installment Count</label>
                        <input value={newTemplateForm.installment_count} onChange={(e) => setNewTemplateForm({ ...newTemplateForm, installment_count: e.target.value })} placeholder="e.g. 3" type="number" className="w-full px-4 py-2 rounded-lg border border-gray-200 bg-white" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Installment Amount</label>
                        <input value={newTemplateForm.installment_amount} onChange={(e) => setNewTemplateForm({ ...newTemplateForm, installment_amount: e.target.value })} placeholder="0.00" type="number" step="0.01" className="w-full px-4 py-2 rounded-lg border border-gray-200 bg-white" />
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
                  <textarea value={newTemplateForm.notes} onChange={(e) => setNewTemplateForm({ ...newTemplateForm, notes: e.target.value })} placeholder="Template notes..." className="w-full px-4 py-2 rounded-xl border border-gray-200 bg-slate-50 min-h-20" />
                </div>

              </form>
            </div>
            <div className="shrink-0 p-6 border-t border-gray-100 bg-white flex items-center justify-end gap-3 rounded-b-3xl z-10">
              <button type="button" onClick={() => setIsTemplateModalOpen(false)} className="px-5 py-2.5 rounded-xl font-medium text-gray-700 hover:bg-gray-50 border border-gray-200">Cancel</button>
              <button type="submit" form="fee-template-form" disabled={saving} className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white font-semibold disabled:opacity-50">
                {saving ? 'Saving...' : editingTemplateId ? 'Update Template' : 'Create Template'}
              </button>
            </div>
          </div>
        </div>
      )}

      {editingEntity && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="mb-4 text-xl font-bold text-gray-900">
              Edit {editingEntity.type}
            </h2>
            <form onSubmit={handleSaveEditEntity} className="space-y-4">
              {editingEntity.type === 'ACCOUNT' && (
                <>
                  <div>
                    <label className="text-sm font-medium text-gray-700">Total Due</label>
                    <input value={editingEntity.data.total_due} onChange={(e) => setEditingEntity({ ...editingEntity, data: { ...editingEntity.data, total_due: e.target.value } })} className="w-full mt-1 px-4 py-2 rounded-xl border border-gray-200" />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700">Registration Amount</label>
                    <input value={editingEntity.data.registration_amount} onChange={(e) => setEditingEntity({ ...editingEntity, data: { ...editingEntity.data, registration_amount: e.target.value } })} className="w-full mt-1 px-4 py-2 rounded-xl border border-gray-200" />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700">Status</label>
                    <select value={editingEntity.data.status} onChange={(e) => setEditingEntity({ ...editingEntity, data: { ...editingEntity.data, status: e.target.value } })} className="w-full mt-1 px-4 py-2 rounded-xl border border-gray-200">
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="COMPLETED">COMPLETED</option>
                      <option value="DROPPED">DROPPED</option>
                      <option value="PARTIAL">PARTIAL</option>
                    </select>
                  </div>
                </>
              )}

              {editingEntity.type === 'INSTALLMENT' && (
                <>
                  <div>
                    <label className="text-sm font-medium text-gray-700">Scheduled Amount</label>
                    <input value={editingEntity.data.scheduled_amount} onChange={(e) => setEditingEntity({ ...editingEntity, data: { ...editingEntity.data, scheduled_amount: e.target.value } })} className="w-full mt-1 px-4 py-2 rounded-xl border border-gray-200" />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700">Due Date</label>
                    <input type="date" value={editingEntity.data.due_date} onChange={(e) => setEditingEntity({ ...editingEntity, data: { ...editingEntity.data, due_date: e.target.value } })} className="w-full mt-1 px-4 py-2 rounded-xl border border-gray-200" />
                  </div>
                </>
              )}

              {editingEntity.type === 'PAYMENT' && (
                <>
                  <div>
                    <label className="text-sm font-medium text-gray-700">Amount</label>
                    <input value={editingEntity.data.amount} onChange={(e) => setEditingEntity({ ...editingEntity, data: { ...editingEntity.data, amount: e.target.value } })} className="w-full mt-1 px-4 py-2 rounded-xl border border-gray-200" />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700">Payment Date</label>
                    <input type="datetime-local" value={editingEntity.data.payment_date?.slice(0, 16) || ''} onChange={(e) => setEditingEntity({ ...editingEntity, data: { ...editingEntity.data, payment_date: e.target.value } })} className="w-full mt-1 px-4 py-2 rounded-xl border border-gray-200" />
                  </div>
                </>
              )}

              <div className="flex justify-end gap-3 mt-6">
                <button type="button" onClick={() => setEditingEntity(null)} className="px-4 py-2 rounded-xl bg-gray-100 font-semibold text-gray-700">Cancel</button>
                <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-purple-600 font-semibold text-white">Save Changes</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {receiptStudioState.isOpen && (
        <ReceiptStudioModal
          isOpen={receiptStudioState.isOpen}
          onClose={() =>
            setReceiptStudioState((prev) => ({
              ...prev,
              isOpen: false,
              initialReceipt: null,
              initialPayment: null,
              initialAccount: null,
              initialStudent: null,
              autoDownloadOnLoad: false,
            }))
          }
          getToken={getToken}
          company="FLAG"
          initialReceipt={receiptStudioState.initialReceipt}
          initialPayment={receiptStudioState.initialPayment}
          initialAccount={receiptStudioState.initialAccount}
          initialStudent={receiptStudioState.initialStudent}
          autoDownloadOnLoad={receiptStudioState.autoDownloadOnLoad}
          accounts={accounts}
          students={students}
          readOnly={!canManageFees}
          canManageFees={canManageFees}
          onSaved={() => fetchData()}
        />
      )}
    </div>
  );
}
