import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import { X, Save, Loader2, User, Phone, Mail, BookOpen, GraduationCap, School, Calendar, FileText } from 'lucide-react';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const getTodayISO = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export default function EditStudentModal({ student, isOpen, onClose, onSuccess }) {
  const { accessToken, refreshAccessToken } = useAuth();
  const endDateInputRef = useRef(null);
  const [saving, setSaving] = useState(false);
  const [loadingLookups, setLoadingLookups] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  // Lookups
  const [academicBatches, setAcademicBatches] = useState([]);
  const [campuses, setCampuses] = useState([]);
  const [packages, setPackages] = useState([]);

  // Form state
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    campus: '',
    academic_package: '',
    batch: '',
    grade_batch: '',
    status: 'active',
    joined_date: '',
    end_date: ''
  });

  // Fetch Lookups
  useEffect(() => {
    if (!isOpen) return;

    const fetchLookups = async () => {
      try {
        setLoadingLookups(true);
        const token = accessToken || await refreshAccessToken();
        const headers = { Authorization: `Bearer ${token}` };

        const [bRes, cRes, pRes] = await Promise.all([
          fetch(`${API_BASE_URL}/students/batches/`, { headers }),
          fetch(`${API_BASE_URL}/students/campuses/`, { headers }),
          fetch(`${API_BASE_URL}/students/packages/`, { headers })
        ]);

        const [bData, cData, pData] = await Promise.all([
          bRes.json(),
          cRes.json(),
          pRes.json()
        ]);

        setAcademicBatches(bData.results !== undefined ? bData.results : (Array.isArray(bData) ? bData : []));
        setCampuses(cData.results !== undefined ? cData.results : (Array.isArray(cData) ? cData : []));
        setPackages(pData.results !== undefined ? pData.results : (Array.isArray(pData) ? pData : []));
      } catch (err) {
        console.error('Failed to load lookups for edit modal', err);
      } finally {
        setLoadingLookups(false);
      }
    };

    fetchLookups();
  }, [isOpen, accessToken, refreshAccessToken]);

  // Populate form state when student changes
  useEffect(() => {
    if (student) {
      setFormData({
        name: student.name || '',
        phone: student.phone || '',
        email: student.email || '',
        campus: student.campus || '',
        academic_package: student.academic_package || '',
        batch: student.batch || '',
        grade_batch: student.grade_batch_id || '',
        status: student.status || 'active',
        joined_date: student.joined_date ? student.joined_date.split('T')[0] : '',
        end_date: student.end_date ? student.end_date.split('T')[0] : ''
      });
      setErrorMessage('');
    }
  }, [student, isOpen]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    let updates = { [name]: value };

    // Reset grade batch when academic batch changes
    if (name === 'batch') {
      updates.grade_batch = '';
    }

    if (name === 'status' && value === 'exited') {
      setErrorMessage('');
      setTimeout(() => endDateInputRef.current?.focus(), 0);
    }

    setFormData(prev => ({ ...prev, ...updates }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (formData.status === 'exited' && !formData.end_date) {
      setErrorMessage('Please enter the actual end date when marking a student as exited.');
      endDateInputRef.current?.focus();
      return;
    }

    setSaving(true);
    setErrorMessage('');

    try {
      const token = accessToken || await refreshAccessToken();
      const payload = {
        name: formData.name,
        phone: formData.phone,
        email: formData.email,
        campus: formData.campus ? Number(formData.campus) : null,
        academic_package: formData.academic_package ? Number(formData.academic_package) : null,
        batch: formData.batch ? Number(formData.batch) : null,
        grade_batch: formData.grade_batch ? Number(formData.grade_batch) : null,
        status: formData.status,
        joined_date: formData.joined_date || undefined,
        end_date: formData.end_date || null
      };

      const res = await fetch(`${API_BASE_URL}/students/students/${student.id}/`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        const updated = await res.json();
        if (onSuccess) onSuccess(updated);
        onClose();
      } else {
        const errData = await res.json();
        const errString = typeof errData === 'object' ? Object.entries(errData).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(' ') : v}`).join(' | ') : 'Failed to update student';
        setErrorMessage(errString);
      }
    } catch (err) {
      console.error('Error saving student edits', err);
      setErrorMessage('Network error while updating student.');
    } finally {
      setSaving(false);
    }
  };

  const selectedBatch = academicBatches.find(b => String(b.id) === String(formData.batch));

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl border border-gray-100 max-w-2xl w-full overflow-hidden animate-in fade-in zoom-in duration-150">
        
        {/* Header */}
        <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold">
              <User size={20} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">Edit Student Details</h2>
              <p className="text-xs text-gray-500">Update academic placement and personal info</p>
            </div>
          </div>
          <button 
            type="button"
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Form Body */}
        {loadingLookups ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
            <span className="text-sm text-gray-500 font-medium">Loading details...</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
            {errorMessage && (
              <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm font-medium">
                {errorMessage}
              </div>
            )}

            {/* Personal Information */}
            <div>
              <h3 className="text-sm font-bold text-gray-800 mb-3 flex items-center gap-2">
                <User size={16} className="text-indigo-600" />
                Personal Information
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Full Name *</label>
                  <input
                    required
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    className="w-full border border-gray-300 rounded-xl px-3.5 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none transition"
                    placeholder="Student Name"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Phone Number</label>
                  <input
                    type="text"
                    name="phone"
                    value={formData.phone}
                    onChange={handleChange}
                    className="w-full border border-gray-300 rounded-xl px-3.5 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none transition"
                    placeholder="+91..."
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Email Address</label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    className="w-full border border-gray-300 rounded-xl px-3.5 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none transition"
                    placeholder="student@example.com"
                  />
                </div>
              </div>
            </div>

            {/* Academic Assignment */}
            <div className="pt-2 border-t border-gray-100">
              <h3 className="text-sm font-bold text-gray-800 mb-3 flex items-center gap-2">
                <GraduationCap size={16} className="text-indigo-600" />
                Academic Assignment
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Campus *</label>
                  <select required name="campus" value={formData.campus} onChange={handleChange} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500">
                    <option value="">Select Campus...</option>
                    {campuses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Fee / Academic Package *</label>
                  <select required name="academic_package" value={formData.academic_package} onChange={handleChange} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500">
                    <option value="">Select Package...</option>
                    {packages.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
                
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Academic Batch</label>
                  <select
                    name="batch"
                    value={formData.batch}
                    onChange={handleChange}
                    className="w-full border border-gray-300 rounded-xl px-3.5 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none bg-white transition"
                  >
                    <option value="">No Batch Assigned</option>
                    {academicBatches.map(b => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Grade Batch</label>
                  <select
                    name="grade_batch"
                    value={formData.grade_batch}
                    onChange={handleChange}
                    className="w-full border border-gray-300 rounded-xl px-3.5 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none bg-white transition"
                    disabled={!selectedBatch}
                  >
                    <option value="">Select Grade Batch...</option>
                    {selectedBatch?.grade_batches?.map(gb => (
                      <option key={gb.id} value={gb.id}>{gb.grade_code}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Enrollment Status</label>
                  <select
                    name="status"
                    value={formData.status}
                    onChange={handleChange}
                    className="w-full border border-gray-300 rounded-xl px-3.5 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none bg-white transition font-medium"
                  >
                    <option value="active">Active</option>
                    <option value="demoted">Demoted - Awaiting Reassignment</option>
                    <option value="on_hold">On Hold</option>
                    <option value="exited">Exited</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Joined Date</label>
                  <input
                    type="date"
                    name="joined_date"
                    value={formData.joined_date}
                    onChange={handleChange}
                    className="w-full border border-gray-300 rounded-xl px-3.5 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none bg-white transition"
                  />
                </div>

                {formData.status === 'exited' ? (
                  <div className="md:col-span-2 bg-rose-50/70 border border-rose-200 rounded-2xl p-4">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label htmlFor="edit-student-end-date" className="block text-xs font-bold text-rose-800">
                        Actual End Date *
                      </label>
                      <button
                        type="button"
                        onClick={() => setFormData(prev => ({ ...prev, end_date: getTodayISO() }))}
                        className="text-xs font-semibold text-rose-700 hover:text-rose-900 underline"
                      >
                        Use Today
                      </button>
                    </div>
                    <input
                      id="edit-student-end-date"
                      ref={endDateInputRef}
                      type="date"
                      name="end_date"
                      required
                      value={formData.end_date}
                      onChange={handleChange}
                      className="w-full border border-rose-300 rounded-xl px-3.5 py-2 text-sm focus:ring-2 focus:ring-rose-500 outline-none bg-white transition"
                    />
                    <p className="text-[11px] text-rose-700 mt-1.5">
                      Enter the actual date this student exited.
                    </p>
                  </div>
                ) : (
                  <div className="md:col-span-2">
                    <label htmlFor="edit-student-end-date" className="block text-xs font-semibold text-gray-700 mb-1">
                      Student End Date <span className="text-gray-400 font-normal">(Optional)</span>
                    </label>
                    <input
                      id="edit-student-end-date"
                      ref={endDateInputRef}
                      type="date"
                      name="end_date"
                      value={formData.end_date}
                      onChange={handleChange}
                      className="w-full border border-gray-300 rounded-xl px-3.5 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none bg-white transition"
                    />
                    <p className="text-[11px] text-gray-500 mt-1">
                      {selectedBatch?.end_date
                        ? `Leave blank to use batch end date (${new Date(`${selectedBatch.end_date}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}).`
                        : 'Optional individual end date for this student.'}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Footer Buttons */}
            <div className="pt-4 border-t border-gray-100 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="px-5 py-2.5 rounded-xl border border-gray-200 text-gray-700 font-semibold text-sm hover:bg-gray-50 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 bg-indigo-600 text-white px-6 py-2.5 rounded-xl font-bold text-sm hover:bg-indigo-700 transition shadow-sm disabled:opacity-60"
              >
                {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        )}

      </div>
    </div>
  );
}
