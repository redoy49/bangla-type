import { describe, it, expect } from "vitest";
import { issueSessionToken, verifyAndScoreSubmission, verifySessionToken } from "../lib/leaderboard/anticheat";
import { queryLeaderboard } from "../lib/leaderboard/store";
import { generateDailyWords, generatePassageWords } from "../lib/wordGenerator";
import { createRaceRoom, getRaceRoom, updateRacePlayer } from "../lib/race/rooms";

describe("Leaderboard anti-cheat & scoring", () => {
  it("verifies and scores a genuine Bangla Bijoy run accurately", () => {
    const words = ["বাংলাদেশ", "আমার", "সোনার", "বাংলা", "আমি", "তোমায়", "ভালোবাসি"];
    const token = issueSessionToken({
      language: "bangla",
      keyboardMode: "bijoy",
      testMode: "time",
      duration: 60,
      isDaily: false,
      dailyDate: null,
      words,
    });

    const decoded = verifySessionToken(token);
    expect(decoded).not.toBeNull();
    expect(decoded?.keyboardMode).toBe("bijoy");

    const typedText = words.join(" ");
    const deltas = Array.from({ length: 28 }, (_, i) => 140 + (i % 5) * 25);
    const result = verifyAndScoreSubmission({
      sessionToken: token,
      targetWords: words,
      typedText,
      keystrokeDeltas: deltas,
      wpmSamples: [32, 36, 38, 37],
      backspaces: 1,
      now: (decoded?.issuedAt ?? Date.now()) + 60_000,
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.wpm).toBeGreaterThan(0);
      expect(result.accuracy).toBe(100);
      expect(result.skillScore).toBeGreaterThan(0);
    }
  });

  it("rejects tampered session tokens", () => {
    const words = ["hello", "world", "typing", "speed"];
    const token = issueSessionToken({
      language: "english",
      keyboardMode: "english",
      testMode: "time",
      duration: 30,
      isDaily: false,
      dailyDate: null,
      words,
    });

    const tampered = `${token.slice(0, -4)}AAAA`;
    const result = verifyAndScoreSubmission({
      sessionToken: tampered,
      targetWords: words,
      typedText: words.join(" "),
      keystrokeDeltas: [120, 140, 110, 130, 150, 125, 135, 145],
      wpmSamples: [40, 42],
      backspaces: 0,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toMatch(/tampered|invalid/i);
    }
  });

  it("rejects robotic sub-18ms uniform keystroke deltas", () => {
    const words = ["speed", "bot", "check", "test", "words"];
    const token = issueSessionToken({
      language: "english",
      keyboardMode: "english",
      testMode: "time",
      duration: 30,
      isDaily: false,
      dailyDate: null,
      words,
    });
    const decoded = verifySessionToken(token)!;

    const result = verifyAndScoreSubmission({
      sessionToken: token,
      targetWords: words,
      typedText: words.join(" "),
      keystrokeDeltas: Array.from({ length: 16 }, () => 5),
      wpmSamples: [80, 82],
      backspaces: 0,
      now: decoded.issuedAt + 30_000,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toMatch(/bot|automated/i);
    }
  });

  it("rejects submissions with insufficient keystroke telemetry", () => {
    const words = ["আমার", "সোনার", "বাংলা", "আমি", "তোমায়"];
    const token = issueSessionToken({
      language: "bangla",
      keyboardMode: "avro",
      testMode: "time",
      duration: 60,
      isDaily: false,
      dailyDate: null,
      words,
    });
    const decoded = verifySessionToken(token)!;

    const result = verifyAndScoreSubmission({
      sessionToken: token,
      targetWords: words,
      typedText: words.join(" "),
      keystrokeDeltas: [120, 130],
      wpmSamples: [45],
      backspaces: 0,
      now: decoded.issuedAt + 60_000,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toMatch(/insufficient/i);
    }
  });

  it("rejects timed test submissions submitted before test duration elapsed", () => {
    const words = ["আমার", "সোনার", "বাংলা", "আমি", "তোমায়"];
    const token = issueSessionToken({
      language: "bangla",
      keyboardMode: "bijoy",
      testMode: "time",
      duration: 60,
      isDaily: false,
      dailyDate: null,
      words,
    });
    const decoded = verifySessionToken(token)!;

    const result = verifyAndScoreSubmission({
      sessionToken: token,
      targetWords: words,
      typedText: words.join(" "),
      keystrokeDeltas: Array.from({ length: 20 }, () => 140),
      wpmSamples: [40, 42],
      backspaces: 0,
      now: decoded.issuedAt + 5000,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toMatch(/before test duration elapsed/i);
    }
  });
});

describe("Daily seeded generator & 1v1 race rooms", () => {
  it("generates deterministic daily challenge words for a given date key", () => {
    const a = generateDailyWords("bangla", "2026-12-04");
    const b = generateDailyWords("bangla", "2026-12-04");
    const c = generateDailyWords("bangla", "2026-12-05");
    expect(a.length).toBeGreaterThan(15);
    expect(a).toEqual(b);
    expect(generatePassageWords("bangla", "fixed-seed")).toEqual(
      generatePassageWords("bangla", "fixed-seed")
    );
    expect(Array.isArray(c)).toBe(true);
  });

  it("creates race rooms and updates player telemetry", () => {
    const room = createRaceRoom("bangla", 15);
    expect(room.id.length).toBe(6);
    expect(room.words).toHaveLength(15);

    const updated = updateRacePlayer(room.id, {
      playerId: "p1",
      nickname: "Redoy",
      progress: 60,
      wpm: 54,
      accuracy: 98,
      finished: false,
    });
    expect(updated?.players["p1"]?.wpm).toBe(54);
    expect(getRaceRoom(room.id)?.players["p1"]?.nickname).toBe("Redoy");
  });

  it("seeds 10 Bangladeshi dummy typists on default Bijoy 30s and populates Daily & Avro boards", () => {
    const bijoy30 = queryLeaderboard({ language: "bangla", keyboardMode: "bijoy", duration: 30, scope: "all" });
    const avro30 = queryLeaderboard({ language: "bangla", keyboardMode: "avro", duration: 30, scope: "all" });
    const daily = queryLeaderboard({ scope: "daily" });

    expect(bijoy30.length).toBeGreaterThanOrEqual(10);
    expect(avro30.length).toBeGreaterThanOrEqual(8);
    expect(daily.length).toBeGreaterThanOrEqual(8);
    expect(bijoy30[0].wpm).toBeGreaterThanOrEqual(bijoy30[1].wpm);
  });
});
