import React, { useState, useEffect } from 'react';
import api from '../api';
import Navbar from '../components/Navbar';
import DocumentPreview from '../components/DocumentPreview';
import RecordList from '../components/RecordList';
import { TEMPLATE } from './RapcStaffDashboard';

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState('rapcStaff');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // RAPC Staff State
  const [rapcStaff, setRapcStaff] = useState([]);
  const [newRegUsername, setNewRegUsername] = useState('');
  const [newRegPassword, setNewRegPassword] = useState('');
  const [showNewRegPassword, setShowNewRegPassword] = useState(false);
  const [newRegFullName, setNewRegFullName] = useState('');
  const [newRegEmail, setNewRegEmail] = useState('');

  // Subjects State
  const [subjects, setSubjects] = useState([]);
  const [newSubName, setNewSubName] = useState('');
  const [newSubCode, setNewSubCode] = useState('');
  const [newSubFaculty, setNewSubFaculty] = useState('');
  const [newSubDesc, setNewSubDesc] = useState('');

  // Records State
  const [records, setRecords] = useState([]);
  const [selectedRecord, setSelectedRecord] = useState(null);

  // Verification State
  const [verifyHashInput, setVerifyHashInput] = useState('');
  const [verifiedRecord, setVerifiedRecord] = useState(null);
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    fetchRapcStaff();
    fetchSubjects();
    fetchRecords();
    
    const intervalId = setInterval(() => {
      fetchRapcStaff();
      fetchSubjects();
      fetchRecords();
    }, 5000);
    
    return () => clearInterval(intervalId);
  }, []);

  // API calls
  const fetchRapcStaff = async () => {
    try {
      const res = await api.get(`/api/users?t=${Date.now()}`, {});
      // Filter out admins and directors
      setRapcStaff(res.data.filter(u => u.role === 'rapcStaff'));
    } catch (err) {
      console.error(err);
      setError('Failed to fetch rapc staff');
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

  // Actions: RAPC Staff
  const handleCreateRapcStaff = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      await api.post('/api/users', {
        username: newRegUsername,
        password: newRegPassword,
        full_name: newRegFullName,
        email: newRegEmail,
        role: 'rapcStaff'
      }, {});

      setSuccess('RAPC Staff created successfully');
      setNewRegUsername('');
      setNewRegPassword('');
      setNewRegFullName('');
      setNewRegEmail('');
      fetchRapcStaff();
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || 'Failed to create rapcStaff');
    }
  };

  const handleToggleUserActive = async (id, currentStatus) => {
    setError('');
    setSuccess('');
    try {
      await api.put(`/api/users/${id}`, {
        is_active: !currentStatus
      }, {});
      setSuccess('User status updated');
      fetchRapcStaff();
    } catch (err) {
      console.error(err);
      setError('Failed to update status');
    }
  };

  const handleDeleteUser = async (id) => {
    if (!window.confirm('Are you sure you want to delete this rapcStaff?')) return;
    setError('');
    setSuccess('');
    try {
      await api.delete(`/api/users/${id}`, {});
      setSuccess('RAPC Staff deleted');
      fetchRapcStaff();
    } catch (err) {
      console.error(err);
      setError('Failed to delete rapcStaff');
    }
  };

  const [passwordModal, setPasswordModal] = useState({ show: false, userId: null, username: '', newPassword: '', confirmPassword: '', isUpdating: false, showPassword: false, showConfirmPassword: false });

  const handleAdminChangePassword = async (e) => {
    e.preventDefault();
    if (!passwordModal.newPassword || passwordModal.newPassword !== passwordModal.confirmPassword) {
      setError('Passwords do not match or are empty');
      return;
    }

    setPasswordModal(prev => ({ ...prev, isUpdating: true }));
    setError('');
    setSuccess('');
    try {
      await api.put(`/api/users/${passwordModal.userId}`, { password: passwordModal.newPassword }, {});
      setSuccess(`Password for ${passwordModal.username} updated successfully`);
      setPasswordModal({ show: false, userId: null, username: '', newPassword: '', confirmPassword: '', isUpdating: false, showPassword: false, showConfirmPassword: false });
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || 'Failed to update password');
      setPasswordModal(prev => ({ ...prev, isUpdating: false }));
    }
  };

  // Actions: Subjects
  const handleCreateSubject = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      await api.post('/api/subjects', {
        name: newSubName,
        code: newSubCode,
        faculty: newSubFaculty,
        description: newSubDesc
      }, {});

      setSuccess('Subject created successfully');
      setNewSubName('');
      setNewSubCode('');
      setNewSubFaculty('');
      setNewSubDesc('');
      fetchSubjects();
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || 'Failed to create subject');
    }
  };

  const handleToggleSubjectActive = async (id, currentStatus) => {
    setError('');
    setSuccess('');
    try {
      await api.put(`/api/subjects/${id}`, {
        is_active: !currentStatus
      }, {});
      setSuccess('Subject status updated');
      fetchSubjects();
    } catch (err) {
      console.error(err);
      setError('Failed to update subject');
    }
  };

  const handleDeleteSubject = async (id) => {
    if (!window.confirm('Are you sure you want to delete this subject?')) return;
    setError('');
    setSuccess('');
    try {
      await api.delete(`/api/subjects/${id}`, {});
      setSuccess('Subject deleted');
      fetchSubjects();
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || 'Failed to delete subject');
    }
  };

  // Actions: Records
  const handleDeleteRecord = async (id) => {
    if (!window.confirm('Are you sure you want to delete this referee record?')) return;
    setError('');
    setSuccess('');
    try {
      await api.delete(`/api/records/${id}`, {});
      setSuccess('Record deleted');
      if (selectedRecord && selectedRecord.id === id) {
        setSelectedRecord(null);
      }
      fetchRecords();
    } catch (err) {
      console.error(err);
      setError('Failed to delete record');
    }
  };

  // Actions: Verify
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

  // Prepare previewData for document display
  const previewData = selectedRecord ? {
    subjectName: selectedRecord.subject_name || '',
    phdScholarName: selectedRecord.phd_scholar_name || '',
    phdPhdGuideName: selectedRecord.phd_guide_name || '',
    maharashtraReferee1: selectedRecord.maharashtra_referee1 || '',
    maharashtraReferee2: selectedRecord.maharashtra_referee2 || '',
    outsideReferee1: selectedRecord.outside_referee1 || '',
    outsideReferee2: selectedRecord.outside_referee2 || '',
  } : null;

  return (
    <div className="app-container">
      <Navbar />

      {error && <div className="error-alert top-alert">{error}</div>}
      {success && <div className="success-alert top-alert">{success}</div>}

      <div className="admin-tabs">
        <button
          className={`tab-btn ${activeTab === 'rapcStaff' ? 'active' : ''}`}
          onClick={() => { setActiveTab('rapcStaff'); setError(''); setSuccess(''); }}
        >
          Manage RAPC Staff
        </button>
        <button
          className={`tab-btn ${activeTab === 'subjects' ? 'active' : ''}`}
          onClick={() => { setActiveTab('subjects'); setError(''); setSuccess(''); }}
        >
          Manage Subjects
        </button>
        <button
          className={`tab-btn ${activeTab === 'records' ? 'active' : ''}`}
          onClick={() => { setActiveTab('records'); setError(''); setSuccess(''); }}
        >
          All Records
        </button>
        <button
          className={`tab-btn ${activeTab === 'verify' ? 'active' : ''}`}
          onClick={() => { setActiveTab('verify'); setError(''); setSuccess(''); setVerifiedRecord(null); }}
        >
          Verify Hash
        </button>
      </div>

      <main className="app-workspace admin-workspace">
        {activeTab === 'rapcStaff' && (
          <div className="admin-section animate-fade-in">
            <div className="admin-grid">
              <div className="panel-card glassmorphism">
                <h3>Create RAPC Staff Account</h3>
                <form onSubmit={handleCreateRapcStaff} className="admin-form">
                  <div className="form-group">
                    <label>Username</label>
                    <input
                      type="text"
                      className="form-control"
                      value={newRegUsername}
                      onChange={(e) => setNewRegUsername(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group" style={{ position: 'relative' }}>
                    <label>Password</label>
                    <input
                      type={showNewRegPassword ? "text" : "password"}
                      className="form-control"
                      value={newRegPassword}
                      onChange={(e) => setNewRegPassword(e.target.value)}
                      required
                      style={{ paddingRight: '40px' }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewRegPassword(!showNewRegPassword)}
                      style={{
                        position: 'absolute',
                        right: '10px',
                        top: '36px',
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        opacity: 0.6
                      }}
                    >
                      {showNewRegPassword ? '👁️' : '👁️‍🗨️'}
                    </button>
                  </div>
                  <div className="form-group">
                    <label>Full Name</label>
                    <input
                      type="text"
                      className="form-control"
                      value={newRegFullName}
                      onChange={(e) => setNewRegFullName(e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label>Email</label>
                    <input
                      type="email"
                      className="form-control"
                      value={newRegEmail}
                      onChange={(e) => setNewRegEmail(e.target.value)}
                    />
                  </div>
                  <button type="submit" className="btn btn-primary">Create RAPC Staff</button>
                </form>
              </div>

              <div className="panel-card glassmorphism table-card">
                <h3>Registered RAPC Staff</h3>
                <div className="table-responsive">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Username</th>
                        <th>Name</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rapcStaff.map(reg => (
                        <tr key={reg.id}>
                          <td>{reg.username}</td>
                          <td>{reg.full_name || '-'}</td>
                          <td>
                            <span className={`status-badge ${reg.is_active ? 'active' : 'inactive'}`}>
                              {reg.is_active ? 'ACTIVE' : 'INACTIVE'}
                            </span>
                          </td>
                          <td>
                            <button
                              className="btn btn-sm btn-secondary"
                              onClick={() => handleToggleUserActive(reg.id, reg.is_active)}
                            >
                              {reg.is_active ? 'Deactivate' : 'Activate'}
                            </button>
                            <button
                              className="btn btn-sm btn-secondary ml-2"
                              style={{ marginLeft: '8px' }}
                              onClick={() => setPasswordModal({ show: true, userId: reg.id, username: reg.username, newPassword: '', confirmPassword: '', isUpdating: false, showPassword: false, showConfirmPassword: false })}
                            >
                              Change Pwd
                            </button>
                            <button
                              className="btn btn-sm btn-danger ml-2"
                              style={{ marginLeft: '8px' }}
                              onClick={() => handleDeleteUser(reg.id)}
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))}
                      {rapcStaff.length === 0 && (
                        <tr>
                          <td colSpan="4" className="text-center">No rapc staff registered yet.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'subjects' && (
          <div className="admin-section animate-fade-in">
            <div className="admin-grid">
              <div className="panel-card glassmorphism">
                <h3>Create Subject</h3>
                <form onSubmit={handleCreateSubject} className="admin-form">
                  <div className="form-group">
                    <label>Subject Name</label>
                    <input
                      type="text"
                      className="form-control"
                      value={newSubName}
                      onChange={(e) => setNewSubName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Short Code</label>
                    <input
                      type="text"
                      className="form-control"
                      value={newSubCode}
                      onChange={(e) => setNewSubCode(e.target.value)}
                      placeholder="e.g. CSE"
                    />
                  </div>
                  <div className="form-group">
                    <label>Faculty</label>
                    <select
                      className="form-control"
                      value={newSubFaculty}
                      onChange={(e) => setNewSubFaculty(e.target.value)}
                    >
                      <option value="">-- Select Faculty --</option>
                      {rapcStaff
                        .filter(u => u.full_name)
                        .map(u => (
                          <option key={u.id} value={u.full_name}>
                            {u.full_name}
                          </option>
                        ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Description</label>
                    <textarea
                      className="form-control"
                      value={newSubDesc}
                      onChange={(e) => setNewSubDesc(e.target.value)}
                    />
                  </div>
                  <button type="submit" className="btn btn-primary">Create Subject</button>
                </form>
              </div>

              <div className="panel-card glassmorphism table-card">
                <h3>Subject Options</h3>
                <div className="table-responsive">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Subject Name</th>
                        <th>Code</th>
                        <th>Faculty</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {subjects.map(sub => (
                        <tr key={sub.id}>
                          <td>{sub.name}</td>
                          <td>{sub.code || '-'}</td>
                          <td>{sub.faculty || '-'}</td>
                          <td>
                            <span className={`status-badge ${sub.is_active ? 'active' : 'inactive'}`}>
                              {sub.is_active ? 'ACTIVE' : 'INACTIVE'}
                            </span>
                          </td>
                          <td>
                            <button
                              className="btn btn-sm btn-secondary"
                              onClick={() => handleToggleSubjectActive(sub.id, sub.is_active)}
                            >
                              {sub.is_active ? 'Deactivate' : 'Activate'}
                            </button>
                            <button
                              className="btn btn-sm btn-danger ml-2"
                              onClick={() => handleDeleteSubject(sub.id)}
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'records' && (
          <div className="admin-records-section animate-fade-in">
            <div className="admin-records-container">
              <div className="control-panel">
                <div className="records-list-wrapper glassmorphism">
                  <RecordList
                    records={records}
                    onSelect={setSelectedRecord}
                    onDelete={handleDeleteRecord}
                  />
                </div>
              </div>

              <div className="preview-panel">
                <div className="preview-toolbar">
                  <h2>Referee Document Preview</h2>
                </div>
                <div className="preview-container glassmorphism">
                  {selectedRecord ? (
                    selectedRecord.pdf_path ? (
                      <iframe
                        src={`${import.meta.env.VITE_API_URL || ''}/uploads/${selectedRecord.pdf_path}`}
                        style={{ width: '100%', minHeight: '400px', height: '60vh', border: 'none', borderRadius: '8px' }}
                        title="PDF Preview"
                      />
                    ) : (
                      <>
                        <DocumentPreview
                          template={TEMPLATE}
                          data={previewData}
                        />
                        {selectedRecord.verification_hash && (
                          <div style={{ marginTop: '20px', textAlign: 'center', color: '#d92d20', fontWeight: 'bold', fontSize: '14px' }}>
                            Approved by VC<br />
                            {selectedRecord.verification_hash}
                          </div>
                        )}
                      </>
                    )
                  ) : (
                    <div className="preview-placeholder">
                      <p>Select a record to view its printable structure.</p>
                    </div>
                  )}
                </div>
                {selectedRecord && (
                  <div className="no-print" style={{ marginTop: '20px', textAlign: 'center' }}>
                    <button className="btn btn-primary" onClick={() => window.print()}>Print Document</button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'verify' && (
          <div className="admin-section animate-fade-in">
            <div className="panel-card glassmorphism" style={{ maxWidth: '600px', margin: '0 auto' }}>
              <h3 style={{ textAlign: 'center' }}>Verify Record Hash</h3>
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
          </div>
        )}
      </main>

      {/* Admin Change Password Modal */}
      {passwordModal.show && (
        <div className="modal-overlay">
          <div className="modal-content glassmorphism">
            <h3>Change Password for {passwordModal.username}</h3>
            <form onSubmit={handleAdminChangePassword}>
              <div className="form-group" style={{ position: 'relative' }}>
                <label>New Password</label>
                <input
                  type={passwordModal.showPassword ? "text" : "password"}
                  className="form-control"
                  value={passwordModal.newPassword}
                  onChange={(e) => setPasswordModal(prev => ({ ...prev, newPassword: e.target.value }))}
                  required
                  autoFocus
                  style={{ paddingRight: '40px' }}
                />
                <button
                  type="button"
                  onClick={() => setPasswordModal(prev => ({ ...prev, showPassword: !prev.showPassword }))}
                  style={{
                    position: 'absolute',
                    right: '10px',
                    top: '36px',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    opacity: 0.6
                  }}
                >
                  {passwordModal.showPassword ? '👁️' : '👁️‍🗨️'}
                </button>
              </div>
              <div className="form-group" style={{ position: 'relative', marginTop: '10px' }}>
                <label>Confirm New Password</label>
                <input
                  type={passwordModal.showConfirmPassword ? "text" : "password"}
                  className="form-control"
                  value={passwordModal.confirmPassword}
                  onChange={(e) => setPasswordModal(prev => ({ ...prev, confirmPassword: e.target.value }))}
                  required
                  style={{ paddingRight: '40px' }}
                />
                <button
                  type="button"
                  onClick={() => setPasswordModal(prev => ({ ...prev, showConfirmPassword: !prev.showConfirmPassword }))}
                  style={{
                    position: 'absolute',
                    right: '10px',
                    top: '36px',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    opacity: 0.6
                  }}
                >
                  {passwordModal.showConfirmPassword ? '👁️' : '👁️‍🗨️'}
                </button>
              </div>
              <div className="modal-actions" style={{ display: 'flex', gap: '10px', marginTop: '20px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setPasswordModal({ show: false, userId: null, username: '', newPassword: '', confirmPassword: '', isUpdating: false, showPassword: false, showConfirmPassword: false })}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={passwordModal.isUpdating}>{passwordModal.isUpdating ? 'Updating...' : 'Update Password'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

