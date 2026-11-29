'use client';

import { useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { AlertCircle, Award, CalendarRange, Globe2, ImagePlus, Loader2, MapPin, Search, Tag, X } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Link } from '@/i18n/navigation';
import { useAuth } from '@/providers/auth-provider';
import { cn } from '@/lib/utils';
import { IMAGE_ACCEPT, UploadError, uploadImage } from '@/lib/community/upload-image';
import { RichTextEditor } from './RichTextEditor';
import { UserAvatar, api } from './shared';
import type { PostView } from './PostCard';

export interface ComposerOptions {
  tags: { type: 'attraction' | 'specialty'; id: string; name: string; hint?: string | null }[];
  itineraries: { id: string; title: string; total_days: number }[];
}

interface Photo {
  key: string;
  url: string | null; // null = đang tải
  preview: string;
  width: number | null;
  height: number | null;
  error?: boolean;
  local?: boolean; // preview là object URL cần giải phóng
}

type Tagged = ComposerOptions['tags'][number];

const MAX_PHOTOS = 10;
const TITLE_MAX = 150;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  options: ComposerOptions;
  /** Sửa bài: điền sẵn dữ liệu */
  post?: PostView | null;
  /** Mở hộp chọn ảnh ngay khi mở (nút "Ảnh" trên khung đăng bài) */
  pickPhotosOnOpen?: boolean;
  onSaved: (post: PostView, pendingReview: boolean, badges: { name: string; icon: string | null }[]) => void;
}

const initialPhotos = (post?: PostView | null): Photo[] =>
  (post?.media || []).map((m) => ({ key: m.id, url: m.url, preview: m.url, width: m.width, height: m.height }));

const initialTags = (post: PostView | null | undefined, options: ComposerOptions): Tagged[] =>
  (post?.tags || [])
    .filter((x) => x.type === 'attraction' || x.type === 'specialty')
    .map((x) => options.tags.find((o) => o.id === x.id) || { type: x.type as Tagged['type'], id: x.id, name: x.title });

