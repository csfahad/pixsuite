export const RECENT_EDITS_LIMIT = 12;

export interface SavedEffect {
    toolId: string;
    prompt?: string;
}

export interface SavedHistoryEntry {
    id: string;
    type: string;
    completedAt: number;
}

export interface SavedEdit {
    id: string;
    imageUrl: string;
    fileName: string;
    effects: SavedEffect[];
    history: SavedHistoryEntry[];
    updatedAt: string;
}
