
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { SnapshotIndexItem, StickyNote, NoteStatus } from '../types';
import * as Persistence from '../utils/persistence';
import { format } from 'date-fns';

interface ArchiveDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  currentNotes: StickyNote[];
  onRestoreSnapshot: (snapshot: any) => void;
  onRestoreNote: (note: StickyNote) => void;
  onDeleteNote: (id: string) => void;
}

const ArchiveDrawer: React.FC<ArchiveDrawerProps> = ({ 
  isOpen, onClose, currentNotes, onRestoreSnapshot, onRestoreNote, onDeleteNote 
}) => {
  const [snapshots, setSnapshots] = useState<SnapshotIndexItem[]>([]);
  const [archivedNotes, setArchivedNotes] = useState<StickyNote[]>([]);
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'notes' | 'snapshots'>('notes');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setSnapshots(Persistence.getSnapshotIndex());
      setArchivedNotes(Persistence.loadArchive());
      setError(null);
      setConfirmDeleteId(null);
    }
  }, [isOpen]);

  const filteredNotes = useMemo(() => {
    const s = search.toLowerCase().trim();
    const sorted = [...archivedNotes].sort((a, b) => 
      new Date(b.archivedAt || 0).getTime() - new Date(a.archivedAt || 0).getTime()
    );
    if (!s) return sorted;
    return sorted.filter(n => n.text.toLowerCase().includes(s));
  }, [archivedNotes, search]);

  const handleSaveSnapshot = () => {
    const name = `Workspace ${format(new Date(), 'HH:mm')}`;
    Persistence.createSnapshot(name, currentNotes);
    setSnapshots(Persistence.getSnapshotIndex());
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const result = Persistence.validateAndNormalize(event.target?.result as string);
      if (typeof result === 'string') {
        setError(result);
      } else {
        onRestoreSnapshot(result);
      }
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDeleteSnapshot = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    Persistence.deleteSnapshot(id);
    setSnapshots(Persistence.getSnapshotIndex());
  };

  const startRename = (id: string, name: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(id);
    setEditValue(name);
  };

  const submitRename = (id: string) => {
    Persistence.renameSnapshot(id, editValue);
    setSnapshots(Persistence.getSnapshotIndex());
    setEditingId(null);
  };

  const handlePermanentDelete = (id: string) => {
    try {
      onDeleteNote(id);
      setConfirmDeleteId(null);
      // Refresh local list
      setArchivedNotes(prev => prev.filter(n => n.id !== id));
    } catch (e) {
      setError("Failed to erase note. Please try again.");
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <div 
        className="fixed inset-0 bg-black/5 backdrop-blur-sm z-[200] animate-in fade-in duration-500"
        onClick={onClose}
      />
      <div className="fixed top-0 right-0 h-full w-full max-w-[420px] bg-white z-[201] shadow-2xl border-l border-black/5 flex flex-col animate-in slide-in-from-right duration-500 font-inter">
        <header className="px-10 py-10 flex flex-col border-b border-gray-50">
          <div className="flex justify-between items-center mb-8">
            <div>
              <h2 className="text-[11px] font-bold tracking-[0.4em] uppercase text-black">Archive</h2>
              <p className="text-[9px] text-gray-400 mt-1 uppercase tracking-widest font-medium opacity-60">Memory Management</p>
            </div>
            <button onClick={onClose} className="text-gray-300 hover:text-black transition-colors">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2">
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div className="flex space-x-8">
            <button 
              onClick={() => setActiveTab('notes')}
              className={`text-[10px] font-bold tracking-widest uppercase pb-2 border-b-2 transition-all ${activeTab === 'notes' ? 'border-black text-black' : 'border-transparent text-gray-300 hover:text-gray-500'}`}
            >
              Notes
            </button>
            <button 
              onClick={() => setActiveTab('snapshots')}
              className={`text-[10px] font-bold tracking-widest uppercase pb-2 border-b-2 transition-all ${activeTab === 'snapshots' ? 'border-black text-black' : 'border-transparent text-gray-300 hover:text-gray-500'}`}
            >
              Snapshots
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-10 space-y-8">
          {error && (
            <div className="p-4 bg-red-50 rounded-lg text-red-500 text-[10px] font-medium leading-relaxed uppercase tracking-wider animate-in fade-in duration-300">
              {error}
            </div>
          )}

          {activeTab === 'notes' && (
            <div className="space-y-6">
              <div className="relative">
                <input 
                  type="text"
                  placeholder="SEARCH RECOLLECTIONS..."
                  className="w-full bg-gray-50/50 border-none rounded-lg px-4 py-3 text-[10px] font-medium tracking-widest uppercase outline-none placeholder-gray-300 focus:ring-1 focus:ring-black/5"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <div className="space-y-4">
                {filteredNotes.length === 0 ? (
                  <p className="text-[11px] text-gray-300 italic py-4">No archived notes found.</p>
                ) : (
                  filteredNotes.map(note => (
                    <div 
                      key={note.id}
                      className="group p-5 rounded-xl border border-black/5 hover:border-black/10 transition-all bg-white hover:bg-gray-50/30"
                    >
                      <div className="flex items-start justify-between mb-3">
                        <div className="w-2 h-2 rounded-full border border-black/5" style={{ backgroundColor: note.color }} />
                        <span className="text-[8px] font-bold text-gray-300 tabular-nums uppercase tracking-widest">
                          {note.archivedAt ? format(new Date(note.archivedAt), 'MMM d, HH:mm') : 'SOME TIME AGO'}
                        </span>
                      </div>
                      <p className="text-[13px] text-gray-700 font-medium line-clamp-2 leading-relaxed mb-4">
                        {note.text.split('\n')[0] || "Untitled Intention"}
                      </p>
                      <div className={`flex items-center space-x-4 transition-opacity ${confirmDeleteId === note.id ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
                        {confirmDeleteId === note.id ? (
                          <div className="flex items-center space-x-4 w-full">
                            <span className="text-[8px] font-bold text-red-400 uppercase tracking-widest mr-auto animate-in slide-in-from-left-2 duration-300">Permanent Erase?</span>
                            <button 
                              onClick={() => setConfirmDeleteId(null)}
                              className="text-[9px] font-bold tracking-widest uppercase text-gray-300 hover:text-black transition-colors"
                            >
                              Cancel
                            </button>
                            <button 
                              onClick={() => handlePermanentDelete(note.id)}
                              className="text-[9px] font-bold tracking-widest uppercase text-red-500 transition-colors"
                            >
                              Erase
                            </button>
                          </div>
                        ) : (
                          <>
                            <button 
                              onClick={() => onRestoreNote(note)}
                              className="text-[9px] font-bold tracking-widest uppercase text-gray-400 hover:text-black transition-colors"
                            >
                              Restore
                            </button>
                            <button 
                              onClick={() => {
                                const clone: StickyNote = { 
                                  ...note, 
                                  id: crypto.randomUUID(), 
                                  status: 'active' as NoteStatus, 
                                  archivedAt: undefined, 
                                  doneAt: undefined 
                                };
                                onRestoreNote(clone);
                              }}
                              className="text-[9px] font-bold tracking-widest uppercase text-gray-400 hover:text-black transition-colors"
                            >
                              Duplicate
                            </button>
                            <button 
                              onClick={() => setConfirmDeleteId(note.id)}
                              className="text-[9px] font-bold tracking-widest uppercase text-red-200 hover:text-red-500 transition-colors"
                            >
                              Erase
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === 'snapshots' && (
            <div className="space-y-8">
              <div className="space-y-4">
                <button 
                  onClick={handleSaveSnapshot}
                  className="w-full bg-black text-white py-3.5 rounded-lg text-[10px] font-bold tracking-widest uppercase hover:bg-gray-800 transition-all flex items-center justify-center space-x-3"
                >
                  <span>Snapshot Current Canvas</span>
                </button>
                <button 
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full border border-black/10 text-black py-3.5 rounded-lg text-[10px] font-bold tracking-widest uppercase hover:bg-gray-50 transition-all flex items-center justify-center"
                >
                  Import Workspace JSON
                </button>
                <input type="file" ref={fileInputRef} className="hidden" accept=".json" onChange={handleImport} />
              </div>

              <div className="space-y-6">
                <h3 className="text-[9px] font-bold tracking-[0.3em] uppercase text-gray-400">Previous States</h3>
                {snapshots.length === 0 ? (
                  <p className="text-[11px] text-gray-300 italic">No snapshots stored locally.</p>
                ) : (
                  snapshots.map((item) => (
                    <div 
                      key={item.id}
                      className="group relative flex flex-col p-4 rounded-xl border border-transparent hover:border-black/5 hover:bg-gray-50/50 transition-all cursor-pointer"
                      onClick={() => onRestoreSnapshot(Persistence.getSnapshotData(item.id))}
                    >
                      <div className="flex justify-between items-start mb-2">
                        <div className="flex items-center space-x-2">
                          {item.isArchive && (
                            <span className="text-[7px] font-black bg-black text-white px-1.5 py-0.5 rounded-sm tracking-tighter uppercase shrink-0">Session</span>
                          )}
                          {editingId === item.id ? (
                            <input 
                              autoFocus
                              className="text-[13px] font-semibold bg-transparent border-b border-black outline-none w-full mr-4"
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              onBlur={() => submitRename(item.id)}
                              onKeyDown={(e) => e.key === 'Enter' && submitRename(item.id)}
                              onClick={(e) => e.stopPropagation()}
                            />
                          ) : (
                            <span className={`text-[13px] font-semibold ${item.isArchive ? 'text-black' : 'text-gray-800'}`}>{item.name}</span>
                          )}
                        </div>
                        <span className="text-[9px] font-bold text-gray-300 tabular-nums">{item.noteCount} notes</span>
                      </div>
                      
                      <div className="flex justify-between items-center mt-1">
                        <span className="text-[10px] text-gray-400 font-medium tabular-nums opacity-60">
                          {format(item.createdAt, 'MMM d, HH:mm')}
                        </span>
                        
                        <div className="flex items-center space-x-3 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              const data = Persistence.getSnapshotData(item.id);
                              if (data) Persistence.exportSnapshotToFile(data);
                            }}
                            className="p-1.5 hover:bg-white rounded transition-colors text-gray-400 hover:text-black"
                          >
                             <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" />
                            </svg>
                          </button>
                          <button 
                            onClick={(e) => startRename(item.id, item.name, e)}
                            className="p-1.5 hover:bg-white rounded transition-colors text-gray-400 hover:text-black"
                          >
                             <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                            </svg>
                          </button>
                          <button 
                            onClick={(e) => handleDeleteSnapshot(item.id, e)}
                            className="p-1.5 hover:bg-white rounded transition-colors text-gray-400 hover:text-red-500"
                          >
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                            </svg>
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <footer className="p-10 border-t border-gray-50 flex flex-col space-y-2">
            <p className="text-[9px] font-medium text-gray-400 uppercase tracking-widest opacity-40">Local-first architecture</p>
            <p className="text-[8px] text-gray-300 leading-relaxed italic">Archives and snapshots are stored in your browser's local memory.</p>
        </footer>
      </div>
    </>
  );
};

export default ArchiveDrawer;
