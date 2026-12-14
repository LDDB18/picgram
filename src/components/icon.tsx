import { Image } from "expo-image";

import { colors } from "@/theme/colors";

const icons = {
  "compass": require("../../assets/icons/compass.svg"),
  "compass-filled": require("../../assets/icons/compass-filled.svg"),
  "flame": require("../../assets/icons/flame.svg"),
  "mountain": require("../../assets/icons/mountain.svg"),
  "arrow-left": require("../../assets/icons/arrow-left.svg"),
  "at-sign": require("../../assets/icons/at-sign.svg"),
  "check": require("../../assets/icons/check.svg"),
  "chevron-right": require("../../assets/icons/chevron-right.svg"),
  "lock": require("../../assets/icons/lock.svg"),
  bookmark: require("../../assets/icons/bookmark.svg"),
  camera: require("../../assets/icons/camera.svg"),
  "check-check": require("../../assets/icons/check-check.svg"),
  image: require("../../assets/icons/image.svg"),
  "square-pen": require("../../assets/icons/square-pen.svg"),
  grid: require("../../assets/icons/grid.svg"),
  link: require("../../assets/icons/link.svg"),
  "map-pin": require("../../assets/icons/map-pin.svg"),
  pencil: require("../../assets/icons/pencil.svg"),
  "play-circle": require("../../assets/icons/play-circle.svg"),
  share: require("../../assets/icons/share.svg"),
  heart: require("../../assets/icons/heart.svg"),
  "heart-filled": require("../../assets/icons/heart-filled.svg"),
  home: require("../../assets/icons/home.svg"),
  "home-filled": require("../../assets/icons/home-filled.svg"),
  "message-circle": require("../../assets/icons/message-circle.svg"),
  messages: require("../../assets/icons/messages.svg"),
  "messages-filled": require("../../assets/icons/messages-filled.svg"),
  "more-vertical": require("../../assets/icons/more-vertical.svg"),
  play: require("../../assets/icons/play.svg"),
  plus: require("../../assets/icons/plus.svg"),
  search: require("../../assets/icons/search.svg"),
  "search-bold": require("../../assets/icons/search-bold.svg"),
  send: require("../../assets/icons/send.svg"),
  user: require("../../assets/icons/user.svg"),
  "user-filled": require("../../assets/icons/user-filled.svg"),
  "doodle-heart": require("../../assets/icons/doodle-heart.svg"),
  download: require("../../assets/icons/download.svg"),
  "map-pin-filled": require("../../assets/icons/map-pin-filled.svg"),
  music: require("../../assets/icons/music.svg"),
  sparkles: require("../../assets/icons/sparkles.svg"),
  sticker: require("../../assets/icons/sticker.svg"),
  x: require("../../assets/icons/x.svg"),
  volume: require("../../assets/icons/volume.svg"),
  "volume-x": require("../../assets/icons/volume-x.svg"),
  settings: require("../../assets/icons/settings.svg"),
  "log-out": require("../../assets/icons/log-out.svg"),
  trash: require("../../assets/icons/trash.svg"),
  shield: require("../../assets/icons/shield.svg"),
  "file-text": require("../../assets/icons/file-text.svg"),
} as const;

export type IconName = keyof typeof icons;

type IconProps = {
  name: IconName;
  size?: number;
  color?: string;
};

export function Icon({ name, size = 24, color = colors.text }: IconProps) {
  return (
    <Image
      source={icons[name]}
      tintColor={color}
      style={{ width: size, height: size }}
      contentFit="contain"
    />
  );
}
