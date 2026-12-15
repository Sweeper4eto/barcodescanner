"use client";

import {
  HubTemperatureIcon,
  TemperatureDisplayIcon,
  TemperatureFreezerIcon,
  TemperatureFridgeIcon,
} from "@/components/home-hub-icons";
import type { TemperaturePointKindId } from "@/lib/temperature";

type Props = {
  kind: TemperaturePointKindId | string | null | undefined;
  className?: string;
};

/** Icon for a temperature point type (display / fridge / freezer). */
export function TemperatureKindIcon({ kind, className }: Props) {
  if (kind === "chilled_display") {
    return <TemperatureDisplayIcon className={className} />;
  }
  if (kind === "freezer") {
    return <TemperatureFreezerIcon className={className} />;
  }
  if (kind === "fridge") {
    return <TemperatureFridgeIcon className={className} />;
  }
  return <HubTemperatureIcon className={className} />;
}
