import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDirectBuyerRowsFromAiExtracted,
  buildLeaderboard,
  calculateMealsFromAmount,
  canRevokeAdminEmail,
  CERTIFICATE_THRESHOLD_VND,
  clampCertificateStyleOptions,
  computeCampaignStats,
  DEFAULT_CERTIFICATE_STYLE,
  formatCertificateClassLine,
  formatCertificateMsvLine,
  formatStudentFacultyLabel,
  formatVietnameseDate,
  formatVnd,
  generatePickupCode,
  getAmountRemainingForCertificate,
  isEligibleForCertificate,
  isEmailAuthorizedAdmin,
  isValidAdminEmail,
  lookupByStudentOrCode,
  lookupCertificateByStudentId,
  lookupCertificatesByQuery,
  mapFirebaseAuthError,
  normalizeStudentId,
  parseDirectBuyerAmount,
  parseDirectBuyersMatrix,
  parseDirectBuyersText,
  parseStudentDirectoryText,
  pickRandomTrackIndex,
  searchStudentsLibrary,
  validateAuthFormInput,
  validateCheckoutInput,
} from './campaignLogic';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  CAMPAIGN_PLAYLIST,
  SEED_CONTRIBUTIONS,
  SEED_STUDENTS,
} from '../data/campaignData';
import type { AdminUserRecord, ContributionRecord } from '../types/campaign';

const MOCK_CONTRIBUTIONS: ContributionRecord[] = [
  {
    id: 'mock-1',
    donorName: 'Lê Bá Quang Anh',
    studentId: '71731011001',
    className: 'DAUTHAU17A · Khoa Kinh tế',
    amount: 150_000,
    type: 'preorder',
    itemsSummary: '5x Trà thái xanh, 3x Chân gà',
    pickupCode: 'DTYT-717310',
    pickupStatus: 'paid_waiting_pickup',
    paymentMethod: 'vietqr',
    message: 'Chúc chương trình thành công tốt đẹp',
    isPublic: true,
    ownerUid: 'u1',
    createdAtIso: '2026-12-15T08:00:00.000Z',
  },
  {
    id: 'mock-2',
    donorName: 'Hoàng Thị Bích Ngọc',
    studentId: '7163101181',
    className: 'K16-KT01 · Khoa Kinh tế',
    amount: 500_000,
    type: 'donation',
    itemsSummary: 'Ủng hộ trực tiếp quỹ Đông trao yêu thương',
    pickupCode: 'DTYT-716310',
    pickupStatus: 'direct_donation',
    paymentMethod: 'vietqr',
    message: 'Gửi chút hơi ấm tới các em nhỏ',
    isPublic: true,
    ownerUid: 'u2',
    createdAtIso: '2026-12-15T08:30:00.000Z',
  },
  {
    id: 'mock-3',
    donorName: 'Lê Thị Lan Anh',
    studentId: '71731011100',
    className: 'KTNNL17A · Khoa Kinh tế',
    amount: 100_000,
    type: 'preorder',
    itemsSummary: '2x Lego lắp ráp',
    pickupCode: 'DTYT-111001',
    pickupStatus: 'picked_up',
    paymentMethod: 'momo',
    message: '',
    isPublic: true,
    ownerUid: 'u3',
    createdAtIso: '2026-12-15T08:45:00.000Z',
  },
];

test('isEligibleForCertificate grants certificates for orders >= 50,000 VND and computes remaining gap', () => {
  assert.equal(CERTIFICATE_THRESHOLD_VND, 50_000);
  assert.equal(isEligibleForCertificate(0), false);
  assert.equal(isEligibleForCertificate(15_000), false);
  assert.equal(isEligibleForCertificate(49_999), false);
  assert.equal(isEligibleForCertificate(50_000), true);
  assert.equal(isEligibleForCertificate(55_000), true);
  assert.equal(isEligibleForCertificate(500_000), true);

  assert.equal(getAmountRemainingForCertificate(11_000), 39_000);
  assert.equal(getAmountRemainingForCertificate(49_999), 1);
  assert.equal(getAmountRemainingForCertificate(50_000), 0);
  assert.equal(getAmountRemainingForCertificate(66_000), 0);
});


