import type {
  CampaignProduct,
  CampaignSong,
  CertificateConfig,
  ContributionRecord,
  InspiringStory,
  PaymentQrConfig,
  StudentRecord,
  ThematicHighlandScene,
} from '../types/campaign';
import { K17_STUDENT_RECORDS } from './k17Students';

export const CAMPAIGN_NAME = 'Đông trao yêu thương';
export const CAMPAIGN_UNIVERSITY = 'Học viện Chính sách và Phát triển';
export const CAMPAIGN_FACULTY = 'Khoa Kinh tế';
export const CAMPAIGN_TERM = 'Nhiệm kỳ 2026 - 2027';
export const CAMPAIGN_DATES = '07/12/2026 – 23/12/2026';
export const CAMPAIGN_LOCATION = 'Sảnh tầng 1, Tòa C, Học viện Chính sách và Phát triển';
export const CAMPAIGN_SUBTITLE = 'Chiến dịch thiện nguyện Khoa Kinh tế · Học viện Chính sách và Phát triển';
export const CAMPAIGN_GOAL_VND = 35_000_000;
export const MEAL_COST_VND = 30_000;
export const PICKUP_CODE_PREFIX = 'DTYT';
export const BOOTSTRAPPED_ADMIN_EMAIL = 'ducbinh0309@gmail.com';

// Real campaign assets + clean person-free menu photography + thematic highland landscapes
export const CAMPAIGN_ASSETS = {
  apdLogo: '/assets/logos/apd-logo-transparent.png',
  facultyLogo: '/assets/logos/faculty-logo-transparent.png',
  certificateTemplate: '/assets/aistudio/watermarked_img_10994500267314325911_a8b49e13.webp',
  heroBackdrop: '/assets/aistudio/BACK_b6cc7476.PNG',
  highlandChildrenHero: '/assets/generated/highland-children-winter.jpg',
  highlandValleyBanner: '/assets/generated/highland-valley-school.jpg',
  squarePoster: '/assets/aistudio/IMG_1144_6e8ddea7.PNG',
  standee: '/assets/aistudio/STANDEE_3e361853.PNG',
  christmasPoster: '/assets/aistudio/IMG_1142_f58704ed.PNG',
  menuPoster: '/assets/aistudio/939068029_1803130348491920_7980651701863773329_n_827734c2.jpg',
  snacksFlatlay1: '/assets/aistudio/962316643_1803130225158599_3454600846262536698_n_fbdfa7b6.jpg',
  snacksFlatlay2: '/assets/aistudio/962316639_1803130211825267_8499904640125382328_n_cd28161f.jpg',
  menuTraThaiXanh: '/assets/aistudio/957573692_1803132538491701_3827579829128638449_n_605be2d5.jpg',
  menuTraTac: '/assets/generated/menu-tra-tac.jpg',
  menuNuocOishi: '/assets/generated/menu-nuoc-oishi.jpg',
  menuMocKhoa: '/assets/generated/menu-moc-khoa.jpg',
  menuChanGa: '/assets/aistudio/930217131_1803130361825252_1277594900466625753_n_21e27fc5.jpg',
  menuLego: '/assets/aistudio/938591106_1803130415158580_1794268428763679822_n_259a643c.jpg',
  menuXucXichPonnie: '/assets/generated/menu-xuc-xich-upright.jpg',
  menuKeoDeoDay: '/assets/generated/menu-keo-deo-day.jpg',
  menuSnackCa: '/assets/generated/menu-snack-ca.jpg',
  boothBuyers: '/assets/aistudio/935658154_1793981529406802_1621825567123650885_n_a39ad4ba.jpg',
  boothCrowd: '/assets/aistudio/933270397_1793981452740143_6246579873696061284_n_c48f60ac.jpg',
  boothPacking: '/assets/aistudio/938101981_1793981419406813_949923227228131185_n_eab43209.jpg',
  boothDrinks: '/assets/aistudio/935261216_1793981359406819_6912609894943188945_n_2beeca6f.jpg',
  boothStandeeVolunteer: '/assets/aistudio/934670941_1793981486073473_8296609845302242552_n_9e34845b.jpg',
} as const;

export const HERO_IMAGE_PATH = CAMPAIGN_ASSETS.highlandChildrenHero;

export const DEFAULT_CERTIFICATE_CONFIG: CertificateConfig = {
  signatureDataUrl: '',
  signerName: '',
  signerRole: '',
};

export const BANK_TRANSFER_INFO = {
  bankCode: 'TCB',
  bankName: 'Techcombank (Ngân hàng TMCP Kỹ Thương Việt Nam)',
  accountNumber: '3979 0910 06',
  accountHolder: 'HOANG THI BICH NGOC',
  momoPhone: '0979 091 006',
  vnpayMerchant: 'VNPAY-DTYT2026',
};

