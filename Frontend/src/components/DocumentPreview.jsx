import React from 'react';

export default function DocumentPreview({ template, data, onSelectReferee }) {
  // Helper to replace placeholders and format linebreaks/first line bolding
  const processValue = (text, dataValues) => {
    if (!text) return '';

    // Replace {{placeholder}} with values from data
    let resolved = text.replace(/\{\{(.*?)\}\}/g, (_, key) => {
      const trimmedKey = key.trim();
      return dataValues[trimmedKey] !== undefined ? dataValues[trimmedKey] : '';
    });

    return resolved;
  };

  const renderContent = (value) => {
    if (!value) return null;
    
    // Split by newlines
    if (value.includes('\n') || value.includes('\r')) {
      const lines = value.split(/\r?\n/);
      return (
        <>
          {lines.map((line, idx) => {
            if (idx === 0 && line.trim() !== '') {
              return <React.Fragment key={idx}><strong>{line}</strong><br /></React.Fragment>;
            }
            return (
              <React.Fragment key={idx}>
                {line}
                {idx < lines.length - 1 && <br />}
              </React.Fragment>
            );
          })}
        </>
      );
    }

    // Support line breaks like <br> directly if present in template
    if (value.includes('<br>')) {
      const parts = value.split('<br>');
      return (
        <>
          {parts.map((part, idx) => (
            <React.Fragment key={idx}>
              {part}
              {idx < parts.length - 1 && <br />}
            </React.Fragment>
          ))}
        </>
      );
    }

    return value;
  };

  return (
    <div id="document" className="document-sheet">
      <table>
        <colgroup>
          {template.columns.map((col, idx) => (
            <col key={idx} style={{ width: col.width }} />
          ))}
        </colgroup>
        <tbody>
          {template.rows.map((row, rowIdx) => {
            const rowStyle = {};
            if (row.height) {
              rowStyle.height = row.height;
            } else if (row.minHeight) {
              rowStyle.height = row.minHeight;
            }

            return (
              <tr key={rowIdx} style={rowStyle}>
                {row.cells.map((cell, cellIdx) => {
                  const cellStyle = {};
                  if (cell.maxWidth) cellStyle.maxWidth = cell.maxWidth;
                  if (row.height || row.minHeight) cellStyle.verticalAlign = 'top';
                  if (cell.valign) cellStyle.verticalAlign = cell.valign;
                  if (cell.border) cellStyle.border = '1px solid black';
                  if (cell.bold) cellStyle.fontWeight = 'bold';
                  if (cell.underline) cellStyle.textDecoration = 'underline';
                  if (cell.padding) cellStyle.padding = cell.padding;
                  if (cell.align) cellStyle.textAlign = cell.align;

                  let processedVal = processValue(cell.value, data);
                  if (cell.refereeIndex !== undefined) {
                    const selectedList = data.selectedReferees || [];
                    const isChecked = selectedList.includes(cell.refereeIndex);
                    
                    if (onSelectReferee) {
                      const isDisabled = !isChecked && selectedList.length >= 2;
                      return (
                        <td
                          key={cellIdx}
                          colSpan={cell.colSpan}
                          rowSpan={cell.rowSpan}
                          style={{ 
                            ...cellStyle, 
                            border: '1px solid black', 
                            textAlign: 'center', 
                            verticalAlign: 'middle',
                            padding: '4px'
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            disabled={isDisabled}
                            onChange={() => onSelectReferee(cell.refereeIndex)}
                            style={{ 
                              width: '18px', 
                              height: '18px', 
                              cursor: isDisabled ? 'not-allowed' : 'pointer' 
                            }}
                          />
                        </td>
                      );
                    } else {
                      // Static tick for read-only views (facultyStaff) — render directly with centering
                      return (
                        <td
                          key={cellIdx}
                          colSpan={cell.colSpan}
                          rowSpan={cell.rowSpan}
                          style={{
                            ...cellStyle,
                            border: '1px solid black',
                            textAlign: 'center',
                            verticalAlign: 'middle',
                            fontSize: '18px',
                            fontWeight: 'bold',
                            padding: '4px'
                          }}
                        >
                          {isChecked ? "✔" : ""}
                        </td>
                      );
                    }
                  }

                  return (
                    <td
                      key={cellIdx}
                      colSpan={cell.colSpan}
                      rowSpan={cell.rowSpan}
                      style={cellStyle}
                    >
                      {renderContent(processedVal)}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
