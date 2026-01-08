
import React from 'react';
// Changed SnapshotExportV1 to SnapshotExportV2 as defined in types.ts
import { SnapshotExportV2 } from '../types';

interface RestoreConfirmModalProps {
  // Changed type to SnapshotExportV2
  snapshot: SnapshotExportV2;
  onConfirm: (mode: 'replace' | 'new_workspace') => void;
  onCancel: () => void;
}

const RestoreConfirmModal: React.FC<RestoreConfirmModalProps> = ({ snapshot, onConfirm, onCancel }) => {
  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-white/20 backdrop-blur-md animate-in fade-in duration-300">
      <div className="bg-white w-full max-w-md shadow-[0_40px_100px_-20px_rgba(0,0,0,0.15)] rounded-2xl p-10 border border-black/5 animate-in zoom-in-95 duration-500 font-inter">
        <h3 className="text-[11px] font-bold tracking-[0.4em] uppercase text-black mb-4">Open Snapshot</h3>
        <p className="text-[14px] font-medium text-gray-600 mb-2">"{snapshot.canvas.name}"</p>
        <p className="text-[12px] text-gray-400 leading-relaxed mb-10">
          This will recover {snapshot.notes.length} notes from {new Date(snapshot.exportedAt).toLocaleDateString()}. How would you like to proceed?
        </p>
        
        <div className="space-y-3">
          <button 
            onClick={() => onConfirm('replace')}
            className="w-full bg-black text-white py-4 rounded-xl text-[11px] font-bold tracking-widest uppercase hover:bg-gray-800 transition-all"
          >
            Replace current canvas
          </button>
          <button 
            onClick={() => onConfirm('new_workspace')}
            className="w-full border border-black/10 text-black py-4 rounded-xl text-[11px] font-bold tracking-widest uppercase hover:bg-gray-50 transition-all"
          >
            Open in new window
          </button>
          <button 
            onClick={onCancel}
            className="w-full text-gray-400 py-4 text-[11px] font-bold tracking-widest uppercase hover:text-black transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

export default RestoreConfirmModal;
