import test from "node:test";
import assert from "node:assert/strict";
import {
  availableBatters,
  beforeDelivery,
  correctDelivery,
  getMatchResult,
  getTarget,
  isInningsExhausted,
  makeInnings,
  recordDelivery,
  runOutDeliveries,
  scoringDeliveries,
  scoreText,
  isLastManStandingInInnings,
} from "../src/scoring.js";
import { matchReport } from "../src/recap.js";
import {
  saveCurrent,
  loadCurrent,
  readArchive,
  archiveCurrent,
  restoreArchived,
  clearCurrent,
} from "../src/matchStorage.js";

function game({ overs = 1, size = 4, lms = true } = {}) {
  const team = (name, letters) => ({
    name,
    players: letters
      .slice(0, size)
      .split("")
      .map((name) => ({ name, id: name })),
  });
  const teams = { a: team("Royals", "ABCD"), b: team("Stars", "EFGH") };
  const match = {
    id: "fixture",
    format: "limited",
    battingFirst: "a",
    status: "live",
    rules: { lastManStanding: lms },
    teams,
    innings: [],
  };
  next(match, "a", overs);
  return match;
}
function next(m, battingTeam, oversLimit = 1) {
  const bowlingTeam = battingTeam === "a" ? "b" : "a";
  const inn = makeInnings({
    battingTeam,
    bowlingTeam,
    teams: m.teams,
    oversLimit,
  });
  const [striker, nonStriker] = Object.keys(inn.batStats);
  Object.assign(inn, {
    striker,
    nonStriker,
    bowler: Object.keys(inn.bowlStats)[0],
    batterOrder: [striker, nonStriker],
  });
  m.currentInningsIndex = m.innings.length;
  m.innings.push(inn);
  return inn;
}
function runs(m, ...values) {
  for (const n of values) recordDelivery(m, { type: "run", runs: n });
}
function wicket(m, wicketType = "bowled", info = {}) {
  recordDelivery(m, {
    type: wicketType === "run_out" ? "runout" : "wicket",
    wicketType,
    ...info,
  });
}
function chase() {
  const m = game();
  runs(m, 4, 0, 0, 0, 0, 0);
  next(m, "b");
  return m;
}
test("only society scoring choices are offered, including for run-outs", () => {
  assert.deepEqual(
    scoringDeliveries.map((d) => d.type),
    ["run", "wd", "nb"],
  );
  assert.deepEqual(
    runOutDeliveries.map((d) => d.type),
    ["run", "nb"],
  );
});
test("a winning no-ball penalty ends play before a four", () => {
  const m = chase(),
    i = m.innings[1];
  runs(m, 4);
  recordDelivery(m, { type: "nb", runs: 4 });
  assert.deepEqual(
    [
      i.runs,
      i.balls,
      i.batStats.E.runs,
      i.batStats.E.fours,
      i.batStats.E.balls,
      i.extras.nb,
    ],
    [5, 1, 4, 1, 1, 1],
  );
  assert.throws(() => runs(m, 1));
});
test("boundary still counts in full when the penalty is short of target", () => {
  const m = chase();
  recordDelivery(m, { type: "nb", runs: 6 });
  assert.equal(m.innings[1].runs, 7);
  assert.equal(m.innings[1].batStats.E.sixes, 1);
});
test("a wide adds one without changing strike or consuming a ball", () => {
  const m = game(),
    i = m.innings[0];
  recordDelivery(m, { type: "wd" });
  assert.deepEqual(
    [
      i.runs,
      i.extras.wd,
      i.balls,
      i.striker,
      i.bowlStats.E.runs,
      i.batStats.A.balls,
    ],
    [1, 1, 0, "A", 1, 0],
  );
  runs(m, 0, 0, 0, 0, 0, 0);
  assert.equal(i.completedOvers, 1);
  assert.equal(i.striker, "B");
  assert.equal(isInningsExhausted(m, i), true);
});
test("non-striker run out after crossing on a no-ball", () => {
  const m = game(),
    i = m.innings[0];
  wicket(m, "run_out", {
    end: "nonStriker",
    delivery: "nb",
    runs: 2,
    crossed: true,
    fielder: "F",
    nextBatter: "D",
  });
  assert.deepEqual(
    [
      i.striker,
      i.nonStriker,
      i.runs,
      i.balls,
      i.wickets,
      i.bowlStats.E.wickets,
    ],
    ["D", "A", 3, 0, 1, 0],
  );
  assert.equal(i.batStats.B.out, true);
});
test("winning runs cancel a run-out and cap the total", () => {
  const m = chase(),
    i = m.innings[1];
  runs(m, 2);
  wicket(m, "run_out", { delivery: "nb", runs: 3, fielder: "A" });
  assert.deepEqual(
    [i.runs, i.wickets, i.timeline[0].fielder, i.timeline[0].type],
    [5, 0, "", "nb"],
  );
});
test("retired hurt can resume the same innings after a wicket", () => {
  const m = game(),
    i = m.innings[0];
  runs(m, 2);
  wicket(m, "retired_hurt", { nextBatter: "C" });
  assert.deepEqual(
    [i.balls, i.striker, i.wickets, i.batStats.A.hurt, i.batStats.A.out],
    [1, "C", 0, true, false],
  );
  assert.deepEqual(availableBatters(i), ["D", "A"]);
  wicket(m, "bowled", { nextBatter: "A" });
  runs(m, 4);
  assert.deepEqual(
    [
      i.balls,
      i.striker,
      i.batStats.A.runs,
      i.batStats.A.hurt,
      i.batStats.A.dismissal,
    ],
    [3, "A", 6, false, ""],
  );
});
test("a retired partner can rejoin a lone batter", () => {
  const m = game({ size: 2 }),
    i = m.innings[0];
  wicket(m, "retired_hurt", { end: "nonStriker" });
  runs(m, 1);
  assert.equal(i.striker, "A");
  recordDelivery(m, { type: "return", nextBatter: "B" });
  assert.equal(isLastManStandingInInnings(m, i), false);
  assert.equal(i.nonStriker, "B");
  assert.equal(i.balls, 1);
});
test("without LMS a hurt opener can return to a vacant end before play resumes", () => {
  const m = game({ size: 2, lms: false }),
    i = m.innings[0];
  wicket(m, "retired_hurt");
  assert.throws(() => runs(m, 1));
  recordDelivery(m, { type: "return", nextBatter: "A" });
  runs(m, 1);
  assert.equal(i.striker, "B");
});
test("timed out and retired out use no ball or bowler credit", () => {
  const m = game(),
    i = m.innings[0];
  wicket(m, "timed_out");
  wicket(m, "retired_out", { end: "nonStriker" });
  assert.deepEqual(
    [
      i.wickets,
      i.balls,
      i.batStats.A.balls,
      i.bowlStats.E.wickets,
      i.currentOverEvents.length,
    ],
    [2, 0, 0, 0, 0],
  );
});
test("correcting a wide recalculates strike and over completion without changing the original", () => {
  const m = game({ overs: 2 }),
    i = m.innings[0];
  recordDelivery(m, { type: "wd" });
  runs(m, 4, 0, 0, 0, 0);
  const id = i.timeline.at(-1).id;
  const result = correctDelivery(m, 0, { id, type: "run", runs: 1 }).innings[0];
  assert.deepEqual(
    [
      result.completedOvers,
      result.striker,
      result.batStats.B.runs,
      result.extras.wd,
      result.bowler,
    ],
    [1, "A", 4, 0, ""],
  );
  assert.equal(i.completedOvers, 0);
  assert.equal(i.extras.wd, 1);
});
test("replay keeps the chosen replacement, split over and batting powerplay", () => {
  const m = game({ overs: 2 }),
    i = m.innings[0];
  Object.assign(i, {
    currentOverIsBaby: true,
    currentOverIsBattingPowerplay: true,
    babyOversUsed: 1,
  });
  runs(m, 0, 0, 0);
  Object.assign(i, {
    currentOverIsBaby: false,
    babyOverDone: true,
    bowler: "F",
  });
  wicket(m, "bowled", { nextBatter: "D" });
  runs(m, 4);
  const result = correctDelivery(m, 0, {
    id: i.timeline.at(-1).id,
    type: "run",
    runs: 2,
  }).innings[0];
  assert.equal(result.striker, "D");
  assert.equal(result.bowlStats.F.wickets, 1);
  assert.equal(result.currentOverIsBattingPowerplay, true);
  assert.equal(result.bowlStats.E.runs, 2);
});
test("legacy wicket records reconstruct the incoming batter", () => {
  const m = game(),
    i = m.innings[0];
  wicket(m, "bowled", { nextBatter: "D" });
  delete i.timeline[0].nonStriker;
  delete i.timeline[0].nextBatter;
  runs(m, 4);
  assert.equal(beforeDelivery(m, 0, i.timeline[0].id).inn.striker, "D");
});
test("corrections cannot leave deliveries after a chase was won", () => {
  const m = chase();
  runs(m, 2, 2, 1);
  assert.throws(
    () =>
      correctDelivery(m, 0, {
        id: m.innings[0].timeline.at(-1).id,
        type: "run",
        runs: 1,
      }),
    /end before/,
  );
});
test("a higher target can reopen a finished chase", () => {
  const m = chase();
  runs(m, 4, 1);
  m.status = "completed";
  const result = correctDelivery(m, 0, {
    id: m.innings[0].timeline.at(-1).id,
    type: "run",
    runs: 6,
  });
  assert.equal(result.status, "live");
  assert.equal(getTarget(result), 7);
});
test("a tied match can be won in a Super Over", () => {
  const m = chase();
  runs(m, 4, 0, 0, 0, 0, 0);
  assert.equal(getMatchResult(m), "Match tied");
  Object.assign(next(m, "b"), { isSuperOver: true, superOverNumber: 1 });
  runs(m, 2, 0, 0, 0, 0, 0);
  Object.assign(next(m, "a"), { isSuperOver: true, superOverNumber: 1 });
  runs(m, 4);
  m.status = "completed";
  assert.match(matchReport(m, []).text, /Super Over: Royals won/);
});
test("last-ball recap, award recommendation, manual choice and explicit outcomes", () => {
  const m = chase();
  runs(m, 0, 0, 0, 0, 2, 4);
  m.status = "completed";
  const player = {
    balls: 0,
    bowlBalls: 0,
    bowlRuns: 0,
    wickets: 0,
    fielding: 0,
    runs: 0,
  };
  const players = [
    { ...player, name: "A", runs: 4, balls: 6 },
    { ...player, name: "E", runs: 6, balls: 6 },
  ];
  const report = matchReport(m, players);
  assert.equal(report.award.name, "E");
  assert.match(report.story, /one ball left|last ball/);
  assert.match(report.story, /four/);
  m.award = "A";
  assert.match(matchReport(m, players).text, /Man of the Match · A/);
  m.award = null;
  assert.doesNotMatch(matchReport(m, players).text, /Man of the Match/);
  delete m.award;
  for (const outcome of ["Draw", "No result", "Abandoned"]) {
    m.outcome = outcome;
    assert.equal(getMatchResult(m), outcome);
    if (outcome !== "Draw")
      assert.doesNotMatch(matchReport(m, players).text, /Man of the Match/);
  }
});
test("current score, selected innings and Undo survive refresh and local archiving", () => {
  const data = {};
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      ...data,
      getItem(key) {
        return this[key];
      },
      setItem(key, v) {
        this[key] = v;
      },
      removeItem(key) {
        delete this[key];
      },
    },
  });
  const match = chase();
  const history = [JSON.stringify({ match })];
  runs(match, 2);
  saveCurrent({ match, selectedScorecardInningsIndex: 1 }, history);
  assert.equal(JSON.parse(loadCurrent().history[0]).match.innings[1].runs, 0);
  archiveCurrent();
  assert.equal(loadCurrent(), null);
  restoreArchived(readArchive()[0]);
  assert.equal(readArchive().length, 0);
  assert.equal(loadCurrent().match.innings[1].runs, 2);
  assert.equal(loadCurrent().selectedScorecardInningsIndex, 1);
  clearCurrent();
  assert.equal(loadCurrent(), null);
});
test("defence recounts a double strike and the last dot ball", () => {
  const m = chase();
  wicket(m);
  wicket(m);
  runs(m, 0, 0, 2, 0);
  m.status = "completed";
  const { story, result } = matchReport(m, []);
  assert.match(story, /A struck twice/);
  assert.match(story, /kept H scoreless/);
  assert.equal(result, "Royals won by 2 runs");
});
test("a corrected ball cannot silently dismiss a different batter", () => {
  const m = game();
  runs(m, 0);
  wicket(m);
  assert.throws(
    () =>
      correctDelivery(m, 0, {
        id: m.innings[0].timeline.at(-1).id,
        type: "run",
        runs: 1,
      }),
    /change who was dismissed/,
  );
});
test("an innings victory ends a double-innings match early", () => {
  const m = game();
  m.format = "limitedDouble";
  runs(m, 0, 1, 0, 0, 0, 0);
  next(m, "b");
  runs(m, 6, 0, 0, 0, 0, 0);
  next(m, "a");
  runs(m, 2, 0, 0, 0, 0, 0);
  m.status = "completed";
  const report = matchReport(m, []);
  assert.equal(report.result, "Stars won by an innings and 3 runs");
  assert.match(report.story, /fell 3 runs short/);
});

