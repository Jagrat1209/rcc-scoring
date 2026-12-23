const currentKey = "rcc-scoring-current-match-v1";
const archivePrefix = "rcc-scoring-archive:";

export function loadCurrent() {
  const saved = localStorage.getItem(currentKey);
  return saved ? JSON.parse(saved) : null;
}

export function saveCurrent(record, history) {
  // Keep the latest corrections within a bounded share of browser storage.
  let size = 0;
  const recent = [];
  for (let i = history.length - 1; i >= 0; i--) {
    size += history[i].length;
    if (recent.length && size > 750000) break;
    recent.unshift(history[i]);
  }
  const data = { ...record, savedAt: new Date().toISOString() };
  try {
    localStorage.setItem(
      currentKey,
      JSON.stringify({ ...data, history: recent }),
    );
    return "";
  } catch {
    localStorage.setItem(currentKey, JSON.stringify(data));
    return "Score saved. Free storage to keep Undo after a refresh.";
  }
}

export function archiveCurrent() {
  const current = loadCurrent();
  if (!current) return;
  // Store first, so a quota error leaves the current match recoverable.
  localStorage.setItem(
    archivePrefix + current.match.id,
    JSON.stringify(current),
  );
  localStorage.removeItem(currentKey);
}

export function readArchive() {
  const records = [];
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith(archivePrefix)) continue;
    try {
      const record = JSON.parse(localStorage.getItem(key));
      if (record?.match?.innings?.length) records.push(record);
    } catch {
      // A damaged entry should not hide the rest of the archive.
    }
  }
  return records.sort((a, b) =>
    String(b.savedAt).localeCompare(String(a.savedAt)),
  );
}

export function clearCurrent() {
  localStorage.removeItem(currentKey);
}

export function removeArchived(id) {
  localStorage.removeItem(archivePrefix + id);
}

export function restoreArchived(record) {
  localStorage.setItem(currentKey, JSON.stringify(record));
  removeArchived(record.match.id);
}

export function download(blob, filename) {
  if (!blob) throw new Error("Could not create the file.");
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export function exportMatch(match) {
  download(
    new Blob([JSON.stringify(match, null, 2)], { type: "application/json" }),
    match.id + "-match.json",
  );
}
