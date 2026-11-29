import { useFormatter, useTranslations } from "next-intl"
import { PlaceCard } from "./place-card"

interface Prop {
  item: {
    id: string;
    name: string;
    slug: string;
    image: string;
    author: string | null;
    views: number;
    created_at: Date;
    category?: { name: string } | null;
  };
}

export function BlogCard({ item }: Prop) {
  const t = useTranslations("common")
  const format = useFormatter()

  const date = format.dateTime(new Date(item.created_at), { day: "2-digit", month: "2-digit", year: "numeric" })

  return (
    <PlaceCard
      href={`/blog/${item.slug}`}
      title={item.name}
      image={item.image}
      badge={item.category?.name}
      meta={[item.author, date, t("views", { count: item.views })].filter(Boolean).join(" · ")}
    />
  )
}