export const DEFAULT_PAYMENT_QR_CONFIG: PaymentQrConfig = {
  qrImageDataUrl: '',
  bankName: BANK_TRANSFER_INFO.bankName,
  accountNumber: BANK_TRANSFER_INFO.accountNumber,
  accountHolder: BANK_TRANSFER_INFO.accountHolder,
};

// Full-bleed thematic highland story panels with text-over-photography treatment
export const HIGHLAND_THEMATIC_SCENES: ThematicHighlandScene[] = [
  {
    id: 'scene-valley-school',
    eyebrow: 'Ánh đèn bản xa mùa đông',
    title: 'Nơi núi đồi xanh ấp ủ những lớp học ấm tình người',
    subtitle:
      'Giữa thung lũng ruộng bậc thang và rừng thông bạt ngàn, điểm trường gỗ nhỏ sáng đèn mỗi sớm mai nhờ sự chung tay sẻ chia từ giảng đường Học viện Chính sách và Phát triển.',
    highlight: '100% lợi nhuận gian hàng Tòa C trao tận tay các em học sinh',
    imageUrl: CAMPAIGN_ASSETS.highlandValleyBanner,
    imageAlt: 'Bản làng và điểm trường gỗ ấm áp giữa thung lũng núi đồi, ruộng bậc thang xanh và rừng cây trong sương sớm',
  },
  {
    id: 'scene-poster-spirit',
    eyebrow: 'Chủ đề Đông trao yêu thương 2026',
    title: 'Lan tỏa hơi ấm từ Khoa Kinh tế đến mọi miền núi rừng',
    subtitle:
      'Mỗi đơn hàng hoặc khoản ủng hộ từ 50.000 đ trở lên sẽ được trân trọng trao tặng Giấy Chứng Nhận Nhà Hảo Tâm chính thức mang dấu đỏ Liên chi Đoàn Khoa Kinh tế.',
    highlight: 'Đơn từ 50.000 đ trở lên cấp Giấy Chứng Nhận Nhà Hảo Tâm bản ngang',
    imageUrl: CAMPAIGN_ASSETS.heroBackdrop,
    imageAlt: 'Ấn phẩm chủ đề Đông trao yêu thương với sắc xanh vàng ấm áp của Khoa Kinh tế APD',
  },
  {
    id: 'scene-ridge-children',
    eyebrow: 'Hành trình lên bản cao',
    title: 'Bước chân nhỏ vượt sương sớm đến lớp',
    subtitle:
      'Trên những cung đường núi đồi ngập sương mù mùa đông, mỗi chiếc áo ấm và suất cơm nóng là nguồn động lực để các em nhỏ tiếp tục nuôi dưỡng ước mơ con chữ.',
    highlight: '30.000 đ = 01 suất cơm ấm giàu dinh dưỡng cho em nhỏ vùng cao',
    imageUrl: CAMPAIGN_ASSETS.highlandChildrenHero,
    imageAlt: 'Các em nhỏ vùng cao mặc áo ấm rạng rỡ cùng nhau bước đi trên con đường núi đồi xanh mướt trong sương sớm',
  },
];

// Highlighted real fundraising & booth documentary photos for the Home tab
export const HOME_HIGHLIGHT_GALLERY = [
  {
    id: 'home-crowd',
    title: 'Đông đảo sinh viên APD ghé gian hàng Sảnh Tòa C',
    caption: 'Sảnh tầng 1, Tòa C · Không khí sôi nổi mỗi giờ ra chơi',
    imageUrl: CAMPAIGN_ASSETS.boothCrowd,
    imageAlt: 'Đông đảo sinh viên Học viện Chính sách và Phát triển ghé ủng hộ gian hàng Đông trao yêu thương',
    featured: true,
  },
  {
    id: 'home-buyers',
    title: 'Tư vấn menu & quét VietQR ủng hộ tức thì',
    caption: 'Tình nguyện viên Khoa Kinh tế trực tiếp đón tiếp sinh viên',
    imageUrl: CAMPAIGN_ASSETS.boothBuyers,
    imageAlt: 'Tình nguyện viên Khoa Kinh tế đón tiếp và tư vấn cho sinh viên tại gian hàng gây quỹ',
  },
  {
    id: 'home-drinks',
    title: 'Pha chế trà tắc & trà thái xanh tươi mỗi ngày',
    caption: 'Từng ly trà mát lạnh góp thêm hơi ấm lên bản cao',
    imageUrl: CAMPAIGN_ASSETS.boothDrinks,
    imageAlt: 'Tình nguyện viên pha chế trà tắc và trà thái xanh tại gian hàng Đông trao yêu thương',
  },
  {
    id: 'home-packing',
    title: 'Cẩn thận đóng gói từng phần quà & đơn đặt trước',
    caption: '100% lợi nhuận chuyển thẳng vào quỹ thiện nguyện',
    imageUrl: CAMPAIGN_ASSETS.boothPacking,
    imageAlt: 'Tình nguyện viên Khoa Kinh tế đóng gói đồ ăn vặt cho sinh viên ủng hộ chiến dịch',
  },
  {
    id: 'home-standee',
    title: 'Nụ cười rạng rỡ bên standee Đông trao yêu thương',
    caption: 'Lan tỏa tinh thần sẻ chia của tuổi trẻ Khoa Kinh tế',
    imageUrl: CAMPAIGN_ASSETS.boothStandeeVolunteer,
    imageAlt: 'Tình nguyện viên chụp ảnh bên standee gian hàng Đông trao yêu thương',
  },
  {
    id: 'home-poster',
    title: 'Ấn phẩm chính thức chương trình thiện nguyện 2026',
    caption: 'Học viện Chính sách và Phát triển · Khoa Kinh tế',
    imageUrl: CAMPAIGN_ASSETS.squarePoster,
    imageAlt: 'Poster chính thức chương trình gây quỹ từ thiện Đông trao yêu thương',
  },
];

