
export enum QuadrantID {
  DO = 'urgent_important',
  DECIDE = 'not_urgent_important',
  DELEGATE = 'urgent_not_important',
  DELETE = 'not_urgent_not_important'
}

export type NoteStatus = 'active' | 'done' | 'archived';

export interface StickyNote {
  id: string;
  text: string;
  quadrant: QuadrantID;
  deadline?: string;
  color: string;
  createdAt: number;
  width?: number;
  height?: number;
  position: { x: number; y: number };
  rotation: number;
  zIndex: number;
  status: NoteStatus;
  doneAt?: string;
  archivedAt?: string;
}

export interface CanvasState {
  id: string;
  name: string;
  view: {
    zoom: number;
    pan: { x: number; y: number };
  };
}

export interface SnapshotExportV2 {
  app: 'Quadrant';
  schemaVersion: 2;
  exportedAt: string;
  canvas: CanvasState;
  notes: StickyNote[];
  isArchive?: boolean;
}

export interface SnapshotIndexItem {
  id: string;
  name: string;
  createdAt: number;
  noteCount: number;
  schemaVersion: number;
  isArchive?: boolean;
}

export const QUADRANTS = [
  {
    id: QuadrantID.DO,
    title: 'Quality & Preparation',
    subtitle: 'Investing in long-term goals, prevention, and personal growth.',
    color: 'bg-white'
  },
  {
    id: QuadrantID.DECIDE,
    title: 'Immediate Demands',
    subtitle: 'Managing time-sensitive responsibilities and pressing deadlines.',
    color: 'bg-white'
  },
  {
    id: QuadrantID.DELEGATE,
    title: 'External Requests',
    subtitle: 'Handling interruptions and priorities driven by others.',
    color: 'bg-white'
  },
  {
    id: QuadrantID.DELETE,
    title: 'Unstructured Time',
    subtitle: 'Noticing passive activities and unintentional distractions.',
    color: 'bg-white'
  }
];

export const NOTE_COLORS = [
  { name: 'Paper', hex: '#fff9e8' },
  { name: 'Linen', hex: '#fcfaf2' },
  { name: 'Sky', hex: '#f0f7ff' },
  { name: 'Sage', hex: '#f2f8f5' },
  { name: 'Rose', hex: '#fff5f7' }
];
