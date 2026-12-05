// Placeholder data until the Convex `users` / `posts.byAuthor` queries replace it.
import type { ImageSource } from "expo-image";

export type Highlight = { id: string; title: string; cover: ImageSource };

export type GridPost = {
  id: string;
  thumbnail: ImageSource;
  kind: "image" | "video";
  durationMs?: number;
};

export type Profile = {
  name: string;
  username: string;
  avatar: ImageSource;
  cover: ImageSource;
  bio: string[];
  location: string;
  website: string;
  postCount: number;
  followerCount: number;
  followingCount: number;
  highlights: Highlight[];
  posts: GridPost[];
  saved: GridPost[];
};

const grid = {
  santorini: require("../../assets/mock/grid-santorini.jpg"),
  alpineLake: require("../../assets/mock/grid-alpine-lake.jpg"),
  coastTraveler: require("../../assets/mock/grid-coast-traveler.jpg"),
  waterfall: require("../../assets/mock/grid-waterfall.jpg"),
  balloons: require("../../assets/mock/grid-balloons.jpg"),
  flowerStreet: require("../../assets/mock/grid-flower-street.jpg"),
  cliffs: require("../../assets/mock/grid-cliffs.jpg"),
  peak: require("../../assets/mock/grid-peak.jpg"),
  forestRoad: require("../../assets/mock/grid-forest-road.jpg"),
};

export const myProfile: Profile = {
  name: "Benjamin Duquesnoy",
  username: "benjamin_d",
  avatar: require("../../assets/mock/profile-avatar.jpg"),
  cover: require("../../assets/mock/profile-cover.jpg"),
  bio: ["Travel  •  Photography  •  Hiking 🌍", "Exploring the world, one adventure at a time."],
  location: "Berlin, Germany",
  website: "picgram.com/benjamin_d",
  postCount: 124,
  followerCount: 1800,
  followingCount: 342,
  highlights: [
    { id: "h1", title: "Travel", cover: require("../../assets/mock/highlight-travel.jpg") },
    { id: "h2", title: "Hiking", cover: require("../../assets/mock/highlight-hiking.jpg") },
    { id: "h3", title: "Cities", cover: require("../../assets/mock/highlight-cities.jpg") },
    { id: "h4", title: "Nature", cover: require("../../assets/mock/highlight-nature.jpg") },
    { id: "h5", title: "Food", cover: require("../../assets/mock/highlight-food.jpg") },
  ],
  posts: [
    { id: "g1", thumbnail: grid.santorini, kind: "image" },
    { id: "g2", thumbnail: grid.alpineLake, kind: "image" },
    { id: "g3", thumbnail: grid.coastTraveler, kind: "video", durationMs: 28_000 },
    { id: "g4", thumbnail: grid.waterfall, kind: "video", durationMs: 15_000 },
    { id: "g5", thumbnail: grid.balloons, kind: "image" },
    { id: "g6", thumbnail: grid.flowerStreet, kind: "image" },
    { id: "g7", thumbnail: grid.cliffs, kind: "image" },
    { id: "g8", thumbnail: grid.peak, kind: "image" },
    { id: "g9", thumbnail: grid.forestRoad, kind: "image" },
  ],
  saved: [],
};

export type ProfileDraft = {
  avatar: ImageSource;
  name: string;
  username: string;
  bio: string;
  website: string;
  location: string;
  isPrivate: boolean;
};

export const BIO_MAX_LENGTH = 160;

// The edit-profile design shows different sample values from the profile design;
// both will read the same Convex user document once it exists.
export const myProfileDraft: ProfileDraft = {
  avatar: require("../../assets/mock/grid-coast-traveler.jpg"),
  name: "Benjamin Duquesnoy",
  username: "bduquesnoy",
  bio: "Backend engineer, travel lover and\nphotography enthusiast. 🌍 📷\nExploring new places and capturing\nbeautiful moments.",
  website: "https://bduquesnoy.dev",
  location: "Berlin, Germany",
  isPrivate: false,
};

const USERNAME_PATTERN = /^[a-z0-9._]{3,30}$/;

export function isValidUsername(username: string): boolean {
  return USERNAME_PATTERN.test(username);
}