// Clean person-free product showcase strip for the Storefront tab
export const BOOTH_GALLERY = [
  {
    id: 'gallery-tra-thai',
    title: 'Trà thái xanh có topping pha mới mỗi ngày',
    imageUrl: CAMPAIGN_ASSETS.menuTraThaiXanh,
    imageAlt: 'Hai cốc trà thái xanh có topping tại gian hàng Đông trao yêu thương',
  },
  {
    id: 'gallery-tra-tac',
    title: 'Trà tắc tươi mát lạnh thanh dịu giải khát',
    imageUrl: CAMPAIGN_ASSETS.menuTraTac,
    imageAlt: 'Cốc trà tắc đá mát lạnh với lát tắc tươi trên bàn gỗ',
  },
  {
    id: 'gallery-chan-ga',
    title: 'Chân gà Tương thơm & Chân gà Tứ Xuyên Vạn Gia Hương',
    imageUrl: CAMPAIGN_ASSETS.menuChanGa,
    imageAlt: 'Các gói chân gà tương thơm và chân gà Tứ Xuyên đóng gói sạch sẽ tại gian hàng',
  },
  {
    id: 'gallery-lego',
    title: 'Hộp Lego lắp ráp & Móc khóa lưu niệm Giáng sinh',
    imageUrl: CAMPAIGN_ASSETS.menuLego,
    imageAlt: 'Các hộp Lego lắp ráp Giáng sinh bày tại bàn gian hàng Đông trao yêu thương',
  },
];

// Featured Fundraising Combo qualifying immediately for the Certificate (>= 50,000 VND)
export const FEATURED_COMBO_PRODUCT: CampaignProduct = {
  id: 'combo-am-ap',
  name: 'Combo Ấm Áp',
  category: 'gift',
  categoryLabel: 'Combo Gây Quỹ',
  price: 55_000,
  unitLabel: '1 combo (4 món)',
  comboNote: 'Đủ chuẩn nhận Giấy Chứng Nhận Nhà Hảo Tâm ngay lập tức',
  shortDescription:
    'Trọn bộ 4 món bán chạy nhất sảnh Tòa C: 1 Trà thái xanh + 1 Chân gà + 1 Xúc xích + 1 Lego. Đặt nhanh một chạm — đủ chuẩn nhận Giấy Chứng Nhận bản ngang.',
  specs: '1 Trà thái xanh + 1 Chân gà + 1 Xúc xích + 1 Lego · Nhận tại Sảnh tầng 1, Tòa C',
  imageUrl: CAMPAIGN_ASSETS.menuTraThaiXanh,
  imageAlt: 'Combo Ấm Áp gồm 1 Trà thái xanh, 1 Chân gà, 1 Xúc xích Ponnie và 1 hộp Lego mini',
  inStock: true,
  tag: 'Đủ chuẩn nhận Chứng Nhận',
  isCombo: true,
};

