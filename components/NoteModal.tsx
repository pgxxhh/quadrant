
import React, { useState, useEffect, useRef } from 'react';
import { StickyNote, NOTE_COLORS } from '../types';
import { generateCalendarEvent } from '../utils/calendar';
// Replaced missing exports with parseJSON and local helpers
import { format, addMonths, subMonths, endOfMonth, endOfWeek, eachDayOfInterval, isSameMonth, isSameDay, isValid, parseJSON } from 'date-fns';

// Helper functions to replace missing date-fns exports in some environments
const startOfMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth(), 1);
const startOfWeek = (date: Date) => {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day;
  const result = new Date(d.setDate(diff));
  result.setHours(0, 0, 0, 0);
  return result;
};

interface NoteModalProps {
  note: StickyNote;
  onSave: (updated: StickyNote) => void;
  onClose: () => void;
}

const NoteModal: React.FC<NoteModalProps> = ({ note, onSave, onClose }) => {
  const [text, setText] = useState(note.text);
  const [deadline, setDeadline] = useState(note.deadline || '');
  const [color, setColor] = useState(note.color);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [viewDate, setViewDate] = useState(new Date());
  
  const pickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isPickerOpen) setIsPickerOpen(false);
        else onClose();
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setIsPickerOpen(false);
      }
    };
    window.addEventListener('keydown', handleEscape);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleEscape);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [onClose, isPickerOpen]);

  const handleSave = () => {
    onSave({
      ...note,
      text,
      deadline: deadline || undefined,
      color
    });
    onClose();
  };

  const handleDateSelect = (date: Date) => {
    // Format to ISO-like for persistence but clean for input
    setDeadline(format(date, 'yyyy-MM-dd'));
    setIsPickerOpen(false);
  };

  const renderCalendar = () => {
    const start = startOfWeek(startOfMonth(viewDate));
    const end = endOfWeek(endOfMonth(viewDate));
    const days = eachDayOfInterval({ start, end });
    const today = new Date();

    return (
      <div ref={pickerRef} className="absolute top-full left-0 mt-2 bg-white border border-black/5 shadow-2xl rounded-xl p-5 z-[110] w-[260px] animate-in fade-in zoom-in-95 duration-200">
        <div className="flex justify-between items-center mb-4">
          <button onClick={() => setViewDate(subMonths(viewDate, 1))} className="p-1 hover:bg-gray-50 rounded text-gray-400 transition-colors">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6"/></svg>
          </button>
          <span className="text-[10px] font-bold tracking-[0.2em] uppercase text-black opacity-40">
            {format(viewDate, 'MMMM yyyy')}
          </span>
          <button onClick={() => setViewDate(addMonths(viewDate, 1))} className="p-1 hover:bg-gray-50 rounded text-gray-400 transition-colors">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18l6-6-6-6"/></svg>
          </button>
        </div>
        <div className="grid grid-cols-7 gap-y-1">
          {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(d => (
            <div key={d} className="text-[8px] font-bold text-gray-200 text-center py-1">{d}</div>
          ))}
          {days.map(day => {
            // Use parseJSON instead of parseISO
            const isSelected = deadline && isValid(parseJSON(deadline)) && isSameDay(day, parseJSON(deadline));
            const isCurrentMonth = isSameMonth(day, viewDate);
            const isToday = isSameDay(day, today);
            
            return (
              <button
                key={day.toISOString()}
                onClick={() => handleDateSelect(day)}
                className={`
                  text-[10px] h-8 w-8 flex items-center justify-center rounded-md transition-all
                  ${!isCurrentMonth ? 'text-gray-100' : 'text-gray-500 hover:bg-gray-50'}
                  ${isSelected ? 'bg-black/5 !text-black font-semibold' : ''}
                  ${isToday && !isSelected ? 'underline decoration-gray-200 underline-offset-4' : ''}
                `}
              >
                {format(day, 'd')}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-white/60 backdrop-blur-md transition-opacity animate-in fade-in duration-500">
      <div className="bg-white w-full max-w-xl shadow-[0_40px_80px_-20px_rgba(0,0,0,0.1)] rounded-2xl p-10 md:p-14 border border-black/5 animate-in zoom-in-95 slide-in-from-bottom-8 duration-700">
        <div className="flex justify-end items-start mb-4">
          <button 
            onClick={onClose} 
            className="text-gray-300 hover:text-black transition-colors p-2 -mr-4 -mt-4"
          >
             <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <textarea
          autoFocus
          className="w-full text-2xl font-light text-gray-800 bg-transparent border-none focus:ring-0 resize-none min-h-[220px] leading-relaxed outline-none placeholder-gray-200 selection:bg-black/5"
          placeholder="Clarify this intention..."
          value={text}
          onChange={(e) => setText(e.target.value)}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-12 mt-12 pt-10 border-t border-gray-50/50">
          <div className="relative">
            <label className="block text-[9px] font-bold tracking-[0.3em] uppercase text-black opacity-20 mb-4 cursor-default">
              Horizon
            </label>
            <div className="flex items-center space-x-2 group">
                <input
                  type="text"
                  className="text-[11px] font-medium border-none bg-gray-50/30 hover:bg-gray-50/60 rounded-lg px-4 py-2.5 focus:ring-0 outline-none w-full text-gray-400 focus:text-black transition-all placeholder-gray-200"
                  value={deadline}
                  placeholder="No horizon set"
                  onChange={(e) => setDeadline(e.target.value)}
                />
                <div className="flex items-center -ml-1">
                  <button 
                    onClick={() => setIsPickerOpen(!isPickerOpen)}
                    className={`p-2.5 transition-colors ${isPickerOpen ? 'text-black' : 'text-gray-300 hover:text-black'}`}
                    title="Choose Date"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                        <line x1="16" y1="2" x2="16" y2="6" />
                        <line x1="8" y1="2" x2="8" y2="6" />
                        <line x1="3" y1="10" x2="21" y2="10" />
                    </svg>
                  </button>
                  {deadline && (
                      <button 
                          onClick={() => generateCalendarEvent({...note, text, deadline})}
                          className="p-2.5 text-gray-300 hover:text-black transition-colors"
                          title="Export to Calendar"
                      >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                              <polyline points="7 10 12 15 17 10" />
                              <line x1="12" y1="15" x2="12" y2="3" />
                          </svg>
                      </button>
                  )}
                </div>
            </div>
            {isPickerOpen && renderCalendar()}
          </div>

          <div>
            <label className="block text-[9px] font-bold tracking-[0.3em] uppercase text-black opacity-20 mb-4 cursor-default">
              Material
            </label>
            <div className="flex space-x-4 items-center h-10">
              {NOTE_COLORS.map((c) => (
                <button
                  key={c.hex}
                  onClick={() => setColor(c.hex)}
                  className={`w-5 h-5 rounded-full border border-black/5 transition-all duration-300 ${
                    color === c.hex ? 'ring-1 ring-black/10 ring-offset-4 scale-110' : 'hover:scale-110'
                  }`}
                  style={{ backgroundColor: c.hex }}
                  title={c.name}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="mt-16 flex justify-end items-center space-x-8">
           <button 
            onClick={onClose}
            className="text-[11px] font-semibold tracking-widest uppercase text-gray-300 hover:text-gray-500 transition-colors"
          >
            Discard
          </button>
          <button 
            onClick={handleSave}
            className="bg-black text-white px-10 py-3 rounded-full text-[11px] font-bold tracking-[0.2em] uppercase hover:bg-gray-800 transition-all hover:shadow-xl hover:shadow-black/10 active:scale-[0.98]"
          >
            Settle
          </button>
        </div>
      </div>
    </div>
  );
};

export default NoteModal;
