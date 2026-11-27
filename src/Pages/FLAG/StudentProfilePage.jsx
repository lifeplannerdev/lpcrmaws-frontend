import React, { useState, useEffect } from 'react';
import Navbar from '../../Components/layouts/Navbar';
import { useAuth } from '../../context/AuthContext';
import { usePermissions } from '../../context/PermissionsContext';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { User, Phone, MapPin, Calendar, Award, CheckCircle, XCircle, AlertTriangle, BookOpen, Clock, Loader2, RefreshCw, Edit, UserCheck, ArrowUpCircle, ArrowDownCircle, Trash2, FileCheck2, Download, Eye } from 'lucide-react';
import EditStudentModal from './EditStudentModal';
import ReceiptStudioModal from '../../Components/fees/ReceiptStudioModal';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function StudentProfilePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { accessToken, refreshAccessToken, user } = useAuth();
  const { hasPermission } = usePermissions();
  const canEdit = hasPermission('flag:admin') || hasPermission('flag:trainer');
  const canDelete = hasPermission('flag:admin') || user?.is_superuser;
  const isTrainer = (user?.role_names?.some(r => r.toUpperCase() === 'TRAINER') || false) && !hasPermission('flag:admin') && !user?.is_superuser;
  const canManageReceipts = (hasPermission('flag:admin') || hasPermission('flag:fees') || hasPermission('fees:manage') || hasPermission('fees:partial_payment') || user?.is_superuser) && !isTrainer;

  const [student, setStudent] = useState(null);
  const [history, setHistory] = useState([]);
  const [exams, setExams] = useState([]);
  const [feeAccount, setFeeAccount] = useState(null);
  const [attendance, setAttendance] = useState([]);
  const [grades, setGrades] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('current'); // 'current', 'history', 'exams', 'fees', 'attendance'
  
  // Delete state
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  
  // Edit & Trainer Assignment state
  const [showEditModal, setShowEditModal] = useState(false);
  const [trainers, setTrainers] = useState([]);
  const [assigningTrainer, setAssigningTrainer] = useState(false);
  const [receiptStudioState, setReceiptStudioState] = useState({
    isOpen: false,
    initialReceipt: null,
    initialPayment: null,
    autoDownloadOnLoad: false,
    readOnly: false,
  });



  // Promote / Demote state
  const [showPromoteModal, setShowPromoteModal] = useState(false);
  const [promoteForm, setPromoteForm] = useState({ 
    action_date: new Date().toISOString().split('T')[0], 
    reason: '' 
  });
  const [promoting, setPromoting] = useState(false);

  const [showDemoteModal, setShowDemoteModal] = useState(false);
  const [demoting, setDemoting] = useState(false);
  const [demoteForm, setDemoteForm] = useState({ 
    academic_batch_id: '', 
    grade_batch_id: '', 
    reason: '', 
    action_date: new Date().toISOString().split('T')[0] 
  });
  const [availableBatches, setAvailableBatches] = useState([]);
  const [availableGradeBatches, setAvailableGradeBatches] = useState([]);

  const fetchAllPages = async (url, token) => {
    let allData = [];
    let currentUrl = url;
    while (currentUrl) {
      const res = await fetch(currentUrl, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) break;
      const data = await res.json();
      if (data.results !== undefined) {
        allData = [...allData, ...data.results];
        currentUrl = data.next;
      } else {
        allData = Array.isArray(data) ? data : [];
        currentUrl = null;
      }
    }
    return allData;
  };


  const fetchStudentData = async () => {
    try {
      setLoading(true);
      const token = accessToken || await refreshAccessToken();
      
      const [studentRes, trainersRes] = await Promise.all([
        fetch(`${API_BASE_URL}/students/students/${id}/`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${API_BASE_URL}/students/trainers/`, { headers: { Authorization: `Bearer ${token}` } }).catch(() => null),
      ]);
      
      const studentData = await studentRes.json();
      setStudent(studentData);

      if (trainersRes && trainersRes.ok) {
        const trainersData = await trainersRes.json();
        setTrainers(trainersData.results !== undefined ? trainersData.results : (Array.isArray(trainersData) ? trainersData : []));
      }

      // Fetch paginated lists
      const [historyData, examsData, attendanceData, feeAccounts] = await Promise.all([
        fetchAllPages(`${API_BASE_URL}/students/batch-history/?student=${id}`, token),
        fetchAllPages(`${API_BASE_URL}/students/exam-records/?student=${id}`, token),
        fetchAllPages(`${API_BASE_URL}/students/attendance-records/?student=${id}`, token),
        fetchAllPages(`${API_BASE_URL}/fees/accounts/?student=${id}`, token)
      ]);

      setHistory(historyData);
      setExams(examsData);
      setAttendance(attendanceData);
      if (feeAccounts.length > 0) {
        setFeeAccount(feeAccounts[0]);
      }

      // Fetch grades
      try {
        const gradesRes = await fetch(`${API_BASE_URL}/students/grades/`, { headers: { Authorization: `Bearer ${token}` } });
        if (gradesRes.ok) {
          const gradesData = await gradesRes.json();
          setGrades(gradesData.results !== undefined ? gradesData.results : (Array.isArray(gradesData) ? gradesData : []));
        }
      } catch (e) {
        console.error('Failed to fetch grades', e);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const openPromoteModal = () => {
    setPromoteForm({
      action_date: new Date().toISOString().split('T')[0],
      reason: ''
    });
    setShowPromoteModal(true);
  };

  const handlePromote = async (e) => {
    if (e) e.preventDefault();
    try {
      setPromoting(true);
      const token = accessToken || await refreshAccessToken();
      const res = await fetch(`${API_BASE_URL}/students/students/${id}/promote/`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}` 
        },
        body: JSON.stringify(promoteForm)
      });
      if (res.ok) {
        const data = await res.json();
        alert(data.status || "Student promoted successfully!");
        setShowPromoteModal(false);
        fetchStudentData();
      } else {
        const errorData = await res.json();
        const msg = errorData.error || errorData.detail || JSON.stringify(errorData);
        alert('Failed to promote: ' + msg);
      }
    } catch (err) {
      console.error(err);
      alert('Error promoting student');
    } finally {
      setPromoting(false);
    }
  };

  const openDemoteModal = async () => {
    setShowDemoteModal(true);
    setDemoteForm({ 
      academic_batch_id: '', 
      grade_batch_id: '', 
      reason: '', 
      action_date: new Date().toISOString().split('T')[0] 
    });
    try {
      const token = accessToken || await refreshAccessToken();
      const batchesData = await fetchAllPages(`${API_BASE_URL}/students/batches/`, token);
      setAvailableBatches(batchesData);
    } catch (e) {
      console.error("Failed to load batches", e);
    }
  };

  useEffect(() => {
    if (demoteForm.academic_batch_id) {
      const fetchGradeBatches = async () => {
        try {
          const token = accessToken || await refreshAccessToken();
          const gbData = await fetchAllPages(`${API_BASE_URL}/students/grade-batches/?academic_batch=${demoteForm.academic_batch_id}`, token);
          setAvailableGradeBatches(gbData);
        } catch (e) {
          console.error("Failed to load grade batches", e);
        }
      };
      fetchGradeBatches();
    } else {
      setAvailableGradeBatches([]);
    }
  }, [demoteForm.academic_batch_id, accessToken]);

  const handleDemote = async (e) => {
    e.preventDefault();
    try {
      setDemoting(true);
      const token = accessToken || await refreshAccessToken();
      const res = await fetch(`${API_BASE_URL}/students/students/${id}/demote/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(demoteForm)
      });
      if (res.ok) {
        alert("Student demoted/reassigned successfully!");
        setShowDemoteModal(false);
        fetchStudentData();
      } else {
        const errorData = await res.json();
        const msg = errorData.error || errorData.detail || JSON.stringify(errorData);
        alert('Failed to demote/reassign: ' + msg);
      }
    } catch (err) {
      console.error(err);
      alert('Error demoting/reassigning student');
    } finally {
      setDemoting(false);
    }
  };

  const handleQuickAssignTrainer = async (trainerId) => {
    try {
      setAssigningTrainer(true);
      const token = accessToken || await refreshAccessToken();
      const res = await fetch(`${API_BASE_URL}/students/students/${id}/`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          trainer: trainerId ? Number(trainerId) : null
        })
      });

      if (res.ok) {
        const updated = await res.json();
        setStudent(prev => ({
          ...prev,
          trainer: updated.trainer,
          trainer_name: updated.trainer_name
        }));
      } else {
        alert('Failed to assign trainer');
      }
    } catch (err) {
      console.error(err);
      alert('Error assigning trainer');
    } finally {
      setAssigningTrainer(false);
    }
  };

  const handleDeleteStudent = async () => {
    try {
      setDeleting(true);
      const token = accessToken || await refreshAccessToken();
      const res = await fetch(`${API_BASE_URL}/students/students/${id}/`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok || res.status === 204) {
        alert(`Student "${student?.name || ''}" deleted successfully.`);
        navigate('/flag/students');
      } else {
        const err = await res.json().catch(() => ({}));
        alert('Failed to delete student: ' + (err.detail || err.error || res.statusText));
      }
    } catch (err) {
      console.error(err);
      alert('Error deleting student.');
    } finally {
      setDeleting(false);
      setShowDeleteModal(false);
    }
  };

  useEffect(() => {
    fetchStudentData();
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <Navbar />
        <div className="flex-grow flex items-center justify-center">
          <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
        </div>
      </div>
    );
  }

  if (!student) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <Navbar />
        <div className="flex-grow flex items-center justify-center text-gray-500">
          Student not found.
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Navbar />
      <div className="flex-grow p-4 md:p-8">
        <div className="max-w-6xl mx-auto space-y-6">
          
          {/* Header Card */}
          <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="h-32 bg-gradient-to-r from-indigo-500 to-purple-600"></div>
            <div className="px-6 md:px-10 pb-8">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-end -mt-12 md:-mt-16 gap-6">
                <div className="flex items-end gap-6">
                  <div className="w-24 h-24 md:w-32 md:h-32 bg-white rounded-2xl shadow-lg flex items-center justify-center p-2">
                    <div className="w-full h-full bg-indigo-50 rounded-xl flex items-center justify-center">
                      <User size={48} className="text-indigo-400" />
                    </div>
                  </div>
                  <div className="mb-2">
                    <h1 className="text-2xl md:text-3xl font-bold text-gray-900">{student.name}</h1>
                    <div className="flex items-center gap-4 mt-2 text-sm text-gray-600">
                      <span className="flex items-center gap-1.5"><Phone size={16} /> {student.phone || 'No phone'}</span>
                      <span className="flex items-center gap-1.5"><MapPin size={16} /> {student.campus_name || 'No campus'}</span>
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3 mb-2 w-full md:w-auto">
                  {canEdit && (
                    <>
                      <button
                        onClick={openPromoteModal}
                        disabled={promoting}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 text-white font-bold rounded-xl hover:bg-green-700 transition-colors shadow-sm text-sm disabled:opacity-50"
                      >
                        <ArrowUpCircle size={16} />
                        Promote
                      </button>
                      <button
                        onClick={openDemoteModal}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-orange-600 text-white font-bold rounded-xl hover:bg-orange-700 transition-colors shadow-sm text-sm"
                      >
                        <ArrowDownCircle size={16} />
                        Demote / Reassign
                      </button>
                      <button
                        onClick={() => setShowEditModal(true)}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 transition-colors shadow-sm text-sm"
                      >
                        <Edit size={16} />
                        Edit
                      </button>
                    </>
                  )}
                  {canDelete && (
                    <button
                      onClick={() => setShowDeleteModal(true)}
                      className="inline-flex items-center gap-2 px-4 py-2 bg-rose-50 text-rose-600 hover:bg-rose-100 font-bold rounded-xl transition-colors shadow-sm text-sm border border-rose-200"
                      title="Delete Student"
                    >
                      <Trash2 size={16} />
                      Delete
                    </button>
                  )}
                  {student.fee_status === 'NO_ACCOUNT' ? (
                    <span className="inline-flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 font-bold rounded-xl border border-gray-200">
                      <AlertTriangle size={18} /> No Fee Account
                    </span>
                  ) : student.fee_status === 'OVERDUE' ? (
                    <span className="inline-flex items-center gap-2 px-4 py-2 bg-red-100 text-red-700 font-bold rounded-xl border border-red-200">
                      <AlertTriangle size={18} /> Fee Overdue
                    </span>
                  ) : student.fee_status === 'SETTLED' ? (
                    <span className="inline-flex items-center gap-2 px-4 py-2 bg-green-100 text-green-700 font-bold rounded-xl border border-green-200">
                      <CheckCircle size={18} /> Fee Settled
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-100 text-indigo-700 font-bold rounded-xl border border-indigo-200">
                      <CheckCircle size={18} /> {student.fee_status}
                    </span>
                  )}
                  <span className={`inline-flex items-center gap-2 px-4 py-2 font-bold rounded-xl border ${student.status === 'active' ? 'bg-indigo-100 text-indigo-700 border-indigo-200' : 'bg-gray-100 text-gray-700 border-gray-200'}`}>
                    {student.status.toUpperCase()}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex space-x-2 overflow-x-auto bg-white p-1.5 rounded-2xl shadow-sm border border-gray-100">
            <button onClick={() => setActiveTab('current')} className={`px-5 py-2.5 rounded-xl font-semibold text-sm transition-all whitespace-nowrap ${activeTab === 'current' ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-600 hover:bg-slate-50'}`}>Current Status</button>
            <button onClick={() => setActiveTab('history')} className={`px-5 py-2.5 rounded-xl font-semibold text-sm transition-all whitespace-nowrap ${activeTab === 'history' ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-600 hover:bg-slate-50'}`}>Batch History</button>
            <button onClick={() => setActiveTab('exams')} className={`px-5 py-2.5 rounded-xl font-semibold text-sm transition-all whitespace-nowrap ${activeTab === 'exams' ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-600 hover:bg-slate-50'}`}>Exams & Marks</button>
            <button onClick={() => setActiveTab('fees')} className={`px-5 py-2.5 rounded-xl font-semibold text-sm transition-all whitespace-nowrap ${activeTab === 'fees' ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-600 hover:bg-slate-50'}`}>Fees</button>
            <button onClick={() => setActiveTab('attendance')} className={`px-5 py-2.5 rounded-xl font-semibold text-sm transition-all whitespace-nowrap ${activeTab === 'attendance' ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-600 hover:bg-slate-50'}`}>Attendance</button>
          </div>

          {/* Tab Content */}
          <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-6 md:p-8">
            
            {activeTab === 'current' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                  <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2"><BookOpen className="text-indigo-500" /> Academic Info</h3>
                  <div className="space-y-4">
                    <div className="flex justify-between pb-3 border-b border-gray-100">
                      <span className="text-gray-500">Current Grade</span>
                      <span className="font-semibold text-gray-900">{student.current_grade || 'None'}</span>
                    </div>
                    <div className="flex justify-between pb-3 border-b border-gray-100">
                      <span className="text-gray-500">Current Batch</span>
                      <span className="font-semibold text-gray-900">{student.batch_name || 'Unassigned'}</span>
                    </div>
                    <div className="flex justify-between pb-3 border-b border-gray-100">
                      <span className="text-gray-500">Batch Scope</span>
                      <span className="font-semibold text-gray-900">{student.package_name || 'None'}</span>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-gray-100 gap-2 pt-1">
                      <div className="flex items-center gap-1.5">
                        <UserCheck size={16} className="text-indigo-500" />
                        <span className="text-gray-600 text-sm font-medium">Assigned Trainer</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-gray-900 text-sm">
                          {student.trainer_name || 'Unassigned'}
                        </span>
                        {student.batch ? (
                          <Link
                            to={`/flag/batches/${student.batch}`}
                            className="text-xs text-indigo-600 hover:text-indigo-800 underline font-medium"
                            title="Trainers are assigned via the Academic Batch"
                          >
                            (via {student.batch_name})
                          </Link>
                        ) : (
                          <span className="text-xs text-gray-400 italic">(No Batch)</span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2"><Clock className="text-indigo-500" /> Timeline</h3>
                  <div className="space-y-4">
                    <div className="flex justify-between pb-3 border-b border-gray-100">
                      <span className="text-gray-500">Joined On</span>
                      <span className="font-semibold text-gray-900">{student.joined_date ? new Date(student.joined_date).toLocaleDateString() : (student.created_at ? new Date(student.created_at).toLocaleDateString() : 'N/A')}</span>
                    </div>
                    <div className="flex justify-between pb-3 border-b border-gray-100">
                      <span className="text-gray-500">Last Updated</span>
                      <span className="font-semibold text-gray-900">{student.updated_at ? new Date(student.updated_at).toLocaleDateString() : (student.joined_date ? new Date(student.joined_date).toLocaleDateString() : (student.created_at ? new Date(student.created_at).toLocaleDateString() : 'N/A'))}</span>
                    </div>
                    <div className="flex justify-between pb-3 border-b border-gray-100">
                      <span className="text-gray-500">
                        {student.status === 'exited' ? 'Actual End Date (Exited)' : 'Student End Date'}
                      </span>
                      <span className={`font-semibold ${student.status === 'exited' ? 'text-rose-700' : 'text-gray-900'}`}>
                        {student.end_date
                          ? new Date(`${student.end_date}T00:00:00`).toLocaleDateString()
                          : student.status === 'exited'
                            ? 'Not set'
                            : student.batch_end_date
                              ? 'Uses batch end date'
                              : 'Not set'}
                      </span>
                    </div>
                    <div className="flex justify-between pb-3 border-b border-gray-100">
                      <span className="text-gray-500">Batch End Date</span>
                      <span className="font-semibold text-gray-900">
                        {student.batch_end_date
                          ? new Date(`${student.batch_end_date}T00:00:00`).toLocaleDateString()
                          : 'Not set'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'history' && (
              <div>
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-lg font-bold text-gray-900">Batch & Promotion History</h3>
                </div>
                {history.length === 0 ? (
                  <p className="text-gray-500 text-sm">No history records found.</p>
                ) : (
                  <div className="relative border-l-2 border-indigo-100 ml-4 space-y-8">
                    {history.map((h, i) => (
                      <div key={h.id} className="relative pl-6">
                        <div className={`absolute -left-[9px] top-1 w-4 h-4 rounded-full border-2 border-white ${h.action === 'demoted' ? 'bg-red-500' : h.action === 'exited' ? 'bg-rose-500' : h.action === 'promoted' ? 'bg-green-500' : 'bg-indigo-500'}`}></div>
                        <h4 className="font-bold text-gray-900 flex items-center gap-2">
                          <span>{h.batch_name}</span>
                          {h.grade_code && (
                            <span className="text-xs bg-indigo-50 text-indigo-700 border border-indigo-200 px-2 py-0.5 rounded-md font-bold">
                              Grade {h.grade_code}
                            </span>
                          )}
                          {h.action === 'demoted' ? (
                            <span className="text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded-md font-bold">Demoted</span>
                          ) : h.action === 'exited' ? (
                            <span className="text-xs bg-rose-100 text-rose-700 px-2 py-0.5 rounded-md font-bold">Exited</span>
                          ) : h.action === 'promoted' ? (
                            <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-md font-bold">Promoted</span>
                          ) : (
                            <span className="text-xs bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-md font-bold">Enrolled</span>
                          )}
                        </h4>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500 mt-1">
                          <span className="flex items-center gap-1 font-semibold text-gray-700">
                            <Calendar size={13} className="text-indigo-600" />
                            From {h.from_date} {h.to_date ? `to ${h.to_date}` : '(Current Active Level)'}
                          </span>
                          {h.done_by_name && (
                            <span className="text-gray-400">
                              • By: <strong className="text-gray-600">{h.done_by_name}</strong>
                            </span>
                          )}
                        </div>
                        {h.reason && <p className="text-xs text-gray-700 mt-2 bg-gray-50 p-3 rounded-xl border border-gray-100">{h.reason}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'exams' && (
              <div>
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-lg font-bold text-gray-900">Exam Records</h3>
                  <Link to={`/flag/batches/${student.batch}`} className="bg-indigo-50 text-indigo-700 px-4 py-2 rounded-xl text-sm font-semibold hover:bg-indigo-100 transition-colors">Go to Batch for Exams</Link>
                </div>
                {exams.length === 0 ? (
                  <p className="text-gray-500 text-sm">No exam records found.</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {exams.map(ex => (
                      <div key={ex.id} className="p-5 rounded-2xl border border-gray-200 hover:border-indigo-300 transition-colors bg-gray-50/50">
                        <div className="flex justify-between items-start mb-3">
                          <span className="inline-block px-2.5 py-1 bg-white border border-gray-200 text-gray-700 rounded-lg text-xs font-bold uppercase">{ex.exam_type}</span>
                          <span className={`inline-flex items-center gap-1 font-bold text-sm ${ex.result === 'pass' ? 'text-green-600' : 'text-red-600'}`}>
                            {ex.result === 'pass' ? <><CheckCircle size={16}/> Passed</> : <><XCircle size={16}/> {ex.result}</>}
                          </span>
                        </div>
                        <h4 className="font-bold text-gray-900 text-lg mb-1">{ex.grade_batch_name || 'Exam'}</h4>
                        
                        <div className="flex gap-4 border-t border-gray-100 pt-3">
                          <div>
                            <p className="text-xs text-gray-500">Marks</p>
                            <p className="font-bold text-gray-900">{ex.achieved_marks || 0} / {ex.max_marks}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'fees' && (
              <div className="space-y-6">
                <div className="flex justify-between items-center">
                  <div>
                    <h3 className="text-lg font-bold text-gray-900">Fee Account & Payment Status</h3>
                    <p className="text-sm text-gray-500">Live fee schedule, installment breakdown, and transaction records.</p>
                  </div>
                  {feeAccount && (
                    <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                      feeAccount.status === 'SETTLED' ? 'bg-green-100 text-green-800 border border-green-200' :
                      feeAccount.status === 'OVERDUE' ? 'bg-red-100 text-red-800 border border-red-200' :
                      feeAccount.status === 'PARTIAL' ? 'bg-amber-100 text-amber-800 border border-amber-200' :
                      feeAccount.status === 'RESTRUCTURED' ? 'bg-purple-100 text-purple-800 border border-purple-200' :
                      'bg-indigo-100 text-indigo-800 border border-indigo-200'
                    }`}>
                      {feeAccount.status}
                    </span>
                  )}
                </div>

                {feeAccount ? (
                  <>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="bg-gray-50 p-5 rounded-2xl border border-gray-200">
                        <p className="text-xs text-gray-500 uppercase font-semibold mb-1">Plan</p>
                        <p className="font-bold text-gray-900 text-base">{feeAccount.plan_name || feeAccount.plan_code || 'Custom'}</p>
                        <p className="text-xs text-gray-400 mt-1 capitalize">{feeAccount.plan_type?.toLowerCase()}</p>
                      </div>
                      <div className="bg-gray-50 p-5 rounded-2xl border border-gray-200">
                        <p className="text-xs text-gray-500 uppercase font-semibold mb-1">Total Fee</p>
                        <p className="font-bold text-gray-900 text-lg">₹{Number(feeAccount.total_due || 0).toLocaleString('en-IN')}</p>
                        <p className="text-xs text-gray-400 mt-1">Reg: ₹{Number(feeAccount.registration_amount || 0).toLocaleString('en-IN')}</p>
                      </div>
                      <div className="bg-emerald-50 p-5 rounded-2xl border border-emerald-200">
                        <p className="text-xs text-emerald-600 uppercase font-semibold mb-1">Total Paid</p>
                        <p className="font-bold text-emerald-900 text-lg">₹{Number(feeAccount.total_paid || 0).toLocaleString('en-IN')}</p>
                        <p className="text-xs text-emerald-600 mt-1">{feeAccount.payments?.length || 0} payment(s)</p>
                      </div>
                      <div className={`${Number(feeAccount.overdue_amount || 0) > 0 ? 'bg-red-50 border-red-200 text-red-900' : 'bg-indigo-50 border-indigo-200 text-indigo-900'} p-5 rounded-2xl border`}>
                        <p className={`text-xs uppercase font-semibold mb-1 ${Number(feeAccount.overdue_amount || 0) > 0 ? 'text-red-600' : 'text-indigo-600'}`}>
                          {Number(feeAccount.overdue_amount || 0) > 0 ? 'Overdue' : 'Balance Due'}
                        </p>
                        <p className="font-bold text-lg">
                          ₹{Number(feeAccount.overdue_amount > 0 ? feeAccount.overdue_amount : feeAccount.balance_due || 0).toLocaleString('en-IN')}
                        </p>
                        <p className="text-xs mt-1 opacity-75">
                          {feeAccount.next_due_date ? `Next due: ${new Date(feeAccount.next_due_date).toLocaleDateString()}` : 'No upcoming dues'}
                        </p>
                      </div>
                    </div>

                    {/* Installments Breakdown */}
                    <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
                      <div className="px-6 py-4 bg-gray-50/80 border-b border-gray-100 flex justify-between items-center">
                        <h4 className="font-bold text-gray-900 text-sm">Scheduled Installments</h4>
                        <span className="text-xs text-gray-500 font-medium">{feeAccount.installments?.length || 0} Installments</span>
                      </div>
                      {(!feeAccount.installments || feeAccount.installments.length === 0) ? (
                        <div className="p-6 text-center text-sm text-gray-500">No installment schedule generated for this plan.</div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-sm">
                            <thead className="bg-gray-50/50 text-xs uppercase text-gray-500 border-b border-gray-100">
                              <tr>
                                <th className="px-6 py-3 font-semibold">#</th>
                                <th className="px-6 py-3 font-semibold">Due Date</th>
                                <th className="px-6 py-3 font-semibold">Scheduled</th>
                                <th className="px-6 py-3 font-semibold">Paid</th>
                                <th className="px-6 py-3 font-semibold text-center">Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                              {feeAccount.installments.map((inst, idx) => (
                                <tr key={inst.id || idx} className="hover:bg-slate-50/50">
                                  <td className="px-6 py-3.5 font-bold text-gray-700">Installment {inst.sequence || idx + 1}</td>
                                  <td className="px-6 py-3.5 text-gray-600">{inst.due_date ? new Date(inst.due_date).toLocaleDateString() : 'N/A'}</td>
                                  <td className="px-6 py-3.5 font-semibold text-gray-900">₹{Number(inst.scheduled_amount || 0).toLocaleString('en-IN')}</td>
                                  <td className="px-6 py-3.5 font-semibold text-emerald-700">₹{Number(inst.paid_amount || 0).toLocaleString('en-IN')}</td>
                                  <td className="px-6 py-3.5 text-center">
                                    <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold ${
                                      inst.status === 'PAID' ? 'bg-emerald-100 text-emerald-800' :
                                      inst.status === 'OVERDUE' ? 'bg-red-100 text-red-800' :
                                      inst.status === 'PARTIAL' ? 'bg-amber-100 text-amber-800' :
                                      'bg-slate-100 text-slate-700'
                                    }`}>
                                      {inst.status}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    {/* Payment Transactions */}
                    <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
                      <div className="px-6 py-4 bg-gray-50/80 border-b border-gray-100 flex justify-between items-center">
                        <h4 className="font-bold text-gray-900 text-sm">Payment History</h4>
                        <div className="flex items-center gap-3">
                          <span className="text-xs text-gray-500 font-medium">{feeAccount.payments?.length || 0} Transactions</span>
                          {canManageReceipts && (
                            <button
                              type="button"
                              onClick={() =>
                                setReceiptStudioState({
                                  isOpen: true,
                                  initialReceipt: null,
                                  initialPayment: null,
                                  autoDownloadOnLoad: false,
                                  readOnly: false,
                                })
                              }
                              className="px-3 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold border border-indigo-200 flex items-center gap-1"
                            >
                              <FileCheck2 size={13} /> New Receipt / Proforma
                            </button>
                          )}
                        </div>
                      </div>
                      {(!feeAccount.payments || feeAccount.payments.length === 0) ? (
                        <div className="p-6 text-center text-sm text-gray-500">No payments recorded yet.</div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-sm">
                            <thead className="bg-gray-50/50 text-xs uppercase text-gray-500 border-b border-gray-100">
                              <tr>
                                <th className="px-6 py-3 font-semibold">Date</th>
                                <th className="px-6 py-3 font-semibold">Amount</th>
                                <th className="px-6 py-3 font-semibold">Method</th>
                                <th className="px-6 py-3 font-semibold">Reference</th>
                                <th className="px-6 py-3 font-semibold">Notes</th>
                                <th className="px-6 py-3 font-semibold text-right">Official Receipt / PDF</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                              {feeAccount.payments.map((p, idx) => (
                                <tr key={p.id || idx} className="hover:bg-slate-50/50">
                                  <td className="px-6 py-3.5 text-gray-700">{p.payment_date ? new Date(p.payment_date).toLocaleDateString() : 'N/A'}</td>
                                  <td className="px-6 py-3.5 font-bold text-emerald-700">₹{Number(p.amount || 0).toLocaleString('en-IN')}</td>
                                  <td className="px-6 py-3.5 text-gray-600 font-medium">{p.payment_method}</td>
                                  <td className="px-6 py-3.5 text-gray-500 text-xs">{p.reference || '-'}</td>
                                  <td className="px-6 py-3.5 text-gray-500 text-xs">{p.notes || '-'}</td>
                                  <td className="px-6 py-3.5 text-right whitespace-nowrap">
                                    <div className="inline-flex items-center gap-1.5">
                                      {canManageReceipts ? (
                                        <>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setReceiptStudioState({
                                                isOpen: true,
                                                initialReceipt: p.latest_receipt_id ? { id: p.latest_receipt_id } : null,
                                                initialPayment: p,
                                                autoDownloadOnLoad: false,
                                                readOnly: false,
                                              })
                                            }
                                            className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold border border-indigo-200 inline-flex items-center gap-1"
                                          >
                                            <FileCheck2 size={12} /> Receipt Studio
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setReceiptStudioState({
                                                isOpen: true,
                                                initialReceipt: p.latest_receipt_id ? { id: p.latest_receipt_id } : null,
                                                initialPayment: p,
                                                autoDownloadOnLoad: true,
                                                readOnly: false,
                                              })
                                            }
                                            className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold border border-emerald-200 inline-flex items-center gap-1"
                                          >
                                            <Download size={12} /> PDF
                                          </button>
                                        </>
                                      ) : (
                                        /* Locked to view generated receipts only for TRAINER / view-only roles */
                                        p.latest_receipt_id ? (
                                          <>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setReceiptStudioState({
                                                  isOpen: true,
                                                  initialReceipt: { id: p.latest_receipt_id },
                                                  initialPayment: p,
                                                  autoDownloadOnLoad: false,
                                                  readOnly: true,
                                                })
                                              }
                                              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-300 inline-flex items-center gap-1"
                                              title="View Official Receipt"
                                            >
                                              <Eye size={12} /> View Receipt
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setReceiptStudioState({
                                                  isOpen: true,
                                                  initialReceipt: { id: p.latest_receipt_id },
                                                  initialPayment: p,
                                                  autoDownloadOnLoad: true,
                                                  readOnly: true,
                                                })
                                              }
                                              className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold border border-emerald-200 inline-flex items-center gap-1"
                                              title="Download Official PDF"
                                            >
                                              <Download size={12} /> PDF
                                            </button>
                                          </>
                                        ) : (
                                          <span className="text-xs text-gray-400 italic">No receipt generated</span>
                                        )
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="bg-slate-50 rounded-3xl p-12 text-center border border-dashed border-gray-200">
                    <AlertTriangle className="w-12 h-12 text-amber-500 mx-auto mb-3" />
                    <h4 className="text-base font-bold text-gray-900">No Fee Account Created</h4>
                    <p className="text-sm text-gray-500 mt-1 max-w-md mx-auto">
                      This student is enrolled but does not have an active fee account assigned yet.
                    </p>
                    <a
                      href="/fees"
                      className="inline-flex items-center gap-2 mt-5 px-5 py-2.5 bg-indigo-600 text-white rounded-xl font-semibold text-sm hover:bg-indigo-700 transition-colors shadow-sm"
                    >
                      Go to Fees Management
                    </a>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'attendance' && (
              <div>
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h3 className="text-lg font-bold text-gray-900">Attendance Records ({attendance.length})</h3>
                    <p className="text-xs text-gray-500 mt-0.5">Live session attendance tracking across batch levels.</p>
                  </div>
                  {attendance.length > 0 && (
                    <div className="flex items-center gap-2 text-xs font-bold">
                      <span className="px-2.5 py-1 bg-green-50 text-green-700 border border-green-200 rounded-lg">
                        Present: {attendance.filter(r => (r.status === 'present' || r.is_present)).length}
                      </span>
                      <span className="px-2.5 py-1 bg-red-50 text-red-700 border border-red-200 rounded-lg">
                        Absent: {attendance.filter(r => (r.status === 'absent' || (!r.status && !r.is_present))).length}
                      </span>
                    </div>
                  )}
                </div>

                {attendance.length === 0 ? (
                  <p className="text-gray-500 text-sm">No attendance records found.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-gray-50 text-gray-500 font-semibold border-b border-gray-100">
                        <tr>
                          <th className="px-6 py-4">Date</th>
                          <th className="px-6 py-4">Batch</th>
                          <th className="px-6 py-4">Level / Topic</th>
                          <th className="px-6 py-4 text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {attendance.map((rec) => {
                          const status = (rec.status || (rec.is_present ? 'present' : 'absent')).toLowerCase();
                          const isPresent = status === 'present';
                          const isLate = status === 'late';
                          const isLeave = status === 'leave';

                          return (
                            <tr key={rec.id} className="hover:bg-slate-50">
                              <td className="px-6 py-4 font-semibold text-gray-900">
                                {rec.session_date ? new Date(rec.session_date).toLocaleDateString() : 'N/A'}
                              </td>
                              <td className="px-6 py-4 font-medium text-gray-700">
                                {rec.batch_name || rec.grade_batch_name || student.batch_name || 'N/A'}
                              </td>
                              <td className="px-6 py-4 text-gray-600">
                                {rec.grade_code && (
                                  <span className="px-2 py-0.5 bg-gray-100 border border-gray-200 rounded text-xs font-bold text-gray-700 mr-2">
                                    Grade {rec.grade_code}
                                  </span>
                                )}
                                <span className="text-xs text-gray-500">{rec.topic || rec.session_type || 'Regular Session'}</span>
                              </td>
                              <td className="px-6 py-4 text-center">
                                {isPresent ? (
                                  <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-green-100 text-green-700 rounded-lg font-bold text-xs border border-green-200">
                                    <CheckCircle size={14} /> Present
                                  </span>
                                ) : isLate ? (
                                  <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-100 text-amber-700 rounded-lg font-bold text-xs border border-amber-200">
                                    <Clock size={14} /> Late
                                  </span>
                                ) : isLeave ? (
                                  <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-purple-100 text-purple-700 rounded-lg font-bold text-xs border border-purple-200">
                                    <UserCheck size={14} /> Leave
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-red-100 text-red-700 rounded-lg font-bold text-xs border border-red-200">
                                    <XCircle size={14} /> Absent
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

          </div>

        </div>
      </div>

      {showDemoteModal && (
        <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-xl border border-gray-100">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                <ArrowDownCircle className="text-orange-600" size={24} />
                Demote / Reassign Student
              </h3>
              <button onClick={() => setShowDemoteModal(false)} className="text-gray-400 hover:text-gray-600">
                <XCircle size={24} />
              </button>
            </div>
            
            <form onSubmit={handleDemote} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Target Academic Batch</label>
                <select value={demoteForm.academic_batch_id} onChange={(e) => setDemoteForm({...demoteForm, academic_batch_id: e.target.value})} className="w-full border-gray-200 rounded-xl px-4 py-3 focus:ring-indigo-500 focus:border-indigo-500" required>
                  <option value="">Select Academic Batch</option>
                  {availableBatches.map(b => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Target Grade Batch</label>
                <select value={demoteForm.grade_batch_id} onChange={(e) => setDemoteForm({...demoteForm, grade_batch_id: e.target.value})} className="w-full border-gray-200 rounded-xl px-4 py-3 focus:ring-indigo-500 focus:border-indigo-500" required disabled={!demoteForm.academic_batch_id}>
                  <option value="">Select Grade Batch</option>
                  {availableGradeBatches.map(gb => (
                    <option key={gb.id} value={gb.id}>{gb.grade_code || gb.grade}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2 flex items-center gap-1.5">
                  <Calendar size={15} className="text-orange-600" />
                  Effective Demotion Date
                </label>
                <input 
                  type="date" 
                  value={demoteForm.action_date} 
                  onChange={(e) => setDemoteForm({...demoteForm, action_date: e.target.value})} 
                  className="w-full border-gray-200 rounded-xl px-4 py-3 focus:ring-orange-500 focus:border-orange-500 text-sm font-medium" 
                  required 
                />
                <p className="text-xs text-gray-400 mt-1">
                  Defaults to today. Change date if backfilling historical records.
                </p>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Reason (Optional)</label>
                <textarea value={demoteForm.reason} onChange={(e) => setDemoteForm({...demoteForm, reason: e.target.value})} className="w-full border-gray-200 rounded-xl px-4 py-3 focus:ring-indigo-500 focus:border-indigo-500" rows="3" placeholder="Reason for demotion/reassignment"></textarea>
              </div>

              <div className="flex justify-end gap-3 mt-8">
                <button type="button" onClick={() => setShowDemoteModal(false)} className="px-5 py-2.5 rounded-xl font-bold text-gray-600 hover:bg-gray-100 transition-colors">Cancel</button>
                <button type="submit" disabled={demoting} className="px-5 py-2.5 bg-orange-600 text-white rounded-xl font-bold hover:bg-orange-700 transition-colors shadow-lg shadow-orange-200 disabled:opacity-50">Confirm Demotion</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Promote Student Modal */}
      {showPromoteModal && (
        <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-xl border border-gray-100">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                <ArrowUpCircle className="text-green-600" size={24} />
                Promote Student
              </h3>
              <button onClick={() => setShowPromoteModal(false)} className="text-gray-400 hover:text-gray-600">
                <XCircle size={24} />
              </button>
            </div>
            
            <form onSubmit={handlePromote} className="space-y-4">
              <div className="p-4 bg-green-50/70 border border-green-200 rounded-2xl">
                <p className="text-xs text-green-800 font-semibold">Promoting Student:</p>
                <p className="text-base font-bold text-gray-900 mt-0.5">{student.name}</p>
                <div className="flex items-center gap-2 mt-2 text-xs text-green-900">
                  <span className="px-2 py-0.5 bg-white rounded font-bold border border-green-300">
                    Current: Grade {student.current_grade || 'None'}
                  </span>
                  <span>&rarr;</span>
                  <span className="px-2 py-0.5 bg-green-600 text-white rounded font-bold">
                    Next Level
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2 flex items-center gap-1.5">
                  <Calendar size={15} className="text-green-600" />
                  Effective Promotion Date
                </label>
                <input 
                  type="date" 
                  value={promoteForm.action_date} 
                  onChange={(e) => setPromoteForm({...promoteForm, action_date: e.target.value})} 
                  className="w-full border-gray-200 rounded-xl px-4 py-3 focus:ring-green-500 focus:border-green-500 text-sm font-medium" 
                  required 
                />
                <p className="text-xs text-gray-400 mt-1">
                  Defaults to today. Change date if backfilling historical records.
                </p>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Reason / Note (Optional)</label>
                <textarea 
                  value={promoteForm.reason} 
                  onChange={(e) => setPromoteForm({...promoteForm, reason: e.target.value})} 
                  className="w-full border-gray-200 rounded-xl px-4 py-3 focus:ring-green-500 focus:border-green-500 text-sm" 
                  rows="2" 
                  placeholder="e.g. Cleared grade exam with distinction"
                ></textarea>
              </div>

              <div className="flex justify-end gap-3 mt-8">
                <button type="button" onClick={() => setShowPromoteModal(false)} className="px-5 py-2.5 rounded-xl font-bold text-gray-600 hover:bg-gray-100 transition-colors">Cancel</button>
                <button type="submit" disabled={promoting} className="px-5 py-2.5 bg-green-600 text-white rounded-xl font-bold hover:bg-green-700 transition-colors shadow-lg shadow-green-200 disabled:opacity-50">Confirm Promotion</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-100 space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="p-3 bg-rose-50 rounded-2xl border border-rose-100">
                <Trash2 size={24} />
              </div>
              <div>
                <h3 className="text-lg font-bold text-gray-900">Delete Student</h3>
                <p className="text-xs text-gray-500">Permanent action</p>
              </div>
            </div>
            <p className="text-sm text-gray-600 leading-relaxed">
              Are you sure you want to permanently delete <strong className="text-gray-900">{student?.name}</strong>? All their records including batch enrollments, attendance, and exam marks will be permanently removed.
            </p>
            <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                disabled={deleting}
                className="px-4 py-2.5 border border-gray-200 rounded-xl text-sm font-semibold text-gray-700 hover:bg-gray-50 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteStudent}
                disabled={deleting}
                className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-sm font-bold flex items-center gap-2 transition disabled:opacity-60 shadow-md shadow-rose-200"
              >
                {deleting ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                {deleting ? 'Deleting...' : 'Delete Student'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Student Modal */}
      <EditStudentModal
        student={student}
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
        onSuccess={() => fetchStudentData()}
      />

      {/* Receipt Studio Modal */}
      {receiptStudioState.isOpen && (
        <ReceiptStudioModal
          isOpen={receiptStudioState.isOpen}
          onClose={() =>
            setReceiptStudioState({
              isOpen: false,
              initialReceipt: null,
              initialPayment: null,
              autoDownloadOnLoad: false,
              readOnly: false,
            })
          }
          getToken={async () => accessToken || (await refreshAccessToken())}
          company="FLAG"
          initialReceipt={receiptStudioState.initialReceipt}
          initialPayment={receiptStudioState.initialPayment}
          initialAccount={feeAccount}
          initialStudent={student}
          autoDownloadOnLoad={receiptStudioState.autoDownloadOnLoad}
          readOnly={receiptStudioState.readOnly || isTrainer || !canManageReceipts}
          canManageFees={canManageReceipts}
          accounts={feeAccount ? [feeAccount] : []}
          students={student ? [student] : []}
          onSaved={() => fetchStudentData()}
        />
      )}

    </div>
  );
}
