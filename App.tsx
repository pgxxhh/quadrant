
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  DndContext, 
  DragOverlay, 
  PointerSensor, 
  useSensor, 
  useSensors,
  DragStartEvent,
  DragEndEvent,
} from '@dnd-kit/core';
import { StickyNote, QuadrantID, QUADRANTS, NOTE_COLORS, SnapshotExportV2 } from './types';
import * as Persistence from './utils/persistence';
import NoteModal from './components/NoteModal';
import StickyNoteComp from './components/StickyNote';
import ContextMenu from './components/ContextMenu';
import ArchiveDrawer from './components/ArchiveDrawer';
import RestoreConfirmModal from './components/RestoreConfirmModal';
import { format } from 'date-fns';

const App: React.FC = () => {
  const [notes, setNotes] = useState<StickyNote[]>([]);
  const [archivedNotes, setArchivedNotes] = useState<StickyNote[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [lastFocusedId, setLastFocusedId] = useState<string | null>(null);
  const [clipboard, setClipboard] = useState<StickyNote | null>(null);
  const [editingNote, setEditingNote] = useState<StickyNote | null>(null);
  const [lastUsedColor, setLastUsedColor] = useState(NOTE_COLORS[0].hex);
  const [contextMenu, setContextMenu] = useState<{ x: number, y: number, note: StickyNote } | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [isHoveringNote, setIsHoveringNote] = useState(false);
  const [newNoteId, setNewNoteId] = useState<string | null>(null);
  
  const [isArchiveOpen, setIsArchiveOpen] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<any | null>(null);
  
  // UI states for the new Archive Canvas feature
  const [isActionMenuOpen, setIsActionMenuOpen] = useState(false);
  const [showArchiveCanvasConfirm, setShowArchiveCanvasConfirm] = useState(false);

  const boardRef = useRef<HTMLDivElement>(null);
  const maxZ = useRef(1);
  const feedbackTimeout = useRef<number | null>(null);
  
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    })
  );

  const densityFactors = useMemo(() => {
    const counts: Record<string, number> = {};
    Object.values(QuadrantID).forEach(id => {
      counts[id] = notes.filter(n => n.quadrant === id).length;
    });
    
    const factors: Record<string, number> = {};
    const threshold = 5;
    const maxDensity = 12;

    Object.entries(counts).forEach(([id, count]) => {
      factors[id] = Math.min(Math.max((count - threshold) / (maxDensity - threshold), 0), 1);
    });

    return factors;
  }, [notes]);

  useEffect(() => {
    const sessionRestore = sessionStorage.getItem('quadrant_temp_restore');
    if (sessionRestore) {
      const data = JSON.parse(sessionRestore);
      setNotes(data.notes);
      sessionStorage.removeItem('quadrant_temp_restore');
      triggerFeedback("New workspace initialized");
    } else {
      const saved = Persistence.loadBoard();
      const archived = Persistence.loadArchive();
      setArchivedNotes(archived);
      if (saved && saved.length > 0) {
        setNotes(saved);
        maxZ.current = Math.max(...saved.map(n => n.zIndex), 1);
        const latestNote = [...saved].sort((a, b) => b.createdAt - a.createdAt)[0];
        if (latestNote) setLastUsedColor(latestNote.color);
        setHasInteracted(true);
      }
    }
    const interacted = localStorage.getItem('quadrant_has_interacted');
    if (interacted) setHasInteracted(true);
  }, []);

  // Shared cloning factory logic
  const createClonedNote = (source: StickyNote, offset: number = 24): StickyNote => {
    maxZ.current += 1;
    const id = crypto.randomUUID();
    const noteWidth = source.width || 200;
    const noteHeight = source.height || 150;

    let posX = source.position.x + offset;
    let posY = source.position.y + offset;

    // Boundary check to keep duplicated note on board
    if (boardRef.current) {
      const rect = boardRef.current.getBoundingClientRect();
      posX = Math.max(0, Math.min(posX, rect.width - noteWidth));
      posY = Math.max(0, Math.min(posY, rect.height - noteHeight));
    }

    return {
      ...source,
      id,
      createdAt: Date.now(),
      zIndex: maxZ.current,
      position: { x: posX, y: posY },
    };
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const inInput = ['TEXTAREA', 'INPUT'].includes(document.activeElement?.tagName || '');
      
      const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
      const cmdKey = isMac ? e.metaKey : e.ctrlKey;

      // Copy (Ctrl/Cmd + C)
      if (!inInput && cmdKey && e.key.toLowerCase() === 'c' && lastFocusedId) {
        const noteToCopy = notes.find(n => n.id === lastFocusedId);
        if (noteToCopy) handleCopyNote(noteToCopy);
      }

      // Paste (Ctrl/Cmd + V)
      if (!inInput && cmdKey && e.key.toLowerCase() === 'v' && clipboard) {
        handlePaste();
      }

      // D for Done (only when not typing)
      if (!inInput && e.key.toLowerCase() === 'd' && lastFocusedId) {
        const note = notes.find(n => n.id === lastFocusedId);
        if (note) handleToggleDone(note);
      }

      // A for Archive (only when not typing)
      if (!inInput && e.key.toLowerCase() === 'a' && lastFocusedId) {
        const note = notes.find(n => n.id === lastFocusedId);
        if (note) handleArchiveNote(note);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lastFocusedId, clipboard, notes]);

  useEffect(() => {
    Persistence.saveBoard(notes);
    Persistence.saveArchive(archivedNotes);
    if (notes.length > 0 && !hasInteracted) {
      setHasInteracted(true);
      localStorage.setItem('quadrant_has_interacted', 'true');
    }
  }, [notes, archivedNotes]);

  const triggerFeedback = (message: string) => {
    if (feedbackTimeout.current) window.clearTimeout(feedbackTimeout.current);
    setFeedback(message);
    feedbackTimeout.current = window.setTimeout(() => setFeedback(null), 3500);
  };

  // Logic for archiving the entire canvas
  const handleArchiveCanvas = () => {
    if (notes.length === 0) return;
    
    // Create a Thinking Session snapshot representing the completed thinking phase
    const sessionName = `Thinking Session ${format(new Date(), 'MMM d, HH:mm')}`;
    Persistence.createSnapshot(sessionName, notes, true); 
    
    setNotes([]);
    setShowArchiveCanvasConfirm(false);
    setIsActionMenuOpen(false);
    
    // Reset interaction state to show the welcome text on the fresh canvas
    setHasInteracted(false);
    localStorage.removeItem('quadrant_has_interacted');
    
    triggerFeedback("Session archived. A fresh space awaits.");
  };

  const handleToggleDone = (note: StickyNote) => {
    const isNowDone = note.status !== 'done';
    const updated = {
      ...note,
      status: (isNowDone ? 'done' : 'active') as any,
      doneAt: isNowDone ? new Date().toISOString() : undefined
    };
    updateNote(updated);
    if (isNowDone) triggerFeedback("Intention settled. Press A to archive.");
  };

  const handleArchiveNote = (note: StickyNote) => {
    const archived = {
      ...note,
      status: 'archived' as any,
      archivedAt: new Date().toISOString()
    };
    setNotes(prev => prev.filter(n => n.id !== note.id));
    setArchivedNotes(prev => [archived, ...prev]);
    triggerFeedback("Moved to archive.");
    if (lastFocusedId === note.id) setLastFocusedId(null);
  };

  const handleRestoreNote = (note: StickyNote) => {
    const restored = {
      ...note,
      status: note.status === 'archived' ? 'done' : note.status, // preserve status but reactivate
      archivedAt: undefined,
      zIndex: ++maxZ.current
    };
    setArchivedNotes(prev => prev.filter(n => n.id !== note.id));
    setNotes(prev => [...prev, restored]);
    triggerFeedback("Note restored to canvas.");
  };

  const handlePermanentDeleteNote = (id: string) => {
    setArchivedNotes(prev => prev.filter(n => n.id !== id));
    triggerFeedback("Note erased.");
  };

  const handleRestoreSnapshot = (snapshot: SnapshotExportV2) => {
    setPendingRestore(snapshot);
  };

  const executeRestore = (mode: 'replace' | 'new_workspace') => {
    if (!pendingRestore) return;

    if (mode === 'replace') {
      setNotes(pendingRestore.notes);
      maxZ.current = Math.max(...pendingRestore.notes.map((n: any) => n.zIndex || 1), 1);
      triggerFeedback("Canvas replaced");
      setIsArchiveOpen(false);
    } else {
      sessionStorage.setItem('quadrant_temp_restore', JSON.stringify(pendingRestore));
      window.open(window.location.href, '_blank');
    }
    setPendingRestore(null);
  };

  const addNoteAt = (x: number, y: number, quadrant?: QuadrantID, shouldEdit = false) => {
    maxZ.current += 1;
    const id = crypto.randomUUID();
    const noteWidth = 200;
    const noteHeight = 150;
    const spawnPadding = 32;

    let posX = x - noteWidth / 2;
    let posY = y - noteHeight / 2;

    if (boardRef.current) {
      const rect = boardRef.current.getBoundingClientRect();
      posX = Math.max(spawnPadding, Math.min(posX, rect.width - noteWidth - spawnPadding));
      posY = Math.max(spawnPadding, Math.min(posY, rect.height - noteHeight - spawnPadding));
    }

    const newNote: StickyNote = {
      id,
      text: '',
      quadrant: quadrant || QuadrantID.DO,
      color: lastUsedColor,
      createdAt: Date.now(),
      width: noteWidth,
      height: noteHeight,
      position: { x: posX, y: posY },
      rotation: (Math.random() - 0.5) * 4,
      zIndex: maxZ.current,
      status: 'active'
    };
    setNotes(prev => [...prev, newNote]);
    setNewNoteId(id);
    setLastFocusedId(id);
    if (shouldEdit) setEditingNote(newNote);
  };

  const handleCopyNote = (note: StickyNote) => {
    setClipboard({ ...note });
    triggerFeedback("Copied to clipboard.");
  };

  const handlePaste = () => {
    if (!clipboard) return;
    const pastedNote = createClonedNote(clipboard);
    setNotes(prev => [...prev, pastedNote]);
    setLastFocusedId(pastedNote.id);
    setNewNoteId(null);
  };

  const handleDuplicateNote = (note: StickyNote) => {
    if (!note) return;
    const duplicatedNote = createClonedNote(note);
    setNotes(prev => [...prev, duplicatedNote]);
    setLastFocusedId(duplicatedNote.id);
    setNewNoteId(null);
  };

  const addNoteSimple = (quadrant: QuadrantID) => {
    if (!boardRef.current) return;
    const rect = boardRef.current.getBoundingClientRect();
    let x = rect.width / 4;
    let y = rect.height / 4;
    if (quadrant === QuadrantID.DECIDE || quadrant === QuadrantID.DELETE) x += rect.width / 2;
    if (quadrant === QuadrantID.DELEGATE || quadrant === QuadrantID.DELETE) y += rect.height / 2;
    addNoteAt(x + (Math.random() - 0.5) * 40, y + (Math.random() - 0.5) * 40, quadrant, false);
  };

  const handleBoardDoubleClick = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    const isBackground = target.closest('.dot-grid-layer') || 
                         target.classList.contains('quadrant-area') || 
                         target.classList.contains('notes-container');
    
    if (!isBackground || !boardRef.current) return;

    const rect = boardRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    let quadrant = QuadrantID.DO;
    if (x < rect.width / 2) {
      quadrant = y < rect.height / 2 ? QuadrantID.DO : QuadrantID.DELEGATE;
    } else {
      quadrant = y < rect.height / 2 ? QuadrantID.DECIDE : QuadrantID.DELETE;
    }
    
    addNoteAt(x, y, quadrant, false);
  };

  const updateNote = (updated: StickyNote) => {
    setNotes(prev => prev.map(n => n.id === updated.id ? updated : n));
    setLastUsedColor(updated.color);
  };

  const handleResize = (id: string, width: number, height: number) => {
    setNotes(prev => {
        const boardRect = boardRef.current?.getBoundingClientRect();
        return prev.map(n => {
            if (n.id !== id) return n;
            let clampedWidth = width;
            let clampedHeight = height;
            if (boardRect) {
              clampedWidth = Math.min(width, boardRect.width - n.position.x);
              clampedHeight = Math.min(height, boardRect.height - n.position.y);
            }
            return { ...n, width: clampedWidth, height: clampedHeight };
        });
    });
  };

  const handleRotate = (id: string, rotation: number) => {
    setNotes(prev => prev.map(n => n.id === id ? { ...n, rotation } : n));
  };

  const handleFocus = (id: string) => {
    maxZ.current += 1;
    setLastFocusedId(id);
    setNotes(prev => prev.map(n => n.id === id ? { ...n, zIndex: maxZ.current } : n));
  };

  const deleteNote = (id: string) => {
    setNotes(prev => prev.filter(n => n.id !== id));
    if (lastFocusedId === id) setLastFocusedId(null);
  };

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string);
    handleFocus(event.active.id as string);
    setContextMenu(null);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, delta } = event;
    const activeNote = notes.find(n => n.id === active.id);
    
    if (activeNote && boardRef.current) {
      const rect = boardRef.current.getBoundingClientRect();
      const noteWidth = activeNote.width || 200;
      const noteHeight = activeNote.height || 150;

      let newX = activeNote.position.x + delta.x;
      let newY = activeNote.position.y + delta.y;
      
      newX = Math.max(0, Math.min(newX, rect.width - noteWidth));
      newY = Math.max(0, Math.min(newY, rect.height - noteHeight));

      const centerX = newX + noteWidth / 2;
      const centerY = newY + noteHeight / 2;

      let newQuadrant = activeNote.quadrant;
      if (centerX < rect.width / 2) {
        newQuadrant = centerY < rect.height / 2 ? QuadrantID.DO : QuadrantID.DELEGATE;
      } else {
        newQuadrant = centerY < rect.height / 2 ? QuadrantID.DECIDE : QuadrantID.DELETE;
      }

      setNotes(prev => prev.map(n => 
        n.id === active.id ? { 
          ...n, 
          position: { x: newX, y: newY },
          quadrant: newQuadrant,
          rotation: n.rotation + (Math.random() - 0.5) * 0.2
        } : n
      ));
    }
    setActiveId(null);
  };

  const handleNoteRightClick = (e: React.MouseEvent, note: StickyNote) => {
    setContextMenu({ x: e.clientX, y: e.clientY, note });
    handleFocus(note.id);
  };

  const activeNote = activeId ? notes.find(n => n.id === activeId) : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#fcfcfc] overflow-hidden selection:bg-black/5 font-inter">
      <header className="group px-10 py-8 flex justify-between items-center bg-white border-b border-gray-100 z-[100] select-none">
        <div className="flex flex-col space-y-0.5">
          <h1 className="text-[14px] font-semibold tracking-[0.5em] uppercase text-black">Quadrant</h1>
          <span className="text-[8px] font-bold text-gray-400 uppercase tracking-widest opacity-40 group-hover:text-black/60 group-hover:opacity-100 transition-all duration-300">Spatial Cognition</span>
        </div>
        
        <div className="flex items-center space-x-12">
          <div className="hidden md:flex items-center space-x-3 opacity-40 group-hover:opacity-100 transition-all duration-300">
             <div className="w-1 h-1 rounded-full bg-green-400" />
             <span className="text-[9px] font-medium text-gray-400 uppercase tracking-widest group-hover:text-black/60">local-first</span>
          </div>
          <div className="flex items-center space-x-6">
            <button 
              onClick={() => setIsArchiveOpen(true)}
              className="text-[10px] font-semibold tracking-widest text-gray-400 hover:text-black uppercase transition-all"
            >
              Archive {archivedNotes.length > 0 && `(${archivedNotes.length})`}
            </button>
            
            {/* Overflow menu button */}
            <div className="relative">
              <button 
                onClick={() => setIsActionMenuOpen(!isActionMenuOpen)}
                className={`p-2 transition-all ${isActionMenuOpen ? 'text-black' : 'text-gray-300 hover:text-black'}`}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <circle cx="12" cy="12" r="1" fill="currentColor" />
                  <circle cx="12" cy="5" r="1" fill="currentColor" />
                  <circle cx="12" cy="19" r="1" fill="currentColor" />
                </svg>
              </button>
              
              {isActionMenuOpen && (
                <>
                  <div className="fixed inset-0 z-[10]" onClick={() => setIsActionMenuOpen(false)} />
                  <div className="absolute right-0 mt-2 w-56 bg-white border border-black/5 shadow-[0_10px_30px_-5px_rgba(0,0,0,0.1)] rounded-lg py-2 z-[20] animate-in fade-in slide-in-from-top-2 duration-200">
                    <button 
                      onClick={() => {
                        if (notes.length > 0) setShowArchiveCanvasConfirm(true);
                        setIsActionMenuOpen(false);
                      }}
                      className={`w-full text-left px-4 py-2 text-[11px] font-bold tracking-widest uppercase transition-colors ${notes.length === 0 ? 'text-gray-200 cursor-not-allowed' : 'text-gray-700 hover:bg-gray-50'}`}
                      disabled={notes.length === 0}
                    >
                      Archive current canvas & start fresh
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>

          <button 
            onClick={() => addNoteSimple(QuadrantID.DO)}
            className="bg-black text-white px-9 py-2.5 rounded-full text-[10px] font-bold tracking-widest uppercase hover:bg-gray-800 transition-all hover:scale-[1.03] active:scale-95 shadow-lg shadow-black/5"
          >
            New Intention
          </button>
        </div>
      </header>

      <main className="flex-1 relative overflow-hidden">
        <div 
          ref={boardRef}
          onDoubleClick={handleBoardDoubleClick}
          className={`absolute inset-0 bg-white overflow-hidden dot-grid-layer transition-opacity duration-1000 ${activeId ? 'opacity-30' : 'opacity-100'}`}
        >
          {!hasInteracted && notes.length === 0 && (
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10 pointer-events-none transition-opacity duration-1000 text-center">
               <span className="text-[10px] font-medium tracking-[0.3em] uppercase text-black opacity-10 animate-pulse block">
                a space for reflection
               </span>
               <span className="text-[9px] font-medium tracking-[0.2em] uppercase text-gray-400 opacity-20 mt-4 block">
                double-click to clarify your thoughts
               </span>
            </div>
          )}

          <div className="absolute top-1/2 left-0 w-full h-px bg-black/[0.05] axis-line z-0" />
          <div className="absolute left-1/2 top-0 h-full w-px bg-black/[0.05] axis-line z-0" />

          <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 pointer-events-none">
            {QUADRANTS.map((quad) => {
              const densityFactor = densityFactors[quad.id] || 0;
              const dotOpacity = 0.08 + (densityFactor * 0.1);
              const labelOpacity = Math.max(0.25 - (densityFactor * 0.15), 0.05);

              return (
                <div 
                  key={quad.id} 
                  className="quadrant-area group pointer-events-auto relative flex flex-col items-center justify-center p-12 overflow-hidden transition-all duration-1000"
                >
                  <div 
                    className="absolute inset-0 transition-opacity duration-1000" 
                    style={{ 
                      backgroundImage: 'radial-gradient(#000000 1px, transparent 0)', 
                      backgroundSize: '32px 32px',
                      opacity: quad.id === QuadrantID.DECIDE ? dotOpacity * 0.5 : dotOpacity
                    }}
                  />
                  <h3 
                    className="text-[10px] font-bold tracking-[0.4em] uppercase text-gray-400 group-hover:text-black/60 transition-all duration-1000 mb-3 relative z-10"
                    style={{ opacity: labelOpacity }}
                  >
                    {quad.title}
                  </h3>
                </div>
              );
            })}
          </div>

          <DndContext
            sensors={sensors}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
          >
            <div className="relative w-full h-full pointer-events-auto notes-container">
              {notes.map((note) => (
                <div 
                  key={note.id}
                  onMouseEnter={() => setIsHoveringNote(true)}
                  onMouseLeave={() => setIsHoveringNote(false)}
                >
                  <StickyNoteComp
                    note={note}
                    onEdit={updateNote}
                    onDelete={deleteNote}
                    onResize={handleResize}
                    onRotate={handleRotate}
                    onFocus={handleFocus}
                    onRightClick={handleNoteRightClick}
                    autoEdit={note.id === newNoteId}
                  />
                </div>
              ))}
            </div>
            
            <DragOverlay dropAnimation={null}>
              {activeNote ? (
                <div className="pointer-events-none scale-[1.01] transition-transform duration-300">
                  <StickyNoteComp
                    note={activeNote}
                    onEdit={() => {}}
                    onDelete={() => {}}
                    onResize={() => {}}
                    onRotate={() => {}}
                    onFocus={() => {}}
                    isOverlay
                  />
                </div>
              ) : null}
            </DragOverlay>
          </DndContext>
        </div>
      </main>

      <footer className="group px-12 py-8 flex justify-between items-center select-none bg-white border-t border-gray-50 overflow-hidden">
        <div className="flex-1 flex items-center">
           <p className={`text-[10px] font-medium tracking-[0.25em] uppercase transition-all duration-500 transform ${feedback ? 'text-black opacity-100 translate-y-0' : 'text-gray-300 opacity-40 group-hover:text-black/60 group-hover:opacity-100 translate-y-1'}`}>
            {feedback || "Organize and act around priorities."}
          </p>
        </div>
        <div className="flex items-center gap-10">
           <span className={`text-[9px] font-bold tracking-widest uppercase text-gray-400 transition-all duration-300 ${!hasInteracted ? 'opacity-30' : 'opacity-10 group-hover:text-black/50 group-hover:opacity-100'}`}>double-click to place</span>
           <span className={`text-[9px] font-bold tracking-widest uppercase text-gray-400 transition-all duration-300 ${(isHoveringNote && !hasInteracted) ? 'opacity-40 translate-y-[-2px]' : 'opacity-10 group-hover:text-black/50 group-hover:opacity-100'}`}>right-click to refine</span>
        </div>
      </footer>

      {editingNote && (
        <NoteModal
          note={editingNote}
          onSave={updateNote}
          onClose={() => setEditingNote(null)}
        />
      )}

      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          note={contextMenu.note}
          onClose={() => setContextMenu(null)}
          onEdit={() => setEditingNote(contextMenu.note)}
          onDelete={() => deleteNote(contextMenu.note.id)}
          onCopy={() => handleDuplicateNote(contextMenu.note)}
          onToggleDone={() => handleToggleDone(contextMenu.note)}
          onArchive={() => handleArchiveNote(contextMenu.note)}
        />
      )}

      <ArchiveDrawer
        isOpen={isArchiveOpen}
        onClose={() => setIsArchiveOpen(false)}
        currentNotes={notes}
        onRestoreSnapshot={handleRestoreSnapshot}
        onRestoreNote={handleRestoreNote}
        onDeleteNote={handlePermanentDeleteNote}
      />

      {pendingRestore && (
        <RestoreConfirmModal
          snapshot={pendingRestore}
          onConfirm={executeRestore}
          onCancel={() => setPendingRestore(null)}
        />
      )}
      
      {/* Confirmation Modal for Archive Canvas */}
      {showArchiveCanvasConfirm && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-white/20 backdrop-blur-md animate-in fade-in duration-300">
          <div className="bg-white w-full max-md shadow-[0_40px_100px_-20px_rgba(0,0,0,0.15)] rounded-2xl p-10 border border-black/5 animate-in zoom-in-95 duration-500 font-inter">
            <h3 className="text-[11px] font-bold tracking-[0.4em] uppercase text-black mb-4">Start fresh?</h3>
            <p className="text-[12px] text-gray-400 leading-relaxed mb-10">
              Your current intentions will be moved to the Archive where they can be restored later. This space will be cleared for new reflection.
            </p>
            <div className="space-y-3">
              <button 
                onClick={handleArchiveCanvas}
                className="w-full bg-black text-white py-4 rounded-xl text-[11px] font-bold tracking-widest uppercase hover:bg-gray-800 transition-all"
              >
                Archive & Start Fresh
              </button>
              <button 
                onClick={() => setShowArchiveCanvasConfirm(false)}
                className="w-full text-gray-400 py-4 text-[11px] font-bold tracking-widest uppercase hover:text-black transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
