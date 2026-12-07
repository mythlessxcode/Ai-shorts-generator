export const socialPlatforms = [
  "youtube_shorts",
  "tiktok",
  "instagram_reels",
] as const;

export type SocialPlatform = (typeof socialPlatforms)[number];

export const platformLabels: Record<SocialPlatform, string> = {
  youtube_shorts: "YouTube Shorts",
  tiktok: "TikTok",
  instagram_reels: "Instagram Reels",
};

export function isSocialPlatform(value: string): value is SocialPlatform {
  return socialPlatforms.includes(value as SocialPlatform);
}
