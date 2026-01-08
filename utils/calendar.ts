
import { StickyNote } from '../types';

export const generateCalendarEvent = (note: StickyNote) => {
  if (!note.deadline) return;

  const deadline = new Date(note.deadline);
  const end = new Date(deadline.getTime() + 30 * 60 * 1000); // 30 min duration

  const formatDate = (date: Date) => {
    return date.toISOString().replace(/-|:|\.\d+/g, '');
  };

  const icsContent = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Quadrant App//Task Management//EN',
    'BEGIN:VEVENT',
    `UID:${note.id}`,
    `DTSTAMP:${formatDate(new Date())}`,
    `DTSTART:${formatDate(deadline)}`,
    `DTEND:${formatDate(end)}`,
    `SUMMARY:${note.text.split('\n')[0]}`,
    `DESCRIPTION:${note.text.replace(/\n/g, '\\n')}`,
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');

  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `task-${note.id.substring(0, 8)}.ics`;
  link.click();
  URL.revokeObjectURL(url);
};
