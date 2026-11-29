'use client';

import { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { Award, Check, Copy, Gift, History, Loader2, Lock, Sparkles, Ticket } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils';
import { api } from './shared';

interface Badge {
  code: string;
  name: string;
  description: string;
  icon: string | null;
  threshold: number;
  points_reward: number;
  awarded_at: string | null;
  progress: number | null;
}

interface Voucher {
  id: string;
  title: string;
  description: string;
  discount_text: string | null;
  image: string | null;
  points_cost: number;
  remaining: number | null;
  valid_until: string | null;
  shop: { name: string; slug: string | null } | null;
  viewer: { redeemed_count: number; can_redeem: boolean } | null;
  per_user_limit: number;
}

interface Rewards {
  points: number;
  transactions: { id: string; amount: number; reason: string; note: string | null; created_at: string }[];
  redemptions: {
    id: string;
    code: string;
    points: number;
    status: string;
    created_at: string;
    voucher: { title: string; discount_text: string | null; valid_until: string | null; shop: { name: string; phone: string | null } | null };
  }[];
}

type Tab = 'vouchers' | 'mine' | 'badges' | 'history';

export function RewardsClient() {
  const t = useTranslations('community');
  const format = useFormatter();
  const locale = useLocale();

  const [tab, setTab] = useState<Tab>('vouchers');
  const [rewards, setRewards] = useState<Rewards | null>(null);
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [badges, setBadges] = useState<Badge[]>([]);
  const [error, setError] = useState(false);
  const [redeeming, setRedeeming] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const fetchAll = useCallback(
    () =>
      Promise.all([
        api<{ data: Rewards }>(`/api/community/rewards?locale=${locale}`),
        api<{ data: Voucher[] }>(`/api/community/vouchers?locale=${locale}`),
        api<{ data: Badge[] }>(`/api/community/badges?locale=${locale}`),
      ]).then(([r, v, b]) => {
        if (!r.ok) return setError(true);
        setRewards(r.data.data);
        setVouchers(v.ok ? v.data.data : []);
        setBadges(b.ok ? b.data.data : []);
      }),
    [locale],
  );

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const redeem = async (v: Voucher) => {
    if (!window.confirm(t('redeem_confirm', { title: v.title, points: v.points_cost }))) return;
    setRedeeming(v.id);
    setNotice(null);
    const res = await api<{ data: { code: string } }>(`/api/community/vouchers/${v.id}/redeem`, { method: 'POST' });
    setRedeeming(null);
    if (!res.ok) {
      const code = res.data.code;
      setNotice({
        type: 'error',
        text:
          code === 'insufficient_points'
            ? t('redeem_insufficient')
            : code === 'sold_out'
              ? t('redeem_sold_out')
              : code === 'limit'
                ? t('redeem_limit')
                : res.data.message || t('error_generic'),
      });
      return;
    }
    setNotice({ type: 'success', text: t('redeem_success', { code: res.data.data.code }) });
    await fetchAll();
    setTab('mine');
  };

  const copy = async (code: string) => {
    await navigator.clipboard?.writeText(code).catch(() => {});
    setCopied(code);
    setTimeout(() => setCopied(null), 2000);
  };

  if (error) return <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{t('error_load')}</p>;
  if (!rewards) {
    return (
      <div className="flex justify-center py-16" role="status">
        <Loader2 className="size-8 animate-spin text-orange-600" aria-label={t('loading')} />
      </div>
    );
  }

  const earned = badges.filter((b) => b.awarded_at).length;
  const activeCodes = rewards.redemptions.filter((r) => r.status === 'active').length;

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl bg-linear-to-br from-orange-500 to-amber-500 p-5 text-white shadow-sm sm:col-span-1">
          <p className="flex items-center gap-1.5 text-sm font-semibold opacity-90">
            <Sparkles className="size-4" aria-hidden="true" />
            {t('points_label')}
          </p>
          <p className="mt-1 text-4xl font-bold tabular-nums">{format.number(rewards.points)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-500">
            <Award className="size-4 text-amber-600" aria-hidden="true" />
            {t('badges_label')}
          </p>
          <p className="mt-1 text-3xl font-bold text-slate-900 dark:text-white">
            {earned}
            <span className="text-lg text-slate-400">/{badges.length}</span>
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-500">
            <Ticket className="size-4 text-orange-600" aria-hidden="true" />
            {t('active_vouchers_label')}
          </p>
          <p className="mt-1 text-3xl font-bold text-slate-900 dark:text-white">{activeCodes}</p>
        </div>
      </div>

      <p className="rounded-xl bg-slate-100 px-4 py-3 text-sm text-slate-600 dark:bg-stone-900 dark:text-stone-300">
        {t('how_to_earn')}{' '}
        <Link href="/tourist-attractions" className="font-semibold text-orange-700 hover:underline">
          {t('explore_places')}
        </Link>
      </p>

      {notice && (
        <p role={notice.type === 'error' ? 'alert' : 'status'} className={cn('rounded-xl p-3 text-sm', notice.type === 'error' ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-800')}>
          {notice.text}
        </p>
      )}

      <div role="tablist" className="flex gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1 dark:border-stone-800 dark:bg-stone-900">
        {(['vouchers', 'mine', 'badges', 'history'] as const).map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={cn('shrink-0 rounded-lg px-4 py-2 text-sm font-semibold', tab === id ? 'bg-orange-600 text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-stone-300 dark:hover:bg-stone-800')}
          >
            {t(`rewards_tab_${id}`)}
          </button>
        ))}
      </div>

      {tab === 'vouchers' &&
        (vouchers.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">{t('no_vouchers')}</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {vouchers.map((v) => {
              const enough = rewards.points >= v.points_cost;
              const limitReached = (v.viewer?.redeemed_count ?? 0) >= v.per_user_limit;
              return (
                <li key={v.id} className="flex overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-stone-800 dark:bg-stone-900">
                  <div className="relative flex w-24 shrink-0 items-center justify-center bg-orange-50 dark:bg-orange-950/30">
                    {v.image ? <Image src={v.image} alt="" fill sizes="96px" className="object-cover" unoptimized /> : <Gift className="size-9 text-orange-500" aria-hidden="true" />}
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-1 p-4">
                    {v.discount_text && <p className="text-xs font-bold uppercase text-orange-600">{v.discount_text}</p>}
                    <p className="font-semibold text-slate-900 dark:text-white">{v.title}</p>
                    {v.shop && <p className="text-xs text-slate-500">{v.shop.name}</p>}
                    {v.description && <p className="line-clamp-2 text-xs text-slate-500">{v.description}</p>}
                    <p className="text-[11px] text-slate-400">
                      {[
                        v.remaining != null ? t('voucher_remaining', { count: v.remaining }) : null,
                        v.valid_until ? t('voucher_until', { date: format.dateTime(new Date(v.valid_until), { dateStyle: 'medium' }) }) : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                    <div className="mt-auto flex items-center justify-between gap-2 pt-2">
                      <span className="font-bold text-orange-700">{t('points_cost', { points: v.points_cost })}</span>
                      <button
                        type="button"
                        onClick={() => redeem(v)}
                        disabled={!enough || limitReached || redeeming === v.id}
                        className="flex items-center gap-1 rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-orange-700 disabled:bg-slate-300 disabled:text-slate-600"
                      >
                        {redeeming === v.id ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : !enough || limitReached ? <Lock className="size-3.5" aria-hidden="true" /> : null}
                        {limitReached ? t('redeemed') : !enough ? t('need_points', { points: v.points_cost - rewards.points }) : t('redeem')}
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        ))}

      {tab === 'mine' &&
        (rewards.redemptions.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">{t('no_redemptions')}</p>
        ) : (
          <ul className="space-y-3">
            {rewards.redemptions.map((r) => (
              <li key={r.id} className={cn('rounded-2xl border bg-white p-4 dark:bg-stone-900', r.status === 'active' ? 'border-orange-200' : 'border-slate-200 opacity-70 dark:border-stone-800')}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 dark:text-white">{r.voucher.title}</p>
                    <p className="text-xs text-slate-500">
                      {[r.voucher.discount_text, r.voucher.shop?.name, r.voucher.valid_until && t('voucher_until', { date: format.dateTime(new Date(r.voucher.valid_until), { dateStyle: 'medium' }) })]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                  <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-bold', r.status === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500')}>
                    {t(`redemption_${r.status}`)}
                  </span>
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <code className="flex-1 rounded-lg border-2 border-dashed border-orange-300 bg-orange-50 px-3 py-2 text-center font-mono text-lg font-bold tracking-widest text-orange-800 dark:bg-orange-950/30">
                    {r.code}
                  </code>
                  <button type="button" onClick={() => copy(r.code)} aria-label={t('copy_code')} className="rounded-lg border border-slate-200 p-2.5 text-slate-600 hover:bg-slate-50">
                    {copied === r.code ? <Check className="size-4 text-emerald-600" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
                  </button>
                </div>
                {r.status === 'active' && <p className="mt-2 text-xs text-slate-500">{t('redemption_hint')}</p>}
              </li>
            ))}
          </ul>
        ))}

      {tab === 'badges' && (
        <ul className="grid gap-3 sm:grid-cols-2">
          {badges.map((b) => {
            const pct = b.awarded_at ? 100 : Math.round(((b.progress ?? 0) / b.threshold) * 100);
            return (
              <li key={b.code} className={cn('flex gap-3 rounded-2xl border bg-white p-4 dark:bg-stone-900', b.awarded_at ? 'border-amber-200' : 'border-slate-200 dark:border-stone-800')}>
                <span className={cn('flex size-12 shrink-0 items-center justify-center rounded-full text-2xl', b.awarded_at ? 'bg-amber-50' : 'bg-slate-100 grayscale')} aria-hidden="true">
                  {b.icon || '🏅'}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-slate-900 dark:text-white">{b.name}</p>
                  <p className="text-xs text-slate-500">{b.description}</p>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-stone-800" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                    <div className={cn('h-full rounded-full', b.awarded_at ? 'bg-amber-500' : 'bg-orange-500')} style={{ width: `${pct}%` }} />
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">
                    {b.awarded_at
                      ? t('badge_earned_on', { date: format.dateTime(new Date(b.awarded_at), { dateStyle: 'medium' }) })
                      : t('badge_progress', { progress: b.progress ?? 0, threshold: b.threshold })}
                    {b.points_reward > 0 && ` · +${b.points_reward} ${t('points_short')}`}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {tab === 'history' &&
        (rewards.transactions.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">{t('no_transactions')}</p>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white dark:divide-stone-800 dark:border-stone-800 dark:bg-stone-900">
            {rewards.transactions.map((tx) => (
              <li key={tx.id} className="flex items-center gap-3 p-4">
                <History className="size-4 shrink-0 text-slate-400" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-slate-800 dark:text-stone-200">{t.has(`tx_${tx.reason}`) ? t(`tx_${tx.reason}`) : tx.reason}</p>
                  <p className="text-xs text-slate-500">{format.dateTime(new Date(tx.created_at), { dateStyle: 'medium', timeStyle: 'short' })}</p>
                </div>
                <span className={cn('font-bold tabular-nums', tx.amount > 0 ? 'text-emerald-600' : 'text-red-600')}>
                  {tx.amount > 0 ? '+' : ''}
                  {tx.amount}
                </span>
              </li>
            ))}
          </ul>
        ))}
    </div>
  );
}
