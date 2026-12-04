import React, { useState } from 'react';

export default function DynamicForm({
  schema,
  values,
  onChange,
  onSave,
  onReset,
  readOnly,
  refereeTabs,
  onUpdateEmail,
  canEditEmailOnly
}) {
  const [activeTab, setActiveTab] = useState(1);
  const [editingEmailField, setEditingEmailField] = useState(null);
  const [editingEmailVal, setEditingEmailVal] = useState('');
  const [emailSaving, setEmailSaving] = useState(false);

  // Check if all required fields in schema and refereeTabs are filled
  const isFormValid = () => {
    // Check main schema required fields
    for (const field of schema) {
      if (field.required) {
        const val = values[field.name];
        if (val === undefined || val === null || String(val).trim() === '') {
          return false;
        }
      }
    }
    // Check refereeTabs required fields
    if (refereeTabs) {
      for (const tab of refereeTabs) {
        for (const field of tab.fields) {
          if (field.required) {
            const val = values[field.name];
            if (val === undefined || val === null || String(val).trim() === '') {
              return false;
            }
          }
        }
      }
    }
    return true;
  };

  const formValid = isFormValid();

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formValid) return;
    onSave();
  };

  const handleStartEmailEdit = (fieldName, currentVal) => {
    setEditingEmailField(fieldName);
    setEditingEmailVal(currentVal || '');
  };

  const handleCancelEmailEdit = () => {
    setEditingEmailField(null);
    setEditingEmailVal('');
  };

  const handleSaveEmailEdit = async (fieldName) => {
    if (!editingEmailVal.trim()) return;
    if (onUpdateEmail) {
      setEmailSaving(true);
      try {
        await onUpdateEmail(fieldName, editingEmailVal.trim());
        setEditingEmailField(null);
      } catch (err) {
        console.error('Failed to update email:', err);
      } finally {
        setEmailSaving(false);
      }
    } else {
      onChange(fieldName, editingEmailVal.trim());
      setEditingEmailField(null);
    }
  };

  const renderField = (field) => {
    const val = values[field.name] || '';
    const isEmailField = field.type === 'email' || field.name.endsWith('_email');
    const isCurrentlyEditingThisEmail = editingEmailField === field.name;

    return (
      <div key={field.name} className="form-group">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
          <label htmlFor={field.name} className="form-label" style={{ margin: 0 }}>
            {field.label}
          </label>
          {isEmailField && (
            <div>
              {isCurrentlyEditingThisEmail ? (
                <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                  <button
                    type="button"
                    onClick={() => handleSaveEmailEdit(field.name)}
                    disabled={emailSaving || !editingEmailVal.trim()}
                    style={{
                      background: 'var(--success, #12715f)',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '4px',
                      padding: '2px 8px',
                      fontSize: '0.75rem',
                      fontWeight: '600',
                      cursor: emailSaving || !editingEmailVal.trim() ? 'not-allowed' : 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}
                  >
                    {emailSaving ? 'Saving…' : '✓ Save'}
                  </button>
                  <button
                    type="button"
                    onClick={handleCancelEmailEdit}
                    disabled={emailSaving}
                    style={{
                      background: 'transparent',
                      color: 'var(--muted)',
                      border: '1px solid var(--border)',
                      borderRadius: '4px',
                      padding: '2px 8px',
                      fontSize: '0.75rem',
                      cursor: 'pointer'
                    }}
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => handleStartEmailEdit(field.name, val)}
                  style={{
                    background: 'var(--primary-soft, #dbe8ff)',
                    color: 'var(--primary, #123a73)',
                    border: '1px solid rgba(18, 58, 115, 0.2)',
                    borderRadius: '4px',
                    padding: '2px 8px',
                    fontSize: '0.75rem',
                    fontWeight: '600',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    transition: 'all 0.15s ease'
                  }}
                  title="Edit email individually"
                >
                  ✎ Edit Email
                </button>
              )}
            </div>
          )}
        </div>

        {field.type === 'select' ? (
          <select
            id={field.name}
            name={field.name}
            className="form-control select-control"
            value={val}
            onChange={(e) => onChange(field.name, e.target.value)}
            required
            disabled={readOnly}
          >
            <option value="">-- Select Subject --</option>
            {(field.options || []).map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.name} {opt.code ? `(${opt.code})` : ''}
              </option>
            ))}
          </select>
        ) : field.type === 'textarea' ? (
          <textarea
            id={field.name}
            name={field.name}
            className="form-control textarea-control"
            rows="3"
            value={val}
            onChange={(e) => onChange(field.name, e.target.value)}
            placeholder={readOnly ? "No details provided" : `Enter ${field.label.toLowerCase()}...`}
            disabled={readOnly}
            required={field.required}
          />
        ) : field.type === 'file' ? (
          <input
            type="file"
            id={field.name}
            name={field.name}
            className="form-control input-control"
            onChange={(e) => onChange(field.name, e.target.files[0])}
            disabled={readOnly}
            accept={field.accept || '*/*'}
            required={field.required}
          />
        ) : isCurrentlyEditingThisEmail ? (
          <input
            type="email"
            id={field.name}
            name={field.name}
            className="form-control input-control"
            value={editingEmailVal}
            onChange={(e) => setEditingEmailVal(e.target.value)}
            placeholder="Enter updated email..."
            autoFocus
            required
            style={{
              borderColor: 'var(--primary)',
              boxShadow: '0 0 0 2px var(--primary-soft, #dbe8ff)'
            }}
          />
        ) : (
          <input
            type={field.type}
            id={field.name}
            name={field.name}
            className="form-control input-control"
            value={val}
            onChange={(e) => onChange(field.name, e.target.value)}
            placeholder={readOnly ? "No details provided" : `Enter ${field.label.toLowerCase()}...`}
            disabled={readOnly}
            required={field.required}
          />
        )}
      </div>
    );
  };

  return (
    <form className="dynamic-form" onSubmit={handleSubmit}>
      <div className="form-fields">
        {schema.map((field) => renderField(field))}
      </div>

      {refereeTabs && (
        <div style={{ marginTop: '20px' }}>
          {/* Tab Navigation Buttons */}
          <div style={{
            display: 'flex',
            gap: '8px',
            borderBottom: '1px solid var(--border)',
            paddingBottom: '8px',
            marginBottom: '16px',
            flexWrap: 'wrap'
          }}>
            {refereeTabs.map((tab) => {
              const isActive = activeTab === tab.id;
              // Check if any required field in this tab has a value
              const hasData = tab.fields.some(f => !!values[f.name]);
              return (
                <button
                  type="button"
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`btn ${isActive ? 'btn-primary' : 'btn-secondary'}`}
                  style={{
                    padding: '8px 16px',
                    fontSize: '0.88rem',
                    borderRadius: '8px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    cursor: 'pointer'
                  }}
                >
                  <span>{tab.label}</span>
                  {hasData && (
                    <span style={{
                      width: '7px',
                      height: '7px',
                      borderRadius: '50%',
                      background: isActive ? '#ffffff' : 'var(--primary)'
                    }} />
                  )}
                </button>
              );
            })}
          </div>

          {/* Active Tab Header / Region Subtitle */}
          {refereeTabs.map((tab) => {
            const isCurrent = activeTab === tab.id;
            return (
              <div
                key={tab.id}
                style={{
                  display: isCurrent ? 'block' : 'none',
                  background: 'var(--surface-strong)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--border-radius-sm, 12px)',
                  padding: '16px'
                }}
              >
                <div style={{
                  fontSize: '0.85rem',
                  fontWeight: '600',
                  color: 'var(--muted)',
                  marginBottom: '14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between'
                }}>
                  <span>{tab.sublabel}</span>
                  <span style={{ fontSize: '0.8rem' }}>Referee {tab.id} of 4</span>
                </div>

                <div className="form-fields">
                  {tab.fields.map((field) => renderField(field))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="form-actions" style={{ marginTop: '24px' }}>
        {!readOnly && (
          <button
            type="submit"
            className="btn btn-primary"
            disabled={!formValid}
            style={{
              opacity: !formValid ? 0.5 : 1,
              cursor: !formValid ? 'not-allowed' : 'pointer'
            }}
            title={!formValid ? "Please fill in all mandatory fields to save" : "Save Record"}
          >
            Save Record
          </button>
        )}
        <button type="button" className="btn btn-secondary" onClick={onReset} disabled={readOnly}>
          Reset Form
        </button>
      </div>
    </form>
  );
}
