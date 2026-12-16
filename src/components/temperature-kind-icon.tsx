"use client";

import {
  HubTemperatureIcon,
  TemperatureDisplayIcon,
  TemperatureFreezerIcon,
  TemperatureFridgeIcon,
  TemperatureHotDisplayIcon,
  TemperatureOtherIcon,
} from "@/components/home-hub-icons";
import type { TemperaturePointKindId } from "@/lib/temperature";

type Props = {
  kind: TemperaturePointKindId | string | null | undefined;
  className?: string;
};

/** Icon for a temperature point type. */
export function TemperatureKindIcon({ kind, className }: Props) {
  if (kind === "chilled_display") {
    return <TemperatureDisplayIcon className={className} />;
  }
  if (kind === "hot_display") {
    // Same red as remove / danger (--danger #ef4444). ! needed: .home-hub-glyph forces primary.
    return (
      <TemperatureHotDisplayIcon
        className={
          className ? `${className} !text-danger` : "!text-danger"
        }
      />
    );
  }
  if (kind === "freezer") {
    return <TemperatureFreezerIcon className={className} />;
  }
  if (kind === "fridge") {
    return <TemperatureFridgeIcon className={className} />;
  }
  if (kind === "other") {
    return <TemperatureOtherIcon className={className} />;
  }
  return <HubTemperatureIcon className={className} />;
}
