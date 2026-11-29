'use client';

import * as React from 'react';
import Image from 'next/image';
import { Images } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious, type CarouselApi } from '@/components/ui/carousel';
import { cn } from '@/lib/utils';

// Album: 1 ảnh lớn + tối đa 4 ảnh nhỏ (desktop); bấm ảnh bất kỳ để xem toàn màn hình
export function AttractionGallery({ images, name }: { images: string[]; name: string }) {
  const t = useTranslations('attraction.detail');
  const [open, setOpen] = React.useState(false);
  const [start, setStart] = React.useState(0);
  const [api, setApi] = React.useState<CarouselApi>();

  React.useEffect(() => {
    if (api && open) api.scrollTo(start, true);
  }, [api, open, start]);

  if (images.length === 0) return null;
  const thumbs = images.slice(1, 5);
  const show = (index: number) => {
    setStart(index);
    setOpen(true);
  };

  return (
    <>
      <div className={cn('grid gap-2 overflow-hidden rounded-xl', thumbs.length > 0 && 'md:grid-cols-4 md:grid-rows-2')}>
        <button
          type="button"
          onClick={() => show(0)}
          className={cn('relative aspect-16/10 overflow-hidden bg-slate-100 md:aspect-auto', thumbs.length > 0 ? 'md:col-span-2 md:row-span-2 md:min-h-[400px]' : 'md:aspect-21/9')}
        >
          <Image src={images[0]} alt={name} fill priority sizes="(min-width: 768px) 50vw, 100vw" className="object-cover transition-transform duration-500 hover:scale-[1.02]" />
        </button>
        {thumbs.map((src, i) => {
          const index = i + 1;
          const isLast = i === thumbs.length - 1 && images.length > 5;
          return (
            <button
              key={src + index}
              type="button"
              onClick={() => show(index)}
              className={cn('relative hidden overflow-hidden bg-slate-100 md:block', thumbs.length < 4 && i === thumbs.length - 1 && 'md:col-span-2')}
              aria-label={t('photo_n', { n: index + 1 })}
            >
              <Image src={src} alt="" fill sizes="25vw" className="object-cover transition-transform duration-500 hover:scale-[1.03]" />
              {isLast && (
                <span className="absolute inset-0 flex items-center justify-center bg-slate-900/50 text-sm font-semibold text-white">
                  +{images.length - 5}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {images.length > 1 && (
        <button
          type="button"
          onClick={() => show(0)}
          className="mt-2 inline-flex h-9 items-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <Images className="size-4" aria-hidden="true" />
          {t('all_photos', { count: images.length })}
        </button>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="h-[90vh] max-w-[95vw] border-none bg-black/95 p-0 text-white lg:max-w-6xl">
          <DialogTitle className="sr-only">{t('image_viewer')}</DialogTitle>
          <div className="flex h-full w-full items-center justify-center px-4 py-8 md:px-16">
            <Carousel setApi={setApi} className="w-full" opts={{ startIndex: start }}>
              <CarouselContent className="items-center">
                {images.map((src, index) => (
                  <CarouselItem key={src + index} className="flex items-center justify-center">
                    <Image
                      src={src}
                      alt={`${name} – ${index + 1}`}
                      width={1600}
                      height={1200}
                      sizes="90vw"
                      className="h-auto max-h-[80vh] w-auto max-w-full select-none object-contain"
                    />
                  </CarouselItem>
                ))}
              </CarouselContent>
              <CarouselPrevious className="left-0 border-none bg-white/10 text-white hover:bg-white/30" />
              <CarouselNext className="right-0 border-none bg-white/10 text-white hover:bg-white/30" />
            </Carousel>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
