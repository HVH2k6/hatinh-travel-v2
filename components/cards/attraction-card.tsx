import { useLocale, useTranslations } from "next-intl"
import { TouristAttraction } from "@/interface/IAttraction"
import { formatCurrency } from "@/lib/format-currency"
import { isOpenNow } from "@/lib/opening-hours"
import { PlaceCard } from "./place-card"

interface AttractionCardProps {
  item: TouristAttraction;
  // vd. "2,4 km" ở mục "Gần đây" / bản đồ
  distanceLabel?: string;
}

export function AttractionCard({ item, distanceLabel }: AttractionCardProps) {
  const t = useTranslations("common")
  const tDetail = useTranslations("attraction.detail")
  const locale = useLocale()

  const closedForStatus = item.status === "temporarily_closed"
  const open = closedForStatus ? false : isOpenNow(item.opening_time, item.closing_time)
  const lowestPrice = item.min_price > 0 ? item.min_price : item.max_price
  const priceLabel = item.max_price > 0
    ? t("from_price", { price: formatCurrency(lowestPrice, locale) })
    : t("free")

  return (
    <PlaceCard
      href={`/tourist-attractions/${item.slug}`}
      title={item.name}
      image={item.image}
      badge={item.type || item.category}
      location={[distanceLabel, item.address.ward || item.address.address_detail].filter(Boolean).join(" · ")}
      status={
        closedForStatus
          ? { open: false, label: t("temporarily_closed") }
          : open === null ? null : { open, label: open ? t("open_now") : t("closed_now") }
      }
      meta={item.rating?.count ? null : t("views", { count: item.view_count })}
      rating={item.rating}
      ratingLabel={item.rating ? t("rating_label", { avg: item.rating.avg, count: item.rating.count }) : undefined}
      priceCaption={tDetail("estimated_price")}
      priceLabel={priceLabel}
      save={{ type: "attraction", id: item.id }}
    />
  )
}
