'use client';

import React, { useState } from 'react';
import { Calendar, Share2, Check, Compass } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useRouter } from '@/i18n/navigation';
import { useTranslations } from 'next-intl';

interface EventActionButtonsProps {
  eventName: string;
  locationName: string;
  description: string;
  solarDate: Date | null;
  slug: string;
  attractionId?: string | null;
}

export default function EventActionButtons({
  eventName,
  locationName,
  description,
  solarDate,
  slug,
  attractionId,
}: EventActionButtonsProps) {
  const router = useRouter();
  const t = useTranslations('events');
  const [copied, setCopied] = useState(false);

  // Tạo file iCalendar (.ics) để người dùng thêm vào Google Calendar / Apple Calendar
  const handleAddToCalendar = () => {
    const eventDate = solarDate ? new Date(solarDate) : new Date();
    const year = eventDate.getFullYear();
    const month = String(eventDate.getMonth() + 1).padStart(2, '0');
    const day = String(eventDate.getDate()).padStart(2, '0');

    const dtStart = `${year}${month}${day}T080000`;
    const dtEnd = `${year}${month}${day}T170000`;

    const cleanTitle = eventName.replace(/[\r\n]/g, ' ');
    const cleanLocation = locationName.replace(/[\r\n]/g, ' ');
    const cleanDesc = (description || 'Lễ hội truyền thống tại Hà Tĩnh').replace(/[\r\n]/g, ' ');

    const icsContent = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Ha Tinh Travel//Event Calendar//VI',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      `UID:event-${slug}-${year}@hatinhtravel.vn`,
      `DTSTAMP:${year}${month}${day}T000000Z`,
      `DTSTART:${dtStart}`,
      `DTEND:${dtEnd}`,
      `SUMMARY:${cleanTitle}`,
      `DESCRIPTION:${cleanDesc}`,
      `LOCATION:${cleanLocation}`,
      'STATUS:CONFIRMED',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${slug}.ics`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  };

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handlePlanTrip = () => {
    try {
      sessionStorage.setItem(
        'hatinh_draft_itinerary',
        JSON.stringify({
          title: `Chuyến trẩy hội: ${eventName}`,
          total_days: 1,
          adults_count: 2,
          children_count: 0,
          estimated_budget: 1500000,
          places: [
            {
              day_number: 1,
              order_index: 0,
              attraction_id: attractionId || null,
              custom_title: eventName,
              start_time: '08:00',
              end_time: '12:00',
              estimated_cost: 100000,
              notes: `Tham quan, dâng hương và trẩy hội tại ${locationName}`,
            },
          ],
        })
      );
      router.push('/itinerary/create');
    } catch {
      router.push('/itinerary/create');
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        onClick={handleAddToCalendar}
        className="rounded-xl bg-amber-500 hover:bg-amber-600 text-stone-950 font-bold text-xs sm:text-sm h-11 px-4 shadow-md transition-all cursor-pointer"
      >
        <Calendar className="size-4 mr-2" />
        {t('btn_add_calendar')} (.ics)
      </Button>

      <Button
        variant="outline"
        onClick={handleShare}
        className="rounded-xl border-white/30 bg-white/10 hover:bg-white/20 text-white font-semibold text-xs sm:text-sm h-11 px-4 backdrop-blur-sm transition-all cursor-pointer"
      >
        {copied ? (
          <>
            <Check className="size-4 mr-2 text-emerald-400" />
            {t('btn_copied')}
          </>
        ) : (
          <>
            <Share2 className="size-4 mr-2" />
            {t('btn_share')}
          </>
        )}
      </Button>

      <Button
        variant="outline"
        onClick={handlePlanTrip}
        className="rounded-xl border-amber-400/50 bg-amber-400/10 hover:bg-amber-400/20 text-amber-300 font-semibold text-xs sm:text-sm h-11 px-4 backdrop-blur-sm transition-all cursor-pointer"
      >
        <Compass className="size-4 mr-2" />
        {t('btn_plan_trip')}
      </Button>
    </div>
  );
}
