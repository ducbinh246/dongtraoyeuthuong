import {
  CAMPAIGN_ASSETS,
  CAMPAIGN_FACULTY,
} from '../data/campaignData';
import type {
  CertificateConfig,
  CertificateFontPreset,
  CertificateRenderOptions,
  CertificateStyleOptions,
  ContributionRecord,
} from '../types/campaign';
import { clampCertificateStyleOptions, formatVnd } from './campaignLogic';

export function getCertificateFontFamily(preset: CertificateFontPreset): {
  nameFontStack: string;
  nameFontWeight: string;
  metaFontStack: string;
  metaFontWeight: string;
} {
  if (preset === 'sans-bold') {
    return {
      nameFontStack: '"Be Vietnam Pro", "Nunito", system-ui, sans-serif',
      nameFontWeight: '800',
      metaFontStack: '"Be Vietnam Pro", "Nunito", system-ui, sans-serif',
      metaFontWeight: '700',
    };
  }
  if (preset === 'serif-classic') {
    return {
      nameFontStack: '"Lora", "Noto Serif", Georgia, serif',
      nameFontWeight: '700',
      metaFontStack: '"Be Vietnam Pro", "Nunito", system-ui, sans-serif',
      metaFontWeight: '700',
    };
  }
  return {
    nameFontStack: '"Noto Serif", "Lora", Georgia, serif',
    nameFontWeight: '700',
    metaFontStack: '"Be Vietnam Pro", "Nunito", system-ui, sans-serif',
    metaFontWeight: '700',
  };
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * Processes an admin-uploaded signature image file: resizes cleanly to max 460x170
 * and softly strips pure-white paper backgrounds so signatures blend naturally onto the certificate.
 */
export async function processSignatureImageFile(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objectUrl);
    if (!img) {
      throw new Error('Không thể đọc tệp ảnh chữ ký.');
    }

    const maxW = 460;
    const maxH = 170;
    const scale = Math.min(1, maxW / img.width, maxH / img.height);
    const targetW = Math.max(1, Math.round(img.width * scale));
    const targetH = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Trình duyệt không hỗ trợ xử lý ảnh.');

    ctx.drawImage(img, 0, 0, targetW, targetH);

    // Strip near-white background pixels so scanned/photographed signatures blend cleanly
    const imageData = ctx.getImageData(0, 0, targetW, targetH);
    const data = imageData.data;
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const a = data[i + 3];
      if (a > 0 && r > 235 && g > 235 && b > 235) {
        data[i + 3] = 0;
      } else if (a > 0 && r > 215 && g > 215 && b > 215) {
        const brightness = (r + g + b) / 3;
        const fade = Math.max(0, Math.min(1, (238 - brightness) / 23));
        data[i + 3] = Math.round(a * fade);
      }
    }
    ctx.putImageData(imageData, 0, 0);

    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Compresses an admin-uploaded proof photo (receipt, bank transfer screenshot, handover scene)
 * to JPEG <= ~360KB so each Firestore /proofs/{proofId} document stays well under limits.
 */
export async function processProofImageFile(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objectUrl);
    if (!img) {
      throw new Error('Không thể đọc tệp ảnh minh chứng.');
    }

    const attempts: { maxSide: number; quality: number }[] = [
      { maxSide: 1080, quality: 0.78 },
      { maxSide: 860, quality: 0.68 },
      { maxSide: 680, quality: 0.58 },
    ];

    for (const attempt of attempts) {
      const scale = Math.min(1, attempt.maxSide / Math.max(img.width, img.height));
      const targetW = Math.max(80, Math.round(img.width * scale));
      const targetH = Math.max(80, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Trình duyệt không hỗ trợ xử lý ảnh.');

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, targetW, targetH);

      const dataUrl = canvas.toDataURL('image/jpeg', attempt.quality);
      if (dataUrl.length <= 380_000) {
        return dataUrl;
      }
    }

    throw new Error('Ảnh quá lớn sau khi nén. Vui lòng chọn ảnh dung lượng nhẹ hơn.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function ensureCertificateFontsLoaded(style: CertificateStyleOptions): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;
  try {
    const { nameFontStack, nameFontWeight, metaFontStack, metaFontWeight } =
      getCertificateFontFamily(style.fontPreset);
    await Promise.allSettled([
      document.fonts.load(`${nameFontWeight} 96px ${nameFontStack}`),
      document.fonts.load(`${metaFontWeight} 40px ${metaFontStack}`),
      document.fonts.load('700 32px "JetBrains Mono", monospace'),
      document.fonts.ready,
    ]);
  } catch {
    // Proceed cleanly even if custom font loading fails offline
  }
}