test('Admin RBAC authorizes bootstrapped super-admin, delegated emails, and protects super-admin from revocation', () => {
  const delegated: AdminUserRecord[] = [
    {
      email: 'btc.khoakinhte@gmail.com',
      displayName: 'Thủ quỹ Ban Tổ Chức',
      createdAtIso: '2026-12-15T08:00:00.000Z',
    },
  ];

  assert.equal(isEmailAuthorizedAdmin(BOOTSTRAPPED_ADMIN_EMAIL, true, []), true);
  assert.equal(isEmailAuthorizedAdmin('DUCbinh0309@gmail.com', true, []), true);
  assert.equal(isEmailAuthorizedAdmin(BOOTSTRAPPED_ADMIN_EMAIL, false, []), false);
  assert.equal(isEmailAuthorizedAdmin('btc.khoakinhte@gmail.com', true, delegated), true);
  assert.equal(isEmailAuthorizedAdmin('sinhvien.user@gmail.com', true, delegated), false);

  assert.equal(canRevokeAdminEmail(BOOTSTRAPPED_ADMIN_EMAIL), false);
  assert.equal(canRevokeAdminEmail('btc.khoakinhte@gmail.com'), true);

  assert.equal(isValidAdminEmail('btc.khoakinhte@gmail.com'), true);
  assert.equal(isValidAdminEmail('invalid-email'), false);
});


test('SEED_CONTRIBUTIONS includes Lê Đức Bình (60,000 VND) plus 216 normalized CSV booth contributions', () => {
  assert.equal(SEED_CONTRIBUTIONS.length, 217);
  const stats = computeCampaignStats(SEED_CONTRIBUTIONS, 35_000_000);
  assert.equal(stats.raisedAmount, 11_903_000);
  assert.equal(stats.donorCount, 217);
  assert.equal(stats.orderCount, 216);
  assert.ok(SEED_CONTRIBUTIONS.every((item) => item.amount >= 50_000 && Number.isInteger(item.amount)));

  // Spot-check guaranteed Lê Đức Bình
  const lookup = lookupCertificateByStudentId('71731011106', SEED_STUDENTS, SEED_CONTRIBUTIONS);
  assert.equal(lookup.isEligible, true);
  assert.equal(lookup.totalAmount, 60_000);
  assert.equal(lookup.matchedStudent?.fullName, 'Lê Đức Bình');
  assert.equal(lookup.matchedStudent?.className, 'KTNNL17A');
  assert.equal(lookup.certificateRecord?.donorName, 'Lê Đức Bình');
  assert.equal(lookup.certificateRecord?.amount, 60_000);

  // Spot-check CSV shorthand/typo amounts written properly in VND
  const laQuynhTrang = lookupCertificateByStudentId('7163106192', SEED_STUDENTS, SEED_CONTRIBUTIONS);
  assert.equal(laQuynhTrang.totalAmount, 52_000);
  const nguyenLinhChi = lookupCertificateByStudentId('7153101244', SEED_STUDENTS, SEED_CONTRIBUTIONS);
  assert.equal(nguyenLinhChi.totalAmount, 51_000);
  const nguyenHaiYen = lookupCertificateByStudentId('7153101307', SEED_STUDENTS, SEED_CONTRIBUTIONS);
  assert.equal(nguyenHaiYen.totalAmount, 63_000);
  const leThuTrang = lookupCertificateByStudentId('7153101221', SEED_STUDENTS, SEED_CONTRIBUTIONS);
  assert.equal(leThuTrang.totalAmount, 54_000);

  // Spot-check accumulated duplicate MSV (54k + 55k = 109k)
  const lePhamNgocAnh = lookupCertificateByStudentId('71731011051', SEED_STUDENTS, SEED_CONTRIBUTIONS);
  assert.equal(lePhamNgocAnh.contributionCount, 2);
  assert.equal(lePhamNgocAnh.totalAmount, 109_000);
  assert.equal(lePhamNgocAnh.certificateRecord?.donorName, 'Lê Phạm Ngọc Anh');
});

test('SEED_STUDENTS contains real K17 Khoa Kinh tế student IDs across classes', () => {
  assert.ok(SEED_STUDENTS.length >= 314);
  const firstK17 = lookupByStudentOrCode('71731011001', SEED_STUDENTS, []);
  assert.equal(firstK17.matchedStudent?.fullName, 'Lê Bá Quang Anh');
  assert.equal(firstK17.matchedStudent?.className, 'DAUTHAU17A');

  const ktnnlStudent = lookupByStudentOrCode('71731011100', SEED_STUDENTS, []);
  assert.equal(ktnnlStudent.matchedStudent?.fullName, 'Lê Thị Lan Anh');
  assert.equal(ktnnlStudent.matchedStudent?.className, 'KTNNL17A');

  const lastK17Kt = lookupByStudentOrCode('71731011314', SEED_STUDENTS, []);
  assert.equal(lastK17Kt.matchedStudent?.fullName, 'Nguyễn Hải Yến');
  assert.equal(lastK17Kt.matchedStudent?.className, 'KTNNL17C');
});

