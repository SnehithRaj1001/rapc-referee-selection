import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';

pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

// Numbered circle stamp UI component
const NumberStampUI = ({ number }) => (
  <div style={{
    width: '28px',
    height: '28px',
    borderRadius: '50%',
    border: '2.5px solid #d92d20',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#d92d20',
    fontWeight: 'bold',
    fontSize: '15px',
    background: 'rgba(255, 255, 255, 0.9)',
    boxSizing: 'border-box',
    lineHeight: 1
  }}>
    {number}
  </div>
);

const ApprovalStampUI = ({ hash }) => (
  <div style={{ color: '#d92d20', fontWeight: 'bold', fontSize: '14px', background: 'transparent', border: '2px solid #d92d20', padding: '4px 8px', borderRadius: '4px', whiteSpace: 'pre-line', textAlign: 'center' }}>
    Approved by VC{'\n'}{hash}
  </div>
);

export default function PdfEditor({ pdfUrl, onStampPlace, verificationHash, selectedReferees = [], onToggleReferee }) {
  const [numPages, setNumPages] = useState(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [stamps, setStamps] = useState([]); // { x, y, pdfX, pdfY, pageIndex }
  const [cursorPos, setCursorPos] = useState(null); // { x, y } in page coords
  const [isOverPage, setIsOverPage] = useState(false);

  const [pageDims, setPageDims] = useState(null); // { originalWidth, originalHeight, renderedWidth, renderedHeight }

  const pageWrapRef = useRef(null);

  const onDocumentLoadSuccess = ({ numPages }) => setNumPages(numPages);
  
  const onPageLoadSuccess = (page) => {
    setPageDims({
      originalWidth: page.originalWidth,
      originalHeight: page.originalHeight,
    });
  };

  // Compute position relative to page container, mapped to exact PDF points
  const getRelativePos = useCallback((e) => {
    if (!pageWrapRef.current) return null;
    const rect = pageWrapRef.current.getBoundingClientRect();
    
    // Screen coordinates
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // Stamp dimensions for clamping
    // Approval stamp is ~260px wide by 44px tall; circle stamps are ~30px by 30px
    const isNextApproval = stamps.length === 2;
    const halfW = isNextApproval ? 135 : 16;
    const halfH = isNextApproval ? 24 : 16;

    // Clamp coordinates strictly within page boundary
    const clampedX = Math.max(halfW, Math.min(x, rect.width - halfW));
    const clampedY = Math.max(halfH, Math.min(y, rect.height - halfH));

    return {
      x: clampedX,
      y: clampedY,
      // Send as percentages (0.0 to 1.0) so backend can accurately map them
      pdfX: clampedX / rect.width,
      pdfY: clampedY / rect.height,
    };
  }, [stamps.length]);

  // Mouse move — update floating cursor stamp
  const handleMouseMove = useCallback((e) => {
    const pos = getRelativePos(e);
    if (pos) setCursorPos({ x: pos.x, y: pos.y });
  }, [getRelativePos]);

  const currentPageStamps = stamps.filter(s => s.pageIndex === pageNumber - 1);
  const sortedSelectedReferees = [...selectedReferees].sort((a, b) => a - b);
  const hasOutsideReferee = sortedSelectedReferees.some(n => n === 3 || n === 4);
  const isSelectionValid = sortedSelectedReferees.length === 2 && hasOutsideReferee;
  const activeRefNumber = stamps.length < 2 ? (sortedSelectedReferees[stamps.length] || (stamps.length + 1)) : null;

  // Click — place a stamp (max 3)
  const handleClick = useCallback((e) => {
    if (!isSelectionValid) return; // Only enable stamping when 2 referees (including at least one from 3 or 4) are selected
    const pos = getRelativePos(e);
    if (!pos) return;

    setStamps(prev => {
      if (prev.length >= 3) return prev; // max 3 stamps (2 number stamps + 1 approval)
      const currentRefIndex = prev.length; // 0 or 1 for referees
      const refNumber = currentRefIndex < 2 ? (sortedSelectedReferees[currentRefIndex] || (currentRefIndex + 1)) : null;

      const newStamp = {
        x: pos.x,
        y: pos.y,
        pdfX: pos.pdfX,
        pdfY: pos.pdfY,
        pageIndex: pageNumber - 1,
        isApprovalStamp: prev.length === 2,
        refereeNumber: refNumber
      };
      return [...prev, newStamp];
    });
  }, [getRelativePos, pageNumber, sortedSelectedReferees, isSelectionValid]);

  // Sync stamps with parent component
  useEffect(() => {
    onStampPlace(stamps);
  }, [stamps, onStampPlace]);

  // Ctrl+Z — undo last stamp
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        e.preventDefault();
        setStamps(prev => {
          if (prev.length === 0) return prev;
          return prev.slice(0, -1);
        });
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onStampPlace]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px', padding: '16px', background: 'var(--surface)', borderRadius: '12px' }}>

      {/* Instruction banner */}
      <div style={{
        background: !isSelectionValid ? 'rgba(18, 58, 115, 0.08)' : 'rgba(217, 45, 32, 0.08)',
        border: !isSelectionValid ? '1px solid rgba(18, 58, 115, 0.2)' : '1px solid rgba(217, 45, 32, 0.3)',
        borderRadius: '8px',
        padding: '10px 18px',
        color: !isSelectionValid ? 'var(--primary)' : '#d92d20',
        fontWeight: '600',
        fontSize: '0.9rem',
        textAlign: 'center',
        width: '100%',
      }}>
        {!isSelectionValid ? (
          selectedReferees.length < 2 ? (
            <>⚠️ Please select 2 referees on the right to enable stamping (at least one must be from 3 or 4)</>
          ) : (
            <>⚠️ Invalid selection: At least one referee must be selected from 3 or 4</>
          )
        ) : stamps.length < 2 ? (
          <>🖱️ Click to place Stamp for Referee {activeRefNumber} ({stamps.length + 1} of 2) &nbsp;|&nbsp; <kbd style={{ background: 'rgba(217,45,32,0.12)', padding: '2px 6px', borderRadius: '4px', fontFamily: 'monospace' }}>Ctrl+Z</kbd> to undo</>
        ) : stamps.length === 2 ? (
          <>🖱️ Click to place the Approval Stamp &nbsp;|&nbsp; <kbd style={{ background: 'rgba(217,45,32,0.12)', padding: '2px 6px', borderRadius: '4px', fontFamily: 'monospace' }}>Ctrl+Z</kbd> to undo</>
        ) : (
          <>✅ Approval placed. Click <strong>Confirm Selection</strong> to save. &nbsp;|&nbsp; <kbd style={{ background: 'rgba(217,45,32,0.12)', padding: '2px 6px', borderRadius: '4px', fontFamily: 'monospace' }}>Ctrl+Z</kbd> to undo</>
        )}
      </div>

      {/* Page container with sidebar checkboxes */}
      <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'flex-start', gap: '20px', position: 'relative' }}>
        <div
          ref={pageWrapRef}
          style={{
            position: 'relative',
            cursor: isSelectionValid ? 'none' : 'not-allowed', // hide cursor when valid, not-allowed otherwise
            border: '2px solid rgba(217,45,32,0.3)',
            borderRadius: '6px',
            boxShadow: '0 8px 32px rgba(0,0,0,0.15)',
            overflow: 'hidden',
            display: 'inline-block',
          }}
          onMouseMove={handleMouseMove}
          onMouseEnter={() => setIsOverPage(true)}
          onMouseLeave={() => { setIsOverPage(false); setCursorPos(null); }}
          onClick={handleClick}
        >
          <Document file={useMemo(() => ({ url: pdfUrl, withCredentials: true }), [pdfUrl])} onLoadSuccess={onDocumentLoadSuccess} loading={
            <div style={{ width: 595, height: 842, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--muted)', fontSize: '1rem' }}>
              Loading PDF…
            </div>
          }>
            <Page
              pageNumber={pageNumber}
              renderTextLayer={false}
              renderAnnotationLayer={false}
              onLoadSuccess={onPageLoadSuccess}
            />
          </Document>

          {/* Placed stamps for current page */}
          {currentPageStamps.map((s, i) => (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: s.x,
                top: s.y,
                transform: 'translate(-50%, -50%)',
                pointerEvents: 'none',
                filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.3))',
                zIndex: 10,
              }}
            >
              {s.isApprovalStamp ? <ApprovalStampUI hash={verificationHash} /> : <NumberStampUI number={s.refereeNumber} />}
            </div>
          ))}

          {/* Floating cursor stamp */}
          {isOverPage && cursorPos && isSelectionValid && stamps.length < 3 && (
            <div
              style={{
                position: 'absolute',
                left: cursorPos.x,
                top: cursorPos.y,
                transform: 'translate(-50%, -50%)',
                pointerEvents: 'none',
                opacity: 0.75,
                filter: stamps.length === 2 ? 'drop-shadow(0 2px 8px rgba(0,128,0,0.4))' : 'drop-shadow(0 2px 8px rgba(217,45,32,0.4))',
                zIndex: 20,
                transition: 'left 0.02s, top 0.02s',
              }}
            >
              {stamps.length === 2 ? <ApprovalStampUI hash={verificationHash} /> : <NumberStampUI number={activeRefNumber} />}
            </div>
          )}
        </div>

        {/* Vertical referee checkboxes beside the right side of the page */}
        {onToggleReferee && (
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '36px',
            padding: '20px 14px',
            background: 'var(--surface)',
            borderRadius: 'var(--border-radius-sm, 12px)',
            border: '1px solid var(--border)',
            boxShadow: 'var(--shadow)',
            marginTop: '100px',
            alignItems: 'center',
            userSelect: 'none'
          }}>
            <span style={{ fontSize: '0.75rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--muted)' }}>
              Referees
            </span>
            {[1, 2, 3, 4].map(num => {
              const isChecked = selectedReferees.includes(num);
              const isMutual12Disabled = (num === 1 && selectedReferees.includes(2)) || (num === 2 && selectedReferees.includes(1));
              const isMaxSelectedDisabled = selectedReferees.length >= 2;
              const isDisabled = !isChecked && (isMutual12Disabled || isMaxSelectedDisabled);
              return (
                <button
                  type="button"
                  key={num}
                  disabled={isDisabled}
                  onClick={() => onToggleReferee(num)}
                  aria-pressed={isChecked}
                  style={{
                    width: '42px',
                    height: '42px',
                    borderRadius: '8px',
                    border: isChecked ? '1.5px solid var(--primary)' : '1px solid var(--border)',
                    background: isChecked ? 'linear-gradient(145deg, var(--primary), #2a62b8)' : 'var(--surface-strong)',
                    color: isChecked ? '#ffffff' : isDisabled ? 'var(--muted)' : 'var(--text)',
                    fontSize: '1.25rem',
                    fontWeight: '800',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: isDisabled ? 'not-allowed' : 'pointer',
                    opacity: isDisabled ? 0.35 : 1,
                    boxShadow: isChecked ? '0 6px 16px rgba(18, 58, 115, 0.25)' : '0 1px 3px rgba(17, 35, 63, 0.05)',
                    transform: isChecked ? 'scale(1.06)' : 'scale(1)',
                    transition: 'all 0.18s ease-in-out',
                    outline: 'none',
                    padding: 0
                  }}
                  title={isDisabled ? (isMutual12Disabled ? `Referee ${num === 1 ? '2' : '1'} is already selected` : '2 referees are already selected') : `Select Referee ${num}`}
                >
                  {num}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Page navigation */}
      {numPages > 1 && (
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          <button
            className="btn btn-secondary"
            disabled={pageNumber <= 1}
            onClick={() => setPageNumber(p => p - 1)}
          >
            ← Prev
          </button>
          <span style={{ fontSize: '0.9rem', color: 'var(--muted)', fontWeight: '600' }}>
            Page {pageNumber} of {numPages}
          </span>
          <button
            className="btn btn-secondary"
            disabled={pageNumber >= numPages}
            onClick={() => setPageNumber(p => p + 1)}
          >
            Next →
          </button>
        </div>
      )}
    </div>
  );
}