test("removing an innings victory reopens the fourth innings option", () => {
  const m = game();
  m.format = "limitedDouble";
  runs(m, 0, 1, 0, 0, 0, 0);
  next(m, "b");
  runs(m, 6, 0, 0, 0, 0, 0);
  next(m, "a");
  runs(m, 2, 0, 0, 0, 0, 0);
  m.status = "completed";
  const revised = correctDelivery(m, 2, {
    id: m.innings[2].timeline.at(-1).id,
    type: "run",
    runs: 6,
  });
  assert.equal(revised.status, "live");
});

test("society rules reject extra runs on a wide, other wide dismissals and all byes", () => {
  const m = game();
  const original = structuredClone(m);
  for (const input of [
    { type: "wd", runs: 1 },
    { type: "runout", delivery: "wd", wicketType: "run_out", fielder: "F" },
    { type: "wicket", delivery: "wd", wicketType: "caught", fielder: "F" },
    { type: "wicket", wicketType: "stumped_wide", runs: 1, fielder: "F" },
    ...["bye", "legBye", "nbBye", "nbLegBye"].map((type) => ({
      type,
      runs: 1,
    })),
  ])
    assert.throws(() => recordDelivery(m, input), /wide|byes/i);
  assert.deepEqual(m, original);
});
test("wide stumping records one extra, the keeper, and a bowler wicket on an uncounted ball", () => {
  const m = game(),
    i = m.innings[0];
  runs(m, 0, 0, 0, 0, 0);
  wicket(m, "stumped_wide", { fielder: "F", nextBatter: "D" });
  assert.deepEqual(
    [i.striker, i.nonStriker, i.runs, i.wickets, i.extras.wd],
    ["D", "B", 1, 1, 1],
  );
  assert.deepEqual(
    [i.balls, i.batStats.A.balls, i.bowlStats.E.balls, i.currentOverBalls],
    [5, 5, 5, 5],
  );
  assert.deepEqual(
    [i.bowlStats.E.wides, i.bowlStats.E.runs, i.bowlStats.E.wickets],
    [1, 1, 1],
  );
  assert.equal(i.batStats.A.dismissal, "st F b E (wide)");
  assert.equal(scoreText(i.timeline[0]), "Wd+St");
  assert.equal(i.timeline[0].fielder, "F");
  assert.equal(i.timeline[0].legal, false);
  runs(m, 0);
  assert.equal(i.completedOvers, 1);
});
test("the winning wide ends play before a stumping", () => {
  const m = chase(),
    i = m.innings[1];
  runs(m, 4);
  wicket(m, "stumped_wide", { fielder: "B" });
  assert.deepEqual(
    [i.runs, i.wickets, i.balls, i.striker, i.batStats.E.out],
    [5, 0, 1, "E", false],
  );
  assert.equal(i.timeline[0].type, "wd");
  assert.equal(i.timeline[0].fielder, "");
  assert.equal(i.bowlStats.A.wickets, 0);
  assert.match(matchReport(m, []).story, /wide from A/);
});
test("timeline can switch a wide to a stumping and back but cannot add running", () => {
  const m = game(),
    i = m.innings[0];
  recordDelivery(m, { type: "wd" });
  const id = i.timeline[0].id;
  runs(m, 4);
  const edited = correctDelivery(m, 0, {
    id,
    type: "wicket",
    wicketType: "stumped_wide",
    fielder: "F",
    nextBatter: "D",
  });
  assert.equal(edited.innings[0].batStats.D.runs, 4);
  assert.equal(edited.innings[0].balls, 1);
  const restored = correctDelivery(edited, 0, { id, type: "wd" });
  assert.equal(restored.innings[0].batStats.A.runs, 4);
  assert.equal(restored.innings[0].wickets, 0);
  assert.throws(
    () => correctDelivery(m, 0, { id, type: "wd", runs: 4 }),
    /wide/,
  );
  assert.throws(
    () =>
      correctDelivery(m, 0, {
        id,
        type: "runout",
        delivery: "wd",
        wicketType: "run_out",
      }),
    /wide/,
  );
});
test("ordinary stumpings remain legal balls with no extra", () => {
  const m = game(),
    i = m.innings[0];
  wicket(m, "stumped", { fielder: "F" });
  assert.deepEqual(
    [i.wickets, i.balls, i.extras.wd, i.batStats.A.balls],
    [1, 1, 0, 1],
  );
});