// Official 19-item Menu from Gian hàng Đông trao yêu thương — 100% clean person-free product photos
export const CAMPAIGN_PRODUCTS: CampaignProduct[] = [
  // ĐỒ ĂN (14 món)
  {
    id: 'com-chay',
    name: 'Cơm cháy',
    category: 'food',
    categoryLabel: 'Đồ ăn',
    price: 8_000,
    unitLabel: '1 gói',
    shortDescription: 'Cơm cháy giòn rụm đậm đà chà bông, món ăn vặt giờ ra chơi được săn đón nhất sảnh C.',
    specs: '8.000 đ / 1 gói · Nhận tại Sảnh tầng 1, Tòa C',
    imageUrl: CAMPAIGN_ASSETS.snacksFlatlay2,
    imageAlt: 'Gói cơm cháy và đồ ăn vặt gian hàng Đông trao yêu thương',
    inStock: true,
    tag: 'Bán chạy',
  },
  {
    id: 'keo-deo-day',
    name: 'Kẹo dẻo dây',
    category: 'food',
    categoryLabel: 'Đồ ăn',
    price: 3_000,
    unitLabel: '1 gói',
    shortDescription: 'Kẹo dẻo dây trái cây Chupa Chups vị chua ngọt vui miệng, giá siêu sinh viên để góp quỹ ấm áp.',
    specs: '3.000 đ / 1 gói · Nhận tại Sảnh tầng 1, Tòa C',
    imageUrl: CAMPAIGN_ASSETS.menuKeoDeoDay,
    imageAlt: 'Kẹo dẻo dây Chupa Chups tại gian hàng Khoa Kinh tế',
    inStock: true,
  },
  {
    id: 'cay-cay',
    name: 'Cay cay',
    category: 'food',
    categoryLabel: 'Đồ ăn',
    price: 3_000,
    unitLabel: '1 gói',
    pairComboPrice: 5_000,
    comboNote: 'Ưu đãi 5.000 đ / 2 gói (tự động giảm)',
    shortDescription: 'Snack cay tê thơm nồng, ăn một gói là muốn rủ cả bàn mua thêm combo 2 gói.',
    specs: '3.000 đ / 1 gói · 5.000 đ / 2 gói',
    imageUrl: CAMPAIGN_ASSETS.snacksFlatlay1,
    imageAlt: 'Gói snack cay cay tại gian hàng gây quỹ Đông trao yêu thương',
    inStock: true,
  },
  {
    id: 'banh-que',
    name: 'Bánh que',
    category: 'food',
    categoryLabel: 'Đồ ăn',
    price: 7_000,
    unitLabel: '1 gói',
    shortDescription: 'Bánh que giòn tan thơm bơ sữa, gọn nhẹ mang lên giảng đường giữa các ca học.',
    specs: '7.000 đ / 1 gói · Nhận tại Sảnh tầng 1, Tòa C',
    imageUrl: CAMPAIGN_ASSETS.snacksFlatlay1,
    imageAlt: 'Bánh que và đồ ăn vặt bày sạch sẽ tại gian hàng Đông trao yêu thương',
    inStock: true,
  },
  {
    id: 'ho-kaka',
    name: 'Hổ Kaka',
    category: 'food',
    categoryLabel: 'Đồ ăn',
    price: 3_000,
    unitLabel: '1 gói',
    pairComboPrice: 5_000,
    comboNote: 'Ưu đãi 5.000 đ / 2 gói (tự động giảm)',
    shortDescription: 'Đồ ăn vặt tuổi thơ cay ngọt đậm vị, gói nhỏ xinh tiện chia sẻ cùng bạn cùng lớp.',
    specs: '3.000 đ / 1 gói · 5.000 đ / 2 gói',
    imageUrl: CAMPAIGN_ASSETS.snacksFlatlay1,
    imageAlt: 'Gói Hổ Kaka bày trực tiếp tại gian hàng Khoa Kinh tế APD',
    inStock: true,
    tag: 'Combo 5k/2 gói',
  },
  {
    id: 'nem-sua',
    name: 'Nem sữa',
    category: 'food',
    categoryLabel: 'Đồ ăn',
    price: 3_000,
    unitLabel: '1 gói',
    shortDescription: 'Nem sữa thơm béo ăn liền, chuẩn món tủ của sinh viên Học viện Chính sách và Phát triển.',
    specs: '3.000 đ / 1 gói · Nhận tại Sảnh tầng 1, Tòa C',
    imageUrl: CAMPAIGN_ASSETS.snacksFlatlay1,
    imageAlt: 'Nem nướng và nem sữa tại gian hàng thiện nguyện',
    inStock: true,
  },
  {
    id: 'xuc-xich-ponie',
    name: 'Xúc xích Ponnie',
    category: 'food',
    categoryLabel: 'Đồ ăn',
    price: 15_000,
    unitLabel: '1 gói',
    shortDescription: 'Xúc xích dinh dưỡng Ponnie Bin & Bon thịt heo thơm ngon, nạp năng lượng nhanh giữa các ca học.',
    specs: '15.000 đ / 1 gói · Hàng chính hãng, đóng gói kín',
    imageUrl: CAMPAIGN_ASSETS.menuXucXichPonnie,
    imageAlt: 'Các gói xúc xích dinh dưỡng Ponnie Bin & Bon tại gian hàng Đông trao yêu thương',
    inStock: true,
    tag: 'Bán chạy',
  },
  {
    id: 'banh-trang-tron',
    name: 'Bánh tráng trộn',
    category: 'food',
    categoryLabel: 'Đồ ăn',
    price: 6_000,
    unitLabel: '1 gói',
    shortDescription: 'Bánh tráng trộn đậm vị muối tôm, hành phi thơm lừng, bán chạy top đầu gian hàng.',
    specs: '6.000 đ / 1 gói · Nhận tại Sảnh tầng 1, Tòa C',
    imageUrl: CAMPAIGN_ASSETS.snacksFlatlay2,
    imageAlt: 'Gói bánh tráng trộn tại gian hàng Đông trao yêu thương',
    inStock: true,
    tag: 'Yêu thích',
  },
  {
    id: 'banh-trang-cuon',
    name: 'Bánh tráng cuộn',
    category: 'food',
    categoryLabel: 'Đồ ăn',
    price: 6_000,
    unitLabel: '1 gói',
    shortDescription: 'Bánh tráng cuộn gọn gàng dễ ăn, dẻo thơm cay nhẹ rất hợp thời tiết se lạnh tháng 12.',
    specs: '6.000 đ / 1 gói · Nhận tại Sảnh tầng 1, Tòa C',
    imageUrl: CAMPAIGN_ASSETS.snacksFlatlay2,
    imageAlt: 'Bánh tráng cuộn bày bán tại sảnh Tòa C',
    inStock: true,
  },
  {
    id: 'chan-ga',
    name: 'Chân gà',
    category: 'food',
    categoryLabel: 'Đồ ăn',
    price: 10_000,
    unitLabel: '1 gói',
    shortDescription: 'Chân gà Tương thơm & Chân gà Tứ Xuyên Vạn Gia Hương cay giòn, đóng gói hút chân không sạch sẽ.',
    specs: '10.000 đ / 1 gói · Đóng gói hút chân không',
    imageUrl: CAMPAIGN_ASSETS.menuChanGa,
    imageAlt: 'Gói chân gà tương thơm và chân gà Tứ Xuyên tại gian hàng Đông trao yêu thương',
    inStock: true,
    tag: 'Bán chạy',
  },
  {
    id: 'suon-de-hang-dai',
    name: 'Sườn dê Hằng Đại',
    category: 'food',
    categoryLabel: 'Đồ ăn',
    price: 2_000,
    unitLabel: '1 gói',
    pairComboPrice: 3_000,
    comboNote: 'Ưu đãi 3.000 đ / 2 gói (tự động giảm)',
    shortDescription: 'Món ăn vặt quốc dân chỉ từ 2.000 đ — góp nhỏ nhưng nhân lên niềm vui thật lớn.',
    specs: '2.000 đ / 1 gói · 3.000 đ / 2 gói',
    imageUrl: CAMPAIGN_ASSETS.snacksFlatlay2,
    imageAlt: 'Gói sườn dê Hằng Đại đỏ đặc trưng tại gian hàng gây quỹ',
    inStock: true,
    tag: 'Combo 3k/2 gói',
  },
  {
    id: 'bim-bim-ba-tuyet',
    name: 'Bim bim Bà Tuyết',
    category: 'food',
    categoryLabel: 'Đồ ăn',
    price: 6_000,
    unitLabel: 'Gói nhỏ',
    comboNote: 'Gói to 10.000 đ tại quầy',
    shortDescription: 'Bim bim Đùi Gà / Mái Tôn Bà Tuyết giòn rụm, vị đậm đà cực kỳ được sinh viên ưa chuộng.',
    specs: '6.000 đ / gói nhỏ · 10.000 đ / gói to',
    imageUrl: CAMPAIGN_ASSETS.snacksFlatlay1,
    imageAlt: 'Bim bim Bà Tuyết gói nhỏ và gói to tại gian hàng Khoa Kinh tế',
    inStock: true,
    tag: 'Hot trend',
  },
  {
    id: 'snack-potato',
    name: 'Snack Potato',
    category: 'food',
    categoryLabel: 'Đồ ăn',
    price: 3_000,
    unitLabel: '1 gói',
    pairComboPrice: 5_000,
    comboNote: 'Ưu đãi 5.000 đ / 2 gói (tự động giảm)',
    shortDescription: 'Snack khoai tây lát giòn thơm vị tự nhiên, gói gọn dễ bỏ balo.',
    specs: '3.000 đ / 1 gói · 5.000 đ / 2 gói',
    imageUrl: CAMPAIGN_ASSETS.snacksFlatlay1,
    imageAlt: 'Gói Snack Potato màu xanh đỏ trên bàn gian hàng',
    inStock: true,
  },
  {
    id: 'snack-ca',
    name: 'Snack Cá',
    category: 'food',
    categoryLabel: 'Đồ ăn',
    price: 2_000,
    unitLabel: '1 gói',
    pairComboPrice: 3_000,
    comboNote: 'Ưu đãi 3.000 đ / 2 gói (tự động giảm)',
    shortDescription: 'Snack cá viên chiên giòn mặn ngọt giá 2k cực thân thiện, mua nhiều chia sẻ cả nhóm bạn.',
    specs: '2.000 đ / 1 gói · 3.000 đ / 2 gói',
    imageUrl: CAMPAIGN_ASSETS.menuSnackCa,
    imageAlt: 'Gói Snack Cá Viên Chiên tại gian hàng Đông trao yêu thương',
    inStock: true,
    tag: 'Combo 3k/2 gói',
  },

  // ĐỒ UỐNG (3 món — 100% ảnh sản phẩm sạch không có người)
  {
    id: 'nuoc-goi-oishi',
    name: 'Nước gói Oishi',
    category: 'drink',
    categoryLabel: 'Đồ uống',
    price: 5_000,
    unitLabel: '1 gói',
    shortDescription: 'Nước trái cây túi mát lạnh nhiều hương vị trái cây nhiệt đới, giải khát nhanh sau mỗi tiết học.',
    specs: '5.000 đ / gói · Ướp lạnh sẵn tại sảnh Tòa C',
    imageUrl: CAMPAIGN_ASSETS.menuNuocOishi,
    imageAlt: 'Các túi nước trái cây mát lạnh xếp trên khay đá sạch sẽ',
    inStock: true,
  },
  {
    id: 'tra-tac',
    name: 'Trà tắc (không topping)',
    category: 'drink',
    categoryLabel: 'Đồ uống',
    price: 13_000,
    unitLabel: '1 cốc',
    shortDescription: 'Trà tắc tươi pha thủ công mỗi ngày, vị trà đậm dịu kết hợp quất tươi thanh mát.',
    specs: '13.000 đ / cốc · Pha mới tại chỗ mỗi ngày',
    imageUrl: CAMPAIGN_ASSETS.menuTraTac,
    imageAlt: 'Ly trà tắc đá mát lạnh với lát quất tươi trên mặt bàn gỗ',
    inStock: true,
    tag: 'Pha mới mỗi ngày',
  },
  {
    id: 'tra-thai-xanh',
    name: 'Trà thái xanh (có topping)',
    category: 'drink',
    categoryLabel: 'Đồ uống',
    price: 15_000,
    unitLabel: '1 cốc',
    shortDescription: 'Trà sữa Thái xanh béo thơm kèm thạch tự làm đầy ú ụ, best-seller của gian hàng.',
    specs: '15.000 đ / cốc · Kèm topping thạch mát lạnh',
    imageUrl: CAMPAIGN_ASSETS.menuTraThaiXanh,
    imageAlt: 'Hai cốc trà thái xanh có topping pha chế tại gian hàng gây quỹ Đông trao yêu thương',
    inStock: true,
    tag: 'Best-seller',
  },

  // QUÀ TẶNG (2 món — 100% ảnh sản phẩm sạch không có người)
  {
    id: 'lego-mini',
    name: 'Lego lắp ráp',
    category: 'gift',
    categoryLabel: 'Quà tặng',
    price: 15_000,
    unitLabel: '1 hộp',
    shortDescription: 'Hộp Lego mini lắp ráp mô hình Merry Christmas đáng yêu — món quà nhỏ xinh mùa Giáng sinh gây quỹ.',
    specs: '15.000 đ / 1 hộp · Nhiều mẫu Giáng sinh ngẫu nhiên',
    imageUrl: CAMPAIGN_ASSETS.menuLego,
    imageAlt: 'Các hộp Lego lắp ráp Merry Christmas bày bán tại gian hàng Đông trao yêu thương',
    inStock: true,
    tag: 'Quà Giáng sinh',
  },
  {
    id: 'moc-khoa',
    name: 'Móc khóa lưu niệm',
    category: 'gift',
    categoryLabel: 'Quà tặng',
    price: 10_000,
    unitLabel: '1 chiếc',
    shortDescription: 'Móc khóa thủ công mùa đông xinh xắn treo balo, chìa khóa, lưu giữ kỷ niệm đồng hành cùng chiến dịch.',
    specs: '10.000 đ / 1 chiếc · Nhận trực tiếp tại sảnh Tòa C',
    imageUrl: CAMPAIGN_ASSETS.menuMocKhoa,
    imageAlt: 'Các mẫu móc khóa lưu niệm mùa đông thủ công bày trên khăn vải lanh',
    inStock: true,
    tag: 'Quà lưu niệm',
  },
];

