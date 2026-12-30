import React, { useState, useEffect } from 'react';
import { X, Save, AlertCircle, Check } from 'lucide-react';

const PERMISSION_OPTIONS = [
  { id: 'dashboard:read', label: 'View Overview', group: 'Navigation' },
  { id: 'leads:read_tenant', label: 'View Leads', group: 'Navigation' },
  { id: 'staff:read_tenant', label: 'View Staff', group: 'Navigation' },
  { id: 'students:read_tenant', label: 'View Students', group: 'Navigation' },
  { id: 'students:edit_any', label: 'Manage Students', group: 'Navigation' },
  { id: 'students:edit_tenant', label: 'Edit Tenant Students', group: 'Navigation' },
  { id: 'students:edit_own', label: 'Edit Own Students', group: 'Navigation' },
  { id: 'students:registry_manage', label: 'Manage Student Registry', group: 'Navigation' },
  { id: 'students:batch_manage', label: 'Manage Academic Batches', group: 'Navigation' },
  { id: 'students:admin', label: 'Global My Students Access', group: 'Navigation' },
  { id: 'tasks:read_all', label: 'View All Tasks', group: 'Tasks' },
  { id: 'tasks:read_own', label: 'View My Tasks', group: 'Tasks' },
  { id: 'tasks:edit_any', label: 'Edit & Assign Tasks', group: 'Tasks' },
  { id: 'tasks:kochi', label: 'Assign & Approve Tasks (Kochi)', group: 'Tasks' },
  { id: 'tasks:kottayam', label: 'Assign & Approve Tasks (Kottayam)', group: 'Tasks' },
  { id: 'tasks:documentation', label: 'Assign & Approve Tasks (Documentation)', group: 'Tasks' },
  { id: 'reports:read_all', label: 'View Staff Reports (All)', group: 'Reports' },
  { id: 'reports:sales_all', label: 'View Staff Reports (Sales: ADM, BMCO, FLAG)', group: 'Reports' },
  { id: 'reports:kochi', label: 'View Staff Reports (Kochi Only)', group: 'Reports' },
  { id: 'reports:documentation', label: 'View & Approve Documentation Reports', group: 'Reports' },
  { id: 'reports:read_own', label: 'View My Reports', group: 'Reports' },
  { id: 'reports:approval', label: 'Approve/Reject Reports', group: 'Reports' },
  { id: 'reports:approval-kochi', label: 'Approve Kochi Reports', group: 'Reports' },
  { id: 'reports:approval-kottayam', label: 'Approve Kottayam Reports', group: 'Reports' },
  { id: 'staff_analysis:admin', label: 'Staff Analysis (Admin/All)', group: 'Reports' },
  { id: 'staff_analysis:kochi', label: 'Staff Analysis (Kochi Team)', group: 'Reports' },
  { id: 'staff_analysis:kottayam', label: 'Staff Analysis (Kottayam Team)', group: 'Reports' },
  { id: 'voxbay:read', label: 'View Call Analytics', group: 'Other' },
  { id: 'penalties:read_any', label: 'View Penalties', group: 'HR' },
  { id: 'penalties:edit_any', label: 'Manage Penalties', group: 'HR' },
  { id: 'attendance:view_docs', label: 'View Attendance Docs', group: 'HR' },
  { id: 'attendance:mark', label: 'Mark Student Attendance', group: 'Trainer' },
  { id: 'attendance:approvals', label: 'View Attendance Reports', group: 'Trainer' },
  { id: 'attendance:create', label: 'Create Attendance Docs', group: 'HR' },
  { id: 'attendance:edit_any', label: 'Edit Any Attendance', group: 'HR' },
  { id: 'attendance:edit_tenant', label: 'Edit Tenant Attendance', group: 'HR' },
  { id: 'attendance:edit_own', label: 'Edit Own Attendance', group: 'HR' },
  { id: 'candidates:read_tenant', label: 'View Candidates (Own Company)', group: 'HR' },
  { id: 'candidates:read_any', label: 'View Candidates (All Companies)', group: 'HR' },
  { id: 'candidates:create', label: 'Add Candidates', group: 'HR' },
  { id: 'candidates:edit_tenant', label: 'Edit Candidates (Own Company)', group: 'HR' },
  { id: 'candidates:edit_any', label: 'Edit Candidates (All Companies)', group: 'HR' },
  { id: 'candidates:delete_any', label: 'Delete Candidates Permanently', group: 'HR' },
  { id: 'candidates:interview', label: 'Interview Assigned Candidates', group: 'HR' },
  { id: 'candidates:manage_openings', label: 'Manage Job Openings', group: 'HR' },
  { id: 'candidates:hire', label: 'Hire Candidates', group: 'HR' },
  { id: 'fees:read_tenant', label: 'View Fees', group: 'Fees' },
  { id: 'fees:manage', label: 'Manage Fees', group: 'Fees' },
  { id: 'fees:restructure', label: 'Restructure Fees', group: 'Fees' },
  { id: 'fees:partial_payment', label: 'Record Partial Payment', group: 'Fees' },
  { id: 'fees:issue_notice', label: 'Issue Fee Notice', group: 'Fees' },
  { id: 'fees:view_reports', label: 'View Fee Reports', group: 'Fees' },
  { id: 'fees:analytics', label: 'View Fee Analytics', group: 'Fees' },
  { id: 'assets:read_any', label: 'View Assets', group: 'HR' },
  { id: 'assets:manage', label: 'Manage Assets', group: 'HR' },
  { id: 'assets:read_tenant', label: 'View Staff Assets Tab', group: 'Staff' },
  { id: 'staff:edit_contact_logic', label: 'Manage Contact Logic', group: 'Staff' },
  { id: 'credentials:view', label: 'View Credentials', group: 'Credentials' },
  { id: 'credentials:manage', label: 'Manage Credentials', group: 'Credentials' },
  { id: 'credentials:share', label: 'Share Credentials', group: 'Credentials' },
  { id: 'report_settings:manage', label: 'Manage Report Settings', group: 'Reports' },
  { id: 'roles:manage', label: 'Manage Roles', group: 'System' },
  { id: 'staff:access_flag', label: 'Cross-Company Access (FLAG)', group: 'System' },
];


