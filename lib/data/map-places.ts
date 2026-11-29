import { cache } from 'react';
import prisma from '@/lib/prisma';
import { resolveLatLng } from '@/lib/geo';
import { getRatingMap } from '@/lib/reviews';
import { getAttractionsWithLocation } from './attractions';
import { pickTranslation } from './translation';

export type MapPlaceKind = 'attraction' | 'culture' | 'specialty';

export interface MapPlace {
  id: string;
  kind: MapPlaceKind;
  // Lớp hiển thị: id loại hình (địa điểm) hoặc tên kind
  layer: string;
  layerLabel: string;
  name: string;
  href: string;
  image: string | null;
  ward: string | null;
  lat: number;
  lng: number;
  rating?: { avg: number; count: number };
}

// Mọi điểm có toạ độ cho trang /ban-do (địa điểm, văn hoá nghệ thuật, nơi bán đặc sản)
export const getMapPlaces = cache(async (locale: string, labels: { culture: string; specialty: string; other: string }) => {
  const addressInclude = { include: { ward: true } } as const;
  const [attractions, arts, specialties] = await Promise.all([
    getAttractionsWithLocation(locale),
    prisma.cultural_Art.findMany({ where: { is_active: true, address_id: { not: null } }, include: { translations: true, address: addressInclude } }),
    prisma.local_Specialty.findMany({ where: { status: 'active', address_id: { not: null } }, include: { translations: true, address: addressInclude } }),
  ]);

  const places: MapPlace[] = attractions.map((a) => ({
    id: a.id,
    kind: 'attraction',
    layer: a.type_id ?? 'other',
    layerLabel: a.type || labels.other,
    name: a.name,
    href: `/tourist-attractions/${a.slug}`,
    image: a.image,
    ward: a.address.ward,
    lat: a.location!.lat,
    lng: a.location!.lng,
  }));

  for (const art of arts) {
    const point = resolveLatLng(art.address);
    const tr = pickTranslation(art.translations, locale);
    if (!point || !tr) continue;
    places.push({
      id: art.id, kind: 'culture', layer: 'culture', layerLabel: labels.culture, name: tr.name,
      href: `/cultural-arts/${tr.slug}`, image: art.image, ward: art.address?.ward?.name ?? null, lat: point[0], lng: point[1],
    });
  }
  for (const spec of specialties) {
    const point = resolveLatLng(spec.address);
    const tr = pickTranslation(spec.translations, locale);
    if (!point || !tr) continue;
    places.push({
      id: spec.id, kind: 'specialty', layer: 'specialty', layerLabel: labels.specialty, name: tr.name,
      href: `/local-specialty/${tr.slug}`, image: spec.image, ward: spec.address?.ward?.name ?? null, lat: point[0], lng: point[1],
    });
  }

  const [ra, rc, rs] = await Promise.all([
    getRatingMap('location', places.filter((p) => p.kind === 'attraction').map((p) => p.id)),
    getRatingMap('cultural-art', places.filter((p) => p.kind === 'culture').map((p) => p.id)),
    getRatingMap('local-specialty', places.filter((p) => p.kind === 'specialty').map((p) => p.id)),
  ]);
  for (const p of places) p.rating = (p.kind === 'attraction' ? ra : p.kind === 'culture' ? rc : rs).get(p.id);

  return places;
});