function drawCrispText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  fillStyle: string,
  haloWidth: number,
  haloColor = 'rgba(250, 246, 233, 0.94)',
): void {
  if (haloWidth > 0) {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    ctx.strokeStyle = haloColor;
    ctx.lineWidth = haloWidth;
    ctx.strokeText(text, x, y);
    ctx.restore();
  }
  ctx.fillStyle = fillStyle;
  ctx.fillText(text, x, y);
}

export async function renderCertificateToDataUrl(
  contribution: ContributionRecord,
  certificateConfig: CertificateConfig,
  _issueDate: Date = new Date(),
  renderOptions?: CertificateRenderOptions,
): Promise<string> {
  const style = clampCertificateStyleOptions(renderOptions?.style);
  await ensureCertificateFontsLoaded(style);

  // Exact native 4:3 dimensions of the official certificate template (2336 x 1752)
  const width = 2336;
  const height = 1752;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const [templateImg, signatureImg] = await Promise.all([
    loadImage(CAMPAIGN_ASSETS.certificateTemplate),
    certificateConfig.signatureDataUrl ? loadImage(certificateConfig.signatureDataUrl) : Promise.resolve(null),
  ]);

  if (templateImg) {
    ctx.drawImage(templateImg, 0, 0, width, height);
  } else {
    ctx.fillStyle = '#FAF6E9';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#1E6F4E';
    ctx.lineWidth = 18;
    ctx.strokeRect(36, 36, width - 72, height - 72);
  }

  const { nameFontStack, nameFontWeight, metaFontStack, metaFontWeight } =
    getCertificateFontFamily(style.fontPreset);

  // 1. Donor Full Name centered/aligned above the gold horizontal divider (y ~ 38.6%-46.2%)
  const donorName = (renderOptions?.overrideName ?? contribution.donorName).trim() || 'Nhà hảo tâm';
  const maxNameWidth = width * 0.72;
  let nameFontSize = Math.round(width * 0.041 * style.nameScale); // ~96px at scale 1
  const minNameFontSize = Math.round(width * 0.022);

  while (nameFontSize > minNameFontSize) {
    ctx.font = `${nameFontWeight} ${nameFontSize}px ${nameFontStack}`;
    if (ctx.measureText(donorName).width <= maxNameWidth) break;
    nameFontSize -= 3;
  }

  const anchorPctX =
    style.nameAlign === 'left'
      ? 14 + style.nameOffsetX
      : style.nameAlign === 'right'
        ? 86 + style.nameOffsetX
        : 50 + style.nameOffsetX;
  const nameX = width * (anchorPctX / 100);
  const nameY = height * ((42.3 + style.nameOffsetY) / 100);

  ctx.textAlign = style.nameAlign;
  ctx.textBaseline = 'middle';
  drawCrispText(
    ctx,
    donorName,
    nameX,
    nameY,
    '#0B462B',
    style.strokeEnhance ? Math.max(5, Math.round(nameFontSize * 0.095)) : 0,
  );

  // 2. Khoa/Viện value right beside printed "Khoa/Viện:" label (printed label ends x ~ 36.4%, center y ~ 50.6%)
  const facultyOrClass =
    (renderOptions?.overrideClassName ?? contribution.className).trim() || CAMPAIGN_FACULTY;
  const maxFacultyWidth = width * 0.184;
  let facultyFontSize = Math.round(width * 0.0155 * style.metaScale); // ~36px at scale 1
  const minMetaFontSize = Math.round(width * 0.0105);

  while (facultyFontSize > minMetaFontSize) {
    ctx.font = `${metaFontWeight} ${facultyFontSize}px ${metaFontStack}`;
    if (ctx.measureText(facultyOrClass).width <= maxFacultyWidth) break;
    facultyFontSize -= 2;
  }
  let displayFaculty = facultyOrClass;
  if (ctx.measureText(displayFaculty).width > maxFacultyWidth) {
    while (displayFaculty.length > 4 && ctx.measureText(`${displayFaculty}…`).width > maxFacultyWidth) {
      displayFaculty = displayFaculty.slice(0, -1);
    }
    displayFaculty = `${displayFaculty}…`;
  }

  const metaY = height * ((50.7 + style.metaOffsetY) / 100);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `${metaFontWeight} ${facultyFontSize}px ${metaFontStack}`;
  drawCrispText(
    ctx,
    displayFaculty,
    width * ((37.2 + style.metaOffsetX) / 100),
    metaY,
    '#102018',
    style.strokeEnhance ? Math.max(3, Math.round(facultyFontSize * 0.12)) : 0,
  );

  // 3. MSV value right beside printed "MSV:" label
  const studentIdText =
    (renderOptions?.overrideStudentId ?? contribution.studentId).trim() || 'Khách ủng hộ';
  const msvFontSize = Math.round(width * 0.016 * style.metaScale);
  ctx.font = `${metaFontWeight} ${msvFontSize}px ${metaFontStack}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  drawCrispText(
    ctx,
    studentIdText,
    width * ((61.4 + style.metaOffsetX) / 100),
    metaY,
    '#102018',
    style.strokeEnhance ? Math.max(3, Math.round(msvFontSize * 0.12)) : 0,
  );

  // 4. Optional Admin-Uploaded BTC Signature & Signer Name beside the round red stamp
  const sigCenterX = width * 0.788;
  if (signatureImg) {
    const maxSigW = 320;
    const maxSigH = 128;
    const scale = Math.min(maxSigW / signatureImg.width, maxSigH / signatureImg.height);
    const drawW = signatureImg.width * scale;
    const drawH = signatureImg.height * scale;
    ctx.drawImage(
      signatureImg,
      sigCenterX - drawW / 2,
      height * 0.772 + (maxSigH - drawH) / 2,
      drawW,
      drawH,
    );
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  if (certificateConfig.signerName) {
    ctx.font = `700 26px ${metaFontStack}`;
    drawCrispText(
      ctx,
      certificateConfig.signerName.toUpperCase(),
      sigCenterX,
      height * 0.870,
      '#102018',
      style.strokeEnhance ? 3 : 0,
    );
  }
  if (certificateConfig.signerRole) {
    ctx.font = `600 21px ${metaFontStack}`;
    drawCrispText(
      ctx,
      certificateConfig.signerRole.toUpperCase(),
      sigCenterX,
      height * 0.888,
      '#3B4D42',
      style.strokeEnhance ? 2 : 0,
    );
  }

  // 5. Crisp verification & contribution value cleanly clear of corner flourishes
  ctx.font = `700 25px ${metaFontStack}`;
  ctx.textAlign = 'center';
  drawCrispText(
    ctx,
    `Giá trị đóng góp: ${formatVnd(contribution.amount)}  ·  Mã đối chiếu: ${contribution.pickupCode}`,
    width * 0.635,
    height * 0.914,
    '#2F4036',
    style.strokeEnhance ? 3 : 0,
  );

  return canvas.toDataURL('image/png');
}

export async function downloadCertificatePng(
  contribution: ContributionRecord,
  certificateConfig: CertificateConfig,
  issueDate: Date = new Date(),
  renderOptions?: CertificateRenderOptions,
): Promise<void> {
  const dataUrl = await renderCertificateToDataUrl(
    contribution,
    certificateConfig,
    issueDate,
    renderOptions,
  );
  if (!dataUrl) return;
  const resolvedName = (renderOptions?.overrideName ?? contribution.donorName).trim();
  const safeName = resolvedName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .toLowerCase();
  const fileName = `chung-nhan-dong-trao-yeu-thuong-${safeName || 'nha-hao-tam'}-${contribution.pickupCode}.png`;

  try {
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = fileName;
    link.href = blobUrl;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
  } catch {
    const link = document.createElement('a');
    link.download = fileName;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }
}
