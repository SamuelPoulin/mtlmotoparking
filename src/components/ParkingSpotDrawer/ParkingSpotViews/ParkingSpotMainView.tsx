"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Camera,
  CalendarCheck,
  Construction,
  Locate,
  MapPin,
  Snowflake,
  Star,
} from "lucide-react";
import { motion } from "motion/react";
import { useFormatter, useTranslations } from "next-intl";
import posthog from "posthog-js";
import { useMemo, useRef } from "react";
import { FaApple, FaGoogle, FaWaze } from "react-icons/fa";

import { CopyButton } from "@/src/components/CopyButton";
import type { ParkingSpot } from "@/src/lib/api/parkings";
import { FullnessStatus } from "@/src/components/ParkingSpotDrawer/FullnessStatus";
import {
  ContributionCard,
  ContributionSkeleton,
} from "@/src/components/ParkingSpotDrawer/ContributionCard";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/src/components/ui/accordion";
import { Badge } from "@/src/components/ui/badge";
import { Button } from "@/src/components/ui/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/src/components/ui/item";
import { Separator } from "@/src/components/ui/separator";
import { SeasonalSignItem } from "@/src/components/ParkingSpotDrawer/SeasonalSignItem";
import type { ContributionWithUser } from "@/src/lib/api/contributions";
import { Link } from "@/src/i18n/navigation";
import { useSession } from "@/src/lib/auth-client";
import { useStore } from "@/src/lib/zustand/store";
import { DrawerHeader, DrawerTitle } from "@/src/components/ui/drawer";
import { useFavourites } from "@/src/lib/hooks/useFavourites";
import { useSignInHref } from "@/src/lib/hooks/useSignInHref";
import { useUserSettings } from "@/src/lib/hooks/useUserSettings";
import {
  getContributionSeason,
  isContributionSeason,
} from "@/src/lib/parking-signs";
import {
  LATEST_FULLNESS_QUERY_KEY,
  type SpotFullness,
} from "@/src/lib/hooks/useLatestFullness";

import "maplibre-gl/dist/maplibre-gl.css";

type Props = {
  parking: ParkingSpot;
  latestFullness?: SpotFullness;
};

