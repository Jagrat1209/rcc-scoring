import React, { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Trophy,
  RotateCcw,
  Share2,
  ShieldCheck,
  Users,
  BarChart3,
  Play,
  Plus,
  Lock,
  Eye,
  Zap,
  GripVertical,
  Settings2,
  UserPlus,
  Trash2,
  Baby,
  Flag,
} from "lucide-react";
const APP_VERSION = "v6.0";
const ENABLE_AUTH = import.meta.env.VITE_ENABLE_AUTH === "true";
const ENABLE_SUPABASE = Boolean(
  import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY,
);
const APP_NAME = "RCC Scoring";
const PLAYER_BANK_KEY = "rcc-scoring-player-bank-v1";
const uid = () => Math.random().toString(36).slice(2, 10);

const starterPlayers = [
  "JJ",
  "Nabs",
  "Taya",
  "Palli",
  "Ridhi",
  "Nishkarsh",
  "Arjun",
  "Shaunak",
  "Timmy",
  "Kush",
  "Manty",
  "Chunkey",
  "Lonkar",
  "Goel",
  "Siddhu",
  "Rane",
  "Vivaan",
  "Parth",
  "Shubham",
  "Pappu",
];

const wicketTypes = [
  { key: "bowled", label: "Bowled", needsFielder: false, bowlerCredit: true },
  { key: "caught", label: "Caught", needsFielder: true, bowlerCredit: true },
  {
    key: "caught_bowled",
    label: "Caught & bowled",
    needsFielder: false,
    bowlerCredit: true,
  },
  {
    key: "lbw",
    label: "LBW",
    needsFielder: false,
    bowlerCredit: true,
    requiresLbw: true,
  },
  { key: "run_out", label: "Run out", needsFielder: true, bowlerCredit: false },
  { key: "stumped", label: "Stumped", needsFielder: true, bowlerCredit: true },
  {
    key: "hit_wicket",
    label: "Hit wicket",
    needsFielder: false,
    bowlerCredit: true,
  },
  {
    key: "retired_out",
    label: "Retired out",
    needsFielder: false,
    bowlerCredit: false,
  },
  {
    key: "obstructing",
    label: "Obstructing the field",
    needsFielder: false,
    bowlerCredit: false,
  },
  {
    key: "hit_twice",
    label: "Hit ball twice",
    needsFielder: false,
    bowlerCredit: false,
  },
  {
    key: "timed_out",
    label: "Timed out",
    needsFielder: false,
    bowlerCredit: false,
  },
];

const runOutDeliveries = [
  { type: "run", label: "Legal ball · Bat runs", chip: "" },
  { type: "wd", label: "Wide", chip: "Wd" },
  { type: "nb", label: "No-ball · Bat runs", chip: "Nb" },
  { type: "bye", label: "Byes", chip: "B", rule: "byesAllowed" },
  { type: "legBye", label: "Leg byes", chip: "Lb", rule: "lbw" },
  { type: "nbBye", label: "No-ball + byes", chip: "Nb+B", rule: "byesAllowed" },
  { type: "nbLegBye", label: "No-ball + leg byes", chip: "Nb+Lb", rule: "lbw" },
];

