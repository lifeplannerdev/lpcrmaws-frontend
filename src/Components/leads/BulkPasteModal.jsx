import React, { useState, useEffect } from 'react';
import { DataGrid, renderTextEditor as textEditor } from 'react-data-grid';
import 'react-data-grid/lib/styles.css';
import { X, Upload, AlertCircle, Plus } from 'lucide-react';
import { Combobox } from '../common/Combobox';

const columns = [
  { key: 'date', name: 'Date', renderEditCell: textEditor },
  { key: 'serial_number', name: 'Serial Number', renderEditCell: textEditor },
  { key: 'name', name: 'Name', renderEditCell: textEditor },
  { key: 'phone', name: 'Phone Number', renderEditCell: textEditor },
  { key: 'email', name: 'Email Address', renderEditCell: textEditor },
  { key: 'interested_country', name: 'Interested Country', renderEditCell: textEditor },
  { key: 'interested_course', name: 'Interested Course', renderEditCell: textEditor },
  { key: 'previous_qualification', name: 'Previous Qual.', renderEditCell: textEditor },
  { key: 'work_experience', name: 'Work Experience', renderEditCell: textEditor },
  { key: 'location', name: 'Location', renderEditCell: textEditor },
  { key: 'budget', name: 'Budget', renderEditCell: textEditor },
  { key: 'status', name: 'Status of Interest', renderEditCell: textEditor },
];

