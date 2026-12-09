import type { ImageSourcePropType } from "react-native";
import { EVENT_ID } from "../../constants/theme";
import { endpoint, getData, request } from "./client";
import { ApiError, couldntLoad, serverMessage } from "./errors";
import {
  extractList,
  isRecord,
  mapRecords,
  matchOption,
  pick,
  text,
  type RawRecord,
} from "./parse";

export const TIERS = [
  "Platinum",
  "Gold",
  "Silver",
  "Bronze",
  "Exhibitor",
] as const;

export type SponsorTier = (typeof TIERS)[number];

export type BrandDto = {
  id: string;
  name: string;
  tier: SponsorTier;
  logo?: ImageSourcePropType;
};

const LIST_KEYS = ["data", "brands", "sponsors", "results"];

const TIER_KEYS = [
  "package_type",
  "sponsorship_level",
  "sponsor_level",
  "sponsorship_type",
  "sponsor_type",
  "tier",
  "category",
];

function mapBrand(raw: RawRecord, index: number): BrandDto | null {
  const name = text(raw.name);
  if (!name) return null;

  const id = pick(raw, ["brand_id", "id", "uid"]) || name;
  const logo = text(raw.logo);

  return {
    id: `${id}-${index}`,
    name,
    tier: matchOption(TIERS, pick(raw, TIER_KEYS)) ?? "Exhibitor",
    logo: logo ? { uri: logo } : undefined,
  };
}

/** Handles flat lists, nested wrappers and { platinum: [], gold: [] }. */
function extractBrands(body: unknown): unknown[] {
  const direct = extractList(body, LIST_KEYS);
  if (direct) return direct;
  if (!isRecord(body)) return [];

  for (const key of LIST_KEYS) {
    const nested = isRecord(body[key]) ? extractBrands(body[key]) : [];
    if (nested.length > 0) return nested;
  }

  return TIERS.flatMap((tier) => {
    const items = body[tier.toLowerCase()];
    return Array.isArray(items)
      ? items.map((i) => (isRecord(i) ? { ...i, sponsorship_level: tier } : i))
      : [];
  });
}

export const getBrands = (
  eventId: string | number = EVENT_ID,
  type?: string,
  /** Not sent to the server yet (same as before this refactor). */
  _tier?: SponsorTier,
  token?: string,
): Promise<BrandDto[]> =>
  request(couldntLoad("sponsors"), async () => {
    const path = endpoint("brands", eventId, ...(type ? [type] : []));
    const data = await getData(path, token);

    if (isRecord(data) && data.success === false) {
      throw new ApiError(serverMessage(data) || "Unable to load sponsors.");
    }
    return mapRecords(extractBrands(data), mapBrand);
  });
