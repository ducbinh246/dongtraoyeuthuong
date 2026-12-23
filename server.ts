import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const MAX_RAW_TEXT_LENGTH = 60_000;
const MAX_HINT_LENGTH = 500;
const MAX_EXTRACTED_ITEMS = 500;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 20;

const aiClient = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

const rateLimitBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(clientKey: string): boolean {
  const now = Date.now();
  const bucket = rateLimitBuckets.get(clientKey);
  if (!bucket || now >= bucket.resetAt) {
    rateLimitBuckets.set(clientKey, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    if (rateLimitBuckets.size > 500) {
      for (const [k, v] of rateLimitBuckets.entries()) {
        if (now >= v.resetAt) rateLimitBuckets.delete(k);
      }
    }
    return true;
  }
  if (bucket.count >= RATE_LIMIT_MAX_REQUESTS) {
    return false;
  }
  bucket.count += 1;
  return true;
}

interface SanitizedExtractedItem {
  studentId: string;
  donorName: string;
  className: string;
  amount: number;
  note: string;
  paymentChannel: string;
}

function sanitizeExtractedItems(rawItems: unknown): SanitizedExtractedItem[] {
  if (!Array.isArray(rawItems)) return [];
  const results: SanitizedExtractedItem[] = [];
  for (const entry of rawItems.slice(0, MAX_EXTRACTED_ITEMS)) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const donorName = String(obj.donorName ?? '').trim().replace(/\s+/g, ' ').slice(0, 100);
    const studentId = String(obj.studentId ?? '')
      .trim()
      .toUpperCase()
      .replace(/\s+/g, '')
      .replace(/[^A-Z0-9_-]/g, '')
      .slice(0, 32);
    const className = String(obj.className ?? '').trim().replace(/\s+/g, ' ').slice(0, 80);
    const note = String(obj.note ?? '').trim().replace(/\s+/g, ' ').slice(0, 180);
    const paymentChannelRaw = String(obj.paymentChannel ?? '').trim().toLowerCase();
    const paymentChannel =
      paymentChannelRaw.includes('qr') ||
      paymentChannelRaw.includes('ck') ||
      paymentChannelRaw.includes('chuyển khoản') ||
      paymentChannelRaw.includes('chuyen khoan') ||
      paymentChannelRaw.includes('bank') ||
      paymentChannelRaw === 'vietqr'
        ? 'vietqr'
        : 'cash';

    const parsedAmount = Number(obj.amount);
    const amount = Number.isFinite(parsedAmount) && parsedAmount > 0 ? Math.round(parsedAmount) : 0;

    if (!donorName && !studentId) continue;
    results.push({
      studentId,
      donorName,
      className,
      amount,
      note,
      paymentChannel,
    });
  }
  return results;
}

function mapGeminiErrorResponse(err: unknown): { status: number; message: string } {
  const errObj = err as { status?: number; code?: number; message?: string } | null;
  const statusCode = Number(errObj?.status || errObj?.code || 0);
  const rawMessage = String(errObj?.message || '');

  if (statusCode === 400 && /API_KEY|api key/i.test(rawMessage)) {
    return {
      status: 400,
      message: 'Khóa GEMINI_API_KEY không hợp lệ. Vui lòng kiểm tra lại trong Settings > Secrets.',
    };
  }
  if (statusCode === 403 || /PERMISSION_DENIED/i.test(rawMessage)) {
    return {
      status: 403,
      message: 'Không có quyền truy cập dịch vụ AI với khóa hiện tại. Vui lòng kiểm tra Settings > Secrets.',
    };
  }
  if (statusCode === 429 || /RESOURCE_EXHAUSTED/i.test(rawMessage)) {
    return {
      status: 429,
      message: 'Dịch vụ AI đang quá tải hoặc vượt hạn mức. Vui lòng thử lại sau ít phút.',
    };
  }
  if (statusCode === 503 || /high demand|UNAVAILABLE/i.test(rawMessage)) {
    return {
      status: 503,
      message: 'Dịch vụ AI đang tạm thời quá tải. Vui lòng thử lại sau ít giây hoặc dùng chế độ đọc file tự động.',
    };
  }
  return {
    status: 502,
    message: 'Không thể trích xuất bằng AI lúc này. Bạn có thể thử lại hoặc dùng chế độ đọc file tự động.',
  };
}

