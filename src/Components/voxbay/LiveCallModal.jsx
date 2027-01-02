import React, { useState, useEffect, useRef } from 'react';
import { 
  Phone, PhoneIncoming, PhoneOutgoing, PhoneOff, PhoneCall, Clock, User, 
  MapPin, Globe, BookOpen, Calendar, Tag, Shield, CheckCircle2, 
  X, Minus, Maximize2, Minimize2, Copy, Check, MessageSquare, 
  History, ExternalLink, Loader2, Sparkles, AlertCircle, PlusCircle, Layers,
  Edit2
} from 'lucide-react';
import { useLiveCall } from '../../context/LiveCallContext';
import { useApi } from '../../context/ApiContext';
import { useAuth } from '../../context/AuthContext';
import { useVoxbayCall } from '../../hooks/useVoxbayCall';
import { usePermissions } from '../../context/PermissionsContext';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { sourceOptions, programOptions } from '../utils/leadConstants';

const STATUS_OPTIONS = [
  { value: 'ENQUIRY',    label: 'Enquiry',    color: 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100' },
  { value: 'JOB_ENQUIRY', label: 'Job Enquiry', color: 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100' },
  { value: 'B2B',       label: 'B2B',        color: 'bg-violet-50 text-violet-700 border-violet-200 hover:bg-violet-100' },
  { value: 'COLD',      label: 'Cold',       color: 'bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-100' },
  { value: 'WARM',      label: 'Warm',       color: 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100' },
  { value: 'HOT',       label: 'Hot',        color: 'bg-orange-50 text-orange-700 border-orange-200 hover:bg-orange-100' },
  { value: 'CLOSED',    label: 'Closed',     color: 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100' },
  { value: 'CONVERTED', label: 'Converted',  color: 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100' },
];

// Statuses that do NOT require a mandatory follow-up date before saving
const NO_FOLLOWUP_STATUSES = ['CLOSED', 'CONVERTED', 'B2B', 'JOB_ENQUIRY'];

const PRIORITY_OPTIONS = [
  { value: 'LOW', label: 'Low', color: 'text-gray-600 bg-gray-100' },
  { value: 'MEDIUM', label: 'Medium', color: 'text-amber-700 bg-amber-100' },
  { value: 'HIGH', label: 'High', color: 'text-rose-700 bg-rose-100' },
];

export default function LiveCallModal() {
  const {
    calls,
    activeCall,
    activeCallId,
    setActiveCallId,
    isModalOpen,
    isMinimized,
    setIsMinimized,
    closeCall,
    updateCall,
    updateCallFormData,
  } = useLiveCall();

  const { authFetch, apiBaseUrl } = useApi();
  const { user } = useAuth();
  const { initiateCall } = useVoxbayCall();
  const navigate = useNavigate();

  // Local state
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isDialing, setIsDialing] = useState(false);
  const [existingLeadData, setExistingLeadData] = useState(null);
  const [pastRemarks, setPastRemarks] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [academicPrograms, setAcademicPrograms] = useState([]);
  const { hasPermission } = usePermissions();

  // Fetch academic curriculum programs from API to enrich dropdown
  useEffect(() => {
    let isMounted = true;
    if (!hasPermission('programs:view')) return;
    
    authFetch(`${apiBaseUrl}/programs/`)
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (!isMounted || !data) return;
        const list = Array.isArray(data) ? data : (data.results || []);
        setAcademicPrograms(list.map(p => ({ value: p.title || p.name, label: p.title || p.name })));
      })
      .catch(() => {});
    return () => { isMounted = false; };
  }, [authFetch, apiBaseUrl]);

  // Combined program options: standard options + database programs
  const combinedProgramOptions = React.useMemo(() => {
    const map = new Map();
    programOptions.forEach(opt => map.set(opt.value, opt.label));
    academicPrograms.forEach(opt => {
      if (opt.value && !map.has(opt.value)) {
        map.set(opt.value, opt.label);
      }
    });
    const curProg = (activeCall?.formData?.program) || existingLeadData?.program;
    if (curProg && !map.has(curProg)) {
      map.set(curProg, curProg);
    }
    return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
  }, [academicPrograms, activeCall?.formData?.program, existingLeadData?.program]);

  // Live Timer Stopwatch
  useEffect(() => {
    if (!activeCall) return;

    const calculateDuration = () => {
      if (activeCall.status === 'ready' || activeCall.status === 'idle' || activeCall.status === 'ringing') {
        return 0;
      }
      if (activeCall.status === 'ended') {
        return activeCall.duration || (activeCall.endedAt && (activeCall.connectedAt || activeCall.startedAt) ? Math.round((activeCall.endedAt - (activeCall.connectedAt || activeCall.startedAt)) / 1000) : 0);
      }
      if (activeCall.connectedAt) {
        return Math.max(0, Math.floor((Date.now() - activeCall.connectedAt) / 1000));
      }
      return 0;
    };

    setTimerSeconds(calculateDuration());

    if (activeCall.status === 'connected') {
      const interval = setInterval(() => {
        setTimerSeconds(calculateDuration());
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [activeCall?.id, activeCall?.status, activeCall?.connectedAt, activeCall?.startedAt, activeCall?.endedAt, activeCall?.duration]);

  // Handler to dial this lead directly via Voxbay
  const handleMakeCall = async (phoneToCall) => {
    const num = phoneToCall || activeCall?.phone;
    if (!num) {
      toast.error('No phone number available to call');
      return;
    }
    setIsDialing(true);
    try {
      await initiateCall(num, {
        id: existingLeadData?.id || activeCall.leadId,
        name: existingLeadData?.name || activeCall.leadName,
        status: (activeCall.formData && activeCall.formData.status) || existingLeadData?.status,
        program: existingLeadData?.program,
        interested_country: existingLeadData?.interested_country,
        interested_course: existingLeadData?.interested_course,
        location: existingLeadData?.location,
        priority: (activeCall.formData && activeCall.formData.priority) || existingLeadData?.priority,
      });
    } catch (err) {
      console.error('Call dial error:', err);
    } finally {
      setIsDialing(false);
    }
  };

  // Dynamic background verification for phone number if activeCall was marked as isNewLead
  useEffect(() => {
    if (!activeCall || !activeCall.phone || !activeCall.isNewLead) return;
    const cleanPhone = String(activeCall.phone).replace(/\D/g, '');
    if (!cleanPhone || cleanPhone.length < 10) return;

    let isMounted = true;
    const searchDigits = cleanPhone.slice(-10);

    authFetch(`${apiBaseUrl}/leads/?search=${searchDigits}`)
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (!isMounted || !data) return;
        let list = [];
        if (data.results && Array.isArray(data.results.leads)) list = data.results.leads;
        else if (data.results && Array.isArray(data.results)) list = data.results;
        else if (Array.isArray(data)) list = data;

        const match = list.find(l => {
          const lp = String(l.phone || '').replace(/\D/g, '');
          return lp.endsWith(searchDigits) || lp === cleanPhone;
        });

        if (match) {
          updateCall(activeCall.id, {
            isNewLead: false,
            leadId: match.id,
            leadName: match.name,
          });
          setExistingLeadData(match);
        }
      })
      .catch(err => console.error('[LiveCallModal] Check phone error:', err));

    return () => { isMounted = false; };
  }, [activeCall?.id, activeCall?.phone, activeCall?.isNewLead, authFetch, apiBaseUrl]);

  // Fetch full details & remarks history if it's an existing lead
  useEffect(() => {
    if (!activeCall || activeCall.isNewLead || !activeCall.leadId) {
      setExistingLeadData(null);
      setPastRemarks([]);
      return;
    }

    let isMounted = true;
    const fetchLeadDetails = async () => {
      setLoadingHistory(true);
      try {
        // 1. Fetch Lead Details
        const resLead = await authFetch(`${apiBaseUrl}/leads/${activeCall.leadId}/`);
        if (resLead.ok) {
          const data = await resLead.json();
          if (isMounted) {
            setExistingLeadData(data);
            // Pre-fill formData name, program, status and details
            updateCallFormData(activeCall.id, {
              name: activeCall.formData?.name || data.name || activeCall.leadName || '',
              status: activeCall.formData?.status || data.status || 'ENQUIRY',
              priority: activeCall.formData?.priority || data.priority || 'MEDIUM',
              program: activeCall.formData?.program !== undefined ? activeCall.formData.program : (data.program || ''),
              interested_country: activeCall.formData?.interested_country || data.interested_country || '',
              interested_course: activeCall.formData?.interested_course || data.interested_course || '',
              location: activeCall.formData?.location || data.location || '',
              source: activeCall.formData?.source || data.source || 'VOXBAY CALL',
            });
          }
        }

        // 2. Fetch Follow-up Remarks
        const resFollowups = await authFetch(`${apiBaseUrl}/followups/?lead=${activeCall.leadId}`);
        if (resFollowups.ok) {
          const data = await resFollowups.json();
          const list = data.results || data || [];
          if (isMounted) setPastRemarks(Array.isArray(list) ? list : []);
        }
      } catch (err) {
        console.error('[LiveCallModal] Error fetching lead history:', err);
      } finally {
        if (isMounted) setLoadingHistory(false);
      }
    };

    fetchLeadDetails();
    return () => { isMounted = false; };
  }, [activeCall?.id, activeCall?.leadId, activeCall?.isNewLead, authFetch, apiBaseUrl]);

  if (!isModalOpen || !activeCall) return null;

  const formData = activeCall.formData || {};

  const handleFieldChange = (field, value) => {
    updateCallFormData(activeCall.id, { [field]: value });
  };

  const handleCopyPhone = () => {
    if (activeCall?.phone) {
      navigator.clipboard.writeText(activeCall.phone);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const formatTimer = (sec) => {
    const mins = Math.floor(sec / 60);
    const remainingSec = sec % 60;
    return `${mins.toString().padStart(2, '0')}:${remainingSec.toString().padStart(2, '0')}`;
  };

  const formatPastDate = (dateStr) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  // Standard CRM Remark Formatter: [DD/MM/YYYY HH:mm] Staff Name: Remark text
  const formatRemarkText = (rawText) => {
    if (!rawText || !rawText.trim()) return '';
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = now.getFullYear();
    const hh = String(now.getHours()).padStart(2, '0');
    const min = String(now.getMinutes()).padStart(2, '0');
    const timestamp = `${dd}/${mm}/${yyyy} ${hh}:${min}`;
    const staffName = user?.first_name ? `${user.first_name} ${user.last_name || ''}`.trim() : (user?.username || 'Staff');
    return `[${timestamp}] ${staffName}: ${rawText.trim()}`;
  };

  // Computed: does this call require a mandatory followup?
  const currentStatus = formData.status || existingLeadData?.status || 'ENQUIRY';
  const followupRequired = !NO_FOLLOWUP_STATUSES.includes(currentStatus);

  // Outcome status determination
  const selectedOutcome = formData.followup_status || (formData.follow_up_date ? 'pending' : (formData.followup_done ? 'completed' : 'pending'));
  const isOutcomeCompleted = ['completed', 'contacted'].includes(selectedOutcome) || Boolean(formData.followup_done);
  const isFollowupSatisfied = !followupRequired || Boolean(formData.follow_up_date) || isOutcomeCompleted;

  const handleOutcomeChange = (val) => {
    if (val === 'completed' || val === 'contacted') {
      updateCallFormData(activeCall.id, {
        followup_status: val,
        follow_up_date: '',
        followup_done: true,
      });
    } else {
      updateCallFormData(activeCall.id, {
        followup_status: val,
        followup_done: false,
      });
    }
  };

  // Submit Handler
  const handleSave = async () => {
    if (activeCall.isNewLead && !formData.name?.trim()) {
      toast.error('Please enter a lead name');
      return;
    }

    // Validate mandatory followup (skip for terminal statuses or completed outcome)
    if (followupRequired && !formData.follow_up_date && !isOutcomeCompleted) {
      toast.error('📅 Please set a follow-up date or mark this call as "Completed" before saving.');
      return;
    }

    setSaving(true);
    try {
      const rawRemarks = formData.remarks?.trim() || '';
      const formattedRemark = rawRemarks ? formatRemarkText(rawRemarks) : '';
      const cleanPhoneDigits = String(activeCall.phone || '').replace(/\D/g, '');

      if (activeCall.isNewLead) {
        // 1. Create New Lead with formatted remarks
        const payload = {
          name: formData.name.trim(),
          phone: cleanPhoneDigits || activeCall.phone,
          status: formData.status || 'ENQUIRY',
          priority: formData.priority || 'MEDIUM',
          source: formData.source || 'VOXBAY CALL',
          program: formData.program || '',
          interested_country: formData.interested_country || '',
          interested_course: formData.interested_course || '',
          location: formData.location || '',
          remarks: formattedRemark,
          assigned_to: user?.id || null,
        };

        let res = await authFetch(`${apiBaseUrl}/leads/create/`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        let createdLead = null;
        if (!res.ok) {
          const errData = await res.json();
          // If already created by Voxbay CDR or another session, gracefully recover and patch
          if (res.status === 400 && (JSON.stringify(errData).toLowerCase().includes('already exists') || JSON.stringify(errData).toLowerCase().includes('unique'))) {
            const checkRes = await authFetch(`${apiBaseUrl}/leads/?search=${cleanPhoneDigits.slice(-10)}`);
            if (checkRes.ok) {
              const checkData = await checkRes.json();
              const list = checkData.results?.leads || checkData.results || checkData || [];
              const matched = Array.isArray(list) ? list.find(l => String(l.phone || '').replace(/\D/g, '').endsWith(cleanPhoneDigits.slice(-10))) : null;
              if (matched) {
                await authFetch(`${apiBaseUrl}/leads/${matched.id}/update/`, {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    name: formData.name.trim(),
                    status: formData.status || 'ENQUIRY',
                    priority: formData.priority || 'MEDIUM',
                    program: formData.program || '',
                    interested_country: formData.interested_country || '',
                    interested_course: formData.interested_course || '',
                    location: formData.location || '',
                    remarks: matched.remarks ? `${matched.remarks}\n\n${formattedRemark}` : formattedRemark,
                  })
                });
                createdLead = { id: matched.id, lead: matched };
              }
            }
          }
          if (!createdLead) {
            throw new Error(errData.detail || errData.message || JSON.stringify(errData) || 'Failed to create lead');
          }
        } else {
          createdLead = await res.json();
        }

        const createdId = createdLead.id || createdLead.lead?.id;
        const leadObj = createdLead.lead || createdLead;

        // For new lead: ONLY schedule a follow-up if user explicitly scheduled a follow-up date!
        // When resolving / marking as completed (no further follow-up), DO NOT CREATE A FOLLOW-UP!
        if (createdId && !isOutcomeCompleted && ['pending', 'rescheduled'].includes(selectedOutcome) && formData.follow_up_date) {
          await authFetch(`${apiBaseUrl}/followups/`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              lead: createdId,
              call_uuid: activeCall.id,
              phone_number: cleanPhoneDigits || activeCall.phone,
              name: formData.name,
              follow_up_date: formData.follow_up_date,
              follow_up_time: formData.follow_up_time || null,
              followup_type: 'call',
              status: selectedOutcome,
              priority: (formData.priority || 'medium').toLowerCase(),
              notes: formattedRemark || 'Scheduled follow-up via Live Call Dossier',
              duration: activeCall.duration || 0,
              recording_url: activeCall.recordingUrl || null,
            }),
          });
        }

        // Real-time synchronization event dispatch
        window.dispatchEvent(new CustomEvent('leadCreated', { detail: leadObj }));
        window.dispatchEvent(new CustomEvent('refreshLeads'));
        window.dispatchEvent(new CustomEvent('refreshFollowups'));

        toast.success(`🎉 Lead "${formData.name}" created successfully!`);
      } else {
        // 2. Existing Lead: Append to existing remarks in standard CRM format & Record Follow-up
        const leadId = activeCall.leadId;

        let lead = existingLeadData;
        if (!lead) {
          const leadRes = await authFetch(`${apiBaseUrl}/leads/${leadId}/`);
          if (leadRes.ok) lead = await leadRes.json();
          else if (leadRes.status !== 404) throw new Error('Could not load this lead. Please try again.');
        }

        // Not a lead this person can see: the server lets them save the outcome
        // of their own call as a follow-up, and nothing else.
        if (!lead) {
          const now = new Date();
          const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().split('T')[0];
          const isNextStep = !isOutcomeCompleted && Boolean(formData.follow_up_date);
          const res = await authFetch(`${apiBaseUrl}/followups/`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              lead: leadId,
              call_uuid: activeCall.id,
              phone_number: cleanPhoneDigits || activeCall.phone,
              name: formData.name || activeCall.leadName,
              follow_up_date: isNextStep ? formData.follow_up_date : today,
              follow_up_time: isNextStep ? formData.follow_up_time || null : null,
              followup_type: 'call',
              status: isNextStep ? 'pending' : 'completed',
              priority: (formData.priority || 'medium').toLowerCase(),
              notes: formattedRemark || 'Call outcome saved via Live Call Dossier',
              duration: activeCall.duration || 0,
              recording_url: activeCall.recordingUrl || null,
            }),
          });
          if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            throw new Error(err.error || err.detail || 'Could not save the call outcome');
          }
          window.dispatchEvent(new CustomEvent('refreshFollowups'));
          toast.success('Call saved as a follow-up. This lead is with a colleague, so its details were not changed.');
          closeCall(activeCall.id);
          return;
        }

        const existingRemarks = lead.remarks || '';
        const updatedRemarks = existingRemarks && formattedRemark
          ? `${existingRemarks}\n\n${formattedRemark}`
          : (formattedRemark || existingRemarks);

        const updatedName = (formData.name && formData.name.trim()) 
          ? formData.name.trim() 
          : (lead.name || activeCall.leadName || 'Lead');

        // Update Lead name/program/status/country/course/location/remarks
        const updatePayload = {
          name: updatedName,
          status: formData.status || lead.status,
          priority: formData.priority || lead.priority,
          program: formData.program !== undefined ? formData.program : (lead.program || ''),
          interested_country: formData.interested_country !== undefined ? formData.interested_country : (lead.interested_country || ''),
          interested_course: formData.interested_course !== undefined ? formData.interested_course : (lead.interested_course || ''),
          location: formData.location !== undefined ? formData.location : (lead.location || ''),
        };
        if (formData.source) {
          updatePayload.source = formData.source;
        }
        if (formattedRemark) {
          updatePayload.remarks = updatedRemarks;
        }

        await authFetch(`${apiBaseUrl}/leads/${leadId}/update/`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updatePayload),
        });

        // Update local call state immediately with the new lead name
        updateCall(activeCall.id, { leadName: updatedName });

        // 1. Resolve any existing pending followups for this lead directly (update in-place, DO NOT create duplicates!)
        let resolvedExistingCount = 0;
        try {
          const pendingRes = await authFetch(`${apiBaseUrl}/followups/?lead=${leadId}&status=pending`);
          if (pendingRes.ok) {
            const pendingData = await pendingRes.json();
            const pendingList = pendingData.results || pendingData || [];
            for (const pf of pendingList) {
              const existingNotes = pf.notes || '';
              const mergedNotes = formattedRemark
                ? (existingNotes && !existingNotes.includes(formattedRemark) ? `${formattedRemark}\n\n${existingNotes}` : (existingNotes || formattedRemark))
                : existingNotes;

              const updateBody = {
                status: 'completed', // Mark existing attended followup as DONE
                notes: mergedNotes,
              };
              if (activeCall.duration) updateBody.duration = activeCall.duration;
              if (activeCall.recordingUrl) updateBody.recording_url = activeCall.recordingUrl;

              await authFetch(`${apiBaseUrl}/followups/${pf.id}/`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(updateBody),
              });
              resolvedExistingCount++;
            }
          }
        } catch (_) { /* silent — don't block save */ }

        // 2. ONLY create a new Follow-Up IF the user explicitly scheduled a next follow-up with a date!
        // When resolving / marking as completed (no further follow-up), DO NOT CREATE A NEW ONE!
        if (!isOutcomeCompleted && ['pending', 'rescheduled'].includes(selectedOutcome) && formData.follow_up_date) {
          await authFetch(`${apiBaseUrl}/followups/`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              lead: leadId,
              call_uuid: activeCall.id,
              phone_number: cleanPhoneDigits || activeCall.phone,
              name: lead.name || activeCall.leadName,
              follow_up_date: formData.follow_up_date,
              follow_up_time: formData.follow_up_time || null,
              followup_type: 'call',
              status: 'pending', // Added to next date mentioned as pending
              priority: (formData.priority || 'medium').toLowerCase(),
              notes: formattedRemark || 'Scheduled follow-up via Live Call Dossier',
              duration: activeCall.duration || 0,
              recording_url: activeCall.recordingUrl || null,
            }),
          });
        }

        // Real-time synchronization event dispatch
        window.dispatchEvent(new CustomEvent('leadUpdated', { 
          detail: { 
            id: leadId, 
            name: updatedName,
            program: updatePayload.program,
            remarks: updatedRemarks, 
            status: updatePayload.status,
            priority: updatePayload.priority,
            interested_country: updatePayload.interested_country,
            interested_course: updatePayload.interested_course,
            location: updatePayload.location,
            source: updatePayload.source || lead.source,
          } 
        }));
        window.dispatchEvent(new CustomEvent('refreshLeads'));
        window.dispatchEvent(new CustomEvent('refreshFollowups'));

        toast.success(`💾 Lead "${updatedName}" updated successfully!`);
      }

      // Close this call tab
      closeCall(activeCall.id);
    } catch (err) {
      console.error('[LiveCallModal] Save error:', err);
      toast.error(err.message || 'Error saving lead details');
    } finally {
      setSaving(false);
    }
  };

  // ─────────────────────────────────────────────────────────────
  // RENDER: MINIMIZED FLOATING DOCK WIDGET
  // ─────────────────────────────────────────────────────────────
  if (isMinimized) {
    return (
      <div className="fixed bottom-6 right-6 z-[99999] flex items-center gap-3 bg-slate-900/95 border border-purple-500/40 text-white px-4 py-3 rounded-2xl shadow-2xl backdrop-blur-xl animate-bounce-short">
        <div className="relative flex items-center justify-center">
          {activeCall.status === 'connected' ? (
            <span className="relative flex h-3.5 w-3.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-emerald-500"></span>
            </span>
          ) : activeCall.status === 'ringing' ? (
            <span className="relative flex h-3.5 w-3.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-amber-500"></span>
            </span>
          ) : (activeCall.status === 'ready' || activeCall.status === 'idle') ? (
            <span className="inline-flex rounded-full h-3.5 w-3.5 bg-blue-500"></span>
          ) : (
            <span className="inline-flex rounded-full h-3.5 w-3.5 bg-slate-400"></span>
          )}
        </div>

        <div className="flex flex-col">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-purple-300">
              {activeCall.isNewLead ? '✨ New Call' : (existingLeadData?.name || activeCall.leadName)}
            </span>
            <span className="text-[11px] font-mono text-emerald-400 bg-emerald-950/60 px-1.5 py-0.5 rounded border border-emerald-800/60">
              {activeCall.status === 'ringing' ? 'Ringing...' : formatTimer(timerSeconds)}
            </span>
          </div>
          <span className="text-xs text-slate-400 font-mono">{activeCall.phone}</span>
        </div>

        {calls.length > 1 && (
          <span className="bg-purple-600 text-white text-[10px] font-black px-1.5 py-0.5 rounded-full">
            +{calls.length - 1}
          </span>
        )}

        <div className="flex items-center gap-1.5 ml-2 border-l border-slate-700/60 pl-2">
          <button
            onClick={() => setIsMinimized(false)}
            className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-300 hover:text-white transition-colors"
            title="Expand Call Dossier"
          >
            <Maximize2 size={15} />
          </button>
          <button
            onClick={() => closeCall(activeCall.id)}
            className="p-1.5 hover:bg-rose-950/60 rounded-lg text-rose-400 hover:text-rose-300 transition-colors"
            title="Dismiss Call"
          >
            <X size={15} />
          </button>
        </div>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────
  // RENDER: EXPANDED FULL LIVE CALL DOSSIER MODAL
  // ─────────────────────────────────────────────────────────────
  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 sm:p-6 bg-slate-950/70 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden transition-all">
        
        {/* ── Multi-Call Tabs (if more than 1 active call) ── */}
        {calls.length > 1 && (
          <div className="bg-slate-950 border-b border-slate-800 px-4 py-2 flex items-center gap-2 overflow-x-auto">
            <div className="flex items-center gap-1.5 text-xs text-slate-400 font-semibold mr-2 shrink-0">
              <Layers size={14} className="text-purple-400" /> Active Calls:
            </div>
            {calls.map((c, index) => {
              const isActive = c.id === activeCall.id;
              return (
                <button
                  key={c.id}
                  onClick={() => setActiveCallId(c.id)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0 transition-all ${
                    isActive
                      ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
                      : 'bg-slate-800/80 hover:bg-slate-800 text-slate-300 border border-slate-700/50'
                  }`}
                >
                  <span className={`h-2 w-2 rounded-full ${c.status === 'connected' ? 'bg-emerald-400 animate-pulse' : c.status === 'ringing' ? 'bg-amber-400' : (c.status === 'ready' || c.status === 'idle') ? 'bg-blue-400' : 'bg-slate-400'}`} />
                  <span>{c.isNewLead ? `New (${c.phone?.slice(-4) || index + 1})` : (c.leadName || c.phone)}</span>
                  <span
                    onClick={(e) => { e.stopPropagation(); closeCall(c.id); }}
                    className="hover:text-rose-200 text-slate-400 ml-1"
                  >
                    ×
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* ── Header: Glowing Gradient Live Call Bar ── */}
        <div className="bg-gradient-to-r from-slate-950 via-purple-950/80 to-slate-950 text-white p-4 sm:p-5 border-b border-purple-900/30 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className={`p-3 rounded-2xl flex items-center justify-center ${
              activeCall.callType === 'outgoing'
                ? 'bg-blue-600/30 text-blue-400 border border-blue-500/40 shadow-lg shadow-blue-500/20'
                : 'bg-purple-600/30 text-purple-300 border border-purple-500/40 shadow-lg shadow-purple-500/20'
            }`}>
              {activeCall.callType === 'outgoing' ? <PhoneOutgoing size={22} /> : <PhoneIncoming size={22} />}
            </div>

            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-lg sm:text-xl font-black text-white tracking-tight">
                  {activeCall.isNewLead 
                    ? (activeCall.callType === 'outgoing' ? '✨ New Outgoing Call' : '✨ New Incoming Lead') 
                    : (existingLeadData?.name || activeCall.leadName)}
                </span>
                
                {/* Status Indicator */}
                {activeCall.status === 'connected' ? (
                  <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-300 bg-emerald-950/80 border border-emerald-700/60 px-2.5 py-0.5 rounded-full">
                    <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
                    Live Connected
                  </span>
                ) : activeCall.status === 'ringing' ? (
                  <span className="flex items-center gap-1.5 text-xs font-bold text-amber-300 bg-amber-950/80 border border-amber-700/60 px-2.5 py-0.5 rounded-full">
                    <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
                    Ringing Agent...
                  </span>
                ) : (activeCall.status === 'ready' || activeCall.status === 'idle') ? (
                  <span className="flex items-center gap-1.5 text-xs font-bold text-blue-300 bg-blue-950/80 border border-blue-700/60 px-2.5 py-0.5 rounded-full">
                    <PhoneCall size={12} className="text-blue-400" />
                    Ready to Call
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5 text-xs font-bold text-slate-300 bg-slate-800/80 border border-slate-700 px-2.5 py-0.5 rounded-full">
                    <CheckCircle2 size={12} className="text-slate-400" />
                    {activeCall.callStatus && !['ANSWER', 'ANSWERED', 'COMPLETED'].includes(String(activeCall.callStatus).toUpperCase())
                      ? `Call Ended (${activeCall.callStatus})`
                      : 'Call Completed'}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3 mt-1 text-xs text-slate-300 font-mono">
                <span className="flex items-center gap-1 text-white font-bold bg-slate-800/80 px-2 py-0.5 rounded border border-slate-700">
                  <Phone size={11} className="text-purple-400" /> {activeCall.phone}
                </span>
                <button
                  onClick={handleCopyPhone}
                  className="hover:text-purple-300 transition-colors flex items-center gap-1"
                  title="Copy Phone"
                >
                  {copied ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                {activeCall.assignedHandler && (
                  <span className="text-slate-400 font-sans">
                    • Handler: <strong className="text-purple-300">{activeCall.assignedHandler}</strong>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Right Header: Make Call Button, Stopwatch Timer & Window Controls */}
          <div className="flex items-center gap-3 ml-auto">
            {activeCall.phone && (
              <button
                onClick={() => handleMakeCall(activeCall.phone)}
                disabled={isDialing}
                className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-600 hover:to-green-700 text-white text-xs font-black rounded-xl shadow-lg shadow-emerald-600/30 transition-all hover:scale-105 active:scale-95 disabled:opacity-50"
                title="Click to dial this lead via Voxbay"
              >
                {isDialing ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    <span>Connecting...</span>
                  </>
                ) : (
                  <>
                    <PhoneCall size={15} />
                    <span>Make Call</span>
                  </>
                )}
              </button>
            )}

            <div className="flex items-center gap-2 bg-slate-900/90 border border-purple-500/30 px-3.5 py-1.5 rounded-xl shadow-inner">
              <Clock size={15} className="text-emerald-400 animate-spin-slow" />
              <span className="font-mono text-base font-black text-emerald-400">
                {activeCall.status === 'ringing' ? 'Ringing...' : formatTimer(timerSeconds)}
              </span>
            </div>

            <button
              onClick={() => setIsMinimized(true)}
              className="p-2 hover:bg-slate-800/80 rounded-xl text-slate-400 hover:text-white transition-colors"
              title="Minimize to Floating Dock"
            >
              <Minimize2 size={17} />
            </button>

            <button
              onClick={() => closeCall(activeCall.id)}
              className="p-2 hover:bg-rose-950/70 rounded-xl text-rose-400 hover:text-rose-300 transition-colors"
              title="Dismiss Popup"
            >
              <X size={17} />
            </button>
          </div>
        </div>

        {/* ── Modal Body ── */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 bg-slate-50/50 dark:bg-slate-900/50">
          
          {/* ======================================================== */}
          {/* CASE A: FRESH / NEW LEAD CAPTURE FORM                   */}
          {/* ======================================================== */}
          {activeCall.isNewLead ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              
              {/* Left Form: Lead Information */}
              <div className="lg:col-span-7 space-y-4">
                <div className="bg-white dark:bg-slate-800/90 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-700/80 shadow-sm space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700/60 pb-2.5">
                    <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                      <User size={16} className="text-purple-600" /> New Lead Information
                    </h4>
                    {activeCall.phone && (
                      <button
                        type="button"
                        onClick={() => handleMakeCall(activeCall.phone)}
                        disabled={isDialing}
                        className="flex items-center gap-1.5 px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg shadow-sm transition-all active:scale-95 disabled:opacity-50"
                        title="Click to dial this number via Voxbay"
                      >
                        {isDialing ? <Loader2 size={12} className="animate-spin" /> : <PhoneCall size={12} />}
                        <span>Make Call</span>
                      </button>
                    )}
                  </div>

                  {/* Name Input */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Full Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.name || ''}
                      onChange={(e) => handleFieldChange('name', e.target.value)}
                      placeholder="e.g. Rahul Sharma"
                      className="w-full text-sm font-medium px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-purple-500/20 focus:border-purple-600 text-slate-900 dark:text-white outline-none transition-all"
                      autoFocus
                    />
                  </div>

                  {/* Status Selection Pills */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Lead Stage / Status
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {STATUS_OPTIONS.map(st => (
                        <button
                          key={st.value}
                          type="button"
                          onClick={() => handleFieldChange('status', st.value)}
                          className={`text-xs font-bold px-3 py-1.5 rounded-lg border transition-all ${
                            (formData.status || 'ENQUIRY') === st.value
                              ? 'bg-purple-600 text-white border-purple-600 shadow-sm'
                              : st.color
                          }`}
                        >
                          {st.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Priority Level */}
                  <div className="pt-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Priority Level
                    </label>
                    <div className="flex gap-1.5">
                      {PRIORITY_OPTIONS.map(pr => (
                        <button
                          key={pr.value}
                          type="button"
                          onClick={() => handleFieldChange('priority', pr.value)}
                          className={`flex-1 text-xs font-bold py-2 rounded-lg border text-center transition-all ${
                            (formData.priority || 'MEDIUM') === pr.value
                              ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 border-slate-900 dark:border-white shadow-sm'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-transparent hover:bg-slate-200'
                          }`}
                        >
                          {pr.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Academic Program & Course Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Academic Program
                      </label>
                      <select
                        value={formData.program || ''}
                        onChange={(e) => handleFieldChange('program', e.target.value)}
                        className="w-full text-xs font-bold p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white outline-none focus:border-purple-600 transition-all"
                      >
                        <option value="">Select Program...</option>
                        {combinedProgramOptions.map(p => (
                          <option key={p.value} value={p.value}>{p.label}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Interested Course / Stream
                      </label>
                      <input
                        type="text"
                        value={formData.interested_course || ''}
                        onChange={(e) => handleFieldChange('interested_course', e.target.value)}
                        placeholder="e.g. Nursing, German, Study Abroad"
                        className="w-full text-xs font-medium px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:border-purple-600 outline-none text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>

                  {/* Target Country & Location */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Interested Country
                      </label>
                      <input
                        type="text"
                        value={formData.interested_country || ''}
                        onChange={(e) => handleFieldChange('interested_country', e.target.value)}
                        placeholder="e.g. Germany, UK, Canada"
                        className="w-full text-xs font-medium px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:border-purple-600 outline-none text-slate-900 dark:text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Location / City
                      </label>
                      <input
                        type="text"
                        value={formData.location || ''}
                        onChange={(e) => handleFieldChange('location', e.target.value)}
                        placeholder="e.g. Kochi, Calicut, Dubai"
                        className="w-full text-xs font-medium px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:border-purple-600 outline-none text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>

                  {/* Lead Source */}
                  <div className="pt-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Lead Source
                    </label>
                    <select
                      value={formData.source || 'VOXBAY CALL'}
                      onChange={(e) => handleFieldChange('source', e.target.value)}
                      className="w-full text-xs font-bold p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white outline-none focus:border-purple-600 transition-all"
                    >
                      {sourceOptions.map(src => (
                        <option key={src.value} value={src.value}>{src.label}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Right Form: Live Remarks & Actions */}
              <div className="lg:col-span-5 flex flex-col gap-4">
                <div className="bg-white dark:bg-slate-800/90 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-700/80 shadow-sm flex-1 flex flex-col space-y-4">
                  <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2 border-b border-slate-100 dark:border-slate-700/60 pb-2.5">
                    <MessageSquare size={16} className="text-purple-600" /> Live Call Remarks & Notes
                  </h4>

                  <div className="flex-1 flex flex-col">
                    <textarea
                      value={formData.remarks || ''}
                      onChange={(e) => handleFieldChange('remarks', e.target.value)}
                      placeholder="Type conversation notes, candidate budget, background, immediate doubts, next steps..."
                      rows={6}
                      className="w-full flex-1 text-sm p-3.5 bg-purple-50/40 dark:bg-slate-900/80 border border-purple-100 dark:border-purple-900/30 rounded-xl focus:ring-2 focus:ring-purple-500/20 focus:border-purple-600 text-slate-900 dark:text-white outline-none resize-none transition-all placeholder:text-slate-400"
                    />
                  </div>

                  {/* Schedule Follow-up Section — Mandatory unless terminal status */}
                  <div className={`p-3.5 rounded-2xl border space-y-2.5 transition-all ${
                    !isFollowupSatisfied
                      ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700'
                      : isOutcomeCompleted
                        ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/60'
                        : 'bg-slate-50 dark:bg-slate-900/60 border-slate-200/70 dark:border-slate-700/50'
                  }`}>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <Calendar size={13} className={!isFollowupSatisfied ? 'text-amber-500' : isOutcomeCompleted ? 'text-emerald-500' : 'text-purple-500'} />
                        <span>Call Outcome & Next Steps</span>
                      </span>
                      {isOutcomeCompleted && (
                        <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-100/70 dark:bg-emerald-900/40 px-2 py-0.5 rounded-full flex items-center gap-1">
                          <CheckCircle2 size={10} /> No Follow-up Needed
                        </span>
                      )}
                    </label>

                    <div className="grid grid-cols-1 gap-2">
                      <select
                        value={selectedOutcome === 'contacted' ? 'completed' : selectedOutcome}
                        onChange={(e) => handleOutcomeChange(e.target.value)}
                        className="text-xs font-bold p-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-200 outline-none"
                      >
                        <option value="pending">📅 Schedule Next Follow-up</option>
                        <option value="rescheduled">🔄 Rescheduled</option>
                        <option value="completed">✅ Completed (No further follow-up)</option>
                      </select>
                    </div>

                    {isOutcomeCompleted && (
                      <div className="flex items-center gap-2 p-2 bg-white/80 dark:bg-slate-800/80 border border-emerald-200/80 dark:border-emerald-800/60 rounded-xl text-xs text-emerald-800 dark:text-emerald-200">
                        <CheckCircle2 size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>Call marked as <strong>Completed</strong>. Follow-up is resolved and moved to Past.</span>
                      </div>
                    )}

                    {['pending', 'rescheduled'].includes(selectedOutcome) && (
                      <div className="grid grid-cols-2 gap-2 mt-2">
                        <input
                          type="date"
                          value={formData.follow_up_date || ''}
                          onChange={(e) => { handleFieldChange('follow_up_date', e.target.value); handleFieldChange('followup_done', false); }}
                          className="text-xs p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 outline-none"
                        />
                        <input
                          type="time"
                          value={formData.follow_up_time || ''}
                          onChange={(e) => handleFieldChange('follow_up_time', e.target.value)}
                          className="text-xs p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 outline-none"
                        />
                      </div>
                    )}
                  </div>

                  {/* Submit Button */}
                  <button
                    onClick={handleSave}
                    disabled={saving || !isFollowupSatisfied}
                    className="w-full py-3 px-4 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-bold text-sm rounded-xl shadow-lg shadow-purple-600/30 flex items-center justify-center gap-2 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    title={!isFollowupSatisfied ? 'Set a follow-up date or mark as completed first' : ''}
                  >
                    {saving ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
                    {saving ? 'Creating Lead...' : '✨ Create Lead & Save Remarks'}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            
            /* ======================================================== */
            /* CASE B: EXISTING LEAD DOSSIER & REMARKS TIMELINE         */
            /* ======================================================== */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              
              {/* Left Column: Lead Dossier & Past Remarks History */}
              <div className="lg:col-span-7 space-y-4">
                
                {/* Lead Summary Header Card */}
                <div className="bg-white dark:bg-slate-800/90 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-700/80 shadow-sm space-y-3">
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div className="flex-1 min-w-[240px]">
                      <div className="flex items-center gap-1.5 mb-1">
                        <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1">
                          <User size={12} className="text-purple-600" /> Edit Lead Name
                        </label>
                      </div>
                      <div className="relative">
                        <input
                          type="text"
                          value={formData.name !== undefined ? formData.name : (existingLeadData?.name || activeCall.leadName || '')}
                          onChange={(e) => handleFieldChange('name', e.target.value)}
                          placeholder="Lead Name"
                          className="w-full text-base font-black px-3 py-1.5 pr-8 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-purple-500/20 focus:border-purple-600 text-slate-900 dark:text-white outline-none transition-all shadow-sm"
                        />
                        <Edit2 size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                      </div>
                      <p className="text-xs text-slate-500 font-mono mt-1">{activeCall.phone}</p>
                    </div>

                    <div className="flex items-center gap-2">
                      {activeCall.phone && (
                        <button
                          type="button"
                          onClick={() => handleMakeCall(activeCall.phone)}
                          disabled={isDialing}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg shadow-sm transition-all active:scale-95 disabled:opacity-50"
                          title="Click to dial this lead via Voxbay"
                        >
                          {isDialing ? <Loader2 size={12} className="animate-spin" /> : <PhoneCall size={12} />}
                          <span>Make Call</span>
                        </button>
                      )}
                      <span className={`text-xs font-black px-2.5 py-1 rounded-lg border ${
                        STATUS_OPTIONS.find(s => s.value === (formData.status || existingLeadData?.status || activeCall.leadDetails?.status || 'ENQUIRY'))?.color || 'bg-purple-100 text-purple-700 border-purple-200'
                      }`}>
                        {STATUS_OPTIONS.find(s => s.value === (formData.status || existingLeadData?.status || activeCall.leadDetails?.status || 'ENQUIRY'))?.label || (formData.status || existingLeadData?.status || 'ENQUIRY')}
                      </span>
                      {existingLeadData?.id && (
                        <button
                          onClick={() => window.open(`/leads/view/${existingLeadData.id}`, '_blank')}
                          className="p-1.5 text-purple-600 hover:bg-purple-50 dark:hover:bg-slate-700 rounded-lg transition-colors"
                          title="Open Full Profile"
                        >
                          <ExternalLink size={16} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* 4-Box Key Stats Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                    <div className="bg-slate-50 dark:bg-slate-900/60 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-800">
                      <p className="text-[10px] font-bold text-slate-400 uppercase">Assigned Staff</p>
                      <p className="text-xs font-bold text-purple-700 dark:text-purple-300 truncate mt-0.5">
                        {existingLeadData?.assigned_to_name || activeCall.assignedHandler || 'Unassigned'}
                      </p>
                    </div>

                    <div className="bg-slate-50 dark:bg-slate-900/60 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-800">
                      <p className="text-[10px] font-bold text-slate-400 uppercase">Country</p>
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate mt-0.5">
                        {formData.interested_country || existingLeadData?.interested_country || 'Not specified'}
                      </p>
                    </div>

                    <div className="bg-slate-50 dark:bg-slate-900/60 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-800">
                      <p className="text-[10px] font-bold text-slate-400 uppercase">Academic Program</p>
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate mt-0.5" title={formData.program || existingLeadData?.program || 'Not specified'}>
                        {formData.program || existingLeadData?.program || existingLeadData?.interested_course || 'Not specified'}
                      </p>
                    </div>

                    <div className="bg-slate-50 dark:bg-slate-900/60 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-800">
                      <p className="text-[10px] font-bold text-slate-400 uppercase">Source</p>
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate mt-0.5">
                        {formData.source || existingLeadData?.source || 'VOXBAY CALL'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Past Remarks Timeline Card */}
                <div className="bg-white dark:bg-slate-800/90 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-700/80 shadow-sm flex flex-col max-h-[360px]">
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700/60 pb-2.5 mb-3">
                    <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <History size={15} className="text-purple-600" /> Previous Remarks & Conversation History
                    </h4>
                    {loadingHistory && <Loader2 size={13} className="animate-spin text-purple-600" />}
                  </div>

                  <div className="overflow-y-auto space-y-3 pr-1 flex-1">
                    {existingLeadData?.remarks && (
                      <div className="whitespace-pre-wrap text-xs text-slate-800 dark:text-slate-200 bg-slate-50 dark:bg-slate-900/80 p-3.5 rounded-xl border border-slate-200/60 dark:border-slate-800 font-mono leading-relaxed shadow-inner">
                        {existingLeadData.remarks}
                      </div>
                    )}

                    {pastRemarks.length > 0 ? (
                      <div className="space-y-2 pt-1">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Follow-up Log</p>
                        {pastRemarks.map((rem, idx) => (
                          <div key={rem.id || idx} className="bg-slate-50 dark:bg-slate-900/60 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-800/80 text-xs">
                            <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                              <span className="text-purple-600 dark:text-purple-400 font-bold">
                                👤 {rem.assigned_to_name || rem.assigned_to?.username || 'Counselor'}
                              </span>
                              <span className="font-mono">{formatPastDate(rem.follow_up_date || rem.created_at)}</span>
                            </div>
                            <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                              {rem.notes || rem.remarks || 'No notes provided'}
                            </p>
                          </div>
                        ))}
                      </div>
                    ) : !existingLeadData?.remarks ? (
                      <div className="text-center py-6 text-slate-400 text-xs flex flex-col items-center gap-1">
                        <MessageSquare size={24} className="text-slate-300 dark:text-slate-700" />
                        No previous remarks recorded for this lead yet.
                      </div>
                    ) : null}
                  </div>
                </div>

              </div>

              {/* Right Column: Live Call Remarks & Quick Updater */}
              <div className="lg:col-span-5 flex flex-col gap-4">
                <div className="bg-white dark:bg-slate-800/90 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-700/80 shadow-sm flex-1 flex flex-col space-y-4">
                  <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2 border-b border-slate-100 dark:border-slate-700/60 pb-2.5">
                    <PlusCircle size={16} className="text-emerald-600" /> Add Live Remarks & Update Status
                  </h4>

                  {/* Status & Academic Program Selection */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Update Lead Stage / Status
                      </label>
                      <select
                        value={formData.status || existingLeadData?.status || 'ENQUIRY'}
                        onChange={(e) => handleFieldChange('status', e.target.value)}
                        className="w-full text-xs font-bold p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white outline-none focus:border-purple-600 transition-all"
                      >
                        {STATUS_OPTIONS.map(st => (
                          <option key={st.value} value={st.value}>{st.label}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Academic Program
                      </label>
                      <select
                        value={formData.program !== undefined ? formData.program : (existingLeadData?.program || '')}
                        onChange={(e) => handleFieldChange('program', e.target.value)}
                        className="w-full text-xs font-bold p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white outline-none focus:border-purple-600 transition-all"
                      >
                        <option value="">Select Program...</option>
                        {combinedProgramOptions.map(p => (
                          <option key={p.value} value={p.value}>{p.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Priority & Source Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Priority Level
                      </label>
                      <select
                        value={formData.priority || existingLeadData?.priority || 'MEDIUM'}
                        onChange={(e) => handleFieldChange('priority', e.target.value)}
                        className="w-full text-xs font-bold p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white outline-none focus:border-purple-600 transition-all"
                      >
                        {PRIORITY_OPTIONS.map(pr => (
                          <option key={pr.value} value={pr.value}>{pr.label}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Lead Source
                      </label>
                      <select
                        value={formData.source || existingLeadData?.source || 'VOXBAY CALL'}
                        onChange={(e) => handleFieldChange('source', e.target.value)}
                        className="w-full text-xs font-bold p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white outline-none focus:border-purple-600 transition-all"
                      >
                        {sourceOptions.map(src => (
                          <option key={src.value} value={src.value}>{src.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Remarks Input */}
                  <div className="flex-1 flex flex-col">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Call Remarks / Notes <span className="text-rose-500">*</span>
                    </label>
                    <textarea
                      value={formData.remarks || ''}
                      onChange={(e) => handleFieldChange('remarks', e.target.value)}
                      placeholder="Type conversation notes, candidate feedback, interest level, requirements discussed..."
                      rows={5}
                      className="w-full flex-1 text-sm p-3.5 bg-purple-50/40 dark:bg-slate-900/80 border border-purple-100 dark:border-purple-900/30 rounded-xl focus:ring-2 focus:ring-purple-500/20 focus:border-purple-600 text-slate-900 dark:text-white outline-none resize-none transition-all placeholder:text-slate-400"
                    />
                  </div>

                  {/* Pending Followups Warning */}
                  {pastRemarks.filter(r => r.status === 'pending').length > 0 && (
                    <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 p-3 rounded-xl flex items-start gap-2">
                      <AlertCircle size={16} className="text-amber-600 mt-0.5 shrink-0" />
                      <div className="text-xs text-amber-800 dark:text-amber-200">
                        <strong>Existing Follow-ups:</strong> This lead has {pastRemarks.filter(r => r.status === 'pending').length} pending follow-up(s). Saving this call will automatically resolve them as contacted.
                        <ul className="mt-1.5 list-disc list-inside opacity-80">
                          {pastRemarks.filter(r => r.status === 'pending').map(pf => (
                            <li key={pf.id}>
                              {formatPastDate(pf.follow_up_date)} (Assigned to: {pf.assigned_to_name || pf.assigned_to?.username || 'Counselor'})
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}

                  {/* Schedule Next Follow-up — Mandatory unless terminal status */}
                  <div className={`p-3.5 rounded-2xl border space-y-2.5 transition-all ${
                    !isFollowupSatisfied
                      ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700'
                      : isOutcomeCompleted
                        ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/60'
                        : 'bg-slate-50 dark:bg-slate-900/60 border-slate-200/70 dark:border-slate-700/50'
                  }`}>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <Calendar size={13} className={!isFollowupSatisfied ? 'text-amber-500' : isOutcomeCompleted ? 'text-emerald-500' : 'text-purple-500'} />
                        <span>Call Outcome & Next Steps</span>
                      </span>
                      {isOutcomeCompleted && (
                        <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-100/70 dark:bg-emerald-900/40 px-2 py-0.5 rounded-full flex items-center gap-1">
                          <CheckCircle2 size={10} /> No Follow-up Needed
                        </span>
                      )}
                    </label>

                    <div className="grid grid-cols-1 gap-2">
                      <select
                        value={selectedOutcome === 'contacted' ? 'completed' : selectedOutcome}
                        onChange={(e) => handleOutcomeChange(e.target.value)}
                        className="text-xs font-bold p-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-200 outline-none"
                      >
                        <option value="pending">📅 Schedule Next Follow-up</option>
                        <option value="rescheduled">🔄 Rescheduled</option>
                        <option value="completed">✅ Completed (No further follow-up)</option>
                      </select>
                    </div>

                    {isOutcomeCompleted && (
                      <div className="flex items-center gap-2 p-2 bg-white/80 dark:bg-slate-800/80 border border-emerald-200/80 dark:border-emerald-800/60 rounded-xl text-xs text-emerald-800 dark:text-emerald-200">
                        <CheckCircle2 size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>Call marked as <strong>Completed</strong>. Any existing pending follow-ups will be resolved and moved to Past Follow-ups.</span>
                      </div>
                    )}

                    {['pending', 'rescheduled'].includes(selectedOutcome) && (
                      <div className="grid grid-cols-2 gap-2 mt-2">
                        <input
                          type="date"
                          value={formData.follow_up_date || ''}
                          onChange={(e) => { handleFieldChange('follow_up_date', e.target.value); handleFieldChange('followup_done', false); }}
                          className="text-xs p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 outline-none"
                        />
                        <input
                          type="time"
                          value={formData.follow_up_time || ''}
                          onChange={(e) => handleFieldChange('follow_up_time', e.target.value)}
                          className="text-xs p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 outline-none"
                        />
                      </div>
                    )}
                  </div>

                  {/* Action Button */}
                  <button
                    onClick={handleSave}
                    disabled={saving || !isFollowupSatisfied}
                    className="w-full py-3 px-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-sm rounded-xl shadow-lg shadow-emerald-600/25 flex items-center justify-center gap-2 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    title={!isFollowupSatisfied ? 'Set a follow-up date or mark as completed first' : ''}
                  >
                    {saving ? <Loader2 size={18} className="animate-spin" /> : <CheckCircle2 size={18} />}
                    {saving ? 'Saving...' : '💾 Save Remarks & Update Status'}
                  </button>
                </div>
              </div>

            </div>
          )}

        </div>

      </div>
    </div>
  );
}
