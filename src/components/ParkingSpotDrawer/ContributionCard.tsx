"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Ban, Trash2 } from "lucide-react";
import posthog from "posthog-js";
import { useTranslations } from "next-intl";
import Image from "next/image";
import { useState } from "react";
import { CldImage } from "next-cloudinary";

import { FullnessRing } from "@/src/components/ParkingSpotDrawer/FullnessRing";
import { Button } from "@/src/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/src/components/ui/dialog";
import { Skeleton } from "@/src/components/ui/skeleton";
import { Spinner } from "@/src/components/ui/spinner";
import type { ContributionWithUser } from "@/src/lib/api/contributions";
import { useSession } from "@/src/lib/auth-client";
import { fullnessLevel } from "@/src/lib/fullness";
import { LATEST_FULLNESS_QUERY_KEY } from "@/src/lib/hooks/useLatestFullness";
import { useRelativeTime } from "@/src/lib/hooks/useRelativeTime";
import { toast } from "sonner";

export function ContributionSkeleton() {
  return (
    <div className="flex flex-col gap-3 p-3 bg-card border border-border rounded-lg">
      <Skeleton className="w-full h-32 rounded-md" />
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Skeleton className="w-6 h-6 rounded-full" />
          <Skeleton className="w-20 h-4" />
        </div>
        <Skeleton className="w-12 h-3" />
      </div>
      <Skeleton className="w-16 h-5 rounded-full" />
    </div>
  );
}

export function ContributionCard({
  contribution,
  onDeleteAction: onDelete,
}: {
  contribution: ContributionWithUser;
  onDeleteAction?: (contributionId: number, parkingId: number) => void;
}) {
  const t = useTranslations("MapPage.community");
  const session = useSession();
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showBanDialog, setShowBanDialog] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isBanning, setIsBanning] = useState(false);

  const queryClient = useQueryClient();
  const formatRelativeTime = useRelativeTime();
  const fullnessLabel = t(fullnessLevel(contribution.fullness));

  const firstName = contribution.user?.name?.split(" ")[0] || "Anonymous";

  const isAdmin = session?.data?.user?.role === "admin";
  const isOwner = session?.data?.user?.id === contribution.user_id;

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      const response = await fetch(`/api/contributions/${contribution.id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Failed to delete contribution");
      }

      posthog.capture("contribution_deleted", {
        contribution_id: contribution.id,
        parking_id: contribution.location_id,
      });

      onDelete?.(contribution.id, contribution.location_id);
      queryClient.invalidateQueries({ queryKey: LATEST_FULLNESS_QUERY_KEY });
    } catch (error) {
      console.error("Error deleting contribution:", error);
    } finally {
      toast.success(t("deleteSuccess"));
      setIsDeleting(false);
      setShowDeleteDialog(false);
    }
  };

  const handleBan = async () => {
    setIsBanning(true);
    try {
      const response = await fetch("/api/user/ban", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: contribution.user_id }),
      });

      if (!response.ok) {
        throw new Error("Failed to ban user");
      }

      onDelete?.(contribution.id, contribution.location_id);
      queryClient.invalidateQueries({ queryKey: LATEST_FULLNESS_QUERY_KEY });
    } catch (error) {
      console.error("Error banning user:", error);
    } finally {
      toast.success(t("banSuccess"));
      setIsBanning(false);
      setShowBanDialog(false);
    }
  };

  const dialogs = (
    <>
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("deleteModal.title")}</DialogTitle>
            <DialogDescription>
              {t("deleteModal.description")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowDeleteDialog(false)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={isDeleting}
            >
              {isDeleting && <Spinner className="size-4" />}
              {isDeleting ? t("deleting") : t("delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showBanDialog} onOpenChange={setShowBanDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("banModal.title")}</DialogTitle>
            <DialogDescription>{t("banModal.description")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowBanDialog(false)}
              disabled={isBanning}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleBan}
              disabled={isBanning}
            >
              {isBanning && <Spinner className="size-4" />}
              {isBanning ? t("banning") : t("ban")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );

  if (!contribution.cloudinary_url) {
    return (
      <div className="flex flex-col gap-1 py-1.5 pl-3 pr-1.5 bg-card border border-border rounded-lg">
        <div className="flex items-center gap-2 text-sm">
          <FullnessRing fullness={contribution.fullness} size={18} />
          <span className="min-w-0 truncate">
            <span className="font-medium">{fullnessLabel}</span>
            <span className="text-muted-foreground">
              {" "}
              · {firstName} · {formatRelativeTime(contribution.createdAt)}
            </span>
          </span>
          <div className="ml-auto flex h-8">
            {isAdmin && !isOwner && (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t("ban")}
                onClick={() => setShowBanDialog(true)}
              >
                <Ban />
              </Button>
            )}
            {(isAdmin || isOwner) && (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t("delete")}
                onClick={() => setShowDeleteDialog(true)}
              >
                <Trash2 />
              </Button>
            )}
          </div>
        </div>
        {contribution.description && (
          <p className="pl-[26px] pb-1 text-sm wrap-break-word text-muted-foreground">
            {contribution.description}
          </p>
        )}
        {dialogs}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 p-3 bg-card border border-border rounded-lg">
      <div className="relative w-full h-48 rounded-md overflow-hidden">
        <CldImage
          className="object-cover"
          src={contribution.cloudinary_url}
          alt="Parking spot photo"
          fill
        />
      </div>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {contribution.user?.image ? (
            <Image
              src={contribution.user.image}
              alt={firstName}
              width={24}
              height={24}
              className="rounded-full"
            />
          ) : (
            <div className="w-6 h-6 rounded-full bg-muted" />
          )}
          <span className="text-sm font-medium">{firstName}</span>
        </div>
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <FullnessRing
            fullness={contribution.fullness}
            size={14}
            strokeWidth={2.5}
          />
          {fullnessLabel} · {formatRelativeTime(contribution.createdAt)}
        </span>
      </div>
      {contribution.description && (
        <p className="text-sm wrap-break-word text-muted-foreground">
          {contribution.description}
        </p>
      )}
      <div className="flex gap-2">
        {isAdmin && !isOwner && (
          <div className="basis-1/5 grow">
            <Button
              className="w-full"
              variant="destructive"
              size="sm"
              onClick={() => setShowBanDialog(true)}
            >
              {t("ban")}
            </Button>
          </div>
        )}
        {(isAdmin || isOwner) && (
          <div className="basis-4/5 grow">
            <Button
              className="w-full"
              variant="destructive"
              size="sm"
              onClick={() => setShowDeleteDialog(true)}
            >
              {t("delete")}
            </Button>
          </div>
        )}
      </div>

      {dialogs}
    </div>
  );
}
