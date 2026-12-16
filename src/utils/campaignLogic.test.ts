import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyMenuAdminState,
  buildLeaderboard,
  calculateCartItemPricing,
  calculateCartTotals,
  calculateMealsFromAmount,
  canRevokeAdminEmail,
  CERTIFICATE_THRESHOLD_VND,
  clampCertificateStyleOptions,
  computeCampaignStats,
  DEFAULT_CERTIFICATE_STYLE,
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
  CAMPAIGN_ASSETS,
  CAMPAIGN_PLAYLIST,
  CAMPAIGN_PRODUCTS,
  FEATURED_COMBO_PRODUCT,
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

test('Automatic 2-pack combo pricing calculates exact totals and savings for 3k->5k and 2k->3k items', () => {
  const cayCay = CAMPAIGN_PRODUCTS.find((p) => p.id === 'cay-cay');
  const suonDe = CAMPAIGN_PRODUCTS.find((p) => p.id === 'suon-de-hang-dai');
  const traThai = CAMPAIGN_PRODUCTS.find((p) => p.id === 'tra-thai-xanh');
  assert.ok(cayCay && suonDe && traThai);

  // 3,000 đ item with 5,000 đ / 2 packs
  assert.equal(calculateCartItemPricing(cayCay, 1).effectiveTotal, 3_000);
  assert.equal(calculateCartItemPricing(cayCay, 1).savings, 0);
  assert.equal(calculateCartItemPricing(cayCay, 2).effectiveTotal, 5_000);
  assert.equal(calculateCartItemPricing(cayCay, 2).savings, 1_000);
  assert.equal(calculateCartItemPricing(cayCay, 3).effectiveTotal, 8_000); // 1 combo (5k) + 1 single (3k)
  assert.equal(calculateCartItemPricing(cayCay, 3).pairComboCount, 1);
  assert.equal(calculateCartItemPricing(cayCay, 3).remainderCount, 1);
  assert.equal(calculateCartItemPricing(cayCay, 4).effectiveTotal, 10_000); // 2 combos (10k)

  // 2,000 đ item with 3,000 đ / 2 packs
  assert.equal(calculateCartItemPricing(suonDe, 1).effectiveTotal, 2_000);
  assert.equal(calculateCartItemPricing(suonDe, 2).effectiveTotal, 3_000);
  assert.equal(calculateCartItemPricing(suonDe, 3).effectiveTotal, 5_000); // 1 combo (3k) + 1 single (2k)
  assert.equal(calculateCartItemPricing(suonDe, 4).effectiveTotal, 6_000);

  // Non-combo item stays exact unitPrice * qty
  assert.equal(calculateCartItemPricing(traThai, 2).effectiveTotal, 30_000);
  assert.equal(calculateCartItemPricing(traThai, 2).savings, 0);

  // Mixed cart total + Combo Ấm Áp (55,000 đ)
  const mixedUnder50 = calculateCartTotals([
    { product: cayCay, quantity: 3 }, // 8,000 đ (regular 9,000 đ)
    { product: suonDe, quantity: 2 }, // 3,000 đ (regular 4,000 đ)
  ]);
  assert.equal(mixedUnder50.regularSubtotal, 13_000);
  assert.equal(mixedUnder50.subtotal, 11_000);
  assert.equal(mixedUnder50.totalSavings, 2_000);
  assert.equal(mixedUnder50.itemCount, 5);
  assert.equal(isEligibleForCertificate(mixedUnder50.subtotal), false);
  assert.equal(getAmountRemainingForCertificate(mixedUnder50.subtotal), 39_000);

  const mixedWithCombo = calculateCartTotals([
    { product: cayCay, quantity: 3 },
    { product: suonDe, quantity: 2 },
    { product: FEATURED_COMBO_PRODUCT, quantity: 1 },
  ]);
  assert.equal(FEATURED_COMBO_PRODUCT.price, 55_000);
  assert.equal(mixedWithCombo.subtotal, 66_000);
  assert.equal(mixedWithCombo.totalSavings, 2_000);
  assert.equal(mixedWithCombo.itemCount, 6);
  assert.equal(isEligibleForCertificate(mixedWithCombo.subtotal), true);
  assert.equal(getAmountRemainingForCertificate(mixedWithCombo.subtotal), 0);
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

test('All 19 menu products use clean person-free product images (zero human booth photos)', () => {
  const humanBoothPhotos = new Set<string>([
    CAMPAIGN_ASSETS.boothBuyers,
    CAMPAIGN_ASSETS.boothCrowd,
    CAMPAIGN_ASSETS.boothDrinks,
    CAMPAIGN_ASSETS.boothPacking,
    CAMPAIGN_ASSETS.boothStandeeVolunteer,
  ]);
  assert.equal(CAMPAIGN_PRODUCTS.length, 19);
  for (const product of CAMPAIGN_PRODUCTS) {
    assert.equal(
      humanBoothPhotos.has(product.imageUrl),
      false,
      `Product ${product.id} must not use a photo containing people (${product.imageUrl})`,
    );
  }
});

test('SEED_CONTRIBUTIONS starts empty awaiting real campaign updates', () => {
  assert.equal(SEED_CONTRIBUTIONS.length, 0);
  const emptyStats = computeCampaignStats(SEED_CONTRIBUTIONS, 35_000_000);
  assert.equal(emptyStats.raisedAmount, 0);
  assert.equal(emptyStats.donorCount, 0);
  assert.equal(emptyStats.orderCount, 0);
  assert.equal(emptyStats.percentComplete, 0);
  assert.equal(emptyStats.mealsCount, 0);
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

test('applyMenuAdminState overrides item prices, stock flags, and appends custom admin items', () => {
  const updated = applyMenuAdminState(CAMPAIGN_PRODUCTS, {
    overrides: {
      'tra-thai-xanh': { price: 18_000, inStock: true, comboNote: 'Thêm trân châu trắng' },
      'snack-ca': { price: 2_500, inStock: false },
    },
    customProducts: [
      {
        id: 'combo-noel',
        name: 'Combo Giáng sinh ấm áp',
        category: 'gift',
        categoryLabel: 'Quà tặng',
        price: 25_000,
        unitLabel: '1 set',
        shortDescription: 'Trà thái xanh + Móc khóa lưu niệm',
        specs: '25.000 đ / 1 set',
        imageUrl: '/assets/generated/menu-moc-khoa.jpg',
        imageAlt: 'Combo Giáng sinh',
        inStock: true,
        isCustom: true,
      },
    ],
  });

  const traThai = updated.find((p) => p.id === 'tra-thai-xanh');
  const snackCa = updated.find((p) => p.id === 'snack-ca');
  const comboNoel = updated.find((p) => p.id === 'combo-noel');

  assert.equal(traThai?.price, 18_000);
  assert.equal(traThai?.comboNote, 'Thêm trân châu trắng');
  assert.equal(snackCa?.price, 2_500);
  assert.equal(snackCa?.inStock, false);
  assert.equal(comboNoel?.price, 25_000);
  assert.equal(updated.length, CAMPAIGN_PRODUCTS.length + 1);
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
  assert.equal(parseDirectBuyerAmount('invalid'), 0);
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