export default function BulkPasteModal({ isOpen, onClose, onSuccess, authFetch }) {
  const [rows, setRows] = useState([]);
  const [assigneeId, setAssigneeId] = useState('');
  const [availableUsers, setAvailableUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [skipped, setSkipped] = useState([]);   // rows the server would not save
  const [savedNote, setSavedNote] = useState(''); // set when only some rows were saved

  useEffect(() => {
    if (isOpen) {
      fetchUsers();
      setRows([]);
      setAssigneeId('');
      setError('');
      setSkipped([]);
      setSavedNote('');
    }
  }, [isOpen]);

  const fetchUsers = async () => {
    try {
      const response = await authFetch(`${import.meta.env.VITE_API_BASE_URL}/leads/available-users/?team=Sales`);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const data = await response.json();
      if (Array.isArray(data)) {
        setAvailableUsers(data);
      } else {
        console.error('Expected array of users but got:', data);
        setAvailableUsers([]);
      }
    } catch (err) {
      console.error('Failed to fetch users:', err);
      setAvailableUsers([]);
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const clipboardData = e.clipboardData || window.clipboardData;
    const pastedData = clipboardData.getData('Text');
    
    if (!pastedData) return;

    const parsedRows = pastedData.split(/\r?\n/).filter(r => r.trim()).map((line, idx) => {
      const cols = line.split('\t').map(c => c.trim());
      
      let date = '', serial_number = '', name = '', phone = '', email = '';
      let interested_country = '', interested_course = '', previous_qualification = '';
      let work_experience = '', location = '', budget = '', status = 'ENQUIRY';

      const validCols = cols.filter(c => c !== '');
      const hasEmail = validCols.some(c => c.includes('@') && c.includes('.'));
      const hasPhone = validCols.some(c => c.replace(/\D/g, '').length >= 7);

      if (validCols.length > 0 && validCols.length <= 3 && (hasEmail || hasPhone)) {
        let emailIdx = validCols.findIndex(c => c.includes('@') && c.includes('.'));
        
        let phoneIdx = -1;
        let maxDigits = -1;
        validCols.forEach((c, i) => {
            if (i !== emailIdx) {
                const digitCount = c.replace(/\D/g, '').length;
                if (digitCount > maxDigits) {
                    maxDigits = digitCount;
                    phoneIdx = i;
                }
            }
        });
        if (maxDigits < 7) phoneIdx = -1;

        let nameIdx = validCols.findIndex((c, i) => i !== emailIdx && i !== phoneIdx);

        email = emailIdx !== -1 ? validCols[emailIdx] : '';
        phone = phoneIdx !== -1 ? validCols[phoneIdx] : '';
        name = nameIdx !== -1 ? validCols[nameIdx] : '';
      } else {
        date = cols[0] || '';
        serial_number = cols[1] || '';
        name = cols[2] || '';
        phone = cols[3] || '';
        email = cols[4] || '';
        interested_country = cols[5] || '';
        interested_course = cols[6] || '';
        previous_qualification = cols[7] || '';
        work_experience = cols[8] || '';
        location = cols[9] || '';
        budget = cols[10] || '';
        status = cols[11] || 'ENQUIRY';
      }

      return {
        id: idx,
        date,
        serial_number,
        name,
        phone,
        email,
        interested_country,
        interested_course,
        previous_qualification,
        work_experience,
        location,
        budget,
        status: status || 'ENQUIRY',
      };
    });

    // Ensure they have a phone number at minimum
    const validRows = parsedRows.filter(r => r.phone && r.phone.trim() !== '');
    if (validRows.length !== parsedRows.length) {
      setError(`Ignored ${parsedRows.length - validRows.length} rows missing phone numbers.`);
    }

    setRows(prev => [...prev, ...validRows]);
  };

  const handleAddRow = () => {
    setRows(prev => [
      ...prev,
      {
        id: prev.length > 0 ? Math.max(...prev.map(r => r.id)) + 1 : 0,
        date: '',
        serial_number: '',
        name: '',
        phone: '',
        email: '',
        interested_country: '',
        interested_course: '',
        previous_qualification: '',
        work_experience: '',
        location: '',
        budget: '',
        status: 'ENQUIRY',
      }
    ]);
  };

  const handleSubmit = async () => {
    if (!assigneeId) {
      setError('Please select an assignee.');
      return;
    }
    if (rows.length === 0) {
      setError('Please paste some data first.');
      return;
    }

    setLoading(true);
    setError('');
    setSkipped([]);
    try {
      const response = await authFetch(`${import.meta.env.VITE_API_BASE_URL}/leads/bulk-paste/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assignee_id: assigneeId,
          leads: rows
        })
      });
      const data = await response.json().catch(() => ({}));
      const refused = data.skipped || [];
      if (!response.ok) {
        setSkipped(refused);
        throw new Error(data.error || data.detail || 'Failed to submit leads.');
      }
      if (refused.length === 0) {
        onSuccess();
        onClose();
        return;
      }
      // Keep only the skipped rows, so they can be corrected and sent again
      setRows(refused.map(s => rows[s.row - 1]));
      setSkipped(refused.map((s, i) => ({ ...s, row: i + 1 })));
      setSavedNote(data.message);
    } catch (err) {
      setError(err.message || 'Failed to submit leads.');
    } finally {
      setLoading(false);
    }
  };

  // Closing after a partial save still refreshes the list with what was saved
  const handleClose = () => {
    if (savedNote) onSuccess();
    onClose();
  };

  const getRoleDisplayName = (role) => {
    const roleMap = {
      'ADMIN': 'General Manager',
      'OPS': 'Operations Manager',
      'ADM_MANAGER': 'Admission Manager',
      'ADM_COUNSELLOR': 'Admission Counsellor',
      'ADM_EXEC': 'Admission Executive',
      'CM': 'Center Manager',
      'BDM': 'Business Development Manager',
      'FOE': 'FOE Cum TC',
      'FLAG COORDINATOR': 'Flag Coordinator',
    };
    return roleMap[role] || role;
  };

  // The backend already filters availableUsers to only those with assignable roles
  const staffOptions = availableUsers.map(staff => ({
    id: staff.id,
    label: `${staff.first_name || staff.last_name ? (staff.first_name + ' ' + staff.last_name).trim() : staff.username || staff.email} - ${getRoleDisplayName(staff.role)}`,
  }));

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl w-full max-w-6xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white flex items-center gap-2">
            <Upload className="w-5 h-5 text-indigo-500" />
            Bulk Paste Leads
          </h2>
          <button onClick={handleClose} className="text-gray-400 hover:text-gray-500">
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 flex-1 overflow-auto flex flex-col gap-4">
          <div className="flex gap-4 items-center">
            <select
              value={assigneeId}
              onChange={(e) => setAssigneeId(e.target.value)}
              className="w-64 px-4 py-2 border border-gray-300 rounded-lg shadow-sm bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm dark:bg-gray-700 dark:border-gray-600 dark:text-white"
            >
              <option value="">Select Assignee</option>
              {staffOptions.map(opt => (
                <option key={opt.id} value={opt.id}>{opt.label}</option>
              ))}
            </select>
            
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Click in the box below and press <strong>Ctrl+V</strong> to paste from Excel. Ensure columns match the headers exactly.
            </p>
          </div>

          {error && (
            <div className="p-3 bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 rounded-lg flex items-center gap-2 text-sm">
              <AlertCircle className="w-4 h-4" />
              {error}
            </div>
          )}

          {(savedNote || skipped.length > 0) && (
            <div className="p-3 bg-amber-50 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300 rounded-lg text-sm" role="status">
              {savedNote && <p className="font-medium">{savedNote}</p>}
              <ul className="max-h-32 overflow-auto">
                {skipped.map(s => (
                  <li key={s.row}>{`Row ${s.row} (${s.phone}): ${s.reason}`}</li>
                ))}
              </ul>
            </div>
          )}

          <div 
            className="flex-1 border border-gray-300 dark:border-gray-600 rounded-lg overflow-hidden relative min-h-[400px] outline-none focus-within:ring-2 focus-within:ring-indigo-500"
            tabIndex={0}
            onPaste={handlePaste}
          >
            <DataGrid
              columns={columns}
              rows={rows}
              onRowsChange={setRows}
              className="h-full w-full custom-data-grid"
              style={{ height: '100%', minHeight: '400px' }}
            />
            {rows.length === 0 && (
              <div className="absolute inset-0 top-[40px] flex items-center justify-center bg-white/50 dark:bg-gray-900/50 pointer-events-none">
                <div className="text-center">
                  <span className="inline-block text-gray-600 dark:text-gray-300 font-medium bg-white dark:bg-gray-800 px-6 py-3 rounded-xl shadow-lg border border-gray-200 dark:border-gray-700">
                    Click anywhere inside this grid and press <strong>Ctrl+V</strong> to paste data, or click "Add Row" below to enter manually.
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-gray-200 dark:border-gray-700 flex justify-between items-center">
          <button
            onClick={handleAddRow}
            className="flex items-center gap-2 px-4 py-2 text-indigo-600 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100 dark:bg-indigo-900/30 dark:border-indigo-800 dark:text-indigo-400 dark:hover:bg-indigo-900/50 transition-colors font-medium"
          >
            <Plus className="w-4 h-4" />
            Add Row
          </button>
          
          <div className="flex gap-3">
            <button
              onClick={handleClose}
              className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-700 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={loading || rows.length === 0 || !assigneeId || rows.some(r => !r.phone || r.phone.trim() === '')}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 focus:ring-4 focus:ring-indigo-500/50 transition-colors disabled:opacity-50 flex items-center gap-2"
            >
              {loading ? 'Processing...' : 'Save & Assign'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
