"use client";

import { useTranslations } from "next-intl";

import { Link } from "@/src/i18n/navigation";

export function PrivacyPolicyLink() {
  const t = useTranslations("Footer");

  return (
    <div className="text-sm text-muted-foreground font-semibold">
      <Link href="/privacy-policy" className="underline underline-offset-4">
        {t("privacyPolicy")}
      </Link>
    </div>
  );
}