function makePlayer(name) {
  return { id: uid(), name: name.trim() };
}
function cleanName(name) {
  return name.trim().split(" ").filter(Boolean).join(" ");
}
function splitNames(text) {
  return text
    .replaceAll(",", String.fromCharCode(10))
    .split(String.fromCharCode(10))
    .map(cleanName)
    .filter(Boolean);
}
function uniqueNames(names) {
  const seen = new Set();
  return names
    .map(cleanName)
    .filter(Boolean)
    .filter((name) => {
      const key = name.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}
function loadPlayerBank() {
  if (typeof window === "undefined") return starterPlayers;
  try {
    const saved = JSON.parse(localStorage.getItem(PLAYER_BANK_KEY) || "[]");
    return uniqueNames([...starterPlayers, ...(Array.isArray(saved) ? saved : [])]);
  } catch {
    return starterPlayers;
  }
}
function savePlayerBank(names) {
  if (typeof window === "undefined") return;
  localStorage.setItem(PLAYER_BANK_KEY, JSON.stringify(uniqueNames(names)));
}
function mergePlayersIntoPool(lists, names) {
  const next = structuredClone(lists);
  const existing = new Set(
    [...next.pool, ...next.a, ...next.b].map((p) => p.name.toLowerCase()),
  );
  uniqueNames(names).forEach((name) => {
    if (!existing.has(name.toLowerCase())) {
      next.pool.push(makePlayer(name));
      existing.add(name.toLowerCase());
    }
  });
  return next;
}
function ballsToOvers(balls) {
  return `${Math.floor(balls / 6)}.${balls % 6}`;
}
function inningsOversText(inn) {
  return `${inn?.completedOvers || 0}.${inn?.currentOverBalls || 0}`;
}
function rr(runs, balls) {
  return balls ? ((runs / balls) * 6).toFixed(2) : "0.00";
}
function requiredRR(target, runs, ballsLeft) {
  return target && ballsLeft > 0 && Number.isFinite(ballsLeft)
    ? (((target - runs) / ballsLeft) * 6).toFixed(2)
    : "—";
}
function otherTeam(teamId) {
  return teamId === "a" ? "b" : "a";
}
function isDoubleInningsFormat(format) {
  return format === "test" || format === "limitedDouble";
}
function isOversFormat(format) {
  return format === "limited" || format === "limitedDouble";
}
function formatLabel(format, overs) {
  if (format === "test") return "Test";
  if (format === "limitedDouble") return `${overs || "Limited"} overs · double innings`;
  return `${overs || "Limited"} overs`;
}
function getBabyOversUsed(match) {
  return (match?.innings || []).reduce((sum, inn) => sum + Number(inn.babyOversUsed || 0), 0);
}
function isPowerplayOver(match, inn) {
  if (!match || !inn || match.format === "test") return false;
  const compulsory = Number(match.powerplayOvers || 0);
  return inn.completedOvers < compulsory || Boolean(inn.currentOverIsBattingPowerplay);
}
function powerplayLabel(match, inn) {
  if (!isPowerplayOver(match, inn)) return "";
  if (inn.currentOverIsBattingPowerplay && inn.completedOvers >= Number(match.powerplayOvers || 0)) {
    return "Batting Powerplay ON";
  }
  return "Powerplay ON";
}
function economyText(runs, balls) {
  return balls ? (runs / (balls / 6)).toFixed(2) : "—";
}
function normalizePlayerName(name) {
  return String(name || "")
    .replace(/\s+\(extra(?:\s+\d+)?\)$/i, "")
    .trim();
}
function getMatchSizeBucket(match) {
  const a = match?.teams?.a?.players?.length || 0;
  const b = match?.teams?.b?.players?.length || 0;
  const biggerSide = Math.max(a, b);
  if (biggerSide <= 4) return 4;
  if (biggerSide >= 8) return 8;
  return biggerSide;
}
function getMatchSizeLabel(size) {
  return `${size}v${size}`;
}
function emptyCareerAggregate() {
  return {
    matches: 0,
    runs: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    inningsBatted: 0,
    outs: 0,
    notOuts: 0,
    bowlBalls: 0,
    bowlRuns: 0,
    wickets: 0,
    wides: 0,
    noBalls: 0,
    fielding: 0,
    score: 0,
  };
}
function addCareerRow(total, row) {
  total.matches += 1;
  total.runs += Number(row.runs || 0);
  total.balls += Number(row.balls || 0);
  total.fours += Number(row.fours || 0);
  total.sixes += Number(row.sixes || 0);
  total.inningsBatted += Number(row.innings_batted || 0);
  total.outs += Number(row.outs || 0);
  total.notOuts += Number(row.not_outs || 0);
  total.bowlBalls += Number(row.bowling_balls || 0);
  total.bowlRuns += Number(row.bowling_runs || 0);
  total.wickets += Number(row.wickets || 0);
  total.wides += Number(row.wides || 0);
  total.noBalls += Number(row.no_balls || 0);
  total.fielding += Number(row.fielding_dismissals || 0);
  total.score += Number(row.performance_score || 0);
}
function aggregateCareerRows(rows, filter = "all") {
  const total = emptyCareerAggregate();
  (rows || [])
    .filter((row) => filter === "all" || Number(row.match_size) === Number(filter))
    .forEach((row) => addCareerRow(total, row));
  return total;
}
function safeAverage(numerator, denominator, decimals = 2) {
  if (!denominator) return "—";
  return (numerator / denominator).toFixed(decimals);
}
function hasExtraWicket(match, teamId) {
  return Boolean(
    match?.teams?.[teamId] &&
    match.teams[otherTeam(teamId)].players.length -
      match.teams[teamId].players.length ===
      1,
  );
}
function getBaseWicketLimitForTeam(match, teamId) {
  const count = match?.teams?.[teamId]?.players.length || 0;
  return match?.rules?.lastManStanding ? count : Math.max(count - 1, 1);
}
function getWicketLimitForTeam(match, teamId) {
  return (
    getBaseWicketLimitForTeam(match, teamId) +
    (hasExtraWicket(match, teamId) ? 1 : 0)
  );
}
function isLastManStandingInInnings(match, inn) {
  const count = match?.teams?.[inn?.battingTeam]?.players.length || 0;
  const extraSlot = hasExtraWicket(match, inn?.battingTeam) ? 1 : 0;
  const effectiveBatters = count + extraSlot;
  return Boolean(
    match?.rules?.lastManStanding &&
      effectiveBatters > 1 &&
      inn?.wickets >= effectiveBatters - 1,
  );
}
function teamTotal(match, teamId) {
  return match
    ? match.innings.reduce(
        (sum, inn) => sum + (inn.battingTeam === teamId ? inn.runs : 0),
        0,
      )
    : 0;
}
function teamTotalBeforeInnings(match, teamId, inningsId) {
  return match
    ? match.innings.reduce(
        (sum, inn) =>
          sum +
          (inn.id !== inningsId && inn.battingTeam === teamId ? inn.runs : 0),
        0,
      )
    : 0;
}
function getBattingOrder(match) {
  const first = match?.battingFirst || "a";
  const second = otherTeam(first);
  if (isDoubleInningsFormat(match?.format))
    return match.followOnEnforced
      ? [first, second, second, first]
      : [first, second, first, second];
  return [first, second];
}
function getTarget(match) {
  if (!match) return null;
  const idx = match.currentInningsIndex;
  const inn = match.innings[idx];
  if (!inn) return null;

  const previous = match.innings[idx - 1];
  if (inn.isSuperOver) {
    return idx % 2 === 1 && previous?.isSuperOver ? previous.runs + 1 : null;
  }
  if (match.format === "limited" && idx % 2 === 1 && previous) {
    return previous.runs + 1;
  }

  const order = getBattingOrder(match);
  if (isDoubleInningsFormat(match.format) && idx === order.length - 1) {
    const oppTotal = teamTotal(match, otherTeam(inn.battingTeam));
    const ownBefore = teamTotalBeforeInnings(match, inn.battingTeam, inn.id);
    return Math.max(oppTotal + 1 - ownBefore, 1);
  }
  return null;
}

function isInningsExhausted(match, inn) {
  return inn.declared ||
    inn.wickets >= getWicketLimitForTeam(match, inn.battingTeam) ||
    (inn.oversLimit > 0 && inn.completedOvers >= inn.oversLimit);
}

function isInningsVictory(match) {
  if (!isDoubleInningsFormat(match.format) || match.currentInningsIndex !== 2) {
    return false;
  }
  const inn = match.innings[2];
  return isInningsExhausted(match, inn) &&
    teamTotal(match, inn.battingTeam) < teamTotal(match, inn.bowlingTeam);
}

function getRunOutWinningRuns(inn, target, delivery, runs) {
  if (!target) return null;
  const penalty = delivery === "wd" || delivery.startsWith("nb") ? 1 : 0;
  const runsNeeded = Math.max(target - inn.runs - penalty, 0);
  return runs >= runsNeeded ? runsNeeded : null;
}

function runMarginText(runs) {
  return `${runs} run${runs === 1 ? "" : "s"}`;
}

function wicketWinText(match, inn) {
  const wicketsLeft = Math.max(getWicketLimitForTeam(match, inn.battingTeam) - inn.wickets, 0);
  return `${match.teams[inn.battingTeam].name} won by ${wicketsLeft} wicket${wicketsLeft === 1 ? "" : "s"}`;
}

function getLimitedPairResult(match, pairStart) {
  const firstInnings = match.innings[pairStart];
  const secondInnings = match.innings[pairStart + 1];
  if (!firstInnings || !secondInnings) return "";

  const firstTeamName = match.teams[firstInnings.battingTeam]?.name || "Team 1";
  const isSuperOver = pairStart >= 2;
  const prefix = isSuperOver ? "Super Over: " : "";

  if (secondInnings.runs > firstInnings.runs) {
    return `${prefix}${wicketWinText(match, secondInnings)}`;
  }

  if (firstInnings.runs > secondInnings.runs) {
    const margin = firstInnings.runs - secondInnings.runs;
    return `${prefix}${firstTeamName} won by ${runMarginText(margin)}`;
  }

  return isSuperOver ? "Super Over tied" : "Match tied";
}

function getMatchResult(match) {
  if (!match) return "";

  if (match.format === "limited" && match.innings.length >= 2) {
    const lastCompletedPairStart =
      match.innings.length >= 4 && match.innings.length % 2 === 0
        ? match.innings.length - 2
        : 0;
    return getLimitedPairResult(match, lastCompletedPairStart);
  }

  if (match.format === "limitedDouble" && match.innings.length > 4 && match.innings.length % 2 === 0) {
    return getLimitedPairResult(match, match.innings.length - 2);
  }

  const a = teamTotal(match, "a");
  const b = teamTotal(match, "b");
  if (a === b) return "Match tied";
  const winnerId = a > b ? "a" : "b";
  const winner = match.teams[winnerId].name;
  const margin = runMarginText(Math.abs(a - b));
  if (isInningsVictory(match)) return `${winner} won by an innings and ${margin}`;
  const fourthInnings = match.innings[3];
  if (fourthInnings?.battingTeam === winnerId) return wicketWinText(match, fourthInnings);
  return `${winner} won by ${margin}`;
}
function getWicketMeta(key) {
  return wicketTypes.find((w) => w.key === key) || wicketTypes[0];
}
function dismissalText(type, bowler, fielder) {
  if (type === "bowled") return `b ${bowler}`;
  if (type === "caught") return `c ${fielder || "fielder"} b ${bowler}`;
  if (type === "caught_bowled") return `c & b ${bowler}`;
  if (type === "lbw") return `lbw b ${bowler}`;
  if (type === "run_out") return `run out${fielder ? ` (${fielder})` : ""}`;
  if (type === "stumped") return `st ${fielder || "keeper"} b ${bowler}`;
  if (type === "hit_wicket") return `hit wicket b ${bowler}`;
  return getWicketMeta(type).label.toLowerCase();
}
function makeExtraBatterName(name, batStats) {
  const base = `${name} (extra)`;
  if (!batStats?.[base]) return base;

  let counter = 2;
  let candidate = `${name} (extra ${counter})`;
  while (batStats?.[candidate]) {
    counter += 1;
    candidate = `${name} (extra ${counter})`;
  }
  return candidate;
}

function emptyBatStats(players) {
  return Object.fromEntries(
    players.map((p) => [
      p.name,
      {
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        out: false,
        dismissal: "",
        extra: false,
      },
    ]),
  );
}
function emptyBowlStats(players) {
  return Object.fromEntries(
    players.map((p) => [
      p.name,
      { balls: 0, runs: 0, wickets: 0, wides: 0, noBalls: 0 },
    ]),
  );
}
function makeInnings({ battingTeam, bowlingTeam, oversLimit, teams }) {
  return {
    id: uid(),
    battingTeam,
    bowlingTeam,
    runs: 0,
    wickets: 0,
    balls: 0,
    completedOvers: 0,
    currentOverBalls: 0,
    currentOverTarget: 6,
    currentOverIsBaby: false,
    babyOverDone: false,
    babyOversUsed: 0,
    currentOverIsBattingPowerplay: false,
    battingPowerplayOversUsed: 0,
    extras: { wd: 0, nb: 0, b: 0, lb: 0 },
    oversLimit,
    declared: false,
    legalEvents: [],
    currentOverEvents: [],
    timeline: [],
    milestones: [],
    partnershipRuns: 0,
    partnershipBalls: 0,
    partnershipFiftyShown: false,
    batStats: emptyBatStats(teams[battingTeam].players),
    batterOrder: [],
    bowlStats: emptyBowlStats(teams[bowlingTeam].players),
    dismissedOrder: [],
    extraWicketUsed: false,
    striker: "",
    nonStriker: "",
    nextBatterIndex: 0,
    bowler: "",
    bowlerIndex: -1,
    lastCompletedOverBowler: "",
  };
}

function getDefaultInningsSetup(match) {
  const inn = match.innings[match.currentInningsIndex];
  const batters = match.teams[inn.battingTeam].players;
  const bowlers = match.teams[inn.bowlingTeam].players;
  return {
    striker: batters[0]?.name || "",
    nonStriker: batters[1]?.name || "",
    bowler: bowlers[0]?.name || "",
  };
}

function scoreText(e) {
  if (e.type === "wd") return e.runs ? `Wd+${e.runs}` : "Wd";
  if (e.type === "nb") return e.runs ? `Nb+${e.runs}` : "Nb";
  if (e.type === "nbBye") return e.runs ? `Nb+${e.runs}B` : "Nb";
  if (e.type === "nbLegBye") return e.runs ? `Nb+${e.runs}Lb` : "Nb";
  if (e.type === "bye") return `B+${e.runs}`;
  if (e.type === "legBye") return `Lb+${e.runs}`;
  if (e.type === "runout") {
    const chip = runOutDeliveries.find(({ type }) => type === e.delivery)?.chip;
    return `${e.totalRuns ?? e.runs ?? 0}+RO${chip ? ` (${chip})` : ""}`;
  }
  if (e.type === "wicket") return "W";
  return e.runs === 0 ? "•" : String(e.runs);
}
function eventChipStyle(e) {
  if (["wicket", "runout"].includes(e.type))
    return "bg-[#C1121F]/15 text-[#FF5A66] ring-rose-200";
  if (["wd", "nb", "bye", "legBye"].includes(e.type))
    return "bg-[#FFB020]/15 text-[#FFB020] ring-[#FFB020]/30";
  if (e.runs === 6) return "bg-[#00C2A8]/15 text-[#00E0C4] ring-[#00C2A8]/30";
  if (e.runs === 4) return "bg-[#38BDF8]/15 text-[#7DD3FC] ring-[#38BDF8]/30";
  return "bg-[#242424] text-[#A3A3A3] ring-[#2F3338]";
}
function movePlayerBetweenLists(lists, playerId, targetList) {
  const next = structuredClone(lists);
  let moved = null;
  for (const key of ["pool", "a", "b"]) {
    const i = next[key].findIndex((p) => p.id === playerId);
    if (i !== -1) {
      moved = next[key].splice(i, 1)[0];
      break;
    }
  }
  if (moved) next[targetList].push(moved);
  return next;
}
function pickNextBowler(bowlers, currentIndex, banned = []) {
  if (!bowlers.length) return { index: 0, name: "" };
  for (let step = 1; step <= bowlers.length; step += 1) {
    const idx = ((currentIndex || 0) + step) % bowlers.length;
    if (!banned.includes(bowlers[idx].name))
      return { index: idx, name: bowlers[idx].name };
  }
  const idx = ((currentIndex || 0) + 1) % bowlers.length;
  return { index: idx, name: bowlers[idx].name };
}

function PlayerCard({
  player,
  from,
  onMove,
  onSelectPlayer,
  selected = false,
  roleLabel = "",
  teamAName = "Team A",
  teamBName = "Team B",
}) {
  return (
    <div
      draggable
      onClick={(event) => {
        event.stopPropagation();
        onSelectPlayer?.(player.id);
      }}
      onDragStart={(e) => e.dataTransfer.setData("playerId", player.id)}
      className={`w-full rounded-3xl px-5 py-5 text-white ring-1 shadow-lg cursor-pointer transition ${
        selected
          ? "bg-[#00C2A8]/20 ring-[#00E0C4] scale-[1.01]"
          : "bg-[#181818] ring-[#2F3338]"
      }`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <GripVertical size={16} className="text-[#8F8F8F]" />
        <span className="text-lg font-black truncate">{player.name}</span>
        {roleLabel && (
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-black ${roleLabel === "C" ? "bg-amber-300" : "bg-sky-300"} text-[#F5F5F5]`}
          >
            {roleLabel}
          </span>
        )}
      </div>
      <div className="mt-4 grid grid-cols-3 gap-3">
        <button
          type="button"
          disabled={from === "a"}
          onClick={(e) => { e.stopPropagation(); onMove(player.id, "a"); }}
          className="rounded-2xl bg-[#00C2A8] px-4 py-4 text-base font-black text-[#F5F5F5] disabled:opacity-30"
        >
          {teamAName || "Team A"}
        </button>
        <button
          type="button"
          disabled={from === "b"}
          onClick={(e) => { e.stopPropagation(); onMove(player.id, "b"); }}
          className="rounded-2xl bg-amber-400 px-4 py-4 text-base font-black text-[#F5F5F5] disabled:opacity-30"
        >
          {teamBName || "Team B"}
        </button>
        <button
          type="button"
          disabled={from === "pool"}
          onClick={(e) => { e.stopPropagation(); onMove(player.id, "pool"); }}
          className="rounded-2xl bg-[#2A2A2A] px-4 py-4 text-base font-black disabled:opacity-30"
        >
          Pool
        </button>
      </div>
    </div>
  );
}
function RuleCheck({ checked, onChange, title, desc }) {
  return (
    <label className="flex items-start gap-3 rounded-2xl bg-[#242424] p-4 ring-1 ring-[#2F3338] cursor-pointer hover:bg-[#2A2A2A]">
      <input
        type="checkbox"
        className="mt-1 accent-emerald-400"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>
        <span className="font-black block">{title}</span>
        <span className="text-sm opacity-75">{desc}</span>
      </span>
    </label>
  );
}
function TeamDrop({
  name,
  setName,
  subtitle,
  players,
  teamKey,
  onMove,
  selectedPlayerId,
  selectedPlayerFrom,
  onSelectPlayer,
  teamAName = "Team A",
  teamBName = "Team B",
}) {
  return (
    <section
      onClick={() => {
        if (selectedPlayerId && selectedPlayerFrom !== teamKey) {
          onMove(selectedPlayerId, teamKey);
        }
      }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const id = e.dataTransfer.getData("playerId");
        if (id) onMove(id, teamKey);
      }}
      className="rounded-[2rem] bg-[#242424] ring-1 ring-[#2F3338] p-6 min-h-[22rem]"
    >
      <input
        onClick={(e) => e.stopPropagation()}
        className="w-full rounded-3xl bg-[#181818] border border-[#2F3338] p-4 text-2xl font-black outline-none"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <p className="text-sm opacity-70 mt-2">{subtitle}</p>
      <p className="text-xs opacity-70 mt-1">
        1st selected = Captain · 2nd selected = Vice Captain
      </p>
      <div className="mt-5 space-y-4">
        {players.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#3A3A3A] p-8 text-center text-[#8F8F8F] text-base font-bold">
            Drag players here
          </div>
        ) : (
          players.map((p, i) => (
            <PlayerCard
              key={p.id}
              player={p}
              from={teamKey}
              onMove={onMove}
              roleLabel={i === 0 ? "C" : i === 1 ? "VC" : ""}
              onSelectPlayer={onSelectPlayer}
              selected={selectedPlayerId === p.id}
              teamAName={teamAName}
              teamBName={teamBName}
            />
          ))
        )}
      </div>
    </section>
  );
}
function ScoringExtras({ title, buttons, prefix, disabled, onClick }) {
  return (
    <div className="mt-4 rounded-3xl bg-[#1E1E1E] p-4 ring-1 ring-[#2F3338]">
      <h3 className="font-black mb-3">{title}</h3>
      <div className="grid grid-cols-3 md:grid-cols-6 gap-2">
        {buttons.map((r) => (
          <button
            key={r}
            disabled={disabled}
            onClick={() => onClick(r)}
            className="rounded-2xl bg-[#2D9CDB] text-white px-3 py-3 font-black hover:bg-[#46B7F3] disabled:opacity-35"
          >
            {prefix === "Nb" ? (r ? `Nb+${r}` : "Nb") : `${prefix}+${r}`}
          </button>
        ))}
      </div>
    </div>
  );
}
function StatsTable({ title, type, data, battingOrder = [], onPlayerClick }) {
  const entries = Object.entries(data || {});
  const rows =
    type === "bat" && battingOrder.length
      ? [
          ...battingOrder
            .map((name) => [name, data?.[name]])
            .filter(([, stat]) => Boolean(stat)),
          ...entries.filter(([name]) => !battingOrder.includes(name)),
        ]
      : entries;
  return (
    <div className="rounded-3xl bg-[#1E1E1E] p-4 ring-1 ring-[#2F3338] overflow-auto">
      <h3 className="font-black text-lg mb-3">{title}</h3>
      <table className="w-full text-base">
        <thead>
          {type === "bat" ? (
            <tr className="text-left text-[#A3A3A3] border-b border-[#2F3338]">
              <th className="py-2">Batter</th>
              <th>How out</th>
              <th>R</th>
              <th>B</th>
              <th>4s</th>
              <th>6s</th>
              <th>SR</th>
            </tr>
          ) : (
            <tr className="text-left text-[#A3A3A3] border-b border-[#2F3338]">
              <th className="py-2">Bowler</th>
              <th>O</th>
              <th>R</th>
              <th>W</th>
              <th>Econ</th>
              <th>Wd</th>
              <th>Nb</th>
            </tr>
          )}
        </thead>
        <tbody>
          {rows.map(([name, s]) =>
            type === "bat" ? (
              <tr
                key={name}
                onClick={() => onPlayerClick?.(normalizePlayerName(s.extraFor || name))}
                className="border-b border-[#2F3338]/70 last:border-none cursor-pointer hover:bg-[#242424]/70"
              >
                <td className="py-3 font-black text-base">
                  {name}
                  {s.out || (!battingOrder.includes(name) && !s.runs && !s.balls) ? "" : "*"}
                </td>
                <td className="pr-3 text-[#B5B5B5]">
                  {s.out
                    ? s.dismissal || "out"
                    : !battingOrder.includes(name) && !s.runs && !s.balls
                      ? "did not bat"
                      : s.extra
                        ? "extra batter"
                        : "not out"}
                </td>
                <td>{s.runs}</td>
                <td>{s.balls}</td>
                <td>{s.fours}</td>
                <td>{s.sixes}</td>
                <td>{s.balls ? ((s.runs / s.balls) * 100).toFixed(1) : "—"}</td>
              </tr>
            ) : (
              <tr
                key={name}
                onClick={() => onPlayerClick?.(normalizePlayerName(name))}
                className="border-b border-[#2F3338]/70 last:border-none cursor-pointer hover:bg-[#242424]/70"
              >
                <td className="py-2 font-bold">{name}</td>
                <td>{ballsToOvers(s.balls)}</td>
                <td>{s.runs}</td>
                <td>{s.wickets}</td>
                <td>{economyText(s.runs, s.balls)}</td>
                <td>{s.wides}</td>
                <td>{s.noBalls}</td>
              </tr>
            ),
          )}
        </tbody>
      </table>
    </div>
  );
}

function StatPill({ label, value }) {
  return (
    <div className="rounded-2xl bg-[#181818] p-4 ring-1 ring-[#2F3338]">
      <p className="text-xs font-black uppercase tracking-wide text-[#8F8F8F]">{label}</p>
      <p className="mt-1 text-2xl font-black text-[#F5F5F5]">{value}</p>
    </div>
  );
}

function PlayerCareerModal({
  name,
  onClose,
  loading,
  error,
  rows,
  filter,
  setFilter,
  aggregate,
  currentMatchStats,
}) {
  if (!name) return null;

  const strikeRate = aggregate.balls
    ? ((aggregate.runs / aggregate.balls) * 100).toFixed(1)
    : "—";
  const average = safeAverage(aggregate.runs, aggregate.outs, 2);
  const economy = aggregate.bowlBalls
    ? economyText(aggregate.bowlRuns, aggregate.bowlBalls)
    : "—";

  return (
    <div className="fixed inset-0 z-50 bg-black/70 p-4 md:p-8 overflow-auto">
      <div className="mx-auto max-w-4xl rounded-[2rem] bg-[#121212] p-6 ring-1 ring-[#2F3338] shadow-2xl text-[#F5F5F5]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm font-black text-[#00E0C4]">Player career stats</p>
            <h2 className="mt-1 text-4xl font-black">{name}</h2>
            <p className="mt-2 text-sm text-[#A3A3A3]">
              Filters split stats by match size. 4v5 is stored as 5v5 because the bigger side decides the bucket.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-2xl bg-[#242424] px-4 py-3 font-black ring-1 ring-[#2F3338]"
          >
            Close
          </button>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          {["all", 4, 5, 6, 7, 8].map((size) => (
            <button
              key={size}
              onClick={() => setFilter(size)}
              className={`rounded-2xl px-4 py-3 text-sm font-black ring-1 ${String(filter) === String(size) ? "bg-[#00C2A8] text-[#06110F] ring-[#00C2A8]/40" : "bg-[#1E1E1E] text-[#F5F5F5] ring-[#2F3338]"}`}
            >
              {size === "all" ? "All" : `${size}v${size}`}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="mt-5 rounded-3xl bg-[#1E1E1E] p-5 ring-1 ring-[#2F3338] font-black">
            Loading Supabase stats...
          </div>
        ) : error ? (
          <div className="mt-5 rounded-3xl bg-[#C1121F]/15 p-5 ring-1 ring-[#C1121F]/30 text-[#FF7A83] font-black">
            {error}
          </div>
        ) : null}

        <div className="mt-5 grid grid-cols-2 md:grid-cols-4 gap-3">
          <StatPill label="Matches" value={aggregate.matches} />
          <StatPill label="Runs" value={aggregate.runs} />
          <StatPill label="Average" value={average} />
          <StatPill label="Strike rate" value={strikeRate} />
          <StatPill label="Wickets" value={aggregate.wickets} />
          <StatPill label="Bowling" value={`${aggregate.wickets}/${aggregate.bowlRuns}`} />
          <StatPill label="Economy" value={economy} />
          <StatPill label="Fielding" value={aggregate.fielding} />
        </div>

        <div className="mt-5 grid md:grid-cols-2 gap-4">
          <div className="rounded-3xl bg-[#1E1E1E] p-5 ring-1 ring-[#2F3338]">
            <h3 className="text-xl font-black">Batting breakdown</h3>
            <div className="mt-3 space-y-2 text-sm text-[#B5B5B5]">
              <p>Innings batted: <b className="text-[#F5F5F5]">{aggregate.inningsBatted}</b></p>
              <p>Not outs: <b className="text-[#F5F5F5]">{aggregate.notOuts}</b></p>
              <p>4s / 6s: <b className="text-[#F5F5F5]">{aggregate.fours} / {aggregate.sixes}</b></p>
              <p>Balls faced: <b className="text-[#F5F5F5]">{aggregate.balls}</b></p>
            </div>
          </div>
          <div className="rounded-3xl bg-[#1E1E1E] p-5 ring-1 ring-[#2F3338]">
            <h3 className="text-xl font-black">Bowling breakdown</h3>
            <div className="mt-3 space-y-2 text-sm text-[#B5B5B5]">
              <p>Overs bowled: <b className="text-[#F5F5F5]">{ballsToOvers(aggregate.bowlBalls)}</b></p>
              <p>Runs conceded: <b className="text-[#F5F5F5]">{aggregate.bowlRuns}</b></p>
              <p>Wides / No-balls: <b className="text-[#F5F5F5]">{aggregate.wides} / {aggregate.noBalls}</b></p>
              <p>Performance points: <b className="text-[#F5F5F5]">{Math.round(aggregate.score)}</b></p>
            </div>
          </div>
        </div>

        {currentMatchStats && (
          <div className="mt-5 rounded-3xl bg-[#00C2A8]/10 p-5 ring-1 ring-[#00C2A8]/30">
            <h3 className="text-xl font-black text-[#B9FFF3]">This match</h3>
            <p className="mt-2 text-sm font-bold text-[#B9FFF3]">
              {currentMatchStats.runs}{currentMatchStats.notOut ? "*" : ""} ({currentMatchStats.balls}) · {currentMatchStats.wickets}/{currentMatchStats.bowlRuns} in {ballsToOvers(currentMatchStats.bowlBalls)} overs · {currentMatchStats.fielding} fielding dismissal{currentMatchStats.fielding === 1 ? "" : "s"}
            </p>
          </div>
        )}

        {!loading && !error && rows.length === 0 && (
          <p className="mt-5 rounded-3xl bg-[#1E1E1E] p-5 text-[#A3A3A3] ring-1 ring-[#2F3338] font-bold">
            No saved Supabase career rows yet. Complete and save a match once, then this will start filling.
          </p>
        )}
      </div>
    </div>
  );
}

export default function ModernCricketScoringApp() {
  const queryParams =
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search)
      : null;
  const queryMode = queryParams?.get("view") || null;
  const queryMatchId = queryParams?.get("match") || null;
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [syncStatus, setSyncStatus] = useState("");
  const [selectedPlayerName, setSelectedPlayerName] = useState("");
  const [playerStatsFilter, setPlayerStatsFilter] = useState("all");
  const [playerCareerRows, setPlayerCareerRows] = useState([]);
  const [playerCareerLoading, setPlayerCareerLoading] = useState(false);
  const [playerCareerError, setPlayerCareerError] = useState("");

  useEffect(() => {
    if (!ENABLE_AUTH) {
      setAuthLoading(false);
      return;
    }

    let subscription;

    async function loadAuth() {
      const { supabase } = await import("./supabaseClient");

      const { data } = await supabase.auth.getSession();
      setSession(data.session);
      setAuthLoading(false);

      const authListener = supabase.auth.onAuthStateChange(
        (_event, session) => {
          setSession(session);
          setAuthLoading(false);
        },
      );

      subscription = authListener.data.subscription;
    }

    loadAuth();

    return () => {
      if (subscription) subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const meta = document.querySelector('meta[name="viewport"]');
    if (!meta) return;
    const oldContent = meta.getAttribute("content") || "";
    meta.setAttribute(
      "content",
      "width=760, initial-scale=0.52, minimum-scale=0.35, maximum-scale=5, user-scalable=yes",
    );
    return () => meta.setAttribute("content", oldContent);
  }, []);

  async function signInWithGoogle() {
    if (!ENABLE_AUTH) return;
    const { supabase } = await import("./supabaseClient");

    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: window.location.origin,
      },
    });
  }

  async function signOut() {
    if (!ENABLE_AUTH) return;
    const { supabase } = await import("./supabaseClient");
    await supabase.auth.signOut();
  }
  const [publicMode, setPublicMode] = useState(queryMode === "public");
  const [screen, setScreen] = useState("setup");
  const [copied, setCopied] = useState(false);
  const [tab, setTab] = useState("score");
  const [darkMode] = useState(true);
  const [newPlayer, setNewPlayer] = useState("");
  const [selectedSetupPlayerId, setSelectedSetupPlayerId] = useState(null);
  const [midMatchPlayer, setMidMatchPlayer] = useState("");
  const [midMatchTeam, setMidMatchTeam] = useState("a");
  const [teamBank, setTeamBank] = useState([]);
  const [wicketPanelOpen, setWicketPanelOpen] = useState(false);
  const [wicketType, setWicketType] = useState("bowled");
  const [wicketFielder, setWicketFielder] = useState("");
  const [wicketOutBatter, setWicketOutBatter] = useState("striker");
  const [wicketNextBatter, setWicketNextBatter] = useState("");
  const [runOutDelivery, setRunOutDelivery] = useState("run");
  const [runOutRuns, setRunOutRuns] = useState("0");
  const [runOutCrossed, setRunOutCrossed] = useState(false);
  const [inningsSetupForm, setInningsSetupForm] = useState({
    striker: "",
    nonStriker: "",
    bowler: "",
  });
  const [selectedScorecardInningsIndex, setSelectedScorecardInningsIndex] =
    useState(0);
  const [manOfMatch, setManOfMatch] = useState("");
  const [playerLists, setPlayerLists] = useState({
    pool: loadPlayerBank().map(makePlayer),
    a: [],
    b: [],
  });
  const [config, setConfig] = useState({
    matchName: "",
    format: "limited",
    overs: 6,
    powerplayOvers: 2,
    followOnThresholdPct: 50,
    battingFirst: "a",
    teamAName: "Team A",
    teamBName: "Team B",
    rules: {
      lastManStanding: true,
      lbw: false,
      byesAllowed: false,
      babyOversAllowed: true,
      babyOversLimited: false,
      babyOversLimit: 2,
      bigBashPowerplay: false,
      battingPowerplayOvers: 1,
    },
  });
  const [match, setMatch] = useState(null);
  const [history, setHistory] = useState([]);
  const STORAGE_KEY = "rcc-scoring-current-match-v1";
  useEffect(() => {
    if (queryMode === "public") return;
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return;

    try {
      const parsed = JSON.parse(saved);
      if (parsed?.match) {
        setMatch(parsed.match);
        setScreen(parsed.screen || "match");
        if (parsed.screen === "inningsSetup") {
          setInningsSetupForm(getDefaultInningsSetup(parsed.match));
        }
        setTab(parsed.tab || "score");
        setSelectedScorecardInningsIndex(
          parsed.selectedScorecardInningsIndex || 0,
        );
        setManOfMatch(parsed.manOfMatch || "");
      }
    } catch (error) {
      console.error("Could not load saved RCC match", error);
    }
  }, []);

  useEffect(() => {
    if (!match || publicMode) return;

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        match,
        screen,
        tab,
        selectedScorecardInningsIndex,
        manOfMatch,
        savedAt: new Date().toISOString(),
      }),
    );
  }, [match, screen, tab, selectedScorecardInningsIndex, manOfMatch]);

  useEffect(() => {
    if (queryMode !== "public" || !queryMatchId || !ENABLE_SUPABASE) return;

    let cancelled = false;

    async function loadPublicMatch() {
      try {
        setSyncStatus("Loading public match...");
        const { supabase } = await import("./supabaseClient");
        const { data, error } = await supabase
          .from("rcc_matches")
          .select("match_json")
          .eq("app_match_id", queryMatchId)
          .single();

        if (error) throw error;
        if (!cancelled && data?.match_json) {
          setMatch(data.match_json);
          setScreen("match");
          setTab("summary");
          setPublicMode(true);
          setSyncStatus("Public match loaded");
        }
      } catch (error) {
        if (!cancelled) {
          setSyncStatus(`Could not load public match: ${error.message}`);
        }
      }
    }

    loadPublicMatch();
    return () => {
      cancelled = true;
    };
  }, [queryMode, queryMatchId]);

  const currentInnings = match?.innings[match.currentInningsIndex];
  const battingTeam = currentInnings
    ? match.teams[currentInnings.battingTeam]
    : null;
  const bowlingTeam = currentInnings
    ? match.teams[currentInnings.bowlingTeam]
    : null;
  const target = getTarget(match);
  const matchOver = match?.status === "completed";
  const inningsOver = Boolean(
    currentInnings && !matchOver &&
    (isInningsExhausted(match, currentInnings) || (target && currentInnings.runs >= target)),
  );
  const babyDecisionPending = Boolean(
    !inningsOver && !matchOver &&
    currentInnings?.currentOverIsBaby && currentInnings.currentOverBalls === 3,
  );
  const ballsLeft = currentInnings?.oversLimit
    ? Math.max((currentInnings.oversLimit - currentInnings.completedOvers) * 6 - currentInnings.currentOverBalls, 0)
    : Infinity;
  const maxInnings = match ? match.maxInnings || match.inningsPerTeam * 2 : 2;
  const hasNextInnings = Boolean(
    match && match.currentInningsIndex + 1 < maxInnings && !isInningsVictory(match),
  );
  const canOfferSuperOver = Boolean(
    match &&
      match.format !== "test" &&
      inningsOver &&
      !hasNextInnings &&
      (currentInnings.isSuperOver
        ? target && currentInnings.runs === target - 1
        : teamTotal(match, "a") === teamTotal(match, "b")),
  );
  const resultText = getMatchResult(match) || match?.result;
  const allMatchPlayers = match
    ? [...match.teams.a.players, ...match.teams.b.players]
    : [];
  const selectedCareerAggregate = useMemo(
    () => aggregateCareerRows(playerCareerRows, playerStatsFilter),
    [playerCareerRows, playerStatsFilter],
  );
  const selectedCurrentMatchStats = useMemo(() => {
    if (!selectedPlayerName) return null;
    const key = normalizePlayerName(selectedPlayerName).toLowerCase();
    return (getPlayerPerformanceMap() || []).find(
      (player) => normalizePlayerName(player.name).toLowerCase() === key,
    );
  }, [match, selectedPlayerName]);
  const safeScorecardIndex = match
    ? Math.min(selectedScorecardInningsIndex, match.innings.length - 1)
    : 0;
  const scorecardInn = match ? match.innings[safeScorecardIndex] : null;
  const selectedSetupPlayerFrom = useMemo(() => {
    for (const key of ["pool", "a", "b"]) {
      if (playerLists[key].some((p) => p.id === selectedSetupPlayerId)) return key;
    }
    return "";
  }, [playerLists, selectedSetupPlayerId]);
  const selectedSetupPlayerName = useMemo(() => {
    for (const key of ["pool", "a", "b"]) {
      const found = playerLists[key].find((p) => p.id === selectedSetupPlayerId);
      if (found) return found.name;
    }
    return "";
  }, [playerLists, selectedSetupPlayerId]);
  const canStart = playerLists.a.length >= 2 && playerLists.b.length >= 2;
  const isLastManNow =
    match && currentInnings
      ? isLastManStandingInInnings(match, currentInnings)
      : false;
  const needsBatters = !currentInnings?.striker || (!currentInnings?.nonStriker && !isLastManNow);
  const scoringDisabled =
    publicMode || inningsOver || matchOver || babyDecisionPending || needsBatters || !currentInnings?.bowler;
  const enteredRunOutRuns = runOutRuns === "" ? NaN : Number(runOutRuns);
  const validRunOutRuns = Number.isSafeInteger(enteredRunOutRuns) && enteredRunOutRuns >= 0;
  const runOutWinsChase = Boolean(
    currentInnings && wicketType === "run_out" && validRunOutRuns &&
    getRunOutWinningRuns(currentInnings, target, runOutDelivery, enteredRunOutRuns) !== null,
  );
  const canChangeBowler = currentInnings
    ? currentInnings.currentOverBalls === 0 || babyDecisionPending
    : false;
  const followOnLead =
    match && currentInnings && match.currentInningsIndex === 1
      ? teamTotal(match, currentInnings.bowlingTeam) -
        teamTotal(match, currentInnings.battingTeam)
      : 0;
  const followOnThresholdRuns =
    match && currentInnings && match.currentInningsIndex === 1
      ? Math.ceil(
          (teamTotal(match, currentInnings.bowlingTeam) *
            Number(match.followOnThresholdPct || 50)) /
            100,
        )
      : 0;
  const followOnAvailable = Boolean(
    match &&
      currentInnings &&
      match.format === "test" &&
      match.currentInningsIndex === 1 &&
      !match.followOnEnforced &&
      followOnLead >= followOnThresholdRuns &&
      followOnThresholdRuns > 0,
  );
  const babyOversUsedTotal = getBabyOversUsed(match);
  const babyOversRemaining = match?.rules?.babyOversLimited
    ? Math.max(Number(match.rules.babyOversLimit || 0) - babyOversUsedTotal, 0)
    : Infinity;
  const canCallBabyOver = Boolean(
    match?.rules?.babyOversAllowed &&
    currentInnings?.currentOverBalls === 0 &&
    !currentInnings?.currentOverIsBaby &&
    !inningsOver &&
    !matchOver &&
    (!match.rules.babyOversLimited || babyOversRemaining > 0),
  );
  const isCurrentPowerplay = isPowerplayOver(match, currentInnings);
  const canCallBattingPowerplay = Boolean(
    match?.rules?.bigBashPowerplay &&
    currentInnings &&
    match.format !== "test" &&
    currentInnings.currentOverBalls === 0 &&
    !currentInnings.bowler &&
    !currentInnings.currentOverIsBattingPowerplay &&
    currentInnings.completedOvers >= Number(match.powerplayOvers || 0) &&
    currentInnings.battingPowerplayOversUsed < Number(match.rules.battingPowerplayOvers || 0) &&
    !inningsOver &&
    !matchOver,
  );
  const setupTeamSizeDiff = playerLists.a.length - playerLists.b.length;
  const setupSmallerTeamId =
    Math.abs(setupTeamSizeDiff) === 1
      ? setupTeamSizeDiff < 0
        ? "a"
        : "b"
      : null;
  const setupSmallerTeamName = setupSmallerTeamId
    ? setupSmallerTeamId === "a"
      ? config.teamAName || "Team A"
      : config.teamBName || "Team B"
    : "";
  const matchTeamSizeDiff = match
    ? match.teams.a.players.length - match.teams.b.players.length
    : 0;
  const matchSmallerTeamId =
    Math.abs(matchTeamSizeDiff) === 1
      ? matchTeamSizeDiff < 0
        ? "a"
        : "b"
      : null;
  const extraFielderWarning =
    match && currentInnings && matchSmallerTeamId === currentInnings.bowlingTeam
      ? `⚠️ ${match.teams[currentInnings.bowlingTeam].name} has one fewer player. Make sure the bowling team has been provided an extra fielder.`
      : "";

  function getBenchBatters(inn = currentInnings) {
    if (!match || !inn) return [];
    const active = [inn.striker, inn.nonStriker].filter(Boolean);
    return match.teams[inn.battingTeam].players.filter((p) => {
      const stat = inn.batStats?.[p.name];
      return !active.includes(p.name) && !stat?.out;
    });
  }

  function activeBatterCard(name, label) {
    const stat = currentInnings?.batStats?.[name];
    return {
      name: name || "—",
      label,
      line: stat
        ? `${stat.runs}${stat.out ? "" : "*"} (${stat.balls})`
        : "0* (0)",
    };
  }

  function addBatterToOrder(inn, name) {
    if (!name) return;
    if (!Array.isArray(inn.batterOrder)) inn.batterOrder = [];
    if (!inn.batterOrder.includes(name)) inn.batterOrder.push(name);
  }

  function openInningsSetup(nextMatch) {
    setMatch(nextMatch);
    setInningsSetupForm(getDefaultInningsSetup(nextMatch));
    setWicketPanelOpen(false);
    setScreen("inningsSetup");
    setTab("score");
    setSelectedScorecardInningsIndex(nextMatch.currentInningsIndex);
  }

  function backFromInningsSetup() {
    if (history.length) {
      undo();
      return;
    }
    if (currentInnings.balls || currentInnings.runs || currentInnings.wickets || currentInnings.timeline?.length) {
      setScreen("match");
      return;
    }
    if (match.currentInningsIndex === 0) {
      setScreen("toss");
      return;
    }

    // A reloaded setup has no in-memory history. Discard its unstarted innings.
    const previous = structuredClone(match);
    const pendingInnings = previous.innings.pop();
    previous.currentInningsIndex -= 1;
    if (pendingInnings.isSuperOver && match.currentInningsIndex % 2 === 0) {
      previous.superOversPlayed = Math.max((previous.superOversPlayed || 1) - 1, 0);
      previous.maxInnings = previous.innings.length;
    }
    if (previous.currentInningsIndex === 1) previous.followOnEnforced = false;
    setMatch(previous);
    setSelectedScorecardInningsIndex(previous.currentInningsIndex);
    setScreen("match");
    setTab("score");
  }

  function startInningsWithSelectedPlayers() {
    if (!match || publicMode) return;
    const { striker, nonStriker, bowler } = inningsSetupForm;
    if (!striker || !nonStriker || striker === nonStriker || !bowler) {
      alert("Choose two different openers and one bowler.");
      return;
    }

    snapshot();
    setMatch((prev) => {
      const next = structuredClone(prev);
      const inn = next.innings[next.currentInningsIndex];
      const battingPlayers = next.teams[inn.battingTeam].players;
      const bowlingPlayers = next.teams[inn.bowlingTeam].players;
      inn.striker = striker;
      inn.nonStriker = nonStriker;
      addBatterToOrder(inn, striker);
      addBatterToOrder(inn, nonStriker);
      inn.bowler = bowler;
      inn.bowlerIndex = bowlingPlayers.findIndex((p) => p.name === bowler);
      const strikerIndex = battingPlayers.findIndex((p) => p.name === striker);
      const nonStrikerIndex = battingPlayers.findIndex(
        (p) => p.name === nonStriker,
      );
      inn.nextBatterIndex = Math.max(strikerIndex, nonStrikerIndex, 1) + 1;
      return next;
    });
    setScreen("match");
    setTab("score");
  }

  function chooseNextBowler(name) {
    if (!match || publicMode || !currentInnings || !name) return;
    if (currentInnings.lastCompletedOverBowler === name) return;
    snapshot();
    updateCurrentInnings((inn, next) => {
      const idx = next.teams[inn.bowlingTeam].players.findIndex(
        (p) => p.name === name,
      );
      inn.bowler = name;
      inn.bowlerIndex = idx;
    });
  }

  function replaceOutBatter(inn, next, outName, nextBatterName, keepEnds) {
    if (!outName) return;
    if (nextBatterName) {
      if (inn.striker === outName) inn.striker = nextBatterName;
      else if (inn.nonStriker === outName) inn.nonStriker = nextBatterName;
      else inn.striker = nextBatterName;
      addBatterToOrder(inn, nextBatterName);

      const idx = next.teams[inn.battingTeam].players.findIndex(
        (p) => p.name === nextBatterName,
      );
      if (idx >= inn.nextBatterIndex) inn.nextBatterIndex = idx + 1;
      return;
    }

    if (inn.striker === outName) {
      bringNextBatter(inn, next, outName, keepEnds);
      return;
    }

    if (inn.nonStriker === outName) {
      const nextBatter =
        next.teams[inn.battingTeam].players[inn.nextBatterIndex];
      if (nextBatter) {
        inn.nonStriker = nextBatter.name;
        addBatterToOrder(inn, nextBatter.name);
        inn.nextBatterIndex += 1;
      } else if (hasExtraWicket(next, inn.battingTeam) && !inn.extraWicketUsed) {
        const extraBaseName = inn.dismissedOrder[0] || outName;
        const extraScorecardName = makeExtraBatterName(extraBaseName, inn.batStats);
        inn.extraWicketUsed = true;
        inn.nonStriker = extraScorecardName;
        addBatterToOrder(inn, extraScorecardName);
        inn.batStats[extraScorecardName] = {
          runs: 0,
          balls: 0,
          fours: 0,
          sixes: 0,
          out: false,
          dismissal: "",
          extra: true,
          extraFor: extraBaseName,
        };
        if (!keepEnds) swapStrike(inn, next);
      } else {
        inn.nonStriker = "";
      }
    }
  }

  function openWicketPanel() {
    setWicketType("bowled");
    setWicketFielder("");
    setWicketOutBatter("striker");
    setWicketNextBatter(getBenchBatters()[0]?.name || "");
    setRunOutDelivery("run");
    setRunOutRuns("0");
    setRunOutCrossed(false);
    setWicketPanelOpen(true);
  }

  function wicketNeedsNextBatter() {
    if (!match || !currentInnings) return false;
    const afterWickets = currentInnings.wickets + 1;
    return (
      afterWickets < getWicketLimitForTeam(match, currentInnings.battingTeam) &&
      getBenchBatters().length > 0
    );
  }

  function movePlayer(playerId, targetList) {
    setPlayerLists((lists) =>
      movePlayerBetweenLists(lists, playerId, targetList),
    );
    setSelectedSetupPlayerId(null);
  }
  function addBulkPlayers() {
    const names = splitNames(newPlayer);
    if (!names.length) return;
    savePlayerBank([...loadPlayerBank(), ...names]);
    setPlayerLists((lists) => mergePlayersIntoPool(lists, names));
    setNewPlayer("");
  }
  function clearSavedMatch() {
    localStorage.removeItem(STORAGE_KEY);
    setMatch(null);
    setHistory([]);
    setCopied(false);
    setPublicMode(false);
    setTab("score");
    setWicketPanelOpen(false);
    setWicketOutBatter("striker");
    setWicketNextBatter("");
    setSelectedScorecardInningsIndex(0);
    setManOfMatch("");
    setSelectedSetupPlayerId(null);
    setScreen("setup");
  }

  function resetToSetup() {
    setMatch(null);
    setHistory([]);
    setCopied(false);
    setPublicMode(false);
    setTab("score");
    setWicketPanelOpen(false);
    setWicketOutBatter("striker");
    setWicketNextBatter("");
    setSelectedScorecardInningsIndex(0);
    setManOfMatch("");
    setSelectedSetupPlayerId(null);
    setScreen("setup");
  }
  function startMatch() {
    if (!canStart) return;
    setScreen("toss");
  }
  function confirmTossAndStartMatch() {
    if (!canStart) return;
    const teams = {
      a: {
        id: "a",
        name: config.teamAName.trim() || "Team A",
        players: playerLists.a,
      },
      b: {
        id: "b",
        name: config.teamBName.trim() || "Team B",
        players: playerLists.b,
      },
    };
    const oversLimit =
      config.format === "test" ? null : Number(config.overs || 1);
    const first = makeInnings({
      battingTeam: config.battingFirst,
      bowlingTeam: otherTeam(config.battingFirst),
      oversLimit,
      teams,
    });
    openInningsSetup({
      id: uid(),
      name: config.matchName.trim() || "RCC Match",
      createdAt: new Date().toISOString(),
      version: APP_VERSION,
      format: config.format,
      battingFirst: config.battingFirst,
      powerplayOvers: config.format === "test" ? 0 : Number(config.powerplayOvers || 0),
      followOnEnforced: false,
      followOnThresholdPct: Number(config.followOnThresholdPct || 50),
      inningsPerTeam: isDoubleInningsFormat(config.format) ? 2 : 1,
      maxInnings: isDoubleInningsFormat(config.format) ? 4 : 2,
      superOversPlayed: 0,
      rules: config.rules,
      teams,
      innings: [first],
      currentInningsIndex: 0,
      status: "live",
      result: "",
    });
    setHistory([]);
    setCopied(false);
    setPublicMode(false);
    setManOfMatch("");
  }
  function snapshot() {
    const save = JSON.stringify({ match, screen, tab, inningsSetupForm, selectedScorecardInningsIndex });
    setHistory((h) => [...h.slice(-49), save]);
  }
  function undo() {
    const last = history[history.length - 1];
    if (!last) return;
    const previous = JSON.parse(last);
    setMatch(previous.match);
    setScreen(previous.screen);
    setTab(previous.tab);
    setInningsSetupForm(previous.inningsSetupForm);
    setSelectedScorecardInningsIndex(previous.selectedScorecardInningsIndex);
    setWicketPanelOpen(false);
    setHistory((h) => h.slice(0, -1));
  }
  function updateCurrentInnings(fn) {
    setMatch((prev) => {
      const next = structuredClone(prev);
      fn(next.innings[next.currentInningsIndex], next);
      return next;
    });
  }
  function isBowlerOptionDisabled(name) {
    if (!currentInnings) return false;
    if (
      currentInnings.currentOverBalls === 0 &&
      currentInnings.lastCompletedOverBowler === name
    )
      return true;
    if (babyDecisionPending && currentInnings.bowler === name) return true;
    return false;
  }
  function setRole(role, value) {
    updateCurrentInnings((inn, next) => {
      if (role === "bowler") {
        if (
          !(
            inn.currentOverBalls === 0 ||
            (inn.currentOverIsBaby && inn.currentOverBalls === 3)
          ) ||
          isBowlerOptionDisabled(value)
        )
          return;
        const idx = next.teams[inn.bowlingTeam].players.findIndex(
          (p) => p.name === value,
        );
        inn.bowlerIndex = idx >= 0 ? idx : inn.bowlerIndex;
        inn.bowler = value;
        return;
      }
      inn[role] = value;
    });
  }
  function swapStrike(inn, nextMatch) {
    if (isLastManStandingInInnings(nextMatch || match, inn)) return;
    const old = inn.striker;
    inn.striker = inn.nonStriker;
    inn.nonStriker = old;
  }
  function completeOver(inn, next) {
    const finished = inn.bowler;
    swapStrike(inn, next);
    inn.completedOvers += 1;
    inn.currentOverBalls = 0;
    inn.currentOverTarget = 6;
    inn.currentOverIsBaby = false;
    inn.babyOverDone = false;
    inn.currentOverIsBattingPowerplay = false;
    inn.currentOverEvents = [];
    inn.lastCompletedOverBowler = finished;
    inn.bowler = "";
    inn.bowlerIndex = -1;
  }
  function callBabyOver() {
    if (!canCallBabyOver) return;
    snapshot();
    updateCurrentInnings((inn) => {
      inn.currentOverIsBaby = true;
      inn.currentOverTarget = 3;
      inn.babyOversUsed += 1;
    });
  }
  function callBattingPowerplay() {
    if (!canCallBattingPowerplay) return;
    snapshot();
    updateCurrentInnings((inn) => {
      inn.currentOverIsBattingPowerplay = true;
      inn.battingPowerplayOversUsed = Number(inn.battingPowerplayOversUsed || 0) + 1;
    });
  }
  function endBabyOver() {
    if (!babyDecisionPending || publicMode) return;
    snapshot();
    updateCurrentInnings((inn) => {
      const firstBowler = inn.bowler;
      inn.currentOverIsBaby = false;
      inn.currentOverTarget = 6;
      inn.babyOverDone = true;
      inn.lastCompletedOverBowler = firstBowler;
      inn.bowler = "";
      inn.bowlerIndex = -1;
    });
  }
  function makeBabyOverFull() {
    if (!babyDecisionPending || publicMode) return;
    snapshot();
    updateCurrentInnings((inn) => {
      inn.currentOverIsBaby = false;
      inn.currentOverTarget = 6;
      inn.babyOverDone = false;
    });
  }
  function bringNextBatter(inn, next, outName, keepEnds) {
    const nextBatter = next.teams[inn.battingTeam].players[inn.nextBatterIndex];
    if (nextBatter) {
      inn.striker = nextBatter.name;
      addBatterToOrder(inn, nextBatter.name);
      inn.nextBatterIndex += 1;
      return;
    }
    // Extra wicket fills the missing batting spot first; it does NOT wait until after last-man-standing.
    if (hasExtraWicket(next, inn.battingTeam) && !inn.extraWicketUsed) {
      const extraBaseName = inn.dismissedOrder[0] || outName;
      const extraScorecardName = makeExtraBatterName(extraBaseName, inn.batStats);
      inn.extraWicketUsed = true;
      inn.striker = extraScorecardName;
      addBatterToOrder(inn, extraScorecardName);
      inn.batStats[extraScorecardName] = {
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        out: false,
        dismissal: "",
        extra: true,
        extraFor: extraBaseName,
      };
      if (!keepEnds) swapStrike(inn, next);
      return;
    }
    if (
      next.rules.lastManStanding &&
      inn.nonStriker &&
      !inn.batStats[inn.nonStriker]?.out
    ) {
      inn.striker = inn.nonStriker;
      inn.nonStriker = "";
      return;
    }
  }
  function applyScore(type, enteredRuns = 0, wicketInfo = null) {
    if (scoringDisabled) return;

    snapshot();
    updateCurrentInnings((inn, next) => {
      const striker = inn.striker;
      addBatterToOrder(inn, striker);
      const bowler = inn.bowler;
      const enteredRunOut = type === "runout";
      const delivery = enteredRunOut ? wicketInfo.delivery : type;
      // Once the penalty or completed runs win the chase, the wicket cannot fall.
      const winningRuns = enteredRunOut
        ? getRunOutWinningRuns(inn, getTarget(next), delivery, enteredRuns)
        : null;
      const runs = winningRuns ?? enteredRuns;
      const isRunOut = enteredRunOut && winningRuns === null;
      const isWide = delivery === "wd";
      const isNoBall = ["nb", "nbBye", "nbLegBye"].includes(delivery);
      const isBye = ["bye", "nbBye"].includes(delivery);
      const isLegBye = ["legBye", "nbLegBye"].includes(delivery);
      const isLegal = !isWide && !isNoBall;
      const isWicket = type === "wicket" || isRunOut;
      const wicketTypeKey = isWicket ? wicketInfo?.type : "";
      const meta = isWicket ? getWicketMeta(wicketTypeKey) : null;
      const outBatter = isWicket ? wicketInfo?.outBatter || striker : "";
      const nextBatterName = wicketInfo?.nextBatter || "";
      const isBatRuns = delivery === "run" || delivery === "nb";
      const battingRuns = isBatRuns ? runs : 0;
      const wideRuns = isWide ? 1 + runs : 0;
      const noBallRuns = isNoBall ? 1 : 0;
      const byeRuns = isBye ? runs : 0;
      const legByeRuns = isLegBye ? runs : 0;
      const bowlerRuns = battingRuns + wideRuns + noBallRuns;
      const totalRuns = bowlerRuns + byeRuns + legByeRuns;
      const batterBeforeRuns = striker && inn.batStats[striker] ? inn.batStats[striker].runs || 0 : 0;
      const bowlerBeforeWickets = bowler && inn.bowlStats[bowler] ? inn.bowlStats[bowler].wickets || 0 : 0;
      const partnershipBeforeRuns = Number(inn.partnershipRuns || 0);
      const partnershipNames = [inn.striker, inn.nonStriker].filter(Boolean).join(" & ") || "Current pair";

      inn.runs += totalRuns;
      inn.partnershipRuns = Number(inn.partnershipRuns || 0) + totalRuns;
      if (isLegal || isNoBall) {
        inn.partnershipBalls = Number(inn.partnershipBalls || 0) + 1;
      }

      inn.extras.wd += wideRuns;
      inn.extras.nb += noBallRuns;
      inn.extras.b += byeRuns;
      inn.extras.lb += legByeRuns;

      if (isLegal) {
        inn.balls += 1;
        inn.currentOverBalls += 1;
      }

      if (bowler && inn.bowlStats[bowler]) {
        inn.bowlStats[bowler].runs += bowlerRuns;
        if (isLegal) inn.bowlStats[bowler].balls += 1;
        inn.bowlStats[bowler].wides += wideRuns;
        inn.bowlStats[bowler].noBalls += noBallRuns;
        if (isWicket && meta?.bowlerCredit) inn.bowlStats[bowler].wickets += 1;
      }

      if (striker && inn.batStats[striker] && (isBatRuns || isBye || isLegBye)) {
        inn.batStats[striker].runs += battingRuns;
        inn.batStats[striker].balls += 1;
        if (!enteredRunOut && battingRuns === 4) inn.batStats[striker].fours += 1;
        if (!enteredRunOut && battingRuns === 6) inn.batStats[striker].sixes += 1;
      }

      if (isWicket && outBatter && inn.batStats[outBatter]) {
        if (type === "wicket" && outBatter === striker) {
          inn.batStats[outBatter].balls += 1;
        }
        inn.batStats[outBatter].out = true;
        inn.batStats[outBatter].dismissal = dismissalText(
          meta.key,
          bowler,
          wicketInfo?.fielder || "",
        );
        if (!inn.dismissedOrder.includes(outBatter))
          inn.dismissedOrder.push(outBatter);
      }

      // Crossing on the unfinished run changes ends without adding a run.
      const crossings = runs + Number(isRunOut && wicketInfo.crossed);
      const strikeChange = crossings % 2 === 1;

      if (isWicket) {
        if (isRunOut && strikeChange) swapStrike(inn, next);
        inn.wickets += 1;
        replaceOutBatter(inn, next, outBatter, nextBatterName, isRunOut);
      }

      if (!Array.isArray(inn.milestones)) inn.milestones = [];
      if (striker && inn.batStats[striker]) {
        [25, 50, 100].forEach((mark) => {
          if (batterBeforeRuns < mark && inn.batStats[striker].runs >= mark) {
            inn.milestones.unshift({
              id: uid(),
              text: `🎉 ${striker} reached ${mark} runs`,
              at: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            });
          }
        });
      }
      if (!inn.partnershipFiftyShown && partnershipBeforeRuns < 50 && Number(inn.partnershipRuns || 0) >= 50) {
        inn.partnershipFiftyShown = true;
        inn.milestones.unshift({
          id: uid(),
          text: `🤝 ${partnershipNames} reached a 50-run partnership`,
          at: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        });
      }
      if (bowler && inn.bowlStats[bowler]) {
        [2, 3, 5].forEach((mark) => {
          if (bowlerBeforeWickets < mark && inn.bowlStats[bowler].wickets >= mark) {
            inn.milestones.unshift({
              id: uid(),
              text: `🔥 ${bowler} took ${mark} wickets`,
              at: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            });
          }
        });
      }

      if (isWicket) {
        inn.partnershipRuns = 0;
        inn.partnershipBalls = 0;
        inn.partnershipFiftyShown = false;
      }

      const event = {
        id: uid(),
        type: enteredRunOut && !isRunOut ? delivery : type,
        runs,
        totalRuns,
        ball: `${inn.completedOvers}.${isLegal ? inn.currentOverBalls : `${inn.currentOverBalls}*`}`,
        striker,
        bowler,
        wicketType: wicketTypeKey || "",
        fielder: isWicket ? wicketInfo?.fielder || "" : "",
        outBatter,
        ...(isRunOut ? { delivery } : {}),
        at: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };

      inn.timeline.unshift(event);
      inn.legalEvents.unshift(event);
      inn.currentOverEvents.push(event);

      if (isLastManStandingInInnings(next, inn)) inn.nonStriker = "";

      const babyPause = inn.currentOverIsBaby && inn.currentOverBalls === 3;
      const overDone = isLegal && inn.currentOverBalls >= inn.currentOverTarget;

      if (overDone && !babyPause) {
        if (!isWicket && strikeChange) swapStrike(inn, next);
        completeOver(inn, next);
      } else if (!isWicket && strikeChange) {
        swapStrike(inn, next);
      }
    });
  }

  function submitWicket() {
    if (scoringDisabled) return;
    const isRunOut = wicketType === "run_out";
    if (isRunOut && !validRunOutRuns) {
      alert("Enter a whole number of completed runs, zero or more.");
      return;
    }
    const meta = getWicketMeta(wicketType);
    if (meta.requiresLbw && !match?.rules?.lbw) return;
    if (wicketType === "caught" && wicketFielder === currentInnings?.bowler)
      return;
    if (meta.needsFielder && !wicketFielder && !runOutWinsChase) {
      alert("Select fielder for this wicket.");
      return;
    }
    if (wicketNeedsNextBatter() && !wicketNextBatter && !runOutWinsChase) {
      alert("Choose the next batter.");
      return;
    }

    const runs = isRunOut ? enteredRunOutRuns : 0;
    const outBatter = isRunOut && wicketOutBatter === "nonStriker"
      ? currentInnings?.nonStriker
      : currentInnings?.striker;
    applyScore(isRunOut ? "runout" : "wicket", runs, {
      type: wicketType,
      fielder: wicketFielder,
      outBatter,
      nextBatter: wicketNextBatter,
      delivery: runOutDelivery,
      crossed: !isLastManNow && runOutCrossed,
    });
    setWicketPanelOpen(false);
    setWicketFielder("");
    setWicketNextBatter("");
    setWicketOutBatter("striker");
  }

  function addPlayerDuringMatch() {
    const name = cleanName(midMatchPlayer);
    if (!match || publicMode || !name) return;
    const nameKey = name.toLowerCase();
    const existing = allMatchPlayers.find((player) => player.name.toLowerCase() === nameKey);
    if (existing) {
      alert(`${existing.name} is already on a team in this match.`);
      return;
    }
    snapshot();
    setMatch((prev) => {
      const next = structuredClone(prev);
      const teamId = midMatchTeam === "b" ? "b" : "a";
      next.teams[teamId].players.push(makePlayer(name));
      next.innings.forEach((inn) => {
        if (inn.battingTeam === teamId && !inn.batStats[name]) {
          inn.batStats[name] = { runs: 0, balls: 0, fours: 0, sixes: 0, out: false, dismissal: "", extra: false };
        }
        if (inn.bowlingTeam === teamId && !inn.bowlStats[name]) {
          inn.bowlStats[name] = { balls: 0, runs: 0, wickets: 0, wides: 0, noBalls: 0 };
        }
      });
      return next;
    });
    savePlayerBank([...loadPlayerBank(), name]);
    setMidMatchPlayer("");
  }

  function startNextInnings(options = {}) {
    if (!match || publicMode || !inningsOver || !hasNextInnings) return;
    snapshot();
    const next = structuredClone(match);
    if (options.followOn) next.followOnEnforced = true;
    const nextIndex = match.currentInningsIndex + 1;
    const battingTeam = currentInnings.isSuperOver
      ? otherTeam(currentInnings.battingTeam)
      : getBattingOrder(next)[nextIndex] || otherTeam(currentInnings.battingTeam);
    const oversLimit = currentInnings.isSuperOver
      ? 1
      : next.format === "test"
        ? null
        : next.innings[0]?.oversLimit || Number(config.overs || 1);
    const nextInnings = makeInnings({
      battingTeam,
      bowlingTeam: otherTeam(battingTeam),
      oversLimit,
      teams: next.teams,
    });
    if (currentInnings.isSuperOver) {
      nextInnings.isSuperOver = true;
      nextInnings.superOverNumber = currentInnings.superOverNumber || next.superOversPlayed || 1;
    }
    next.innings.push(nextInnings);
    next.currentInningsIndex = nextIndex;
    openInningsSetup(next);
  }

  function startSuperOver() {
    if (!match || publicMode || matchOver || !canOfferSuperOver) return;
    snapshot();
    const next = structuredClone(match);
    next.currentInningsIndex += 1;
    next.maxInnings = Math.max(next.maxInnings || 2, next.currentInningsIndex + 2);
    next.superOversPlayed = (next.superOversPlayed || 0) + 1;
    next.innings.push({
      ...makeInnings({
        battingTeam: currentInnings.battingTeam,
        bowlingTeam: currentInnings.bowlingTeam,
        oversLimit: 1,
        teams: next.teams,
      }),
      isSuperOver: true,
      superOverNumber: next.superOversPlayed,
    });
    openInningsSetup(next);
  }

  function declareInnings() {
    if (!match || publicMode || matchOver || inningsOver) return;
    snapshot();
    updateCurrentInnings((inn) => {
      inn.declared = true;
    });
  }

  function buildPlayerStatsRowsForMatch(sourceMatch, supabaseMatchId = null) {
    if (!sourceMatch) return [];

    const matchSize = getMatchSizeBucket(sourceMatch);
    const matchLabel = getMatchSizeLabel(matchSize);
    const teamPlayers = uniqueNames([
      ...(sourceMatch.teams?.a?.players || []).map((p) => p.name),
      ...(sourceMatch.teams?.b?.players || []).map((p) => p.name),
    ]);
    const performanceByName = new Map(
      getPlayerPerformanceMap(sourceMatch).map((player) => [
        normalizePlayerName(player.name).toLowerCase(),
        player,
      ]),
    );

    return teamPlayers.map((name) => {
      const normalized = normalizePlayerName(name);
      const player = performanceByName.get(normalized.toLowerCase()) || {
        name: normalized,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        inningsBatted: 0,
        outs: 0,
        notOuts: 0,
        bowlBalls: 0,
        bowlRuns: 0,
        wickets: 0,
        wides: 0,
        noBalls: 0,
        fielding: 0,
        score: 0,
      };

      return {
        match_id: supabaseMatchId,
        app_match_id: sourceMatch.id,
        player_name: normalized,
        player_name_key: normalized.toLowerCase(),
        match_size: matchSize,
        match_label: matchLabel,
        matches_played: 1,
        runs: Number(player.runs || 0),
        balls: Number(player.balls || 0),
        fours: Number(player.fours || 0),
        sixes: Number(player.sixes || 0),
        innings_batted: Number(player.inningsBatted || 0),
        outs: Number(player.outs || 0),
        not_outs: Number(player.notOuts || 0),
        bowling_balls: Number(player.bowlBalls || 0),
        bowling_runs: Number(player.bowlRuns || 0),
        wickets: Number(player.wickets || 0),
        wides: Number(player.wides || 0),
        no_balls: Number(player.noBalls || 0),
        fielding_dismissals: Number(player.fielding || 0),
        performance_score: Number((player.score || 0).toFixed(2)),
      };
    });
  }

  async function syncMatchToSupabase(sourceMatch, options = {}) {
    if (!sourceMatch) return false;

    const includeStats = Boolean(options.includeStats);

    if (!ENABLE_SUPABASE) {
      setSyncStatus("Supabase env missing. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.");
      return false;
    }

    if (ENABLE_AUTH && !session?.user) {
      setSyncStatus("Sign in with Google to save this match to Supabase.");
      return false;
    }

    try {
      setSyncStatus(includeStats ? "Saving match + player stats..." : "Saving public match...");
      const { supabase } = await import("./supabaseClient");
      const matchSize = getMatchSizeBucket(sourceMatch);
      const payload = {
        app_match_id: sourceMatch.id,
        match_name: sourceMatch.name || "RCC Match",
        match_size: matchSize,
        match_label: getMatchSizeLabel(matchSize),
        format: sourceMatch.format,
        status: sourceMatch.status || "live",
        result: sourceMatch.result || getMatchResult(sourceMatch) || "",
        summary: buildMatchSummaryText(sourceMatch),
        match_json: sourceMatch,
        completed_at: sourceMatch.status === "completed" ? new Date().toISOString() : null,
        created_by: session?.user?.id || null,
      };

      const { data: savedMatch, error: matchError } = await supabase
        .from("rcc_matches")
        .upsert(payload, { onConflict: "app_match_id" })
        .select("id")
        .single();

      if (matchError) throw matchError;

      if (includeStats && savedMatch?.id) {
        const statRows = buildPlayerStatsRowsForMatch(sourceMatch, savedMatch.id).map((row) => ({
          ...row,
          created_by: session?.user?.id || null,
        }));

        const { error: deleteError } = await supabase
          .from("rcc_player_match_stats")
          .delete()
          .eq("match_id", savedMatch.id);
        if (deleteError) throw deleteError;

        if (statRows.length) {
          const { error: statError } = await supabase
            .from("rcc_player_match_stats")
            .insert(statRows);
          if (statError) throw statError;
        }

        setSyncStatus(`Saved to Supabase · ${statRows.length} player stat rows`);
      } else {
        setSyncStatus("Match saved to Supabase for public viewing");
      }

      return true;
    } catch (error) {
      setSyncStatus(`Supabase sync failed: ${error.message}`);
      return false;
    }
  }

  async function openPlayerStats(name) {
    const normalized = normalizePlayerName(name);
    if (!normalized) return;

    setSelectedPlayerName(normalized);
    setPlayerStatsFilter("all");
    setPlayerCareerRows([]);
    setPlayerCareerError("");

    if (!ENABLE_SUPABASE) {
      setPlayerCareerError("Supabase is not connected yet, so only this match can be shown.");
      return;
    }

    try {
      setPlayerCareerLoading(true);
      const { supabase } = await import("./supabaseClient");
      const { data, error } = await supabase
        .from("rcc_player_match_stats")
        .select("*")
        .eq("player_name_key", normalized.toLowerCase())
        .order("created_at", { ascending: false });

      if (error) throw error;
      setPlayerCareerRows(data || []);
    } catch (error) {
      setPlayerCareerError(`Could not load career stats: ${error.message}`);
    } finally {
      setPlayerCareerLoading(false);
    }
  }
  async function endMatch() {
    if (!match || publicMode) return;
    snapshot();
    const completedMatch = structuredClone(match);
    completedMatch.status = "completed";
    completedMatch.result = getMatchResult(completedMatch);
    completedMatch.completedAt = new Date().toISOString();
    setMatch(completedMatch);
    setTab("summary");
    await syncMatchToSupabase(completedMatch, { includeStats: true });
  }
  async function shareLink() {
    if (match) {
      await syncMatchToSupabase(match, { includeStats: match.status === "completed" });
    }
    const url = `${window.location.origin}${window.location.pathname}?view=public&match=${match?.id || "demo"}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {}
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }

  function getPlayerPerformanceMap(sourceMatch = match) {
    if (!sourceMatch) return [];

    const map = new Map();

    function ensurePlayer(name) {
      if (!name) return null;
      if (!map.has(name)) {
        map.set(name, {
          name,
          runs: 0,
          balls: 0,
          notOut: false,
          fours: 0,
          sixes: 0,
          bowlBalls: 0,
          bowlRuns: 0,
          wickets: 0,
          wides: 0,
          noBalls: 0,
          fielding: 0,
          inningsBatted: 0,
          outs: 0,
          notOuts: 0,
          score: 0,
        });
      }
      return map.get(name);
    }

    sourceMatch.innings.forEach((inn) => {
      Object.entries(inn.batStats || {}).forEach(([name, stat]) => {
        const displayName = normalizePlayerName(stat.extraFor || name);
        const player = ensurePlayer(displayName);
        if (!player) return;
        const didBat =
          (inn.batterOrder || []).includes(name) ||
          stat.balls > 0 ||
          stat.runs > 0 ||
          stat.out;

        player.runs += stat.runs || 0;
        player.balls += stat.balls || 0;
        player.fours += stat.fours || 0;
        player.sixes += stat.sixes || 0;
        if (didBat) {
          player.inningsBatted += 1;
          if (stat.out) player.outs += 1;
          else {
            player.notOut = true;
            player.notOuts += 1;
          }
        }
      });

      Object.entries(inn.bowlStats || {}).forEach(([name, stat]) => {
        const player = ensurePlayer(normalizePlayerName(name));
        if (!player) return;
        player.bowlBalls += stat.balls || 0;
        player.bowlRuns += stat.runs || 0;
        player.wickets += stat.wickets || 0;
        player.wides += stat.wides || 0;
        player.noBalls += stat.noBalls || 0;
      });

      (inn.timeline || []).forEach((event) => {
        if (event.fielder) {
          const player = ensurePlayer(normalizePlayerName(event.fielder));
          if (player) player.fielding += 1;
        }
      });
    });

    return [...map.values()].map((player) => {
      const economy = player.bowlBalls
        ? player.bowlRuns / (player.bowlBalls / 6)
        : null;
      const battingBonus = player.runs >= 50 ? 12 : player.runs >= 30 ? 6 : 0;
      const strikeBonus =
        player.balls >= 6 && player.runs >= 15
          ? Math.min(Math.max((player.runs / player.balls) * 20 - 18, 0), 10)
          : 0;
      const bowlingBonus =
        player.wickets >= 3 ? 12 : player.wickets >= 2 ? 7 : 0;
      const economyBonus =
        economy !== null && player.bowlBalls >= 6
          ? Math.max(0, Math.min(10, 10 - economy))
          : 0;

      return {
        ...player,
        score:
          player.runs +
          player.wickets * 25 +
          player.fielding * 8 +
          battingBonus +
          strikeBonus +
          bowlingBonus +
          economyBonus,
      };
    });
  }

  function getTopPerformers(limit = 3) {
    return getPlayerPerformanceMap()
      .filter(
        (player) =>
          player.runs > 0 ||
          player.balls > 0 ||
          player.wickets > 0 ||
          player.bowlBalls > 0 ||
          player.fielding > 0,
      )
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
  }

  function battingSummary(player) {
    if (!player || player.balls === 0) return "";
    return `${player.runs}${player.notOut ? "*" : ""} (${player.balls})`;
  }

  function bowlingSummary(player) {
    if (!player || player.bowlBalls === 0) return "";
    return `${player.wickets}/${player.bowlRuns} in ${ballsToOvers(player.bowlBalls)} ov`;
  }

  function playerPerformanceLine(player) {
    const parts = [];
    const batting = battingSummary(player);
    const bowling = bowlingSummary(player);

    if (batting) parts.push(`batting ${batting}`);
    if (bowling) parts.push(`bowling ${bowling}`);
    if (player.fielding) {
      parts.push(
        `${player.fielding} fielding dismissal${player.fielding === 1 ? "" : "s"}`,
      );
    }

    return parts.length ? parts.join(", ") : "good all-round contribution";
  }

  function getAutoManOfMatch() {
    return getTopPerformers(1)[0] || null;
  }

  function buildMatchSummaryText(sourceMatch = match) {
    if (!sourceMatch) return "No match started.";

    const lines = [];
    const topPerformers = getPlayerPerformanceMap(sourceMatch)
      .filter(
        (player) =>
          player.runs > 0 ||
          player.balls > 0 ||
          player.wickets > 0 ||
          player.bowlBalls > 0 ||
          player.fielding > 0,
      )
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);
    const bestPerformer = topPerformers[0];
    const activeInnings = sourceMatch.innings[sourceMatch.currentInningsIndex];

    lines.push(`🏏 ${sourceMatch.name || "RCC Match"}`);
    lines.push("");

    sourceMatch.innings.forEach((inn, index) => {
      const teamName = sourceMatch.teams[inn.battingTeam]?.name || "Team";
      const declaredText = inn.declared ? " declared" : "";
      lines.push(
        `Innings ${index + 1}: ${teamName} ${inn.runs}/${inn.wickets}${declaredText} in ${inningsOversText(inn)} overs`,
      );
    });

    lines.push("");

    if (sourceMatch.status === "completed") {
      lines.push(`Result: ${getMatchResult(sourceMatch) || sourceMatch.result}`);
    } else if (activeInnings) {
      const teamName = sourceMatch.teams[activeInnings.battingTeam]?.name || "Team";
      lines.push(
        `Live: ${teamName} ${activeInnings.runs}/${activeInnings.wickets} in ${inningsOversText(activeInnings)} overs`,
      );
    }

    if (topPerformers.length) {
      lines.push("");
      lines.push("Top performers:");
      topPerformers.forEach((player, index) => {
        lines.push(
          `${index + 1}. ${player.name} - ${playerPerformanceLine(player)}`,
        );
      });
    }

    if (bestPerformer) {
      lines.push("");
      lines.push(
        `🏆 Man of the Match: ${bestPerformer.name} (${playerPerformanceLine(bestPerformer)})`,
      );
    }

    return lines.join("\n");
  }

  function truncateText(ctx, text, maxWidth) {
    const raw = String(text || "");
    if (ctx.measureText(raw).width <= maxWidth) return raw;
    let out = raw;
    while (out.length > 3 && ctx.measureText(`${out}...`).width > maxWidth) {
      out = out.slice(0, -1);
    }
    return `${out}...`;
  }

  function drawRoundedRect(ctx, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + width - r, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + r);
    ctx.lineTo(x + width, y + height - r);
    ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    ctx.lineTo(x + r, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function wrapCanvasText(ctx, text, maxWidth) {
    const words = String(text || "").split(" ");
    const lines = [];
    let line = "";

    words.forEach((word) => {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    });

    if (line) lines.push(line);
    return lines;
  }

  function getCanvasBattingRows(inn) {
    if (!inn || !match) return [];
    const data = inn.batStats || {};
    const order = inn.batterOrder || [];
    const entries = Object.entries(data);
    const rows = [
      ...order
        .map((name) => [name, data?.[name]])
        .filter(([, stat]) => Boolean(stat)),
      ...entries.filter(([name]) => !order.includes(name)),
    ];

    return rows.map(([name, s]) => {
      const didNotBat = !order.includes(name) && !s.runs && !s.balls;
      return {
        batter: name + (s.out || didNotBat ? "" : "*"),
        howOut: s.out
          ? s.dismissal || "out"
          : didNotBat
            ? "did not bat"
            : s.extra
              ? "extra batter"
              : "not out",
        runs: String(s.runs ?? 0),
        balls: String(s.balls ?? 0),
        fours: String(s.fours ?? 0),
        sixes: String(s.sixes ?? 0),
        sr: s.balls ? ((s.runs / s.balls) * 100).toFixed(1) : "—",
      };
    });
  }

  function getCanvasBowlingRows(inn) {
    if (!inn) return [];
    return Object.entries(inn.bowlStats || {}).map(([name, s]) => ({
      bowler: name,
      overs: ballsToOvers(s.balls),
      runs: String(s.runs ?? 0),
      wickets: String(s.wickets ?? 0),
      econ: economyText(s.runs, s.balls),
      wides: String(s.wides ?? 0),
      noBalls: String(s.noBalls ?? 0),
    }));
  }

  function drawCanvasTable(ctx, x, y, width, columns, rows, options = {}) {
    const headerHeight = options.headerHeight || 34;
    const rowHeight = options.rowHeight || 30;
    const paddingX = options.paddingX || 10;
    const font = options.font || "600 18px Arial, sans-serif";
    const headerFont = options.headerFont || "800 17px Arial, sans-serif";
    const lineColor = options.lineColor || "rgba(255,255,255,0.08)";
    const textColor = options.textColor || "#F5F5F5";
    const mutedColor = options.mutedColor || "#B5B5B5";

    drawRoundedRect(ctx, x, y, width, headerHeight + rows.length * rowHeight + 10, 18);
    ctx.fillStyle = "rgba(255,255,255,0.03)";
    ctx.fill();

    let cursor = x;
    const absoluteWidths = columns.map((c) => width * c.w);

    ctx.font = headerFont;
    ctx.fillStyle = mutedColor;
    columns.forEach((col, idx) => {
      const colWidth = absoluteWidths[idx];
      const align = col.align || "left";
      const text = col.label;
      const tx = align === "right" ? cursor + colWidth - paddingX : cursor + paddingX;
      ctx.textAlign = align === "right" ? "right" : "left";
      ctx.fillText(text, tx, y + 23);
      cursor += colWidth;
    });

    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y + headerHeight);
    ctx.lineTo(x + width, y + headerHeight);
    ctx.stroke();

    ctx.font = font;
    rows.forEach((row, rowIndex) => {
      const rowY = y + headerHeight + rowIndex * rowHeight;
      let cx = x;
      columns.forEach((col, idx) => {
        const colWidth = absoluteWidths[idx];
        const align = col.align || "left";
        ctx.textAlign = align === "right" ? "right" : "left";
        ctx.fillStyle = col.key === "howOut" ? mutedColor : textColor;
        const raw = String(row[col.key] ?? "");
        const fitted = truncateText(ctx, raw, colWidth - paddingX * 2);
        const tx = align === "right" ? cx + colWidth - paddingX : cx + paddingX;
        ctx.fillText(fitted, tx, rowY + 21);
        cx += colWidth;
      });
      ctx.strokeStyle = lineColor;
      ctx.beginPath();
      ctx.moveTo(x, rowY + rowHeight);
      ctx.lineTo(x + width, rowY + rowHeight);
      ctx.stroke();
    });

    ctx.textAlign = "left";
    return headerHeight + rows.length * rowHeight + 10;
  }

  function makeScorecardImageBlob() {
    if (!match) return Promise.resolve(null);

    const inningsBlocks = match.innings.map((inn, index) => {
      const battingRows = getCanvasBattingRows(inn);
      const bowlingRows = getCanvasBowlingRows(inn);
      const teamName = match.teams[inn.battingTeam]?.name || "Team";
      const bowlingTeamName = match.teams[inn.bowlingTeam]?.name || "Team";
      const label = inn.isSuperOver
        ? `Super Over ${inn.superOverNumber || ""}`.trim()
        : `Innings ${index + 1}`;
      const totalText = `${teamName} ${inn.runs}/${inn.wickets}${inn.declared ? " dec" : ""} (${inningsOversText(inn)} ov)`;
      const blockHeight = 74 + 24 + (34 + battingRows.length * 30 + 10) + 20 + 24 + (34 + bowlingRows.length * 30 + 10) + 26;
      return { inn, battingRows, bowlingRows, teamName, bowlingTeamName, label, totalText, blockHeight };
    });

    const width = 1400;
    const height = Math.max(900, 240 + inningsBlocks.reduce((sum, b) => sum + b.blockHeight + 24, 0) + 70);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return Promise.resolve(null);

    const gradient = ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, "#081312");
    gradient.addColorStop(0.45, "#121212");
    gradient.addColorStop(1, "#171C23");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = "rgba(0, 194, 168, 0.12)";
    ctx.beginPath();
    ctx.arc(width - 70, 100, 240, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(193, 18, 31, 0.10)";
    ctx.beginPath();
    ctx.arc(80, height - 80, 220, 0, Math.PI * 2);
    ctx.fill();

    drawRoundedRect(ctx, 36, 36, width - 72, height - 72, 34);
    ctx.fillStyle = "rgba(30, 30, 30, 0.95)";
    ctx.fill();
    ctx.strokeStyle = "rgba(0, 224, 196, 0.28)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#00E0C4";
    ctx.font = "900 26px Arial, sans-serif";
    ctx.fillText("RCC SCORING · SCORECARDS", 72, 90);

    ctx.fillStyle = "#F5F5F5";
    ctx.font = "900 52px Arial, sans-serif";
    ctx.fillText(truncateText(ctx, match.name || "RCC Match", width - 144), 72, 150);

    ctx.fillStyle = "#B5B5B5";
    ctx.font = "800 28px Arial, sans-serif";
    ctx.fillText(truncateText(ctx, `${match.teams.a.name} vs ${match.teams.b.name}`, width - 144), 72, 192);

    ctx.fillStyle = "#B9FFF3";
    ctx.font = "900 28px Arial, sans-serif";
    ctx.fillText(truncateText(ctx, `Result: ${resultText || "Match in progress"}`, width - 144), 72, 232);

    let y = 270;
    const blockX = 64;
    const blockWidth = width - 128;
    const battingColumns = [
      { key: "batter", label: "Batter", w: 0.20 },
      { key: "howOut", label: "How out", w: 0.34 },
      { key: "runs", label: "R", w: 0.07, align: "right" },
      { key: "balls", label: "B", w: 0.07, align: "right" },
      { key: "fours", label: "4s", w: 0.07, align: "right" },
      { key: "sixes", label: "6s", w: 0.07, align: "right" },
      { key: "sr", label: "SR", w: 0.08, align: "right" },
    ];
    const bowlingColumns = [
      { key: "bowler", label: "Bowler", w: 0.28 },
      { key: "overs", label: "O", w: 0.10, align: "right" },
      { key: "runs", label: "R", w: 0.10, align: "right" },
      { key: "wickets", label: "W", w: 0.10, align: "right" },
      { key: "econ", label: "Econ", w: 0.14, align: "right" },
      { key: "wides", label: "Wd", w: 0.10, align: "right" },
      { key: "noBalls", label: "Nb", w: 0.10, align: "right" },
    ];

    inningsBlocks.forEach((block) => {
      drawRoundedRect(ctx, blockX, y, blockWidth, block.blockHeight, 28);
      ctx.fillStyle = "rgba(255,255,255,0.03)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.06)";
      ctx.stroke();

      ctx.fillStyle = "#00E0C4";
      ctx.font = "900 24px Arial, sans-serif";
      ctx.fillText(block.label, blockX + 24, y + 34);

      ctx.fillStyle = "#F5F5F5";
      ctx.font = "900 30px Arial, sans-serif";
      ctx.fillText(truncateText(ctx, block.totalText, blockWidth - 48), blockX + 24, y + 68);

      ctx.fillStyle = "#9FE7DD";
      ctx.font = "800 20px Arial, sans-serif";
      ctx.fillText(`${block.teamName} batting`, blockX + 24, y + 98);
      let used = drawCanvasTable(ctx, blockX + 20, y + 112, blockWidth - 40, battingColumns, block.battingRows, { rowHeight: 30, headerHeight: 34, font: "600 17px Arial, sans-serif", headerFont: "800 16px Arial, sans-serif" });

      let by = y + 112 + used + 26;
      ctx.fillStyle = "#9FE7DD";
      ctx.font = "800 20px Arial, sans-serif";
      ctx.fillText(`${block.bowlingTeamName} bowling`, blockX + 24, by);
      drawCanvasTable(ctx, blockX + 20, by + 14, blockWidth - 40, bowlingColumns, block.bowlingRows, { rowHeight: 30, headerHeight: 34, font: "600 17px Arial, sans-serif", headerFont: "800 16px Arial, sans-serif" });

      y += block.blockHeight + 24;
    });

    return new Promise((resolve) => canvas.toBlob(resolve, "image/png", 0.95));
  }

  async function shareMatchSummary() {
    const text = buildMatchSummaryText();

    try {
      const blob = await makeScorecardImageBlob();
      const file = blob
        ? new File([blob], `${(match?.name || "rcc-match").replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-scorecard.png`, {
            type: "image/png",
          })
        : null;

      if (navigator.share && file && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          title: match?.name || "RCC Match Summary",
          text,
          files: [file],
        });
      } else if (navigator.share) {
        await navigator.share({
          title: match?.name || "RCC Match Summary",
          text,
        });
      } else {
        await navigator.clipboard.writeText(text);
        alert("Sharing is not supported on this device, so the match summary text was copied.");
      }

      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch (error) {
      try {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      } catch {
        alert(text);
      }
    }
  }

  if (ENABLE_AUTH && authLoading) {
    return (
      <div className="min-h-screen bg-[#181818] text-[#F5F5F5] flex items-center justify-center p-6">
        <div className="rounded-3xl bg-[#242424] p-6 ring-1 ring-[#2F3338]">
          <p className="text-xl font-black">Loading RCC Scoring...</p>
        </div>
      </div>
    );
  }

  if (ENABLE_AUTH && !session && queryMode !== "public") {
    return (
      <div className="min-h-screen bg-[#181818] text-[#F5F5F5] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-3xl bg-[#242424] p-6 ring-1 ring-[#2F3338] shadow-2xl">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#00C2A8] text-[#06110F] px-4 py-2 text-sm font-black">
            {APP_NAME} · {APP_VERSION}
          </div>

          <h1 className="mt-5 text-4xl font-black">Sign in to score</h1>
          <p className="mt-3 text-[#B5B5B5]">
            Use your Google account to access scorer mode. Public viewer links
            will stay read-only later.
          </p>

          <button
            onClick={signInWithGoogle}
            className="mt-6 w-full rounded-2xl bg-[#F5F5F5] text-[#121212] px-5 py-4 font-black hover:bg-[#242424]"
          >
            Continue with Google
          </button>
        </div>
      </div>
    );
  }
  const setupRoot = "rcc-dark min-h-screen min-w-[760px] bg-[#121212] text-[#F5F5F5] p-4 md:p-8";
  const setupPanel = "rounded-[2rem] bg-[#1E1E1E]/95 ring-1 ring-[#2F3338] backdrop-blur p-6 shadow-2xl";
  const setupMuted = "text-[#A3A3A3]";

  if (screen === "setup")
    return (
      <div className={setupRoot}>
        <div className="max-w-7xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8"
          >
            <div className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm bg-[#00C2A8]/15 text-[#00E0C4] ring-1 ring-[#00C2A8]/30">
              <Zap size={16} /> {APP_NAME} · {APP_VERSION}
            </div>
            <div className="mt-5 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <h1 className="text-4xl md:text-6xl font-black tracking-tight">
                {APP_NAME}
              </h1>
            </div>
            <p className={`mt-3 max-w-3xl text-lg ${setupMuted}`}>
              Build teams by tapping players into Team A, Team B, or Pool. Choose match rules, then score from one owner device and share the match summary.
            </p>
            {setupSmallerTeamId && (
              <div className="mt-4 rounded-2xl bg-[#C1121F]/15 p-4 text-[#FF7A83] ring-1 ring-[#C1121F]/30">
                <p className="font-black">Uneven teams detected</p>
                <p className="mt-1 text-sm">
                  {setupSmallerTeamName} has one fewer player. They will get one extra batting wicket, and when they are fielding, make sure they have been provided an extra fielder.
                </p>
              </div>
            )}
            {session?.user?.email && (
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <span className="rounded-2xl bg-[#00C2A8]/15 text-[#00E0C4] px-4 py-2 text-sm font-black">
                  Logged in as {session.user.email}
                </span>
                <button
                  onClick={signOut}
                  className="rounded-2xl bg-rose-100 text-rose-800 px-4 py-2 text-sm font-black hover:bg-rose-200"
                >
                  Sign out
                </button>
              </div>
            )}
          </motion.div>
          <div className="grid xl:grid-cols-[.95fr_1.05fr] gap-5">
            <section className={setupPanel}>
              <h2 className="text-2xl font-bold flex items-center gap-2">
                <Trophy /> Match Setup
              </h2>
              <div className="mt-5 grid md:grid-cols-2 gap-4">
                <label className="md:col-span-2">
                  <span className={`text-sm ${setupMuted}`}>Match name</span>
                  <input
                    className="mt-1 w-full rounded-2xl border border-[#2F3338] p-3 outline-none"
                    placeholder="Match name (you can put the date here)"
                    value={config.matchName}
                    onChange={(e) =>
                      setConfig({ ...config, matchName: e.target.value })
                    }
                  />
                </label>
                <div className="md:col-span-2 grid grid-cols-3 gap-2">
                  {[
                    ["limited", "Limited overs"],
                    ["test", "Test"],
                    ["limitedDouble", "Limited over double innings"],
                  ].map(([key, label]) => (
                    <button
                      key={key}
                      onClick={() => setConfig({ ...config, format: key })}
                      className={`rounded-2xl p-3 font-semibold ring-1 ${config.format === key ? "bg-[#00C2A8] text-[#06110F]" : "bg-[#242424]"}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="md:col-span-2 rounded-2xl bg-[#1E1E1E] p-4 ring-1 ring-[#2F3338]">
                  <span className={`text-sm ${setupMuted}`}>Overs per innings</span>
                  <div className="mt-3 grid grid-cols-5 sm:grid-cols-10 gap-2">
                    {Array.from({ length: 20 }, (_, i) => i + 1).map((n) => (
                      <button
                        key={n}
                        disabled={config.format === "test"}
                        onClick={() =>
                          setConfig({
                            ...config,
                            overs: n,
                            powerplayOvers: Math.min(config.powerplayOvers, n),
                          })
                        }
                        className={`rounded-2xl px-3 py-3 text-sm font-black disabled:opacity-30 ${config.overs === n ? "bg-[#00C2A8] text-[#06110F]" : "bg-[#242424] text-[#F5F5F5]"}`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="md:col-span-2 rounded-2xl bg-[#1E1E1E] p-4 ring-1 ring-[#2F3338]">
                  <span className={`text-sm ${setupMuted}`}>Compulsory powerplay overs</span>
                  <div className="mt-3 grid grid-cols-5 sm:grid-cols-10 gap-2">
                    {Array.from({ length: Number(config.overs || 0) + 1 }, (_, i) => i).map((n) => (
                      <button
                        key={n}
                        disabled={config.format === "test"}
                        onClick={() =>
                          setConfig({
                            ...config,
                            powerplayOvers: n,
                          })
                        }
                        className={`rounded-2xl px-3 py-3 text-sm font-black disabled:opacity-30 ${config.powerplayOvers === n ? "bg-[#2D9CDB] text-white" : "bg-[#242424] text-[#F5F5F5]"}`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                  {config.format !== "test" && (
                    <div className="mt-4 rounded-2xl bg-[#162029] p-4 ring-1 ring-[#2D9CDB]/30">
                      <RuleCheck
                        checked={config.rules.bigBashPowerplay}
                        onChange={(v) =>
                          setConfig({
                            ...config,
                            rules: { ...config.rules, bigBashPowerplay: v },
                          })
                        }
                        title="Big Bash powerplay mode"
                        desc="Compulsory opening powerplay plus optional batting-team powerplay calls later."
                      />
                      {config.rules.bigBashPowerplay && (
                        <div className="mt-4">
                          <span className={`text-sm ${setupMuted}`}>Batting powerplay calls allowed</span>
                          <div className="mt-3 grid grid-cols-5 gap-2">
                            {Array.from({ length: Math.max(Number(config.overs || 1), 1) + 1 }, (_, i) => i).map((n) => (
                              <button
                                key={n}
                                onClick={() =>
                                  setConfig({
                                    ...config,
                                    rules: { ...config.rules, battingPowerplayOvers: n },
                                  })
                                }
                                className={`rounded-2xl px-3 py-3 text-sm font-black ${Number(config.rules.battingPowerplayOvers || 0) === n ? "bg-[#2D9CDB] text-white" : "bg-[#242424] text-[#F5F5F5]"}`}
                              >
                                {n}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
                {config.format === "test" && (
                  <div className="md:col-span-2 rounded-2xl bg-[#241C10] p-4 ring-1 ring-[#FFB020]/30">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div>
                        <span className={`text-sm ${setupMuted}`}>Follow-On Threshold (%)</span>
                        <p className="text-xs text-[#B5B5B5] mt-1">
                          Default 50%. Example: if the first team scores 100, follow-on is available when the second team scores 50 or less.
                        </p>
                      </div>
                      <input
                        type="number"
                        min="1"
                        max="100"
                        className="w-full sm:w-36 rounded-2xl border border-[#2F3338] p-3 text-lg font-black outline-none"
                        value={config.followOnThresholdPct}
                        onChange={(e) =>
                          setConfig({
                            ...config,
                            followOnThresholdPct: Math.max(1, Math.min(100, Number(e.target.value || 50))),
                          })
                        }
                      />
                    </div>
                  </div>
                )}
                <div className="rounded-2xl bg-[#1E1E1E] p-4 ring-1 ring-[#2F3338]">
                  <p className={`text-sm ${setupMuted}`}>Toss decision</p>
                  <p className="font-black mt-1">After Start Match</p>
                </div>
                <div className="rounded-2xl bg-[#1E1E1E] p-4 ring-1 ring-[#2F3338]">
                  <p className={`text-sm ${setupMuted}`}>Wickets</p>
                  <p className="font-black mt-1">Auto from team size + LMS</p>
                </div>
              </div>
              <div className="mt-6 rounded-3xl bg-[#181818] text-white p-4">
                <h3 className="text-lg font-black flex items-center gap-2">
                  <Settings2 size={19} /> Match Rules
                </h3>
                <div className="mt-3 grid sm:grid-cols-2 gap-3">
                  <RuleCheck
                    checked={config.rules.lastManStanding}
                    onChange={(v) =>
                      setConfig({
                        ...config,
                        rules: { ...config.rules, lastManStanding: v },
                      })
                    }
                    title="Last man standing"
                    desc="On by default."
                  />
                  <RuleCheck
                    checked={config.rules.lbw}
                    onChange={(v) =>
                      setConfig({
                        ...config,
                        rules: { ...config.rules, lbw: v },
                      })
                    }
                    title="LBW allowed"
                    desc="Leg byes become available."
                  />
                  <RuleCheck
                    checked={config.rules.byesAllowed}
                    onChange={(v) =>
                      setConfig({
                        ...config,
                        rules: { ...config.rules, byesAllowed: v },
                      })
                    }
                    title="Byes allowed"
                    desc="Off by default."
                  />
                  <div className="rounded-2xl bg-[#242424] p-4 ring-1 ring-[#2F3338]">
                    <RuleCheck
                      checked={config.rules.babyOversAllowed}
                      onChange={(v) =>
                        setConfig({
                          ...config,
                          rules: { ...config.rules, babyOversAllowed: v },
                        })
                      }
                      title="Baby overs allowed"
                      desc="On by default."
                    />
                    {config.rules.babyOversAllowed && (
                      <div className="mt-3 space-y-3">
                        <RuleCheck
                          checked={config.rules.babyOversLimited}
                          onChange={(v) =>
                            setConfig({
                              ...config,
                              rules: { ...config.rules, babyOversLimited: v },
                            })
                          }
                          title="Limit baby over calls"
                          desc="Use this when only a fixed number of baby overs are allowed in the full match."
                        />
                        {config.rules.babyOversLimited && (
                          <div>
                            <p className="text-sm text-[#A3A3A3] mb-2">Baby over calls allowed in match</p>
                            <div className="grid grid-cols-5 gap-2">
                              {[1, 2, 3, 4, 5].map((n) => (
                                <button
                                  key={n}
                                  onClick={() =>
                                    setConfig({
                                      ...config,
                                      rules: { ...config.rules, babyOversLimit: n },
                                    })
                                  }
                                  className={`rounded-2xl px-3 py-3 text-sm font-black ${Number(config.rules.babyOversLimit || 0) === n ? "bg-[#E91E63] text-white" : "bg-[#1E1E1E] text-[#F5F5F5]"}`}
                                >
                                  {n}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="mt-6 rounded-3xl bg-[#1E1E1E] p-4 ring-1 ring-[#2F3338]">
                <h3 className="text-lg font-black flex items-center gap-2">
                  <UserPlus size={19} /> Add Players
                </h3>
                <textarea
                  rows={2}
                  className="mt-3 w-full rounded-2xl border border-[#2F3338] p-3"
                  placeholder="Example: Aman, Rohan, Dev"
                  value={newPlayer}
                  onChange={(e) => setNewPlayer(e.target.value)}
                />
                <button
                  onClick={addBulkPlayers}
                  className="mt-2 rounded-2xl bg-[#00C2A8] text-[#06110F] px-4 py-3 font-black"
                >
                  Add all
                </button>
              </div>
            </section>
            <section className="space-y-5">
              <div className="grid gap-5">
                <TeamDrop
                  name={config.teamAName}
                  setName={(v) => setConfig({ ...config, teamAName: v })}
                  subtitle="Toss decision after Start Match"
                  players={playerLists.a}
                  teamKey="a"
                  onMove={movePlayer}
                  selectedPlayerId={selectedSetupPlayerId}
                  selectedPlayerFrom={selectedSetupPlayerFrom}
                  onSelectPlayer={(id) => setSelectedSetupPlayerId((old) => old === id ? null : id)}
                  teamAName={config.teamAName || "Team A"}
                  teamBName={config.teamBName || "Team B"}
                />
                <TeamDrop
                  name={config.teamBName}
                  setName={(v) => setConfig({ ...config, teamBName: v })}
                  subtitle="Toss decision after Start Match"
                  players={playerLists.b}
                  teamKey="b"
                  onMove={movePlayer}
                  selectedPlayerId={selectedSetupPlayerId}
                  selectedPlayerFrom={selectedSetupPlayerFrom}
                  onSelectPlayer={(id) => setSelectedSetupPlayerId((old) => old === id ? null : id)}
                  teamAName={config.teamAName || "Team A"}
                  teamBName={config.teamBName || "Team B"}
                />
                <section
                  onClick={() => {
                    if (selectedSetupPlayerId && selectedSetupPlayerFrom !== "pool") {
                      movePlayer(selectedSetupPlayerId, "pool");
                    }
                  }}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const id = e.dataTransfer.getData("playerId");
                    if (id) movePlayer(id, "pool");
                  }}
                  className="rounded-[2rem] bg-[#242424] ring-1 ring-[#2F3338] p-6 min-h-[22rem]"
                >
                  <h3 className="font-black text-xl flex items-center gap-2">
                    <Users /> Player Pool
                  </h3>
                  <p className="mt-2 text-sm text-[#A3A3A3] font-bold">
                    {selectedSetupPlayerName ? `Selected: ${selectedSetupPlayerName}. Tap a team/pool card to move.` : "Phone mode: tap a player, then tap Team A / Team B / Pool."}
                  </p>
                  <div className="mt-5 grid grid-cols-1 gap-4">
                    {playerLists.pool.map((p) => (
                      <PlayerCard
                        key={p.id}
                        player={p}
                        from="pool"
                        onMove={movePlayer}
                        onSelectPlayer={(id) => setSelectedSetupPlayerId((old) => old === id ? null : id)}
                        selected={selectedSetupPlayerId === p.id}
                        teamAName={config.teamAName || "Team A"}
                        teamBName={config.teamBName || "Team B"}
                      />
                    ))}
                  </div>
                </section>
              </div>
              <div className={setupPanel}>
                <div className="flex flex-wrap gap-3 justify-between items-center">
                  <div>
                    <h2 className="text-2xl font-black flex items-center gap-2">
                      <ShieldCheck /> Ready?
                    </h2>
                    {!canStart && (
                      <p className="mt-2 text-amber-500 font-bold">
                        Add at least two players to each team.
                      </p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={startMatch}
                      disabled={!canStart}
                      className="rounded-2xl bg-[#00C2A8] text-[#06110F] px-6 py-4 font-black disabled:opacity-40 flex items-center gap-2"
                    >
                      <Play size={18} /> Start Match
                    </button>
                    <button
                      onClick={() =>
                        setPlayerLists((l) => ({ ...l, pool: [] }))
                      }
                      className="rounded-2xl bg-[#242424] px-4 py-4 font-bold flex items-center gap-2"
                    >
                      <Trash2 size={18} /> Clear pool
                    </button>
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    );

  if (screen === "inningsSetup" && match && currentInnings) {
    const inningsBattingTeam = match.teams[currentInnings.battingTeam];
    const inningsBowlingTeam = match.teams[currentInnings.bowlingTeam];
    const canStartSelectedInnings = Boolean(
      inningsSetupForm.striker &&
        inningsSetupForm.nonStriker &&
        inningsSetupForm.striker !== inningsSetupForm.nonStriker &&
        inningsSetupForm.bowler,
    );
    return (
      <div className={setupRoot}>
        <div className="max-w-5xl mx-auto">
          <div className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm bg-[#00C2A8]/15 text-[#00E0C4] ring-1 ring-[#00C2A8]/30">
            <Trophy size={16} /> Innings {match.currentInningsIndex + 1} setup ·{" "}
            {APP_VERSION}
          </div>
          <section className={`${setupPanel} mt-6`}>
            <h1 className="text-3xl md:text-5xl font-black tracking-tight">
              Choose openers and bowler
            </h1>
            <p className={`mt-3 ${setupMuted}`}>
              Batting: <b>{inningsBattingTeam.name}</b> · Bowling:{" "}
              <b>{inningsBowlingTeam.name}</b>
            </p>

            <div className="mt-6 grid lg:grid-cols-3 gap-5">
              <div>
                <h2 className="font-black text-lg">Striker</h2>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {inningsBattingTeam.players.map((p) => (
                    <button
                      key={p.id}
                      onClick={() =>
                        setInningsSetupForm((f) =>
                          f.nonStriker === p.name
                            ? { ...f, striker: p.name, nonStriker: f.striker }
                            : { ...f, striker: p.name },
                        )
                      }
                      className={`rounded-2xl px-3 py-3 text-sm font-black ${inningsSetupForm.striker === p.name ? "bg-[#00C2A8] text-[#06110F]" : "bg-[#242424] text-[#F5F5F5]"}`}
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h2 className="font-black text-lg">Non-striker</h2>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {inningsBattingTeam.players.map((p) => (
                    <button
                      key={p.id}
                      onClick={() =>
                        setInningsSetupForm((f) =>
                          f.striker === p.name
                            ? { ...f, striker: f.nonStriker, nonStriker: p.name }
                            : { ...f, nonStriker: p.name },
                        )
                      }
                      className={`rounded-2xl px-3 py-3 text-sm font-black ${inningsSetupForm.nonStriker === p.name ? "bg-[#00C2A8] text-[#06110F]" : "bg-[#242424] text-[#F5F5F5]"}`}
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h2 className="font-black text-lg">Opening bowler</h2>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {inningsBowlingTeam.players.map((p) => (
                    <button
                      key={p.id}
                      onClick={() =>
                        setInningsSetupForm((f) => ({ ...f, bowler: p.name }))
                      }
                      className={`rounded-2xl px-3 py-3 text-sm font-black ${inningsSetupForm.bowler === p.name ? "bg-[#2D9CDB] text-white" : "bg-[#242424] text-[#F5F5F5]"}`}
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                onClick={startInningsWithSelectedPlayers}
                disabled={!canStartSelectedInnings}
                className="rounded-2xl bg-[#00C2A8] text-[#06110F] px-6 py-4 font-black flex items-center gap-2 disabled:opacity-35"
              >
                <Play size={18} /> Start innings
              </button>
              <button
                onClick={backFromInningsSetup}
                className="rounded-2xl bg-[#242424] px-6 py-4 font-bold"
              >
                Back
              </button>
            </div>
          </section>
        </div>
      </div>
    );
  }

  if (screen === "toss")
    return (
      <div className={setupRoot}>
        <div className="max-w-5xl mx-auto">
          <div className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm bg-[#00C2A8]/15 text-[#00E0C4] ring-1 ring-[#00C2A8]/30">
            <Trophy size={16} /> Toss / first innings decision · {APP_VERSION}
          </div>
          <div className="mt-6 grid lg:grid-cols-[1fr_.8fr] gap-5">
            <section className={setupPanel}>
              <h1 className="text-3xl md:text-5xl font-black tracking-tight">
                Who is doing what first?
              </h1>
              <p className={`mt-3 ${setupMuted}`}>
                Ask the scorer after the real toss. Choose who is batting first.
              </p>
              <div className="mt-6 grid md:grid-cols-2 gap-3">
                {[
                  ["a", config.teamAName || "Team A"],
                  ["b", config.teamBName || "Team B"],
                ].map(([id, name]) => (
                  <button
                    key={id}
                    onClick={() => setConfig({ ...config, battingFirst: id })}
                    className={`rounded-3xl p-5 text-left font-black ring-1 ${config.battingFirst === id ? "bg-[#00C2A8] text-[#06110F]" : "bg-[#1E1E1E]"}`}
                  >
                    <span className="block text-2xl">{name}</span>
                    <span className="text-sm opacity-75">Bat first</span>
                  </button>
                ))}
              </div>
              <div className="mt-6 flex gap-3">
                <button
                  onClick={confirmTossAndStartMatch}
                  className="rounded-2xl bg-[#00C2A8] text-[#06110F] px-6 py-4 font-black flex items-center gap-2"
                >
                  <Play size={18} /> Start scoring
                </button>
                <button
                  onClick={() => setScreen("setup")}
                  className="rounded-2xl bg-[#242424] px-6 py-4 font-bold"
                >
                  Back
                </button>
              </div>
            </section>
            <aside className={setupPanel}>
              <h2 className="text-2xl font-black">Preview</h2>
              <p className="mt-4">
                Batting first:{" "}
                <b>
                  {config.battingFirst === "a"
                    ? config.teamAName
                    : config.teamBName}
                </b>
              </p>
              <p>
                Bowling first:{" "}
                <b>
                  {config.battingFirst === "a"
                    ? config.teamBName
                    : config.teamAName}
                </b>
              </p>
              <p>
                Format:{" "}
                <b>
                  {formatLabel(config.format, config.overs)}
                </b>
              </p>
            </aside>
          </div>
        </div>
      </div>
    );

  return (
    <div
      className="rcc-dark min-h-screen min-w-[760px] bg-[#121212] text-[#F5F5F5] p-4 md:p-8"
    >
      <style>{`
        html, body, #root {
          background: #121212 !important;
          color: #F5F5F5;
          min-height: 100%;
          min-width: 760px;
          margin: 0;
          overflow-x: auto;
          touch-action: pan-x pan-y pinch-zoom;
        }
        * {
          box-sizing: border-box;
        }
        .rcc-dark { background:#121212; color:#F5F5F5; }
        .rcc-dark .bg-[#1E1E1E],
        .rcc-dark .bg-[#1E1E1E],
        .rcc-dark .bg-[#242424] { background-color:#1E1E1E !important; }
        .rcc-dark .bg-[#181818] { background-color:#121212 !important; }
        .rcc-dark .bg-[#181818]\/70,
        .rcc-dark .bg-[#181818]\/80 { background-color:#181818 !important; }
        .rcc-dark .text-[#F5F5F5],
        .rcc-dark .text-[#F5F5F5],
        .rcc-dark .text-slate-800,
        .rcc-dark .text-[#D4D4D4],
        .rcc-dark .text-[#B5B5B5] { color:#F5F5F5 !important; }
        .rcc-dark .text-[#A3A3A3],
        .rcc-dark .text-[#8F8F8F],
        .rcc-dark .text-[#B5B5B5] { color:#A3A3A3 !important; }
        .rcc-dark .ring-[#2F3338],
        .rcc-dark .ring-white\/15,
        .rcc-dark .ring-white\/10 { --tw-ring-color:#2F3338 !important; }
        .rcc-dark .border-[#2F3338],
        .rcc-dark .border-white\/10 { border-color:#2F3338 !important; }
        .rcc-dark input,
        .rcc-dark textarea,
        .rcc-dark select { background:#181818 !important; color:#F5F5F5 !important; border-color:#2F3338 !important; }
      `}</style>
      <div className="max-w-7xl mx-auto">
        <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-5">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="rounded-full bg-[#181818] text-[#F5F5F5] px-3 py-1 font-semibold">
                {match.name}
              </span>
              <span className="rounded-full bg-[#00C2A8]/15 text-[#00E0C4] px-3 py-1 font-semibold">
                {match.version}
              </span>
              <span className="rounded-full bg-[#00C2A8]/15 text-[#00E0C4] px-3 py-1 font-semibold">
                Innings {match.currentInningsIndex + 1}/{maxInnings}
              </span>
              <span className="rounded-full bg-[#2D9CDB]/15 text-[#7DD3FC] px-3 py-1 font-semibold">
                Stats bucket: {getMatchSizeLabel(getMatchSizeBucket(match))}
              </span>
              {syncStatus && (
                <span className="rounded-full bg-[#242424] text-[#B5B5B5] px-3 py-1 font-semibold">
                  {syncStatus}
                </span>
              )}
              {isCurrentPowerplay && (
                <span className="rounded-full bg-[#2D9CDB]/20 text-[#7DD3FC] px-3 py-1 font-black">
                  {powerplayLabel(match, currentInnings)}
                </span>
              )}
              {currentInnings.declared && (
                <span className="rounded-full bg-[#F97316]/15 text-[#FDBA74] px-3 py-1 font-semibold">
                  Declared
                </span>
              )}
              {match.followOnEnforced && (
                <span className="rounded-full bg-[#8B5CF6]/15 text-[#C4B5FD] px-3 py-1 font-semibold">
                  Follow-on
                </span>
              )}
              {publicMode && (
                <span className="rounded-full bg-[#38BDF8]/15 text-[#7DD3FC] px-3 py-1 font-semibold">
                  Read-only
                </span>
              )}
            </div>
            <h1 className="mt-3 text-3xl md:text-5xl font-black tracking-tight">
              {battingTeam.name} vs {bowlingTeam.name}
            </h1>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setPublicMode(!publicMode)}
              className="rounded-2xl bg-[#1E1E1E] px-4 py-3 font-bold ring-1 ring-[#2F3338] flex items-center gap-2"
            >
              {publicMode ? <Lock size={17} /> : <Eye size={17} />}{" "}
              {publicMode ? "Scorer" : "Public"}
            </button>
            <button
              disabled={publicMode}
              onClick={() => syncMatchToSupabase(match, { includeStats: match?.status === "completed" })}
              className="rounded-2xl bg-[#00C2A8] text-[#06110F] px-4 py-3 font-black ring-1 ring-[#00C2A8]/40 disabled:opacity-40"
            >
              Sync DB
            </button>

          </div>
        </header>
        {extraFielderWarning && (
          <div className="mb-5 rounded-[2rem] bg-[#C1121F]/15 p-5 text-[#FF7A83] ring-1 ring-[#C1121F]/30">
            <p className="font-black">{extraFielderWarning}</p>
          </div>
        )}
        {matchOver && (
          <div className="mb-5 rounded-[2rem] bg-[#00C2A8]/15 p-5 ring-1 ring-[#00C2A8]/30 text-[#B9FFF3]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-black flex items-center gap-2">
                  <Flag /> Result
                </h2>
                <p className="mt-1 text-lg font-bold">{resultText}</p>
              </div>
              <button
                disabled={!history.length || publicMode}
                onClick={undo}
                className="rounded-2xl bg-[#242424] px-4 py-3 font-black text-[#F5F5F5] flex items-center gap-2 disabled:opacity-40"
              >
                <RotateCcw size={17} /> Undo last ball
              </button>
            </div>
          </div>
        )}
        <main className="grid xl:grid-cols-[1fr_420px] gap-5">
          <section className="space-y-5">
            <div className="sticky top-0 z-30 rounded-[2rem] bg-gradient-to-br from-[#1F2A2A] via-[#182021] to-[#141414] p-6 md:p-8 shadow-2xl ring-1 ring-[#00C2A8]/25 backdrop-blur">
              <div className="grid md:grid-cols-[1fr_auto] gap-5 items-center">
                <div>
                  <p className="text-[#A3A3A3] font-semibold">Batting now</p>
                  <div className="mt-2 flex flex-wrap items-end gap-3">
                    <h2 className="text-7xl md:text-9xl font-black tracking-tighter">
                      {currentInnings.runs}/{currentInnings.wickets}
                    </h2>
                    <div className="pb-2">
                      <p className="text-2xl font-black">
                        {inningsOversText(currentInnings)} overs
                      </p>
                      <p className="text-[#A3A3A3]">
                        CRR {rr(currentInnings.runs, currentInnings.balls)}
                      </p>
                    </div>
                  </div>
                  {isCurrentPowerplay && (
                    <div className="mt-3 inline-flex items-center gap-2 rounded-2xl bg-[#2D9CDB]/20 px-4 py-2 text-[#7DD3FC] ring-1 ring-[#2D9CDB]/40">
                      <Zap size={18} />
                      <span className="font-black">{powerplayLabel(match, currentInnings)}</span>
                    </div>
                  )}
                  {target && !matchOver && !inningsOver && (
                    <p className="mt-3 text-xl font-black text-[#FFE082]">
                      Target: {target} · Need{" "}
                      {Math.max(target - currentInnings.runs, 0)} from{" "}
                      {Number.isFinite(ballsLeft) ? ballsLeft : "∞"} balls · RRR{" "}
                      {requiredRR(target, currentInnings.runs, ballsLeft)}
                    </p>
                  )}
                </div>
                <div className="rounded-3xl bg-[#242424] text-[#F5F5F5] p-6 ring-1 ring-[#2F3338]">
                  <p className="text-[#8F8F8F] text-sm">Extras</p>
                  <p className="text-xl font-black mt-1">
                    {currentInnings.extras.wd +
                      currentInnings.extras.nb +
                      currentInnings.extras.b +
                      currentInnings.extras.lb}
                  </p>
                  <p className="text-[#8F8F8F] text-sm">
                    Wd {currentInnings.extras.wd}, Nb {currentInnings.extras.nb}
                    , B {currentInnings.extras.b}, Lb {currentInnings.extras.lb}
                  </p>
                </div>
              </div>
            </div>
            <div className="rounded-[2rem] bg-[#1E1E1E]/95 p-6 shadow-2xl ring-1 ring-[#2F3338]">
              <div className="flex gap-2 overflow-x-auto pb-1">
                {[
                  ["score", "Scoring"],
                  ["stats", "Score Card"],
                  ["timeline", "Ball Timeline"],
                  ["summary", "Match Summary"],
                ].map(([key, label]) => (
                  <button
                    key={key}
                    onClick={() => setTab(key)}
                    className={`rounded-2xl px-4 py-3 font-bold whitespace-nowrap ${tab === key ? "bg-[#181818] text-[#F5F5F5]" : "bg-[#242424] text-[#A3A3A3]"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {tab === "score" && (
                <div className="mt-5 grid lg:grid-cols-[1fr_280px] gap-5">
                  <div>
                    <div className="grid sm:grid-cols-3 gap-3 mb-4">
                      {[
                        activeBatterCard(currentInnings.striker, "Striker"),
                        activeBatterCard(
                          currentInnings.nonStriker,
                          isLastManNow ? "Last man" : "Non-striker",
                        ),
                        {
                          name: currentInnings.bowler || "Choose bowler",
                          label: "Bowler",
                          line: currentInnings.bowler
                            ? "Current over"
                            : "Over not started",
                        },
                      ].map((card) => (
                        <div
                          key={card.label}
                          className="rounded-3xl bg-[#1E1E1E] p-4 ring-1 ring-[#2F3338]"
                        >
                          <p className="text-xs font-bold uppercase text-[#A3A3A3]">
                            {card.label}
                          </p>
                          <p className="mt-1 text-2xl font-black">
                            {card.name}
                          </p>
                          <p className="text-sm font-semibold text-[#A3A3A3]">
                            {card.line}
                          </p>
                        </div>
                      ))}
                    </div>
                    <div className="mb-4 rounded-3xl bg-gradient-to-r from-[#142623] via-[#1E1E1E] to-[#231B12] p-5 ring-1 ring-[#00C2A8]/25 shadow-lg">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-black uppercase tracking-[0.18em] text-[#00E0C4]">Current partnership</p>
                          <p className="mt-1 text-3xl font-black text-[#F5F5F5]">
                            {Number(currentInnings.partnershipRuns || 0)} runs
                            <span className="text-xl text-[#A3A3A3]"> ({Number(currentInnings.partnershipBalls || 0)} balls)</span>
                          </p>
                        </div>
                        <div className="rounded-2xl bg-[#181818] px-4 py-3 text-right ring-1 ring-[#2F3338]">
                          <p className="text-sm font-bold text-[#A3A3A3]">Pair</p>
                          <p className="text-lg font-black text-[#FFE082]">
                            {[currentInnings.striker, currentInnings.nonStriker].filter(Boolean).join(" & ") || "—"}
                          </p>
                        </div>
                      </div>
                    </div>
                    {needsBatters && !publicMode && !inningsOver && !matchOver && (
                      <button
                        onClick={() => {
                          snapshot();
                          openInningsSetup(match);
                        }}
                        className="mb-4 rounded-2xl bg-[#00C2A8] px-4 py-3 font-black text-[#06110F]"
                      >
                        Choose batting openers
                      </button>
                    )}
                    {!needsBatters && !currentInnings.bowler && !inningsOver && !matchOver && (
                      <div className="mb-4 rounded-3xl bg-amber-50 p-4 text-amber-900 ring-1 ring-amber-100">
                        <p className="font-black">
                          Choose bowler for this over
                        </p>
                        {canCallBattingPowerplay && (
                          <button
                            disabled={publicMode}
                            onClick={callBattingPowerplay}
                            className="mt-3 w-full rounded-2xl bg-[#2D9CDB] text-white px-4 py-3 font-black flex items-center justify-center gap-2"
                          >
                            <Zap size={17} /> Call Power Surge before choosing bowler
                          </button>
                        )}
                        {currentInnings.currentOverIsBattingPowerplay && (
                          <p className="mt-3 rounded-2xl bg-[#2D9CDB]/15 p-3 text-[#7DD3FC] font-black ring-1 ring-[#2D9CDB]/30">
                            Power Surge called for this over. Fielding captain may now choose/change the bowler.
                          </p>
                        )}
                        <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {bowlingTeam.players.map((p) => (
                            <button
                              key={p.id}
                              disabled={
                                publicMode ||
                                currentInnings.lastCompletedOverBowler ===
                                  p.name
                              }
                              onClick={() => chooseNextBowler(p.name)}
                              className="rounded-2xl bg-[#181818] px-3 py-3 text-sm font-black text-white disabled:opacity-35"
                            >
                              {p.name}
                              {currentInnings.lastCompletedOverBowler === p.name
                                ? " (not allowed)"
                                : ""}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    {currentInnings.milestones?.length > 0 && (
                      <div className="mb-4 rounded-2xl bg-[#2F2410] p-4 text-[#FFE082] ring-1 ring-[#FFB020]/30">
                        <p className="font-black">Milestones</p>
                        <div className="mt-2 space-y-1 text-sm font-bold">
                          {currentInnings.milestones.slice(0, 3).map((m) => (
                            <p key={m.id}>{m.text} <span className="text-[#A3A3A3]">· {m.at}</span></p>
                          ))}
                        </div>
                      </div>
                    )}
                    {currentInnings.currentOverIsBaby && !babyDecisionPending && !inningsOver && !matchOver && (
                      <div className="mb-4 rounded-3xl bg-[#E91E63]/15 p-4 text-[#FFB3D1] font-semibold ring-1 ring-[#E91E63]/40 shadow-lg">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="text-lg font-black">👶 Baby over is active</p>
                            <p className="text-sm text-[#FFD1E3]">
                              {currentInnings.currentOverBalls}/3 legal balls bowled. Baby over has been called.
                            </p>
                          </div>
                          <span className="rounded-2xl bg-[#E91E63] px-4 py-2 text-sm font-black text-white">
                            Active
                          </span>
                        </div>
                      </div>
                    )}
                    {babyDecisionPending && (
                      <div className="mb-4 rounded-2xl bg-[#2A1520] p-4 text-[#FFB3D1] font-semibold ring-1 ring-[#E91E63]/30">
                        <p>Baby over has reached 3 legal balls.</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            disabled={publicMode}
                            onClick={endBabyOver}
                            className="rounded-2xl bg-[#E91E63] text-white px-4 py-3 font-black"
                          >
                            Change bowler for remaining 3 balls
                          </button>
                          <button
                            disabled={publicMode}
                            onClick={makeBabyOverFull}
                            className="rounded-2xl bg-[#181818] text-[#F5F5F5] px-4 py-3 font-black"
                          >
                            Give full over to same bowler
                          </button>
                        </div>
                      </div>
                    )}
                    {inningsOver && !matchOver && (
                      <div className="mb-4 rounded-2xl bg-amber-50 p-4 text-amber-900 font-semibold ring-1 ring-amber-100">
                        <p>
                          {currentInnings.declared
                            ? "Innings declared."
                            : "Innings complete."}
                        </p>
                        {followOnAvailable && hasNextInnings && (
                          <p className="mt-2 rounded-2xl bg-[#7C3AED]/15 p-3 text-[#E9D5FF] ring-1 ring-[#7C3AED]/30">
                            Follow-on available. {currentInnings.battingTeam === "a" ? match.teams.a.name : match.teams.b.name} trails by {followOnLead} runs; threshold is {followOnThresholdRuns} runs ({match.followOnThresholdPct || 50}%). Enforce follow-on?
                          </p>
                        )}
                        <div className="mt-3 flex flex-wrap gap-2">
                          {followOnAvailable && hasNextInnings && (
                            <button
                              disabled={publicMode}
                              onClick={() =>
                                startNextInnings({ followOn: true })
                              }
                              className="rounded-2xl bg-[#7C3AED] text-white px-4 py-3 font-black"
                            >
                              Enforce follow-on
                            </button>
                          )}
                          {hasNextInnings && (
                            <button
                              disabled={publicMode}
                              onClick={() => startNextInnings()}
                              className="rounded-2xl bg-emerald-600 text-white px-4 py-3 font-black"
                            >
                              Start next innings
                            </button>
                          )}
                          {canOfferSuperOver && (
                            <button
                              disabled={publicMode}
                              onClick={startSuperOver}
                              className="rounded-2xl bg-[#2D9CDB] text-white px-4 py-3 font-black"
                            >
                              Play Super Over
                            </button>
                          )}
                          <button
                            disabled={publicMode}
                            onClick={endMatch}
                            className="rounded-2xl bg-[#181818] text-[#F5F5F5] px-4 py-3 font-black"
                          >
                            End match
                          </button>
                        </div>
                      </div>
                    )}
                    <div className="grid grid-cols-4 md:grid-cols-8 gap-3">
                      {[0, 1, 2, 3, 4, 6].map((r) => (
                        <button
                          key={r}
                          disabled={scoringDisabled}
                          onClick={() => applyScore("run", r)}
                          className={`aspect-square rounded-3xl text-white text-3xl font-black shadow disabled:opacity-35 ${r === 6 ? "bg-[#1D4ED8]" : r === 4 ? "bg-[#38BDF8]" : "bg-[#181818]"}`}
                        >
                          {r === 0 ? "•" : r}
                        </button>
                      ))}
                      <button
                        disabled={scoringDisabled}
                        onClick={openWicketPanel}
                        className="aspect-square rounded-[2rem] bg-[#C1121F] text-white text-4xl font-black shadow-lg active:scale-95 transition"
                      >
                        W
                      </button>
                      <button
                        disabled={scoringDisabled}
                        onClick={() => applyScore("wd", 0)}
                        className="aspect-square rounded-3xl bg-[#2D9CDB] text-white text-2xl font-black"
                      >
                        Wd
                      </button>
                    </div>
                    {wicketPanelOpen && (
                      <div className="mt-4 rounded-3xl bg-[#2A1719] p-4 ring-1 ring-[#C1121F]/30">
                        <h3 className="font-black mb-3 text-[#FFB4BA]">
                          Wicket details
                        </h3>
                        <div className="space-y-4">
                          <div>
                            <p className="text-sm font-black text-[#FFB4BA]">Wicket type</p>
                            <div className="mt-2 grid grid-cols-2 md:grid-cols-3 gap-2">
                              {wicketTypes
                                .filter((w) => !w.requiresLbw || match.rules.lbw)
                                .map((w) => (
                                  <button
                                    key={w.key}
                                    onClick={() => {
                                      setWicketType(w.key);
                                      setWicketFielder("");
                                    }}
                                    className={`rounded-2xl px-3 py-3 text-sm font-black ${wicketType === w.key ? "bg-[#C1121F] text-white" : "bg-[#1E1E1E] text-[#FFB4BA] ring-1 ring-[#C1121F]/30"}`}
                                  >
                                    {w.label}
                                  </button>
                                ))}
                            </div>
                          </div>
                          {getWicketMeta(wicketType).needsFielder && !runOutWinsChase && (
                            <div>
                              <p className="text-sm font-black text-[#FFB4BA]">Fielder</p>
                              <div className="mt-2 grid grid-cols-2 md:grid-cols-3 gap-2">
                                {bowlingTeam.players
                                  .filter(
                                    (p) =>
                                      wicketType !== "caught" ||
                                      p.name !== currentInnings.bowler,
                                  )
                                  .map((p) => (
                                    <button
                                      key={p.id}
                                      onClick={() => setWicketFielder(p.name)}
                                      className={`rounded-2xl px-3 py-3 text-sm font-black ${wicketFielder === p.name ? "bg-[#C1121F] text-white" : "bg-[#1E1E1E] text-[#FFB4BA] ring-1 ring-[#C1121F]/30"}`}
                                    >
                                      {p.name}
                                    </button>
                                  ))}
                              </div>
                            </div>
                          )}
                        </div>
                        {wicketType === "run_out" && !runOutWinsChase && (
                          <div className="mt-4 rounded-2xl bg-[#1E1E1E] p-3 ring-1 ring-[#C1121F]/30">
                            <p className="text-sm font-black text-[#FFB4BA]">
                              Who is out?
                            </p>
                            <div className="mt-2 grid grid-cols-2 gap-2">
                              <button
                                onClick={() => setWicketOutBatter("striker")}
                                className={`rounded-2xl px-3 py-3 text-sm font-black ${wicketOutBatter === "striker" ? "bg-[#C1121F] text-white" : "bg-rose-100 text-[#FFB4BA]"}`}
                              >
                                Striker: {currentInnings.striker}
                              </button>
                              {!isLastManNow && (
                                <button
                                  onClick={() =>
                                    setWicketOutBatter("nonStriker")
                                  }
                                  className={`rounded-2xl px-3 py-3 text-sm font-black ${wicketOutBatter === "nonStriker" ? "bg-[#C1121F] text-white" : "bg-rose-100 text-[#FFB4BA]"}`}
                                >
                                  Non-striker: {currentInnings.nonStriker}
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                        {wicketNeedsNextBatter() && !runOutWinsChase && (
                          <div className="mt-4 rounded-2xl bg-[#1E1E1E] p-3 ring-1 ring-[#C1121F]/30">
                            <p className="text-sm font-black text-[#FFB4BA]">
                              Next batter
                            </p>
                            <div className="mt-2 grid grid-cols-2 sm:grid-cols-3 gap-2">
                              {getBenchBatters().map((p) => (
                                <button
                                  key={p.id}
                                  onClick={() => setWicketNextBatter(p.name)}
                                  className={`rounded-2xl px-3 py-3 text-sm font-black ${wicketNextBatter === p.name ? "bg-[#00C2A8] text-[#F5F5F5]" : "bg-[#242424] text-[#F5F5F5]"}`}
                                >
                                  {p.name}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                        {wicketType === "run_out" && (
                          <div className="mt-4 rounded-2xl bg-[#1E1E1E] p-3 ring-1 ring-[#C1121F]/30">
                            <div className="grid grid-cols-2 gap-3">
                              <label className="text-sm font-black text-[#FFB4BA]">
                                Delivery
                                <select
                                  value={runOutDelivery}
                                  onChange={(event) => setRunOutDelivery(event.target.value)}
                                  className="mt-2 w-full rounded-2xl bg-[#242424] px-3 py-3 text-[#F5F5F5]"
                                >
                                  {runOutDeliveries
                                    .filter(({ rule }) => !rule || match.rules[rule])
                                    .map(({ type, label }) => (
                                      <option key={type} value={type}>{label}</option>
                                    ))}
                                </select>
                              </label>
                              <label className="text-sm font-black text-[#FFB4BA]">
                                Completed runs
                                <input
                                  type="number"
                                  inputMode="numeric"
                                  min="0"
                                  step="1"
                                  value={runOutRuns}
                                  onChange={(event) => setRunOutRuns(event.target.value)}
                                  className="mt-2 w-full rounded-2xl bg-[#242424] px-3 py-3 text-[#F5F5F5]"
                                />
                              </label>
                            </div>
                            {(runOutDelivery === "wd" || runOutDelivery.startsWith("nb")) && (
                              <p className="mt-2 text-xs text-[#B5B5B5]">
                                The one-run penalty is added automatically.
                              </p>
                            )}
                            {!isLastManNow && !runOutWinsChase && (
                              <label className="mt-3 flex items-center gap-2 text-sm text-[#F5F5F5]">
                                <input
                                  type="checkbox"
                                  checked={runOutCrossed}
                                  onChange={(event) => setRunOutCrossed(event.target.checked)}
                                  className="h-4 w-4 accent-[#C1121F]"
                                />
                                Batters crossed on the unfinished run
                              </label>
                            )}
                            {runOutWinsChase && (
                              <p className="mt-2 text-sm text-[#F5F5F5]">
                                The chase ends when the target is reached. Only the winning runs count.
                              </p>
                            )}
                          </div>
                        )}
                        <div className="mt-3 flex gap-2">
                          <button
                            onClick={submitWicket}
                            disabled={scoringDisabled}
                            className="rounded-2xl bg-[#C1121F] text-white px-4 py-3 font-black disabled:opacity-35"
                          >
                            {runOutWinsChase ? "Record winning runs" : wicketType === "run_out" ? "Add run out" : "Add wicket"}
                          </button>
                          <button
                            onClick={() => setWicketPanelOpen(false)}
                            className="rounded-2xl bg-[#1E1E1E] px-4 py-3 font-black"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                    <ScoringExtras
                      title="No ball + bat runs"
                      buttons={[0, 1, 2, 3, 4, 6]}
                      prefix="Nb"
                      disabled={scoringDisabled}
                      onClick={(r) => applyScore("nb", r)}
                    />
                    {match.rules.byesAllowed && (
                      <ScoringExtras
                        title="Byes"
                        buttons={[1, 2, 3, 4, 6]}
                        prefix="B"
                        disabled={scoringDisabled}
                        onClick={(r) => applyScore("bye", r)}
                      />
                    )}
                    {match.rules.lbw && (
                      <ScoringExtras
                        title="Leg byes"
                        buttons={[1, 2, 3, 4, 6]}
                        prefix="Lb"
                        disabled={scoringDisabled}
                        onClick={(r) => applyScore("legBye", r)}
                      />
                    )}
                    <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3">
                      <button
                        disabled={!history.length || publicMode}
                        onClick={undo}
                        className="rounded-2xl bg-[#242424] px-4 py-3 font-bold flex items-center gap-2"
                      >
                        <RotateCcw size={17} /> Undo
                      </button>
                      {canCallBabyOver && (
                        <button
                          disabled={publicMode}
                          onClick={callBabyOver}
                          className="rounded-2xl bg-[#E91E63] text-white px-4 py-3 font-black flex items-center gap-2"
                        >
                          <Baby size={17} /> Call baby over
                          {match.rules.babyOversLimited ? ` (${babyOversRemaining} left)` : ""}
                        </button>
                      )}
                      {!inningsOver && !matchOver && (
                        <button
                          disabled={publicMode}
                          onClick={declareInnings}
                          className="rounded-2xl bg-[#F97316] text-white px-4 py-3 font-black"
                        >
                          Declare innings
                        </button>
                      )}
                      {!inningsOver && !matchOver && (
                        <button
                          disabled={publicMode}
                          onClick={endMatch}
                          className="rounded-2xl bg-[#181818] text-[#F5F5F5] px-4 py-3 font-bold"
                        >
                          End match
                        </button>
                      )}
                    </div>
                  </div>
                  <aside className="rounded-3xl bg-[#1E1E1E] p-4 ring-1 ring-[#2F3338]">
                    <h3 className="font-black text-lg">This over</h3>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {currentInnings.currentOverEvents.length === 0 ? (
                        <span className="text-sm text-[#A3A3A3]">New over</span>
                      ) : (
                        currentInnings.currentOverEvents.map((e) => (
                          <span
                            key={e.id}
                            className={`inline-flex h-10 min-w-10 px-2 items-center justify-center rounded-full text-sm font-black ring-1 ${eventChipStyle(e)}`}
                          >
                            {scoreText(e)}
                          </span>
                        ))
                      )}
                    </div>
                    <div className="mt-5 space-y-3 text-sm">
                      <p>
                        <b>Striker:</b> {currentInnings.striker}
                      </p>
                      {!isLastManNow ? (
                        <p>
                          <b>Non-striker:</b> {currentInnings.nonStriker}
                        </p>
                      ) : (
                        <p>
                          <b>Non-striker:</b> Last man standing
                        </p>
                      )}
                      <p>
                        <b>Bowler:</b> {currentInnings.bowler}
                      </p>
                      <p>
                        <b>Current over:</b> {currentInnings.currentOverBalls}/
                        {currentInnings.currentOverTarget}
                      </p>
                      {isCurrentPowerplay && (
                        <p className="rounded-2xl bg-[#2D9CDB]/15 p-2 text-[#7DD3FC] font-black">
                          {powerplayLabel(match, currentInnings)}
                        </p>
                      )}
                    </div>
                  </aside>
                </div>
              )}
              {tab === "stats" && (
                <div className="mt-5 space-y-4">
                  <p className="text-sm font-bold text-[#A3A3A3]">Innings are shown in the exact order they happened. Tap any player row to view all-time Supabase stats split by 4v4, 5v5, 6v6, 7v7, 8v8, and All.</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {match.innings.map((inn, idx) => (
                      <button
                        key={inn.id}
                        onClick={() => setSelectedScorecardInningsIndex(idx)}
                        className={`rounded-2xl px-4 py-3 text-left font-black ring-1 ${safeScorecardIndex === idx ? "bg-[#00C2A8] text-[#06110F] ring-[#00C2A8]/40" : "bg-[#1E1E1E] text-[#F5F5F5] ring-[#2F3338]"}`}
                      >
                        Innings {idx + 1} · {match.teams[inn.battingTeam].name} {inn.runs}/{inn.wickets}
                      </button>
                    ))}
                  </div>
                  <div className="grid lg:grid-cols-2 gap-5">
                    <StatsTable
                      title={`${match.teams[scorecardInn.battingTeam].name} batting`}
                      type="bat"
                      data={scorecardInn.batStats}
                      battingOrder={scorecardInn.batterOrder}
                      onPlayerClick={openPlayerStats}
                    />
                    <StatsTable
                      title={`${match.teams[scorecardInn.bowlingTeam].name} bowling`}
                      type="bowl"
                      data={scorecardInn.bowlStats}
                      onPlayerClick={openPlayerStats}
                    />
                  </div>
                </div>
              )}
              {tab === "timeline" && (
                <div className="mt-5 space-y-2 max-h-[520px] overflow-auto pr-1">
                  {currentInnings.timeline.map((e) => (
                    <div
                      key={e.id}
                      className="rounded-2xl bg-[#1E1E1E] p-4 ring-1 ring-[#2F3338] flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-black">
                          {e.ball} · {scoreText(e)}
                          {e.type === "runout"
                            ? e.outBatter && ` · ${e.outBatter} out`
                            : ` by ${e.striker}`}
                        </p>
                        <p className="text-sm text-[#A3A3A3]">
                          Bowler: {e.bowler}
                          {e.wicketType
                            ? ` · ${getWicketMeta(e.wicketType).label}${e.fielder ? ` by ${e.fielder}` : ""}`
                            : ""}
                        </p>
                      </div>
                      <span
                        className={`inline-flex h-11 min-w-11 px-2 items-center justify-center rounded-full text-sm font-black ring-1 ${eventChipStyle(e)}`}
                      >
                        {scoreText(e)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              {tab === "summary" && (
                <div className="mt-5 space-y-5">
                  <div className="flex flex-wrap gap-3">
                    <button
                      onClick={shareMatchSummary}
                      className="rounded-2xl bg-[#181818] text-[#F5F5F5] px-4 py-3 font-black"
                    >
                      {copied ? "Shared / copied" : "Share match summary"}
                    </button>
                    <button
                      disabled={!history.length || publicMode}
                      onClick={undo}
                      className="rounded-2xl bg-[#242424] text-[#F5F5F5] px-4 py-3 font-black flex items-center gap-2 disabled:opacity-40"
                    >
                      <RotateCcw size={17} /> Undo last ball
                    </button>
                  </div>

                  {matchOver && (
                    <div className="rounded-3xl bg-emerald-50 p-5 ring-1 ring-[#00C2A8]/30 text-emerald-900">
                      <p className="text-sm font-bold">Result</p>
                      <h3 className="text-2xl font-black mt-1">{resultText}</h3>
                      {getAutoManOfMatch() && (
                        <div className="mt-4 rounded-2xl bg-[#1E1E1E]/70 p-4 ring-1 ring-[#00C2A8]/30">
                          <p className="text-sm font-bold">
                            Auto Man of the Match
                          </p>
                          <p className="mt-1 text-xl font-black">
                            🏆 {getAutoManOfMatch().name}
                          </p>
                          <p className="mt-1 text-sm font-semibold">
                            {playerPerformanceLine(getAutoManOfMatch())}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                  <div className="grid md:grid-cols-2 gap-4">
                    {match.innings.map((inn, idx) => (
                      <div
                        key={inn.id}
                        className="rounded-3xl bg-[#1E1E1E] p-5 ring-1 ring-[#2F3338]"
                      >
                        <p className="text-sm font-bold text-[#A3A3A3]">
                          Innings {idx + 1}
                          {inn.declared ? " · declared" : ""}
                        </p>
                        <h3 className="text-2xl font-black mt-1">
                          {match.teams[inn.battingTeam].name}
                        </h3>
                        <p className="text-4xl font-black mt-3">
                          {inn.runs}/{inn.wickets}
                        </p>
                        <p className="text-[#A3A3A3] mt-1">
                          {inningsOversText(inn)} overs · RR{" "}
                          {rr(inn.runs, inn.balls)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
          <aside className="space-y-5">
            <div className="rounded-[2rem] bg-[#181818] text-[#F5F5F5] p-5">
              <h2 className="text-xl font-black flex items-center gap-2">
                <BarChart3 /> Match Board
              </h2>
              <div className="mt-4 space-y-3">
                {["a", "b"].map((id) => (
                  <div key={id} className="rounded-3xl bg-[#242424] p-4">
                    <div className="flex justify-between">
                      <p className="font-bold">{match.teams[id].name}</p>
                      <p className="font-black">{teamTotal(match, id)}</p>
                    </div>
                    <p className="text-xs text-[#8F8F8F] mt-1">
                      C: {match.teams[id].players[0]?.name || "—"} · VC:{" "}
                      {match.teams[id].players[1]?.name || "—"}
                    </p>
                    <p className="text-xs text-[#8F8F8F]">
                      Wickets {getWicketLimitForTeam(match, id)}
                      {hasExtraWicket(match, id) ? " (extra)" : ""}
                    </p>
                  </div>
                ))}
              </div>
              <div className="mt-4 rounded-3xl bg-[#242424] p-4">
                <h3 className="font-black flex items-center gap-2"><UserPlus size={17} /> Add player mid-match</h3>
                <input
                  value={midMatchPlayer}
                  onChange={(e) => setMidMatchPlayer(e.target.value)}
                  placeholder="Player name"
                  className="mt-3 w-full rounded-2xl border border-[#2F3338] p-3 text-sm font-bold outline-none"
                />
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {["a", "b"].map((id) => (
                    <button
                      key={id}
                      onClick={() => setMidMatchTeam(id)}
                      className={`rounded-2xl px-3 py-3 text-sm font-black ${midMatchTeam === id ? "bg-[#00C2A8] text-[#06110F]" : "bg-[#1E1E1E] text-[#F5F5F5]"}`}
                    >
                      {match.teams[id].name}
                    </button>
                  ))}
                </div>
                <button
                  disabled={publicMode || !cleanName(midMatchPlayer)}
                  onClick={addPlayerDuringMatch}
                  className="mt-3 w-full rounded-2xl bg-[#00C2A8] text-[#06110F] px-4 py-3 font-black disabled:opacity-40"
                >
                  Add player
                </button>
              </div>
              <div className="mt-4 rounded-3xl bg-[#242424] p-4">
                <h3 className="font-black">Rules</h3>
                <p className="text-sm text-[#B5B5B5]">
                  Format:{" "}
                  {formatLabel(match.format, match.innings[0]?.oversLimit)}
                </p>
                <p className="text-sm text-[#B5B5B5]">
                  Powerplay: {match.format === "test" ? "N/A" : `${match.powerplayOvers || 0} compulsory${match.rules.bigBashPowerplay ? ` + ${match.rules.battingPowerplayOvers || 0} batting call(s)` : ""}`}
                </p>
                <p className="text-sm text-[#B5B5B5]">
                  Follow-on:{" "}
                  {match.format === "test"
                    ? match.followOnEnforced
                      ? "Enforced"
                      : `Not enforced · threshold ${match.followOnThresholdPct || 50}%`
                    : "N/A"}
                </p>
                <p className="text-sm text-[#B5B5B5]">
                  Baby overs: {match.rules.babyOversAllowed ? match.rules.babyOversLimited ? `On · ${getBabyOversUsed(match)}/${match.rules.babyOversLimit || 0} used` : "On · unlimited" : "Off"}
                </p>
              </div>
              <button
                onClick={clearSavedMatch}
                className="mt-4 w-full rounded-2xl bg-[#C1121F] text-white px-4 py-3 font-black"
              >
                Clear saved match
              </button>
              <button
                onClick={resetToSetup}
                className="mt-3 w-full rounded-2xl bg-[#F5F5F5] text-[#121212] px-4 py-3 font-black"
              >
                New match setup
              </button>
            </div>
          </aside>
        </main>
        <PlayerCareerModal
          name={selectedPlayerName}
          onClose={() => setSelectedPlayerName("")}
          loading={playerCareerLoading}
          error={playerCareerError}
          rows={playerCareerRows}
          filter={playerStatsFilter}
          setFilter={setPlayerStatsFilter}
          aggregate={selectedCareerAggregate}
          currentMatchStats={selectedCurrentMatchStats}
        />
      </div>
    </div>
  );
}
