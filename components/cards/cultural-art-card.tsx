import { useTranslations } from "next-intl"
import { CulturalArt } from "@/interface/ICulturalArt"
import { PlaceCard } from "./place-card"

interface Prop {
  item: CulturalArt;
}

export function CulturalArtCard({ item }: Prop) {
  const t = useTranslations("common")

  return (
    <PlaceCard
      href={`/cultural-arts/${item.slug}`}
      title={item.name}
      image={item.image}
      badge={item.category?.name}
      location={item.address?.ward || item.address?.address_detail}
      meta={item.rating?.count ? null : t("views", { count: item.views })}
      rating={item.rating}
      ratingLabel={item.rating ? t("rating_label", { avg: item.rating.avg, count: item.rating.count }) : undefined}
      save={{ type: "culture", id: item.id }}
    />
  )
}
