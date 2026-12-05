import React, { useState, useEffect } from 'react';
import api from '../api';
import Navbar from '../components/Navbar';
import DynamicForm from '../components/DynamicForm';
import DocumentPreview from '../components/DocumentPreview';

const TEMPLATE = {
  columns: [
    { width: "45px" },   // S.No.
    { width: "120px" },  // Region
    { width: "30px" },   // Referee 1
    { width: "250px" },  // Referee 2
    { width: "100px" },  // Referee 3
    { width: "100px" }   // Selected
  ],

  rows: [
    {
      cells: [
        {
          value: "RRC 2026 in the subject of",
          colSpan: 6,
          align: "center",
          underline: true,
          bold: true,
          padding: "2px 8px",
          border: false
        }
      ]
    },
    {
      cells: [
        {
          value: "{{subjectName}}",
          colSpan: 6,
          align: "center",
          bold: true,
          underline: true,
          padding: "2px 8px",
          border: false
        }
      ]
    },
    {
      cells: [
        {
          value: "To recommend the panel of referees for award of Ph. D. (Science & Technology) Degree.",
          colSpan: 6,
          align: "center",
          bold: true,
          underline: true,
          padding: "2px 8px 20px 8px",
          border: false
        }
      ]
    },
    {
      cells: [
        {
          value: "P.HD. Scholar's Name",
          border: true,
          bold: true,
          colSpan: 2
        },
        {
          value: "{{phdScholarName}}",
          colSpan: 4,
          border: true
        }
      ]
    },
    {
      cells: [
        {
          value: "P.HD. Guide Name",
          border: true,
          bold: true,
          colSpan: 2
        },
        {
          value: "{{phdPhdGuideName}}",
          colSpan: 4,
          border: true
        }
      ]
    },
    {
      cells: [
        {
          value: "SNo",
          border: true,
          align: "center",
          bold: true,
        },
        {
          value: "Region",
          align: "center",
          border: true,
          bold: true
        },
        {
          value: "Refree Details",
          align: "center",
          border: true,
          bold: true,
          colSpan: 3
        },
        {
          value: "Selected",
          border: true,
          align: "center",
          bold: true,
          maxWidth: "25px"
        }
      ]
    },
    {
      minHeight: "130px",
      cells: [
        {
          value: "1",
          border: true,
          align: "center",
          valign: "middle",
          bold: true
        },
        {
          value: "From<br>Maharashtra",
          border: true,
          align: "center",
          valign: "middle",
          bold: true
        },
        {
          value: "{{maharashtraReferee1}}",
          border: true,
          colSpan: 3
        },
        {
          value: "",
          border: true,
          bold: true,
          maxWidth: "25px",
          refereeIndex: 1
        }
      ]
    },
    {
      minHeight: "130px",
      cells: [
        {
          value: "2",
          border: true,
          align: "center",
          valign: "middle",
          bold: true
        },
        {
          value: "From<br>Maharashtra",
          border: true,
          align: "center",
          valign: "middle",
          bold: true
        },
        {
          value: "{{maharashtraReferee2}}",
          border: true,
          colSpan: 3
        },
        {
          value: "",
          border: true,
          bold: true,
          maxWidth: "25px",
          refereeIndex: 2
        }
      ]
    },
    {
      minHeight: "130px",
      cells: [
        {
          value: "3",
          border: true,
          align: "center",
          valign: "middle",
          bold: true
        },
        {
          value: "Outside<br>Maharashtra",
          border: true,
          align: "center",
          valign: "middle",
          bold: true
        },
        {
          value: "{{outsideReferee1}}",
          border: true,
          colSpan: 3
        },
        {
          value: "",
          border: true,
          bold: true,
          maxWidth: "25px",
          refereeIndex: 3
        }
      ]
    },
    {
      minHeight: "130px",
      cells: [
        {
          value: "4",
          border: true,
          align: "center",
          valign: "middle",
          bold: true
        },
        {
          value: "Outside<br>Maharashtra",
          border: true,
          align: "center",
          valign: "middle",
          bold: true
        },
        {
          value: "{{outsideReferee2}}",
          border: true,
          colSpan: 3
        },
        {
          value: "",
          border: true,
          bold: true,
          maxWidth: "25px",
          refereeIndex: 4
        }
      ]
    },

    {
      minHeight: "10px",
      cells: [
        {
          value: "",
          border: false
        }
      ]
    },

    {
      minHeight: "125px",
      cells: [
        {
          value: "",
          border: true,
          bold: true,
          colSpan: 3
        },
        {
          value: "",
          border: true,
          bold: true,
          colSpan: 1
        },
        {
          value: "",
          border: true,
          bold: true,
          colSpan: 2
        }
      ]
    },
    {
      cells: [
        {
          value: "Chairman RRC",
          border: true,
          align: "center",
          valign: "middle",
          bold: true,
          colSpan: 3
        },
        {
          value: "Dean<br>(Faculty of Science & Technology)",
          border: true,
          align: "center",
          valign: "middle",
          bold: true,
          colSpan: 1
        },
        {
          value: "Associate Dean<br>(Faculty of Science & Technology)",
          border: true,
          align: "center",
          valign: "middle",
          bold: true,
          colSpan: 2
        }
      ]
    },
    {
      minHeight: "100px",
      cells: [
        {
          value: "",
          border: true,
          bold: true,
          colSpan: 3
        },
        {
          value: "",
          border: true,
          bold: true,
          colSpan: 1
        },
        {
          value: "",
          border: true,
          bold: true,
          colSpan: 2
        }
      ]
    },
    {
      cells: [
        {
          value: "Chairman<br>(Board of Studies)",
          align: "center",
          valign: "middle",
          border: true,
          bold: true,
          colSpan: 3
        },
        {
          value: "Internal Expert",
          align: "center",
          valign: "middle",
          border: true,
          bold: true,
          colSpan: 1
        },
        {
          value: "External Expert",
          align: "center",
          valign: "middle",
          border: true,
          bold: true,
          colSpan: 2
        }
      ]
    }
  ]
};

