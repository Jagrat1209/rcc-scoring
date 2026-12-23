export const uid = () => Math.random().toString(36).slice(2, 10);

export const wicketTypes = [
  {
    key: "retired_hurt",
    label: "Retired hurt",
    needsFielder: false,
    bowlerCredit: false,
  },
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
    key: "stumped_wide",
    label: "Stumped on wide",
    needsFielder: true,
    bowlerCredit: true,
  },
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

const deliveryTypes = [
  { type: "run", label: "Legal ball · Bat runs", chip: "" },
  { type: "wd", label: "Wide", chip: "Wd" },
  { type: "nb", label: "No-ball · Bat runs", chip: "Nb" },
  { type: "bye", label: "Byes", chip: "B", rule: "byesAllowed" },
  { type: "legBye", label: "Leg byes", chip: "Lb", rule: "lbw" },
  { type: "nbBye", label: "No-ball + byes", chip: "Nb+B", rule: "byesAllowed" },
  { type: "nbLegBye", label: "No-ball + leg byes", chip: "Nb+Lb", rule: "lbw" },
];

export function otherTeam(teamId) {
  return teamId === "a" ? "b" : "a";
}
export function isDoubleInningsFormat(format) {
  return format === "test" || format === "limitedDouble";
}
export function hasExtraWicket(match, teamId) {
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
export function getWicketLimitForTeam(match, teamId) {
  return (
    getBaseWicketLimitForTeam(match, teamId) +
    (hasExtraWicket(match, teamId) ? 1 : 0)
  );
}
export function isLastManStandingInInnings(match, inn) {
  if (match?.rules?.lastManStanding && inn?.solo) return true;
  const count = match?.teams?.[inn?.battingTeam]?.players.length || 0;
  const extraSlot = hasExtraWicket(match, inn?.battingTeam) ? 1 : 0;
  const effectiveBatters = count + extraSlot;
  return Boolean(
    match?.rules?.lastManStanding &&
    effectiveBatters > 1 &&
    inn?.wickets >= effectiveBatters - 1,
  );
}
export function teamTotal(match, teamId) {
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
export function getBattingOrder(match) {
  const first = match?.battingFirst || "a";
  const second = otherTeam(first);
  if (isDoubleInningsFormat(match?.format))
    return match.followOnEnforced
      ? [first, second, second, first]
      : [first, second, first, second];
  return [first, second];
}
export function getTarget(match) {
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

export function isInningsExhausted(match, inn) {
  return (
    inn.declared ||
    inn.closed ||
    inn.wickets >= getWicketLimitForTeam(match, inn.battingTeam) ||
    (inn.oversLimit > 0 && inn.completedOvers >= inn.oversLimit)
  );
}

export function isInningsVictory(match) {
  if (!isDoubleInningsFormat(match.format) || match.currentInningsIndex !== 2) {
    return false;
  }
  const inn = match.innings[2];
  return (
    isInningsExhausted(match, inn) &&
    teamTotal(match, inn.battingTeam) < teamTotal(match, inn.bowlingTeam)
  );
}

export function getRunOutWinningRuns(inn, target, delivery, runs) {
  if (!target) return null;
  const penalty = delivery === "wd" || delivery.startsWith("nb") ? 1 : 0;
  const runsNeeded = Math.max(target - inn.runs - penalty, 0);
  return runs >= runsNeeded ? runsNeeded : null;
}

function runMarginText(runs) {
  return `${runs} run${runs === 1 ? "" : "s"}`;
}

function wicketWinText(match, inn) {
  const wicketsLeft = Math.max(
    getWicketLimitForTeam(match, inn.battingTeam) - inn.wickets,
    0,
  );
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

export function getMatchResult(match) {
  if (!match) return "";
  if (match.outcome) return match.outcome;

  if (match.format === "limited" && match.innings.length >= 2) {
    const lastCompletedPairStart =
      match.innings.length >= 4 && match.innings.length % 2 === 0
        ? match.innings.length - 2
        : 0;
    return getLimitedPairResult(match, lastCompletedPairStart);
  }

  if (
    match.format === "limitedDouble" &&
    match.innings.length > 4 &&
    match.innings.length % 2 === 0
  ) {
    return getLimitedPairResult(match, match.innings.length - 2);
  }

  const a = teamTotal(match, "a");
  const b = teamTotal(match, "b");
  if (a === b) return "Match tied";
  const winnerId = a > b ? "a" : "b";
  const winner = match.teams[winnerId].name;
  const margin = runMarginText(Math.abs(a - b));
  if (isInningsVictory(match))
    return `${winner} won by an innings and ${margin}`;
  const fourthInnings = match.innings[3];
  if (fourthInnings?.battingTeam === winnerId)
    return wicketWinText(match, fourthInnings);
  return `${winner} won by ${margin}`;
}
export function getWicketMeta(key) {
  return wicketTypes.find((w) => w.key === key) || wicketTypes[0];
}
function dismissalText(type, bowler, fielder) {
  if (type === "bowled") return `b ${bowler}`;
  if (type === "caught") return `c ${fielder || "fielder"} b ${bowler}`;
  if (type === "caught_bowled") return `c & b ${bowler}`;
  if (type === "lbw") return `lbw b ${bowler}`;
  if (type === "run_out") return `run out${fielder ? ` (${fielder})` : ""}`;
  if (type === "stumped_wide") return `st ${fielder} b ${bowler} (wide)`;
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
export function makeInnings({ battingTeam, bowlingTeam, oversLimit, teams }) {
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

export function getDefaultInningsSetup(match) {
  const inn = match.innings[match.currentInningsIndex];
  const batters = match.teams[inn.battingTeam].players;
  const bowlers = match.teams[inn.bowlingTeam].players;
  return {
    striker: batters[0]?.name || "",
    nonStriker: batters[1]?.name || "",
    bowler: bowlers[0]?.name || "",
  };
}

export function scoreText(e) {
  if (e.type === "retired_hurt") return "RH";
  if (e.type === "return") return "Back";
  if (e.wicketType === "stumped_wide") return "Wd+St";
  if (e.type === "wd") return e.runs ? `Wd+${e.runs}` : "Wd";
  if (e.type === "nb") return e.runs ? `Nb+${e.runs}` : "Nb";
  if (e.type === "nbBye") return e.runs ? `Nb+${e.runs}B` : "Nb";
  if (e.type === "nbLegBye") return e.runs ? `Nb+${e.runs}Lb` : "Nb";
  if (e.type === "bye") return `B+${e.runs}`;
  if (e.type === "legBye") return `Lb+${e.runs}`;
  if (e.type === "runout") {
    const chip = deliveryTypes.find(({ type }) => type === e.delivery)?.chip;
    return `${e.totalRuns ?? e.runs ?? 0}+RO${chip ? ` (${chip})` : ""}`;
  }
  if (e.type === "wicket") return "W";
  return e.runs === 0 ? "•" : String(e.runs);
}
export function addBatterToOrder(inn, name) {
  if (!name) return;
  if (!Array.isArray(inn.batterOrder)) inn.batterOrder = [];
  if (!inn.batterOrder.includes(name)) inn.batterOrder.push(name);
}

function swapStrike(inn, nextMatch) {
  if (isLastManStandingInInnings(nextMatch, inn)) return;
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
export const scoringDeliveries = deliveryTypes.filter(({ rule }) => !rule);
export const runOutDeliveries = scoringDeliveries.filter(
  (d) => d.type !== "wd",
);

export function availableBatters(inn) {
  return Object.keys(inn.batStats)
    .filter(
      (name) =>
        name !== inn.striker &&
        name !== inn.nonStriker &&
        !inn.batStats[name].out,
    )
    .sort(
      (a, b) => Number(!!inn.batStats[a].hurt) - Number(!!inn.batStats[b].hurt),
    );
}

function replaceBatter(inn, match, out, requested, keepEnds) {
  const end = inn.striker === out ? "striker" : "nonStriker";
  const available = availableBatters(inn);
  let incoming = available.includes(requested) ? requested : available[0];
  if (
    !incoming &&
    hasExtraWicket(match, inn.battingTeam) &&
    !inn.extraWicketUsed &&
    inn.dismissedOrder.length
  ) {
    const base = inn.dismissedOrder[0];
    incoming = makeExtraBatterName(base, inn.batStats);
    inn.extraWicketUsed = true;
    inn.batStats[incoming] = {
      ...emptyBatStats([{ name: incoming }])[incoming],
      extra: true,
      extraFor: base,
    };
    inn[end] = incoming;
    if (!keepEnds) swapStrike(inn, match);
  } else {
    inn[end] = incoming || "";
  }
  if (incoming) {
    addBatterToOrder(inn, incoming);
    inn.batStats[incoming].hurt = false;
    inn.batStats[incoming].dismissal = "";
    return incoming;
  }
  if (!inn.striker && inn.nonStriker && match.rules.lastManStanding) {
    inn.striker = inn.nonStriker;
    inn.nonStriker = "";
  }
  inn.solo = !!inn.striker && !inn.nonStriker && match.rules.lastManStanding;
  return "";
}

function recordEvent(inn, event) {
  inn.timeline.unshift(event);
  if (event.legal) inn.legalEvents.unshift(event);
  if (!event.betweenBalls) inn.currentOverEvents.push(event);
}

export function recordDelivery(match, input) {
  const { type, wicketType, delivery, runs = 0 } = input;
  if (
    deliveryTypes.some(
      (d) => d.rule && (type === d.type || delivery === d.type),
    )
  ) {
    throw new Error("Byes and leg byes are not allowed.");
  }
  const wideStumping =
    type === "wicket" &&
    (wicketType === "stumped_wide" ||
      (wicketType === "stumped" && delivery === "wd"));
  if (type === "wd" || delivery === "wd" || wideStumping) {
    if (runs !== 0 || (!wideStumping && (type !== "wd" || wicketType))) {
      throw new Error(
        "A wide allows only one penalty run and a possible stumping.",
      );
    }
    const inn = match.innings[match.currentInningsIndex];
    // A winning wide ends the chase before a stumping can occur.
    if (!wideStumping || inn.runs + 1 === getTarget(match)) {
      return applyDelivery(match, { type: "wd", id: input.id, at: input.at });
    }
    if (!input.fielder || input.fielder === inn.bowler) {
      throw new Error("Choose the wicketkeeper for the stumping.");
    }
    return applyDelivery(match, {
      ...input,
      wicketType: "stumped_wide",
      delivery: "wd",
    });
  }
  return applyDelivery(match, input);
}

// Historical events may use older extras rules. Only replay them as originally recorded.
function applyDelivery(match, input) {
  const inn = match.innings[match.currentInningsIndex];
  const target = getTarget(match);
  if (isInningsExhausted(match, inn) || (target && inn.runs >= target)) {
    throw new Error(
      "This innings would end before the remaining deliveries. Review the later balls first.",
    );
  }
  const { type, runs: enteredRuns = 0, wicketType = "", fielder = "" } = input;
  const { striker, nonStriker, bowler } = inn;
  const at =
    input.at ||
    new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const event = {
    id: input.id || uid(),
    at,
    type,
    striker,
    nonStriker,
    bowler,
    runs: 0,
    totalRuns: 0,
    wicketType,
    fielder,
    outBatter: "",
    ball: `${inn.completedOvers}.${inn.currentOverBalls}`,
    baby: inn.currentOverIsBaby,
    secondHalf: inn.babyOverDone,
    powerplay: inn.currentOverIsBattingPowerplay,
  };
  if (type === "return") {
    if (!inn.batStats[input.nextBatter]?.hurt || (striker && nonStriker)) {
      throw new Error(
        "This return requires a vacant batting end and a retired batter.",
      );
    }
    const end = striker ? "nonStriker" : "striker";
    inn[end] = input.nextBatter;
    Object.assign(inn.batStats[input.nextBatter], {
      hurt: false,
      dismissal: "",
    });
    inn.solo = !!inn.striker && !inn.nonStriker && match.rules.lastManStanding;
    recordEvent(inn, {
      ...event,
      betweenBalls: true,
      nextBatter: input.nextBatter,
    });
    return;
  }
  if (!striker || (!nonStriker && !isLastManStandingInInnings(match, inn))) {
    throw new Error("Choose a batter before the next delivery.");
  }
  const selectedEnd =
    input.end ||
    (input.outBatter && input.outBatter === nonStriker
      ? "nonStriker"
      : "striker");
  const selectedBatter = inn[selectedEnd];
  if (["retired_hurt", "retired_out", "timed_out"].includes(wicketType)) {
    if (!selectedBatter) throw new Error("Choose an active batter.");
    const hurt = wicketType === "retired_hurt";
    const stat = inn.batStats[selectedBatter];
    stat.hurt = hurt;
    stat.out = !hurt;
    stat.dismissal = getWicketMeta(wicketType).label.toLowerCase();
    if (!hurt) {
      inn.wickets++;
      inn.dismissedOrder.push(selectedBatter);
    }
    const nextBatter = replaceBatter(
      inn,
      match,
      selectedBatter,
      input.nextBatter,
      true,
    );
    inn.partnershipRuns = 0;
    inn.partnershipBalls = 0;
    inn.partnershipFiftyShown = false;
    recordEvent(inn, {
      ...event,
      type: hurt ? "retired_hurt" : "wicket",
      end: selectedEnd,
      outBatter: selectedBatter,
      nextBatter,
      betweenBalls: true,
      bowler: "",
    });
    return;
  }
  if (!bowler || !inn.bowlStats[bowler])
    throw new Error("Choose the bowler for this over.");
  const enteredRunOut = type === "runout";
  const wideStumping = wicketType === "stumped_wide";
  const delivery = wideStumping
    ? "wd"
    : enteredRunOut
      ? input.delivery || "run"
      : type;
  const isWide = delivery === "wd";
  const isNoBall = ["nb", "nbBye", "nbLegBye"].includes(delivery);
  const isBye = ["bye", "nbBye"].includes(delivery);
  const isLegBye = ["legBye", "nbLegBye"].includes(delivery);
  const isLegal = !isWide && !isNoBall;
  const isBatRuns = delivery === "run" || delivery === "nb";
  // A boundary counts in full unless the penalty already won the game.
  const boundary = !enteredRunOut && isBatRuns && [4, 6].includes(enteredRuns);
  const winningRuns = getRunOutWinningRuns(inn, target, delivery, enteredRuns);
  const runs =
    winningRuns !== null && (!boundary || winningRuns === 0)
      ? winningRuns
      : enteredRuns;
  const isRunOut = enteredRunOut && winningRuns === null;
  const isWicket = type === "wicket" || isRunOut;
  const outBatter = isRunOut
    ? selectedBatter
    : type === "wicket"
      ? striker
      : "";
  if (isWicket && !outBatter)
    throw new Error("The dismissed batter is no longer active.");
  const meta = isWicket ? getWicketMeta(wicketType) : null;
  if (meta?.requiresLbw && !match.rules.lbw)
    throw new Error("LBW is disabled for this match.");
  if (type === "wicket" && !wicketTypes.some((w) => w.key === wicketType))
    throw new Error("Choose a dismissal.");
  const battingRuns = isBatRuns ? runs : 0;
  const wideRuns = isWide ? 1 + runs : 0;
  const noBallRuns = isNoBall ? 1 : 0;
  const byeRuns = isBye ? runs : 0;
  const legByeRuns = isLegBye ? runs : 0;
  const bowlerRuns = battingRuns + wideRuns + noBallRuns;
  const totalRuns = bowlerRuns + byeRuns + legByeRuns;
  const batterBeforeRuns =
    striker && inn.batStats[striker] ? inn.batStats[striker].runs || 0 : 0;
  const bowlerBeforeWickets =
    bowler && inn.bowlStats[bowler] ? inn.bowlStats[bowler].wickets || 0 : 0;
  const partnershipBeforeRuns = Number(inn.partnershipRuns || 0);
  const partnershipNames =
    [inn.striker, inn.nonStriker].filter(Boolean).join(" & ") || "Current pair";

  inn.runs += totalRuns;
  inn.partnershipRuns = Number(inn.partnershipRuns || 0) + totalRuns;
  const faced = isLegal || (isNoBall && winningRuns !== 0);
  if (faced) {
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

  if (
    striker &&
    inn.batStats[striker] &&
    faced &&
    (isBatRuns || isBye || isLegBye)
  ) {
    inn.batStats[striker].runs += battingRuns;
    inn.batStats[striker].balls += 1;
    if (!enteredRunOut && battingRuns === 4) inn.batStats[striker].fours += 1;
    if (!enteredRunOut && battingRuns === 6) inn.batStats[striker].sixes += 1;
  }

  if (isWicket && outBatter && inn.batStats[outBatter]) {
    if (type === "wicket" && isLegal && outBatter === striker) {
      inn.batStats[outBatter].balls += 1;
    }
    inn.batStats[outBatter].out = true;
    inn.batStats[outBatter].dismissal = dismissalText(
      meta.key,
      bowler,
      fielder,
    );
    if (!inn.dismissedOrder.includes(outBatter))
      inn.dismissedOrder.push(outBatter);
  }

  // Crossing on the unfinished run changes ends without adding a run.
  const crossings = runs + Number(isRunOut && !!input.crossed);
  const strikeChange = crossings % 2 === 1;

  if (isWicket) {
    if (isRunOut && strikeChange) swapStrike(inn, match);
    inn.wickets += 1;
    event.nextBatter = replaceBatter(
      inn,
      match,
      outBatter,
      input.nextBatter,
      isRunOut,
    );
  }

  if (!Array.isArray(inn.milestones)) inn.milestones = [];
  if (striker && inn.batStats[striker]) {
    [25, 50, 100].forEach((mark) => {
      if (batterBeforeRuns < mark && inn.batStats[striker].runs >= mark) {
        inn.milestones.unshift({
          id: uid(),
          text: `🎉 ${striker} reached ${mark} runs`,
          at: at,
        });
      }
    });
  }
  if (
    !inn.partnershipFiftyShown &&
    partnershipBeforeRuns < 50 &&
    Number(inn.partnershipRuns || 0) >= 50
  ) {
    inn.partnershipFiftyShown = true;
    inn.milestones.unshift({
      id: uid(),
      text: `🤝 ${partnershipNames} reached a 50-run partnership`,
      at: at,
    });
  }
  if (bowler && inn.bowlStats[bowler]) {
    [2, 3, 5].forEach((mark) => {
      if (bowlerBeforeWickets < mark && inn.bowlStats[bowler].wickets >= mark) {
        inn.milestones.unshift({
          id: uid(),
          text: `🔥 ${bowler} took ${mark} wickets`,
          at: at,
        });
      }
    });
  }

  if (isWicket) {
    inn.partnershipRuns = 0;
    inn.partnershipBalls = 0;
    inn.partnershipFiftyShown = false;
  }

  recordEvent(inn, {
    ...event,
    runs,
    totalRuns,
    legal: isLegal,
    boundary: boundary && runs > 0,
    type: enteredRunOut && !isRunOut ? delivery : type,
    wicketType: isWicket ? wicketType : "",
    fielder: isWicket ? fielder : "",
    outBatter,
    ball: `${inn.completedOvers}.${inn.currentOverBalls}${isLegal ? "" : "*"}`,
    ...(wideStumping ? { delivery } : {}),
    ...(isRunOut
      ? { delivery, end: selectedEnd, crossed: !!input.crossed }
      : {}),
  });
  if (!isWicket && strikeChange) swapStrike(inn, match);
  if (isLegal && inn.currentOverBalls === 6) completeOver(inn, match);
}

// Old timelines only stored the striker and dismissal. The next striker
// disambiguates crossing when both the new batter and the survivor are known.
function replayInputs(original) {
  const events = [...original.timeline].reverse();
  const order = original.batterOrder || [];
  let nextIndex = 2;
  return events.map((event, index) => {
    if (event.nonStriker !== undefined || !event.wicketType) return event;
    const nextBatter = order[nextIndex++] || "";
    const end = event.outBatter === event.striker ? "striker" : "nonStriker";
    const after = events[index + 1]?.striker || original.striker;
    const changed = (event.runs % 2 === 1) !== event.ball.endsWith(".6");
    const expectedNewStriker = (end === "striker") !== changed;
    const crossed =
      !!nextBatter && !!after && (after === nextBatter) !== expectedNewStriker;
    return { ...event, nextBatter, end, crossed };
  });
}

function rebuildInnings(match, index, edit, stopBefore = false) {
  const original = match.innings[index];
  const events = replayInputs(original);
  const inn = makeInnings({ ...original, teams: match.teams });
  const openers = original.batterOrder?.slice(0, 2);
  if (openers?.length !== 2)
    throw new Error("This saved innings is missing its opening pair.");
  Object.assign(inn, {
    id: original.id,
    striker: openers[0],
    nonStriker: openers[1],
    batterOrder: openers,
    isSuperOver: original.isSuperOver,
    superOverNumber: original.superOverNumber,
    babyOversUsed: original.babyOversUsed,
    battingPowerplayOversUsed: original.battingPowerplayOversUsed,
  });
  const context = {
    ...match,
    currentInningsIndex: index,
    innings: [...match.innings.slice(0, index), inn],
  };
  const plans = new Map();
  for (const event of events) {
    const over = Number(event.ball.split(".")[0]);
    if (!plans.has(over)) plans.set(over, {});
    const plan = plans.get(over);
    if (event.bowler) {
      plan.bowler ||= event.bowler;
      if (event.secondHalf || event.bowler !== plan.bowler)
        plan.relief = event.bowler;
    }
    plan.powerplay ||= event.powerplay;
    plan.baby ||= event.baby;
  }
  function restoreOver() {
    const plan = plans.get(inn.completedOvers) || {};
    const sameOver = inn.completedOvers === original.completedOvers;
    const secondHalf = inn.currentOverBalls >= 3 && !!plan.relief;
    inn.currentOverIsBaby = !!plan.baby && inn.currentOverBalls < 3;
    inn.babyOverDone = secondHalf;
    inn.currentOverIsBattingPowerplay = !!plan.powerplay;
    inn.bowler = secondHalf ? plan.relief : plan.bowler || "";
    if (sameOver) {
      inn.bowler ||= original.bowler;
      inn.currentOverIsBattingPowerplay ||=
        original.currentOverIsBattingPowerplay;
      if (original.currentOverIsBaby && inn.currentOverBalls <= 3)
        inn.currentOverIsBaby = true;
      if (original.babyOverDone && inn.currentOverBalls >= 3) {
        inn.babyOverDone = true;
        inn.bowler = original.bowler;
        inn.lastCompletedOverBowler = original.lastCompletedOverBowler;
      }
    }
    inn.currentOverTarget = inn.currentOverIsBaby ? 3 : 6;
    inn.bowlerIndex = match.teams[inn.bowlingTeam].players.findIndex(
      (p) => p.name === inn.bowler,
    );
  }
  for (const event of events) {
    restoreOver();
    if (edit?.id === event.id && stopBefore)
      return { inn, event, target: getTarget(context) };
    const input =
      edit?.id === event.id ? { ...edit, at: event.at } : { ...event };
    if (!input.wicketType)
      input.nextBatter = input.type === "return" ? input.nextBatter : "";
    if (
      input.nextBatter &&
      input.type !== "return" &&
      !original.batStats[input.nextBatter]?.extra &&
      !availableBatters(inn).includes(input.nextBatter)
    ) {
      throw new Error(
        `At ${event.ball}, ${input.nextBatter} would no longer be available. Correct that replacement first.`,
      );
    }
    if (input.wicketType === "caught" && input.fielder === inn.bowler) {
      throw new Error("Use caught & bowled when the bowler takes the catch.");
    }
    if (
      input.id !== edit?.id &&
      input.outBatter &&
      inn[input.end || "striker"] !== input.outBatter
    ) {
      throw new Error(
        `At ${event.ball}, this edit would change who was dismissed or retired. Review that event first.`,
      );
    }
    const legacyExtra =
      deliveryTypes.some(
        (d) => d.rule && (event.type === d.type || event.delivery === d.type),
      ) ||
      (event.type === "wd" && event.runs > 0) ||
      (event.type === "runout" && event.delivery === "wd");
    if (event.id !== edit?.id && legacyExtra) applyDelivery(context, input);
    else recordDelivery(context, input);
  }
  restoreOver();
  if (original.declared) inn.declared = true;
  if (original.closed) inn.closed = true;
  return inn;
}

export function beforeDelivery(match, index, id) {
  return rebuildInnings(match, index, { id }, true);
}

export function correctDelivery(match, index, edit) {
  const next = structuredClone(match);
  if (!next.innings[index].timeline.some((event) => event.id === edit.id)) {
    throw new Error("The delivery has changed. Reopen the timeline.");
  }
  next.innings[index] = rebuildInnings(next, index, edit);
  for (let i = index; i < next.innings.length; i++) {
    const context = {
      ...next,
      currentInningsIndex: i,
      innings: next.innings.slice(0, i + 1),
    };
    const target = getTarget(context);
    if (i > index && target && next.innings[i].timeline.length) {
      next.innings[i] = rebuildInnings(next, i);
      context.innings[i] = next.innings[i];
    }
    const inn = next.innings[i];
    const complete =
      isInningsExhausted(next, inn) || (target && inn.runs >= target);
    if (i < next.currentInningsIndex) {
      if (!complete || isInningsVictory(context)) {
        throw new Error(
          "This change conflicts with the next innings. Undo the transition before changing this ball.",
        );
      }
      if (
        next.innings[i + 1].isSuperOver &&
        i % 2 === 1 &&
        teamTotal(context, "a") !== teamTotal(context, "b")
      ) {
        throw new Error(
          "This correction would remove the tie that led to a Super Over.",
        );
      }
    } else if (next.status === "completed" && !next.outcome) {
      const needsFourthInnings =
        i === 2 &&
        isDoubleInningsFormat(next.format) &&
        !isInningsVictory(context);
      if (!complete || needsFourthInnings) {
        next.status = "live";
        next.result = "";
        delete next.completedAt;
      } else next.result = getMatchResult(next);
    }
  }
  return next;
}