export default function StaffPermissionsModal({ isOpen, onClose, staffId, currentPermissions, onSave, authFetch, apiBaseUrl }) {
  const [permissions, setPermissions] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setPermissions(Array.isArray(currentPermissions) ? currentPermissions : []);
      setError('');
    }
  }, [isOpen, currentPermissions]);

  if (!isOpen) return null;

  const handleToggle = (permId) => {
    setPermissions(prev => 
      prev.includes(permId)
        ? prev.filter(p => p !== permId)
        : [...prev, permId]
    );
  };

  const handleSave = async () => {
    setSaving(true);
    setError('');
    try {
      const res = await authFetch(`${apiBaseUrl}/staff/${staffId}/update/`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ permissions }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.detail || 'Failed to update permissions');
      }

      onSave(permissions);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  // Group permissions for better UI
  const groupedPermissions = PERMISSION_OPTIONS.reduce((acc, perm) => {
    if (!acc[perm.group]) acc[perm.group] = [];
    acc[perm.group].push(perm);
    return acc;
  }, {});

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm overflow-hidden">
      <div className="bg-white rounded-3xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col relative">
        {/* Header */}
        <div className="shrink-0 p-6 border-b border-gray-100 flex items-center justify-between bg-white rounded-t-3xl z-10">
          <div>
            <h2 className="text-xl font-bold text-gray-900">Manage Granular Permissions</h2>
            <p className="text-sm text-gray-500 mt-1">Customize specific access rights for this staff member.</p>
          </div>
          <button onClick={onClose} className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors">
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto flex-1">
          {error && (
            <div className="mb-6 p-4 bg-red-50 text-red-700 rounded-xl flex items-center gap-2 border border-red-100">
              <AlertCircle size={20} />
              <p className="text-sm font-medium">{error}</p>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {Object.entries(groupedPermissions).map(([group, perms]) => (
              <div key={group}>
                <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-4 border-b border-gray-100 pb-2">
                  {group}
                </h3>
                <div className="space-y-3">
                  {perms.map(perm => {
                    const isSelected = permissions.includes(perm.id);
                    return (
                      <div 
                        key={perm.id} 
                        onClick={() => handleToggle(perm.id)}
                        className={`flex items-center justify-between p-3.5 rounded-xl border-2 cursor-pointer transition-all duration-200 ${
                          isSelected 
                            ? 'border-indigo-500 bg-indigo-50 shadow-sm' 
                            : 'border-transparent hover:bg-gray-50 hover:border-gray-200'
                        }`}
                      >
                        <span className={`text-sm font-semibold transition-colors ${isSelected ? 'text-indigo-900' : 'text-gray-700'}`}>
                          {perm.label}
                        </span>
                        <div className={`relative inline-flex items-center h-6 rounded-full w-11 transition-colors duration-200 ease-in-out ${isSelected ? 'bg-indigo-600' : 'bg-gray-200'}`}>
                          <span className={`inline-block w-5 h-5 transform bg-white rounded-full transition duration-200 ease-in-out ${isSelected ? 'translate-x-5' : 'translate-x-1'}`} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="shrink-0 p-6 border-t border-gray-100 bg-gray-50 flex items-center justify-end gap-3 rounded-b-3xl z-10">
          <button
            onClick={onClose}
            className="px-6 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-200 bg-gray-100 rounded-xl transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-6 py-2.5 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors flex items-center gap-2 disabled:opacity-50"
          >
            <Save size={18} />
            {saving ? 'Saving...' : 'Save Permissions'}
          </button>
        </div>
      </div>
    </div>
  );
}

