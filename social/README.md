# Pliny social posts

Turns a saved story's one-minute hook into an Instagram Reel, and files it with Buffer as a draft.
Nothing here writes a story or calls a voice: it only uses audio that already exists.

How one post is made (`node scripts/post.mjs`):

1. Asks the `social` edge function which story is next. It answers with the story's title, its hook's
   script and recording, and two links to upload files to.
2. `scripts/align.py` times every word of the script against the recording (whisper, free, runs here).
3. `scripts/render.mjs` renders the Reel (MP4) and its cover (JPG) with Remotion, from `src/`.
4. Uploads both, then tells the edge function, which writes the caption and files a Buffer draft.

Settings, as environment variables:

- `SOCIAL_TOKEN` (required): the password the edge function expects.
- `OPEN`: `cold` (default; the voice and words start on frame 0) or `classic` (title over the sting first).
- `SPEED`: `1` (default) or for example `1.1`. The voice keeps its pitch.
- `CHROME_PATH`: a Chrome to render with. Without it Remotion downloads its own.

The look follows the "Social video" page of the Pliny design canvas. Remotion is free for individuals
and teams of up to three people; a larger team needs its company licence.
