import { useLocale, useTranslations } from "next-intl"
import { LocalSpecialty } from "@/interface/ILocalSpecialty"
import { formatCurrency } from "@/lib/format-currency"
import { PlaceCard } from "./place-card"

interface Prop {
  item: LocalSpecialty;
}

export function LocalSpecialtyCard({ item }: Prop) {
  const t = useTranslations("specialty.detail")
  const tc = useTranslations("common")
  const locale = useLocale()

  const priceLabel = item.price > 0
    ? `${formatCurrency(item.price, locale)}${item.unit ? ` / ${item.unit}` : ""}`
    : t("contact_price")

  return (
    <PlaceCard
      href={`/local-specialty/${item.slug}`}
      title={item.name}
      image={item.image}
      badge={item.category?.name}
      location={item.address.ward || item.address.address_detail}
      meta={item.rating?.count ? null : tc("views", { count: item.view_count })}
      rating={item.rating}
      ratingLabel={item.rating ? tc("rating_label", { avg: item.rating.avg, count: item.rating.count }) : undefined}
      priceCaption={t("price_label")}
      priceLabel={priceLabel}
      save={{ type: "specialty", id: item.id }}
    />
  )
}