export const INSPIRING_STORIES: InspiringStory[] = [
  {
    id: 'gian-hang-sanh-c',
    location: 'Sảnh tầng 1, Tòa C · Học viện Chính sách và Phát triển',
    dateLabel: '07/12 – 23/12/2026',
    title: 'Từ từng gói bánh 2.000 đ và ly trà tắc đến mùa đông ấm áp cho em nhỏ vùng cao',
    summary:
      'Gian hàng gây quỹ của Liên chi Đoàn Khoa Kinh tế rộn ràng mỗi giờ ra chơi: các bạn sinh viên vừa ghé mua đồ ăn vặt, trà thái xanh, quà Giáng sinh, vừa gửi trọn tấm lòng lên bản xa.',
    metricHighlight: '100% lợi nhuận gian hàng chuyển thẳng vào quỹ Đông trao yêu thương',
    imageUrl: CAMPAIGN_ASSETS.boothCrowd,
    imageAlt: 'Đông đảo sinh viên Học viện Chính sách và Phát triển ghé ủng hộ gian hàng Đông trao yêu thương bên cạnh standee chiến dịch',
    fullText: [
      'Ngay từ những ngày đầu tháng 12, gian hàng "Đông trao yêu thương" tại Sảnh tầng 1, Tòa C đã trở thành điểm hẹn quen thuộc của sinh viên Học viện Chính sách và Phát triển sau mỗi tiết học.',
      'Từ gói sườn dê Hằng Đại 2.000 đ, gói bánh tráng trộn 6.000 đ đến ly trà thái xanh 15.000 đ hay hộp Lego mini, mọi món hàng đều được các bạn tình nguyện viên Khoa Kinh tế tự tay chọn lọc, đóng gói và pha chế cẩn thận.',
      'Dù khoản đóng góp lớn hay nhỏ, mỗi lượt mua hàng và chuyển khoản đều được ghi nhận minh bạch trên hệ thống; đặc biệt các đơn từ 50.000 đ trở lên được trân trọng trao tặng Giấy Chứng Nhận Nhà Hảo Tâm mang tên riêng.',
    ],
  },
  {
    id: 'tinh-nguyen-vien-khoa-kinh-te',
    location: 'Ban Tổ Chức · Liên chi Đoàn Khoa Kinh tế (APD)',
    dateLabel: 'Nhiệm kỳ 2026 - 2027',
    title: 'Nụ cười sau quầy trực và những đôi tay không mỏi vì một mùa đông không lạnh',
    summary:
      'Tranh thủ từng khung giờ trống giữa các ca học, đội ngũ tình nguyện viên Khoa Kinh tế thay phiên nhau pha trà, soạn đơn đặt trước và đối chiếu mã nhận hàng để không một tấm lòng nào bị bỏ lỡ.',
    metricHighlight: 'Gần 50 tình nguyện viên Khoa Kinh tế trực luân phiên suốt 17 ngày',
    imageUrl: CAMPAIGN_ASSETS.boothBuyers,
    imageAlt: 'Tình nguyện viên Khoa Kinh tế tận tình tư vấn menu và đón sinh viên quét mã VietQR ủng hộ tại bàn gian hàng',
    fullText: [
      'Phía sau những bức ảnh rạng rỡ tại sảnh Tòa C là biết bao buổi tối các bạn sinh viên Khoa Kinh tế cùng nhau kiểm đếm hàng hóa, nấu thạch trà thái xanh và chuẩn bị từng gói quà Giáng sinh.',
      'Với hình thức đặt hàng trước trực tuyến và sinh mã đối chiếu ngẫu nhiên (DTYT-XXXXXX), các bạn sinh viên có thể đặt đồ ăn vặt hoặc nước uống trước giờ ra chơi, chuyển khoản qua VietQR và đọc mã để Ban Tổ Chức đối chiếu nhận đồ nhanh chóng.',
      'Tất cả nguồn quỹ thu được sẽ được Ban Chấp Hành Liên chi Đoàn Khoa Kinh tế công khai sao kê và mang lên trao tận tay các em học sinh vùng cao trong chuyến thiện nguyện cuối năm.',
    ],
  },
  {
    id: 'minh-bach-tri-an',
    location: 'Khoa Kinh tế · Học viện Chính sách và Phát triển',
    dateLabel: 'Minh bạch 100%',
    title: 'Quản trị chặt chẽ — Tri ân xứng đáng mọi tấm lòng đồng hành',
    summary:
      'Hệ thống phân tách rõ chế độ Người dùng và Cổng Quản trị viên (chỉ Ban Tổ Chức mới có quyền tra cứu đơn hàng, điều chỉnh bảng giá menu, tải mã QR và phân quyền quản trị viên).',
    metricHighlight: 'Cấp Giấy Chứng Nhận Nhà Hảo Tâm bản ngang cho đơn từ 50.000 đ trở lên',
    imageUrl: CAMPAIGN_ASSETS.boothPacking,
    imageAlt: 'Tình nguyện viên cẩn thận đóng gói các đơn đồ ăn vặt cho sinh viên ủng hộ chiến dịch Đông trao yêu thương',
    fullText: [
      'Để đảm bảo an toàn thông tin và sự minh bạch cho toàn chiến dịch "Đông trao yêu thương", hệ thống tách biệt hoàn toàn không gian trải nghiệm dành cho Người dùng và Cổng Quản trị viên dành riêng cho Ban Tổ Chức.',
      'Người dùng có thể khám phá hành trình thiện nguyện, đặt món tại gian hàng, tải mã QR thanh toán về máy và nhận ngay Giấy Chứng Nhận Nhà Hảo Tâm bản ngang sắc nét với mọi đơn hàng hoặc khoản ủng hộ từ 50.000 đ trở lên.',
      'Ban Tổ Chức sau khi đăng nhập tài khoản Quản trị viên được phân quyền sẽ thực hiện đối chiếu đơn hàng theo MSV/mã nhận hàng, cập nhật giá menu linh hoạt, thay đổi mã QR thanh toán và chỉ định thêm hoặc thu hồi quyền quản trị viên.',
    ],
  },
];

