import type { ComponentPropsWithoutRef } from "react";
import { ArtMiniMarketScene } from "@/components/goods-placeholder-art-set-b";
import {
  CARD_ICON_ART_SIZE_CLASS,
  CARD_ICON_TILE_BORDER_CLASS,
} from "@/lib/card-icon";

/** Production placeholder: #29 mini market scene + mint glow (preview B). */
export const NO_PICTURE_ART_ID = "mini-market-scene" as const;
export const NO_PICTURE_PLACEHOLDER_STYLE = "mint-glow" as const;

/** Inner art size vs tile. Same ratio as every other 48px card icon. */
export const PLACEHOLDER_ART_SIZE_CLASS = CARD_ICON_ART_SIZE_CLASS;

type Props = ComponentPropsWithoutRef<"div">;

export function NoPicturePlaceholder({ className = "", ...props }: Props) {
  return (
    <div
      data-card-icon=""
      className={`card-icon-tile relative flex items-center justify-center overflow-hidden border ${CARD_ICON_TILE_BORDER_CLASS} bg-zinc-950 ${className}`}
      {...props}
    >
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(52,211,153,0.22),transparent_68%)]"
        aria-hidden
      />
      <div
        className={`card-icon-art relative flex ${PLACEHOLDER_ART_SIZE_CLASS} items-center justify-center text-accent`}
      >
        <ArtMiniMarketScene className="h-full w-full" />
      </div>
    </div>
  );
}
