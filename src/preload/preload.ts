import { contextBridge, ipcRenderer } from 'electron';
import { ElectronAPI } from '../types';

const api: ElectronAPI = {
  // Scheme operations
  getSchemes: () => ipcRenderer.invoke('scheme:getAll'),
  getSchemeById: (id: string) => ipcRenderer.invoke('scheme:getById', id),
  createScheme: (data) => ipcRenderer.invoke('scheme:create', data),
  updateScheme: (id, updates) => ipcRenderer.invoke('scheme:update', id, updates),
  deleteScheme: (id) => ipcRenderer.invoke('scheme:delete', id),

  // Week Date operations
  getSchemeWeeks: (schemeId: string) => ipcRenderer.invoke('week:getAll', schemeId),
  setSchemeWeekDate: (schemeId: string, weekNumber: number, weekDate: string) =>
    ipcRenderer.invoke('week:setDate', schemeId, weekNumber, weekDate),
  bulkSetSchemeWeekDates: (schemeId: string, weeks) =>
    ipcRenderer.invoke('week:bulkSetDates', schemeId, weeks),

  // Member operations
  getMembers: (schemeId: string) => ipcRenderer.invoke('member:getAll', schemeId),
  createMember: (data) => ipcRenderer.invoke('member:create', data),
  bulkCreateMembers: (schemeId: string, names: string[], startingTurn?: number, defaultCommitment?: number) =>
    ipcRenderer.invoke('member:bulkCreate', schemeId, names, startingTurn, defaultCommitment),
  updateMember: (id, updates) => ipcRenderer.invoke('member:update', id, updates),
  deleteMember: (id) => ipcRenderer.invoke('member:delete', id),

  // Contribution operations
  getContributions: (schemeId: string) => ipcRenderer.invoke('contribution:getAll', schemeId),
  saveContribution: (data) => ipcRenderer.invoke('contribution:save', data),
  batchSaveContributions: (items) => ipcRenderer.invoke('contribution:batchSave', items),

  // Payout operations
  getPayouts: (schemeId: string) => ipcRenderer.invoke('payout:getAll', schemeId),
  savePayout: (data) => ipcRenderer.invoke('payout:save', data),
  deletePayout: (id) => ipcRenderer.invoke('payout:delete', id),

  // Backup and Restore
  backupDatabase: () => ipcRenderer.invoke('system:backupDatabase'),
  restoreDatabase: () => ipcRenderer.invoke('system:restoreDatabase'),
  exportToExcel: (schemeId: string) => ipcRenderer.invoke('system:exportExcel', schemeId),
  getDatabasePath: () => ipcRenderer.invoke('system:getDatabasePath'),
  getAutoBackupStatus: () => ipcRenderer.invoke('backup:getAutoBackupStatus'),
  openBackupFolder: () => ipcRenderer.invoke('backup:openBackupFolder'),
  openAppFolder: () => ipcRenderer.invoke('system:openAppFolder'),
  restoreSpecificSnapshot: (filePath) => ipcRenderer.invoke('backup:restoreSpecificSnapshot', filePath),

  // --- Monthly Recurring Deposit (RD) ---
  getRdSchemes: () => ipcRenderer.invoke('rdScheme:getAll'),
  createRdScheme: (data) => ipcRenderer.invoke('rdScheme:create', data),
  updateRdScheme: (id, updates) => ipcRenderer.invoke('rdScheme:update', id, updates),
  deleteRdScheme: (id) => ipcRenderer.invoke('rdScheme:delete', id),

  getRdAccounts: (rdSchemeId) => ipcRenderer.invoke('rdAccount:getAll', rdSchemeId),
  createRdAccount: (data) => ipcRenderer.invoke('rdAccount:create', data),
  bulkAddRdAccounts: (accounts) => ipcRenderer.invoke('rdAccount:bulkAdd', accounts),
  updateRdAccount: (id, updates) => ipcRenderer.invoke('rdAccount:update', id, updates),
  deleteRdAccount: (id) => ipcRenderer.invoke('rdAccount:delete', id),

  getRdInstallments: (rdSchemeId) => ipcRenderer.invoke('rdInstallment:getAll', rdSchemeId),
  saveRdInstallment: (data) => ipcRenderer.invoke('rdInstallment:save', data),
  batchSaveRdInstallments: (items) => ipcRenderer.invoke('rdInstallment:batchSave', items),

  getRdSettlements: (rdSchemeId: string) => ipcRenderer.invoke('rdSettlement:getAll', rdSchemeId),
  saveRdSettlement: (data) => ipcRenderer.invoke('rdSettlement:save', data),
  deleteRdSettlement: (id) => ipcRenderer.invoke('rdSettlement:delete', id),
  showNotification: (title, body) => ipcRenderer.invoke('app:showNotification', { title, body }),
};

contextBridge.exposeInMainWorld('electronAPI', api);
