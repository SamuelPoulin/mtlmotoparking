"use client";

import { FeedbackLink } from "@/src/components/layout/FeedbackLink";
import { MadeWithLove } from "@/src/components/layout/MadeWithLove";
import { PortfolioLink } from "@/src/components/layout/PortfolioLink";
import { PrivacyPolicyLink } from "@/src/components/layout/PrivacyPolicyLink";
import { usePathname } from "@/src/i18n/navigation";

export function Footer() {
  const pathname = usePathname();

  const allowHiding = pathname !== "/";

  return (
    <footer
      className={`${allowHiding ? "hidden md:flex" : ""} border-t border-border`}
    >
      <div className="container mx-auto px-6 py-8">
        <div className="flex flex-col gap-4 text-muted-foreground font-semibold">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex gap-4">
              <FeedbackLink />
              <PrivacyPolicyLink />
            </div>
            <div>
              <MadeWithLove />
            </div>
            <div>
              <PortfolioLink />
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