const EXTRACTION_SYSTEM_INSTRUCTION = `Bạn là trợ lý trích xuất dữ liệu đóng góp từ thiện sinh viên Việt Nam (chiến dịch Đông trao yêu thương - Học viện Chính sách và Phát triển).
Nhiệm vụ: Đọc dữ liệu bảng hoặc văn bản tự do KHÔNG THEO TRÌNH TỰ CỘT CỐ ĐỊNH và trích xuất danh sách từng người ủng hộ dưới dạng mảng JSON.

Quy tắc bắt buộc:
1. Bỏ qua dòng tiêu đề, dòng tổng cộng, dòng ghi chú chung hoặc dòng trống.
2. Nhận diện đúng từng trường dù đứng ở bất kỳ vị trí nào:
   - studentId: Mã số sinh viên (MSV, thường 7-12 chữ số, để "" nếu không có).
   - donorName: Họ và tên đầy đủ của người đóng góp (viết hoa chữ cái đầu mỗi từ nếu bị viết thường, giữ đúng dấu tiếng Việt).
   - className: Tên lớp hoặc lớp · khoa nếu có (để "" nếu không có).
   - amount: Số tiền tính bằng VNĐ (số nguyên dương). Quy đổi chính xác cách viết tắt sinh viên Việt Nam:
     * "52", "63", "150" (số nguyên từ 10 đến 499 không kèm đơn vị) -> 52000, 63000, 150000
     * "51k", "51k)", "55.5k", "55 nghìn", "55 ngàn" -> 51000, 55500, 55000
     * "1.5tr", "1,2 triệu", "2 trieu" -> 1500000, 1200000, 2000000
     * "50.000 đ", "120,000 VND" -> 50000, 120000
     * KHÔNG tự bịa số tiền nếu dòng đó hoàn toàn không ghi tiền (trả về 0).
   - note: Nội dung mua hàng, ghi chú, hoặc ngày giao dịch nếu có (để "" nếu không có).
   - paymentChannel: "vietqr" nếu thấy CK / chuyển khoản / QR / bank / momo / vnpay, ngược lại "cash".
3. Giữ nguyên tất cả các lượt nếu một sinh viên ủng hộ nhiều lần (KHÔNG tự gộp dòng).
4. Chỉ trả về mảng JSON đúng schema, không thêm văn bản giải thích.`;

const EXTRACTION_RESPONSE_SCHEMA = {
  type: 'array',
  items: {
    type: 'object',
    properties: {
      studentId: { type: 'string', description: 'Mã số sinh viên (MSV) nếu có, không có thì để rỗng.' },
      donorName: { type: 'string', description: 'Họ và tên người đóng góp.' },
      className: { type: 'string', description: 'Tên lớp / khoa nếu có.' },
      amount: { type: 'integer', description: 'Số tiền đóng góp tính bằng VNĐ (số nguyên).' },
      note: { type: 'string', description: 'Nội dung / món / ngày / ghi chú nếu có.' },
      paymentChannel: {
        type: 'string',
        enum: ['cash', 'vietqr'],
        description: 'vietqr nếu chuyển khoản/CK/QR, cash nếu tiền mặt hoặc không rõ.',
      },
    },
    required: ['donorName', 'amount'],
  },
};

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, aiConfigured: Boolean(aiClient) });
  });

  app.post('/api/ai/extract-contributions', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({
        error: 'Bạn đang gửi yêu cầu trích xuất quá nhanh. Vui lòng đợi khoảng 1 phút rồi thử lại.',
      });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const rawText = typeof body.rawText === 'string' ? body.rawText.trim() : '';
    const hint = typeof body.hint === 'string' ? body.hint.trim().slice(0, MAX_HINT_LENGTH) : '';

    if (rawText.length < 2) {
      res.status(400).json({
        error: 'Vui lòng tải file hoặc dán nội dung danh sách đóng góp trước khi trích xuất bằng AI.',
      });
      return;
    }

    if (rawText.length > MAX_RAW_TEXT_LENGTH) {
      res.status(413).json({
        error: `Nội dung quá dài (tối đa ${MAX_RAW_TEXT_LENGTH.toLocaleString('vi-VN')} ký tự mỗi lần trích xuất AI). Vui lòng chia nhỏ file.`,
      });
      return;
    }

    if (!aiClient) {
      res.status(503).json({
        error:
          'Tính năng trích xuất bằng AI chưa có khóa GEMINI_API_KEY trên máy chủ. Vui lòng kiểm tra Settings > Secrets hoặc dùng nút đọc file tự động không cần AI.',
      });
      return;
    }

    try {
      const prompt = hint
        ? `Gợi ý thêm từ người nhập: ${hint}\n\nDữ liệu cần trích xuất:\n${rawText}`
        : `Dữ liệu cần trích xuất:\n${rawText}`;

      const interaction = await aiClient.interactions.create({
        model: 'gemini-3.5-flash-lite',
        system_instruction: EXTRACTION_SYSTEM_INSTRUCTION,
        input: prompt,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: EXTRACTION_RESPONSE_SCHEMA,
        },
      });

      const outputText = (interaction.output_text || '').trim();
      if (!outputText) {
        res.status(502).json({
          error: 'AI không trả về dữ liệu trích xuất. Vui lòng thử lại hoặc kiểm tra định dạng nội dung.',
        });
        return;
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(outputText);
      } catch {
        const cleaned = outputText.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
        parsed = JSON.parse(cleaned);
      }

      const items = sanitizeExtractedItems(parsed);
      res.json({ items });
    } catch (err) {
      console.error('[ai/extract-contributions] error:', err);
      const mapped = mapGeminiErrorResponse(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get(/^(?!\/api(?:\/|$)).*/, (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, HOST, () => {
    console.log(`Server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
