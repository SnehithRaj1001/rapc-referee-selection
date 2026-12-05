import React, { useState, useEffect } from 'react';
import api from '../api';
import Navbar from '../components/Navbar';
import DocumentPreview from '../components/DocumentPreview';
import PdfEditor from '../components/PdfEditor';
import { TEMPLATE } from './RapcStaffDashboard';

export default function VCDashboard() {
  const [view, setView] = useState('list'); // 'list' | 'detail'
  const [records, setRecords] = useState([]);
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [statusFilter, setStatusFilter] = useState('pending');
  const [facultyFilter, setFacultyFilter] = useState('all');
  const [faculties, setFaculties] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRefs, setSelectedRefs] = useState([]);
  const [stampData, setStampData] = useState([]); // array of stamp positions
  const [currentHash, setCurrentHash] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [hasVerified, setHasVerified] = useState(false);

  useEffect(() => {
    fetchRecords();
    api.get('/api/subjects')
      .then(res => {
        const list = [...new Set((res.data || []).map(s => s.faculty).filter(Boolean))].sort();
        setFaculties(list);
      })
      .catch(() => {});
    
    const intervalId = setInterval(() => {
      fetchRecords();
    }, 5000);
    
    return () => clearInterval(intervalId);
  }, []);

  useEffect(() => {
    if (selectedRecord) {
      setSelectedRefs(selectedRecord.selected_referees || []);
      setStampData([]);
      setCurrentHash('');
    } else {
      setSelectedRefs([]);
      setStampData([]);
      setCurrentHash('');
      setHasVerified(false);
    }
    setError('');
    setSuccess('');
  }, [selectedRecord]);

  // Generate 128-bit hash when conditions are met
  useEffect(() => {
    const generate128BitHash = () => {
      const array = new Uint8Array(16);
      window.crypto.getRandomValues(array);
      return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
    };

    if (stampData.length === 2 && !currentHash) {
      setCurrentHash(generate128BitHash());
    } else if (stampData.length < 2 && !selectedRecord?.verification_hash && !selectedRefs.length) {
      setCurrentHash('');
    }
  }, [stampData]);

  useEffect(() => {
    const generate128BitHash = () => {
      const array = new Uint8Array(16);
      window.crypto.getRandomValues(array);
      return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
    };

    if (selectedRefs.length === 2 && !currentHash) {
      setCurrentHash(generate128BitHash());
    } else if (selectedRefs.length < 2 && !selectedRecord?.verification_hash && !stampData.length) {
      setCurrentHash('');
    }
  }, [selectedRefs]);

  const fetchRecords = async () => {
    try {
      const res = await api.get('/api/records', {});
      setRecords(res.data);
    } catch (err) {
      console.error(err);
      setError('Failed to fetch records');
    }
  };

  const handleOpenRecord = (record) => {
    setSelectedRecord(record);
    setView('detail');
    setError('');
    setSuccess('');
  };

  const handleGoBack = () => {
    setView('list');
    setSelectedRecord(null);
    setError('');
    setSuccess('');
  };

  // Only toggles local state — does NOT auto-save
  const handleToggleReferee = (num) => {
    if (!selectedRecord) return;
    setError('');
    setSuccess('');

    if (selectedRefs.includes(num)) {
      setSelectedRefs(prev => prev.filter(n => n !== num));
    } else {
      // Rule: if any one is selected from 1 and 2, disable/disallow the other
      if ((num === 1 && selectedRefs.includes(2)) || (num === 2 && selectedRefs.includes(1))) {
        setError('Only one referee can be selected from 1 and 2.');
        return;
      }
      if (selectedRefs.length >= 2) {
        setError('You can select a maximum of 2 referees.');
        return;
      }
      setSelectedRefs(prev => [...prev, num]);
    }
  };

  const hasOutsideReferee = selectedRefs.some(n => n === 3 || n === 4);
  const isSelectionValid = selectedRefs.length === 2 && hasOutsideReferee;

  const handleConfirm = async () => {
    const isPdfUpload = !!selectedRecord.pdf_path;

    if (selectedRefs.length !== 2) {
      setError('Please select exactly 2 referees before confirming.');
      return;
    }
    if (!hasOutsideReferee) {
      setError('At least one referee must be selected from outside Maharashtra (Referee 3 or 4).');
      return;
    }
    if (isPdfUpload && stampData.length !== 3) {
      setError('Please place exactly 2 approval ticks and 1 approval stamp on the PDF before confirming.');
      return;
    }
    if (!hasVerified) {
      setError('Please check the box confirming you have verified the record.');
      return;
    }

    setSaving(true);
    setError('');
    setSuccess('');
    try {
      let res;
      if (isPdfUpload) {
        res = await api.post(
          `/api/records/${selectedRecord.id}/stamp`,
          { stamps: stampData, verificationHash: currentHash, is_verified: hasVerified, selected_referees: selectedRefs },
          {}
        );
      } else {
        res = await api.put(
          `/api/records/${selectedRecord.id}`,
          { status: 'selected', selected_referees: selectedRefs, verificationHash: currentHash, is_verified: hasVerified },
          {}
        );
      }
      await fetchRecords();
      setSelectedRecord(res.data);
      setSuccess('Referee panel confirmed & approved!');
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || 'Failed to save selection');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setSelectedRefs(selectedRecord?.selected_referees || []);
    setStampData([]);
    setError('');
    setSuccess('');
  };

  const handlePrint = () => window.print();

  const facultyOptions = faculties.length > 0
    ? faculties
    : [...new Set(records.map(r => r.subject_faculty).filter(Boolean))].sort();

  // Navigation — only through the currently-filtered list
  const filteredRecords = records.filter(rec => {
    const matchesStatus = statusFilter === 'all' ? true : rec.status === statusFilter;
    const matchesFaculty = facultyFilter === 'all' ? true : rec.subject_faculty === facultyFilter;
    const matchesSearch = rec.phd_scholar_name?.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          rec.phd_guide_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          rec.subject_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          (rec.created_by_name || rec.created_by_username)?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesStatus && matchesFaculty && matchesSearch;
  });

  const currentIndex = selectedRecord
    ? records.findIndex(r => r.id === selectedRecord.id)
    : -1;

  const handlePrev = () => {
    if (currentIndex > 0) handleOpenRecord(records[currentIndex - 1]);
  };

  const handleNext = () => {
    if (currentIndex < records.length - 1) handleOpenRecord(records[currentIndex + 1]);
  };

  const previewData = selectedRecord ? {
    subjectName: selectedRecord.subject_name || '',
    phdScholarName: selectedRecord.phd_scholar_name || '',
    phdPhdGuideName: selectedRecord.phd_guide_name || '',
    maharashtraReferee1: selectedRecord.maharashtra_referee1 || '',
    maharashtraReferee2: selectedRecord.maharashtra_referee2 || '',
    outsideReferee1: selectedRecord.outside_referee1 || '',
    outsideReferee2: selectedRecord.outside_referee2 || '',
    selectedReferees: selectedRefs,
  } : null;

  const isFinalized = selectedRecord?.status === 'selected';
  const hasChanges = selectedRecord && (
    (selectedRecord.pdf_path && stampData.length > 0) ||
    (!selectedRecord.pdf_path && JSON.stringify([...selectedRefs].sort()) !== JSON.stringify([...(selectedRecord.selected_referees || [])].sort()))
  );
  const displayHash = selectedRecord?.verification_hash || currentHash;

  const getRecordCount = (status) => {
    const baseRecords = records.filter(rec => 
      rec.phd_scholar_name?.toLowerCase().includes(searchQuery.toLowerCase()) || 
      rec.phd_guide_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      rec.subject_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (rec.created_by_name || rec.created_by_username)?.toLowerCase().includes(searchQuery.toLowerCase())
    );
    if (status === 'all') return baseRecords.length;
    return baseRecords.filter(rec => rec.status === status).length;
  };

  return (
    <div className="app-container">
      <Navbar />

      {error && <div className="error-alert top-alert">{error}</div>}
      {success && <div className="success-alert top-alert">{success}</div>}

      {view === 'list' ? (
        /* ── LIST VIEW ── */
        <main className="app-workspace" style={{ gridTemplateColumns: '1fr', padding: '28px 32px' }}>
          <div className="panel-card glassmorphism">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
              <h2 className="panel-title" style={{ margin: 0 }}>All Referee Records</h2>
              <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'nowrap' }}>
                <input
                  type="text"
                  placeholder="Search by name..."
                  className="form-control"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{ width: '200px', padding: '8px 12px', borderRadius: '20px' }}
                />
                <select
                  className="form-control"
                  value={facultyFilter}
                  onChange={(e) => setFacultyFilter(e.target.value)}
                  style={{ width: '200px', padding: '8px 12px', borderRadius: '20px' }}
                >
                  <option value="all">All Faculties</option>
                  {facultyOptions.map(fac => (
                    <option key={fac} value={fac}>{fac}</option>
                  ))}
                </select>
                <div style={{ display: 'flex', background: 'var(--surface-light)', borderRadius: '20px', padding: '4px', gap: '4px' }}>
                  {['all', 'pending', 'selected'].map(status => (
                    <button
                      key={status}
                      className={`btn ${statusFilter === status ? 'btn-primary' : ''}`}
                      style={{ borderRadius: '16px', padding: '6px 16px', fontSize: '0.85rem', background: statusFilter !== status ? 'transparent' : undefined, color: statusFilter !== status ? 'var(--text-secondary)' : undefined, border: 'none', cursor: 'pointer', transition: 'all 0.2s ease' }}
                      onClick={() => setStatusFilter(status)}
                    >
                      {status === 'all' ? 'All Records' : status === 'pending' ? 'Pending' : 'Selected'} ({getRecordCount(status)})
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="table-responsive">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Faculty Name</th>
                    <th>Subject</th>
                    <th>P.HD. Scholar Name</th>
                    <th>P.HD. Guide Name</th>
                    <th>Status</th>
                    <th>Referees Selected</th>
                    <th>Created At</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRecords.map((rec) => (
                    <tr key={rec.id}>
                      <td style={{ fontWeight: '600' }}>{rec.created_by_name || rec.created_by_username || '-'}</td>
                      <td>{rec.subject_name || '-'}</td>
                      <td style={{ fontWeight: '700' }}>{rec.phd_scholar_name || 'Unnamed P.HD. Scholar'}</td>
                      <td>{rec.phd_guide_name || '-'}</td>
                      <td>
                        <span className={`status-badge ${rec.status}`}>
                          {rec.status.toUpperCase()}
                        </span>
                      </td>
                      <td>
                        {rec.selected_referees && rec.selected_referees.length > 0
                          ? [...rec.selected_referees].sort().map(slot => rec[`ref${slot}_name`] || `#${slot}`).join(', ')
                          : <span style={{ color: 'var(--muted)' }}>None</span>}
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
                        <button
                          className="btn btn-sm btn-secondary"
                          onClick={() => handleOpenRecord(rec)}
                        >
                          {rec.status === 'selected' ? 'View' : 'Review'}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredRecords.length === 0 && (
                    <tr>
                      <td colSpan="8" className="text-center" style={{ padding: '32px', color: 'var(--muted)' }}>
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
      ) : (
        /* ── DETAIL VIEW ── */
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
                <h2 className="panel-title" style={{ margin: 0 }}>Review Record</h2>
              </div>

              <div className="action-card" style={{ marginTop: 0 }}>
                <h3>Record Details</h3>
                <p><strong>P.HD. Scholar:</strong> {selectedRecord?.phd_scholar_name}</p>
                <p><strong>P.HD. Guide:</strong> {selectedRecord?.phd_guide_name}</p>
                <p><strong>Subject:</strong> {selectedRecord?.subject_name || '-'}</p>
                <p>
                  <strong>Status:</strong>{' '}
                  <span className={`status-badge ${selectedRecord?.status}`}>
                    {selectedRecord?.status.toUpperCase()}
                  </span>
                </p>

                <div style={{ marginTop: '8px' }}>
                  {!selectedRecord.pdf_path ? (
                    <>
                      <p style={{ fontSize: '0.84rem', color: 'var(--muted)', marginBottom: '4px' }}>
                        Referees selected: <strong>{selectedRefs.length} / 2</strong>
                      </p>
                      {selectedRefs.length > 0 && (
                        <p style={{ fontSize: '0.84rem', color: 'var(--muted)' }}>
                          Selected nos: <strong>{[...selectedRefs].sort().join(', ')}</strong>
                        </p>
                      )}
                    </>
                  ) : (
                    <p style={{ fontSize: '0.84rem', color: 'var(--muted)', marginBottom: '4px' }}>
                      PDF Document attached.
                    </p>
                  )}
                </div>

                {isFinalized && (
                  <p>
                    <strong>Verified:</strong>{' '}
                    {selectedRecord?.is_verified ? <span style={{ color: '#039855', fontWeight: 'bold' }}>✓ Yes</span> : <span style={{ color: 'var(--muted)' }}>No</span>}
                  </p>
                )}

                {!isFinalized && !selectedRecord?.pdf_path && (
                  <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <p style={{ margin: 0, fontSize: '0.9rem', fontWeight: '600' }}>Select exactly 2 referees from the options below:</p>
                    <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
                      {[1, 2, 3, 4].map(num => {
                        const isChecked = selectedRefs.includes(num);
                        const isDisabled = !isChecked && ((num === 1 && selectedRefs.includes(2)) || (num === 2 && selectedRefs.includes(1)) || selectedRefs.length >= 2);
                        return (
                          <label key={num} style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: isDisabled ? 'not-allowed' : 'pointer', fontSize: '0.9rem', opacity: isDisabled ? 0.5 : 1 }}>
                            <input 
                              type="checkbox" 
                              checked={isChecked}
                              disabled={isDisabled}
                              onChange={() => handleToggleReferee(num)}
                              style={{ cursor: isDisabled ? 'not-allowed' : 'pointer', width: '16px', height: '16px' }}
                            />
                            {num}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                {!isFinalized && (
                  <div style={{ marginTop: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <input 
                      type="checkbox" 
                      id="verify-check" 
                      checked={hasVerified} 
                      onChange={(e) => setHasVerified(e.target.checked)} 
                      style={{ cursor: 'pointer', width: '16px', height: '16px' }}
                    />
                    <label htmlFor="verify-check" style={{ fontSize: '0.9rem', cursor: 'pointer', fontWeight: '600' }}>
                      {selectedRefs.length === 2 
                        ? `Sr. No. ${[...selectedRefs].sort((a, b) => a - b)[0]} and ${[...selectedRefs].sort((a, b) => a - b)[1]} are approved. Remaining failing which as in order.`
                        : 'I have verified the record.'}
                    </label>
                  </div>
                )}

                {!isFinalized && (
                  <div style={{ display: 'flex', gap: '10px', marginTop: '16px' }}>
                    <button
                      className="btn btn-success"
                      onClick={handleConfirm}
                      disabled={saving || !isSelectionValid || (selectedRecord?.pdf_path && stampData.length !== 3) || !hasVerified}
                      style={{ flex: 1 }}
                    >
                      {saving ? 'Confirming…' : '✔ Confirm Selection'}
                    </button>
                    {hasChanges && (
                      <button
                        className="btn btn-secondary"
                        onClick={handleReset}
                        disabled={saving}
                        style={{ flexShrink: 0, padding: '10px 16px' }}
                      >
                        Reset
                      </button>
                    )}
                  </div>
                )}

                {isFinalized && (
                  <div style={{
                    marginTop: '12px',
                    padding: '10px 14px',
                    background: 'rgba(3,152,85,0.08)',
                    border: '1px solid rgba(3,152,85,0.25)',
                    borderRadius: '8px',
                    fontSize: '0.85rem',
                    color: '#039855',
                    fontWeight: '600'
                  }}>
                    ✅ This panel has been finalized.
                  </div>
                )}
              </div>
            </div>
          </section>

          <section className="preview-panel">
            <div className="preview-toolbar">
              <h2>Live Print Preview</h2>
            </div>
            <div className="preview-container glassmorphism">
              {selectedRecord && (
                selectedRecord.pdf_path ? (
                  isFinalized ? (
                    <iframe src={`${import.meta.env.VITE_API_URL || ''}/uploads/${selectedRecord.pdf_path}`} style={{ width: '100%', minHeight: '400px', height: '60vh', border: 'none', borderRadius: '8px' }} title="PDF Preview" />
                  ) : (
                    <PdfEditor 
                      pdfUrl={`${import.meta.env.VITE_API_URL || ''}/uploads/${selectedRecord.pdf_path}`} 
                      onStampPlace={setStampData} 
                      verificationHash={currentHash} 
                      selectedReferees={selectedRefs}
                      onToggleReferee={handleToggleReferee}
                    />
                  )
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
                    <DocumentPreview
                      template={TEMPLATE}
                      data={previewData}
                      onSelectReferee={isFinalized ? undefined : handleToggleReferee}
                    />
                    {(selectedRecord?.verification_hash || currentHash) && (
                      <div style={{ marginTop: '20px', textAlign: 'center', color: '#d92d20', fontWeight: 'bold', fontSize: '14px' }}>
                        Approved by VC<br />
                        {selectedRecord?.verification_hash || currentHash}
                      </div>
                    )}
                  </div>
                )
              )}
            </div>
            <div className="no-print" style={{ display: 'flex', gap: '10px', alignItems: 'center', justifyContent: 'center' }}>
              <button
                className="btn btn-secondary"
                onClick={handlePrev}
                disabled={currentIndex <= 0}
                style={{ flex: 1 }}
              >
                ← Previous
              </button>
              <span style={{ fontSize: '0.85rem', color: 'var(--muted)', whiteSpace: 'nowrap', fontWeight: '600' }}>
                {currentIndex + 1} / {records.length}
              </span>
              <button
                className="btn btn-secondary"
                onClick={handleNext}
                disabled={currentIndex >= records.length - 1}
                style={{ flex: 1 }}
              >
                Next →
              </button>
            </div>
          </section>
        </main>
      )}
    </div>
  );
}