// All 5 uploaded MP3 campaign tracks (real audio files served from /public/assets/aistudio/)
export const CAMPAIGN_PLAYLIST: CampaignSong[] = [
  {
    id: 'nau-an-cho-em',
    title: 'Nấu ăn cho em',
    artist: 'Đen ft. PiaLinh',
    moodNote: 'Gần gũi, ấm áp tinh thần thiện nguyện vùng cao',
    audioUrl: '/assets/aistudio/N_u__n_cho_em_59ad15f0.mp3',
  },
  {
    id: 'di-giua-troi-ruc-ro',
    title: 'Đi giữa trời rực rỡ',
    artist: 'Ngô Lan Hương',
    moodNote: 'Tươi sáng, tràn đầy năng lượng tích cực',
    audioUrl: '/assets/aistudio/_i_Gi_a_Tr_i_R_c_R___From___i_Gi_a_Tr_i_R_c_R____68c06873.mp3',
  },
  {
    id: 'mot-vong-viet-nam',
    title: 'Một vòng Việt Nam (Live)',
    artist: 'Tùng Dương',
    moodNote: 'Tự hào, gắn kết tình cảm đồng bào khắp mọi miền',
    audioUrl: '/assets/aistudio/M_t_V_ng_Vi_t_Nam__Live_At__Ng__i___n__ng_H_t___101426ba.mp3',
  },
  {
    id: 'dieu-tu-te-bay-xa',
    title: 'Điều tử tế bay xa',
    artist: 'Nhiều nghệ sĩ',
    moodNote: 'Lan tỏa trực diện những hành động đẹp mỗi ngày',
    audioUrl: '/assets/aistudio/_i_u_T__T__Bay_Xa_d6ff1e91.mp3',
  },
  {
    id: 'song-nhu-nhung-doa-hoa',
    title: 'Sống như những đóa hoa',
    artist: 'Tạ Quang Thắng & Nhiều nghệ sĩ',
    moodNote: 'Dịu dàng, truyền cảm hứng sống tích cực và sẻ chia',
    audioUrl: '/assets/aistudio/S_ng_Nh__Nh_ng___a_Hoa_d1ab3727.mp3',
  },
];

