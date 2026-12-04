import React from 'react';

export default function RecordList({ records, onSelect, onDelete }) {
  return (
    <div className="record-list-container">
      <h3 className="section-title">Saved Records ({records.length})</h3>
      {records.length === 0 ? (
        <div className="empty-state">No records saved yet. Fill the form and click Save.</div>
      ) : (
        <div className="records-grid">
          {records.map((record) => (
            <div key={record.id} className="record-card">
              <div className="record-info" onClick={() => onSelect(record)}>
                <div className="record-card-header">
                  <span className="record-name">
                    {record.phd_scholar_name || 'Unnamed P.HD. Scholar'}
                  </span>
                  <span className={`status-badge ${record.status || 'pending'}`}>
                    {(record.status || 'pending').toUpperCase()}
                  </span>
                </div>
                <span className="record-subject">
                  {record.subject_name || 'No Subject'}
                </span>
                {record.selected_referees && record.selected_referees.length > 0 && (
                  <span className="record-selected-refs" style={{ color: '#027a43', fontWeight: 'bold', fontSize: '0.8rem', display: 'block', marginTop: '4px' }}>
                    Selected: {record.selected_referees.sort().join(', ')}
                  </span>
                )}
                <span className="record-date">
                  {new Date(record.created_at || record.id).toLocaleString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
              {onDelete && (
                <button
                  type="button"
                  className="btn-delete"
                  onClick={() => onDelete(record.id)}
                  title="Delete Record"
                  aria-label="Delete Record"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="trash-icon"
                  >
                    <polyline points="3 6 5 6 21 6"></polyline>
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                    <line x1="10" y1="11" x2="10" y2="17"></line>
                    <line x1="14" y1="11" x2="14" y2="17"></line>
                  </svg>
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
