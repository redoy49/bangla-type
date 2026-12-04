"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { LuCheck, LuCopy, LuSwords, LuTrophy } from "react-icons/lu";
import TypingArea from "@/components/typing/TypingArea";
import Segmented from "@/components/ui/Segmented";
import { useTypingTest } from "@/hooks/useTypingTest";
import type { RacePlayer, RaceRoom } from "@/lib/race/rooms";
import type { KeyboardMode, TestSettings } from "@/lib/types";

const NICKNAME_KEY = "banglatype:nickname";
const PLAYER_ID_KEY = "banglatype:racePlayerId";

export default function RaceRoomPage() {
  const params = useParams<{ id: string }>();
  const roomId = params.id;

  const [room, setRoom] = useState<RaceRoom | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [nickname, setNickname] = useState("Player");
  const [playerId, setPlayerId] = useState("");
  const [copied, setCopied] = useState(false);
  const [keyboardMode, setKeyboardMode] = useState<KeyboardMode>("bijoy");
  const lastSentRef = useRef(0);

  useEffect(() => {
    const savedName = localStorage.getItem(NICKNAME_KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (savedName) setNickname(savedName);
    let pid = localStorage.getItem(PLAYER_ID_KEY);
    if (!pid) {
      pid = crypto.randomUUID().slice(0, 12);
      localStorage.setItem(PLAYER_ID_KEY, pid);
    }
    setPlayerId(pid);
  }, []);

  useEffect(() => {
    if (!roomId) return;
    const es = new EventSource(`/api/race/stream?roomId=${encodeURIComponent(roomId)}`);
    es.onmessage = (evt) => {
      try {
        const parsed = JSON.parse(evt.data) as RaceRoom;
        setRoom(parsed);
        if (parsed.language === "english") {
          setKeyboardMode("english");
        }
      } catch {
        // ignore heartbeat/invalid packet
      }
    };
    es.onerror = () => {
      fetch(`/api/race?roomId=${encodeURIComponent(roomId)}`)
        .then((r) => {
          if (r.status === 404) setNotFound(true);
        })
        .catch(() => {});
    };
    return () => es.close();
  }, [roomId]);

  const settings = useMemo<TestSettings>(
    () => ({
      language: room?.language ?? "bangla",
      keyboardMode: room?.language === "english" ? "english" : keyboardMode,
      testMode: "words",
      duration: 60,
      wordCount: 25,
      category: "general",
      customText: "",
      soundEnabled: false,
    }),
    [room?.language, keyboardMode]
  );

  const test = useTypingTest(settings, {
    overrideWords: room?.words,
  });

  // Push live race progress to SSE room
  useEffect(() => {
    if (!room || !playerId) return;
    const totalWords = room.words.length || 1;
    const finished = test.status === "finished";
    const progress = finished
      ? 100
      : Math.min(99, Math.round((test.currentWordIndex / totalWords) * 100));

    const now = Date.now();
    if (!finished && now - lastSentRef.current < 350 && test.currentWordIndex === 0) return;
    lastSentRef.current = now;

    void fetch("/api/race/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        roomId: room.id,
        playerId,
        nickname: nickname.trim() || "Player",
        progress,
        wpm: test.result?.wpm ?? test.liveStats.wpm,
        accuracy: test.result?.accuracy ?? test.liveStats.accuracy,
        finished,
      }),
    });
  }, [
    room,
    playerId,
    nickname,
    test.currentWordIndex,
    test.status,
    test.liveStats.wpm,
    test.liveStats.accuracy,
    test.result,
  ]);

  const players: RacePlayer[] = useMemo(() => {
    if (!room) return [];
    return Object.values(room.players).sort(
      (a, b) => Number(b.finished) - Number(a.finished) || b.progress - a.progress || b.wpm - a.wpm
    );
  }, [room]);

  async function copyInvite() {
    await navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (notFound) {
    return (
      <div className="flex-1 max-w-7xl w-full mx-auto px-6 py-12 flex flex-col items-start gap-4">
        <h1 className="text-xl font-bold">Race room expired or not found</h1>
        <Link
          href="/"
          className="px-4 py-2 rounded-full bg-accent text-accent-contrast text-sm font-semibold"
        >
          Back to BanglaType
        </Link>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="flex-1 max-w-7xl w-full mx-auto px-6 py-12 text-sm text-text-dim">
        Connecting to race room…
      </div>
    );
  }

  return (
    <div className="flex-1 max-w-7xl w-full mx-auto px-6 py-8 flex flex-col gap-6">
      <div className="tray-recessed">
        <div className="border-gradient-1px rounded-[11px] bg-surface px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="inline-flex items-center gap-1.5 font-mono text-sm font-semibold text-accent">
              <LuSwords size={16} />
              1v1 Race · #{room.id}
            </span>
            <input
              type="text"
              value={nickname}
              maxLength={24}
              onChange={(e) => {
                setNickname(e.target.value);
                localStorage.setItem(NICKNAME_KEY, e.target.value);
              }}
              placeholder="Your nickname"
              className="px-2.5 py-1 rounded-lg bg-surface-2 border border-border text-xs text-text outline-none focus:border-accent w-36"
            />
            {room.language === "bangla" && (
              <Segmented
                groupId="race-kbd"
                options={[
                  { value: "bijoy", label: "Bijoy" },
                  { value: "avro", label: "Avro" },
                ]}
                value={keyboardMode}
                disabled={test.status === "running"}
                onChange={(m) => setKeyboardMode(m)}
              />
            )}
          </div>

          <button
            type="button"
            onClick={copyInvite}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-surface-2 border border-border text-xs font-medium hover:border-accent/40 cursor-pointer"
          >
            {copied ? <LuCheck size={14} className="text-accent" /> : <LuCopy size={14} />}
            {copied ? "Invite link copied!" : "Copy invite link"}
          </button>
        </div>
      </div>

      {/* Live Racer Progress Bars */}
      <div className="tray-recessed">
        <div className="border-gradient-1px rounded-[11px] bg-surface p-4 flex flex-col gap-3">
          {players.length === 0 ? (
            <span className="text-xs text-text-dim">
              Share the invite link and start typing — racers appear here in real time.
            </span>
          ) : (
            players.map((p, idx) => (
              <div key={p.playerId} className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="flex items-center gap-1.5 text-text font-medium">
                    {p.finished && idx === 0 && <LuTrophy size={13} className="text-accent" />}
                    {p.nickname} {p.playerId === playerId && <span className="text-accent">(You)</span>}
                  </span>
                  <span className="text-text-dim tabular-nums">
                    {p.wpm} wpm · {p.accuracy}% · {p.progress}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-surface-2 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-200 ${
                      p.playerId === playerId ? "bg-accent" : "bg-text-dim/60"
                    }`}
                    style={{ width: `${Math.max(4, p.progress)}%` }}
                  />
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {test.status !== "finished" ? (
        <TypingArea
          wordGraphemes={test.wordGraphemes}
          typedWords={test.typedWords}
          currentWordIndex={test.currentWordIndex}
          currentTyped={test.currentTyped}
          pendingHint={test.pendingHint}
          locale={test.locale}
          disabled={false}
          running={test.status === "running"}
          inputRef={test.inputRef}
          onKeyDown={test.handleKeyDown}
          onKeyUp={test.handleKeyUp}
          onInput={test.handleInput}
          onCompositionStart={test.handleCompositionStart}
          onCompositionEnd={test.handleCompositionEnd}
        />
      ) : (
        <div className="tray-recessed">
          <div className="border-gradient-1px rounded-[11px] bg-surface p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="font-mono text-xs uppercase tracking-wider text-text-faint">
                Race Complete
              </div>
              <div className="font-mono text-3xl font-bold text-accent mt-1">
                {test.result?.wpm} WPM · {test.result?.accuracy}%
              </div>
            </div>
            <Link
              href="/"
              className="px-4 py-2 rounded-full bg-accent text-accent-contrast text-sm font-semibold"
            >
              Back to Home
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
