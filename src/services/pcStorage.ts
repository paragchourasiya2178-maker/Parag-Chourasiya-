/**
 * Micro Crop Science - PC Local Data Storage & Loss Prevention Service
 *
 * Provides 3 layers of local persistence to prevent data loss:
 * 1. Direct PC File / Folder Sync via File System Access API (Chrome/Edge Desktop)
 * 2. Persistent IndexedDB Mirror (survives localStorage quota & accidental clears)
 * 3. Instant JSON Snapshot Download & Restore (universal fallback for all browsers/iframes)
 */

const IDB_NAME = 'MicroCropERP_PC_Storage';
const IDB_VERSION = 1;
const STORE_HANDLES = 'fs_handles';
const STORE_MIRROR = 'db_mirror';
const STORE_META = 'storage_meta';

const FILE_HANDLE_KEY = 'pc_master_file_handle';
const DIR_HANDLE_KEY = 'pc_backup_dir_handle';
const MIRROR_KEY = 'latest_snapshot';
const META_KEY = 'pc_storage_meta';

export type PcConnectionMode = 'none' | 'file' | 'folder';

export interface PcStorageMeta {
  autoSyncEnabled: boolean;
  autoDownloadFallback: boolean;
  lastPcSaveTime: string | null;
  lastMirrorTime: string | null;
  linkedFileName: string | null;
  linkedFolderName: string | null;
  totalAutoSaves: number;
}

export interface PcStorageStatus {
  isFileSystemSupported: boolean;
  isEmbeddedFrame: boolean;
  mode: PcConnectionMode;
  linkedName: string | null;
  permissionState: 'granted' | 'prompt' | 'denied' | 'unsupported';
  autoSyncEnabled: boolean;
  autoDownloadFallback: boolean;
  lastPcSaveTime: string | null;
  lastMirrorTime: string | null;
  totalAutoSaves: number;
  hasIdbMirror: boolean;
}

const DEFAULT_META: PcStorageMeta = {
  autoSyncEnabled: true,
  autoDownloadFallback: false,
  lastPcSaveTime: null,
  lastMirrorTime: null,
  linkedFileName: null,
  linkedFolderName: null,
  totalAutoSaves: 0,
};

// Minimal TypeScript declarations for File System Access API
interface FsWritable {
  write: (data: string) => Promise<void>;
  close: () => Promise<void>;
}

