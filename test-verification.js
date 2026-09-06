// Direct validation of SQLite database and arithmetic engine
const path = require('path');
const fs = require('fs');

async function runVerification() {
  console.log('--- STARTING BHISHI REGISTER VERIFICATION ---');

  // Load compiled database engine
  const dbModule = require('./dist-electron/main/database');
  await dbModule.initDatabase();

  console.log('1. Database initialized at:', dbModule.getDbPath());

  // Test 1: Create Scheme
  const scheme = dbModule.createScheme({
    name: 'Diwali Bhishi 2026',
    frequency: 'weekly',
    total_weeks: 10,
    contribution_amount: 1000,
    start_date: '2026-10-01',
    status: 'active',
  });
  console.log('2. Created Scheme:', scheme.name, '(ID:', scheme.id, ')');
  if (scheme.total_weeks !== 10 || scheme.contribution_amount !== 1000) {
    throw new Error('Scheme creation mismatch');
  }

  // Test 2: Bulk Add Members
  const sampleNames = [
    'Ramesh Patil',
    'Suresh Deshmukh',
    'Kiran Shinde',
    'Mahesh Joshi',
    'Vijay Pawar',
  ];
  const members = dbModule.bulkCreateMembers(scheme.id, sampleNames, 1);
  console.log('3. Bulk Created', members.length, 'Members with turn numbers 1 to 5');
  if (members.length !== 5 || members[0].turn_week !== 1 || members[4].turn_week !== 5) {
    throw new Error('Member bulk creation failed');
  }

  // Test 3: Record Contributions
  // Member 1 pays Week 1 (1000) and Week 2 (1000)
  dbModule.saveContribution({
    scheme_id: scheme.id,
    member_id: members[0].id,
    week_number: 1,
    amount_paid: 1000,
    date_paid: '2026-10-01',
    status: 'paid',
    remarks: 'Full cash',
  });
  dbModule.saveContribution({
    scheme_id: scheme.id,
    member_id: members[0].id,
    week_number: 2,
    amount_paid: 1000,
    date_paid: '2026-10-08',
    status: 'paid',
    remarks: 'GPay',
  });

  // Member 2 pays Week 1 partial (500)
  dbModule.saveContribution({
    scheme_id: scheme.id,
    member_id: members[1].id,
    week_number: 1,
    amount_paid: 500,
    date_paid: '2026-10-01',
    status: 'partial',
    remarks: 'Partial payment',
  });

  const allContribs = dbModule.getContributions(scheme.id);
  console.log('4. Recorded Contributions Count:', allContribs.length);
  if (allContribs.length !== 3) {
    throw new Error('Contributions count mismatch');
  }

  // Test 4: Arithmetic Validation
  // Total for Member 1 should be 1000 + 1000 = 2000
  const m1Contribs = allContribs.filter(c => c.member_id === members[0].id);
  const m1Total = m1Contribs.reduce((sum, c) => sum + c.amount_paid, 0);
  console.log('5. Member 1 Row Total:', m1Total, '(Expected: 2000)');
  if (m1Total !== 2000) {
    throw new Error(`Arithmetic error: expected 2000, got ${m1Total}`);
  }

  // Week 1 Column Total should be Member 1 (1000) + Member 2 (500) = 1500
  const wk1Contribs = allContribs.filter(c => c.week_number === 1);
  const wk1Total = wk1Contribs.reduce((sum, c) => sum + c.amount_paid, 0);
  console.log('6. Week 1 Column Total:', wk1Total, '(Expected: 1500)');
  if (wk1Total !== 1500) {
    throw new Error(`Arithmetic error: expected 1500, got ${wk1Total}`);
  }

  // Test 5: Manual Payout & Interest Addition
  // Member 1 receives pot:
  // Auto total paid so far = 2000
  // Admin manually inputs flat interest = 250
  // Auto final payout = 2000 + 250 = 2250
  const manualInterest = 250;
  const payout = dbModule.savePayout({
    scheme_id: scheme.id,
    member_id: members[0].id,
    turn_week: members[0].turn_week,
    total_paid_so_far: m1Total,
    interest_amount: manualInterest,
    final_payout_amount: m1Total + manualInterest,
    payout_date: '2026-10-08',
    status: 'given',
    notes: 'Voucher #001',
  });
  console.log('7. Payout Recorded: Total Paid', payout.total_paid_so_far, '+ Manual Interest', payout.interest_amount, '= Final Payout', payout.final_payout_amount);
  if (payout.final_payout_amount !== 2250) {
    throw new Error('Payout final calculation mismatch');
  }

  // Test 6: Excel Export
  const exportResult = await dbModule.exportSchemeToExcel(scheme.id);
  console.log('8. Excel Export Status:', exportResult.success, 'at path:', exportResult.filePath);
  if (!exportResult.success || !fs.existsSync(exportResult.filePath)) {
    throw new Error('Excel export failed');
  }

  // Test 7: Database Backup & Restore
  const backupResult = await dbModule.backupDatabase();
  console.log('9. Database Backup Status:', backupResult.success, 'at path:', backupResult.filePath);
  if (!backupResult.success || !fs.existsSync(backupResult.filePath)) {
    throw new Error('Database backup failed');
  }

  const restoreResult = await dbModule.restoreDatabase(backupResult.filePath);
  console.log('10. Database Restore Status:', restoreResult.success);
  if (!restoreResult.success) {
    throw new Error('Database restore failed');
  }

  console.log('--- ALL VERIFICATION TESTS PASSED SUCCESSFULLY! ---');
}

runVerification().catch(err => {
  console.error('VERIFICATION FAILED:', err);
  process.exit(1);
});