export function PostEditorDialog({ open, onOpenChange, options, post, pickPhotosOnOpen, onSaved }: Props) {
  const t = useTranslations('community');
  const { user } = useAuth();
  const editing = !!post;

  const [title, setTitle] = useState(post?.title || '');
  const [html, setHtml] = useState(post?.content_html ?? (post?.content ? `<p>${escapeHtml(post.content).replace(/\n/g, '<br>')}</p>` : ''));
  const [textLength, setTextLength] = useState(post?.content.length || 0);
  const [photos, setPhotos] = useState<Photo[]>(() => initialPhotos(post));
  const [tags, setTags] = useState<Tagged[]>(() => initialTags(post, options));
  const [location, setLocation] = useState(post?.location_name || '');
  const [itineraryId, setItineraryId] = useState(post?.itinerary?.id || '');
  const [panel, setPanel] = useState<'tags' | 'location' | 'itinerary' | null>(null);
  const [tagQuery, setTagQuery] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const pickedOnOpen = useRef(false);

  const uploading = photos.some((p) => p.url === null && !p.error);
  const readyPhotos = photos.filter((p) => p.url);
  const canSubmit = (textLength > 0 || title.trim() || readyPhotos.length > 0) && !uploading && !submitting;

  const tagResults = useMemo(() => {
    const q = fold(tagQuery.trim());
    if (!q) return [];
    return options.tags.filter((o) => !tags.some((x) => x.id === o.id) && fold(o.name).includes(q)).slice(0, 8);
  }, [tagQuery, options.tags, tags]);

  const addFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const room = MAX_PHOTOS - photos.length;
    const list = Array.from(files).slice(0, Math.max(0, room));
    if (list.length < files.length) setError(t('err_media_limit', { max: MAX_PHOTOS }));

    const items: Photo[] = list.map((f) => ({ key: `${f.name}-${f.size}-${Math.random()}`, url: null, preview: URL.createObjectURL(f), width: null, height: null, local: true }));
    setPhotos((p) => [...p, ...items]);

    await Promise.all(
      list.map(async (file, i) => {
        try {
          const up = await uploadImage(file);
          setPhotos((p) => p.map((x) => (x.key === items[i].key ? { ...x, url: up.url, width: up.width, height: up.height } : x)));
        } catch (e) {
          setPhotos((p) => p.map((x) => (x.key === items[i].key ? { ...x, error: true } : x)));
          const code = e instanceof UploadError ? e.code : 'failed';
          setError(code === 'bad_type' ? t('err_image_type') : code === 'too_large' ? t('err_image_size') : t('err_upload'));
        }
      }),
    );
    if (fileRef.current) fileRef.current.value = '';
  };

  const removePhoto = (key: string) =>
    setPhotos((p) => {
      const item = p.find((x) => x.key === key);
      if (item?.local) URL.revokeObjectURL(item.preview);
      return p.filter((x) => x.key !== key);
    });

  const close = () => {
    if (submitting) return;
    photos.forEach((p) => p.local && URL.revokeObjectURL(p.preview));
    onOpenChange(false);
  };

  const submit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setError('');
    const payload = {
      title,
      content_html: html,
      media: readyPhotos.map((p) => ({ type: 'image', url: p.url, width: p.width, height: p.height })),
      tags: tags.map((x) => ({ type: x.type, id: x.id })),
      location_name: location,
      itinerary_id: itineraryId || null,
    };
    const res = await api<{ data: PostView; pending_review: boolean; badges?: { name: string; icon: string | null }[] }>(
      editing ? `/api/community/posts/${post!.id}` : '/api/community/posts',
      { method: editing ? 'PATCH' : 'POST', json: payload },
    );
    setSubmitting(false);
    if (!res.ok) {
      setError(res.status === 429 ? t('err_rate_limited') : res.data.code === 'banned' ? t('err_banned') : res.data.message || t('error_generic'));
      return;
    }
    photos.forEach((p) => p.local && URL.revokeObjectURL(p.preview));
    onSaved(res.data.data, res.data.pending_review, res.data.badges || []);
    onOpenChange(false);
  };

  const addBtn = (id: 'tags' | 'location' | 'itinerary', Icon: typeof Tag, label: string, color: string, active: boolean) => (
    <button
      type="button"
      onClick={() => setPanel((p) => (p === id ? null : id))}
      aria-expanded={panel === id}
      aria-label={label}
      title={label}
      className={cn('flex size-9 items-center justify-center rounded-full transition-colors hover:bg-slate-100 dark:hover:bg-stone-800', (panel === id || active) && 'bg-slate-100 dark:bg-stone-800')}
    >
      <Icon className={cn('size-5', color)} aria-hidden="true" />
    </button>
  );

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <DialogContent
        className="flex max-h-[92vh] w-[calc(100vw-1rem)] max-w-none flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl"
        onOpenAutoFocus={(e) => {
          if (pickPhotosOnOpen && !pickedOnOpen.current) {
            pickedOnOpen.current = true;
            e.preventDefault();
            setTimeout(() => fileRef.current?.click(), 50);
          }
        }}
      >
        <div className="border-b border-slate-200 px-4 py-3 text-center dark:border-stone-800">
          <DialogTitle className="text-lg font-bold">{editing ? t('edit_post') : t('create_post')}</DialogTitle>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3">
          <div className="flex items-center gap-2.5">
            <UserAvatar src={user?.avatar} name={user?.username} size={40} />
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">{user?.username}</p>
              <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-stone-800 dark:text-stone-300">
                <Globe2 className="size-3" aria-hidden="true" />
                {t('audience_public')}
              </span>
            </div>
          </div>

          <input
            value={title}
            onChange={(e) => setTitle(e.target.value.slice(0, TITLE_MAX))}
            placeholder={t('title_placeholder')}
            aria-label={t('title_placeholder')}
            className="w-full border-0 bg-transparent px-1 text-xl font-bold text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white"
          />

          <RichTextEditor
            value={html}
            onChange={(next, len) => {
              setHtml(next);
              setTextLength(len);
            }}
            placeholder={t('composer_placeholder_name', { name: user?.username || '' })}
            onSubmitShortcut={submit}
            autoFocus={!pickPhotosOnOpen}
          />

          {photos.length > 0 && (
            <div className={cn('grid gap-1.5', photos.length === 1 ? 'grid-cols-1' : photos.length === 2 ? 'grid-cols-2' : 'grid-cols-3 sm:grid-cols-4')}>
              {photos.map((p) => (
                <div key={p.key} className={cn('relative overflow-hidden rounded-lg bg-slate-100 dark:bg-stone-800', photos.length === 1 ? 'aspect-video' : 'aspect-square', p.error && 'ring-2 ring-red-500')}>
                  <Image src={p.preview} alt="" fill sizes="200px" className="object-cover" unoptimized />
                  {p.url === null && !p.error && (
                    <span className="absolute inset-0 flex items-center justify-center bg-black/40">
                      <Loader2 className="size-6 animate-spin text-white" aria-label={t('uploading')} />
                    </span>
                  )}
                  {p.error && (
                    <span className="absolute inset-0 flex items-center justify-center bg-red-600/60">
                      <AlertCircle className="size-6 text-white" aria-label={t('err_upload')} />
                    </span>
                  )}
                  <button type="button" onClick={() => removePhoto(p.key)} aria-label={t('remove')} className="absolute right-1.5 top-1.5 rounded-full bg-white/90 p-1 text-slate-700 shadow hover:bg-white">
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
              {photos.length < MAX_PHOTOS && (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-slate-300 text-xs font-semibold text-slate-500 hover:border-orange-400 hover:text-orange-700 dark:border-stone-700"
                >
                  <ImagePlus className="size-6" aria-hidden="true" />
                  {t('add_more_photos')}
                </button>
              )}
            </div>
          )}

          {(tags.length > 0 || location || itineraryId) && (
            <div className="flex flex-wrap gap-1.5">
              {tags.map((x) => (
                <span key={x.id} className="flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-700 dark:bg-teal-950/40 dark:text-teal-300">
                  <Tag className="size-3" aria-hidden="true" />
                  {x.name}
                  <button type="button" aria-label={t('remove')} onClick={() => setTags((l) => l.filter((y) => y.id !== x.id))}>
                    <X className="size-3" aria-hidden="true" />
                  </button>
                </span>
              ))}
              {location && (
                <span className="flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
                  <MapPin className="size-3" aria-hidden="true" />
                  {location}
                  <button type="button" aria-label={t('remove')} onClick={() => setLocation('')}>
                    <X className="size-3" aria-hidden="true" />
                  </button>
                </span>
              )}
              {itineraryId && (
                <span className="flex items-center gap-1 rounded-full bg-orange-50 px-2.5 py-1 text-xs font-semibold text-orange-700 dark:bg-orange-950/40 dark:text-orange-300">
                  <CalendarRange className="size-3" aria-hidden="true" />
                  {options.itineraries.find((i) => i.id === itineraryId)?.title || post?.itinerary?.title}
                  <button type="button" aria-label={t('remove')} onClick={() => setItineraryId('')}>
                    <X className="size-3" aria-hidden="true" />
                  </button>
                </span>
              )}
            </div>
          )}

          {panel === 'tags' && (
            <div className="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-stone-700">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <input
                  autoFocus
                  value={tagQuery}
                  onChange={(e) => setTagQuery(e.target.value)}
                  placeholder={t('tag_search_placeholder')}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm focus:border-orange-500 focus:outline-none dark:border-stone-700 dark:bg-stone-950"
                />
              </div>
              {tags.length >= 5 ? (
                <p className="text-xs text-slate-500">{t('tag_limit')}</p>
              ) : (
                <ul className="max-h-52 overflow-auto">
                  {tagResults.map((o) => (
                    <li key={o.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setTags((l) => [...l, o]);
                          setTagQuery('');
                        }}
                        className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-orange-50 dark:hover:bg-stone-800"
                      >
                        <span className="truncate">{o.name}</span>
                        <span className="shrink-0 text-[11px] text-slate-400">{t(`tag_type_${o.type}`)}</span>
                      </button>
                    </li>
                  ))}
                  {tagQuery && tagResults.length === 0 && <li className="px-2 py-1 text-xs text-slate-500">{t('no_results')}</li>}
                </ul>
              )}
            </div>
          )}

          {panel === 'location' && (
            <input
              autoFocus
              value={location}
              maxLength={120}
              onChange={(e) => setLocation(e.target.value)}
              placeholder={t('location_placeholder')}
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm focus:border-orange-500 focus:outline-none dark:border-stone-700 dark:bg-stone-950"
            />
          )}

          {panel === 'itinerary' && (
            <div className="rounded-xl border border-slate-200 p-3 dark:border-stone-700">
              {options.itineraries.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {t('no_itineraries')}{' '}
                  <Link href="/itinerary/create" className="font-semibold text-orange-600 hover:underline">
                    {t('create_itinerary')}
                  </Link>
                </p>
              ) : (
                <select
                  value={itineraryId}
                  onChange={(e) => setItineraryId(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm dark:border-stone-700 dark:bg-stone-950"
                >
                  <option value="">{t('itinerary_none')}</option>
                  {options.itineraries.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.title} · {t('itinerary_days', { count: i.total_days })}
                    </option>
                  ))}
                </select>
              )}
              <p className="mt-1.5 text-[11px] text-slate-400">{t('itinerary_public_hint')}</p>
            </div>
          )}

          {error && (
            <p role="alert" className="flex items-start gap-1.5 rounded-lg bg-red-50 p-2.5 text-sm text-red-700">
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {error}
            </p>
          )}
        </div>

        <div className="space-y-3 border-t border-slate-200 px-4 py-3 dark:border-stone-800">
          <div className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-1.5 dark:border-stone-700">
            <span className="text-sm font-semibold text-slate-700 dark:text-stone-200">{t('add_to_post')}</span>
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={photos.length >= MAX_PHOTOS}
                aria-label={t('add_photo')}
                title={t('add_photo')}
                className="flex size-9 items-center justify-center rounded-full hover:bg-slate-100 disabled:opacity-40 dark:hover:bg-stone-800"
              >
                <ImagePlus className="size-5 text-emerald-600" aria-hidden="true" />
              </button>
              {addBtn('tags', Tag, t('add_tag'), 'text-teal-600', tags.length > 0)}
              {addBtn('location', MapPin, t('add_location'), 'text-rose-600', !!location)}
              {addBtn('itinerary', CalendarRange, t('add_itinerary'), 'text-orange-600', !!itineraryId)}
            </div>
          </div>
          <button
            type="button"
            onClick={submit}
            disabled={!canSubmit}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-600 py-2.5 text-sm font-bold text-white hover:bg-orange-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 dark:disabled:bg-stone-800"
          >
            {submitting && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            {editing ? t('save_changes') : t('publish')}
          </button>
          {!editing && (
            <p className="flex items-center justify-center gap-1 text-[11px] text-slate-400">
              <Award className="size-3" aria-hidden="true" />
              {t('composer_reward_hint')}
            </p>
          )}
        </div>

        <input ref={fileRef} type="file" hidden multiple accept={IMAGE_ACCEPT} onChange={(e) => addFiles(e.target.files)} />
      </DialogContent>
    </Dialog>
  );
}

function fold(s: string) {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
}

function escapeHtml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
