import { ipcMain, dialog, BrowserWindow, shell } from 'electron';
import * as path from 'path';
import * as db from './database';

let areHandlersRegistered = false;

export function registerIpcHandlers(): void {
  if (areHandlersRegistered) return;
  areHandlersRegistered = true;

  // Scheme handlers
  ipcMain.handle('scheme:getAll', async () => {
    return db.getSchemes();
  });

  ipcMain.handle('scheme:getById', async (_, id: string) => {
    return db.getSchemeById(id);
  });

  ipcMain.handle('scheme:create', async (_, data) => {
    return db.createScheme(data);
  });

  ipcMain.handle('scheme:update', async (_, id: string, updates) => {
    return db.updateScheme(id, updates);
  });

  ipcMain.handle('scheme:delete', async (_, id: string) => {
    return db.deleteScheme(id);
  });

  // Week Date handlers
  ipcMain.handle('week:getAll', async (_, schemeId: string) => {
    return db.getSchemeWeeks(schemeId);
  });

  ipcMain.handle('week:setDate', async (_, schemeId: string, weekNumber: number, weekDate: string) => {
    return db.setSchemeWeekDate(schemeId, weekNumber, weekDate);
  });

  ipcMain.handle('week:bulkSetDates', async (_, schemeId: string, weeks: { week_number: number; week_date: string }[]) => {
    return db.bulkSetSchemeWeekDates(schemeId, weeks);
  });

  // Member handlers
  ipcMain.handle('member:getAll', async (_, schemeId: string) => {
    return db.getMembers(schemeId);
  });

  ipcMain.handle('member:create', async (_, data) => {
    return db.createMember(data);
  });

  ipcMain.handle('member:bulkCreate', async (_, schemeId: string, names: string[], startingTurn?: number, defaultCommitment?: number) => {
    return db.bulkCreateMembers(schemeId, names, startingTurn, defaultCommitment);
  });

  ipcMain.handle('member:update', async (_, id: string, updates) => {
    return db.updateMember(id, updates);
  });

  ipcMain.handle('member:delete', async (_, id: string) => {
    return db.deleteMember(id);
  });

  // Contribution handlers
  ipcMain.handle('contribution:getAll', async (_, schemeId: string) => {
    return db.getContributions(schemeId);
  });

  ipcMain.handle('contribution:save', async (_, data) => {
    return db.saveContribution(data);
  });

  ipcMain.handle('contribution:batchSave', async (_, items) => {
    return db.batchSaveContributions(items);
  });

  // Payout handlers
  ipcMain.handle('payout:getAll', async (_, schemeId: string) => {
    return db.getPayouts(schemeId);
  });

  ipcMain.handle('payout:save', async (_, data) => {
    return db.savePayout(data);
  });

  ipcMain.handle('payout:delete', async (_, id: string) => {
    return db.deletePayout(id);
  });

  // Backup & Restore handlers
  ipcMain.handle('system:getDatabasePath', async () => {
    return db.getDbPath();
  });

  ipcMain.handle('system:backupDatabase', async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    let targetPath: string | undefined;

    if (win) {
      const result = await dialog.showSaveDialog(win, {
        title: 'Save Database Backup',
        defaultPath: `bhishi_backup_${new Date().toISOString().slice(0, 10)}.db`,
        filters: [{ name: 'SQLite Database', extensions: ['db', 'sqlite', 'sqlite3'] }]
      });

      if (result.canceled || !result.filePath) {
        return { success: false, error: 'Backup cancelled by user' };
      }
      targetPath = result.filePath;
    }

    return db.backupDatabase(targetPath);
  });

  ipcMain.handle('system:restoreDatabase', async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win) return { success: false, error: 'Window not found' };

    const result = await dialog.showOpenDialog(win, {
      title: 'Select Backup File to Restore',
      properties: ['openFile'],
      filters: [{ name: 'SQLite Database', extensions: ['db', 'sqlite', 'sqlite3'] }]
    });

    if (result.canceled || result.filePaths.length === 0) {
      return { success: false, error: 'Restore cancelled by user' };
    }

    return db.restoreDatabase(result.filePaths[0]);
  });

  ipcMain.handle('system:exportExcel', async (event, schemeId: string) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    const scheme = db.getSchemeById(schemeId);
    const safeName = scheme ? scheme.name.replace(/[^a-zA-Z0-9_-]/g, '_') : 'Bhishi';
    
    let targetPath: string | undefined;
    if (win) {
      const result = await dialog.showSaveDialog(win, {
        title: 'Export Scheme Register to Excel',
        defaultPath: `${safeName}_Register_${new Date().toISOString().slice(0, 10)}.xlsx`,
        filters: [{ name: 'Excel Workbook', extensions: ['xlsx'] }]
      });

      if (result.canceled || !result.filePath) {
        return { success: false, error: 'Export cancelled by user' };
      }
      targetPath = result.filePath;
    }

    return db.exportSchemeToExcel(schemeId, targetPath);
  });

  // Dedicated Auto-Backup Handlers
  ipcMain.handle('backup:getAutoBackupStatus', async () => {
    return db.getAutoBackupStatus();
  });

  ipcMain.handle('backup:openBackupFolder', async () => {
    const backupDir = db.getDedicatedBackupDir();
    const error = await shell.openPath(backupDir);
    return !error;
  });

  ipcMain.handle('system:openAppFolder', async () => {
    const appDir = path.resolve(__dirname, '../../');
    const error = await shell.openPath(appDir);
    return !error;
  });

  ipcMain.handle('backup:restoreSpecificSnapshot', async (_, filePath: string) => {
    return db.restoreDatabase(filePath);
  });

  // --- Monthly Recurring Deposit (RD) Handlers ---
  ipcMain.handle('rdScheme:getAll', async () => {
    return db.getRdSchemes();
  });

  ipcMain.handle('rdScheme:create', async (_, data) => {
    return db.createRdScheme(data);
  });

  ipcMain.handle('rdScheme:update', async (_, id, data) => {
    return db.updateRdScheme(id, data);
  });

  ipcMain.handle('rdScheme:delete', async (_, id) => {
    return db.deleteRdScheme(id);
  });

  ipcMain.handle('rdAccount:getAll', async (_, rdSchemeId) => {
    return db.getRdAccounts(rdSchemeId);
  });

  ipcMain.handle('rdAccount:create', async (_, data) => {
    return db.createRdAccount(data);
  });

  ipcMain.handle('rdAccount:bulkAdd', async (_, accounts) => {
    return db.bulkAddRdAccounts(accounts);
  });

  ipcMain.handle('rdAccount:update', async (_, id, data) => {
    return db.updateRdAccount(id, data);
  });

  ipcMain.handle('rdAccount:delete', async (_, id) => {
    return db.deleteRdAccount(id);
  });

  ipcMain.handle('rdInstallment:getAll', async (_, rdSchemeId) => {
    return db.getRdInstallments(rdSchemeId);
  });

  ipcMain.handle('rdInstallment:save', async (_, data) => {
    return db.saveRdInstallment(data);
  });

  ipcMain.handle('rdInstallment:batchSave', async (_, items) => {
    return db.batchSaveRdInstallments(items);
  });

  ipcMain.handle('rdSettlement:getAll', async (_, rdSchemeId) => {
    return db.getRdSettlements(rdSchemeId);
  });

  ipcMain.handle('rdSettlement:save', async (_, data) => {
    return db.saveRdSettlement(data);
  });

  ipcMain.handle('rdSettlement:delete', async (_, id) => {
    return db.deleteRdSettlement(id);
  });

  ipcMain.handle('app:showNotification', async (_, { title, body }: { title: string; body: string }) => {
    try {
      const { Notification } = require('electron');
      if (Notification && Notification.isSupported && Notification.isSupported()) {
        const notif = new Notification({
          title,
          body,
        });
        notif.show();
        return true;
      }
    } catch (e) {
      console.error('Notification error:', e);
    }
    return false;
  });
}
