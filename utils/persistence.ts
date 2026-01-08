
import { StickyNote, SnapshotIndexItem, CanvasState, NoteStatus } from '../types';

const STORAGE_KEY = 'quadrant_board_data';
const INDEX_KEY = 'quadrant_snapshots_index';
const ARCHIVE_KEY = 'quadrant_archive_data';
const SNAPSHOT_PREFIX = 'quadrant_snapshot_';
const CURRENT_SCHEMA_VERSION = 2;

// --- Migration & Normalization ---
const migrateNote = (note: any): StickyNote => {
  return {
    ...note,
    status: note.status || 'active',
    zIndex: note.zIndex || 1,
    rotation: note.rotation || 0,
    position: note.position || { x: 100, y: 100 }
  };
};

// --- Core Persistence ---
export const saveBoard = (notes: StickyNote[]) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
};

export const loadBoard = (): StickyNote[] => {
  const data = localStorage.getItem(STORAGE_KEY);
  if (!data) return [];
  const parsed = JSON.parse(data);
  return Array.isArray(parsed) ? parsed.map(migrateNote) : [];
};

export const saveArchive = (notes: StickyNote[]) => {
  localStorage.setItem(ARCHIVE_KEY, JSON.stringify(notes));
};

export const loadArchive = (): StickyNote[] => {
  const data = localStorage.getItem(ARCHIVE_KEY);
  if (!data) return [];
  const parsed = JSON.parse(data);
  return Array.isArray(parsed) ? parsed.map(migrateNote) : [];
};

// --- Snapshot Management ---
export const getSnapshotIndex = (): SnapshotIndexItem[] => {
  const data = localStorage.getItem(INDEX_KEY);
  return data ? JSON.parse(data) : [];
};

const saveSnapshotIndex = (index: SnapshotIndexItem[]) => {
  localStorage.setItem(INDEX_KEY, JSON.stringify(index));
};

export const createSnapshot = (name: string, notes: StickyNote[], isArchive: boolean = false): SnapshotIndexItem => {
  const id = crypto.randomUUID();
  const snapshot = {
    app: 'Quadrant',
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    canvas: {
      id,
      name,
      view: { zoom: 1, pan: { x: 0, y: 0 } }
    },
    notes,
    isArchive
  };

  localStorage.setItem(`${SNAPSHOT_PREFIX}${id}`, JSON.stringify(snapshot));

  const indexItem: SnapshotIndexItem = {
    id,
    name,
    createdAt: Date.now(),
    noteCount: notes.length,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    isArchive
  };

  const index = getSnapshotIndex();
  saveSnapshotIndex([indexItem, ...index]);
  return indexItem;
};

export const deleteSnapshot = (id: string) => {
  localStorage.removeItem(`${SNAPSHOT_PREFIX}${id}`);
  const index = getSnapshotIndex();
  saveSnapshotIndex(index.filter(item => item.id !== id));
};

export const renameSnapshot = (id: string, newName: string) => {
  const index = getSnapshotIndex();
  saveSnapshotIndex(index.map(item => item.id === id ? { ...item, name: newName } : item));
};

export const getSnapshotData = (id: string): any | null => {
  const data = localStorage.getItem(`${SNAPSHOT_PREFIX}${id}`);
  if (!data) return null;
  const snapshot = JSON.parse(data);
  if (snapshot.notes) {
    snapshot.notes = snapshot.notes.map(migrateNote);
  }
  return snapshot;
};

// --- Export / Import ---
export const exportSnapshotToFile = (snapshot: any) => {
  const data = JSON.stringify(snapshot, null, 2);
  const blob = new Blob([data], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `quadrant-${snapshot.canvas.name.replace(/\s+/g, '-')}-${new Date().toISOString().split('T')[0]}.json`;
  link.click();
  URL.revokeObjectURL(url);
};

export const validateAndNormalize = (input: any): any | string => {
  try {
    const data = typeof input === 'string' ? JSON.parse(input) : input;
    
    // Check if it's v0/v1
    if (Array.isArray(data)) {
      return {
        app: 'Quadrant',
        schemaVersion: CURRENT_SCHEMA_VERSION,
        exportedAt: new Date().toISOString(),
        canvas: {
          id: crypto.randomUUID(),
          name: 'Restored Workspace',
          view: { zoom: 1, pan: { x: 0, y: 0 } }
        },
        notes: data.map(migrateNote)
      };
    }

    if (data.app !== 'Quadrant') {
      return "Invalid file format: Not a Quadrant snapshot.";
    }

    if (data.schemaVersion > CURRENT_SCHEMA_VERSION) {
      return "Unsupported version: This snapshot was created in a newer version of Quadrant.";
    }

    if (data.notes) {
      data.notes = data.notes.map(migrateNote);
    }

    return data;
  } catch (e) {
    return "Failed to parse JSON: The file is corrupted.";
  }
};