test('CAMPAIGN_PLAYLIST includes all 5 local MP3 tracks', () => {
  assert.equal(CAMPAIGN_PLAYLIST.length, 5);
  for (const song of CAMPAIGN_PLAYLIST) {
    assert.match(song.audioUrl, /^\/assets\/aistudio\/.+\.mp3$/);
    assert.ok(song.title.length > 0);
    assert.ok(song.artist.length > 0);
  }
});

test('generatePickupCode produces valid DTYT uppercase random verification codes', () => {
  const deterministic = generatePickupCode('DTYT', () => 0.4);
  assert.equal(deterministic, 'DTYT-444444');
  assert.match(deterministic, /^[A-Z0-9-]+$/);
});

test('formatVnd, formatVietnameseDate and calculateMealsFromAmount work accurately', () => {
  assert.equal(formatVnd(2000).replace(/\s/g, ' '), '2.000 đ');
  assert.equal(formatVnd(15000).replace(/\s/g, ' '), '15.000 đ');
  assert.equal(formatVietnameseDate(new Date(2026, 11, 15)), 'Hà Nội, ngày 15 tháng 12 năm 2026');
  assert.equal(calculateMealsFromAmount(95000), 3);
  assert.equal(calculateMealsFromAmount(2000), 1);
  assert.equal(calculateMealsFromAmount(0), 0);
});


test('computeCampaignStats aggregates raised amount, donors, preorders, and meals', () => {
  const stats = computeCampaignStats(MOCK_CONTRIBUTIONS, 35_000_000);
  assert.equal(stats.donorCount, 3);
  assert.equal(stats.orderCount, 2);
  assert.equal(stats.raisedAmount, 750_000);
  assert.equal(stats.percentComplete, 2.1);
  assert.equal(stats.mealsCount, 24);
});

test('buildLeaderboard merges repeat contributions from same MSSV and sorts descending', () => {
  const extra: ContributionRecord = {
    ...MOCK_CONTRIBUTIONS[0],
    id: 'extra-1',
    amount: 600_000,
    createdAtIso: '2026-12-15T09:00:00.000Z',
  };
  const board = buildLeaderboard([...MOCK_CONTRIBUTIONS, extra], 'all');
  assert.equal(board[0].studentId, '71731011001');
  assert.equal(board[0].totalAmount, 750_000);
  assert.equal(board[0].contributionCount, 2);
  assert.equal(board[0].rank, 1);

  const preorderOnly = buildLeaderboard(MOCK_CONTRIBUTIONS, 'preorder');
  assert.equal(preorderOnly.every((e) => e.latestContribution.type === 'preorder'), true);
});

test('parseStudentDirectoryText parses UTF-8 BOM CSV with Vietnamese MSV headers and skips malformed rows', () => {
  const csv = [
    '\uFEFFMSV,Họ và tên,Lớp,Khoa',
    '7163109999,Lê Thảo Nguyên,K16-KT03,Khoa Kinh tế',
    '7163 108888, "Nguyễn Văn Bình", K16-KT01, Khoa Kinh tế',
    'badrowonlyonecolumn',
    'X,TooShortId,K16,KT',
  ].join('\n');

  const { records, skippedRows } = parseStudentDirectoryText(csv);
  assert.equal(records.length, 2);
  assert.equal(skippedRows, 2);
  assert.equal(records[0].studentId, '7163109999');
  assert.equal(records[0].fullName, 'Lê Thảo Nguyên');
  assert.equal(records[1].studentId, '7163108888');
  assert.equal(records[1].fullName, 'Nguyễn Văn Bình');
});

