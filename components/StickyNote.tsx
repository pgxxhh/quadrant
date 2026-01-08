
import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { StickyNote as StickyNoteType } from '../types';
import { format, isToday, isPast, isValid } from 'date-fns';

interface StickyNoteProps {
  note: StickyNoteType;
  onEdit: (note: StickyNoteType) => void;
  onDelete: (id: string) => void;
  onResize: (id: string, width: number, height: number) => void;
  onRotate: (id: string, rotation: number) => void;
  onFocus: (id: string) => void;
  onRightClick?: (e: React.MouseEvent, note: StickyNoteType) => void;
  isOverlay?: boolean;
  autoEdit?: boolean;
}

const MIN_SIZE = 140;
const MAX_SIZE = 1200;

const StickyNote: React.FC<StickyNoteProps> = ({ 
  note, 
  onEdit, 
  onDelete, 
  onResize, 
  onRotate,
  onFocus,
  onRightClick,
  isOverlay,
  autoEdit
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    isDragging
  } = useDraggable({ 
    id: note.id,
    disabled: isOverlay
  });

  const [isResizing, setIsResizing] = useState(false);
  const [isRotating, setIsRotating] = useState(false);
  const [isEditingText, setIsEditingText] = useState(false);
  const [localText, setLocalText] = useState(note.text);
  
  const resizeRef = useRef<{ startX: number; startY: number; startWidth: number; startHeight: number } | null>(null);
  const rotateRef = useRef<{ centerX: number; centerY: number; startAngle: number } | null>(null);
  const noteRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setLocalText(note.text);
  }, [note.text]);

  useEffect(() => {
    if (autoEdit && !isOverlay) {
      setIsEditingText(true);
      const timer = setTimeout(() => {
        textareaRef.current?.focus();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [autoEdit, isOverlay]);

  const setRefs = (el: HTMLDivElement | null) => {
    setNodeRef(el);
    noteRef.current = el;
  };

  const handleResizeStart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsResizing(true);
    resizeRef.current = { 
      startX: e.clientX, 
      startY: e.clientY,
      startWidth: note.width || 200,
      startHeight: note.height || 150
    };

    const handleMouseMove = (moveEvent: MouseEvent) => {
      if (!resizeRef.current) return;
      const deltaX = moveEvent.clientX - resizeRef.current.startX;
      const deltaY = moveEvent.clientY - resizeRef.current.startY;
      onResize(note.id, 
        Math.min(Math.max(resizeRef.current.startWidth + deltaX, MIN_SIZE), MAX_SIZE),
        Math.min(Math.max(resizeRef.current.startHeight + deltaY, MIN_SIZE), MAX_SIZE)
      );
    };

    const handleMouseUp = () => {
      setIsResizing(false);
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  const handleRotateStart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!noteRef.current) return;
    setIsRotating(true);
    const rect = noteRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const startAngle = Math.atan2(e.clientY - centerY, e.clientX - centerX) * (180 / Math.PI) - note.rotation;
    rotateRef.current = { centerX, centerY, startAngle };

    const handleMouseMove = (moveEvent: MouseEvent) => {
      if (!rotateRef.current) return;
      const angle = Math.atan2(moveEvent.clientY - rotateRef.current.centerY, moveEvent.clientX - rotateRef.current.centerX) * (180 / Math.PI);
      let newRotation = angle - rotateRef.current.startAngle;
      if (moveEvent.shiftKey) newRotation = Math.round(newRotation / 15) * 15;
      onRotate(note.id, newRotation);
    };

    const handleMouseUp = () => {
      setIsRotating(false);
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    if (onRightClick) onRightClick(e, note);
  };

  const handleTextClick = (e: React.MouseEvent) => {
    if (isDragging || isResizing || isRotating || isOverlay) return;
    e.stopPropagation();
    setIsEditingText(true);
    setTimeout(() => textareaRef.current?.focus(), 0);
  };

  const handleTextBlur = () => {
    setIsEditingText(false);
    onEdit({ ...note, text: localText });
  };

  const isDone = note.status === 'done';

  const deadlineLabel = useMemo(() => {
    if (!note.deadline) return null;
    const date = new Date(note.deadline);
    if (!isValid(date)) return '·';
    return format(date, 'MMM d').toUpperCase();
  }, [note.deadline]);

  const doneLabel = useMemo(() => {
    if (!isDone || !note.doneAt) return null;
    const date = new Date(note.doneAt);
    if (!isValid(date)) return 'DONE';
    return `SETTLED · ${format(date, 'MMM d').toUpperCase()}`;
  }, [isDone, note.doneAt]);

  const idleShadow = isDone ? '0 1px 2px rgba(0,0,0,0.02)' : '0 2px 4px rgba(0,0,0,0.04), 0 12px 32px -8px rgba(0,0,0,0.08)';
  const activeShadow = '0 30px 60px -15px rgba(0,0,0,0.08), 0 15px 30px -10px rgba(0,0,0,0.03)';

  const style: React.CSSProperties = {
    position: 'absolute',
    left: isOverlay ? 0 : note.position.x,
    top: isOverlay ? 0 : note.position.y,
    transform: isOverlay 
      ? `rotate(${note.rotation}deg)` 
      : transform 
        ? `${CSS.Translate.toString(transform)} rotate(${note.rotation}deg)` 
        : `rotate(${note.rotation}deg)`,
    width: note.width ? `${note.width}px` : '200px',
    height: note.height ? `${note.height}px` : 'auto',
    backgroundColor: note.color,
    zIndex: isDragging || isOverlay ? 9999 : note.zIndex,
    cursor: isDragging ? 'grabbing' : 'default',
    boxShadow: isDragging || isOverlay ? activeShadow : idleShadow,
    opacity: isDone && !isDragging && !isOverlay ? 0.8 : 1,
    transition: isDragging || isResizing || isRotating || isOverlay ? 'none' : 'transform 0.6s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.4s ease, opacity 0.5s ease',
  };

  const splitText = (text: string) => {
    const lines = text.split('\n');
    return {
      title: lines[0] || '',
      body: lines.slice(1).join('\n') || ''
    };
  };

  const { title, body } = splitText(localText);

  return (
    <div
      ref={setRefs}
      style={style}
      onMouseDown={() => !isOverlay && onFocus(note.id)}
      onContextMenu={handleContextMenu}
      className={`group p-8 md:p-10 rounded-sm paper-texture border border-black/[0.015] flex flex-col select-none overflow-visible`}
    >
      <div 
        className="absolute bottom-0 right-0 w-4 h-4 pointer-events-none opacity-[0.05] transition-opacity group-hover:opacity-20"
        style={{
          background: `linear-gradient(135deg, transparent 50%, rgba(0,0,0,0.08) 50%, rgba(0,0,0,0.03) 100%)`,
          clipPath: 'polygon(100% 0, 0 100%, 100% 100%)'
        }}
      />

      <div className="absolute bottom-4 right-8 pointer-events-none select-none z-30 flex flex-col items-end space-y-1">
        {doneLabel && (
          <span className="text-[7px] font-bold tracking-[0.2em] uppercase text-black/20 font-inter">
            {doneLabel}
          </span>
        )}
        {deadlineLabel && !isDone && (
          <span className="text-[8px] font-bold tracking-[0.25em] uppercase text-black/30 font-inter group-hover:text-black/60 transition-all duration-500">
            {deadlineLabel}
          </span>
        )}
      </div>

      {!isOverlay && (
        <div 
          onMouseDown={handleRotateStart}
          className="absolute -top-6 left-1/2 -translate-x-1/2 w-6 h-6 flex items-center justify-center opacity-0 group-hover:opacity-100 cursor-alias transition-all hover:scale-125 z-20"
        >
          <div className="w-1 h-1 bg-black/10 rounded-full" />
        </div>
      )}

      <div className="absolute top-4 right-4 flex items-center space-x-2 z-10 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
        <div 
          {...attributes} 
          {...listeners} 
          className="p-1 text-gray-300 hover:text-black cursor-grab active:cursor-grabbing transition-colors"
        >
          <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4">
              <circle cx="12" cy="5" r="1" />
              <circle cx="12" cy="12" r="1" />
              <circle cx="12" cy="19" r="1" />
          </svg>
        </div>
      </div>

      <div className="flex flex-col h-full flex-grow overflow-hidden cursor-text" onClick={handleTextClick}>
        {isEditingText ? (
          <textarea
            ref={textareaRef}
            className="w-full h-full bg-transparent border-none focus:ring-0 resize-none text-[15px] font-normal text-gray-800 leading-relaxed outline-none placeholder-gray-200"
            value={localText}
            placeholder="Clarify your intention..."
            onChange={(e) => setLocalText(e.target.value)}
            onBlur={handleTextBlur}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                handleTextBlur();
              }
            }}
          />
        ) : (
          <div className={`overflow-hidden transition-opacity duration-500 ${isDone ? 'opacity-40' : 'opacity-100'}`}>
             {title || body ? (
               <>
                <p className={`text-[15px] font-medium text-gray-900 leading-snug mb-2 transition-opacity ${title ? 'opacity-100' : 'opacity-20'} ${isDone ? 'line-through decoration-black/10' : ''}`}>
                  {title || "untitled"}
                </p>
                <p className="text-[14px] font-light text-gray-400 leading-relaxed whitespace-pre-wrap">
                  {body}
                </p>
               </>
             ) : (
               <p className="text-[14px] font-light text-gray-200 italic">
                  Clarify your intention...
               </p>
             )}
          </div>
        )}
      </div>

      {!isOverlay && (
        <div 
          onMouseDown={handleResizeStart}
          className="absolute bottom-1 right-1 w-6 h-6 cursor-nwse-resize opacity-0 group-hover:opacity-10 flex items-center justify-center transition-opacity z-20"
        >
          <div className="w-1 h-1 bg-black/40 rounded-full" />
        </div>
      )}
    </div>
  );
};

export default StickyNote;
