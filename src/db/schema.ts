import { relations } from "drizzle-orm";
import type { CaptionStyle, WordTimestamp } from "@/lib/media-types";
import {
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  clerkId: varchar("clerk_id", { length: 255 }).notNull().unique(),
  email: varchar("email", { length: 255 }).notNull(),
  name: text("name"),
  credits: integer("credits").notNull().default(5),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const videos = pgTable(
  "videos",
  {
    id: serial("id").primaryKey(),
    userId: varchar("user_id", { length: 255 })
      .notNull()
      .references(() => users.clerkId, { onDelete: "cascade" }),
    title: text("title"),
    originalVideoUrl: text("original_video_url").notNull(),
    storageKey: text("storage_key"),
    audioUrl: text("audio_url"),
    duration: integer("duration"),
    status: varchar("status", { length: 50 }).notNull().default("uploaded"),
    error: text("error"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("videos_user_id_idx").on(table.userId)],
);

export const clips = pgTable(
  "clips",
  {
    id: serial("id").primaryKey(),
    videoId: integer("video_id")
      .notNull()
      .references(() => videos.id, { onDelete: "cascade" }),
    title: text("title"),
    description: text("description"),
    hashtags: text("hashtags"),
    startTime: integer("start_time").notNull(),
    endTime: integer("end_time").notNull(),
    transcriptJson: jsonb("transcript_json").$type<WordTimestamp[]>(),
    captionStyle: jsonb("caption_style").$type<CaptionStyle>(),
    renderedVideoUrl: text("rendered_video_url"),
    renderedStorageKey: text("rendered_storage_key"),
    status: varchar("status", { length: 50 }).notNull().default("pending"),
    error: text("error"),
    scheduledAt: timestamp("scheduled_at"),
    socialPostId: text("social_post_id"),
    platforms: jsonb("platforms").$type<string[]>(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("clips_video_id_idx").on(table.videoId)],
);

export const socialAccounts = pgTable(
  "social_accounts",
  {
    id: serial("id").primaryKey(),
    userId: varchar("user_id", { length: 255 })
      .notNull()
      .references(() => users.clerkId, { onDelete: "cascade" }),
    platform: varchar("platform", { length: 50 }).notNull(),
    externalId: text("external_id"),
    displayName: text("display_name"),
    connectedAt: timestamp("connected_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("social_accounts_user_platform_idx").on(
      table.userId,
      table.platform,
    ),
  ],
);

export const usersRelations = relations(users, ({ many }) => ({
  videos: many(videos),
  socialAccounts: many(socialAccounts),
}));

export const videosRelations = relations(videos, ({ one, many }) => ({
  user: one(users, {
    fields: [videos.userId],
    references: [users.clerkId],
  }),
  clips: many(clips),
}));

export const clipsRelations = relations(clips, ({ one }) => ({
  video: one(videos, {
    fields: [clips.videoId],
    references: [videos.id],
  }),
}));

export const socialAccountsRelations = relations(socialAccounts, ({ one }) => ({
  user: one(users, {
    fields: [socialAccounts.userId],
    references: [users.clerkId],
  }),
}));

export type { CaptionStyle, WordTimestamp };

export type User = typeof users.$inferSelect;
export type Video = typeof videos.$inferSelect;
export type Clip = typeof clips.$inferSelect;
export type SocialAccount = typeof socialAccounts.$inferSelect;
