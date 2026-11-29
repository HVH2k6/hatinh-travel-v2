'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Award, ImagePlus, MapPin, Tag } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { useAuth } from '@/providers/auth-provider';
import { PostEditorDialog, type ComposerOptions } from './PostEditorDialog';
import { UserAvatar } from './shared';
import type { PostView } from './PostCard';

export type { ComposerOptions };

interface Props {
  options: ComposerOptions;
  onCreated: (post: PostView, pendingReview: boolean) => void;
}

/** Khung "Bạn đang nghĩ gì?" kiểu Facebook — bấm để mở hộp thoại tạo bài viết. */
export function PostComposer({ options, onCreated }: Props) {
  const t = useTranslations('community');
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [pickPhotos, setPickPhotos] = useState(false);
  const [session, setSession] = useState(0); // tạo lại hộp thoại trống mỗi lần mở
  const [notice, setNotice] = useState<{ text: string; badges?: { name: string; icon: string | null }[] } | null>(null);

  if (!user) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <UserAvatar size={42} />
        <p className="flex-1 text-sm text-slate-600 dark:text-stone-300">{t('composer_login_prompt')}</p>
        <Link href="/auth/login?next=/community" className="rounded-xl bg-orange-600 px-4 py-2 text-sm font-bold text-white hover:bg-orange-700">
          {t('login')}
        </Link>
      </div>
    );
  }

  const openEditor = (photos: boolean) => {
    setPickPhotos(photos);
    setSession((s) => s + 1);
    setNotice(null);
    setOpen(true);
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm dark:border-stone-800 dark:bg-stone-900">
      <div className="flex items-center gap-2.5">
        <Link href={`/community/users/${user.id}`} className="shrink-0">
          <UserAvatar src={user.avatar} name={user.username} size={42} />
        </Link>
        <button
          type="button"
          onClick={() => openEditor(false)}
          className="h-11 flex-1 rounded-full bg-slate-100 px-4 text-left text-[15px] text-slate-500 transition-colors hover:bg-slate-200 dark:bg-stone-800 dark:text-stone-400 dark:hover:bg-stone-700"
        >
          {t('composer_placeholder_name', { name: user.username || '' })}
        </button>
      </div>
      <div className="mt-2 flex border-t border-slate-100 pt-2 dark:border-stone-800">
        <button type="button" onClick={() => openEditor(true)} className="flex flex-1 items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 dark:text-stone-300 dark:hover:bg-stone-800">
          <ImagePlus className="size-5 text-emerald-600" aria-hidden="true" />
          {t('add_photo')}
        </button>
        <button type="button" onClick={() => openEditor(false)} className="flex flex-1 items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 dark:text-stone-300 dark:hover:bg-stone-800">
          <Tag className="size-5 text-teal-600" aria-hidden="true" />
          {t('add_tag')}
        </button>
        <Link href="/tourist-attractions" className="flex flex-1 items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 dark:text-stone-300 dark:hover:bg-stone-800">
          <MapPin className="size-5 text-rose-600" aria-hidden="true" />
          {t('checkin_short')}
        </Link>
      </div>

      {notice && (
        <div role="status" className="mt-2 rounded-lg bg-emerald-50 p-2.5 text-sm text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300">
          <p>{notice.text}</p>
          {notice.badges?.map((b) => (
            <p key={b.name} className="mt-1 flex items-center gap-1.5 font-semibold">
              <Award className="size-4" aria-hidden="true" />
              {b.icon} {b.name}
            </p>
          ))}
        </div>
      )}

      <PostEditorDialog
        key={session}
        open={open}
        onOpenChange={setOpen}
        options={options}
        pickPhotosOnOpen={pickPhotos}
        onSaved={(post, pending, badges) => {
          onCreated(post, pending);
          setNotice(pending ? { text: t('post_pending_review') } : badges.length ? { text: t('badge_earned'), badges } : null);
        }}
      />
    </div>
  );
}