export function ParkingSpotMainView({ parking, latestFullness }: Props) {
  const t = useTranslations();
  const format = useFormatter();
  const { hasTransitioned, setShowContributeView, setHasTransitioned } =
    useStore();
  const { data: session, isPending: isSessionPending } = useSession();
  const signInHref = useSignInHref();
  const queryClient = useQueryClient();
  const { isFavourite, toggleFavourite, isToggling } = useFavourites();
  const { navigationApp } = useUserSettings();

  const { data: contributionsData, isLoading } = useQuery<{
    contributions: ContributionWithUser[];
  }>({
    queryKey: ["contributions", parking.id],
    queryFn: async () => {
      const res = await fetch(`/api/contributions?location_id=${parking.id}`);
      if (!res.ok) throw new Error("Failed to fetch contributions");
      return res.json();
    },
  });

  const contributions = contributionsData?.contributions ?? [];

  const favourite = isFavourite(parking.id);

  const inSeason =
    session?.user?.role === "admin" ||
    isContributionSeason(parking.rpa_codes, new Date());
  const { start: reopening } = getContributionSeason(parking.rpa_codes);
  const reopensOn = {
    month: format.dateTime(new Date(2000, reopening.month - 1), {
      month: "long",
    }),
    day: reopening.day,
  };

  const handleContributionDelete = (
    contributionId: number,
    parkingId: number,
  ) => {
    queryClient.setQueryData<{ contributions: ContributionWithUser[] }>(
      ["contributions", parkingId],
      (oldData) => {
        if (!oldData) return oldData;
        return {
          contributions: oldData.contributions.filter(
            (c) => c.id !== contributionId,
          ),
        };
      },
    );
    queryClient.invalidateQueries({
      queryKey: ["can-contribute", parkingId],
    });
    queryClient.invalidateQueries({
      queryKey: ["user-settings"],
    });
    queryClient.invalidateQueries({ queryKey: LATEST_FULLNESS_QUERY_KEY });
  };

  const communityRef = useRef<HTMLDivElement>(null);

  const parkingUrl = useMemo(() => {
    const url = new URL(window.location.href);
    url.searchParams.set("spotId", String(parking.id));
    return url.toString();
  }, [parking]);

  const getNavigationUrl = (app: string): string => {
    switch (app) {
      case "waze":
        return `https://waze.com/ul?ll=${parking.latitude},${parking.longitude}&navigate=yes`;
      case "google":
        return `https://www.google.com/maps?q=${parking.latitude},${parking.longitude}`;
      case "apple":
        return `https://maps.apple.com/?daddr=${parking.latitude},${parking.longitude}`;
      default:
        return `https://www.google.com/maps?q=${parking.latitude},${parking.longitude}`;
    }
  };

  const getNavigationIcon = (app: string) => {
    switch (app) {
      case "waze":
        return <FaWaze className="size-6" />;
      case "google":
        return <FaGoogle className="size-6" />;
      case "apple":
        return <FaApple className="size-6" />;
      default:
        return <FaGoogle className="size-6" />;
    }
  };

  const getNavigationLabel = (app: string): string => {
    switch (app) {
      case "waze":
        return "Waze";
      case "google":
        return "Google Maps";
      case "apple":
        return "Apple Maps";
      default:
        return "Google Maps";
    }
  };

  return (
    <motion.div
      key="main-view"
      initial={
        !hasTransitioned ? { x: 0, opacity: 1 } : { x: "-100%", opacity: 0 }
      }
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: "-100%", opacity: 0 }}
      transition={{ duration: 0.3, ease: "easeInOut" }}
      className="flex flex-col w-full gap-4"
    >
      <DrawerHeader className="px-0">
        <DrawerTitle className="text-nowrap">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {t("MapPage.motorcycleParking")}
              {parking.is_new && (
                <Badge variant="secondary">{t("MapPage.sign.new")}</Badge>
              )}
              {session && (
                <Button
                  variant="ghost"
                  size="icon-lg"
                  className="cursor-pointer"
                  disabled={isToggling}
                  onClick={() =>
                    toggleFavourite({
                      parkingId: parking.id,
                      address: parking.address ?? null,
                    })
                  }
                  aria-label={
                    favourite ? t("Favourites.remove") : t("Favourites.add")
                  }
                >
                  <Star
                    className={`size-5 drop-shadow ${favourite ? "text-yellow-400 fill-yellow-400" : ""}`}
                  />
                </Button>
              )}
            </div>
            <CopyButton
              label={t("share")}
              item="parking_spot_link"
              content={parkingUrl}
            />
          </div>
        </DrawerTitle>
      </DrawerHeader>

      {inSeason && (
        <FullnessStatus
          latest={latestFullness}
          onSelectAction={() =>
            communityRef.current?.scrollIntoView({
              behavior: "smooth",
              block: "start",
            })
          }
        />
      )}

      {parking.address && (
        <Item variant="muted" size="sm">
          <ItemMedia variant="icon">
            <MapPin />
          </ItemMedia>
          <ItemContent>
            <ItemTitle>{t("MapPage.address")}</ItemTitle>
            <ItemDescription>{parking.address}</ItemDescription>
          </ItemContent>
          <ItemActions>
            <CopyButton item="parking_spot_address" content={parking.address} />
          </ItemActions>
        </Item>
      )}

      <SeasonalSignItem rpaCodes={parking.rpa_codes} />

      <div className="flex flex-1 flex-col gap-2">
        <p className="text-muted-foreground text-sm">
          {t("MapPage.navigateWith")}
        </p>
        {navigationApp ? (
          <Button
            variant="secondary"
            className="w-full flex py-12 gap-4"
            onClick={() =>
              window.open(getNavigationUrl(navigationApp), "_blank")
            }
          >
            {getNavigationIcon(navigationApp)}
            <span className="text-lg font-semibold">
              {getNavigationLabel(navigationApp)}
            </span>
          </Button>
        ) : (
          <div className="flex flex-1 gap-2">
            <Button
              variant="secondary"
              className="flex flex-1 flex-col p-10"
              onClick={() =>
                window.open(
                  `https://waze.com/ul?ll=${parking.latitude},${parking.longitude}&navigate=yes`,
                  "_blank",
                )
              }
            >
              <FaWaze className="size-4" />
              Waze
            </Button>
            <Button
              variant="secondary"
              className="flex flex-1 flex-col p-10"
              onClick={() =>
                window.open(
                  `https://www.google.com/maps?q=${parking.latitude},${parking.longitude}`,
                  "_blank",
                )
              }
            >
              <FaGoogle className="size-4" />
              Google Maps
            </Button>
            <Button
              variant="secondary"
              className="flex flex-1 flex-col p-10"
              onClick={() =>
                window.open(
                  `https://maps.apple.com/?daddr=${parking.latitude},${parking.longitude}`,
                  "_blank",
                )
              }
            >
              <FaApple className="size-4" />
              Apple Maps
            </Button>
          </div>
        )}
      </div>

      <Accordion type="single" collapsible>
        <AccordionItem value="details">
          <AccordionTrigger className="text-sm text-muted-foreground hover:text-foreground py-2 px-1">
            {t("MapPage.additionalDetails")}
          </AccordionTrigger>
          <AccordionContent className="flex flex-col gap-2">
            {parking.installed_on && (
              <Item variant="muted" size="sm">
                <ItemMedia variant="icon">
                  <CalendarCheck />
                </ItemMedia>
                <ItemContent>
                  <ItemTitle>{t("MapPage.sign.installed")}</ItemTitle>
                  <ItemDescription>
                    {format.dateTime(new Date(parking.installed_on), {
                      dateStyle: "long",
                      timeZone: "UTC",
                    })}
                  </ItemDescription>
                </ItemContent>
              </Item>
            )}
            <Item variant="muted" size="sm">
              <ItemMedia variant="icon">
                <Locate />
              </ItemMedia>
              <ItemContent>
                <ItemTitle>{t("MapPage.coordinates")}</ItemTitle>
                <ItemDescription>
                  {parking.latitude}, {parking.longitude}
                </ItemDescription>
              </ItemContent>
              <ItemActions>
                <CopyButton
                  item="parking_spot_address"
                  content={`${parking.latitude}, ${parking.longitude}`}
                />
              </ItemActions>
            </Item>
          </AccordionContent>
        </AccordionItem>
      </Accordion>

      <Separator />

      <div ref={communityRef} className="relative flex flex-col gap-4">
        <div className="flex justify-between items-center">
          <h3 className="text-md font-bold text-primary">
            {t("MapPage.community.title")}
          </h3>
          {inSeason && (
            <div className="flex gap-2">
              {session || isSessionPending ? (
                <Button
                  disabled={!session}
                  onClick={() => {
                    posthog.capture("contribute_view_opened", {
                      parking_id: parking.id,
                    });
                    setHasTransitioned(true);
                    setShowContributeView(true);
                  }}
                >
                  {t("MapPage.community.contribute")}
                  <Camera />
                </Button>
              ) : (
                <Button asChild>
                  <Link href={signInHref}>{t("Menu.signIn.button")}</Link>
                </Button>
              )}
            </div>
          )}
        </div>
        {inSeason ? (
          <p className="text-sm text-muted-foreground">
            {!session && t("MapPage.community.signInDescription")}
            {session && t("MapPage.community.description")}
          </p>
        ) : (
          <Item variant="muted">
            <ItemMedia
              variant="icon"
              className="size-10 rounded-md group-has-[[data-slot=item-description]]/item:translate-y-0 group-has-[[data-slot=item-description]]/item:self-center [&_svg:not([class*='size-'])]:size-5"
            >
              <Snowflake />
            </ItemMedia>
            <ItemContent className="gap-0.5">
              <ItemTitle>{t("MapPage.community.offSeason.title")}</ItemTitle>
              <ItemDescription className="text-pretty">
                {t("MapPage.community.offSeason.description", reopensOn)}
              </ItemDescription>
            </ItemContent>
          </Item>
        )}

        {isLoading ? (
          <div className="flex flex-col gap-3">
            <ContributionSkeleton />
          </div>
        ) : contributions.length > 0 ? (
          <div className="flex flex-col gap-3">
            {contributions.map((contribution) => (
              <ContributionCard
                key={contribution.id}
                contribution={contribution}
                onDeleteAction={handleContributionDelete}
              />
            ))}
          </div>
        ) : (
          <div className="flex gap-4 p-4 text-sm justify-center bg-card border border-border w-full rounded-lg">
            <div className="flex items-center">
              <div className="bg-muted p-4 flex justify-center rounded-full">
                <Construction className="animate-pulse" />
              </div>
            </div>
            <div className="flex flex-col gap-3">
              <span className="text-md">
                {t("MapPage.community.emptyCommunity.title")}
              </span>
              <span className="text-sm text-muted-foreground">
                {t("MapPage.community.emptyCommunity.description")}
              </span>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}
