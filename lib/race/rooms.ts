import { randomUUID } from "node:crypto";
import type { Language } from "@/lib/types";
import { generateWords } from "@/lib/wordGenerator";

export interface RacePlayer {
  playerId: string;
  nickname: string;
  progress: number; // 0..100
  wpm: number;
  accuracy: number;
  finished: boolean;
  updatedAt: number;
}

export interface RaceRoom {
  id: string;
  language: Language;
  words: string[];
  createdAt: number;
  players: Record<string, RacePlayer>;
}

type Subscriber = (room: RaceRoom) => void;

interface RaceStore {
  rooms: Map<string, RaceRoom>;
  subs: Map<string, Set<Subscriber>>;
}

const globalStore = globalThis as unknown as { __banglatypeRaceStore?: RaceStore };
const store: RaceStore =
  globalStore.__banglatypeRaceStore ??
  (globalStore.__banglatypeRaceStore = {
    rooms: new Map(),
    subs: new Map(),
  });

export function createRaceRoom(language: Language, wordCount = 25): RaceRoom {
  const id = randomUUID().replace(/-/g, "").slice(0, 6);
  const room: RaceRoom = {
    id,
    language,
    words: generateWords(language, wordCount, "general"),
    createdAt: Date.now(),
    players: {},
  };
  store.rooms.set(id, room);

  // Clean up rooms older than 3 hours
  const cutoff = Date.now() - 3 * 60 * 60 * 1000;
  for (const [k, r] of store.rooms.entries()) {
    if (r.createdAt < cutoff) {
      store.rooms.delete(k);
      store.subs.delete(k);
    }
  }
  return room;
}

export function getRaceRoom(roomId: string): RaceRoom | null {
  return store.rooms.get(roomId) ?? null;
}

export function updateRacePlayer(
  roomId: string,
  player: Omit<RacePlayer, "updatedAt">
): RaceRoom | null {
  const room = store.rooms.get(roomId);
  if (!room) return null;

  room.players[player.playerId] = {
    ...player,
    updatedAt: Date.now(),
  };

  const listeners = store.subs.get(roomId);
  if (listeners) {
    for (const fn of listeners) {
      fn(room);
    }
  }
  return room;
}

export function subscribeRaceRoom(roomId: string, fn: Subscriber): () => void {
  let set = store.subs.get(roomId);
  if (!set) {
    set = new Set();
    store.subs.set(roomId, set);
  }
  set.add(fn);
  return () => {
    set?.delete(fn);
  };
}
