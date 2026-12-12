# Cutline

Turn a long video into a captioned 9:16 short and put it on the calendar.

The app uses Clerk for authentication (`NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY`) and runs locally with Docker Postgres, disk storage, Gemini/OpenAI or local fallback processing, and a local schedule record. Add the remaining keys in `.env.local` when you want the hosted services.

## Run

```bash
docker start ai-shorts-pg
cp .env.example .env.local
npm install
npm run db:push
npm run dev
```

Open http://localhost:3000 and sign in with Clerk. Each new user starts with 5 credits.

`FFMPEG_PATH` and `FFPROBE_PATH` should point at ffmpeg and ffprobe, and `CAPTION_FONT_DIR` can override the caption font directory (defaults to `/usr/share/fonts/truetype`). Rendering burns ASS captions into a 1080×1920 MP4.

## What each key turns on

| Variable | When it is set |
| --- | --- |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` | Required for Clerk authentication (`proxy.ts` and sign-in/sign-up) |
| `ARCJET_KEY` | Arcjet shield, bot detection, and the token bucket replace the in-process limiter |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_S3_BUCKET_NAME`, `AWS_REGION` | Browser uploads go to S3 via presigned PUT; processing pulls sources from S3 and publishes rendered shorts back to S3 (optional `AWS_S3_PUBLIC_URL` overrides the public base URL) |
| `OPENAI_API_KEY` | Whisper word timestamps, and highlight selection when Gemini is unset |
| `GEMINI_API_KEY` | Gemini selects the clips, and transcribes audio when OpenAI is unset |
| `ZERNIO_API_KEY` | `POST https://api.zernio.com/v1/posts/schedule` instead of a local post id |

A relative or localhost media URL is not sent to Zernio. Scheduling against the real API requires the rendered file on S3 with public-read access (e.g., on `renders/*` or behind `AWS_S3_PUBLIC_URL`) and bucket CORS allowing browser `PUT` uploads.

## Checks

```bash
npm test
npm run typecheck
```
