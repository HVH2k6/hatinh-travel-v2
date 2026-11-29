'use client';

import { useState, useEffect } from 'react';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { Link, useRouter } from '@/i18n/navigation';
import {
  Calendar,
  Compass,
  Plus,
  Users,
  Sparkles,
  ArrowRight,
  Share2,
  Check,
  MapPin,
  Loader2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';

interface ItineraryItem {
  id: string;
  day_number: number;
  order_index: number;
  custom_title?: string;
  start_time?: string;
  end_time?: string;
  estimated_cost?: number;
  notes?: string;
  attraction?: {
    image?: string;
    translations?: { name: string; slug: string }[];
  };
}

interface Itinerary {
  id: string;
  title: string;
  slug: string;
  description?: string;
  total_days: number;
  adults_count: number;
  children_count: number;
  estimated_budget?: number;
  actual_cost?: number;
  is_featured: boolean;
  share_token: string;
  created_at: string;
  items: ItineraryItem[];
}

export default function ItineraryListClient() {
  const locale = useLocale();
  const router = useRouter();
  const t = useTranslations('itinerary');
  const format = useFormatter();
  const vnd = (n: number) => format.number(n, { style: 'currency', currency: 'VND', maximumFractionDigits: 0 });
  const [itineraries, setItineraries] = useState<Itinerary[]>([]);
  const [samples, setSamples] = useState<Itinerary[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [itinRes, sampleRes] = await Promise.all([
          fetch('/api/itineraries').then((r) => r.json()),
          fetch('/api/itineraries/sample').then((r) => r.json()),
        ]);

        if (itinRes.success) {
          setItineraries(itinRes.data || []);
        }
        if (sampleRes.success) {
          setSamples(sampleRes.data || []);
        }
      } catch (error) {
        console.error('Failed to load itineraries:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const handleCopyLink = (token: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const url = `${window.location.origin}/${locale}/itinerary/share/${token}`;
    navigator.clipboard.writeText(url);
    setCopiedToken(token);
    setTimeout(() => setCopiedToken(null), 2500);
  };

  const handleCloneSample = (sample: Itinerary, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      sessionStorage.setItem(
        'hatinh_draft_itinerary',
        JSON.stringify({
          title: `${sample.title}`,
          total_days: sample.total_days,
          adults_count: sample.adults_count,
          children_count: sample.children_count,
          estimated_budget: sample.estimated_budget,
          places: sample.items.map((it) => ({
            day_number: it.day_number,
            order_index: it.order_index,
            attraction_id: (it as any).attraction_id,
            custom_title: it.custom_title || it.attraction?.translations?.[0]?.name,
            notes: it.notes,
            start_time: it.start_time,
            end_time: it.end_time,
            estimated_cost: it.estimated_cost,
          })),
        })
      );
      router.push('/itinerary/create');
    } catch {
      // Bỏ qua
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-10">
      <div className="container mx-auto px-4 lg:px-8 max-w-[1240px] space-y-10">
        {/* Banner chính */}
        <div className="relative overflow-hidden rounded-3xl bg-linear-to-r from-orange-600 via-amber-600 to-orange-700 text-white p-8 md:p-12 shadow-xl">
          <div className="relative z-10 max-w-2xl space-y-4">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-xs text-xs font-bold tracking-wide uppercase">
              <Compass className="size-3.5" /> {t('hero_tag')}
            </span>
            <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight leading-tight">
              {t('title')}
            </h1>
            <p className="text-orange-100 text-sm md:text-base leading-relaxed">
              {t('description')}
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <Link href="/itinerary/create">
                <Button className="h-12 px-6 rounded-xl bg-white text-orange-700 font-bold hover:bg-orange-50 shadow-md transition-all cursor-pointer">
                  <Plus className="size-5 mr-1.5" /> {t('create_button')}
                </Button>
              </Link>
              <button
                type="button"
                onClick={() => {
                  window.dispatchEvent(
                    new CustomEvent('open-ai-chat', {
                      detail: { question: t('ai_prompt') },
                    })
                  );
                }}
                className="h-12 px-5 rounded-xl bg-orange-700/60 border border-white/30 text-white font-semibold hover:bg-orange-700 transition-all cursor-pointer flex items-center gap-2 text-sm"
              >
                <Sparkles className="size-4" /> {t('ai_button')}
              </button>
            </div>
          </div>
          <div className="absolute right-0 bottom-0 top-0 w-1/3 opacity-20 pointer-events-none hidden lg:block">
            <div className="w-full h-full bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:16px_16px]" />
          </div>
        </div>

        {/* Lịch trình mẫu nổi bật */}
        <section className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                <Sparkles className="size-6 text-amber-500" />
                {t('samples_title')}
              </h2>
              <p className="text-slate-500 text-sm mt-0.5">
                {t('samples_desc')}
              </p>
            </div>
          </div>

          {loading ? (
            <div className="py-16 flex items-center justify-center">
              <Loader2 className="size-8 animate-spin text-orange-600" />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {samples.map((tour) => (
                <div
                  key={tour.id}
                  className="bg-white rounded-3xl p-6 shadow-xs hover:shadow-md transition-all border border-slate-200/90 flex flex-col justify-between group"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="px-3 py-1 rounded-full bg-orange-50 border border-orange-200 text-orange-700 text-xs font-bold">
                        {t('days', { count: tour.total_days })}
                      </span>
                      <span className="text-xs text-slate-400 font-medium">
                        {t('stops_count', { count: tour.items.length })}
                      </span>
                    </div>

                    <h3 className="font-bold text-lg text-slate-900 group-hover:text-orange-600 transition-colors line-clamp-2">
                      {tour.title}
                    </h3>

                    {tour.description && (
                      <p className="text-slate-500 text-xs line-clamp-3 leading-relaxed">
                        {tour.description}
                      </p>
                    )}

                    {/* Danh sách các điểm trong tour */}
                    <div className="space-y-2 pt-2 border-t border-slate-100">
                      <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                        {t('stops_label')}
                      </p>
                      <div className="space-y-1.5">
                        {tour.items.slice(0, 3).map((it, idx) => (
                          <div key={it.id || idx} className="flex items-center gap-2 text-xs text-slate-700">
                            <span className="size-5 rounded-full bg-orange-100 text-orange-700 font-bold flex items-center justify-center text-[10px] shrink-0">
                              {idx + 1}
                            </span>
                            <span className="truncate">
                              {it.custom_title || it.attraction?.translations?.[0]?.name || t('stop_fallback')}
                            </span>
                          </div>
                        ))}
                        {tour.items.length > 3 && (
                          <p className="text-[11px] text-slate-400 pl-7">
                            {t('more_stops', { count: tour.items.length - 3 })}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="pt-5 mt-4 border-t border-slate-100 flex items-center justify-between">
                    <div>
                      <span className="text-[11px] text-slate-400 block">{t('budget')}</span>
                      <span className="text-sm font-extrabold text-orange-600">
                        {Number(tour.estimated_budget) > 0
                          ? vnd(Number(tour.estimated_budget))
                          : t('self_funded')}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={(e) => handleCopyLink(tour.share_token, e)}
                        className="h-9 px-3 rounded-xl border-slate-200 text-slate-600 hover:text-orange-600"
                        title={t('share')}
                      >
                        {copiedToken === tour.share_token ? (
                          <Check className="size-4 text-emerald-600" />
                        ) : (
                          <Share2 className="size-4" />
                        )}
                      </Button>
                      <Button
                        size="sm"
                        onClick={(e) => handleCloneSample(tour, e)}
                        className="h-9 px-4 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs"
                      >
                        {t('use_template')}
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Lịch trình người dùng đã tạo */}
        <section className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                <Calendar className="size-6 text-orange-600" />
                {t('my_itineraries')}
              </h2>
              <p className="text-slate-500 text-sm mt-0.5">
                {t('my_desc')}
              </p>
            </div>
          </div>

          {itineraries.filter((i) => !i.is_featured).length === 0 && !loading ? (
            <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 max-w-lg mx-auto space-y-4">
              <div className="size-16 rounded-2xl bg-orange-50 text-orange-600 flex items-center justify-center mx-auto">
                <Calendar className="size-8" />
              </div>
              <h3 className="font-bold text-lg text-slate-800">{t('empty_my')}</h3>
              <Link href="/itinerary/create">
                <Button className="mt-2 bg-orange-600 hover:bg-orange-700 text-white font-bold rounded-xl px-6">
                  <Plus className="size-4 mr-1.5" /> {t('create_button')}
                </Button>
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {itineraries
                .filter((i) => !i.is_featured)
                .map((itin) => (
                  <Link key={itin.id} href={`/itinerary/share/${itin.share_token}`}>
                    <div className="bg-white rounded-3xl p-6 shadow-xs hover:shadow-md transition-all border border-slate-200/90 flex flex-col justify-between h-full group hover:-translate-y-0.5">
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">
                            {t('days', { count: itin.total_days })}
                          </span>
                          <span className="text-xs text-slate-400">
                            {format.dateTime(new Date(itin.created_at), { dateStyle: 'medium' })}
                          </span>
                        </div>

                        <h3 className="font-bold text-base text-slate-900 group-hover:text-orange-600 transition-colors line-clamp-2">
                          {itin.title}
                        </h3>

                        {itin.description && (
                          <p className="text-slate-500 text-xs line-clamp-2">{itin.description}</p>
                        )}

                        <div className="flex items-center gap-4 text-xs text-slate-500 pt-2">
                          <span className="flex items-center gap-1">
                            <MapPin className="size-3.5 text-orange-600" /> {t('stops_count', { count: itin.items?.length || 0 })}
                          </span>
                          <span className="flex items-center gap-1">
                            <Users className="size-3.5 text-slate-400" /> {t('people', { adults: itin.adults_count, children: itin.children_count })}
                          </span>
                        </div>
                      </div>

                      <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
                        <span className="text-sm font-extrabold text-orange-600">
                          {Number(itin.estimated_budget) > 0
                            ? vnd(Number(itin.estimated_budget))
                            : t('self_funded')}
                        </span>
                        <span className="text-xs text-orange-600 font-semibold group-hover:translate-x-1 transition-transform flex items-center gap-1">
                          {t('view_details')} <ArrowRight className="size-3.5" />
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
