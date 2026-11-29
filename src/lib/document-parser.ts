import zlib from 'node:zlib';

const MAX_EXTRACTED_CHARS = 30_000;

function decodeEntities(input: string): string {
  const named: Record<string, string> = {
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: "'",
    nbsp: ' ',
  };
  return input
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&([a-z]+);/gi, (m, name) => named[name.toLowerCase()] ?? m);
}

function normalizeText(text: string): string {
  const clean = text
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (clean.length <= MAX_EXTRACTED_CHARS) return clean;
  return `${clean.slice(0, MAX_EXTRACTED_CHARS)}\n\n[...Nội dung tài liệu đã được rút gọn ở ${MAX_EXTRACTED_CHARS} ký tự...]`;
}

function stripHtml(html: string): string {
  return decodeEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<\/(p|div|h[1-6]|li|tr|section|article|br)\s*>/gi, '\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
  );
}

/**
 * Extracts `word/document.xml` from a .docx ZIP buffer using the ZIP Central Directory
 * so entries using data descriptors (compressedSize = 0 in local header) still work reliably.
 */
function extractZipEntry(zip: Buffer, targetEntryName: string): Buffer | null {
  // Search backwards for End of Central Directory signature 0x06054b50
  const minOffset = Math.max(0, zip.length - 65_557);
  let eocdOffset = -1;
  for (let i = zip.length - 22; i >= minOffset; i--) {
    if (zip.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) return null;

  const totalEntries = zip.readUInt16LE(eocdOffset + 10);
  const cdOffset = zip.readUInt32LE(eocdOffset + 16);
  let cursor = cdOffset;

  for (let idx = 0; idx < totalEntries && cursor + 46 <= zip.length; idx++) {
    if (zip.readUInt32LE(cursor) !== 0x02014b50) break;

    const compressionMethod = zip.readUInt16LE(cursor + 10);
    const compressedSize = zip.readUInt32LE(cursor + 20);
    const fileNameLength = zip.readUInt16LE(cursor + 28);
    const extraLength = zip.readUInt16LE(cursor + 30);
    const commentLength = zip.readUInt16LE(cursor + 32);
    const localHeaderOffset = zip.readUInt32LE(cursor + 42);

    const entryName = zip.toString('utf8', cursor + 46, cursor + 46 + fileNameLength);
    cursor += 46 + fileNameLength + extraLength + commentLength;

    if (entryName !== targetEntryName) continue;
    if (localHeaderOffset + 30 > zip.length) return null;
    if (zip.readUInt32LE(localHeaderOffset) !== 0x04034b50) return null;

    const localNameLen = zip.readUInt16LE(localHeaderOffset + 26);
    const localExtraLen = zip.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > zip.length) return null;

    const payload = zip.subarray(dataStart, dataEnd);
    if (compressionMethod === 0) return payload;
    if (compressionMethod === 8) return zlib.inflateRawSync(payload);
    return null;
  }

  return null;
}

function extractDocxText(buffer: Buffer): string {
  const xmlBuf = extractZipEntry(buffer, 'word/document.xml');
  if (!xmlBuf) {
    throw new Error('Không thể đọc nội dung tệp DOCX (tệp có thể bị hỏng hoặc không đúng định dạng).');
  }
  const xml = xmlBuf.toString('utf8');
  const withBreaks = xml
    .replace(/<\/w:p>/gi, '\n')
    .replace(/<w:br\b[^>]*\/?>/gi, '\n')
    .replace(/<\/w:tr>/gi, '\n')
    .replace(/<w:tab\b[^>]*\/?>/gi, ' ')
    .replace(/<\/w:tc>/gi, ' | ')
    .replace(/<[^>]+>/g, '');

  return normalizeText(decodeEntities(withBreaks));
}

export function extractDocumentText(fileName: string, buffer: Buffer): string {
  const ext = (fileName.split('.').pop() || '').toLowerCase();

  if (ext === 'docx') {
    return extractDocxText(buffer);
  }

  if (ext === 'doc') {
    throw new Error('Định dạng .doc cũ chưa được hỗ trợ trích xuất trực tiếp. Vui lòng lưu sang .docx, .pdf hoặc .txt.');
  }

  if (ext === 'html' || ext === 'htm') {
    return normalizeText(stripHtml(buffer.toString('utf8')));
  }

  if (['txt', 'md', 'markdown', 'csv', 'json', 'xml', 'log', 'yaml', 'yml'].includes(ext)) {
    return normalizeText(buffer.toString('utf8'));
  }

  throw new Error(`Định dạng tệp ".${ext || 'unknown'}" chưa được hỗ trợ. Hỗ trợ: PDF, DOCX, TXT, MD, CSV, JSON, HTML.`);
}
