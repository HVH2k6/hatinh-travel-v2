'use client';

import { MessageCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';

// Mở hộp chat AIChatBox (đang nổi ở góc màn hình), điền sẵn câu hỏi gợi ý
function openChat(question?: string) {
  window.dispatchEvent(new CustomEvent('open-ai-chat', { detail: { question } }));
}

export function AiAssistantBand() {
  const t = useTranslations('homepage');
  const questions = [t('ai_q1'), t('ai_q2'), t('ai_q3')];

  return (
    <div className="flex flex-wrap items-center gap-6 rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
      <div className="flex flex-[1_1_320px] flex-col gap-3">
        <span className="flex size-11 items-center justify-center rounded-lg bg-orange-50 text-orange-700">
          <MessageCircle className="size-5" aria-hidden="true" />
        </span>
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">{t('ai_title')}</h2>
        <p className="text-base text-slate-600">{t('ai_desc')}</p>
      </div>
      <div className="flex flex-[1_1_320px] flex-col gap-2">
        {questions.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => openChat(q)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-left text-sm text-slate-700 transition-colors hover:border-slate-300 hover:bg-white"
          >
            “{q}”
          </button>
        ))}
        <button
          type="button"
          onClick={() => openChat()}
          className="mt-1 h-11 rounded-lg bg-orange-700 text-sm font-semibold text-white transition-colors hover:bg-orange-800"
        >
          {t('ai_start')}
        </button>
      </div>
    </div>
  );
}
