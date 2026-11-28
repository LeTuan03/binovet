"use client";

import React from 'react';
import { Progress, Tag, Collapse, Badge } from 'antd';
import {
  CheckCircleFilled,
  WarningFilled,
  CloseCircleFilled,
  KeyOutlined,
  OrderedListOutlined,
  PictureOutlined,
  LinkOutlined,
} from '@ant-design/icons';
import { SeoAnalysisResult } from '@/types/seo';

export default function SeoChecklistPanel({ analysis }: { analysis: SeoAnalysisResult }) {
  const strokeColor =
    analysis.score >= 80 ? '#16a34a' : analysis.score >= 50 ? '#d97706' : '#dc2626';

  const statusIcon = (status: 'pass' | 'warning' | 'fail') => {
    if (status === 'pass') return <CheckCircleFilled className="text-emerald-600 text-sm shrink-0 mt-0.5" />;
    if (status === 'warning') return <WarningFilled className="text-amber-500 text-sm shrink-0 mt-0.5" />;
    return <CloseCircleFilled className="text-red-500 text-sm shrink-0 mt-0.5" />;
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#eef1f5] bg-white p-4 flex items-center gap-4">
        <Progress
          type="circle"
          percent={analysis.score}
          size={72}
          strokeColor={strokeColor}
          format={(p) => <span className="font-bold text-base text-[#0c2236]">{p}</span>}
        />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-[#0c2236] text-sm">Điểm chuẩn SEO</span>
            <Tag color={analysis.score >= 80 ? 'green' : analysis.score >= 50 ? 'orange' : 'red'} className="m-0 font-semibold">
              {analysis.score >= 80 ? 'Tốt' : analysis.score >= 50 ? 'Khá' : 'Cần cải thiện'}
            </Tag>
          </div>
          <div className="text-xs text-[#64748b] mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
            <span><strong>{analysis.wordCount}</strong> từ</span>
            <span>~<strong>{analysis.readingTimeMinutes}</strong> phút đọc</span>
            <span>H2: <strong>{analysis.headings.h2Count}</strong> · H3: <strong>{analysis.headings.h3Count}</strong></span>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-[#eef1f5] bg-white p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-[#0a4d8c] flex items-center gap-1.5">
            <KeyOutlined /> Phân tích từ khóa
          </span>
          {analysis.primaryKeyword.keyword && (
            <Tag
              color={
                analysis.primaryKeyword.status === 'optimal'
                  ? 'green'
                  : analysis.primaryKeyword.status === 'high'
                  ? 'red'
                  : 'orange'
              }
              className="m-0 text-[11px] font-semibold"
            >
              Mật độ: {analysis.primaryKeyword.densityPercent}% ({analysis.primaryKeyword.count} lần)
            </Tag>
          )}
        </div>

        {analysis.primaryKeyword.keyword ? (
          <div className="flex flex-wrap gap-1.5 text-[11px]">
            <Tag color={analysis.primaryKeyword.inTitle ? 'green' : 'default'}>Tiêu đề</Tag>
            <Tag color={analysis.primaryKeyword.inMetaTitle ? 'green' : 'default'}>Meta Title</Tag>
            <Tag color={analysis.primaryKeyword.inMetaDescription ? 'green' : 'default'}>Meta Desc</Tag>
            <Tag color={analysis.primaryKeyword.inSlug ? 'green' : 'default'}>URL Slug</Tag>
            <Tag color={analysis.primaryKeyword.inFirstParagraph ? 'green' : 'default'}>Đoạn mở đầu</Tag>
            <Tag color={analysis.primaryKeyword.inHeadings ? 'green' : 'default'}>Heading H2/H3</Tag>
          </div>
        ) : (
          <div className="text-xs text-[#94a3b8]">Nhập từ khóa chính để phân tích vị trí và mật độ.</div>
        )}

        {analysis.secondaryKeywords.length > 0 && (
          <div className="pt-2 border-t border-[#eef1f5] space-y-1">
            <div className="text-[11px] font-semibold text-[#64748b]">Từ khóa phụ:</div>
            <div className="flex flex-wrap gap-1.5">
              {analysis.secondaryKeywords.map((sk) => (
                <Tag
                  key={sk.keyword}
                  color={sk.count > 0 ? 'blue' : 'default'}
                  className="m-0 text-[11px]"
                >
                  {sk.keyword}: {sk.count} ({sk.densityPercent}%)
                </Tag>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-[#eef1f5] bg-white p-4 space-y-2.5">
        <div className="text-xs font-bold uppercase tracking-wider text-[#0a4d8c]">
          Đánh giá chi tiết &amp; Đề xuất
        </div>
        <div className="space-y-2">
          {analysis.checks.map((c) => (
            <div key={c.id} className="flex items-start gap-2.5 p-2 rounded-xl bg-[#f8fafc] border border-[#eef1f5]">
              {statusIcon(c.status)}
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#0c2236]">{c.label}</span>
                  <span className="text-[10px] font-bold text-[#64748b] shrink-0">
                    {c.points}/{c.maxPoints}
                  </span>
                </div>
                <p className="text-[11px] text-[#64748b] m-0 mt-0.5 leading-snug">{c.detail}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <Collapse
        size="small"
        className="bg-white rounded-2xl border border-[#eef1f5]"
        items={[
          {
            key: 'headings',
            label: (
              <span className="text-xs font-semibold flex items-center gap-2">
                <OrderedListOutlined className="text-[#0a4d8c]" />
                Cấu trúc Heading ({analysis.headings.outline.length})
              </span>
            ),
            children: analysis.headings.outline.length ? (
              <div className="space-y-1 max-h-44 overflow-y-auto">
                {analysis.headings.outline.map((h, i) => (
                  <div
                    key={i}
                    className="text-xs text-[#33414f] flex items-center gap-2"
                    style={{ paddingLeft: `${Math.max(0, h.level - 2) * 14}px` }}
                  >
                    <Tag className="m-0 text-[10px] font-bold">H{h.level}</Tag>
                    <span className="truncate">{h.text}</span>
                  </div>
                ))}
              </div>
            ) : (
              <span className="text-xs text-[#94a3b8]">Chưa phát hiện thẻ H2/H3 trong nội dung.</span>
            ),
          },
          {
            key: 'images-links',
            label: (
              <span className="text-xs font-semibold flex items-center gap-2">
                <PictureOutlined className="text-[#0a4d8c]" />
                Hình ảnh ({analysis.images.totalContentImages} trong bài) &amp; Liên kết
                {analysis.images.missingAltCount > 0 && (
                  <Badge count={`${analysis.images.missingAltCount} thiếu ALT`} color="#dc2626" />
                )}
              </span>
            ),
            children: (
              <div className="space-y-1.5 text-xs text-[#4a5a6a]">
                <div>
                  <LinkOutlined className="mr-1.5" />
                  Internal links: <strong>{analysis.links.internalCount}</strong> · External links:{' '}
                  <strong>{analysis.links.externalCount}</strong>
                </div>
                <div>
                  Ảnh đại diện ALT: <strong>{analysis.images.thumbnailAlt ? 'Đã có' : 'Thiếu'}</strong> · Tên file SEO:{' '}
                  <strong>{analysis.images.thumbnailFilenameSeoFriendly ? 'Đạt' : 'Chưa tối ưu'}</strong>
                </div>
                <div>
                  Ảnh trong nội dung thiếu ALT: <strong>{analysis.images.missingAltCount}</strong>/{analysis.images.totalContentImages}
                </div>
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}
