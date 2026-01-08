
import React, { useEffect, useRef } from 'react';
import { StickyNote } from '../types';

interface ContextMenuProps {
  x: number;
  y: number;
  note: StickyNote;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onCopy: () => void;
  onToggleDone: () => void;
  onArchive: () => void;
}

const ContextMenu: React.FC<ContextMenuProps> = ({ 
  x, y, note, onClose, onEdit, onDelete, onCopy, onToggleDone, onArchive 
}) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose]);

  const adjustedX = Math.min(x, window.innerWidth - 220);
  const adjustedY = Math.min(y, window.innerHeight - 320);

  const isDone = note.status === 'done';

  return (
    <div
      ref={menuRef}
      className="fixed z-[200] w-56 bg-white border border-black/5 shadow-[0_10px_30px_-5px_rgba(0,0,0,0.15)] rounded-lg py-1 animate-in fade-in zoom-in-95 duration-100"
      style={{ top: adjustedY, left: adjustedX }}
    >
      <button
        onClick={(e) => { e.stopPropagation(); onToggleDone(); onClose(); }}
        className="w-full px-3 py-2 text-left hover:bg-gray-50 flex items-center justify-between group transition-colors"
      >
        <span className={`text-[13px] font-medium ${isDone ? 'text-gray-400' : 'text-gray-700'}`}>
          {isDone ? 'Mark as active' : 'Mark as done'}
        </span>
        <span className="text-[10px] text-gray-300 group-hover:text-gray-400 font-mono tracking-tighter">D</span>
      </button>

      <button
        onClick={(e) => { e.stopPropagation(); onArchive(); onClose(); }}
        className="w-full px-3 py-2 text-left hover:bg-gray-50 flex items-center justify-between group transition-colors"
      >
        <span className={`text-[13px] font-medium text-gray-700 ${isDone ? 'font-bold' : ''}`}>Move to Archive</span>
        <span className="text-[10px] text-gray-300 group-hover:text-gray-400 font-mono tracking-tighter">A</span>
      </button>

      <div className="h-px bg-gray-100 my-1 mx-2" />

      <button
        onClick={(e) => { e.stopPropagation(); onEdit(); onClose(); }}
        className="w-full px-3 py-2 text-left hover:bg-gray-50 flex items-center justify-between group transition-colors"
      >
        <span className="text-[13px] font-medium text-gray-700">Refine Settings</span>
        <span className="text-[10px] text-gray-300 group-hover:text-gray-400 font-mono tracking-tighter">Enter</span>
      </button>

      <button
        onClick={(e) => { e.stopPropagation(); onCopy(); onClose(); }}
        className="w-full px-3 py-2 text-left hover:bg-gray-50 flex items-center justify-between group transition-colors"
      >
        <span className="text-[13px] font-medium text-gray-700">Duplicate</span>
        <span className="text-[10px] text-gray-300 group-hover:text-gray-400 font-mono tracking-tighter">{isMac ? '⌘C' : 'Ctrl+C'}</span>
      </button>
      
      <div className="h-px bg-gray-100 my-1 mx-2" />
      
      <button
        onClick={(e) => { e.stopPropagation(); onDelete(); onClose(); }}
        className="w-full px-3 py-2 text-left hover:bg-red-50 flex items-center justify-between group transition-colors"
      >
        <span className="text-[13px] font-medium text-red-500">Delete Permanently</span>
        <span className="text-[10px] text-red-200 group-hover:text-red-300 font-mono tracking-tighter">Del</span>
      </button>
    </div>
  );
};

export default ContextMenu;
