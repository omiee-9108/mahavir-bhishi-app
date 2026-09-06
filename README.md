# Offline Bhishi Register Desktop Application

A 100% offline, admin-only desktop application designed for managing **Bhishi** (weekly rotating savings schemes / chit funds). Designed to replace physical paper registers with a digital spreadsheet ledger that preserves manual money entry while automating all arithmetic and totals.

---

## Key Features & Core Philosophy

1. **Digital Register (Not Automation Engine)**:
   - Every contribution and interest entry is typed in manually by the admin.
   - The app organizes data cleanly and automatically calculates arithmetic:
     - **Row Totals**: Total paid by each member so far.
     - **Column Totals**: Total amount collected in any given week.
     - **Grand Total**: Total collected across all members and weeks.
     - **Deficit / Balance**: Tracks members who are behind on payments.

2. **Manual Flat Interest at Payout Time**:
   - Interest is **never auto-calculated** by formulas or compounding.
   - When a member receives the pot, the app displays their auto-calculated total contributions so far.
   - The admin types in the flat interest amount (e.g., ₹2,500).
   - The app computes the final sum: `Total Paid + Manual Interest = Final Payout`.

3. **Spreadsheet-Like Register Grid**:
   - Rows = Members, Columns = Weeks (1 to N).
   - Frozen/sticky headers (Weeks) and frozen left columns (Turn # and Member Name).
   - Color-coded payment badges (Green for Paid, Yellow for Partial, Red for Unpaid).
   - Quick-edit cell popovers for fast entry with keyboard navigation.
   - One-click "Fill Standard Week" button for fast weekly rounds.

4. **100% Offline & Single-Machine**:
   - Zero internet access required. No APIs, no cloud sync, no customer logins.
   - Embedded local SQLite database (`bhishi_register.db`) that persists data across sessions.

5. **Backup, Restore & Excel Export**:
   - **Backup Database**: Creates an instant timestamped copy of `bhishi_register.db` to any selected folder or USB drive.
   - **Restore Database**: Restores all data from a selected `.db` backup file with schema integrity checks.
   - **Export to Excel (.xlsx)**: Generates a complete multi-tab workbook including Scheme Overview, the entire Contribution Register Matrix, and Payout records.
   - **Print Register**: Dedicated `@media print` layout for printing clean physical paper registers and member passbooks.

---

## Project Structure

```
bhishi-register-app/
├── src/
│   ├── main/
│   │   ├── index.ts               # Electron main process & window management
│   │   ├── database.ts            # SQLite database engine (sql.js) & direct disk persistence
│   │   └── ipc-handlers.ts        # IPC bridge for schemes, members, contributions, backups
│   ├── preload/
│   │   └── preload.ts             # Secure contextBridge API for the renderer
│   └── renderer/
│       ├── components/
│       │   ├── Navbar.tsx             # Header with scheme switcher and navigation tabs
│       │   ├── RegisterGrid.tsx       # Spreadsheet matrix with sticky rows/columns & totals
│       │   ├── CellEditorDialog.tsx   # Fast money & status input dialog
│       │   ├── SchemeModal.tsx        # Create & edit scheme settings
│       │   ├── MemberManager.tsx      # Add members (single & bulk paste), turn reordering
│       │   ├── PayoutModal.tsx        # Manual flat interest input & payout receipting
│       │   ├── ReportsView.tsx        # Scheme summary, defaulters audit & member passbook
│       │   └── BackupRestoreModal.tsx # Offline database backup, restore, and Excel export
│       ├── hooks/
│       │   └── useBhishiData.ts       # React state & sync hook with Electron IPC
│       ├── utils/
│       │   ├── currency.ts            # Indian currency (₹) formatting & parsing
│       │   └── date.ts                # Date formatting helpers
│       ├── App.tsx                    # Main layout and tab orchestrator
│       ├── index.css                  # Modern dark register styling & print stylesheets
│       └── main.tsx                   # React root entry point
├── package.json
├── electron-builder.json5         # Windows NSIS installer & portable .exe configuration
├── vite.config.ts
└── tsconfig.json
```

---

## How to Run & Build

### Prerequisites
- Node.js (v18+) and npm

### 1. Run in Development Mode
To launch the desktop application locally with live reload:
```bash
npm run electron:dev
```
Or start the compiled desktop app directly:
```bash
npm run build
npm start
```

### 2. Build Windows Executable (.exe)
To package the application for Windows (generates an NSIS installer and standalone portable `.exe` inside the `release/` folder):
```bash
npm run dist:win
```

### 3. Run Web / Browser Mode
You can also preview the UI directly in any web browser:
```bash
npm run dev
```

---

## Data Safety & Storage Location

- The primary SQLite database file is named `bhishi_register.db` and is stored locally in the operating system's standard user data directory.
- All writes are committed to disk instantly on every entry.
- Backups can be copied to external storage (e.g. pen drive / USB) at any time from the **Data & Backup** tab.
