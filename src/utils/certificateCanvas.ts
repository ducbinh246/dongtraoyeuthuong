import { CAMPAIGN_ASSETS } from '../data/campaignData';
import type {
  CertificateConfig,
  CertificateRenderOptions,
  ContributionRecord,
} from '../types/campaign';
import {
  clampCertificateStyleOptions,
  formatVnd,
} from './campaignLogic';

export function getCertificateFontFamily(): {
  nameFontStack: string;
  nameFontWeight: string;
  metaFontStack: string;
  metaFontWeight: string;
  baseNameWidthRatio: number;
  baseNameCqw: number;
} {
  return {
    nameFontStack: '"Great Vibes", "Dancing Script", "Lora", cursive',
    nameFontWeight: '400',
    metaFontStack: '"Be Vietnam Pro", "Nunito", system-ui, sans-serif',
    metaFontWeight: '700',
    baseNameWidthRatio: 0.068,
    baseNameCqw: 6.8,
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

async function ensureCertificateFontsLoaded(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;
  try {
    const { nameFontStack, nameFontWeight, metaFontStack, metaFontWeight } =
      getCertificateFontFamily();
    await Promise.allSettled([
      document.fonts.load(`${nameFontWeight} 148px ${nameFontStack}`),
      document.fonts.load('400 148px "Great Vibes", cursive'),
      document.fonts.load(`${metaFontWeight} 52px ${metaFontStack}`),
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
  await ensureCertificateFontsLoaded();

  // Exact native A4 landscape dimensions of the cleaned official certificate template (2400 x 1697)
  const width = 2400;
  const height = 1697;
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
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#A37633';
    ctx.lineWidth = 14;
    ctx.strokeRect(36, 36, width - 72, height - 72);
  }

  const { nameFontStack, nameFontWeight, metaFontStack, baseNameWidthRatio } =
    getCertificateFontFamily();
  const goldInk = '#A37633';

  // 1. Donor Full Name centered on the black divider optical axis (x ~ 51.41%, y ~ 47.6%)
  const donorName = ((renderOptions?.overrideName ?? contribution.donorName).trim() || 'Nhà hảo tâm').normalize('NFC');
  const maxNameWidth = width * 0.7;
  let nameFontSize = Math.round(width * baseNameWidthRatio * style.nameScale);
  const minNameFontSize = Math.round(width * 0.025);

  while (nameFontSize > minNameFontSize) {
    ctx.font = `${nameFontWeight} ${nameFontSize}px ${nameFontStack}`;
    if (ctx.measureText(donorName).width <= maxNameWidth) break;
    nameFontSize -= 3;
  }

  const nameX = width * 0.5141;
  const nameY = height * 0.476;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  drawCrispText(
    ctx,
    donorName,
    nameX,
    nameY,
    goldInk,
    Math.max(1.5, Math.round(nameFontSize * 0.015 * 10) / 10),
    goldInk,
  );

  // Class/faculty and MSV lines are intentionally omitted — only donor full name is displayed.

  // 4. Optional Admin-Uploaded Replacement Signature (template already includes Bùi Thanh Ngọc)
  if (signatureImg) {
    const sigCenterX = width * 0.63;
    const maxSigW = 300;
    const maxSigH = 115;
    const scale = Math.min(maxSigW / signatureImg.width, maxSigH / signatureImg.height);
    const drawW = signatureImg.width * scale;
    const drawH = signatureImg.height * scale;
    // Mask built-in signature cleanly only when admin explicitly uploads a replacement signature
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(width * 0.52, height * 0.785, width * 0.22, height * 0.088);
    ctx.drawImage(
      signatureImg,
      sigCenterX - drawW / 2,
      height * 0.79 + (maxSigH - drawH) / 2,
      drawW,
      drawH,
    );
  }

  // 5. Crisp verification & contribution value centered cleanly on the bottom meadow strip
  ctx.font = `700 28px ${metaFontStack}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  drawCrispText(
    ctx,
    `Giá trị đóng góp: ${formatVnd(contribution.amount)}  ·  Mã đối chiếu: ${contribution.pickupCode}`,
    width * 0.514,
    height * 0.957,
    '#1F3D13',
    0,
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
