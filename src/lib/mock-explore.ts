// Placeholder data until the Convex `posts.explore` query replaces it.
import type { ImageSource } from "expo-image";

import type { IconName } from "@/components/icon";

export type ExploreCategory = "for-you" | "trending" | "travel" | "photography";

export const exploreCategories: { key: ExploreCategory; label: string; icon: IconName }[] = [
  { key: "for-you", label: "For you", icon: "compass" },
  { key: "trending", label: "Trending", icon: "flame" },
  { key: "travel", label: "Travel", icon: "mountain" },
  { key: "photography", label: "Photography", icon: "camera" },
];

export type ExploreItem = {
  id: string;
  thumbnail: ImageSource;
  author: string;
  place: string;
  categories: ExploreCategory[];
  kind: "image" | "video";
  durationMs?: number;
  /** Where the duration pill sits; the design varies it per tile. */
  badgeCorner?: "top" | "bottom";
};

export const exploreItems: ExploreItem[] = [
  { id: "e1", thumbnail: require("../../assets/mock/explore-positano.jpg"), author: "marie_voyage", place: "Positano, Italy", categories: ["trending", "travel"], kind: "image" },
  { id: "e2", thumbnail: require("../../assets/mock/explore-alpine-lake.jpg"), author: "alex_trips", place: "Banff, Canada", categories: ["travel", "photography"], kind: "video", durationMs: 42_000 },
  { id: "e3", thumbnail: require("../../assets/mock/explore-balloons.jpg"), author: "travel_crew", place: "Cappadocia, Turkey", categories: ["trending", "travel"], kind: "image" },
  { id: "e4", thumbnail: require("../../assets/mock/explore-volcano.jpg"), author: "lina_photo", place: "Mount Bromo, Indonesia", categories: ["photography"], kind: "image" },
  { id: "e5", thumbnail: require("../../assets/mock/explore-flower-street.jpg"), author: "marie_voyage", place: "Mykonos, Greece", categories: ["travel"], kind: "image" },
  { id: "e6", thumbnail: require("../../assets/mock/explore-surfer.jpg"), author: "wave_hunter", place: "Bali, Indonesia", categories: ["trending"], kind: "video", durationMs: 75_000, badgeCorner: "bottom" },
  { id: "e7", thumbnail: require("../../assets/mock/explore-aurora.jpg"), author: "lina_photo", place: "Tromsø, Norway", categories: ["trending", "photography"], kind: "video", durationMs: 28_000 },
  { id: "e8", thumbnail: require("../../assets/mock/explore-pier.jpg"), author: "alex_trips", place: "Lake Wakatipu, New Zealand", categories: ["photography"], kind: "image" },
  { id: "e9", thumbnail: require("../../assets/mock/explore-hiker.jpg"), author: "travel_crew", place: "Dolomites, Italy", categories: ["travel"], kind: "image" },
  { id: "e10", thumbnail: require("../../assets/mock/explore-pagoda.jpg"), author: "lina_photo", place: "Fujiyoshida, Japan", categories: ["travel", "photography"], kind: "image" },
  { id: "e11", thumbnail: require("../../assets/mock/explore-cove.jpg"), author: "marie_voyage", place: "Algarve, Portugal", categories: ["trending", "travel"], kind: "image" },
  { id: "e12", thumbnail: require("../../assets/mock/explore-florence.jpg"), author: "alex_trips", place: "Florence, Italy", categories: ["photography", "travel"], kind: "image" },
];

export function filterExplore(category: ExploreCategory, query: string): ExploreItem[] {
  const q = query.trim().toLowerCase();
  return exploreItems.filter(
    (item) =>
      (category === "for-you" || item.categories.includes(category)) &&
      (!q || item.author.includes(q) || item.place.toLowerCase().includes(q)),
  );
}
