/* PRO-Ject local database: IndexedDB with a small localStorage fallback. */
window.ProjectDB = (() => {
  const DB_NAME = "project-workspace";
  const DB_VERSION = 1;
  const STORE = "records";
  let dbPromise;

  function openDB() {
    if (!("indexedDB" in window)) return Promise.resolve(null);
    if (!dbPromise) dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    }).catch(() => null);
    return dbPromise;
  }

  async function all() {
    const db = await openDB();
    if (!db) return JSON.parse(localStorage.getItem("project-records") || "[]");
    return new Promise((resolve, reject) => {
      const req = db.transaction(STORE, "readonly").objectStore(STORE).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  async function put(record) {
    const db = await openDB();
    if (!db) {
      const rows = JSON.parse(localStorage.getItem("project-records") || "[]");
      const index = rows.findIndex(x => x.id === record.id);
      if (index >= 0) rows[index] = record; else rows.push(record);
      localStorage.setItem("project-records", JSON.stringify(rows));
      return record;
    }
    return new Promise((resolve, reject) => {
      const req = db.transaction(STORE, "readwrite").objectStore(STORE).put(record);
      req.onsuccess = () => resolve(record);
      req.onerror = () => reject(req.error);
    });
  }

  async function remove(id) {
    const db = await openDB();
    if (!db) {
      const rows = JSON.parse(localStorage.getItem("project-records") || "[]").filter(x => x.id !== id);
      localStorage.setItem("project-records", JSON.stringify(rows));
      return;
    }
    return new Promise((resolve, reject) => {
      const req = db.transaction(STORE, "readwrite").objectStore(STORE).delete(id);
      req.onsuccess = resolve;
      req.onerror = () => reject(req.error);
    });
  }

  async function replaceAll(records) {
    const db = await openDB();
    if (!db) { localStorage.setItem("project-records", JSON.stringify(records)); return; }
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      const store = tx.objectStore(STORE);
      store.clear();
      records.forEach(record => store.put(record));
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  }
  return { all, put, remove, replaceAll };
})();