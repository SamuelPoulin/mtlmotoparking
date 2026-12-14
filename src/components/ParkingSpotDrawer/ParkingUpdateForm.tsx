"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera, X } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import posthog from "posthog-js";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { FullnessPicker } from "@/src/components/ParkingSpotDrawer/FullnessPicker";
import { Button } from "@/src/components/ui/button";
import { Spinner } from "@/src/components/ui/spinner";
import { Textarea } from "@/src/components/ui/textarea";
import { LATEST_FULLNESS_QUERY_KEY } from "@/src/lib/hooks/useLatestFullness";
import { cn } from "@/src/lib/utils";
import { useStore } from "@/src/lib/zustand/store";

type CloudinarySignature = {
  signature: string;
  timestamp: number;
  apiKey: string;
  cloudName: string;
  uploadPreset: string;
  folder: string;
  context: string;
};

type Props = {
  parkingId: number;
};

export function ParkingUpdateForm({ parkingId }: Props) {
  const t = useTranslations("MapPage.community");
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fullness, setFullness] = useState<number | null>(null);
  const [description, setDescription] = useState("");
  const { setShowContributeView } = useStore();

  const DESCRIPTION_MAX_LENGTH = 280;

  const { data: canContributeData, isLoading: isCheckingContribution } =
    useQuery<{
      canContribute: boolean;
      canAddPhoto: boolean;
      reason: string | null;
    }>({
      queryKey: ["can-contribute", parkingId],
      queryFn: async () => {
        const res = await fetch(
          `/api/contributions/check?location_id=${parkingId}`,
        );
        if (!res.ok)
          return { canContribute: false, canAddPhoto: false, reason: "error" };
        return res.json();
      },
    });

  const canContribute = canContributeData?.canContribute ?? true;
  const canAddPhoto = canContributeData?.canAddPhoto ?? true;

  const { data: cloudinaryParams } = useQuery<CloudinarySignature>({
    queryKey: ["cloudinary-signature"],
    queryFn: async () => {
      const res = await fetch("/api/sign-cloudinary-params", {
        method: "POST",
      });
      if (!res.ok) throw new Error("Failed to get signature");
      return res.json();
    },
    staleTime: 5 * 60 * 1000,
    gcTime: 5 * 60 * 1000,
  });

  const uploadToCloudinary = useMutation({
    mutationFn: async (file: File) => {
      if (!cloudinaryParams) throw new Error("No signature available");

      const formData = new FormData();
      formData.append("file", file);
      formData.append("api_key", cloudinaryParams.apiKey);
      formData.append("timestamp", String(cloudinaryParams.timestamp));
      formData.append("signature", cloudinaryParams.signature);
      formData.append("upload_preset", cloudinaryParams.uploadPreset);
      formData.append("folder", cloudinaryParams.folder);
      formData.append("context", cloudinaryParams.context);

      const res = await fetch(
        `https://api.cloudinary.com/v1_1/${cloudinaryParams.cloudName}/image/upload`,
        {
          method: "POST",
          body: formData,
        },
      );

      if (!res.ok) throw new Error("Upload failed");
      return res.json();
    },
  });

  const submitContribution = useMutation({
    mutationFn: async (data: {
      cloudinary_public_id: string | null;
      cloudinary_url: string | null;
      fullness: number;
      description: string;
    }) => {
      const res = await fetch("/api/contributions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          location_id: parkingId,
          cloudinary_public_id: data.cloudinary_public_id,
          cloudinary_url: data.cloudinary_url,
          fullness: data.fullness,
          description: data.description || null,
        }),
      });

      if (!res.ok) {
        const { error } = await res.json();
        if (error === "photo_limit") throw new Error(t("photoLimitReached"));
        if (error === "spot_limit") throw new Error(t("spotLimitReached"));
        if (error === "off_season") throw new Error(t("offSeason.closed"));
        throw new Error(t("submitError"));
      }

      return res.json();
    },
    onSuccess: (_, data) => {
      queryClient.invalidateQueries({
        queryKey: ["contributions", parkingId],
      });
      queryClient.invalidateQueries({ queryKey: LATEST_FULLNESS_QUERY_KEY });
      queryClient.invalidateQueries({
        queryKey: ["can-contribute", parkingId],
      });
      queryClient.invalidateQueries({
        queryKey: ["user-settings"],
      });
      posthog.capture("contribution_submitted", {
        parking_id: parkingId,
        fullness: data.fullness,
        has_photo: data.cloudinary_public_id !== null,
      });
      toast.success(t("contributeSuccess"));
      setShowContributeView(false);
    },
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
    }
  };

  const handleRemovePhoto = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSubmit = async () => {
    if (fullness === null || !canContribute) return;

    const uploadResult = selectedFile
      ? await uploadToCloudinary.mutateAsync(selectedFile)
      : null;

    await submitContribution.mutateAsync({
      cloudinary_public_id: uploadResult?.public_id ?? null,
      cloudinary_url: uploadResult?.secure_url ?? null,
      fullness,
      description,
    });
  };

  const isSubmitting =
    uploadToCloudinary.isPending || submitContribution.isPending;

  return (
    <div className="flex flex-col gap-4">
      {!isCheckingContribution &&
        canContributeData?.reason === "spot_limit" && (
          <p className="text-sm text-destructive">{t("spotLimitReached")}</p>
        )}

      <div className="flex flex-col gap-3 pt-2">
        <span className="text-sm font-medium">{t("howFull")}</span>
        <FullnessPicker
          value={fullness}
          onChangeAction={setFullness}
          disabled={!canContribute}
        />
      </div>

      <div className="flex flex-col gap-2">
        <div
          className={cn(
            "relative border-2 border-dashed border-muted-foreground/30 rounded-xl h-28 bg-muted/30 transition-colors overflow-hidden",
            canAddPhoto ? "cursor-pointer hover:bg-muted/50" : "opacity-50",
          )}
          onClick={() => canAddPhoto && fileInputRef.current?.click()}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileChange}
          />
          {previewUrl ? (
            <div className="relative w-full h-full">
              <Image
                src={previewUrl}
                alt="Uploaded photo"
                fill
                className="object-cover"
                unoptimized
              />
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleRemovePhoto();
                }}
                className="absolute top-2 right-2 p-1 bg-background/80 rounded-full hover:bg-background"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground h-full">
              <Camera className="h-6 w-6" />
              <span className="text-sm">{t("tapToUpload")}</span>
            </div>
          )}
        </div>
        {!isCheckingContribution && !canAddPhoto && canContribute && (
          <p className="text-xs text-muted-foreground">
            {t("photoLimitReached")}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <label className="text-sm font-medium">
            {t("descriptionTextbox.label")}
          </label>
          <span className="text-xs text-muted-foreground">
            {description.length}/{DESCRIPTION_MAX_LENGTH}
          </span>
        </div>
        <Textarea
          placeholder={t("descriptionTextbox.placeholder")}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={DESCRIPTION_MAX_LENGTH}
          rows={3}
          className="resize-none"
        />
      </div>

      {submitContribution.isError && (
        <p className="text-sm text-destructive">
          {submitContribution.error?.message || t("submitError")}
        </p>
      )}

      <Button
        className="flex flex-1 mt-3 p-4 text-md font-semibold"
        disabled={
          isSubmitting ||
          fullness === null ||
          !canContribute ||
          isCheckingContribution
        }
        onClick={handleSubmit}
      >
        {isSubmitting && <Spinner className="size-4" />}
        {isSubmitting ? t("submitting") : t("submit")}
      </Button>
    </div>
  );
}
