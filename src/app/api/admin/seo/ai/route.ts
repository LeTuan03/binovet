import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAdminAuth } from '@/lib/admin-auth';
import { callAi, listAvailableModels } from '@/lib/gemini';
import { stripHtmlToText } from '@/lib/seo-analyzer';
import { AiProvider } from '@/types/seo';

export async function GET(request: Request) {
  const auth = await requireAdminAuth(request, ['SuperAdmin', 'SEO']);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const logs = await prisma.aiGenerationLog.findMany({
      take: 20,
      orderBy: { createdAt: 'desc' },
    });
    return NextResponse.json(
      logs.map((l) => ({
        ...l,
        id: String(l.id),
        createdAt: l.createdAt.toISOString(),
      }))
    );
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to load AI logs' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const auth = await requireAdminAuth(request, ['SuperAdmin', 'SEO', 'Editor']);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const action = body.action as
      | 'list_models'
      | 'test_connection'
      | 'keyword_research'
      | 'generate_article'
      | 'rewrite_article'
      | 'suggest_meta'
      | 'analyze_content';

    if (!action) {
      return NextResponse.json({ error: 'Thiếu action AI' }, { status: 400 });
    }

    if (action === 'list_models') {
      const provider = (['groq', 'openrouter', 'gemini'].includes(body.provider)
        ? body.provider
        : 'groq') as AiProvider;
      const apiKey = body.apiKey && !String(body.apiKey).includes('••••') ? String(body.apiKey) : undefined;
      const models = await listAvailableModels(provider, apiKey);
      return NextResponse.json({ success: true, provider, models });
    }

    if (action === 'test_connection') {
      const { provider, apiKey, model } = body;
      const validProvider = ['groq', 'openrouter', 'gemini'].includes(provider)
        ? (provider as AiProvider)
        : undefined;
      const res = await callAi({
        prompt: 'Trả về JSON {"status":"ok","message":"Kết nối AI thành công cho hệ thống SEO BINOVET."}',
        jsonMode: true,
        overrideProvider: validProvider,
        overrideApiKey: apiKey && !String(apiKey).includes('••••') ? String(apiKey) : undefined,
        overrideModel: model ? String(model) : undefined,
      });
      return NextResponse.json({ success: true, provider: res.provider, model: res.model, result: res.json });
    }

    if (action === 'keyword_research') {
      const seed = String(body.seed || '').trim();
      const targetAudience = String(body.targetAudience || 'Trang trại chăn nuôi heo, gia cầm, trâu bò tại Việt Nam');
      const language = body.language === 'en' ? 'English' : 'Tiếng Việt';
      if (!seed) {
        return NextResponse.json({ error: 'Vui lòng nhập từ khóa hoặc chủ đề hạt giống' }, { status: 400 });
      }

      const prompt = `Hãy nghiên cứu từ khóa SEO và đề xuất chủ đề bài viết cho lĩnh vực dược thú y / chăn nuôi (website BINOVET).
Chủ đề hạt giống: "${seed}"
Đối tượng mục tiêu: "${targetAudience}"
Ngôn ngữ đầu ra: ${language}

Trả về JSON hợp lệ theo đúng cấu trúc sau:
{
  "primaryKeywords": [
    { "keyword": "...", "searchIntent": "Informational | Commercial | Transactional", "competition": "Thấp | Trung bình | Cao", "reason": "..." }
  ],
  "secondaryKeywords": ["...", "..."],
  "longTailKeywords": ["...", "..."],
  "topicIdeas": [
    {
      "title": "Tiêu đề bài viết chuẩn SEO hấp dẫn",
      "focusKeyword": "từ khóa chính",
      "secondaryKeywords": ["từ khóa phụ 1", "từ khóa phụ 2"],
      "targetAngle": "Mô tả ngắn góc tiếp cận nội dung và giá trị cho người chăn nuôi",
      "estimatedWordCount": 1200
    }
  ]
}
Yêu cầu: Tạo ít nhất 4 primaryKeywords, 8 secondaryKeywords, 6 longTailKeywords, và 6 topicIdeas thực tế, không sáo rỗng.`;

      const res = await callAi({ prompt, jsonMode: true, temperature: 0.7 });
      await prisma.aiGenerationLog.create({
        data: {
          action,
          prompt: seed,
          result: res.json,
          model: res.model,
          createdBy: auth.session.username,
        },
      });
      return NextResponse.json({ success: true, model: res.model, data: res.json });
    }

    if (action === 'generate_article') {
      const topic = String(body.topic || '').trim();
      const focusKeyword = String(body.focusKeyword || '').trim();
      const secondaryKeywords = Array.isArray(body.secondaryKeywords)
        ? body.secondaryKeywords.join(', ')
        : String(body.secondaryKeywords || '');
      const wordCount = Number(body.wordCount || 1200);
      const tone = String(body.tone || '');
      const language = body.language === 'en' ? 'English' : 'Tiếng Việt';
      const category = String(body.category || 'cam-nang');

      if (!topic && !focusKeyword) {
        return NextResponse.json({ error: 'Vui lòng nhập chủ đề hoặc từ khóa chính' }, { status: 400 });
      }

      const prompt = `Hãy viết một bài viết chuyên sâu chuẩn SEO cho website BINOVET.
- Chuyên mục: ${category === 'cam-nang' ? 'Cẩm nang chăn nuôi' : 'Tin tức ngành thú y'}
- Chủ đề / Tiêu đề định hướng: "${topic || focusKeyword}"
- Từ khóa chính (Focus Keyword): "${focusKeyword || topic}"
- Từ khóa phụ: "${secondaryKeywords}"
- Độ dài mục tiêu: khoảng ${wordCount} từ
- Ngôn ngữ: ${language}
${tone ? `- Giọng văn: ${tone}` : ''}

Yêu cầu kỹ thuật SEO bắt buộc:
1. Đoạn mở bài đầu tiên (<p>) phải xuất hiện từ khóa chính một cách tự nhiên.
2. Sử dụng thẻ <h2> và <h3> phân cấp rõ ràng (KHÔNG dùng thẻ <h1> trong nội dung HTML).
3. Phân bổ mật độ từ khóa chính tự nhiên khoảng 1% - 2%, kết hợp các từ khóa phụ.
4. Trình bày sinh động bằng đoạn văn <p>, danh sách <ul><li>, in đậm <strong> các ý quan trọng.
5. Meta Title dài 50–62 ký tự và chứa từ khóa chính. Meta Description dài 130–158 ký tự và chứa từ khóa chính.
6. Đề xuất 3-4 câu hỏi thường gặp (FAQ) sát thực tế.
7. Đề xuất ALT và tên file ảnh đại diện chuẩn SEO (viết thường, không dấu, gạch nối).

Trả về JSON hợp lệ theo cấu trúc:
{
  "title": "...",
  "slug": "url-slug-khong-dau",
  "excerpt": "Đoạn tóm tắt ngắn 2-3 câu thu hút người đọc...",
  "metaTitle": "...",
  "metaDescription": "...",
  "focusKeyword": "...",
  "secondaryKeywords": ["...", "..."],
  "headings": ["H2: ...", "H3: ..."],
  "content": "<h2>...</h2><p>...</p>...",
  "faqItems": [
    { "question": "...", "answer": "..." }
  ],
  "imageSeo": {
    "recommendedAlt": "...",
    "recommendedFilename": "ten-file-anh-chuan-seo.webp",
    "recommendedDescription": "..."
  }
}`;

      const res = await callAi({ prompt, jsonMode: true, temperature: 0.72 });
      await prisma.aiGenerationLog.create({
        data: {
          action,
          prompt: `${topic} [${focusKeyword}]`,
          result: res.json,
          model: res.model,
          createdBy: auth.session.username,
        },
      });
      return NextResponse.json({ success: true, model: res.model, data: res.json });
    }

    if (action === 'rewrite_article') {
      const mode = (body.mode as 'rewrite' | 'expand' | 'optimize' | 'translate_en') || 'optimize';
      const title = String(body.title || '').trim();
      const excerpt = String(body.excerpt || '').trim();
      const content = String(body.content || '').trim();
      const focusKeyword = String(body.focusKeyword || '').trim();
      const secondaryKeywords = Array.isArray(body.secondaryKeywords)
        ? body.secondaryKeywords.join(', ')
        : String(body.secondaryKeywords || '');
      const customInstructions = String(body.instructions || '').trim();

      if (!content && !title) {
        return NextResponse.json({ error: 'Cần có tiêu đề hoặc nội dung bài viết để xử lý' }, { status: 400 });
      }

      const modeInstructions: Record<string, string> = {
        rewrite:
          'Viết lại toàn bộ bài viết với cách diễn đạt mới mẻ, mạch lạc, chuyên nghiệp hơn, không trùng lặp văn phong cũ nhưng vẫn giữ nguyên thông tin chuyên môn.',
        expand:
          'Mở rộng nội dung bài viết sâu sắc hơn, bổ sung thêm các phần hướng dẫn thực hành, lưu ý an toàn sinh học, phân tích nguyên nhân/giải pháp bằng các thẻ H2/H3 rõ ràng (tối thiểu 900 từ).',
        optimize:
          'Tối ưu hóa SEO cho bài viết hiện tại: chuẩn hóa cấu trúc thẻ <h2>, <h3>, đảm bảo từ khóa chính xuất hiện ở đoạn mở bài và trong Heading, phân bổ từ khóa tự nhiên 1%-2%, giữ định dạng HTML sạch cho CKEditor.',
        translate_en:
          'Dịch và bản địa hóa bài viết sang Tiếng Anh chuyên ngành Thú y chuẩn SEO quốc tế (giữ nguyên cấu trúc HTML <h2>, <h3>, <p>, <ul><li>).',
      };

      const prompt = `Thực hiện tác vụ: ${modeInstructions[mode] || modeInstructions.optimize}
${customInstructions ? `Yêu cầu bổ sung từ SEOer: ${customInstructions}` : ''}
Từ khóa chính: "${focusKeyword}"
Từ khóa phụ: "${secondaryKeywords}"

DỮ LIỆU HIỆN TẠI:
Tiêu đề: ${title}
Tóm tắt: ${excerpt}
Nội dung HTML:
${content}

Trả về JSON hợp lệ:
{
  "title": "...",
  "excerpt": "...",
  "content": "<h2>...</h2><p>...</p>...",
  "changesSummary": ["Điểm cải thiện 1", "Điểm cải thiện 2"]
}`;

      const res = await callAi({ prompt, jsonMode: true, temperature: 0.6 });
      await prisma.aiGenerationLog.create({
        data: {
          action,
          prompt: `${mode}: ${title}`,
          result: { title: res.json?.title, changesSummary: res.json?.changesSummary },
          model: res.model,
          createdBy: auth.session.username,
        },
      });
      return NextResponse.json({ success: true, model: res.model, data: res.json });
    }

    if (action === 'suggest_meta') {
      const entityType = String(body.entityType || 'article');
      const title = String(body.title || '').trim();
      const content = stripHtmlToText(String(body.content || '')).slice(0, 3500);
      const focusKeyword = String(body.focusKeyword || '').trim();
      const language = body.language === 'en' ? 'English' : 'Tiếng Việt';

      if (!title && !content) {
        return NextResponse.json({ error: 'Vui lòng nhập tiêu đề hoặc nội dung để AI gợi ý' }, { status: 400 });
      }

      const prompt = `Hãy đề xuất bộ tối ưu SEO cho ${entityType} trên website BINOVET (${language}).
Tiêu đề / Tên hiện tại: "${title}"
Từ khóa chính: "${focusKeyword}"
Nội dung tóm tắt: "${content}"

Trả về JSON hợp lệ:
{
  "focusKeywordSuggestion": "từ khóa chính tốt nhất nếu chưa có",
  "secondaryKeywords": ["từ khóa phụ 1", "từ khóa phụ 2", "từ khóa phụ 3", "từ khóa phụ 4"],
  "metaTitles": ["Phương án 1 (50-60 ký tự)", "Phương án 2", "Phương án 3"],
  "metaDescriptions": ["Phương án 1 (130-158 ký tự)", "Phương án 2", "Phương án 3"],
  "suggestedHeadings": [
    { "tag": "H2", "text": "..." },
    { "tag": "H3", "text": "..." }
  ],
  "faqItems": [
    { "question": "...", "answer": "..." }
  ],
  "imageSeo": {
    "alt": "Mô tả ALT ngắn gọn chứa từ khóa",
    "filename": "ten-file-chuan-seo.webp",
    "description": "Mô tả chi tiết hình ảnh"
  }
}`;

      const res = await callAi({ prompt, jsonMode: true, temperature: 0.65 });
      return NextResponse.json({ success: true, model: res.model, data: res.json });
    }

    if (action === 'analyze_content') {
      const title = String(body.title || '').trim();
      const metaTitle = String(body.metaTitle || '').trim();
      const metaDescription = String(body.metaDescription || '').trim();
      const focusKeyword = String(body.focusKeyword || '').trim();
      const content = stripHtmlToText(String(body.content || '')).slice(0, 4500);

      if (!content && !title) {
        return NextResponse.json({ error: 'Cần có nội dung để phân tích' }, { status: 400 });
      }

      const prompt = `Hãy đóng vai Chuyên gia SEO & Chuyên gia Thú y đánh giá chất lượng SEO và mức độ hữu ích (E-E-A-T) của bài viết sau:
Tiêu đề: "${title}"
Meta Title: "${metaTitle}"
Meta Description: "${metaDescription}"
Từ khóa chính: "${focusKeyword}"
Nội dung:
${content}

Trả về JSON hợp lệ:
{
  "overallAssessment": "Nhận xét tổng quan ngắn gọn về chất lượng SEO & chuyên môn",
  "strengths": ["Điểm mạnh 1", "Điểm mạnh 2"],
  "weaknesses": ["Điểm yếu / lỗ hổng nội dung 1", "Điểm yếu 2"],
  "actionableImprovements": [
    { "priority": "Cao | Trung bình | Thấp", "area": "Meta | Từ khóa | Cấu trúc | Nội dung | Hình ảnh", "suggestion": "Hướng dẫn chỉnh sửa cụ thể" }
  ],
  "missingSubtopics": ["Chủ đề phụ nên bổ sung để tăng độ sâu bài viết"],
  "recommendedInternalLinks": ["Gợi ý anchor text hoặc trang nên liên kết nội bộ trên BINOVET (vd: /san-pham, /cam-nang-chan-nuoi)"]
}`;

      const res = await callAi({ prompt, jsonMode: true, temperature: 0.5 });
      return NextResponse.json({ success: true, model: res.model, data: res.json });
    }

    return NextResponse.json({ error: 'Action AI không hợp lệ' }, { status: 400 });
  } catch (error: any) {
    console.error('Gemini AI API error:', error);
    return NextResponse.json(
      { error: error.message || 'Lỗi khi gọi Gemini AI' },
      { status: 500 }
    );
  }
}
