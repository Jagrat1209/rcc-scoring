import { useState } from "react";
import { Pencil, Check } from "lucide-react";
import {
  availableBatters,
  beforeDelivery,
  correctDelivery,
  getWicketMeta,
  runOutDeliveries,
  scoringDeliveries,
  scoreText,
  wicketTypes,
} from "./scoring.js";

function Editor({ match, index, context, onSave, onCancel }) {
  const { inn, event } = context;
  const [kind, setKind] = useState(event.wicketType || event.type);
  const [runs, setRuns] = useState(String(event.runs || 0));
  const [delivery, setDelivery] = useState(
    event.delivery === "nb" ? "nb" : "run",
  );
  const [end, setEnd] = useState(event.end || "striker");
  const [crossed, setCrossed] = useState(!!event.crossed);
  const [fielder, setFielder] = useState(event.fielder || "");
  const [next, setNext] = useState(event.nextBatter || "");
  const [error, setError] = useState("");
  const wicket = wicketTypes.find((w) => w.key === kind);
  const runout = kind === "run_out";
  const wide = kind === "wd" || kind === "stumped_wide";
  const winningWide = wide && inn.runs + 1 === context.target;
  const keeper = kind === "stumped_wide" || kind === "stumped";
  const chooseEnd =
    runout || ["retired_hurt", "timed_out", "retired_out"].includes(kind);
  const bench = availableBatters(inn);
  const fielders = match.teams[inn.bowlingTeam].players.filter(
    (p) => (!keeper && kind !== "caught") || p.name !== inn.bowler,
  );
  function submit(e) {
    e.preventDefault();
    if (
      !winningWide &&
      wicket?.needsFielder &&
      !fielders.some((p) => p.name === fielder)
    ) {
      setError("Choose a fielder.");
      return;
    }
    const edit = {
      id: event.id,
      type: runout ? "runout" : wicket ? "wicket" : kind,
      runs: wide || (wicket && !runout) ? 0 : Number(runs),
      wicketType: wicket?.key || "",
      delivery: runout ? delivery : undefined,
      crossed: runout && crossed,
      fielder: wicket?.needsFielder ? fielder : "",
      end: chooseEnd ? end : "striker",
      nextBatter: wicket && !winningWide ? next : "",
    };
    try {
      const updated = correctDelivery(match, index, edit);
      const revised = updated.innings[index];
      if (
        window.confirm(
          `Save innings ${index + 1} at ${revised.runs}/${revised.wickets} after ${revised.completedOvers}.${revised.currentOverBalls} overs? Later balls will be recalculated.`,
        )
      ) {
        onSave(updated);
      }
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <form className="rcc-editor" onSubmit={submit}>
      <strong>
        Correct {event.ball} · {inn.striker} facing {inn.bowler}
      </strong>
      <label>
        Scoring event
        <select
          value={kind}
          onChange={(e) => {
            setKind(e.target.value);
            setFielder("");
            setError("");
          }}
        >
          {scoringDeliveries.map((d) => (
            <option key={d.type} value={d.type}>
              {d.label}
            </option>
          ))}
          {wicketTypes
            .filter((w) => !w.requiresLbw || match.rules.lbw)
            .map((w) => (
              <option key={w.key} value={w.key}>
                {w.label}
              </option>
            ))}
        </select>
      </label>
      {runout && (
        <label>
          Delivery
          <select
            value={delivery}
            onChange={(e) => setDelivery(e.target.value)}
          >
            {runOutDeliveries.map((d) => (
              <option key={d.type} value={d.type}>
                {d.label}
              </option>
            ))}
          </select>
        </label>
      )}
      {wide && (
        <p>
          {winningWide
            ? "The wide wins the match. No wicket counts."
            : "One extra, no ball counted."}
        </p>
      )}
      {!wide && (!wicket || runout) && (
        <label>
          {runout ? "Completed runs" : "Bat runs"}
          <input
            required
            type="number"
            min="0"
            max="99"
            step="1"
            inputMode="numeric"
            value={runs}
            onChange={(e) => setRuns(e.target.value)}
          />
        </label>
      )}
      {chooseEnd && (
        <label>
          Affected batter
          <select value={end} onChange={(e) => setEnd(e.target.value)}>
            <option value="striker">{inn.striker}</option>
            {inn.nonStriker && (
              <option value="nonStriker">{inn.nonStriker}</option>
            )}
          </select>
        </label>
      )}
      {runout && inn.nonStriker && (
        <label className="flex gap-2">
          <input
            type="checkbox"
            checked={crossed}
            onChange={(e) => setCrossed(e.target.checked)}
          />
          Crossed on unfinished run
        </label>
      )}
      {wicket?.needsFielder && !winningWide && (
        <label>
          {keeper ? "Wicketkeeper" : "Fielder"}
          <select
            required
            value={fielder}
            onChange={(e) => setFielder(e.target.value)}
          >
            <option value="">Choose fielder</option>
            {fielders.map((p) => (
              <option key={p.id}>{p.name}</option>
            ))}
          </select>
        </label>
      )}
      {wicket && !winningWide && bench.length > 0 && (
        <label>
          Next batter
          <select value={next} onChange={(e) => setNext(e.target.value)}>
            <option value="">Next available</option>
            {bench.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="rcc-tools">
        <button className="primary">
          <Check size={16} /> Save correction
        </button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export default function Timeline({
  match,
  index,
  select,
  onSave,
  readOnly,
  onUndo,
}) {
  const [context, setContext] = useState(null);
  const [error, setError] = useState("");
  const inn = match.innings[index];
  function edit(id) {
    setError("");
    try {
      setContext(beforeDelivery(match, index, id));
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <div className="rcc-timeline">
      <label>
        Innings
        <select
          aria-label="Innings"
          value={index}
          onChange={(e) => {
            setContext(null);
            setError("");
            select(Number(e.target.value));
          }}
        >
          {match.innings.map((item, i) => (
            <option value={i} key={item.id}>
              {item.isSuperOver
                ? "Super Over " + item.superOverNumber
                : "Innings " + (i + 1)}{" "}
              · {match.teams[item.battingTeam].name} {item.runs}/{item.wickets}
            </option>
          ))}
        </select>
      </label>
      {error && <p role="alert">{error}</p>}
      {!readOnly && !context && (
        <div className="rcc-tools">
          <button onClick={onUndo} disabled={!onUndo}>
            Undo last action
          </button>
        </div>
      )}
      {!inn.timeline.length && <p>Waiting for the first ball.</p>}
      {inn.timeline.map((event) =>
        !readOnly && context?.event.id === event.id ? (
          <Editor
            key={event.id}
            context={context}
            match={match}
            index={index}
            onCancel={() => setContext(null)}
            onSave={(updated) => {
              setContext(null);
              onSave(updated);
            }}
          />
        ) : (
          <div className="rcc-event" key={event.id}>
            <span className={event.wicketType ? "dismissal" : ""}>
              {scoreText(event)}
            </span>
            <div>
              <b>
                {event.ball} ·{" "}
                {event.type === "return"
                  ? event.nextBatter + " returned"
                  : event.outBatter || event.striker}
              </b>
              <p>
                {event.bowler}
                {event.wicketType &&
                  (event.bowler ? " · " : "") +
                    getWicketMeta(event.wicketType).label +
                    (event.fielder ? " by " + event.fielder : "")}
              </p>
            </div>
            {!readOnly &&
              event.type !== "return" &&
              scoringDeliveries.some(
                (d) =>
                  d.type ===
                  (event.delivery || (event.wicketType ? "run" : event.type)),
              ) && (
                <button
                  aria-label={`Edit ${event.ball} ${scoreText(event)}`}
                  onClick={() => edit(event.id)}
                >
                  <Pencil size={16} /> Edit
                </button>
              )}
          </div>
        ),
      )}
    </div>
  );
}
