// Lý do báo cáo (khoá dịch: report.reasons.<key>)
export const INFO_REPORT_REASONS = ['wrong_hours', 'wrong_price', 'wrong_location', 'closed', 'wrong_info', 'other'] as const;
export const REVIEW_REPORT_REASONS = ['inappropriate', 'spam', 'other'] as const;
// Nội dung cộng đồng (bài viết, bình luận, hỏi đáp) — Phase 9
export const COMMUNITY_REPORT_REASONS = ['inappropriate', 'spam', 'harassment', 'misinformation', 'other'] as const;
export const REPORT_REASONS = [
  ...new Set([...INFO_REPORT_REASONS, ...REVIEW_REPORT_REASONS, ...COMMUNITY_REPORT_REASONS]),
] as [string, ...string[]];

export const COMMUNITY_REPORT_TARGETS = ['post', 'comment', 'question', 'answer'] as const;
export type CommunityReportTarget = (typeof COMMUNITY_REPORT_TARGETS)[number];

export type ReportTarget = 'attraction' | 'specialty' | 'culture' | 'product' | 'shop' | 'review' | CommunityReportTarget;