test('lookupByStudentOrCode finds APD student by MSV and finds order by DTYT pickup code', () => {
  const byMssv = lookupByStudentOrCode('7163101181', SEED_STUDENTS, MOCK_CONTRIBUTIONS);
  assert.equal(byMssv.matchedStudent?.fullName, 'Hoàng Thị Bích Ngọc');
  assert.equal(byMssv.matchedContributions.length, 1);
  assert.equal(byMssv.matchedContributions[0].pickupCode, 'DTYT-716310');

  const byCode = lookupByStudentOrCode('dtyt-717310', SEED_STUDENTS, MOCK_CONTRIBUTIONS);
  assert.equal(byCode.matchedContributions.length, 1);
  assert.equal(byCode.matchedStudent?.studentId, '71731011001');

  const notFound = lookupByStudentOrCode('99999999', SEED_STUDENTS, MOCK_CONTRIBUTIONS);
  assert.equal(notFound.matchedStudent, null);
  assert.equal(notFound.matchedContributions.length, 0);
});

test('lookupCertificateByStudentId accumulates multiple direct booth purchases by exact MSV', () => {
  const twoSmallBoothPurchases: ContributionRecord[] = [
    {
      id: 'booth-1',
      donorName: 'Lê Bá Quang Anh',
      studentId: '71731011001',
      className: 'DAUTHAU17A · Khoa Kinh tế',
      amount: 30_000,
      type: 'preorder',
      itemsSummary: 'Mua trực tiếp (Tiền mặt tại quầy): 2 Trà thái xanh',
      pickupCode: 'DTYT-100001',
      pickupStatus: 'picked_up',
      paymentMethod: 'vietqr',
      message: 'Mua trực tiếp tại gian hàng',
      isPublic: true,
      ownerUid: 'admin-1',
      createdAtIso: '2026-12-15T09:00:00.000Z',
    },
    {
      id: 'booth-2',
      donorName: 'Lê Bá Quang Anh',
      studentId: '71731011001',
      className: 'DAUTHAU17A · Khoa Kinh tế',
      amount: 25_000,
      type: 'preorder',
      itemsSummary: 'Mua trực tiếp (Tiền mặt tại quầy): 1 Xúc xích + 1 Chân gà',
      pickupCode: 'DTYT-100002',
      pickupStatus: 'picked_up',
      paymentMethod: 'vietqr',
      message: 'Mua trực tiếp tại gian hàng',
      isPublic: true,
      ownerUid: 'admin-1',
      createdAtIso: '2026-12-15T14:00:00.000Z',
    },
  ];

  // Under 50k with only the first 30k purchase
  const afterFirst = lookupCertificateByStudentId('71731011001', SEED_STUDENTS, [
    twoSmallBoothPurchases[0],
  ]);
  assert.equal(afterFirst.totalAmount, 30_000);
  assert.equal(afterFirst.isEligible, false);
  assert.equal(afterFirst.remainingAmount, 20_000);
  assert.equal(afterFirst.progressPct, 60);
  assert.equal(afterFirst.certificateRecord, null);

  // Accumulated 30k + 25k = 55k unlocks consolidated Certificate!
  const afterSecond = lookupCertificateByStudentId(
    ' 71731011001 ',
    SEED_STUDENTS,
    twoSmallBoothPurchases,
  );
  assert.equal(afterSecond.studentId, '71731011001');
  assert.equal(afterSecond.totalAmount, 55_000);
  assert.equal(afterSecond.contributionCount, 2);
  assert.equal(afterSecond.isEligible, true);
  assert.equal(afterSecond.remainingAmount, 0);
  assert.equal(afterSecond.progressPct, 100);
  assert.ok(afterSecond.certificateRecord);
  assert.equal(afterSecond.certificateRecord.donorName, 'Lê Bá Quang Anh');
  assert.equal(afterSecond.certificateRecord.amount, 55_000);

  // K17 student with no purchases yet still shows matched directory profile
  const noPurchases = lookupCertificateByStudentId('71731011100', SEED_STUDENTS, twoSmallBoothPurchases);
  assert.equal(noPurchases.matchedStudent?.fullName, 'Lê Thị Lan Anh');
  assert.equal(noPurchases.totalAmount, 0);
  assert.equal(noPurchases.isEligible, false);
  assert.equal(noPurchases.certificateRecord, null);
});

