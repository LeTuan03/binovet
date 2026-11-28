"use client";

import React, { useState } from 'react';
import { Segmented } from 'antd';
import { MobileOutlined, ShareAltOutlined, SearchOutlined } from '@ant-design/icons';

interface SerpPreviewProps {
  title: string;
  description: string;
  url: string;
  ogTitle?: string;
  ogDescription?: string;
  ogImage?: string;
  siteName?: string;
}

export default function SerpPreview({
  title,
  description,
  url,
  ogTitle,
  ogDescription,
  ogImage,
  siteName = 'BINOVET',
}: SerpPreviewProps) {
  const [mode, setMode] = useState<'desktop' | 'mobile' | 'social'>('desktop');

  const displayTitle = (title || 'Tiêu đề trang chưa được thiết lập').slice(0, 68);
  const displayDesc = (description || 'Mô tả Meta Description sẽ hiển thị tại đây trên kết quả tìm kiếm Google. Hãy viết hấp dẫn và chứa từ khóa chính (120–160 ký tự).').slice(0, 165);
  const cleanUrl = url || 'https://binovet.com.vn';

  return (
    <div className="rounded-2xl border border-[#eef1f5] bg-[#fbfcfe] p-4 space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-xs font-bold uppercase tracking-wider text-[#4a5a6a]">
          Xem trước hiển thị (SERP & Open Graph)
        </span>
        <Segmented
          size="small"
          value={mode}
          onChange={(v) => setMode(v as any)}
          options={[
            { label: <span className="text-xs"><SearchOutlined /> Google PC</span>, value: 'desktop' },
            { label: <span className="text-xs"><MobileOutlined /> Mobile</span>, value: 'mobile' },
            { label: <span className="text-xs"><ShareAltOutlined /> Facebook OG</span>, value: 'social' },
          ]}
        />
      </div>

      {mode !== 'social' ? (
        <div
          className={`bg-white rounded-xl border border-[#e7e2d8] p-4 transition-all ${
            mode === 'mobile' ? 'max-w-[360px]' : 'w-full'
          }`}
        >
          <div className="flex items-center gap-2 mb-1.5">
            <div className="w-6 h-6 rounded-full bg-[#0a4d8c] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
              B
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#202124] truncate">{siteName}</div>
              <div className="text-[11px] text-[#4d5156] truncate">{cleanUrl}</div>
            </div>
          </div>
          <div className="text-[#1a0dab] text-[18px] font-medium leading-snug hover:underline cursor-pointer line-clamp-2">
            {displayTitle}
          </div>
          <div className="text-[#4d5156] text-[13px] leading-relaxed mt-1 line-clamp-3">
            {displayDesc}
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-[#dce1e8] overflow-hidden max-w-[480px]">
          <div className="aspect-[1200/630] bg-[#f1f5fb] overflow-hidden flex items-center justify-center">
            {ogImage ? (
              <img src={ogImage} alt={ogTitle || displayTitle} className="w-full h-full object-cover" />
            ) : (
              <span className="text-xs text-[#94a3b8]">Chưa có ảnh Open Graph (1200×630)</span>
            )}
          </div>
          <div className="p-3 bg-[#f2f3f5] border-t border-[#e5e7eb]">
            <div className="text-[11px] uppercase tracking-wide text-[#606770]">
              {cleanUrl.replace(/^https?:\/\//, '').split('/')[0]}
            </div>
            <div className="text-sm font-bold text-[#1c1e21] mt-0.5 line-clamp-1">
              {ogTitle || displayTitle}
            </div>
            <div className="text-xs text-[#606770] mt-0.5 line-clamp-2">
              {ogDescription || displayDesc}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
