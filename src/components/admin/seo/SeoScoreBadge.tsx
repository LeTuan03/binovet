"use client";

import React from 'react';
import { Tag } from 'antd';
import { CheckCircleOutlined, ExclamationCircleOutlined, WarningOutlined } from '@ant-design/icons';

export default function SeoScoreBadge({ score }: { score?: number | null }) {
  const value = typeof score === 'number' ? score : 0;

  if (value >= 80) {
    return (
      <Tag color="success" icon={<CheckCircleOutlined />} className="font-semibold px-2.5 py-0.5 rounded-full m-0">
        {value}/100 · Tốt
      </Tag>
    );
  }
  if (value >= 50) {
    return (
      <Tag color="warning" icon={<WarningOutlined />} className="font-semibold px-2.5 py-0.5 rounded-full m-0">
        {value}/100 · Khá
      </Tag>
    );
  }
  return (
    <Tag color="error" icon={<ExclamationCircleOutlined />} className="font-semibold px-2.5 py-0.5 rounded-full m-0">
      {value}/100 · Cần tối ưu
    </Tag>
  );
}

