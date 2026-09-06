import initSqlJs, { Database } from 'sql.js';
import fs from 'fs';
import path from 'path';
import { app } from 'electron';
import crypto from 'crypto';
import * as XLSX from 'xlsx';
import {
  Scheme,
  SchemeWeek,
  Member,
  Contribution,
  Payout,
  RdScheme,
  RdAccount,
  RdInstallment,
  RdSettlement,
} from '../types';

let db: Database | null = null;
let activeDbPath = '';
let dedicatedBackupDir = '';
let secondaryBackupDir = '';

export function getDbPath(): string {
  if (activeDbPath) return activeDbPath;
  const userDataPath = app ? app.getPath('userData') : path.resolve(__dirname, '../../');
  if (!fs.existsSync(userDataPath)) {
    fs.mkdirSync(userDataPath, { recursive: true });
  }
  activeDbPath = path.join(userDataPath, 'bhishi_register.db');
  return activeDbPath;
}

export function getDedicatedBackupDir(): string {
  if (dedicatedBackupDir) return dedicatedBackupDir;
  try {
    if (app && typeof app.getPath === 'function') {
      dedicatedBackupDir = path.join(app.getPath('documents'), 'MahavirBhishi_Backups');
      if (!fs.existsSync(dedicatedBackupDir)) {
        fs.mkdirSync(dedicatedBackupDir, { recursive: true });
      }
      return dedicatedBackupDir;
    }
  } catch (e) {
    // If Documents folder access is denied (e.g. OneDrive / Windows Protected Folder), fallback to userData
  }
  try {
    if (app && typeof app.getPath === 'function') {
      dedicatedBackupDir = path.join(app.getPath('userData'), 'dedicated_backups');
    }
  } catch (e) {}
  if (!dedicatedBackupDir) {
    dedicatedBackupDir = path.resolve(__dirname, '../../backups/dedicated_auto_backups');
  }
  try {
    if (!fs.existsSync(dedicatedBackupDir)) {
      fs.mkdirSync(dedicatedBackupDir, { recursive: true });
    }
  } catch (e) {}
  return dedicatedBackupDir;
}

export function getSecondaryBackupDir(): string {
  if (secondaryBackupDir) return secondaryBackupDir;
  try {
    if (app && typeof app.getPath === 'function') {
      secondaryBackupDir = path.join(app.getPath('userData'), 'auto_backups');
    }
  } catch (e) {}
  if (!secondaryBackupDir) {
    secondaryBackupDir = path.resolve(__dirname, '../../backups/auto_backups');
  }
  try {
    if (!fs.existsSync(secondaryBackupDir)) {
      fs.mkdirSync(secondaryBackupDir, { recursive: true });
    }
  } catch (e) {}
  return secondaryBackupDir;
}

