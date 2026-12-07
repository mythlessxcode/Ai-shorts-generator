# Cutline

Turn a long video into a captioned 9:16 short and put it on the calendar.

The app runs locally without Clerk, Neon, S3, OpenAI, Arcjet, or Zernio keys. Add those keys in `.env.local` when you want the hosted services. Until then it uses a dev session cookie, Docker Postgres, disk storage, a local transcript, and a local schedule record.

## Run

```bash
docker start ai-shorts-pg
cp .env.example .env.local
npm install
npm run db:push
npm run dev
```

Open http://localhost:3000 and sign in with any email. That creates a local user with 5 credits.

`FFMPEG_PATH` and `FFPROBE_PATH` should point at ffmpeg and ffprobe. Rendering burns ASS captions into a 1080×1920 MP4.

## What each key turns on

| Variable | When it is set |
| --- | --- |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` | Clerk replaces the dev session |
| `ARCJET_KEY` | Arcjet shield, bot detection, and the token bucket replace the in-process limiter |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_S3_BUCKET_NAME`, `AWS_REGION` | Uploads go to S3 with a presigned PUT |
| `OPENAI_API_KEY` | Whisper word timestamps, and highlight selection when Gemini is unset |
| `GEMINI_API_KEY` | Gemini selects the clips |
| `ZERNIO_API_KEY` | `POST https://api.zernio.com/v1/posts/schedule` instead of a local post id |

A relative media URL is not sent to Zernio. Scheduling against the real API requires the rendered file on S3.

## Checks

```bash
npm test
npm run typecheck
```
