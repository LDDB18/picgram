// Placeholder data until the Convex feed (M2/M3) replaces it.
import type { ImageSource } from "expo-image";

export type Story = {
  id: string;
  username: string;
  avatar: ImageSource;
  isMine?: boolean;
  seen?: boolean;
};

export type Media = {
  id: string;
  kind: "image" | "video";
  source: ImageSource;
  durationMs?: number;
};

export type Comment = { id: string; username: string; text: string };

export type Post = {
  id: string;
  author: { username: string; avatar: ImageSource };
  createdAt: number;
  media: Media[];
  caption: string;
  likeCount: number;
  likedByMe: boolean;
  commentCount: number;
  previewComments: Comment[];
};

const avatars = {
  me: require("../../assets/mock/avatar-me.jpg"),
  marie: require("../../assets/mock/avatar-marie.jpg"),
  alex: require("../../assets/mock/avatar-alex.jpg"),
  alexStory: require("../../assets/mock/story-alex.jpg"),
  lina: require("../../assets/mock/avatar-lina.jpg"),
  travel: require("../../assets/mock/story-travel.jpg"),
};

const photos = {
  santorini: require("../../assets/mock/post-santorini.jpg"),
  mountains: require("../../assets/mock/post-mountains.jpg"),
  coast: require("../../assets/images/auth-demo-img.png"),
};

const HOUR = 60 * 60 * 1000;

export const stories: Story[] = [
  { id: "me", username: "Your story", avatar: avatars.me, isMine: true, seen: true },
  { id: "marie", username: "marie_voyage", avatar: avatars.marie },
  { id: "alex", username: "alex_trips", avatar: avatars.alexStory },
  { id: "lina", username: "lina_photo", avatar: avatars.lina },
  { id: "travel", username: "travel_crew", avatar: avatars.travel },
];

export const posts: Post[] = [
  {
    id: "p1",
    author: { username: "marie_voyage", avatar: avatars.marie },
    createdAt: Date.now() - 2 * HOUR,
    media: [
      { id: "m1", kind: "video", source: photos.santorini, durationMs: 15_000 },
      { id: "m2", kind: "image", source: photos.coast },
      { id: "m3", kind: "image", source: photos.mountains },
    ],
    caption: "Golden hour in Santorini 🇬🇷",
    likeCount: 1200,
    likedByMe: true,
    commentCount: 142,
    previewComments: [
      { id: "c1", username: "alex_trips", text: "Incredible ! 😍" },
      { id: "c2", username: "lina_photo", text: "Wow! 👏" },
    ],
  },
  {
    id: "p2",
    author: { username: "alex_trips", avatar: avatars.alex },
    createdAt: Date.now() - 4 * HOUR,
    media: [{ id: "m4", kind: "image", source: photos.mountains }],
    caption: "Lake days in the Rockies 🏔️",
    likeCount: 864,
    likedByMe: false,
    commentCount: 18,
    previewComments: [{ id: "c3", username: "marie_voyage", text: "Take me there!" }],
  },
];
