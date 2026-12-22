import type {
  CampaignSong,
  CertificateConfig,
  ContributionRecord,
  InspiringStory,
  PaymentQrConfig,
  StudentRecord,
  ThematicHighlandScene,
} from '../types/campaign';
import { K17_STUDENT_RECORDS } from './k17Students';
import { DIRECT_BOOTH_SEED_CONTRIBUTIONS } from './directContributionsSeed';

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

// Real campaign assets + thematic highland landscapes
export const CAMPAIGN_ASSETS = {
  apdLogo: '/assets/logos/apd-logo-transparent.png',
  facultyLogo: '/assets/logos/faculty-logo-transparent.png',
  certificateTemplate: '/assets/aistudio/certificate_template_clean_2026.png',
  heroBackdrop: '/assets/aistudio/BACK_b6cc7476.PNG',
  highlandChildrenHero: '/assets/generated/highland-children-winter.jpg',
  highlandValleyBanner: '/assets/generated/highland-valley-school.jpg',
  squarePoster: '/assets/aistudio/IMG_1144_6e8ddea7.PNG',
  standee: '/assets/aistudio/STANDEE_3e361853.PNG',
  christmasPoster: '/assets/aistudio/IMG_1142_f58704ed.PNG',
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
      'Mỗi khoản ủng hộ từ 50.000 đ trở lên sẽ được trân trọng trao tặng Giấy Chứng Nhận Nhà Hảo Tâm chính thức mang dấu đỏ Liên chi Đoàn Khoa Kinh tế.',
    highlight: 'Đóng góp từ 50.000 đ trở lên cấp Giấy Chứng Nhận Nhà Hảo Tâm bản ngang',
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
    title: 'Quét VietQR ủng hộ trực tiếp & minh bạch',
    caption: 'Tình nguyện viên Khoa Kinh tế trực tiếp đón tiếp sinh viên',
    imageUrl: CAMPAIGN_ASSETS.boothBuyers,
    imageAlt: 'Tình nguyện viên Khoa Kinh tế đón tiếp và hướng dẫn sinh viên quét mã VietQR ủng hộ chiến dịch',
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
    title: 'Cẩn thận chuẩn bị từng phần quà gửi lên bản cao',
    caption: '100% nguồn quỹ chuyển thẳng vào chiến dịch thiện nguyện',
    imageUrl: CAMPAIGN_ASSETS.boothPacking,
    imageAlt: 'Tình nguyện viên Khoa Kinh tế chuẩn bị quà cho chiến dịch Đông trao yêu thương',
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

export const INSPIRING_STORIES: InspiringStory[] = [
  {
    id: 'gian-hang-sanh-c',
    location: 'Sảnh tầng 1, Tòa C · Học viện Chính sách và Phát triển',
    dateLabel: '07/12 – 23/12/2026',
    title: 'Từ những đóng góp nhỏ bé đến mùa đông ấm áp cho em nhỏ vùng cao',
    summary:
      'Chiến dịch gây quỹ của Liên chi Đoàn Khoa Kinh tế lan tỏa khắp giảng đường: các bạn sinh viên cùng nhau quyên góp, sẻ chia từng khoản ủng hộ để gửi trọn hơi ấm lên bản xa.',
    metricHighlight: '100% nguồn quỹ chuyển thẳng vào chương trình Đông trao yêu thương',
    imageUrl: CAMPAIGN_ASSETS.boothCrowd,
    imageAlt: 'Đông đảo sinh viên Học viện Chính sách và Phát triển tham gia hưởng ứng chiến dịch Đông trao yêu thương',
    fullText: [
      'Ngay từ những ngày đầu tháng 12, điểm gây quỹ "Đông trao yêu thương" tại Sảnh tầng 1, Tòa C đã trở thành nơi kết nối những tấm lòng thiện nguyện của sinh viên Học viện Chính sách và Phát triển.',
      'Mọi khoản đóng góp trực tiếp hay chuyển khoản qua VietQR đều được trân trọng ghi nhận minh bạch trên hệ thống cộng đồng, góp phần chuẩn bị áo ấm và những suất cơm nóng cho các em học sinh vùng cao.',
      'Đặc biệt, các khoản ủng hộ hoặc tổng đóng góp cộng dồn theo Mã số sinh viên từ 50.000 đ trở lên sẽ được trân trọng trao tặng Giấy Chứng Nhận Nhà Hảo Tâm mang tên riêng.',
    ],
  },
  {
    id: 'tinh-nguyen-vien-khoa-kinh-te',
    location: 'Ban Tổ Chức · Liên chi Đoàn Khoa Kinh tế (APD)',
    dateLabel: 'Nhiệm kỳ 2026 - 2027',
    title: 'Nụ cười sau quầy trực và những đôi tay không mỏi vì một mùa đông không lạnh',
    summary:
      'Tranh thủ từng khung giờ trống giữa các ca học, đội ngũ tình nguyện viên Khoa Kinh tế thay phiên nhau đón tiếp, ghi nhận mã sinh viên và cập nhật đóng góp để không một tấm lòng nào bị bỏ lỡ.',
    metricHighlight: 'Gần 50 tình nguyện viên Khoa Kinh tế trực luân phiên suốt 17 ngày',
    imageUrl: CAMPAIGN_ASSETS.boothBuyers,
    imageAlt: 'Tình nguyện viên Khoa Kinh tế tận tình hướng dẫn sinh viên quét mã VietQR ủng hộ chiến dịch',
    fullText: [
      'Phía sau những bức ảnh rạng rỡ tại sảnh Tòa C là biết bao buổi tối các bạn sinh viên Khoa Kinh tế cùng nhau kiểm đếm kinh phí, phân loại quà ấm và chuẩn bị chuyến hành trình lên bản xa.',
      'Với hình thức ủng hộ trực tuyến qua VietQR và sinh mã đối chiếu ngẫu nhiên (DTYT-XXXXXX), các bạn sinh viên có thể đóng góp nhanh chóng, xem lại bảng vinh danh và tra cứu Giấy Chứng Nhận theo MSV mọi lúc.',
      'Tất cả nguồn quỹ thu được sẽ được Ban Chấp Hành Liên chi Đoàn Khoa Kinh tế tổng hợp minh bạch và mang lên trao tận tay các em học sinh vùng cao trong chuyến thiện nguyện cuối năm.',
    ],
  },
  {
    id: 'minh-bach-tri-an',
    location: 'Khoa Kinh tế · Học viện Chính sách và Phát triển',
    dateLabel: 'Minh bạch 100%',
    title: 'Quản trị chặt chẽ — Tri ân xứng đáng mọi tấm lòng đồng hành',
    summary:
      'Hệ thống phân tách rõ chế độ Người dùng và Cổng Quản trị viên (chỉ Ban Tổ Chức mới xem được danh sách tên người đóng góp, đối chiếu giao dịch, xóa bản ghi không hợp lệ, tải mã QR và phân quyền quản trị viên).',
    metricHighlight: 'Cấp Giấy Chứng Nhận Nhà Hảo Tâm bản ngang cho đóng góp từ 50.000 đ trở lên',
    imageUrl: CAMPAIGN_ASSETS.boothPacking,
    imageAlt: 'Tình nguyện viên cẩn thận chuẩn bị quà cho các em nhỏ vùng cao',
    fullText: [
      'Để đảm bảo an toàn thông tin và sự minh bạch cho toàn chiến dịch "Đông trao yêu thương", hệ thống tách biệt hoàn toàn không gian trải nghiệm dành cho Người dùng và Cổng Quản trị viên dành riêng cho Ban Tổ Chức.',
      'Người dùng có thể khám phá hành trình thiện nguyện, ủng hộ trực tiếp qua mã QR thanh toán và nhận ngay Giấy Chứng Nhận Nhà Hảo Tâm bản ngang sắc nét với mọi khoản đóng góp từ 50.000 đ trở lên.',
      'Ban Tổ Chức sau khi đăng nhập tài khoản Quản trị viên được phân quyền sẽ xem danh sách người đóng góp, đối chiếu giao dịch theo MSV/mã đối chiếu, quản lý/xóa các lượt không hợp lệ, thay đổi mã QR thanh toán và chỉ định thêm hoặc thu hồi quyền quản trị viên.',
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

// Guaranteed organizer-approved contribution so MSV 71731011106 always appears in leaderboard & certificate lookup,
// followed by all 216 valid direct booth purchases imported & normalized from the campaign CSV spreadsheet.
export const SEED_CONTRIBUTIONS: ContributionRecord[] = [
  {
    id: 'seed-71731011106-le-duc-binh',
    donorName: 'Lê Đức Bình',
    studentId: '71731011106',
    className: 'KTNNL17A',
    amount: 60_000,
    type: 'donation',
    itemsSummary: 'Ủng hộ trực tiếp chiến dịch Đông trao yêu thương',
    pickupCode: 'DTYT-717106',
    pickupStatus: 'direct_donation',
    paymentMethod: 'vietqr',
    message: 'Chung tay gửi hơi ấm đến các em nhỏ vùng cao.',
    isPublic: true,
    ownerUid: 'seed',
    createdAtIso: '2026-12-07T08:00:00.000Z',
    source: 'seed',
  },
  ...DIRECT_BOOTH_SEED_CONTRIBUTIONS,
];