const INITIAL_FORM_VALUES = {
  id: null,
  subject_id: '',
  phd_scholar_name: '',
  phd_guide_name: '',
  maharashtra_referee1: '',
  maharashtra_referee2: '',
  outside_referee1: '',
  outside_referee2: '',
  ref1_name: '',
  ref1_address: '',
  ref1_email: '',
  ref1_mobile: '',
  ref2_name: '',
  ref2_address: '',
  ref2_email: '',
  ref2_mobile: '',
  ref3_name: '',
  ref3_address: '',
  ref3_email: '',
  ref3_mobile: '',
  ref4_name: '',
  ref4_address: '',
  ref4_email: '',
  ref4_mobile: '',
  pdf_file: null,
  pdf_path: '',
  verification_hash: ''
};

export default function RapcStaffDashboard() {
  const [view, setView] = useState('list'); // 'list' or 'form'
  const [subjects, setSubjects] = useState([]);
  const [records, setRecords] = useState([]);
  const [formValues, setFormValues] = useState(INITIAL_FORM_VALUES);
  const [staffFilter, setStaffFilter] = useState('me'); // 'me', 'all', or a specific staff id
  const [rapcStaffList, setRapcStaffList] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [isReadOnly, setIsReadOnly] = useState(false);
  const [reassignModal, setReassignModal] = useState(null); // { record, rejectedSlot }
  const [reassignTargetSlot, setReassignTargetSlot] = useState('');
  const [reassignLoading, setReassignLoading] = useState(false);

  const handleOpenReassign = (record, rejectedSlot) => {
    const selected = record.selected_referees || [];
    const available = [1, 2, 3, 4].filter((s) => !selected.includes(s) && record[`ref${s}_email`]);
    setReassignTargetSlot(available.length > 0 ? String(available[0]) : '');
    setReassignModal({ record, rejectedSlot, available });
  };

  const handleConfirmReassign = async () => {
    if (!reassignModal || !reassignTargetSlot) return;
    setReassignLoading(true);
    try {
      const res = await api.patch(
        `/api/records/${reassignModal.record.id}/reassign-referee`,
        { rejectedSlot: reassignModal.rejectedSlot, newSlot: Number(reassignTargetSlot) }
      );
      setRecords((prev) => prev.map((r) => (r.id === reassignModal.record.id ? res.data : r)));
      setReassignModal(null);
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to reassign referee');
    } finally {
      setReassignLoading(false);
    }
  };

  const userJson = localStorage.getItem('user');
  let currentUser = null;
  if (userJson) {
    try {
      currentUser = JSON.parse(userJson);
    } catch (e) {
      console.error(e);
    }
  }

  const [searchQuery, setSearchQuery] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Verification State
  const [verifyHashInput, setVerifyHashInput] = useState('');
  const [verifiedRecord, setVerifiedRecord] = useState(null);
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    fetchSubjects();
    fetchRecords();
    fetchRapcStaff();
  }, []);

  const fetchRapcStaff = async () => {
    try {
      const res = await api.get(`/api/users/rapc-staff?t=${Date.now()}`, {});
      setRapcStaffList(res.data);
    } catch (err) {
      console.error('Failed to fetch rapc staff', err);
    }
  };

  const fetchSubjects = async () => {
    try {
      const res = await api.get(`/api/subjects?t=${Date.now()}`, {});
      setSubjects(res.data);
    } catch (err) {
      console.error(err);
      setError('Failed to fetch subjects');
    }
  };

  const fetchRecords = async () => {
    try {
      const res = await api.get(`/api/records?t=${Date.now()}`, {});
      setRecords(res.data);
    } catch (err) {
      console.error(err);
      setError('Failed to fetch records');
    }
  };

  const handleFieldChange = (name, value) => {
    setFormValues((prev) => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSaveRecord = async () => {
    setError('');
    setSuccess('');
    try {
      const payload = new FormData();
      payload.append('subject_id', formValues.subject_id);
      payload.append('phd_scholar_name', formValues.phd_scholar_name || '');
      payload.append('phd_guide_name', formValues.phd_guide_name || '');
      if (formValues.pdf_file) {
        payload.append('pdf', formValues.pdf_file);
      }
      
      // Append individual referee fields
      ['ref1_name', 'ref1_address', 'ref1_email', 'ref1_mobile',
       'ref2_name', 'ref2_address', 'ref2_email', 'ref2_mobile',
       'ref3_name', 'ref3_address', 'ref3_email', 'ref3_mobile',
       'ref4_name', 'ref4_address', 'ref4_email', 'ref4_mobile'].forEach(field => {
        if (formValues[field]) payload.append(field, formValues[field]);
      });

      const config = {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      };

      if (formValues.id) {
        // Update existing record
        // For PUT, if sending FormData, we also send multipart
        await api.put(`/api/records/${formValues.id}`, payload, config);
        setSuccess('Record updated successfully');
        fetchRecords();
      } else {
        // Create new
        await api.post('/api/records', payload, config);
        setSuccess('Record saved successfully');
        fetchRecords();
        // Clear screen / reset form values immediately
        setFormValues(INITIAL_FORM_VALUES);
      }
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || 'Failed to save record');
    }
  };

  const handleSelectRecord = async (record) => {
    setFormValues({
      id: record.id,
      subject_id: record.subject_id || '',
      phd_scholar_name: record.phd_scholar_name || '',
      phd_guide_name: record.phd_guide_name || '',
      maharashtra_referee1: record.maharashtra_referee1 || '',
      maharashtra_referee2: record.maharashtra_referee2 || '',
      outside_referee1: record.outside_referee1 || '',
      outside_referee2: record.outside_referee2 || '',
      ref1_name: record.ref1_name || '',
      ref1_address: record.ref1_address || '',
      ref1_email: record.ref1_email || '',
      ref1_mobile: record.ref1_mobile || '',
      ref2_name: record.ref2_name || '',
      ref2_address: record.ref2_address || '',
      ref2_email: record.ref2_email || '',
      ref2_mobile: record.ref2_mobile || '',
      ref3_name: record.ref3_name || '',
      ref3_address: record.ref3_address || '',
      ref3_email: record.ref3_email || '',
      ref3_mobile: record.ref3_mobile || '',
      ref4_name: record.ref4_name || '',
      ref4_address: record.ref4_address || '',
      ref4_email: record.ref4_email || '',
      ref4_mobile: record.ref4_mobile || '',
      pdf_file: null,
      pdf_path: record.pdf_path || '',
      verification_hash: record.verification_hash || ''
    });
    const isOwner = currentUser && record.created_by === currentUser.id;
    setIsReadOnly(record.status === 'selected' || !isOwner);
    setView('form');
    setError('');
    setSuccess('');

    // Mark as read if it is a newly selected record that hasn't been opened yet AND we are the owner
    if (isOwner && record.status === 'selected' && !record.opened_by_rapc_staff) {
      try {
        const config = { headers: {} };
        await api.put(`/api/records/${record.id}/read`, {}, config);

        // Update local state to remove the "New!" indicator immediately
        setRecords(prev => prev.map(r => r.id === record.id ? { ...r, opened_by_rapc_staff: true } : r));
      } catch (err) {
        console.error("Failed to mark record as read:", err);
      }
    }
  };

  const handleResetForm = () => {
    setFormValues(INITIAL_FORM_VALUES);
    setIsReadOnly(false);
    setError('');
    setSuccess('');
  };

  const handlePrint = () => {
    window.print();
  };

  const handleGoBack = () => {
    setView('list');
    setFormValues(INITIAL_FORM_VALUES);
    setIsReadOnly(false);
    setError('');
    setSuccess('');
    setVerifyHashInput('');
    setVerifiedRecord(null);
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    if (!verifyHashInput.trim()) return;
    setVerifying(true);
    setError('');
    setSuccess('');
    setVerifiedRecord(null);
    try {
      const res = await api.get(`/api/records/verify/${verifyHashInput.trim()}`, {});
      setVerifiedRecord(res.data);
      setSuccess('Record verified successfully');
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || 'Failed to verify hash. Record not found.');
    } finally {
      setVerifying(false);
    }
  };

  // Navigation through records in form view
  const currentRecordIndex = formValues.id
    ? records.findIndex(r => r.id === formValues.id)
    : -1;

  const handleNavRecord = (rec) => {
    setFormValues({
      id: rec.id,
      subject_id: rec.subject_id || '',
      phd_scholar_name: rec.phd_scholar_name || '',
      phd_guide_name: rec.phd_guide_name || '',
      maharashtra_referee1: rec.maharashtra_referee1 || '',
      maharashtra_referee2: rec.maharashtra_referee2 || '',
      outside_referee1: rec.outside_referee1 || '',
      outside_referee2: rec.outside_referee2 || '',
      ref1_name: rec.ref1_name || '',
      ref1_address: rec.ref1_address || '',
      ref1_email: rec.ref1_email || '',
      ref1_mobile: rec.ref1_mobile || '',
      ref2_name: rec.ref2_name || '',
      ref2_address: rec.ref2_address || '',
      ref2_email: rec.ref2_email || '',
      ref2_mobile: rec.ref2_mobile || '',
      ref3_name: rec.ref3_name || '',
      ref3_address: rec.ref3_address || '',
      ref3_email: rec.ref3_email || '',
      ref3_mobile: rec.ref3_mobile || '',
      ref4_name: rec.ref4_name || '',
      ref4_address: rec.ref4_address || '',
      ref4_email: rec.ref4_email || '',
      ref4_mobile: rec.ref4_mobile || '',
      pdf_file: null,
      pdf_path: rec.pdf_path || '',
      verification_hash: rec.verification_hash || ''
    });
    const isOwner = currentUser && rec.created_by === currentUser.id;
    setIsReadOnly(rec.status === 'selected' || !isOwner);
    setError('');
    setSuccess('');
  };

  const handlePrevRecord = () => {
    if (currentRecordIndex > 0) handleNavRecord(records[currentRecordIndex - 1]);
  };

  const handleNextRecord = () => {
    if (currentRecordIndex < records.length - 1) handleNavRecord(records[currentRecordIndex + 1]);
  };

  // Find active subject name for preview
  const selectedSubject = subjects.find(s => s.id === parseInt(formValues.subject_id));

  const formatRef = (name, addr, email, mob, fallback) => {
    const parts = [];
    if (name) parts.push(name.trim());
    if (addr) parts.push(addr.trim());
    if (email) parts.push(`Email: ${email.trim()}`);
    if (mob) parts.push(`Mobile: ${mob.trim()}`);
    return parts.length ? parts.join('\n') : (fallback || '');
  };

  const previewData = {
    subjectName: selectedSubject ? selectedSubject.name : '',
    phdScholarName: formValues.phd_scholar_name,
    phdPhdGuideName: formValues.phd_guide_name,
    maharashtraReferee1: formatRef(formValues.ref1_name, formValues.ref1_address, formValues.ref1_email, formValues.ref1_mobile, formValues.maharashtra_referee1),
    maharashtraReferee2: formatRef(formValues.ref2_name, formValues.ref2_address, formValues.ref2_email, formValues.ref2_mobile, formValues.maharashtra_referee2),
    outsideReferee1: formatRef(formValues.ref3_name, formValues.ref3_address, formValues.ref3_email, formValues.ref3_mobile, formValues.outside_referee1),
    outsideReferee2: formatRef(formValues.ref4_name, formValues.ref4_address, formValues.ref4_email, formValues.ref4_mobile, formValues.outside_referee2),
    selectedReferees: formValues.id ? (records.find(r => r.id === formValues.id)?.selected_referees || []) : []
  };

  const REFEREE_TABS = [
    {
      id: 1,
      label: "Referee 1",
      sublabel: "From Maharashtra",
      fields: [
        { name: "ref1_name", label: "Referee 1 Name", type: "text", required: true },
        { name: "ref1_address", label: "Referee 1 Address", type: "textarea", required: true },
        { name: "ref1_email", label: "Referee 1 Email", type: "email", required: true },
        { name: "ref1_mobile", label: "Referee 1 Mobile No.", type: "text", required: true },
      ]
    },
    {
      id: 2,
      label: "Referee 2",
      sublabel: "From Maharashtra",
      fields: [
        { name: "ref2_name", label: "Referee 2 Name", type: "text", required: true },
        { name: "ref2_address", label: "Referee 2 Address", type: "textarea", required: true },
        { name: "ref2_email", label: "Referee 2 Email", type: "email", required: true },
        { name: "ref2_mobile", label: "Referee 2 Mobile No.", type: "text", required: true },
      ]
    },
    {
      id: 3,
      label: "Referee 3",
      sublabel: "Outside Maharashtra",
      fields: [
        { name: "ref3_name", label: "Referee 3 Name", type: "text", required: true },
        { name: "ref3_address", label: "Referee 3 Address", type: "textarea", required: true },
        { name: "ref3_email", label: "Referee 3 Email", type: "email", required: true },
        { name: "ref3_mobile", label: "Referee 3 Mobile No.", type: "text", required: true },
      ]
    },
    {
      id: 4,
      label: "Referee 4",
      sublabel: "Outside Maharashtra",
      fields: [
        { name: "ref4_name", label: "Referee 4 Name", type: "text", required: true },
        { name: "ref4_address", label: "Referee 4 Address", type: "textarea", required: true },
        { name: "ref4_email", label: "Referee 4 Email", type: "email", required: true },
        { name: "ref4_mobile", label: "Referee 4 Mobile No.", type: "text", required: true },
      ]
    }
  ];

  const FORM_SCHEMA = [
    { name: "pdf_file", label: "Upload Completed PDF (Optional)", type: "file", accept: "application/pdf" },
    { name: "subject_id", label: "Subject", type: "select", options: subjects, required: true },
    { name: "phd_scholar_name", label: "P.HD. Scholar Name", type: "text", required: true },
    { name: "phd_guide_name", label: "P.HD. Guide Name", type: "text", required: true },
  ];

  const getRecordCount = (status) => {
    const baseRecords = records.filter(rec => {
      if (staffFilter === 'me') {
        return rec.created_by === currentUser?.id;
      } else if (staffFilter !== 'all') {
        return rec.created_by === parseInt(staffFilter);
      }
      return true;
    }).filter(rec =>
      rec.phd_scholar_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      rec.phd_guide_name?.toLowerCase().includes(searchQuery.toLowerCase())
    );

    if (status === 'all') return baseRecords.length;
    return baseRecords.filter(rec => {
      const isOwner = currentUser && rec.created_by === currentUser.id;
      if (status === 'unread') return isOwner && rec.status === 'selected' && !rec.opened_by_rapc_staff;
      return rec.status === status;
    }).length;
  };

  return (
    <div className="app-container">
      <Navbar />

      {error && <div className="error-alert top-alert">{error}</div>}
      {success && <div className="success-alert top-alert">{success}</div>}

      {view === 'list' ? (
        <main className="app-workspace" style={{ gridTemplateColumns: '1fr', padding: '28px 32px' }}>
          <div className="panel-card glassmorphism">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
              <h2 className="panel-title" style={{ margin: 0 }}>Research Scholar Referee Records</h2>
              <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'nowrap' }}>
                <input
                  type="text"
                  placeholder="Search by name..."
                  className="form-control"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{ width: '200px', padding: '8px 12px', borderRadius: '20px' }}
                />
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <select
                    className="form-control"
                    value={staffFilter}
                    onChange={(e) => setStaffFilter(e.target.value)}
                    style={{ padding: '8px 12px', borderRadius: '20px', minWidth: '150px' }}
                  >
                    <option value="me">My Records</option>
                    {rapcStaffList
                      .filter(staff => staff.id !== currentUser?.id)
                      .map(staff => (
                        <option key={staff.id} value={staff.id}>
                          {staff.full_name || staff.username}
                        </option>
                      ))}
                  </select>
                </div>
                <div style={{ display: 'flex', background: 'var(--surface-light)', borderRadius: '20px', padding: '4px', gap: '4px' }}>
                  {['all', 'pending', 'selected', 'unread'].map(status => (
                    <button
                      key={status}
                      className={`btn ${statusFilter === status ? 'btn-primary' : ''}`}
                      style={{ borderRadius: '16px', padding: '6px 16px', fontSize: '0.85rem', background: statusFilter !== status ? 'transparent' : undefined, color: statusFilter !== status ? 'var(--text-secondary)' : undefined, border: 'none', cursor: 'pointer', transition: 'all 0.2s ease' }}
                      onClick={() => setStatusFilter(status)}
                    >
                      {status === 'all' ? 'All Records' : status === 'pending' ? 'Pending' : status === 'selected' ? 'Selected' : 'Unread'} ({getRecordCount(status)})
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ flexShrink: 0, whiteSpace: 'nowrap' }}
                  onClick={() => { setView('verify'); setError(''); setSuccess(''); setVerifiedRecord(null); }}
                >
                  Verify Document
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ flexShrink: 0, whiteSpace: 'nowrap' }}
                  onClick={() => { setView('form'); handleResetForm(); }}
                >
                  + Add Referee Record
                </button>
              </div>
            </div>

            <div className="table-responsive">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>P.HD. Scholar Name</th>
                    <th>P.HD. Guide Name</th>
                    <th>Subject</th>
                    <th>Status</th>
                    <th>Selected Referees</th>
                    <th>Created At</th>
                    <th>Confirmed At</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {records
                    .filter(rec => {
                      if (staffFilter === 'me') {
                        if (rec.created_by !== currentUser?.id) return false;
                      } else if (staffFilter !== 'all') {
                        if (rec.created_by !== parseInt(staffFilter)) return false;
                      }

                      if (statusFilter === 'all') return true;
                      const isOwner = currentUser && rec.created_by === currentUser.id;
                      if (statusFilter === 'unread') return isOwner && rec.status === 'selected' && !rec.opened_by_rapc_staff;
                      return rec.status === statusFilter;
                    })
                    .filter(rec =>
                      rec.phd_scholar_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                      rec.phd_guide_name?.toLowerCase().includes(searchQuery.toLowerCase())
                    )
                    .map((rec) => {
                      const isOwner = currentUser && rec.created_by === currentUser.id;
                      const isUnread = isOwner && rec.status === 'selected' && !rec.opened_by_rapc_staff;
                      return (
                        <tr key={rec.id} style={{ backgroundColor: isUnread ? 'rgba(217, 45, 32, 0.05)' : 'transparent' }}>
                          <td style={{ fontWeight: isUnread ? '700' : '500' }}>
                            {rec.phd_scholar_name || 'Unnamed P.HD. Scholar'}
                            {isUnread && (
                              <span style={{ marginLeft: '8px', background: '#d92d20', color: '#fff', fontSize: '0.7rem', padding: '2px 6px', borderRadius: '12px', fontWeight: 'bold' }}>NEW!</span>
                            )}
                          </td>
                          <td>{rec.phd_guide_name || '-'}</td>
                          <td>{rec.subject_name || '-'}</td>
                          <td>
                            <span className={`status-badge ${rec.status}`}>
                              {rec.status.toUpperCase()}
                            </span>
                          </td>
                          <td>
                            {rec.selected_referees && rec.selected_referees.length > 0 ? (
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                                {[...rec.selected_referees].sort().map((slot) => (
                                  <span
                                    key={slot}
                                    style={{
                                      fontSize: '0.75rem',
                                      padding: '2px 6px',
                                      borderRadius: '4px',
                                      background: '#f1f5f9',
                                      color: '#475569',
                                      fontWeight: 600,
                                    }}
                                  >
                                    #{slot}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span style={{ color: 'var(--muted)' }}>None</span>
                            )}
                          </td>
                          <td>
                            {new Date(rec.created_at).toLocaleString(undefined, {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </td>
                          <td>
                            {rec.status === 'selected' && rec.updated_at
                              ? new Date(rec.updated_at).toLocaleString(undefined, {
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                              : '-'}
                          </td>
                          <td>
                            <button
                              className="btn btn-sm btn-secondary"
                              onClick={() => handleSelectRecord(rec)}
                            >
                              {rec.status === 'selected' || (!currentUser || rec.created_by !== currentUser.id) ? 'View' : 'View / Edit'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  {records
                    .filter(rec => {
                      if (staffFilter === 'me') {
                        if (rec.created_by !== currentUser?.id) return false;
                      } else if (staffFilter !== 'all') {
                        if (rec.created_by !== parseInt(staffFilter)) return false;
                      }

                      if (statusFilter === 'all') return true;
                      const isOwner = currentUser && rec.created_by === currentUser.id;
                      if (statusFilter === 'unread') return isOwner && rec.status === 'selected' && !rec.opened_by_rapc_staff;
                      return rec.status === statusFilter;
                    })
                    .filter(rec =>
                      rec.phd_scholar_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                      rec.phd_guide_name?.toLowerCase().includes(searchQuery.toLowerCase())
                    ).length === 0 && (
                      <tr>
                        <td colSpan="8" style={{ textAlign: 'center', padding: '32px', color: 'var(--muted)' }}>
                          {statusFilter === 'all'
                            ? 'No records found.'
                            : `No ${statusFilter} records found.`}
                        </td>
                      </tr>
                    )}
                </tbody>
              </table>
            </div>
          </div>
        </main>
      ) : view === 'verify' ? (
        <main className="app-workspace">
          <section className="control-panel" style={{ width: '100%', maxWidth: '800px', margin: '0 auto', gridColumn: '1 / -1' }}>
            <div className="panel-card glassmorphism">
              <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginBottom: '20px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleGoBack}
                  style={{ padding: '8px 12px' }}
                >
                  ← Back
                </button>
                <h2 className="panel-title" style={{ margin: 0 }}>Verify Record Hash</h2>
              </div>

              <form onSubmit={handleVerify} className="admin-form" style={{ display: 'flex', gap: '10px', marginTop: '20px' }}>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Enter Verification Hash..."
                  value={verifyHashInput}
                  onChange={(e) => setVerifyHashInput(e.target.value)}
                  required
                  style={{ flex: 1 }}
                />
                <button type="submit" className="btn btn-primary" disabled={verifying}>
                  {verifying ? 'Verifying...' : 'Verify'}
                </button>
              </form>

              {verifiedRecord && (
                <div style={{ marginTop: '30px', padding: '20px', background: 'rgba(3, 152, 85, 0.05)', border: '1px solid rgba(3, 152, 85, 0.2)', borderRadius: '12px' }}>
                  <h4 style={{ color: '#039855', marginTop: 0 }}>✅ Authentic Record Found</h4>
                  <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <p><strong>P.HD. Scholar:</strong> {verifiedRecord.phd_scholar_name}</p>
                    <p><strong>P.HD. Guide:</strong> {verifiedRecord.phd_guide_name}</p>
                    <p><strong>Subject:</strong> {verifiedRecord.subject_name || '-'}</p>
                    <p><strong>Status:</strong> {verifiedRecord.status.toUpperCase()}</p>
                    <p><strong>Selected Referees:</strong> {verifiedRecord.selected_referees?.length > 0 ? verifiedRecord.selected_referees.join(', ') : 'None'}</p>
                    <p><strong>Generated At:</strong> {new Date(verifiedRecord.updated_at).toLocaleString()}</p>
                  </div>

                  <div style={{ marginTop: '30px' }}>
                    {verifiedRecord.pdf_path ? (
                      <iframe src={`${import.meta.env.VITE_API_URL || ''}/uploads/${verifiedRecord.pdf_path}`} style={{ width: '100%', minHeight: '400px', height: '60vh', border: 'none', borderRadius: '8px', background: '#fff' }} title="PDF Preview" />
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%', background: '#fff', padding: '20px', borderRadius: '8px', color: '#000' }}>
                        <DocumentPreview
                          template={TEMPLATE}
                          data={{
                            subjectName: verifiedRecord.subject_name || '',
                            phdScholarName: verifiedRecord.phd_scholar_name || '',
                            phdPhdGuideName: verifiedRecord.phd_guide_name || '',
                            maharashtraReferee1: verifiedRecord.maharashtra_referee1 || '',
                            maharashtraReferee2: verifiedRecord.maharashtra_referee2 || '',
                            outsideReferee1: verifiedRecord.outside_referee1 || '',
                            outsideReferee2: verifiedRecord.outside_referee2 || '',
                            selectedReferees: verifiedRecord.selected_referees || []
                          }}
                        />
                        {verifiedRecord.verification_hash && (
                          <div style={{ marginTop: '20px', textAlign: 'center', color: '#d92d20', fontWeight: 'bold', fontSize: '14px' }}>
                            Approved by VC<br />
                            {verifiedRecord.verification_hash}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </section>
        </main>
      ) : (
        <main className="app-workspace">
          <section className="control-panel">
            <div className="panel-card glassmorphism">
              <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginBottom: '20px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleGoBack}
                  style={{ padding: '8px 12px' }}
                >
                  ← Back
                </button>
                <h2 className="panel-title" style={{ margin: 0 }}>
                  {formValues.id ? 'Edit Referee Record' : 'Create Referee Record'}
                </h2>
              </div>
              {isReadOnly && (
                <div style={{
                  background: 'rgba(239,68,68,0.1)',
                  border: '1px solid rgba(239,68,68,0.3)',
                  borderRadius: '8px',
                  padding: '10px 14px',
                  marginBottom: '16px',
                  color: 'var(--error, #ef4444)',
                  fontSize: '0.875rem',
                  fontWeight: '600'
                }}>
                  🔒 This record is finalized and cannot be edited.
                </div>
              )}

              <DynamicForm
                schema={FORM_SCHEMA}
                refereeTabs={REFEREE_TABS}
                values={formValues}
                onChange={handleFieldChange}
                onSave={handleSaveRecord}
                onReset={handleResetForm}
                readOnly={isReadOnly}
              />
            </div>
          </section>

          <section className="preview-panel">
            <div className="preview-toolbar">
              <h2>Live Print Preview</h2>
            </div>
            <div className="preview-container glassmorphism">
              {formValues.pdf_file ? (
                <iframe
                  id="pdf-frame"
                  src={URL.createObjectURL(formValues.pdf_file)}
                  style={{ width: '100%', height: '600px', border: 'none', borderRadius: '8px' }}
                  title="PDF Live Preview"
                />
              ) : formValues.pdf_path ? (
                <iframe id="pdf-frame" src={`${import.meta.env.VITE_API_URL || ''}/uploads/${formValues.pdf_path}`} style={{ width: '100%', minHeight: '400px', height: '60vh', border: 'none', borderRadius: '8px' }} title="PDF Preview" />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
                  <DocumentPreview
                    template={TEMPLATE}
                    data={previewData}
                  />
                  {formValues.verification_hash && (
                    <div style={{ marginTop: '20px', textAlign: 'center', color: '#d92d20', fontWeight: 'bold', fontSize: '14px' }}>
                      Approved by VC<br />
                      {formValues.verification_hash}
                    </div>
                  )}
                </div>
              )}
            </div>
            <div className="no-print" style={{ textAlign: 'center', marginTop: '20px' }}>
              {(formValues.pdf_path || formValues.pdf_file) ? (
                <button className="btn btn-primary" onClick={() => document.getElementById('pdf-frame')?.contentWindow?.print()}>Print Document</button>
              ) : (
                <button className="btn btn-primary" onClick={handlePrint}>Print Document</button>
              )}
            </div>
            {formValues.id && (
              <div className="no-print" style={{ display: 'flex', gap: '10px', alignItems: 'center', justifyContent: 'center', marginTop: '10px' }}>
                <button
                  className="btn btn-secondary"
                  onClick={handlePrevRecord}
                  disabled={currentRecordIndex <= 0}
                  style={{ flex: 1 }}
                >
                  ← Previous
                </button>
                <span style={{ fontSize: '0.85rem', color: 'var(--muted)', whiteSpace: 'nowrap', fontWeight: '600' }}>
                  {currentRecordIndex + 1} / {records.length}
                </span>
                <button
                  className="btn btn-secondary"
                  onClick={handleNextRecord}
                  disabled={currentRecordIndex >= records.length - 1}
                  style={{ flex: 1 }}
                >
                  Next →
                </button>
              </div>
            )}
          </section>
        </main>
      )}

      {reassignModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '16px',
          }}
        >
          <div className="panel-card glassmorphism" style={{ maxWidth: '460px', width: '100%' }}>
            <h3 className="panel-title" style={{ marginTop: 0 }}>
              Reassign Rejected Referee
            </h3>
            <p style={{ fontSize: '0.9rem', color: 'var(--muted)', marginBottom: '16px' }}>
              Referee #{reassignModal.rejectedSlot} rejected the invite for{' '}
              <strong>{reassignModal.record.phd_scholar_name || `Record #${reassignModal.record.id}`}</strong>.
              Whom would you like to assign it to next?
            </p>

            {reassignModal.available.length === 0 ? (
              <p style={{ color: '#991b1b', fontSize: '0.9rem', marginBottom: '16px' }}>
                No other unselected referees with an email are available on this record.
              </p>
            ) : (
              <div className="form-group" style={{ marginBottom: '18px' }}>
                <label className="form-label">Select Next Referee</label>
                <select
                  className="form-control"
                  value={reassignTargetSlot}
                  onChange={(e) => setReassignTargetSlot(e.target.value)}
                >
                  {reassignModal.available.map((s) => (
                    <option key={s} value={s}>
                      #{s} — {reassignModal.record[`ref${s}_name`] || 'Unnamed'} ({reassignModal.record[`ref${s}_email`]})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setReassignModal(null)}
                disabled={reassignLoading}
              >
                Cancel
              </button>
              {reassignModal.available.length > 0 && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleConfirmReassign}
                  disabled={reassignLoading || !reassignTargetSlot}
                >
                  {reassignLoading ? 'Assigning...' : 'Assign & Send Invite'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
export { TEMPLATE };

