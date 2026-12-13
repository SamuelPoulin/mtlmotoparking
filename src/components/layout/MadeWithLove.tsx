import { useTranslations } from "next-intl";

export function MadeWithLove() {
  const t = useTranslations();

  return (
    <span>
      {t("madeWith")}
      <span className="mx-1 inline-block animate-heart-pulse">💖</span>
      {t("fromMontreal")}
    </span>
  );
}
