const PROJECT_KEY = "rsPreview4511.project",
  BACKUP_PREFIX = PROJECT_KEY + ".backup.";
let storedRaw = null,
  saveProblem = "",
  backupKey,
  pendingWrites = 0;
let writes = Promise.resolve(),
  protectedRecord = false;
function backupKeys() {
  return Object.keys(localStorage).filter((key) =>
    key.startsWith(BACKUP_PREFIX),
  );
}
async function withRevision(action) {
  const db = await new Promise((resolve, reject) => {
    const open = indexedDB.open("rsPreview4511.saves", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("revisions");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => resolve(open.result);
  });
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction("revisions", "readwrite");
      const store = tx.objectStore("revisions");
      const read = store.get(PROJECT_KEY);
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error);
      read.onsuccess = () => {
        try {
          const next = action(read.result);
          if (next !== undefined) store.put(next, PROJECT_KEY);
        } catch (error) {
          reject(error);
          tx.abort();
        }
      };
    });
  } finally {
    db.close();
  }
}
function saveChanged() {
  const snapshot = JSON.stringify(state);
  if (snapshot === lastDrawn) return;
  lastDrawn = snapshot;
  if (protectedRecord) return;
  if (!navigator.locks) {
    warnSave("Güvenli kayıt desteklenmiyor. Projeni indir.");
    return;
  }
  pendingWrites++;
  writes = writes
    .then(() =>
      navigator.locks.request(PROJECT_KEY, () =>
        withRevision((revision) => {
          const current = localStorage.getItem(PROJECT_KEY);
          if (
            current !== storedRaw ||
            (revision !== undefined && revision !== storedRaw) ||
            backupKey
          ) {
            // A different tab won. Never silently promote this draft to the shared slot.
            backupKey ??= BACKUP_PREFIX + crypto.randomUUID();
            localStorage.setItem(backupKey, projectFile(JSON.parse(snapshot)));
            warnSave("Çakışma. Bu tasarım ayrı kaydedildi.");
            return;
          }
          if (snapshot !== savedModel) {
            // Back up the original before normalization or adding an editable boundary.
            if (
              storedRaw !== null &&
              (JSON.stringify(JSON.parse(storedRaw)) !== savedModel ||
                (JSON.parse(snapshot).schemaVersion>=4 && JSON.parse(snapshot).schemaVersion!==JSON.parse(savedModel).schemaVersion) ||
                (JSON.parse(snapshot).sketch && !JSON.parse(savedModel).sketch))
            ) {
              localStorage.setItem(
                BACKUP_PREFIX + crypto.randomUUID(),
                storedRaw,
              );
            }
            localStorage.setItem(PROJECT_KEY, snapshot);
            storedRaw = snapshot;
            savedModel = snapshot;
          }
          if (saveProblem) {
            saveProblem = "";
            $("storageStatus").textContent = "Kurtarma kopyaları";
            $("storageStatus").hidden = !backupKeys().length;
          }
          return storedRaw;
        }),
      ),
    )
    .catch(storageError)
    .finally(() => pendingWrites--);
}
