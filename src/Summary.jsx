import { useState } from "react";
import { Share2, Copy, Download, Trophy, RotateCcw } from "lucide-react";
import { download } from "./matchStorage.js";

export default function Summary({
  match,
  report,
  makeImage,
  onChoose,
  onUndo,
  readOnly,
}) {
  const [notice, setNotice] = useState("");
  const [manualCopy, setManualCopy] = useState(false);
  const [busy, setBusy] = useState(false);
  const completed = match.status === "completed";
  const title = match.name || "RCC Match";
  const filename =
    title.replace(/[^a-z0-9]+/gi, "-").toLowerCase() + "-scorecard.png";
  async function copy() {
    try {
      await navigator.clipboard.writeText(report.text);
      setNotice("Summary copied.");
    } catch {
      setManualCopy(true);
      setNotice("Select and copy the text below.");
    }
  }

  async function send(share) {
    setBusy(true);
    setNotice("");
    try {
      const blob = await makeImage();
      if (!blob) throw new Error("Image unavailable");
      if (!share) {
        download(blob, filename);
        setNotice("Scorecard downloaded.");
      } else {
        const data = {
          title,
          text: report.text,
          files: [new File([blob], filename, { type: "image/png" })],
        };
        if (navigator.share && navigator.canShare?.(data)) {
          await navigator.share(data);
        } else {
          download(blob, filename);
          await copy();
          setNotice((previous) => "Scorecard downloaded. " + previous);
        }
      }
    } catch (error) {
      if (error.name !== "AbortError")
        setNotice(
          "Couldn’t export the scorecard. Try downloading it separately or copy the summary.",
        );
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="report">
      <div className="report-head">
        <small>{completed ? "Final result" : "Live report"}</small>
        <h2>{report.result}</h2>
        <div className="report-scores">
          {report.scores.map((s, i) => (
            <div key={i}>
              <small>{s.label}</small>
              <h3>{s.name}</h3>
              <strong>{s.total}</strong> <span>{s.overs} ov</span>
            </div>
          ))}
        </div>
      </div>
      <div className="report-story">
        <small>How it unfolded</small>
        <p>{report.story}</p>
      </div>
      {completed && (
        <section className="award">
          <small>
            <Trophy size={16} /> Man of the Match
          </small>
          <h3>{report.award?.name || "No award"}</h3>
          <p>{report.award?.contribution}</p>
          {!readOnly && (
            <>
              <select
                aria-label="Man of the Match"
                value={
                  match.award === null
                    ? "none"
                    : match.award
                      ? "player:" + match.award
                      : ""
                }
                onChange={(e) => {
                  const pick = e.target.value;
                  onChoose(pick === "none" ? null : pick.slice(7));
                  setNotice("");
                }}
              >
                <option value="">
                  Automatic · {report.auto?.name || "No award"}
                </option>
                {report.ranking.map((p) => (
                  <option key={p.name} value={"player:" + p.name}>
                    {p.name}
                    {p.contribution && " · " + p.contribution}
                  </option>
                ))}
                <option value="none">No award</option>
              </select>
              <details>
                <summary>How the recommendation works</summary>
                <p>
                  Runs and scoring pace, wickets and runs saved against the
                  match rate, and fielding dismissals all count. A winning hit
                  earns a bonus and players on the winning side receive a 10%
                  boost.
                </p>
              </details>
            </>
          )}
        </section>
      )}
      <div className="rcc-tools">
        <button className="primary" disabled={busy} onClick={() => send(true)}>
          <Share2 size={17} />
          Share match
        </button>
        <button disabled={busy} onClick={() => send(false)}>
          <Download size={17} />
          Download scorecard
        </button>
        <button onClick={copy}>
          <Copy size={17} />
          Copy summary
        </button>
        {!readOnly && (
          <button disabled={!onUndo} onClick={onUndo}>
            <RotateCcw size={16} /> Undo
          </button>
        )}
      </div>
      <p role="status">{busy ? "Preparing scorecard…" : notice}</p>
      {manualCopy && (
        <textarea
          aria-label="Summary to copy"
          readOnly
          rows={9}
          onFocus={(e) => e.target.select()}
          value={report.text}
        />
      )}
    </article>
  );
}
