/**
 * Shared constants for Nova CRM
 * All stage labels are Thai and are the single source of truth used
 * across PipelineBoard, PipelinePage, Analytics, and any forms.
 */

export const STAGES = [
  { id: 'lead', label: 'ลูกค้าใหม่' },
  { id: 'contact', label: 'นัดเจอ' },
  { id: 'proposal', label: 'เสนอราคา' },
  { id: 'negotiation', label: 'กำลังปิด' },
  { id: 'won', label: 'ปิดได้' },
  { id: 'lost', label: 'ปิดไม่ได้' },
];

export const STAGE_IDS = STAGES.map((s) => s.id);

export const STAGE_LABELS = STAGES.reduce((acc, s) => {
  acc[s.id] = s.label;
  return acc;
}, {});

// One hue that deepens as a deal gets closer to closing (tokens in index.css)
export const STAGE_COLORS = Object.fromEntries(
  STAGE_IDS.map((id) => [id, `rgb(var(--c-stage-${id}))`]),
);