export function writeAtomicFileSync(targetPath: string, buffer: Buffer): void {
  const dir = path.dirname(targetPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tempPath = `${targetPath}.tmp.${Date.now()}.${Math.random().toString(36).slice(2, 8)}`;
  fs.writeFileSync(tempPath, buffer);
  try {
    fs.renameSync(tempPath, targetPath);
  } catch (err) {
    try {
      fs.copyFileSync(tempPath, targetPath);
      fs.unlinkSync(tempPath);
    } catch {
      throw err;
    }
  }
}

export function triggerRealtimeAutoBackup(buffer: Buffer, actionReason?: string): void {
  try {
    const dir1 = getDedicatedBackupDir();
    const dir2 = getSecondaryBackupDir();
    const action = actionReason || 'Auto-saved after app update';
    const now = new Date();

    // 1. Write the latest live backup replica to both dedicated folders atomically
    const liveBackupPath1 = path.join(dir1, 'latest_live_backup.db');
    writeAtomicFileSync(liveBackupPath1, buffer);

    if (dir2 !== dir1) {
      const liveBackupPath2 = path.join(dir2, 'latest_live_backup.db');
      writeAtomicFileSync(liveBackupPath2, buffer);
    }

    // 2. Generate a timestamped snapshot
    const pad = (n: number) => String(n).padStart(2, '0');
    const timeStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`;
    const snapshotFileName = `snapshot_${timeStr}.db`;
    const snapshotPath = path.join(dir1, snapshotFileName);
    writeAtomicFileSync(snapshotPath, buffer);

    // 3. Update backup manifest
    const manifestPath = path.join(dir1, 'backup_manifest.json');
    let manifest: any = {
      dedicated_folder: dir1,
      secondary_folder: dir2,
      last_updated: now.toISOString(),
      last_action: action,
      snapshots: [],
    };

    if (fs.existsSync(manifestPath)) {
      try {
        manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
      } catch (e) {}
    }

    manifest.last_updated = now.toISOString();
    manifest.last_action = action;
    if (!Array.isArray(manifest.snapshots)) {
      manifest.snapshots = [];
    }

    manifest.snapshots.unshift({
      fileName: snapshotFileName,
      filePath: snapshotPath,
      sizeBytes: buffer.length,
      createdAt: now.toISOString(),
      actionReason: action,
    });

    // Keep up to 50 snapshots, prune older ones
    if (manifest.snapshots.length > 50) {
      const toRemove = manifest.snapshots.slice(50);
      manifest.snapshots = manifest.snapshots.slice(0, 50);
      for (const old of toRemove) {
        if (old.filePath && fs.existsSync(old.filePath)) {
          try {
            fs.unlinkSync(old.filePath);
          } catch (e) {}
        }
      }
    }

    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));

    // 4. Also mirror manifest to secondary directory
    if (dir2 !== dir1) {
      try {
        fs.writeFileSync(path.join(dir2, 'backup_manifest.json'), JSON.stringify(manifest, null, 2));
      } catch (e) {}
    }

    // 5. Generate human-readable JSON dump for extra data safety insurance
    try {
      const jsonDumpPath = path.join(dir1, 'latest_database_export.json');
      const exportData = {
        exported_at: now.toISOString(),
        last_action: action,
        schemes: db ? db.exec("SELECT * FROM schemes") : [],
        members: db ? db.exec("SELECT * FROM members") : [],
        contributions: db ? db.exec("SELECT * FROM contributions") : [],
        payouts: db ? db.exec("SELECT * FROM payouts") : [],
        scheme_weeks: db ? db.exec("SELECT * FROM scheme_weeks") : [],
        rd_schemes: db ? db.exec("SELECT * FROM rd_schemes") : [],
        rd_accounts: db ? db.exec("SELECT * FROM rd_accounts") : [],
        rd_installments: db ? db.exec("SELECT * FROM rd_installments") : [],
        rd_settlements: db ? db.exec("SELECT * FROM rd_settlements") : [],
      };
      fs.writeFileSync(jsonDumpPath, JSON.stringify(exportData, null, 2));
    } catch (e) {}
  } catch (backupErr) {
    console.error('Auto backup execution error:', backupErr);
  }
}

let diskSaveTimer: NodeJS.Timeout | null = null;
let backupTimer: NodeJS.Timeout | null = null;
let pendingBackupBuffer: Buffer | null = null;
let pendingBackupReason: string | undefined = undefined;

export function flushDbToDiskImmediate(): void {
  if (diskSaveTimer) {
    clearTimeout(diskSaveTimer);
    diskSaveTimer = null;
  }
  if (!db) return;
  try {
    const dbPath = getDbPath();
    const data = db.export();
    const buffer = Buffer.from(data);
    writeAtomicFileSync(dbPath, buffer);

    // If an auto-backup snapshot was scheduled or pending, flush it now synchronously
    if (backupTimer || pendingBackupBuffer) {
      if (backupTimer) {
        clearTimeout(backupTimer);
        backupTimer = null;
      }
      const bBuf = pendingBackupBuffer || buffer;
      const bReason = pendingBackupReason || 'Immediate flush on app shutdown';
      pendingBackupBuffer = null;
      pendingBackupReason = undefined;
      try {
        triggerRealtimeAutoBackup(bBuf, bReason);
      } catch (e) {
        console.error('Error during flush auto-backup:', e);
      }
    }
  } catch (err) {
    console.error('Error in flushDbToDiskImmediate:', err);
  }
}

export function saveDbToDisk(actionReason?: string): void {
  if (!db) return;

  if (diskSaveTimer) {
    clearTimeout(diskSaveTimer);
  }

  diskSaveTimer = setTimeout(() => {
    diskSaveTimer = null;
    if (!db) return;
    try {
      const dbPath = getDbPath();
      const data = db.export();
      const buffer = Buffer.from(data);
      writeAtomicFileSync(dbPath, buffer);

      pendingBackupBuffer = buffer;
      pendingBackupReason = actionReason;

      if (backupTimer) {
        clearTimeout(backupTimer);
      }
      backupTimer = setTimeout(() => {
        backupTimer = null;
        if (pendingBackupBuffer) {
          try {
            triggerRealtimeAutoBackup(pendingBackupBuffer, pendingBackupReason);
          } catch (e) {
            console.error('Auto backup error:', e);
          }
        }
      }, 800);
    } catch (err) {
      console.error('Error in saveDbToDisk:', err);
    }
  }, 40);
}

export function getAutoBackupStatus() {
  const dir1 = getDedicatedBackupDir();
  const dir2 = getSecondaryBackupDir();
  const manifestPath = path.join(dir1, 'backup_manifest.json');
  let manifest: any = {
    last_updated: '',
    last_action: 'Initialized',
    snapshots: [],
  };

  if (fs.existsSync(manifestPath)) {
    try {
      manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
    } catch (e) {}
  }

  return {
    dedicatedFolderPath: dir1,
    secondaryFolderPath: dir2,
    lastBackupTime: manifest.last_updated || new Date().toISOString(),
    lastAction: manifest.last_action || 'Ready',
    totalSnapshots: (manifest.snapshots || []).length,
    snapshots: (manifest.snapshots || []).slice(0, 25),
  };
}

function getSeedDbBuffer(): Buffer | null {
  const possibleSeedPaths = [
    path.join(__dirname, 'default_seed.db'),
    path.join(__dirname, '../default_seed.db'),
    path.join(__dirname, '../../default_seed.db'),
    path.join(process.resourcesPath || '', 'default_seed.db'),
    path.join(process.resourcesPath || '', 'app.asar.unpacked/default_seed.db'),
    path.join(app ? app.getAppPath() : '', 'default_seed.db'),
    path.join(__dirname, '../../backups/auto_backups/latest_live_backup.db'),
  ];
  for (const sp of possibleSeedPaths) {
    if (fs.existsSync(sp)) {
      try {
        const buf = fs.readFileSync(sp);
        if (buf && buf.length > 2000) {
          return buf;
        }
      } catch (err) {}
    }
  }
  return null;
}

export async function initDatabase(): Promise<void> {
  const dbPath = getDbPath();
  
  // Locate wasm file with prioritized local and unpacked paths
  let wasmBinary: ArrayBuffer | undefined;
  const possibleWasmPaths = [
    path.join(__dirname, 'sql-wasm.wasm'),
    path.join(__dirname, '../sql-wasm.wasm'),
    path.join(process.resourcesPath || '', 'sql-wasm.wasm'),
    path.join(process.resourcesPath || '', 'app.asar.unpacked/node_modules/sql.js/dist/sql-wasm.wasm'),
    path.join(process.resourcesPath || '', 'node_modules/sql.js/dist/sql-wasm.wasm'),
    path.join(__dirname, '../../node_modules/sql.js/dist/sql-wasm.wasm'),
    path.join(__dirname, '../../dist/sql-wasm.wasm'),
    path.join(app ? app.getAppPath() : '', 'node_modules/sql.js/dist/sql-wasm.wasm'),
    path.join(app ? app.getAppPath() : '', 'dist/sql-wasm.wasm'),
    path.join(app ? app.getAppPath() : '', 'sql-wasm.wasm'),
  ];

  for (const p of possibleWasmPaths) {
    if (fs.existsSync(p)) {
      try {
        const fileBuf = fs.readFileSync(p);
        wasmBinary = fileBuf.buffer.slice(fileBuf.byteOffset, fileBuf.byteOffset + fileBuf.byteLength) as ArrayBuffer;
        break;
      } catch (readErr) {
        console.warn('Notice: Could not read wasm binary from candidate', p, readErr);
      }
    }
  }

  const SQL = await initSqlJs({
    locateFile: (file: string) => {
      for (const p of possibleWasmPaths) {
        if (fs.existsSync(p)) return p;
      }
      return path.join(__dirname, file);
    },
    wasmBinary,
  });

  if (fs.existsSync(dbPath)) {
    try {
      const fileBuffer = fs.readFileSync(dbPath);
      db = new SQL.Database(fileBuffer);
      // If user has an empty database (0 schemes), seed with pre-entered records
      try {
        const checkStmt = db.prepare("SELECT count(*) FROM schemes");
        let count = 0;
        if (checkStmt.step()) {
          count = checkStmt.get()[0] as number;
        }
        checkStmt.free();
        if (count === 0) {
          const seedBuf = getSeedDbBuffer();
          if (seedBuf) {
            db.close();
            db = new SQL.Database(seedBuf);
            writeAtomicFileSync(dbPath, seedBuf);
            console.log('Seeded database with pre-entered schemes and member data.');
          }
        }
      } catch (schemaErr) {}
    } catch (e) {
      console.error('CRITICAL: Error loading existing db, initiating auto-recovery:', e);
      // 1. Quarantine corrupted file
      try {
        const quarantinePath = `${dbPath}.corrupted.${Date.now()}`;
        fs.renameSync(dbPath, quarantinePath);
        console.warn(`Quarantined damaged database file to: ${quarantinePath}`);
      } catch (qErr) {
        console.error('Failed to quarantine corrupted file:', qErr);
      }

      // 2. Attempt auto-recovery from live backup or snapshots
      let recovered = false;
      const dedicatedDir = getDedicatedBackupDir();
      const backupCandidatePaths = [
        path.join(dedicatedDir, 'latest_live_backup.db'),
        path.join(getSecondaryBackupDir(), 'latest_live_backup.db'),
      ];

      try {
        if (fs.existsSync(dedicatedDir)) {
          const files = fs.readdirSync(dedicatedDir)
            .filter((f: string) => f.startsWith('snapshot_') && f.endsWith('.db'))
            .sort().reverse();
          for (const f of files) {
            backupCandidatePaths.push(path.join(dedicatedDir, f));
          }
        }
      } catch {}

      for (const candidate of backupCandidatePaths) {
        if (fs.existsSync(candidate)) {
          try {
            const candidateBuffer = fs.readFileSync(candidate);
            const candidateDb = new SQL.Database(candidateBuffer);
            const checkStmt = candidateDb.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='schemes'");
            const isValid = checkStmt.step();
            checkStmt.free();
            if (isValid) {
              db = candidateDb;
              writeAtomicFileSync(dbPath, candidateBuffer);
              console.log(`Auto-recovered database successfully from: ${candidate}`);
              recovered = true;
              break;
            } else {
              candidateDb.close();
            }
          } catch (recErr) {
            console.warn(`Could not recover from candidate ${candidate}:`, recErr);
          }
        }
      }

      if (!recovered) {
        const seedBuf = getSeedDbBuffer();
        if (seedBuf) {
          try {
            db = new SQL.Database(seedBuf);
            writeAtomicFileSync(dbPath, seedBuf);
            recovered = true;
          } catch (sErr) {}
        }
        if (!recovered) {
          console.warn('No valid backup available; initializing fresh database.');
          db = new SQL.Database();
        }
      }
    }
  } else {
    const seedBuf = getSeedDbBuffer();
    if (seedBuf) {
      try {
        db = new SQL.Database(seedBuf);
        writeAtomicFileSync(dbPath, seedBuf);
        console.log('Initialized database with pre-entered client ledger records.');
      } catch (seedInitErr) {
        db = new SQL.Database();
      }
    } else {
      db = new SQL.Database();
    }
  }

  createTables();
  if (db && !fs.existsSync(dbPath)) {
    try {
      const data = db.export();
      writeAtomicFileSync(dbPath, Buffer.from(data));
    } catch (e) {
      console.warn('Initial db write notice:', e);
    }
  }
}

function createTables(): void {
  if (!db) throw new Error('Database not initialized');
  db.run('PRAGMA foreign_keys = ON;');

  db.run(`
    CREATE TABLE IF NOT EXISTS schemes (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      frequency TEXT NOT NULL DEFAULT 'weekly',
      total_weeks INTEGER NOT NULL,
      contribution_amount REAL NOT NULL,
      start_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS members (
      id TEXT PRIMARY KEY,
      scheme_id TEXT NOT NULL,
      name TEXT NOT NULL,
      phone TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      turn_week INTEGER NOT NULL DEFAULT 1,
      weekly_commitment REAL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (scheme_id) REFERENCES schemes(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS contributions (
      id TEXT PRIMARY KEY,
      scheme_id TEXT NOT NULL,
      member_id TEXT NOT NULL,
      week_number INTEGER NOT NULL,
      amount_paid REAL NOT NULL DEFAULT 0,
      date_paid TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'unpaid',
      remarks TEXT DEFAULT '',
      updated_at TEXT NOT NULL,
      UNIQUE(scheme_id, member_id, week_number),
      FOREIGN KEY (scheme_id) REFERENCES schemes(id) ON DELETE CASCADE,
      FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS payouts (
      id TEXT PRIMARY KEY,
      scheme_id TEXT NOT NULL,
      member_id TEXT NOT NULL,
      turn_week INTEGER NOT NULL,
      total_paid_so_far REAL NOT NULL DEFAULT 0,
      interest_amount REAL NOT NULL DEFAULT 0,
      final_payout_amount REAL NOT NULL DEFAULT 0,
      payout_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      notes TEXT DEFAULT '',
      updated_at TEXT NOT NULL,
      UNIQUE(scheme_id, member_id),
      FOREIGN KEY (scheme_id) REFERENCES schemes(id) ON DELETE CASCADE,
      FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS scheme_weeks (
      scheme_id TEXT NOT NULL,
      week_number INTEGER NOT NULL,
      week_date TEXT NOT NULL,
      PRIMARY KEY (scheme_id, week_number),
      FOREIGN KEY (scheme_id) REFERENCES schemes(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS rd_schemes (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      tenure_months INTEGER NOT NULL DEFAULT 12,
      annual_interest_rate REAL NOT NULL DEFAULT 8.0,
      compounding_frequency TEXT NOT NULL DEFAULT 'monthly',
      start_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS rd_accounts (
      id TEXT PRIMARY KEY,
      rd_scheme_id TEXT NOT NULL,
      account_number TEXT NOT NULL,
      member_name TEXT NOT NULL,
      phone TEXT DEFAULT '',
      address TEXT DEFAULT '',
      nominee_name TEXT DEFAULT '',
      nominee_relation TEXT DEFAULT '',
      monthly_amount REAL NOT NULL DEFAULT 1000,
      start_date TEXT NOT NULL,
      tenure_months INTEGER NOT NULL DEFAULT 12,
      interest_rate REAL NOT NULL DEFAULT 8.0,
      expected_maturity_amount REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active',
      notes TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (rd_scheme_id) REFERENCES rd_schemes(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS rd_installments (
      id TEXT PRIMARY KEY,
      rd_scheme_id TEXT NOT NULL,
      account_id TEXT NOT NULL,
      month_number INTEGER NOT NULL,
      month_label TEXT NOT NULL,
      due_date TEXT NOT NULL,
      paid_date TEXT,
      amount_due REAL NOT NULL DEFAULT 0,
      amount_paid REAL NOT NULL DEFAULT 0,
      penalty_amount REAL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'unpaid',
      mode TEXT NOT NULL DEFAULT 'Cash',
      remarks TEXT DEFAULT '',
      updated_at TEXT NOT NULL,
      UNIQUE(rd_scheme_id, account_id, month_number),
      FOREIGN KEY (rd_scheme_id) REFERENCES rd_schemes(id) ON DELETE CASCADE,
      FOREIGN KEY (account_id) REFERENCES rd_accounts(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS rd_settlements (
      id TEXT PRIMARY KEY,
      rd_scheme_id TEXT NOT NULL,
      account_id TEXT NOT NULL,
      settlement_date TEXT NOT NULL,
      settlement_type TEXT NOT NULL DEFAULT 'maturity',
      total_principal_paid REAL NOT NULL DEFAULT 0,
      total_interest_paid REAL NOT NULL DEFAULT 0,
      penalty_deducted REAL NOT NULL DEFAULT 0,
      final_settlement_amount REAL NOT NULL DEFAULT 0,
      payment_mode TEXT NOT NULL DEFAULT 'Cash',
      remarks TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(rd_scheme_id, account_id),
      FOREIGN KEY (rd_scheme_id) REFERENCES rd_schemes(id) ON DELETE CASCADE,
      FOREIGN KEY (account_id) REFERENCES rd_accounts(id) ON DELETE CASCADE
    );
  `);

  try {
    db.run(`ALTER TABLE members ADD COLUMN weekly_commitment REAL DEFAULT 0;`);
  } catch {
    // Column already exists, safe to ignore
  }

  try {
    db.run(`ALTER TABLE payouts ADD COLUMN interest_percentage REAL DEFAULT 0;`);
  } catch {
    // Column already exists, safe to ignore
  }

  try {
    db.run(`ALTER TABLE members ADD COLUMN serial_number INTEGER DEFAULT 0;`);
  } catch {
    // Column already exists, safe to ignore
  }

  try {
    db.run(`ALTER TABLE payouts ADD COLUMN admin_fee REAL DEFAULT 0;`);
  } catch {
    // Column already exists, safe to ignore
  }

  try {
    db.run(`UPDATE members SET serial_number = turn_week WHERE serial_number IS NULL OR serial_number = 0;`);
  } catch {
    // safe to ignore
  }
}

// ================= SCHEME REPOSITORY =================

export function getSchemes(): Scheme[] {
  if (!db) return [];
  const stmt = db.prepare(`SELECT * FROM schemes ORDER BY created_at DESC`);
  const results: Scheme[] = [];
  while (stmt.step()) {
    results.push(stmt.getAsObject() as unknown as Scheme);
  }
  stmt.free();
  return results;
}

export function getSchemeById(id: string): Scheme | null {
  if (!db) return null;
  const stmt = db.prepare(`SELECT * FROM schemes WHERE id = ?`);
  stmt.bind([id]);
  let result: Scheme | null = null;
  if (stmt.step()) {
    result = stmt.getAsObject() as unknown as Scheme;
  }
  stmt.free();
  return result;
}

export function createScheme(data: Omit<Scheme, 'id' | 'created_at' | 'updated_at'>): Scheme {
  if (!db) throw new Error('Database not initialized');
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  
  db.run(
    `INSERT INTO schemes (id, name, frequency, total_weeks, contribution_amount, start_date, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, data.name, data.frequency || 'weekly', data.total_weeks, data.contribution_amount || 0, data.start_date, data.status || 'active', now, now]
  );

  // Auto-seed week dates from start_date
  try {
    const startDate = new Date(data.start_date || new Date().toISOString().slice(0, 10));
    for (let i = 1; i <= data.total_weeks; i++) {
      const d = new Date(startDate);
      d.setDate(d.getDate() + (i - 1) * 7);
      const dateStr = d.toISOString().slice(0, 10);
      db.run(
        `INSERT OR REPLACE INTO scheme_weeks (scheme_id, week_number, week_date) VALUES (?, ?, ?)`,
        [id, i, dateStr]
      );
    }
  } catch (e) {
    console.error('Error auto-seeding week dates:', e);
  }

  saveDbToDisk();
  return {
    id,
    ...data,
    created_at: now,
    updated_at: now,
  };
}

export function updateScheme(id: string, updates: Partial<Scheme>): Scheme {
  if (!db) throw new Error('Database not initialized');
  const existing = getSchemeById(id);
  if (!existing) throw new Error(`Scheme not found with ID ${id}`);

  const updated: Scheme = {
    ...existing,
    ...updates,
    updated_at: new Date().toISOString(),
  };

  db.run(
    `UPDATE schemes SET name = ?, total_weeks = ?, contribution_amount = ?, start_date = ?, status = ?, updated_at = ? WHERE id = ?`,
    [updated.name, updated.total_weeks, updated.contribution_amount, updated.start_date, updated.status, updated.updated_at, id]
  );
  saveDbToDisk();
  return updated;
}

export function deleteScheme(id: string): boolean {
  if (!db) return false;
  db.run(`DELETE FROM scheme_weeks WHERE scheme_id = ?`, [id]);
  db.run(`DELETE FROM contributions WHERE scheme_id = ?`, [id]);
  db.run(`DELETE FROM payouts WHERE scheme_id = ?`, [id]);
  db.run(`DELETE FROM members WHERE scheme_id = ?`, [id]);
  db.run(`DELETE FROM schemes WHERE id = ?`, [id]);
  saveDbToDisk();
  return true;
}

// ================= WEEK DATES REPOSITORY =================

export function getSchemeWeeks(schemeId: string): SchemeWeek[] {
  if (!db) return [];
  const stmt = db.prepare(`SELECT scheme_id, week_number, week_date FROM scheme_weeks WHERE scheme_id = ? ORDER BY week_number ASC`);
  stmt.bind([schemeId]);
  const weeks: SchemeWeek[] = [];
  while (stmt.step()) {
    weeks.push(stmt.getAsObject() as unknown as SchemeWeek);
  }
  stmt.free();
  return weeks;
}

export function setSchemeWeekDate(schemeId: string, weekNumber: number, weekDate: string): boolean {
  if (!db) throw new Error('Database not initialized');
  db.run(
    `INSERT OR REPLACE INTO scheme_weeks (scheme_id, week_number, week_date)
     VALUES (?, ?, ?)`,
    [schemeId, weekNumber, weekDate]
  );
  saveDbToDisk();
  return true;
}

export function bulkSetSchemeWeekDates(schemeId: string, weeks: { week_number: number; week_date: string }[]): boolean {
  if (!db) throw new Error('Database not initialized');
  db.run('BEGIN TRANSACTION');
  try {
    for (const w of weeks) {
      db.run(
        `INSERT OR REPLACE INTO scheme_weeks (scheme_id, week_number, week_date)
         VALUES (?, ?, ?)`,
        [schemeId, w.week_number, w.week_date]
      );
    }
    db.run('COMMIT');
    saveDbToDisk();
    return true;
  } catch (err) {
    db.run('ROLLBACK');
    throw err;
  }
}

// ================= MEMBER REPOSITORY =================

export function getMembers(schemeId: string): Member[] {
  if (!db) return [];
  const stmt = db.prepare(
    `SELECT * FROM members WHERE scheme_id = ? AND status != 'archived' ORDER BY (CASE WHEN serial_number IS NOT NULL AND serial_number > 0 THEN serial_number ELSE turn_week END) ASC, turn_week ASC, name ASC`
  );
  stmt.bind([schemeId]);
  const results: Member[] = [];
  while (stmt.step()) {
    results.push(stmt.getAsObject() as unknown as Member);
  }
  stmt.free();
  return results;
}

export function createMember(data: Omit<Member, 'id' | 'created_at' | 'updated_at'>): Member {
  if (!db) throw new Error('Database not initialized');
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const serialNo = data.serial_number !== undefined && data.serial_number > 0 ? data.serial_number : (data.turn_week || 1);
  db.run(
    `INSERT INTO members (id, scheme_id, serial_number, name, phone, notes, turn_week, weekly_commitment, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      data.scheme_id,
      serialNo,
      data.name.trim(),
      data.phone || '',
      data.notes || '',
      data.turn_week || 1,
      data.weekly_commitment || 0,
      data.status || 'active',
      now,
      now,
    ]
  );
  saveDbToDisk();
  return {
    id,
    ...data,
    serial_number: serialNo,
    weekly_commitment: data.weekly_commitment || 0,
    created_at: now,
    updated_at: now,
  };
}

export function bulkCreateMembers(schemeId: string, names: string[], startingTurn: number = 1, defaultCommitment: number = 0): Member[] {
  if (!db) throw new Error('Database not initialized');
  const createdMembers: Member[] = [];
  let seq = startingTurn;
  const now = new Date().toISOString();

  for (const rawLine of names) {
    const line = rawLine.trim();
    if (!line) continue;

    // Check if format is "Name - Amount" or "Name: Amount" or "Name, Amount"
    let parsedName = line;
    let customCommitment = defaultCommitment;
    const match = line.match(/^(.*?)(?:[-:–|,]\s*₹?\s*(\d+(?:\.\d+)?))$/);
    if (match && match[2]) {
      parsedName = match[1].trim();
      customCommitment = parseFloat(match[2]);
    }

    if (!parsedName) continue;

    const id = crypto.randomUUID();
    db.run(
      `INSERT INTO members (id, scheme_id, serial_number, name, phone, notes, turn_week, weekly_commitment, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, schemeId, seq, parsedName, '', '', seq, customCommitment, 'active', now, now]
    );
    createdMembers.push({
      id,
      scheme_id: schemeId,
      serial_number: seq,
      name: parsedName,
      phone: '',
      notes: '',
      turn_week: seq,
      weekly_commitment: customCommitment,
      status: 'active',
      created_at: now,
      updated_at: now,
    });
    seq++;
  }
  saveDbToDisk();
  return createdMembers;
}

export function updateMember(id: string, updates: Partial<Member>): Member {
  if (!db) throw new Error('Database not initialized');
  const stmt = db.prepare(`SELECT * FROM members WHERE id = ?`);
  stmt.bind([id]);
  if (!stmt.step()) {
    stmt.free();
    throw new Error(`Member not found with ID ${id}`);
  }
  const existing = stmt.getAsObject() as unknown as Member;
  stmt.free();

  const updated: Member = {
    ...existing,
    ...updates,
    updated_at: new Date().toISOString(),
  };

  const serialNo = updated.serial_number !== undefined ? updated.serial_number : (existing.serial_number || existing.turn_week || 1);

  db.run(
    `UPDATE members SET serial_number = ?, name = ?, phone = ?, notes = ?, turn_week = ?, weekly_commitment = ?, status = ?, updated_at = ? WHERE id = ?`,
    [
      serialNo,
      updated.name,
      updated.phone || '',
      updated.notes || '',
      updated.turn_week,
      updated.weekly_commitment || 0,
      updated.status,
      updated.updated_at,
      id,
    ]
  );
  saveDbToDisk();
  return updated;
}

export function deleteMember(id: string): boolean {
  if (!db) return false;
  db.run(`DELETE FROM contributions WHERE member_id = ?`, [id]);
  db.run(`DELETE FROM payouts WHERE member_id = ?`, [id]);
  db.run(`DELETE FROM members WHERE id = ?`, [id]);
  saveDbToDisk();
  return true;
}

// ================= CONTRIBUTION REPOSITORY =================

export function getContributions(schemeId: string): Contribution[] {
  if (!db) return [];
  const stmt = db.prepare(`SELECT * FROM contributions WHERE scheme_id = ? ORDER BY week_number ASC`);
  stmt.bind([schemeId]);
  const results: Contribution[] = [];
  while (stmt.step()) {
    results.push(stmt.getAsObject() as unknown as Contribution);
  }
  stmt.free();
  return results;
}

function saveContributionInternal(data: Omit<Contribution, 'id' | 'updated_at'>, now: string): Contribution {
  if (!db) throw new Error('Database not initialized');
  
  // Check if exists
  const checkStmt = db.prepare(
    `SELECT id FROM contributions WHERE scheme_id = ? AND member_id = ? AND week_number = ?`
  );
  checkStmt.bind([data.scheme_id, data.member_id, data.week_number]);
  
  let id = '';
  if (checkStmt.step()) {
    id = (checkStmt.getAsObject() as { id: string }).id;
    checkStmt.free();
    db.run(
      `UPDATE contributions SET amount_paid = ?, date_paid = ?, status = ?, remarks = ?, updated_at = ? WHERE id = ?`,
      [data.amount_paid, data.date_paid, data.status, data.remarks || '', now, id]
    );
  } else {
    checkStmt.free();
    id = crypto.randomUUID();
    db.run(
      `INSERT INTO contributions (id, scheme_id, member_id, week_number, amount_paid, date_paid, status, remarks, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, data.scheme_id, data.member_id, data.week_number, data.amount_paid, data.date_paid, data.status, data.remarks || '', now]
    );
  }
  return {
    id,
    ...data,
    updated_at: now,
  };
}

export function saveContribution(data: Omit<Contribution, 'id' | 'updated_at'>): Contribution {
  const now = new Date().toISOString();
  const res = saveContributionInternal(data, now);
  saveDbToDisk('Updated contribution');
  return res;
}

export function batchSaveContributions(items: Omit<Contribution, 'id' | 'updated_at'>[]): Contribution[] {
  if (!db) throw new Error('Database not initialized');
  const now = new Date().toISOString();
  const saved: Contribution[] = [];
  
  db.run('BEGIN TRANSACTION');
  try {
    for (const item of items) {
      saved.push(saveContributionInternal(item, now));
    }
    db.run('COMMIT');
  } catch (err) {
    db.run('ROLLBACK');
    throw err;
  }

  saveDbToDisk(`Batch saved ${items.length} contributions`);
  return saved;
}

// ================= PAYOUT REPOSITORY =================

export function getPayouts(schemeId: string): Payout[] {
  if (!db) return [];
  const stmt = db.prepare(`SELECT * FROM payouts WHERE scheme_id = ? ORDER BY turn_week ASC`);
  stmt.bind([schemeId]);
  const results: Payout[] = [];
  while (stmt.step()) {
    results.push(stmt.getAsObject() as unknown as Payout);
  }
  stmt.free();
  return results;
}

export function savePayout(data: Omit<Payout, 'id' | 'updated_at'>): Payout {
  if (!db) throw new Error('Database not initialized');
  const now = new Date().toISOString();
  
  const checkStmt = db.prepare(`SELECT id FROM payouts WHERE scheme_id = ? AND member_id = ?`);
  checkStmt.bind([data.scheme_id, data.member_id]);
  
  let id = '';
  if (checkStmt.step()) {
    id = (checkStmt.getAsObject() as { id: string }).id;
    checkStmt.free();
    db.run(
      `UPDATE payouts SET turn_week = ?, total_paid_so_far = ?, interest_percentage = ?, interest_amount = ?, admin_fee = ?, final_payout_amount = ?, payout_date = ?, status = ?, notes = ?, updated_at = ? WHERE id = ?`,
      [data.turn_week, data.total_paid_so_far, data.interest_percentage || 0, data.interest_amount, data.admin_fee || 0, data.final_payout_amount, data.payout_date, data.status, data.notes || '', now, id]
    );
  } else {
    checkStmt.free();
    id = crypto.randomUUID();
    db.run(
      `INSERT INTO payouts (id, scheme_id, member_id, turn_week, total_paid_so_far, interest_percentage, interest_amount, admin_fee, final_payout_amount, payout_date, status, notes, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, data.scheme_id, data.member_id, data.turn_week, data.total_paid_so_far, data.interest_percentage || 0, data.interest_amount, data.admin_fee || 0, data.final_payout_amount, data.payout_date, data.status, data.notes || '', now]
    );
  }
  saveDbToDisk();
  return {
    id,
    ...data,
    updated_at: now,
  };
}

export function deletePayout(id: string): boolean {
  if (!db) return false;
  db.run(`DELETE FROM payouts WHERE id = ?`, [id]);
  saveDbToDisk();
  return true;
}

// ================= BACKUP & RESTORE =================

export async function backupDatabase(targetPath?: string): Promise<{ success: boolean; filePath?: string; error?: string }> {
  try {
    saveDbToDisk();
    const currentDbPath = getDbPath();
    let destPath = targetPath;
    
    if (!destPath) {
      const backupDir = path.join(path.dirname(currentDbPath), 'backups');
      if (!fs.existsSync(backupDir)) {
        fs.mkdirSync(backupDir, { recursive: true });
      }
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      destPath = path.join(backupDir, `bhishi_backup_${timestamp}.db`);
    }

    fs.copyFileSync(currentDbPath, destPath);
    return { success: true, filePath: destPath };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function restoreDatabase(backupFilePath: string): Promise<{ success: boolean; error?: string }> {
  try {
    if (!fs.existsSync(backupFilePath)) {
      return { success: false, error: 'Backup file does not exist.' };
    }

    // Cancel all in-flight timers and clear buffers to prevent stale overwrites
    if (diskSaveTimer) {
      clearTimeout(diskSaveTimer);
      diskSaveTimer = null;
    }
    if (backupTimer) {
      clearTimeout(backupTimer);
      backupTimer = null;
    }
    pendingBackupBuffer = null;
    pendingBackupReason = undefined;

    const fileBuffer = fs.readFileSync(backupFilePath);
    const SQL = await initSqlJs();
    const testDb = new SQL.Database(fileBuffer);
    
    // Quick validation of schema integrity
    const testStmt = testDb.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='schemes'");
    const valid = testStmt.step();
    testStmt.free();
    if (!valid) {
      testDb.close();
      return { success: false, error: 'Invalid backup file: schemes table not found.' };
    }

    // Replace in-memory db
    if (db) db.close();
    db = testDb;
    db.run('PRAGMA foreign_keys = ON;');
    
    // Save to active db file atomically
    const currentDbPath = getDbPath();
    writeAtomicFileSync(currentDbPath, fileBuffer);

    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

// ================= EXCEL EXPORT =================

export async function exportSchemeToExcel(schemeId: string, targetPath?: string): Promise<{ success: boolean; filePath?: string; error?: string }> {
  try {
    const scheme = getSchemeById(schemeId);
    if (!scheme) return { success: false, error: 'Scheme not found' };

    const members = getMembers(schemeId);
    const contributions = getContributions(schemeId);
    const payouts = getPayouts(schemeId);

    // 1. Overview Sheet
    const overviewData = [
      ['Scheme Name', scheme.name],
      ['Total Weeks', scheme.total_weeks],
      ['Weekly Contribution', scheme.contribution_amount],
      ['Start Date', scheme.start_date],
      ['Status', scheme.status],
      ['Total Members', members.length],
      ['Export Date', new Date().toLocaleString()],
    ];
    const wsOverview = XLSX.utils.aoa_to_sheet(overviewData);

    // 2. Register Grid Sheet (Members as rows, weeks as columns)
    const weekRecords = getSchemeWeeks(schemeId);
    const weekDateMap = new Map(weekRecords.map(wr => [wr.week_number, wr.week_date]));

    const headerRow = ['Sr. No.', 'Member Name', 'Agreed / Wk', 'Phone'];
    for (let w = 1; w <= scheme.total_weeks; w++) {
      const d = weekDateMap.get(w);
      headerRow.push(d ? `Week ${w} (${d})` : `Week ${w}`);
    }
    headerRow.push('Total Paid');
    headerRow.push('Target Total');
    headerRow.push('Balance / Deficit');

    const contribMap = new Map<string, Contribution>();
    for (const c of contributions) {
      contribMap.set(`${c.member_id}_${c.week_number}`, c);
    }

    const gridRows: any[][] = [headerRow];
    let grandExpected = 0;

    for (const m of members) {
      const weeklyRate = (m.weekly_commitment && m.weekly_commitment > 0) ? m.weekly_commitment : scheme.contribution_amount;
      const expectedTotal = scheme.total_weeks * weeklyRate;
      grandExpected += expectedTotal;

      const row: any[] = [m.serial_number || m.turn_week, m.name, weeklyRate, m.phone || ''];
      let memberTotal = 0;
      for (let w = 1; w <= scheme.total_weeks; w++) {
        const c = contribMap.get(`${m.id}_${w}`);
        const amt = c ? c.amount_paid : 0;
        memberTotal += amt;
        row.push(amt > 0 ? amt : '-');
      }
      row.push(memberTotal);
      row.push(expectedTotal);
      row.push(memberTotal - expectedTotal);
      gridRows.push(row);
    }

    // Weekly Column Totals
    const totalsRow: any[] = ['TOTALS', '', '', ''];
    let grandTotal = 0;
    for (let w = 1; w <= scheme.total_weeks; w++) {
      let weekSum = 0;
      for (const m of members) {
        const c = contribMap.get(`${m.id}_${w}`);
        if (c && c.amount_paid) weekSum += c.amount_paid;
      }
      totalsRow.push(weekSum);
      grandTotal += weekSum;
    }
    totalsRow.push(grandTotal);
    totalsRow.push(grandExpected);
    totalsRow.push(grandTotal - grandExpected);
    gridRows.push(totalsRow);

    const wsGrid = XLSX.utils.aoa_to_sheet(gridRows);

    // 3. Payouts Sheet
    const payoutRows: any[][] = [
      ['Book #', 'Member Name', 'Base Amount', 'Interest (%)', 'Interest (₹)', 'Final Payout Amount', 'Payout Date', 'Status', 'Notes']
    ];
    for (const m of members) {
      const p = payouts.find(p => p.member_id === m.id);
      if (p) {
        payoutRows.push([
          p.turn_week,
          m.name,
          p.total_paid_so_far,
          p.interest_percentage || 0,
          p.interest_amount,
          p.final_payout_amount,
          p.payout_date,
          p.status,
          p.notes || ''
        ]);
      } else {
        payoutRows.push([
          m.turn_week,
          m.name,
          '-',
          '-',
          '-',
          '-',
          'Not Payout Yet',
          ''
        ]);
      }
    }
    const wsPayouts = XLSX.utils.aoa_to_sheet(payoutRows);

    // Assemble Workbook
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, wsOverview, 'Scheme Overview');
    XLSX.utils.book_append_sheet(wb, wsGrid, 'Contribution Register');
    XLSX.utils.book_append_sheet(wb, wsPayouts, 'Payouts');

    let exportPath = targetPath;
    if (!exportPath) {
      const exportDir = path.join(path.dirname(getDbPath()), 'exports');
      if (!fs.existsSync(exportDir)) {
        fs.mkdirSync(exportDir, { recursive: true });
      }
      const safeName = scheme.name.replace(/[^a-zA-Z0-9_-]/g, '_');
      const timestamp = new Date().toISOString().slice(0, 10);
      exportPath = path.join(exportDir, `${safeName}_Register_${timestamp}.xlsx`);
    }

    XLSX.writeFile(wb, exportPath);
    return { success: true, filePath: exportPath };
  } catch (err: any) {
    if (err && (err.code === 'EBUSY' || (err.message && err.message.toLowerCase().includes('busy')))) {
      return {
        success: false,
        error: 'The Excel file is currently open in Microsoft Excel or another application. Please close the file and retry.',
      };
    }
    return { success: false, error: err.message };
  }
}

// ================= MONTHLY RECURRING DEPOSIT (RD) REPOSITORIES =================

// --- RD SCHEMES ---
export function getRdSchemes(): RdScheme[] {
  if (!db) return [];
  const stmt = db.prepare(`SELECT * FROM rd_schemes ORDER BY created_at DESC`);
  const results: RdScheme[] = [];
  while (stmt.step()) {
    results.push(stmt.getAsObject() as unknown as RdScheme);
  }
  stmt.free();
  return results;
}

export function createRdScheme(data: Omit<RdScheme, 'id' | 'created_at' | 'updated_at'>): RdScheme {
  if (!db) throw new Error('Database not initialized');
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  db.run(
    `INSERT INTO rd_schemes (id, name, tenure_months, annual_interest_rate, compounding_frequency, start_date, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      data.name,
      data.tenure_months,
      data.annual_interest_rate,
      data.compounding_frequency || 'monthly',
      data.start_date,
      data.status || 'active',
      now,
      now,
    ]
  );

  saveDbToDisk('Created Monthly RD Scheme: ' + data.name);
  return {
    id,
    ...data,
    created_at: now,
    updated_at: now,
  };
}

export function updateRdScheme(id: string, data: Partial<RdScheme>): RdScheme {
  if (!db) throw new Error('Database not initialized');
  const now = new Date().toISOString();
  const stmt = db.prepare(`SELECT * FROM rd_schemes WHERE id = ?`);
  stmt.bind([id]);
  if (!stmt.step()) {
    stmt.free();
    throw new Error('RD Scheme not found');
  }
  const current = stmt.getAsObject() as unknown as RdScheme;
  stmt.free();

  const updated: RdScheme = { ...current, ...data, updated_at: now };
  db.run(
    `UPDATE rd_schemes SET name = ?, tenure_months = ?, annual_interest_rate = ?, compounding_frequency = ?, start_date = ?, status = ?, updated_at = ? WHERE id = ?`,
    [
      updated.name,
      updated.tenure_months,
      updated.annual_interest_rate,
      updated.compounding_frequency,
      updated.start_date,
      updated.status,
      now,
      id,
    ]
  );

  saveDbToDisk('Updated Monthly RD Scheme: ' + updated.name);
  return updated;
}

export function deleteRdScheme(id: string): boolean {
  if (!db) return false;
  db.run(`DELETE FROM rd_settlements WHERE rd_scheme_id = ?`, [id]);
  db.run(`DELETE FROM rd_installments WHERE rd_scheme_id = ?`, [id]);
  db.run(`DELETE FROM rd_accounts WHERE rd_scheme_id = ?`, [id]);
  db.run(`DELETE FROM rd_schemes WHERE id = ?`, [id]);
  saveDbToDisk('Deleted Monthly RD Scheme: ' + id);
  return true;
}

// --- RD ACCOUNTS (MEMBERS) ---
export function getRdAccounts(rdSchemeId: string): RdAccount[] {
  if (!db) return [];
  const stmt = db.prepare(`SELECT * FROM rd_accounts WHERE rd_scheme_id = ? ORDER BY account_number ASC`);
  stmt.bind([rdSchemeId]);
  const results: RdAccount[] = [];
  while (stmt.step()) {
    results.push(stmt.getAsObject() as unknown as RdAccount);
  }
  stmt.free();
  return results;
}

function insertRdAccountInternal(data: Omit<RdAccount, 'id' | 'created_at' | 'updated_at'>, now: string): RdAccount {
  if (!db) throw new Error('Database not initialized');
  const id = crypto.randomUUID();

  db.run(
    `INSERT INTO rd_accounts (id, rd_scheme_id, account_number, member_name, phone, address, nominee_name, nominee_relation, monthly_amount, start_date, tenure_months, interest_rate, expected_maturity_amount, status, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      data.rd_scheme_id,
      data.account_number,
      data.member_name,
      data.phone || '',
      data.address || '',
      data.nominee_name || '',
      data.nominee_relation || '',
      data.monthly_amount || 0,
      data.start_date,
      data.tenure_months,
      data.interest_rate,
      data.expected_maturity_amount || 0,
      data.status || 'active',
      data.notes || '',
      now,
      now,
    ]
  );

  return {
    id,
    ...data,
    created_at: now,
    updated_at: now,
  };
}

export function createRdAccount(data: Omit<RdAccount, 'id' | 'created_at' | 'updated_at'>): RdAccount {
  if (!db) throw new Error('Database not initialized');
  const cleanAccNum = data.account_number.trim();
  const checkStmt = db.prepare(`SELECT id FROM rd_accounts WHERE rd_scheme_id = ? AND account_number = ?`);
  checkStmt.bind([data.rd_scheme_id, cleanAccNum]);
  if (checkStmt.step()) {
    checkStmt.free();
    throw new Error(`Account number "${cleanAccNum}" already exists in this RD scheme.`);
  }
  checkStmt.free();

  const now = new Date().toISOString();
  const acc = insertRdAccountInternal({ ...data, account_number: cleanAccNum }, now);
  saveDbToDisk('Created RD Account: ' + acc.account_number);
  return acc;
}

export function bulkAddRdAccounts(accounts: Omit<RdAccount, 'id' | 'created_at' | 'updated_at'>[]): RdAccount[] {
  if (!db) throw new Error('Database not initialized');
  const now = new Date().toISOString();
  const created: RdAccount[] = [];

  db.run('BEGIN TRANSACTION');
  try {
    for (const acc of accounts) {
      created.push(insertRdAccountInternal(acc, now));
    }
    db.run('COMMIT');
  } catch (err) {
    db.run('ROLLBACK');
    throw err;
  }

  saveDbToDisk(`Bulk added ${created.length} RD Accounts`);
  return created;
}

export function updateRdAccount(id: string, data: Partial<RdAccount>): RdAccount {
  if (!db) throw new Error('Database not initialized');
  const now = new Date().toISOString();
  const stmt = db.prepare(`SELECT * FROM rd_accounts WHERE id = ?`);
  stmt.bind([id]);
  if (!stmt.step()) {
    stmt.free();
    throw new Error('RD Account not found');
  }
  const current = stmt.getAsObject() as unknown as RdAccount;
  stmt.free();

  if (data.account_number && data.account_number.trim() !== current.account_number) {
    const cleanAccNum = data.account_number.trim();
    const checkStmt = db.prepare(`SELECT id FROM rd_accounts WHERE rd_scheme_id = ? AND account_number = ? AND id != ?`);
    checkStmt.bind([current.rd_scheme_id, cleanAccNum, id]);
    if (checkStmt.step()) {
      checkStmt.free();
      throw new Error(`Account number "${cleanAccNum}" already exists in this RD scheme.`);
    }
    checkStmt.free();
  }

  const updated: RdAccount = { ...current, ...data, updated_at: now };
  db.run(
    `UPDATE rd_accounts SET account_number = ?, member_name = ?, phone = ?, address = ?, nominee_name = ?, nominee_relation = ?, monthly_amount = ?, start_date = ?, tenure_months = ?, interest_rate = ?, expected_maturity_amount = ?, status = ?, notes = ?, updated_at = ? WHERE id = ?`,
    [
      updated.account_number,
      updated.member_name,
      updated.phone || '',
      updated.address || '',
      updated.nominee_name || '',
      updated.nominee_relation || '',
      updated.monthly_amount,
      updated.start_date,
      updated.tenure_months,
      updated.interest_rate,
      updated.expected_maturity_amount,
      updated.status,
      updated.notes || '',
      now,
      id,
    ]
  );

  saveDbToDisk('Updated RD Account: ' + updated.account_number);
  return updated;
}

export function deleteRdAccount(id: string): boolean {
  if (!db) return false;
  db.run(`DELETE FROM rd_settlements WHERE account_id = ?`, [id]);
  db.run(`DELETE FROM rd_installments WHERE account_id = ?`, [id]);
  db.run(`DELETE FROM rd_accounts WHERE id = ?`, [id]);
  saveDbToDisk('Deleted RD Account: ' + id);
  return true;
}

// --- RD INSTALLMENTS (COLLECTIONS) ---
export function getRdInstallments(rdSchemeId: string): RdInstallment[] {
  if (!db) return [];
  const stmt = db.prepare(`SELECT * FROM rd_installments WHERE rd_scheme_id = ? ORDER BY month_number ASC`);
  stmt.bind([rdSchemeId]);
  const results: RdInstallment[] = [];
  while (stmt.step()) {
    results.push(stmt.getAsObject() as unknown as RdInstallment);
  }
  stmt.free();
  return results;
}

function saveRdInstallmentInternal(data: Omit<RdInstallment, 'id' | 'updated_at'>, now: string): RdInstallment {
  if (!db) throw new Error('Database not initialized');

  const checkStmt = db.prepare(
    `SELECT id FROM rd_installments WHERE rd_scheme_id = ? AND account_id = ? AND month_number = ?`
  );
  checkStmt.bind([data.rd_scheme_id, data.account_id, data.month_number]);

  let id = '';
  if (checkStmt.step()) {
    id = (checkStmt.getAsObject() as { id: string }).id;
    checkStmt.free();
    db.run(
      `UPDATE rd_installments SET month_label = ?, due_date = ?, paid_date = ?, amount_due = ?, amount_paid = ?, penalty_amount = ?, status = ?, mode = ?, remarks = ?, updated_at = ? WHERE id = ?`,
      [
        data.month_label,
        data.due_date,
        data.paid_date || '',
        data.amount_due,
        data.amount_paid,
        data.penalty_amount || 0,
        data.status,
        data.mode || 'Cash',
        data.remarks || '',
        now,
        id,
      ]
    );
  } else {
    checkStmt.free();
    id = crypto.randomUUID();
    db.run(
      `INSERT INTO rd_installments (id, rd_scheme_id, account_id, month_number, month_label, due_date, paid_date, amount_due, amount_paid, penalty_amount, status, mode, remarks, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.rd_scheme_id,
        data.account_id,
        data.month_number,
        data.month_label,
        data.due_date,
        data.paid_date || '',
        data.amount_due,
        data.amount_paid,
        data.penalty_amount || 0,
        data.status,
        data.mode || 'Cash',
        data.remarks || '',
        now,
      ]
    );
  }

  return {
    id,
    ...data,
    updated_at: now,
  };
}

export function saveRdInstallment(data: Omit<RdInstallment, 'id' | 'updated_at'>): RdInstallment {
  const now = new Date().toISOString();
  const inst = saveRdInstallmentInternal(data, now);
  saveDbToDisk('Updated RD Installment');
  return inst;
}

export function batchSaveRdInstallments(items: Omit<RdInstallment, 'id' | 'updated_at'>[]): RdInstallment[] {
  if (!db) throw new Error('Database not initialized');
  const now = new Date().toISOString();
  const saved: RdInstallment[] = [];

  db.run('BEGIN TRANSACTION');
  try {
    for (const item of items) {
      saved.push(saveRdInstallmentInternal(item, now));
    }
    db.run('COMMIT');
  } catch (err) {
    db.run('ROLLBACK');
    throw err;
  }

  saveDbToDisk(`Batch saved ${items.length} RD installments`);
  return saved;
}

// --- RD SETTLEMENTS (MATURITY / PREMATURE DISBURSEMENT) ---
export function getRdSettlements(rdSchemeId: string): RdSettlement[] {
  if (!db) return [];
  const stmt = db.prepare(`SELECT * FROM rd_settlements WHERE rd_scheme_id = ? ORDER BY settlement_date DESC`);
  stmt.bind([rdSchemeId]);
  const results: RdSettlement[] = [];
  while (stmt.step()) {
    results.push(stmt.getAsObject() as unknown as RdSettlement);
  }
  stmt.free();
  return results;
}

export function saveRdSettlement(data: Omit<RdSettlement, 'id' | 'created_at' | 'updated_at'>): RdSettlement {
  if (!db) throw new Error('Database not initialized');
  const now = new Date().toISOString();

  const checkStmt = db.prepare(
    `SELECT id FROM rd_settlements WHERE rd_scheme_id = ? AND account_id = ?`
  );
  checkStmt.bind([data.rd_scheme_id, data.account_id]);

  let id = '';
  if (checkStmt.step()) {
    id = (checkStmt.getAsObject() as { id: string }).id;
    checkStmt.free();
    db.run(
      `UPDATE rd_settlements SET settlement_date = ?, settlement_type = ?, total_principal_paid = ?, total_interest_paid = ?, penalty_deducted = ?, final_settlement_amount = ?, payment_mode = ?, remarks = ?, updated_at = ? WHERE id = ?`,
      [
        data.settlement_date,
        data.settlement_type,
        data.total_principal_paid,
        data.total_interest_paid,
        data.penalty_deducted || 0,
        data.final_settlement_amount,
        data.payment_mode || 'Cash',
        data.remarks || '',
        now,
        id,
      ]
    );
  } else {
    checkStmt.free();
    id = crypto.randomUUID();
    db.run(
      `INSERT INTO rd_settlements (id, rd_scheme_id, account_id, settlement_date, settlement_type, total_principal_paid, total_interest_paid, penalty_deducted, final_settlement_amount, payment_mode, remarks, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.rd_scheme_id,
        data.account_id,
        data.settlement_date,
        data.settlement_type,
        data.total_principal_paid,
        data.total_interest_paid,
        data.penalty_deducted || 0,
        data.final_settlement_amount,
        data.payment_mode || 'Cash',
        data.remarks || '',
        now,
        now,
      ]
    );
  }

  // Also update account status to 'matured' or 'closed'
  const newAccountStatus = data.settlement_type === 'maturity' ? 'matured' : 'closed';
  db.run(`UPDATE rd_accounts SET status = ?, updated_at = ? WHERE id = ?`, [newAccountStatus, now, data.account_id]);

  saveDbToDisk('Saved RD Settlement: ' + data.settlement_type);
  return {
    id,
    ...data,
    created_at: now,
    updated_at: now,
  };
}

export function deleteRdSettlement(id: string): boolean {
  if (!db) return false;
  const stmt = db.prepare(`SELECT account_id FROM rd_settlements WHERE id = ?`);
  stmt.bind([id]);
  let accountId: string | null = null;
  if (stmt.step()) {
    accountId = (stmt.getAsObject() as { account_id: string }).account_id;
  }
  stmt.free();

  db.run(`DELETE FROM rd_settlements WHERE id = ?`, [id]);

  if (accountId) {
    const now = new Date().toISOString();
    db.run(`UPDATE rd_accounts SET status = 'active', updated_at = ? WHERE id = ?`, [now, accountId]);
  }

  saveDbToDisk('Deleted RD Settlement: ' + id);
  return true;
}