const EXTRA_BASE_STUDENTS: StudentRecord[] = [
  {
    studentId: '7163101181',
    fullName: 'Hoàng Thị Bích Ngọc',
    className: 'K16-KT01',
    faculty: 'Khoa Kinh tế',
    source: 'seed',
  },
  {
    studentId: '7153101042',
    fullName: 'Trần Gia Huy',
    className: 'K15-KT02',
    faculty: 'Khoa Kinh tế',
    source: 'seed',
  },
  {
    studentId: '7153101089',
    fullName: 'Lê Ngọc Minh Thư',
    className: 'K15-KTPT01',
    faculty: 'Khoa Kinh tế',
    source: 'seed',
  },
  {
    studentId: '7163101025',
    fullName: 'Nguyễn Minh Anh',
    className: 'K16-KT02',
    faculty: 'Khoa Kinh tế',
    source: 'seed',
  },
  {
    studentId: '7163101114',
    fullName: 'Phạm Hoàng Nam',
    className: 'K16-KTQT01',
    faculty: 'Khoa Kinh tế Quốc tế',
    source: 'seed',
  },
];

// Combine official K17 PDF records (349 students across DAUTHAU17A/B, KTNNL17A/B/C, KETOAN17A) + reference students
export const SEED_STUDENTS: StudentRecord[] = [
  ...K17_STUDENT_RECORDS,
  ...EXTRA_BASE_STUDENTS,
];

// Cleared by organizer request: leaderboard & fundraising progress start clean awaiting real entries
export const SEED_CONTRIBUTIONS: ContributionRecord[] = [];