test('pickRandomTrackIndex avoids repeating current song and validateCheckoutInput accepts 2,000 VND snacks', () => {
  const next = pickRandomTrackIndex(5, 2, () => 0.45);
  assert.equal(next, 3);
  assert.equal(normalizeStudentId(' sv 2026-01 '), 'SV2026-01');

  const invalid = validateCheckoutInput({
    donorName: 'A',
    studentId: '7163 1011!!',
    className: '',
    amount: 500,
    message: 'x'.repeat(250),
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.donorName);
  assert.ok(invalid.errors.studentId);
  assert.ok(invalid.errors.amount);
  assert.ok(invalid.errors.message);

  const validSnack = validateCheckoutInput({
    donorName: 'Lê Bá Quang Anh',
    studentId: '71731011001',
    className: 'DAUTHAU17A',
    amount: 2000,
    message: 'Ủng hộ gian hàng sảnh C',
  });
  assert.equal(validSnack.valid, true);
  assert.deepEqual(validSnack.errors, {});
});

test('parseDirectBuyerAmount parses VND strings, dots, commas, and k-shorthand accurately', () => {
  assert.equal(parseDirectBuyerAmount(55000), 55000);
  assert.equal(parseDirectBuyerAmount('55.000 đ'), 55000);
  assert.equal(parseDirectBuyerAmount('120,000 VND'), 120000);
  assert.equal(parseDirectBuyerAmount('30k'), 30000);
  assert.equal(parseDirectBuyerAmount('52'), 52000);
  assert.equal(parseDirectBuyerAmount('63'), 63000);
  assert.equal(parseDirectBuyerAmount('51k)'), 51000);
  assert.equal(parseDirectBuyerAmount('500'), 500);
  assert.equal(parseDirectBuyerAmount('invalid'), 0);
});

test('parseDirectBuyersMatrix handles title banner row and BILL shorthand header', () => {
  const matrix = [
    ['KHÁCH MUA TRỰC TIẾP TẠI QUẦY', '', '', '', ''],
    ['HỌ VÀ TÊN', 'MÃ SINH VIÊN', 'LỚP', 'KHOA', 'BILL'],
    ['La Quỳnh Trang', '7163106192', 'TMQT16B', 'KTQT', '52'],
    ['Nguyễn Linh Chi', '7153101244', 'KTQLNNL15B', 'Kinh tế', '51k)'],
  ];
  const result = parseDirectBuyersMatrix(matrix, SEED_STUDENTS, []);
  assert.equal(result.validRows.length, 2);
  assert.equal(result.validRows[0].amount, 52000);
  assert.equal(result.validRows[1].amount, 51000);
  assert.equal(result.totalAmount, 103000);
});

test('parseDirectBuyersText parses CSV headers in any column order, auto-fills K17 names, and accumulates certificate threshold', () => {
  const csv = [
    '\uFEFFMSV,Tên lớp,Họ và tên,Số tiền,Món đã mua,Hình thức',
    '71731011001,, ,30.000 đ,2 Trà thái xanh,Tiền mặt',
    '71731011001,,,25.000 đ,1 Chân gà + Xúc xích,Chuyển khoản QR',
    '71731011100,KTNNL17A,Lê Thị Lan Anh,55000,1 Combo Ấm Áp,Tiền mặt',
    '71731011314,,Nguyễn Hải Yến,20k,1 Trà tắc,Tiền mặt',
    '71731011002,,,500,Lỗi tiền dưới 1k,Tiền mặt',
    'X,K17,Quá ngắn MSV,50000,Combo,Tiền mặt',
  ].join('\n');

  const result = parseDirectBuyersText(csv, SEED_STUDENTS, []);
  assert.equal(result.validRows.length, 4);
  assert.equal(result.skippedRows.length, 2);
  assert.equal(result.totalAmount, 130_000);
  assert.equal(result.uniqueStudentCount, 3);
  assert.equal(result.certificateEligibleCount, 2);

  // Row 1 (30k) auto-filled from K17 directory, not yet 50k
  assert.equal(result.validRows[0].donorName, 'Lê Bá Quang Anh');
  assert.equal(result.validRows[0].matchedFromDirectory, true);
  assert.equal(result.validRows[0].projectedTotalForStudent, 30_000);
  assert.equal(result.validRows[0].willUnlockCertificate, false);

  // Row 2 (+25k same MSV = 55k cumulative) unlocks certificate + detects QR channel
  assert.equal(result.validRows[1].paymentChannel, 'vietqr');
  assert.equal(result.validRows[1].projectedTotalForStudent, 55_000);
  assert.equal(result.validRows[1].willUnlockCertificate, true);

  // Row 3 (55k single purchase) unlocks certificate
  assert.equal(result.validRows[2].willUnlockCertificate, true);
  // Row 4 (20k) does not unlock yet
  assert.equal(result.validRows[3].amount, 20_000);
  assert.equal(result.validRows[3].willUnlockCertificate, false);
});

test('parseDirectBuyersMatrix supports headerless 2-col [MSV, amount] and accumulates against existing cloud contributions', () => {
  const existing: ContributionRecord[] = [
    {
      id: 'existing-1',
      donorName: 'Lê Bá Quang Anh',
      studentId: '71731011001',
      className: 'DAUTHAU17A',
      amount: 35_000,
      type: 'preorder',
      itemsSummary: 'Lượt 1',
      pickupCode: 'DTYT-111111',
      pickupStatus: 'picked_up',
      paymentMethod: 'vietqr',
      message: '',
      isPublic: true,
      ownerUid: 'u1',
      createdAtIso: '2026-12-15T07:00:00.000Z',
    },
  ];

  const matrix = [
    ['71731011001', 20000],
  ];

  const result = parseDirectBuyersMatrix(matrix, SEED_STUDENTS, existing);
  assert.equal(result.validRows.length, 1);
  assert.equal(result.validRows[0].donorName, 'Lê Bá Quang Anh');
  assert.equal(result.validRows[0].projectedTotalForStudent, 55_000);
  assert.equal(result.validRows[0].willUnlockCertificate, true);
});

test('searchStudentsLibrary finds students by exact MSV, accent-insensitive Vietnamese name, and class', () => {
  const byExactMsv = searchStudentsLibrary('71731011001', SEED_STUDENTS, 10);
  assert.ok(byExactMsv.length >= 1);
  assert.equal(byExactMsv[0].studentId, '71731011001');
  assert.equal(byExactMsv[0].fullName, 'Lê Bá Quang Anh');

  const byAccentlessName = searchStudentsLibrary('le thi lan anh', SEED_STUDENTS, 10);
  assert.ok(byAccentlessName.some((s) => s.studentId === '71731011100'));

  const byClass = searchStudentsLibrary('DAUTHAU17A', SEED_STUDENTS, 15);
  assert.ok(byClass.length > 0);
  assert.equal(byClass.every((s) => s.className === 'DAUTHAU17A'), true);

  const defaultBrowse = searchStudentsLibrary('', SEED_STUDENTS, 8);
  assert.equal(defaultBrowse.length, 8);

  assert.equal(
    formatStudentFacultyLabel({ className: 'DAUTHAU17A', faculty: 'Khoa Kinh tế' }, 'class-faculty'),
    'DAUTHAU17A · Khoa Kinh tế',
  );
  assert.equal(
    formatStudentFacultyLabel({ className: 'DAUTHAU17A', faculty: 'Khoa Kinh tế' }, 'class-only'),
    'DAUTHAU17A',
  );
  assert.equal(
    formatStudentFacultyLabel({ className: 'DAUTHAU17A', faculty: 'Khoa Kinh tế' }, 'faculty-only'),
    'Khoa Kinh tế',
  );
});

test('clampCertificateStyleOptions bounds scales and offsets safely for preview and canvas parity', () => {
  const defaults = clampCertificateStyleOptions();
  assert.deepEqual(defaults, DEFAULT_CERTIFICATE_STYLE);

  const clamped = clampCertificateStyleOptions({
    fontPreset: 'sans-bold',
    nameScale: 5,
    nameAlign: 'left',
    nameOffsetX: -99,
    nameOffsetY: 99,
    metaScale: 0.1,
    metaOffsetX: 2.5,
    metaOffsetY: -10,
    strokeEnhance: false,
  });

  assert.equal(clamped.fontPreset, 'sans-bold');
  assert.equal(clamped.nameScale, 1.38);
  assert.equal(clamped.nameAlign, 'left');
  assert.equal(clamped.nameOffsetX, -14);
  assert.equal(clamped.nameOffsetY, 7);
  assert.equal(clamped.metaScale, 0.8);
  assert.equal(clamped.metaOffsetX, 2.5);
  assert.equal(clamped.metaOffsetY, -5);
  assert.equal(clamped.strokeEnhance, false);
});

test('validateAuthFormInput validates registration, sign-in, and password reset inputs accurately', () => {
  const badEmail = validateAuthFormInput({
    mode: 'login',
    email: 'invalid-email',
    password: 'password123',
  });
  assert.equal(badEmail.valid, false);
  assert.ok(badEmail.error);

  const shortPass = validateAuthFormInput({
    mode: 'register',
    displayName: 'Nguyễn Minh Anh',
    email: '  MinhAnh@apd.edu.vn ',
    password: '123',
    confirmPassword: '123',
  });
  assert.equal(shortPass.valid, false);
  assert.equal(shortPass.normalizedEmail, 'minhanh@apd.edu.vn');

  const mismatchPass = validateAuthFormInput({
    mode: 'register',
    displayName: 'Nguyễn Minh Anh',
    email: 'minhanh@apd.edu.vn',
    password: 'password123',
    confirmPassword: 'password456',
  });
  assert.equal(mismatchPass.valid, false);

  const validRegister = validateAuthFormInput({
    mode: 'register',
    displayName: '  Nguyễn   Minh Anh ',
    email: '  MinhAnh@apd.edu.vn ',
    password: 'password123',
    confirmPassword: 'password123',
  });
  assert.equal(validRegister.valid, true);
  assert.equal(validRegister.error, null);
  assert.equal(validRegister.cleanDisplayName, 'Nguyễn Minh Anh');
  assert.equal(validRegister.normalizedEmail, 'minhanh@apd.edu.vn');

  const validReset = validateAuthFormInput({
    mode: 'reset',
    email: 'minhanh@apd.edu.vn',
  });
  assert.equal(validReset.valid, true);

  const disabledErr = mapFirebaseAuthError('auth/operation-not-allowed');
  assert.equal(disabledErr.isEmailProviderDisabled, true);
  assert.ok(disabledErr.message.includes('Email'));

  const dupErr = mapFirebaseAuthError('auth/email-already-in-use');
  assert.equal(dupErr.isEmailProviderDisabled, false);
  assert.ok(dupErr.message.includes('đã có tài khoản'));
});

test('formatCertificateClassLine and formatCertificateMsvLine match new A4 certificate template', () => {
  assert.equal(DEFAULT_CERTIFICATE_STYLE.fontPreset, 'script-gold');
  assert.equal(formatCertificateClassLine('KTĐT17A', 'Khoa Kinh tế'), 'LỚP: KTĐT17A');
  assert.equal(formatCertificateClassLine('lớp: ktđt17a', 'Khoa Kinh tế'), 'LỚP: KTĐT17A');
  assert.equal(formatCertificateClassLine('', 'Khoa Kinh tế'), 'KHOA KINH TẾ');
  assert.equal(formatCertificateClassLine('Khoa Kinh tế', 'Khoa Kinh tế'), 'KHOA KINH TẾ');
  assert.equal(formatCertificateMsvLine('71731011001'), 'MSV: 71731011001');
  assert.equal(formatCertificateMsvLine('msv:71731011001'), 'MSV:71731011001');
  assert.equal(formatCertificateMsvLine(''), 'NHÀ HẢO TÂM');
  assert.equal(formatCertificateMsvLine('Khách ủng hộ'), 'NHÀ HẢO TÂM');
});

test('lookupCertificatesByQuery supports MSV, accent-insensitive name, and disambiguates duplicate names', () => {
  // Too short query returns empty
  const shortRes = lookupCertificatesByQuery('a', SEED_STUDENTS, SEED_CONTRIBUTIONS);
  assert.equal(shortRes.tooShort, true);
  assert.equal(shortRes.candidates.length, 0);

  // Exact MSV lookup
  const byMsv = lookupCertificatesByQuery('71731011106', SEED_STUDENTS, SEED_CONTRIBUTIONS);
  assert.equal(byMsv.isMsvQuery, true);
  assert.equal(byMsv.candidates.length, 1);
  assert.equal(byMsv.exactMatch?.donorName, 'Lê Đức Bình');
  assert.equal(byMsv.exactMatch?.totalAmount, 60_000);
  assert.equal(byMsv.exactMatch?.isEligible, true);

  // Exact unique name without Vietnamese accents
  const byExactName = lookupCertificatesByQuery('le duc binh', SEED_STUDENTS, SEED_CONTRIBUTIONS);
  assert.equal(byExactName.isMsvQuery, false);
  assert.equal(byExactName.candidates.length, 1);
  assert.equal(byExactName.exactMatch?.studentId, '71731011106');
  assert.equal(byExactName.exactMatch?.totalAmount, 60_000);

  // Duplicate name returns ALL distinct matching people with distinguishing fields
  const dupName = lookupCertificatesByQuery('nguyen thi ngoc anh', SEED_STUDENTS, SEED_CONTRIBUTIONS);
  assert.equal(dupName.exactMatch, null);
  assert.ok(dupName.candidates.length >= 3);
  const msvs = new Set(dupName.candidates.map((c) => c.studentId));
  assert.ok(msvs.has('71738071204'));
  assert.ok(msvs.has('7153205004'));
  assert.ok(msvs.has('7153402176'));
  for (const cand of dupName.candidates) {
    assert.ok(cand.className.length > 0);
    if (cand.contributionCount > 0) {
      assert.ok(cand.pickupCodes.length > 0);
      assert.ok(cand.totalAmount >= 50_000);
    } else {
      assert.equal(cand.totalAmount, 0);
    }
  }
});

test('parseDirectBuyerAmount handles nghìn, ngàn, tr, triệu shorthand alongside k and numeric strings', () => {
  assert.equal(parseDirectBuyerAmount('55 nghìn'), 55_000);
  assert.equal(parseDirectBuyerAmount('52.5 ngàn'), 52_500);
  assert.equal(parseDirectBuyerAmount('1.5tr'), 1_500_000);
  assert.equal(parseDirectBuyerAmount('1,2 triệu'), 1_200_000);
  assert.equal(parseDirectBuyerAmount('500'), 500);
});

test('parseDirectBuyersMatrix and parseDirectBuyersText parse shuffled headerless rows and free-form text', () => {
  const mixedMatrix = [
    ['55k', 'Nguyễn Văn A', '71731011001', 'DAUTHAU17A', 'ck'],
    ['71731011106', '60', 'tiền mặt', 'Lê Đức Bình', '18/12'],
    ['KTNNL17A', 'Trần Minh B', '120.000đ', '71731011100'],
    ['Tổng cộng', '', '', '235.000đ', ''],
  ];

  const matrixResult = parseDirectBuyersMatrix(mixedMatrix, SEED_STUDENTS, []);
  assert.equal(matrixResult.validRows.length, 3);
  assert.equal(matrixResult.skippedRows.length, 0);
  assert.equal(matrixResult.validRows[0].studentId, '71731011001');
  assert.equal(matrixResult.validRows[0].amount, 55_000);
  assert.equal(matrixResult.validRows[0].paymentChannel, 'vietqr');
  assert.equal(matrixResult.validRows[1].studentId, '71731011106');
  assert.equal(matrixResult.validRows[1].amount, 60_000);
  assert.equal(matrixResult.validRows[1].donorName, 'Lê Đức Bình');
  assert.equal(matrixResult.validRows[1].paymentChannel, 'cash');
  assert.equal(matrixResult.validRows[2].amount, 120_000);
  assert.equal(matrixResult.totalAmount, 235_000);

  const freeFormText = [
    '55k - Nguyễn Văn A - 71731011001 - KTNNL17A ck',
    '71731011106 | Lê Đức Bình | 60 | tiền mặt',
    'Trần Thị B 1.2tr DAUTHAU17A ngày 18/12',
  ].join('\n');

  const textResult = parseDirectBuyersText(freeFormText, SEED_STUDENTS, []);
  assert.equal(textResult.validRows.length, 3);
  assert.equal(textResult.validRows[0].amount, 55_000);
  assert.equal(textResult.validRows[0].paymentChannel, 'vietqr');
  assert.equal(textResult.validRows[1].amount, 60_000);
  assert.equal(textResult.validRows[2].amount, 1_200_000);
  assert.equal(textResult.totalAmount, 1_315_000);
});

test('buildDirectBuyerRowsFromAiExtracted auto-matches K17 students, accumulates threshold, and skips invalid entries', () => {
  const result = buildDirectBuyerRowsFromAiExtracted(
    [
      { studentId: '71731011001', donorName: '', amount: 30_000, paymentChannel: 'cash', note: 'Lượt 1' },
      { studentId: '71731011001', donorName: 'Lê Bá Quang Anh', amount: 25_000, paymentChannel: 'vietqr', note: 'Lượt 2' },
      { studentId: '', donorName: 'Không có tiền', amount: 0, paymentChannel: 'cash' },
    ],
    SEED_STUDENTS,
    [],
  );

  assert.equal(result.validRows.length, 2);
  assert.equal(result.skippedRows.length, 1);
  assert.equal(result.validRows[0].donorName, 'Lê Bá Quang Anh');
  assert.equal(result.validRows[0].matchedFromDirectory, true);
  assert.equal(result.validRows[1].projectedTotalForStudent, 55_000);
  assert.equal(result.validRows[1].willUnlockCertificate, true);
  assert.equal(result.totalAmount, 55_000);
});

