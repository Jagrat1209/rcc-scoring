import {
  getTarget,
  getMatchResult,
  isInningsExhausted,
  isInningsVictory,
  teamTotal,
  getWicketMeta,
} from "./scoring.js";

function quantity(n, word) {
  return n + " " + word + (n === 1 ? "" : "s");
}

function contribution(p) {
  return [
    p.runs || p.balls ? `${p.runs} off ${p.balls}` : "",
    p.bowlBalls || p.wickets
      ? `${p.wickets}/${p.bowlRuns} in ${quantity(p.bowlBalls, "ball")}`
      : "",
    p.fielding ? quantity(p.fielding, "fielding dismissal") : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

export function rankPlayers(match, players) {
  const runs = match.innings.reduce((s, i) => s + i.runs, 0);
  const balls = match.innings.reduce((s, i) => s + i.balls, 0);
  const pace = runs / Math.max(1, balls);
  // Scale a wicket to the length and scoring rate of these games.
  const wicketValue = Math.min(
    24,
    Math.max(6, runs / match.innings.length / 4),
  );
  const last = match.innings.at(-1);
  const target = getTarget(match);
  const wonChase = target && last.runs >= target;
  const winner = wonChase ? last.battingTeam : last.bowlingTeam;
  const decided =
    !match.outcome &&
    (isInningsVictory(match) ||
      (target &&
        (wonChase ||
          (isInningsExhausted(match, last) && last.runs < target - 1))));
  const winningHit =
    !match.outcome &&
    wonChase &&
    last.timeline[0]?.runs > 0 &&
    ["run", "nb"].includes(last.timeline[0].type)
      ? last.timeline[0].striker
      : "";
  return players
    .map((p) => {
      const batting =
        p.runs + Math.max(-p.runs / 3, (p.runs - p.balls * pace) * 0.35);
      const bowling =
        p.wickets * wicketValue + (p.bowlBalls * pace - p.bowlRuns) * 0.55;
      const support = p.fielding * wicketValue * 0.35;
      const onWinningSide =
        decided &&
        match.teams[winner].players.some((member) => member.name === p.name);
      const finish =
        winningHit &&
        (last.batStats[winningHit]?.extraFor || winningHit) === p.name
          ? 2
          : 0;
      return {
        ...p,
        contribution: contribution(p),
        impact:
          (batting + bowling + support + finish) * (onWinningSide ? 1.1 : 1),
      };
    })
    .sort(
      (a, b) =>
        b.impact - a.impact ||
        b.wickets - a.wickets ||
        b.runs - a.runs ||
        a.name.localeCompare(b.name),
    );
}

function wicket(event) {
  const { wicketType, bowler, fielder, outBatter } = event;
  if (wicketType === "run_out")
    return fielder
      ? `${fielder} ran out ${outBatter}`
      : `${outBatter} was run out`;
  if (wicketType === "caught" && fielder)
    return `${fielder} caught ${outBatter} off ${bowler}`;
  if (wicketType === "bowled") return `${bowler} bowled ${outBatter}`;
  if (wicketType === "caught_bowled")
    return `${bowler} caught ${outBatter} off their own bowling`;
  if (wicketType === "stumped_wide" && fielder)
    return `${fielder} stumped ${outBatter} off a wide from ${bowler}`;
  if (wicketType === "stumped" && fielder)
    return `${fielder} stumped ${outBatter} off ${bowler}`;
  if (wicketType === "lbw") return `${bowler} trapped ${outBatter} lbw`;
  if (wicketType === "retired_out") return `${outBatter} retired out`;
  return `${outBatter} was out (${getWicketMeta(wicketType).label.toLowerCase()})`;
}

// Find the most productive stand and the exact score at which it ended.
function highlight(inn, team) {
  const order = inn.batterOrder || [];
  let pair = order.slice(0, 2);
  let best,
    start = 0,
    total = 0,
    down = 0;
  for (const event of [...inn.timeline].reverse()) {
    if (event.type === "return") {
      start = total;
      pair = [event.striker, event.nonStriker, event.nextBatter].filter(
        Boolean,
      );
      continue;
    }
    total += event.totalRuns ?? event.runs;
    if (event.nonStriker !== undefined)
      pair = [event.striker, event.nonStriker].filter(Boolean);
    if (total - start > (best?.runs || 0)) {
      best = { runs: total - start, pair, start, down };
    }
    if (event.wicketType) {
      if (event.wicketType !== "retired_hurt") down++;
      if (best && best.start === start) best.break = event;
      start = total;
      pair = pair
        .filter((p) => p !== event.outBatter)
        .concat(event.nextBatter || order[down + 1] || [])
        .filter(Boolean);
    }
  }
  if (best?.pair.length === 2) {
    const [a, b] = best.pair;
    const stand =
      best.start === 0 && !best.down
        ? `${a} and ${b} put on ${best.runs} for ${team}`
        : `${a} and ${b} took ${team} from ${best.start}/${best.down} to ${best.start + best.runs}`;
    if (best.break?.wicketType === "retired_hurt")
      return stand + " before " + best.break.outBatter + " retired hurt.";
    if (best.break) return stand + " before " + wicket(best.break) + ".";
    const bigHit = inn.timeline.find(
      (e) =>
        e.runs === 6 &&
        ["run", "nb"].includes(e.type) &&
        best.pair.includes(e.striker),
    );
    if (bigHit && best.start + best.runs === inn.runs) {
      const lastBreak = inn.timeline.findIndex(
        (e) => e.wicketType || e.type === "return",
      );
      if (lastBreak === -1 || inn.timeline.indexOf(bigHit) < lastBreak)
        return (
          stand +
          `, with ${bigHit.striker} hitting ${bigHit.bowler} for six along the way.`
        );
    }
    return stand + ".";
  }
  if (best?.pair.length === 1)
    return `${best.pair[0]} added ${quantity(best.runs, "run")} as the last batter for ${team}.`;
  const first = inn.timeline.findLast(
    (e) => e.wicketType && e.wicketType !== "retired_hurt",
  );
  if (first) return wicket(first) + ` before ${team} could get off the mark.`;
  if (inn.balls)
    return `${team} faced ${quantity(inn.balls, "ball")} without scoring.`;
  return "";
}

function isLegal(event) {
  return event.legal ?? (!event.betweenBalls && !event.ball.endsWith("*"));
}

// Choose a turning point before the final delivery, keeping the finish separate.
function turningPoint(inn, team, target) {
  const deliveries = inn.timeline.slice(1).reverse();
  const overs = new Map();
  let score = 0;
  let latest;
  for (const e of deliveries) {
    const over = Number(e.ball.split(".")[0]) + 1;
    if (!overs.has(over))
      overs.set(over, { over, wickets: [], runs: 0, boundaries: [] });
    const spell = overs.get(over);
    score += e.totalRuns;
    spell.runs += e.totalRuns;
    if (e.wicketType && e.wicketType !== "retired_hurt") {
      latest = { event: e, score };
      spell.wickets.push(e);
    }
    if (
      e.boundary ||
      (e.boundary === undefined &&
        ["run", "nb"].includes(e.type) &&
        [4, 6].includes(e.runs))
    )
      spell.boundaries.push(e);
  }
  const spans = [...overs.values()];
  const collapse = spans.findLast((o) => o.wickets.length >= 2);
  if (collapse) {
    const [first, second] = collapse.wickets;
    if (
      first.bowler === second.bowler &&
      [first, second].every((e) => getWicketMeta(e.wicketType).bowlerCredit)
    )
      return `${first.bowler} struck twice in over ${collapse.over}, removing ${first.outBatter} and ${second.outBatter}.`;
    return `${team} lost ${first.outBatter} and ${second.outBatter} in the same over.`;
  }
  const attack = spans
    .filter((o) => o.boundaries.length >= 2)
    .sort((a, b) => b.runs - a.runs)[0];
  if (
    attack &&
    (!latest || attack.over > Number(latest.event.ball.split(".")[0]) + 1)
  ) {
    const hitters = [...new Set(attack.boundaries.map((b) => b.striker))].join(
      " and ",
    );
    return `${hitters} hit ${attack.boundaries.length} boundaries in over ${attack.over} as ${team} chased ${target}.`;
  }
  if (latest)
    return `${wicket(latest.event)}, leaving ${team} ${quantity(target - latest.score, "run")} short of the target.`;
  const first = spans.flatMap((o) => o.boundaries)[0];
  if (first && deliveries.length > 2)
    return `${first.striker} hit the first boundary of the chase off ${first.bowler}.`;
  return "";
}

function finish(match, inn, team, target) {
  const last = inn.timeline[0];
  const left = inn.oversLimit ? inn.oversLimit * 6 - inn.balls : null;
  if (match.outcome && inn.runs >= target) {
    return `${team} reached ${inn.runs}/${inn.wickets} before play ended.`;
  }
  if (inn.runs >= target && last) {
    const needed = target - inn.runs + last.totalRuns;
    const before = left === null ? null : left + Number(isLegal(last));
    const timing =
      before === 1
        ? "with one ball left"
        : before
          ? `from ${before} balls`
          : "to win";
    const opening = `${team} needed ${needed} ${timing}. `;
    if (last.type === "wd")
      return (
        opening +
        `A wide from ${last.bowler}${last.runs ? " and " + quantity(last.runs, "completed run") : ""} took them over the line.`
      );
    if (last.type === "nb" && !last.runs)
      return (
        opening + `${last.bowler} sent down a no-ball that settled the game.`
      );
    if (!["run", "nb"].includes(last.type))
      return opening + "Extras settled the chase.";
    const hit =
      last.runs === 6
        ? "a six"
        : last.runs === 4
          ? "a four"
          : last.runs === 1
            ? "a single"
            : quantity(last.runs, "run");
    if (last.type === "run" && [4, 6].includes(last.runs)) {
      const shot = last.runs === 4 ? "four" : "six";
      if (before === 1)
        return `With ${needed} needed off the last ball, ${last.striker} hit ${last.bowler} for ${shot} to win it for ${team}.`;
      if (left > 0)
        return `${last.striker} sealed it for ${team} with a ${shot} off ${last.bowler}, with ${quantity(left, "ball")} to spare.`;
    }
    return (
      opening +
      `${last.striker} finished the chase with ${hit} off ${last.bowler}${last.type === "nb" ? " on a no-ball" : ""}.`
    );
  }
  if (!isInningsExhausted(match, inn)) {
    if (match.status === "completed")
      return `${team} were ${quantity(target - inn.runs, "run")} away from victory when play ended.`;
    return `${team} need ${quantity(target - inn.runs, "run")}${left === null ? "" : " from " + quantity(left, "ball")} to win.`;
  }
  if (!last) return "";
  if (last.wicketType && last.wicketType !== "retired_hurt")
    return wicket(last) + ` to end the chase at ${inn.runs}/${inn.wickets}.`;
  if (left === 0 && isLegal(last)) {
    const needed = target - inn.runs + last.totalRuns;
    return (
      `${team} needed ${needed} off the last ball. ` +
      (last.totalRuns
        ? `${last.striker} took ${quantity(last.totalRuns, "run")} off ${last.bowler}, ${inn.runs === target - 1 ? "leaving the scores level" : "leaving the target out of reach"}.`
        : `${last.bowler} kept ${last.striker} scoreless.`)
    );
  }
  return "";
}

export function matchReport(match, players) {
  const last = match.innings.at(-1);
  const target = getTarget(match);
  const complete = match.status === "completed";
  const result = complete ? getMatchResult(match) : "Match in progress";
  const team = (inn) => match.teams[inn.battingTeam].name;
  const scores = match.innings.map((inn, i) => ({
    label: inn.isSuperOver
      ? "Super Over " + inn.superOverNumber
      : "Innings " + (i + 1),
    name: team(inn),
    total: inn.runs + "/" + inn.wickets + (inn.declared ? " dec" : ""),
    overs: inn.completedOvers + "." + inn.currentOverBalls,
  }));
  const moments = [];
  if (last.isSuperOver)
    moments.push("The scores were level, sending the match into a Super Over.");
  const prior = target ? match.innings.at(-2) : last;
  if (!last.isSuperOver && match.innings.length >= 3) {
    const [a, b] = match.innings;
    const lead = Math.abs(a.runs - b.runs);
    moments.push(
      lead
        ? `${team(a.runs > b.runs ? a : b)} led by ${quantity(lead, "run")} after the first innings.`
        : "Both sides posted the same first-innings total.",
    );
    if (match.followOnEnforced)
      moments.push(`${team(a)} enforced the follow-on.`);
  }
  moments.push(highlight(prior, team(prior)));
  if (isInningsVictory(match) && !match.outcome)
    moments.push(
      `${team(last)} fell ${quantity(teamTotal(match, last.bowlingTeam) - teamTotal(match, last.battingTeam), "run")} short of making ${match.teams[last.bowlingTeam].name} bat again.`,
    );
  if (target) {
    moments.push(turningPoint(last, team(last), target));
    moments.push(finish(match, last, team(last), target));
  }
  const story =
    moments.filter(Boolean).join(" ") ||
    (complete
      ? "Play ended before a scoring highlight was recorded."
      : "Waiting for the first delivery.");
  const ranking = rankPlayers(match, players);
  const auto =
    !["No result", "Abandoned"].includes(match.outcome) &&
    ranking.find((p) => p.impact > 0);
  const award =
    complete &&
    (match.award === null
      ? null
      : match.award
        ? ranking.find((p) => p.name === match.award)
        : auto);
  const awardLine = award
    ? ["Man of the Match", award.name, award.contribution]
        .filter(Boolean)
        .join(" · ")
    : "";
  const text = [
    [match.name, match.teams.a.name + " vs " + match.teams.b.name]
      .filter(Boolean)
      .join(" · "),
    result,
    story,
    scores
      .map(
        (s) =>
          (s.label.startsWith("Super") ? s.label + " · " : "") +
          s.name +
          " " +
          s.total +
          " (" +
          s.overs +
          " ov)",
      )
      .join("\n"),
    awardLine,
  ]
    .filter(Boolean)
    .join("\n\n");
  return { story, result, scores, award, auto, ranking, awardLine, text };
}