interface FsFileHandle {
  kind: 'file';
  name: string;
  getFile: () => Promise<File>;
  createWritable: () => Promise<FsWritable>;
  queryPermission?: (desc: { mode: 'read' | 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
  requestPermission?: (desc: { mode: 'read' | 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
}

interface FsDirHandle {
  kind: 'directory';
  name: string;
  getFileHandle: (name: string, options?: { create?: boolean }) => Promise<FsFileHandle>;
  queryPermission?: (desc: { mode: 'read' | 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
  requestPermission?: (desc: { mode: 'read' | 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
}

function openIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available'));
      return;
    }
    const request = indexedDB.open(IDB_NAME, IDB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_HANDLES)) {
        db.createObjectStore(STORE_HANDLES);
      }
      if (!db.objectStoreNames.contains(STORE_MIRROR)) {
        db.createObjectStore(STORE_MIRROR);
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Failed to open IndexedDB'));
  });
}

async function idbGet<T>(storeName: string, key: string): Promise<T | null> {
  try {
    const db = await openIdb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function idbSet<T>(storeName: string, key: string, value: T): Promise<void> {
  try {
    const db = await openIdb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.put(value, key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Ignore IDB errors in restricted environments
  }
}

async function idbDelete(storeName: string, key: string): Promise<void> {
  try {
    const db = await openIdb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.delete(key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Ignore
  }
}

export function isEmbeddedIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function isFileSystemAccessSupported(): boolean {
  const w = window as unknown as Record<string, unknown>;
  return typeof w.showSaveFilePicker === 'function' || typeof w.showDirectoryPicker === 'function';
}

class PcStorageService {
  private metaCache: PcStorageMeta | null = null;
  private syncTimer: number | null = null;
  private statusListeners: Array<() => void> = [];

  public subscribe(listener: () => void): () => void {
    this.statusListeners.push(listener);
    return () => {
      this.statusListeners = this.statusListeners.filter((l) => l !== listener);
    };
  }

  private notify(): void {
    this.statusListeners.forEach((l) => {
      try {
        l();
      } catch {
        // ignore
      }
    });
  }

  public async getMeta(): Promise<PcStorageMeta> {
    if (this.metaCache) return this.metaCache;
    const saved = await idbGet<PcStorageMeta>(STORE_META, META_KEY);
    this.metaCache = saved ? { ...DEFAULT_META, ...saved } : { ...DEFAULT_META };
    return this.metaCache;
  }

  public async saveMeta(patch: Partial<PcStorageMeta>): Promise<PcStorageMeta> {
    const current = await this.getMeta();
    const updated: PcStorageMeta = { ...current, ...patch };
    this.metaCache = updated;
    await idbSet(STORE_META, META_KEY, updated);
    this.notify();
    return updated;
  }

  /**
   * Saves a full JSON snapshot into the browser IndexedDB mirror
   */
  public async saveIdbMirror(snapshotJson: string): Promise<void> {
    const now = new Date().toISOString();
    await idbSet(STORE_MIRROR, MIRROR_KEY, {
      json: snapshotJson,
      savedAt: now,
    });
    await this.saveMeta({ lastMirrorTime: now });
  }

  /**
   * Retrieves the latest JSON snapshot from IndexedDB mirror
   */
  public async getIdbMirror(): Promise<{ json: string; savedAt: string } | null> {
    return idbGet<{ json: string; savedAt: string }>(STORE_MIRROR, MIRROR_KEY);
  }

  /**
   * Schedules an automatic background mirror + PC file sync whenever DB changes
   */
  public scheduleAutoSync(getSnapshotJson: () => string, isCriticalTransaction = false): void {
    const json = getSnapshotJson();
    // Always update IndexedDB mirror immediately
    void this.saveIdbMirror(json);

    if (this.syncTimer !== null) {
      window.clearTimeout(this.syncTimer);
    }

    this.syncTimer = window.setTimeout(async () => {
      this.syncTimer = null;
      const meta = await this.getMeta();
      if (!meta.autoSyncEnabled) return;

      const wroteToHandle = await this.writeToConnectedHandle(json, false);
      if (!wroteToHandle && isCriticalTransaction && meta.autoDownloadFallback) {
        this.downloadSnapshotToPc(json);
      }
    }, 350);
  }

  /**
   * Links a single JSON file on the user's PC (e.g., MicroCrop_ERP_MasterDB.json)
   */
  public async linkPcFile(initialJson: string): Promise<{ ok: boolean; fileName?: string; errorCode?: 'unsupported' | 'iframe_blocked' | 'cancelled' | 'error'; message?: string }> {
    const w = window as unknown as {
      showSaveFilePicker?: (options: unknown) => Promise<FsFileHandle>;
    };

    if (typeof w.showSaveFilePicker !== 'function') {
      return { ok: false, errorCode: 'unsupported', message: 'Direct file picker is not supported in this browser.' };
    }

    try {
      const handle = await w.showSaveFilePicker({
        suggestedName: 'MicroCrop_ERP_MasterDB.json',
        types: [
          {
            description: 'Micro Crop ERP Backup JSON',
            accept: { 'application/json': ['.json'] },
          },
        ],
      });

      const writable = await handle.createWritable();
      await writable.write(initialJson);
      await writable.close();

      await idbSet(STORE_HANDLES, FILE_HANDLE_KEY, handle);
      await idbDelete(STORE_HANDLES, DIR_HANDLE_KEY);

      const now = new Date().toISOString();
      const meta = await this.getMeta();
      await this.saveMeta({
        linkedFileName: handle.name,
        linkedFolderName: null,
        lastPcSaveTime: now,
        totalAutoSaves: meta.totalAutoSaves + 1,
      });

      return { ok: true, fileName: handle.name };
    } catch (err) {
      const e = err as Error;
      if (e?.name === 'AbortError') {
        return { ok: false, errorCode: 'cancelled' };
      }
      if (e?.name === 'SecurityError' || isEmbeddedIframe()) {
        return { ok: false, errorCode: 'iframe_blocked', message: e?.message };
      }
      return { ok: false, errorCode: 'error', message: e?.message };
    }
  }

  /**
   * Links a folder on the user's PC where both Latest + Daily snapshots are saved
   */
  public async linkPcFolder(initialJson: string): Promise<{ ok: boolean; folderName?: string; errorCode?: 'unsupported' | 'iframe_blocked' | 'cancelled' | 'error'; message?: string }> {
    const w = window as unknown as {
      showDirectoryPicker?: (options: unknown) => Promise<FsDirHandle>;
    };

    if (typeof w.showDirectoryPicker !== 'function') {
      return { ok: false, errorCode: 'unsupported', message: 'Direct folder picker is not supported in this browser.' };
    }

    try {
      const dirHandle = await w.showDirectoryPicker({ mode: 'readwrite' });

      // Write latest master file + dated snapshot inside folder
      await this.writeFilesIntoDirectory(dirHandle, initialJson, true);

      await idbSet(STORE_HANDLES, DIR_HANDLE_KEY, dirHandle);
      await idbDelete(STORE_HANDLES, FILE_HANDLE_KEY);

      const now = new Date().toISOString();
      const meta = await this.getMeta();
      await this.saveMeta({
        linkedFolderName: dirHandle.name,
        linkedFileName: null,
        lastPcSaveTime: now,
        totalAutoSaves: meta.totalAutoSaves + 1,
      });

      return { ok: true, folderName: dirHandle.name };
    } catch (err) {
      const e = err as Error;
      if (e?.name === 'AbortError') {
        return { ok: false, errorCode: 'cancelled' };
      }
      if (e?.name === 'SecurityError' || isEmbeddedIframe()) {
        return { ok: false, errorCode: 'iframe_blocked', message: e?.message };
      }
      return { ok: false, errorCode: 'error', message: e?.message };
    }
  }

  private async writeFilesIntoDirectory(
    dirHandle: FsDirHandle,
    json: string,
    includeDatedCopy: boolean
  ): Promise<void> {
    const latestHandle = await dirHandle.getFileHandle('MicroCrop_ERP_Latest.json', { create: true });
    const w1 = await latestHandle.createWritable();
    await w1.write(json);
    await w1.close();

    if (includeDatedCopy) {
      const dateStr = new Date().toISOString().split('T')[0];
      const datedHandle = await dirHandle.getFileHandle(`MicroCrop_ERP_Backup_${dateStr}.json`, { create: true });
      const w2 = await datedHandle.createWritable();
      await w2.write(json);
      await w2.close();
    }
  }

  /**
   * Writes JSON snapshot to linked PC file or folder handle.
   * When promptIfNeeded=true (user-initiated click), calls requestPermission if needed.
   */
  public async writeToConnectedHandle(json: string, promptIfNeeded = true): Promise<boolean> {
    try {
      const dirHandle = await idbGet<FsDirHandle>(STORE_HANDLES, DIR_HANDLE_KEY);
      if (dirHandle) {
        let perm = dirHandle.queryPermission
          ? await dirHandle.queryPermission({ mode: 'readwrite' })
          : 'granted';
        if (perm !== 'granted' && promptIfNeeded && dirHandle.requestPermission) {
          perm = await dirHandle.requestPermission({ mode: 'readwrite' });
        }
        if (perm !== 'granted') return false;

        await this.writeFilesIntoDirectory(dirHandle, json, promptIfNeeded);
        const meta = await this.getMeta();
        await this.saveMeta({
          lastPcSaveTime: new Date().toISOString(),
          totalAutoSaves: meta.totalAutoSaves + 1,
        });
        return true;
      }

      const fileHandle = await idbGet<FsFileHandle>(STORE_HANDLES, FILE_HANDLE_KEY);
      if (fileHandle) {
        let perm = fileHandle.queryPermission
          ? await fileHandle.queryPermission({ mode: 'readwrite' })
          : 'granted';
        if (perm !== 'granted' && promptIfNeeded && fileHandle.requestPermission) {
          perm = await fileHandle.requestPermission({ mode: 'readwrite' });
        }
        if (perm !== 'granted') return false;

        const writable = await fileHandle.createWritable();
        await writable.write(json);
        await writable.close();
        const meta = await this.getMeta();
        await this.saveMeta({
          lastPcSaveTime: new Date().toISOString(),
          totalAutoSaves: meta.totalAutoSaves + 1,
        });
        return true;
      }

      return false;
    } catch (err) {
      console.warn('PC storage write failed:', err);
      return false;
    }
  }

  /**
   * Reads the latest backup JSON directly from the linked PC file or folder
   */
  public async readFromConnectedHandle(): Promise<string | null> {
    try {
      const dirHandle = await idbGet<FsDirHandle>(STORE_HANDLES, DIR_HANDLE_KEY);
      if (dirHandle) {
        let perm = dirHandle.queryPermission
          ? await dirHandle.queryPermission({ mode: 'read' })
          : 'granted';
        if (perm !== 'granted' && dirHandle.requestPermission) {
          perm = await dirHandle.requestPermission({ mode: 'read' });
        }
        if (perm !== 'granted') return null;

        const latestHandle = await dirHandle.getFileHandle('MicroCrop_ERP_Latest.json');
        const file = await latestHandle.getFile();
        return await file.text();
      }

      const fileHandle = await idbGet<FsFileHandle>(STORE_HANDLES, FILE_HANDLE_KEY);
      if (fileHandle) {
        let perm = fileHandle.queryPermission
          ? await fileHandle.queryPermission({ mode: 'read' })
          : 'granted';
        if (perm !== 'granted' && fileHandle.requestPermission) {
          perm = await fileHandle.requestPermission({ mode: 'read' });
        }
        if (perm !== 'granted') return null;

        const file = await fileHandle.getFile();
        return await file.text();
      }

      return null;
    } catch {
      return null;
    }
  }

  /**
   * Re-grants write permission on a previously linked PC file/folder after browser restart
   */
  public async reconnectPermission(currentJson: string): Promise<boolean> {
    return this.writeToConnectedHandle(currentJson, true);
  }

  /**
   * Unlinks the saved PC file or folder handle
   */
  public async disconnectPcStorage(): Promise<void> {
    await idbDelete(STORE_HANDLES, FILE_HANDLE_KEY);
    await idbDelete(STORE_HANDLES, DIR_HANDLE_KEY);
    await this.saveMeta({
      linkedFileName: null,
      linkedFolderName: null,
    });
  }

  /**
   * Universal PC file download fallback (works in every browser & iframe)
   */
  public downloadSnapshotToPc(json: string): void {
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const dateStamp = new Date().toISOString().split('T')[0];
    a.download = `MicroCrop_ERP_PC_Backup_${dateStamp}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    void this.saveMeta({
      lastPcSaveTime: new Date().toISOString(),
    });
  }

  public async getStatus(): Promise<PcStorageStatus> {
    const meta = await this.getMeta();
    const mirror = await this.getIdbMirror();
    const dirHandle = await idbGet<FsDirHandle>(STORE_HANDLES, DIR_HANDLE_KEY);
    const fileHandle = await idbGet<FsFileHandle>(STORE_HANDLES, FILE_HANDLE_KEY);

    let mode: PcConnectionMode = 'none';
    let linkedName: string | null = null;
    let permissionState: PcStorageStatus['permissionState'] = 'unsupported';

    if (dirHandle) {
      mode = 'folder';
      linkedName = dirHandle.name || meta.linkedFolderName;
      permissionState = dirHandle.queryPermission
        ? await dirHandle.queryPermission({ mode: 'readwrite' })
        : 'granted';
    } else if (fileHandle) {
      mode = 'file';
      linkedName = fileHandle.name || meta.linkedFileName;
      permissionState = fileHandle.queryPermission
        ? await fileHandle.queryPermission({ mode: 'readwrite' })
        : 'granted';
    }

    return {
      isFileSystemSupported: isFileSystemAccessSupported(),
      isEmbeddedFrame: isEmbeddedIframe(),
      mode,
      linkedName,
      permissionState,
      autoSyncEnabled: meta.autoSyncEnabled,
      autoDownloadFallback: meta.autoDownloadFallback,
      lastPcSaveTime: meta.lastPcSaveTime,
      lastMirrorTime: meta.lastMirrorTime,
      totalAutoSaves: meta.totalAutoSaves,
      hasIdbMirror: Boolean(mirror?.json),
    };
  }
}

export const pcStorage = new PcStorageService();
