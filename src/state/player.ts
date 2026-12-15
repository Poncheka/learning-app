// The lesson player. One lesson plays at a time, as a queue of chapters.
//
// The queue is the phone's own audio queue (an expo-audio playlist), not a timer in this
// code. That matters for the lock screen: moving from one chapter to the next is done by
// iOS itself, so it keeps working while the screen is off.
//
// A short sting of music sits in the queue between the opening and the chapter after it.
// The two are recorded separately and the voice can shift a little between them, so the
// sting gives the ear a clean break, the way a podcast's intro music does.
//
// The server is asked to make the next chapter as soon as the current one begins, and the
// chapter joins the queue once it is finished. That head start is what lets the next chapter
// begin the instant this one ends. An abandoned lesson costs what was heard plus one chapter.
import { Asset } from 'expo-asset';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAudioPlaylist, setAudioModeAsync, setIsAudioActiveAsync, type AudioPlaylist, type AudioPlaylistStatus } from 'expo-audio';
import { create } from 'zustand';

import { useTopics } from '@/state/topics';
import { MOCK, chapterAudioUrl, getLesson, prewarmChapter, reportHeard, startLesson, type Lesson, type LessonSummary, type Topic } from '@/lib/api';

const STING = require('../../assets/audio/sting.mp3') as number;
// The sting as a file on the phone, with its .mp3 ending, for adding to a queue that is already running.
// The bundled sting's plain address has no file ending once the app is updated over the air, and the
// phone will not play a file it cannot name the kind of.
const stingFile = Asset.fromModule(STING);
stingFile.downloadAsync().catch(() => {});
const stingUri = () => stingFile.localUri ?? stingFile.uri;

export const RATES = [0.8, 0.9, 1, 1.1, 1.25] as const;

// A narrator who reads a little fast is played a little slower, with the pitch kept. The listener's
// own speed is applied on top of this, so 1x means that narrator's natural, unhurried pace.
const PACE: Record<string, number> = { ella: 0.97 };
const paceOf = (lesson: Lesson | null | undefined): number => PACE[lesson?.segments.find((s) => s.voice)?.voice ?? ''] ?? 1;

type Phase = 'idle' | 'starting' | 'playing' | 'finished' | 'error';

type PlayerState = {
  phase: Phase;
  topic: Topic | null;
  minutes: number;
  lesson: Lesson | null;
  /** The chapter being heard, counting from zero. */
  index: number;
  /** How many chapters are in the queue so far. */
  queued: number;
  /**
   * Which chapters are fully made and saved, by chapter number counting from zero. Only
   * these can be jumped to, skipped forward in or dragged into. Anything else would land
   * the listener on audio that does not exist yet.
   */
  made: boolean[];
  playing: boolean;
  buffering: boolean;
  /** True while the sting is playing, between the opening and the chapter after it. */
  interlude: boolean;
  /** Seconds into the current chapter, and its length once the phone knows it. */
  time: number;
  duration: number;
  /** Real lengths of chapters already heard, so the progress bar firms up as the lesson goes. */
  durations: Record<number, number>;
  rate: number;
  error: string | null;
  begin: (topic: Topic, minutes: number) => Promise<void>;
  /** Plays a lesson from the Library again. Chapters already made are free to replay. */
  resume: (summary: LessonSummary, fromStart?: boolean) => Promise<void>;
  toggle: () => void;
  seekBy: (seconds: number) => void;
  jumpTo: (index: number) => void;
  /** Moves to a point in the whole lesson, in seconds. Only audio that has been made can be reached. */
  scrubTo: (seconds: number) => void;
  cycleRate: () => void;
  /** Ends the lesson early: the audio stops and the Finished screen takes over. */
  finish: () => void;
  stop: () => void;
};

let playlist: AudioPlaylist | null = null;
let subscriptions: { remove: () => void }[] = [];
let mockClock: ReturnType<typeof setInterval> | null = null;
// Each lesson gets a number. Late answers from an abandoned lesson are ignored by checking it.
let run = 0;
// Where to land inside a chapter once the queue has moved to it, after a scrub across chapters.
let pendingSeek: number | null = null;
// Whether the listener means for sound to be playing, and whether the phone ran out of
// audio while they did. Together they let playback pick itself up after a stall.
// Checks every few seconds whether the chapters around the listener have finished being made.
let watch: ReturnType<typeof setInterval> | null = null;
// Whether the closing sting has been put at the end of the queue yet.
let endQueued = false;
// Whether queueing the closing sting has been attempted for this lesson, worked or not.
let endTried = false;
let wantPlaying = false;
let stalled = false;
// Where inside the first chapter played to begin, when a story is picked up where it was left.
let startSeek: number | null = null;
// A finished story whose closing sting is still sounding after the listener has moved on.
// It is left to play out, then let go. Starting another story lets it go at once.
let lingering: { player: AudioPlaylist; timer: ReturnType<typeof setTimeout> } | null = null;
// The closing sting is just over five seconds long.
export const STING_SECONDS = 5.3;

const idle = {
  phase: 'idle' as Phase,
  topic: null,
  minutes: 0,
  lesson: null,
  index: 0,
  queued: 0,
  made: [] as boolean[],
  playing: false,
  buffering: false,
  interlude: false,
  time: 0,
  duration: 0,
  durations: {},
  error: null,
};

function letGo(player: AudioPlaylist) {
  for (const step of [() => player.pause(), () => player.clearLockScreenControls(), () => player.destroy()]) {
    try {
      step();
    } catch {
      // Already gone.
    }
  }
}

function endLingering() {
  if (!lingering) return;
  clearTimeout(lingering.timer);
  letGo(lingering.player);
  lingering = null;
}

function teardown(keepSting = false) {
  endLingering();
  pendingSeek = null;
  startSeek = null;
  endQueued = false;
  endTried = false;
  wantPlaying = false;
  stalled = false;
  for (const subscription of subscriptions) subscription.remove();
  subscriptions = [];
  if (mockClock) clearInterval(mockClock);
  mockClock = null;
  if (watch) clearInterval(watch);
  watch = null;
  // Each step is tried on its own. If one fails, the others must still run, or the old
  // lesson would keep playing underneath the next one.
  const old = playlist;
  playlist = null;
  if (!old) return;
  // Leaving the wrap screen while the closing sting plays: the sting finishes first.
  if (keepSting) {
    lingering = { player: old, timer: setTimeout(endLingering, STING_SECONDS * 1000 + 300) };
    return;
  }
  letGo(old);
}

// One cover for every story for now, served from the project's public GitHub repo.
const COVER = 'https://raw.githubusercontent.com/Poncheka/learning-app/main/docs/cover.png';

// Chapter names are written like sentences. Outside the app, on the lock screen and in a car, they
// are shown the way titles usually are: The Neighbors Start a Rumor.
const SMALL = new Set(['a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'from', 'in', 'into', 'nor', 'of', 'on', 'or', 'over', 'the', 'to', 'with']);
const titled = (name: string) =>
  name
    .split(' ')
    .map((word, i) => (i > 0 && SMALL.has(word.toLowerCase()) ? word.toLowerCase() : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(' ');

export const usePlayer = create<PlayerState>((set, get) => {
  // The sting is the second item in the queue, so every chapter after the opening sits one
  // place later in the queue than its chapter number. These two translate between them.
  const hasSting = () => !MOCK && (get().lesson?.segments.length ?? 0) > 1;
  const trackOf = (chapter: number) => chapter + (hasSting() && chapter >= 1 ? 1 : 0);

  const showOnLockScreen = (index: number, first: boolean) => {
    const { lesson } = get();
    if (!playlist || !lesson) return;
    // The cover shows on the lock screen, in the island at the top of the phone, and on a car's screen.
    const metadata = { title: titled(lesson.segments[index].title), artist: 'Pliny', albumTitle: titled(lesson.title), artworkUrl: COVER };
    if (first) playlist.setActiveForLockScreen(true, metadata, { showSeekBackward: true, showSeekForward: true });
    else playlist.updateLockScreenMetadata(metadata);
  };

  /**
   * Puts the next chapter in the phone's queue. iOS starts fetching a queued chapter at once, so a
   * chapter goes in only when it is finished, or when the one playing has under half a minute
   * left. Then the server makes it, if it still must, and sends the saved file.
   */
  const fill = () => {
    const { lesson, queued, index, made, time, duration, interlude } = get();
    if (!lesson) return;
    const wanted = Math.min(lesson.segments.length, index + 2);
    // Mock mode has no real queue. It only keeps count, so the screens behave.
    if (MOCK) return set({ queued: Math.max(queued, wanted) });
    if (!playlist) return;
    const nearlyOver = !interlude && duration > 0 && duration - time < 30;
    let added = queued;
    for (let position = queued + 1; position <= wanted; position++) {
      if (!made[position - 1] && !nearlyOver) break;
      playlist.add({ uri: chapterAudioUrl(lesson.id, position) });
      added = position;
    }
    if (added > queued) set({ queued: added });
    // Once the last chapter is in the queue, the sting goes in after it, to mark the end.
    if (!endQueued && !endTried && added >= lesson.segments.length) {
      // Tried once only. If it fails, the lesson still ends properly, just without the sting.
      endTried = true;
      try {
        // Adding to a running queue needs an address. The bundled file's number only works when the queue is first made.
        playlist.add({ uri: stingUri() });
        endQueued = true;
      } catch (err) {
        console.log('[player] the closing sting could not be queued:', String(err));
      }
    }
  };

  /** A new chapter has begun: start the server on the one after it, minutes before it is needed. */
  const queueAhead = (index: number) => {
    const { lesson } = get();
    if (!lesson) return;
    if (!MOCK && index + 2 <= lesson.segments.length) prewarmChapter(lesson.id, index + 2);
    fill();
  };

  const onStatus = (status: AudioPlaylistStatus) => {
    const { phase, lesson, index } = get();
    if (!lesson) return;
    // If the phone ran dry waiting for audio, iOS pauses and stays paused. When the audio
    // has arrived and the listener never asked to pause, carry on without making them tap.
    if (status.playing) stalled = false;
    else if (status.isBuffering) stalled = true;
    else if (stalled && wantPlaying && !status.didJustFinish) {
      stalled = false;
      playlist?.play();
    }
    // During the sting, or for a late report about a chapter already left, only note
    // whether sound is playing. The clock belongs to the chapter on screen.
    const onSting = hasSting() && status.currentIndex === 1;
    if (onSting || status.currentIndex !== trackOf(index)) {
      return set({ playing: status.playing, buffering: onSting ? false : status.isBuffering });
    }
    const duration = Number.isFinite(status.duration) && status.duration > 0 ? status.duration : 0;
    // A story picked up part way: once its chapter has loaded, move to where the listener left off.
    if (startSeek !== null && duration > 0) {
      const to = Math.min(startSeek, duration - 2);
      startSeek = null;
      if (to > 1) {
        playlist?.seekTo(to).catch(() => {});
        return set({ playing: status.playing, buffering: status.isBuffering, time: to, duration });
      }
    }
    set({ playing: status.playing, buffering: status.isBuffering, time: status.currentTime || 0, duration });
    // Each report is a chance to queue the next chapter, now that it may be finished or due.
    fill();
    if (phase === 'starting' && status.playing && status.currentTime > 0) set({ phase: 'playing' });
    // With no closing sting queued, the end of the last chapter is the end of the lesson.
    if (!endQueued && status.didJustFinish && index === lesson.segments.length - 1 && status.currentIndex === trackOf(index)) set({ phase: 'finished', playing: false });
  };

  const onTrack = ({ currentIndex, previousIndex }: { currentIndex: number; previousIndex: number }) => {
    const { duration, durations, interlude } = get();
    const sting = hasSting();
    const ending = get().lesson;
    // Past the last chapter there is only the closing sting. The lesson is over: the wrap
    // screen comes up while the sting plays out.
    if (ending && currentIndex > trackOf(ending.segments.length - 1)) {
      wantPlaying = false;
      set({ phase: 'finished', durations: duration > 0 ? { ...durations, [ending.segments.length - 1]: duration } : durations });
      return;
    }
    // The chapter just left, if it was a chapter. Its real length is now known.
    const left = sting && previousIndex === 1 ? -1 : sting && previousIndex > 1 ? previousIndex - 1 : previousIndex;
    const learned = !interlude && left >= 0 && duration > 0 ? { ...durations, [left]: duration } : durations;
    if (sting && currentIndex === 1) {
      // The sting has begun. The screen already shows the chapter it leads into.
      set({ interlude: true, index: 1, time: 0, duration: 0, durations: learned });
      showOnLockScreen(1, false);
      queueAhead(1);
      return;
    }
    const chapter = sting && currentIndex > 1 ? currentIndex - 1 : currentIndex;
    const land = pendingSeek;
    pendingSeek = null;
    set({ interlude: false, index: chapter, time: land ?? 0, duration: 0, durations: learned });
    if (land) playlist?.seekTo(land).catch(() => {});
    showOnLockScreen(chapter, false);
    queueAhead(chapter);
  };

  /** Asks the server which chapters are finished, while the ones near the listener are not. */
  const watchMade = () => {
    watch = setInterval(() => {
      const { lesson, index, made, phase } = get();
      if (!lesson || (phase !== 'playing' && phase !== 'starting')) return;
      const near = [index, index + 1].filter((i) => i < lesson.segments.length);
      // A finished chapter whose sound has not arrived yet is asked about again, so the waveform can be drawn.
      if (near.every((i) => made[i] && typeof lesson.segments[i].shape === 'string')) return;
      getLesson(lesson.id)
        .then((fresh) => {
          const now = get();
          if (now.lesson?.id !== fresh.id) return;
          // A chapter once made stays made, whatever a late answer says.
          set({
            made: fresh.segments.map((s, i) => now.made[i] || s.status === 'ready'),
            lesson: { ...now.lesson, segments: now.lesson.segments.map((s, i) => (fresh.segments[i]?.status === 'ready' ? { ...s, shape: fresh.segments[i].shape ?? s.shape, seconds: fresh.segments[i].seconds ?? s.seconds } : s)) },
          });
        })
        .catch(() => {});
    }, 5000);
  };

  /** Mock mode: a silent clock that behaves like the real queue, for working on screens. */
  const startMockClock = () => {
    set({ phase: 'playing', playing: true });
    mockClock = setInterval(() => {
      const { lesson, index, time, playing, rate } = get();
      if (!lesson || !playing) return;
      const length = lesson.segments[index].target_minutes * 60;
      if (time + 0.5 * rate < length) return set({ time: time + 0.5 * rate, duration: length });
      if (index === lesson.segments.length - 1) return set({ phase: 'finished', playing: false });
      onTrack({ currentIndex: index + 1, previousIndex: index });
      // Pretend the server keeps one chapter ahead, so the locked look can be seen.
      set({ made: lesson.segments.map((_, i) => i <= index + 2) });
    }, 500);
  };

  /** Gets a lesson from the server and starts playing it from its first chapter. */
  const launch = async (topic: Topic, minutes: number, fetchLesson: () => Promise<Lesson>, start?: Start | null) => {
    teardown();
    const mine = ++run;
    set({ ...idle, phase: 'starting', topic, minutes });
    try {
      const lesson = await fetchLesson();
      if (mine !== run) return;
      set({
        lesson,
        queued: Math.min(2, lesson.segments.length),
        made: lesson.segments.map((s, i) => (MOCK ? i < 2 : s.status === 'ready')),
      });
      if (MOCK) {
        // A short pause, so the Building screen can be seen while working on it.
        setTimeout(() => mine === run && startMockClock(), 1500);
        return;
      }

      await setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: 'doNotMix' });
      if (mine !== run) return;
      // The opening and the chapter after it are queued at once: the opening is already
      // written, so the server can start on the next chapter while the opening plays.
      const first = lesson.segments.slice(0, 2).map((s) => ({ uri: chapterAudioUrl(lesson.id, s.position) }));
      // A two chapter lesson is all in the queue from the start, so its closing sting goes in now.
      endQueued = lesson.segments.length === 2;
      playlist = createAudioPlaylist({
        sources: first.length > 1 ? [first[0], STING, first[1], ...(endQueued ? [STING] : [])] : first,
        updateInterval: 500,
      });
      playlist.playbackRate = get().rate * paceOf(lesson);
      subscriptions = [playlist.addListener('playlistStatusUpdate', onStatus), playlist.addListener('trackChanged', onTrack)];
      showOnLockScreen(0, true);
      // Picked up part way through: the chapters up to where they were are already made, so they go
      // in the queue now, and playing starts in the chapter they were in, at the second they left.
      const count = lesson.segments.length;
      const from = start && start.chapter > 0 && start.chapter < count ? start.chapter : 0;
      if (from > 0) {
        const made = get().made;
        let queued = get().queued;
        for (let position = queued + 1; position <= Math.min(count, from + 2); position++) {
          if (!made[position - 1]) break;
          playlist.add({ uri: chapterAudioUrl(lesson.id, position) });
          queued = position;
        }
        set({ queued });
        if (queued >= count && !endQueued) {
          endTried = true;
          try {
            playlist.add({ uri: stingUri() });
            endQueued = true;
          } catch {
            // The lesson still ends properly, just without the sting.
          }
        }
        if (from < queued) {
          pendingSeek = start && start.time > 1 ? start.time : null;
          playlist.skipTo(trackOf(from));
        }
      } else if (start && start.time > 1) {
        startSeek = start.time;
      }
      wantPlaying = true;
      playlist.play();
      // The chapter after the opening is made while the opening plays, so it is ready
      // and waiting when the sting ends.
      if (lesson.segments.length > 1) prewarmChapter(lesson.id, 2);
      watchMade();
    } catch (err) {
      if (mine !== run) return;
      teardown();
      set({ phase: 'error', error: err instanceof Error ? err.message : 'Something went wrong starting the lesson.' });
    }
  };

  return {
    ...idle,
    rate: 1,

    begin: (topic, minutes) => {
      const started = launch(topic, minutes, () => startLesson(topic.id, minutes));
      // It stays on the Listen page until its sound actually starts (see below), so a start that fails loses nothing.
      return started;
    },

    resume: (summary, fromStart) => {
      // Already loaded: carry on with it. Starting it again would stack a second copy on top.
      const { lesson, phase } = get();
      if (lesson?.id === summary.id && (phase === 'playing' || phase === 'starting')) {
        if (phase === 'playing' && !get().playing) get().toggle();
        return Promise.resolve();
      }
      // A story not yet finished picks up where it was left: to the second on this phone, or at
      // the start of the chapter last reached, as the server remembers it.
      const pickUp = async (): Promise<Start | null> => {
        if (summary.finished || fromStart) return null;
        const saved = await loadSpot(summary.id);
        if (saved) return saved;
        return summary.heard_position && summary.heard_position > 1 ? { chapter: summary.heard_position - 1, time: 0 } : null;
      };
      return pickUp().then((start) =>
        launch({ id: summary.id, title: summary.title, hook: '', chapters: [], max_minutes: summary.chosen_minutes }, summary.chosen_minutes, () => getLesson(summary.id), start),
      );
    },

    toggle: () => {
      const { playing } = get();
      if (MOCK) return set({ playing: !playing });
      if (!playlist) return;
      // Go by what the phone is really doing, not by what the screen last heard.
      const sounding = playlist.playing;
      wantPlaying = !sounding;
      if (sounding) return playlist.pause();
      // Headphones coming out, or a call, can leave the phone's audio switched off. Switch
      // it back on first, so play works and the sound goes to whatever is connected now.
      const current = playlist;
      // Dictation or another app can also take the sound over and change how it is set up, so that is set again too.
      setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: 'doNotMix' })
        .catch(() => {})
        .then(() => setIsAudioActiveAsync(true))
        .catch(() => {})
        .then(() => current === playlist && current.play());
    },

    seekBy: (seconds) => {
      const { time, duration, lesson, index, interlude, made } = get();
      if (!lesson || interlude) return;
      // Forward only through audio that is finished. Back is always fine: it has been heard.
      if (seconds > 0 && !made[index]) return;
      const length = duration || lesson.segments[index].target_minutes * 60;
      const target = Math.max(0, Math.min(time + seconds, length - 1));
      if (MOCK) return set({ time: target });
      // A chapter that is still arriving cannot always be searched. If the phone refuses, stay put.
      playlist?.seekTo(target).catch(() => {});
    },

    jumpTo: (index) => {
      const { queued, lesson, index: current, made } = get();
      if (!lesson || index === current || index >= queued) return;
      // Earlier chapters have been heard. Later ones must be finished first.
      if (index > current && !made[index]) return;
      if (MOCK) return onTrack({ currentIndex: index, previousIndex: current });
      wantPlaying = true;
      playlist?.skipTo(trackOf(index));
      playlist?.play();
    },

    scrubTo: (seconds) => {
      const state = get();
      const { lesson, queued, index } = state;
      if (!lesson) return;
      // Walk the chapters to find which one holds that moment, and how far into it.
      let chapter = 0;
      let offset = Math.max(0, seconds);
      while (chapter < lesson.segments.length - 1 && offset >= chapterLength(state, chapter)) {
        offset -= chapterLength(state, chapter);
        chapter++;
      }
      // Forward only into audio that is finished. A drag past that point does nothing.
      const ahead = chapter > index || (chapter === index && offset > state.time);
      if (ahead && (chapter >= queued || !state.made[chapter])) return;
      offset = Math.max(0, Math.min(offset, chapterLength(state, chapter) - 2));
      if (chapter === index && !state.interlude) {
        if (MOCK) return set({ time: offset });
        set({ time: offset });
        playlist?.seekTo(offset).catch(() => {});
        return;
      }
      if (MOCK) {
        onTrack({ currentIndex: chapter, previousIndex: index });
        return set({ time: offset });
      }
      pendingSeek = offset;
      wantPlaying = true;
      playlist?.skipTo(trackOf(chapter));
      playlist?.play();
    },

    cycleRate: () => {
      const next = RATES[(RATES.indexOf(get().rate as (typeof RATES)[number]) + 1) % RATES.length];
      if (playlist) playlist.playbackRate = next * paceOf(get().lesson);
      set({ rate: next });
    },

    finish: () => {
      wantPlaying = false;
      playlist?.pause();
      set({ phase: 'finished', playing: false });
    },

    stop: () => {
      run++;
      // The closing sting is still sounding if the story has just ended and the listener tapped at once.
      let sounding = false;
      try {
        sounding = get().phase === 'finished' && endQueued && Boolean(playlist?.playing);
      } catch {
        // The player is already gone.
      }
      teardown(sounding);
      set({ ...idle });
    },
  };
});

type Timing = Pick<PlayerState, 'lesson' | 'index' | 'duration' | 'durations'>;

/** A chapter's real length once known. Until then, its planned length stands in. */
function chapterLength({ lesson, index, duration, durations }: Timing, i: number): number {
  // A finished chapter's real length is known from the server before it is played.
  const recorded = lesson?.segments[i]?.seconds;
  return durations[i] ?? (i === index && duration > 0 ? duration : recorded && recorded > 0 ? recorded : (lesson?.segments[i].target_minutes ?? 0) * 60);
}

/**
 * How far into the whole lesson the listener can go right now, in seconds: the end of the
 * last finished chapter in an unbroken run from where they are, or just where they are.
 */
export function reachable(state: Pick<PlayerState, 'lesson' | 'index' | 'time' | 'duration' | 'durations' | 'made' | 'queued'>): number {
  const { lesson, index, time, made, queued } = state;
  if (!lesson) return 0;
  let seconds = 0;
  for (let i = 0; i < index; i++) seconds += chapterLength(state, i);
  if (!made[index]) return seconds + time;
  for (let i = index; i < lesson.segments.length && i < queued && made[i]; i++) seconds += chapterLength(state, i);
  return seconds;
}

/** How far into the whole lesson the listener is, in seconds, and how long the lesson is. */
export function lessonProgress(state: Pick<PlayerState, 'lesson' | 'index' | 'time' | 'duration' | 'durations'>) {
  const { lesson, index, time } = state;
  if (!lesson) return { elapsed: 0, total: 0 };
  const length = (i: number) => chapterLength(state, i);
  let elapsed = time;
  let total = 0;
  lesson.segments.forEach((_, i) => {
    total += length(i);
    if (i < index) elapsed += length(i);
  });
  return { elapsed: Math.min(elapsed, total), total };
}

export function clock(seconds: number): string {
  const whole = Math.max(0, Math.round(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}


// ---------- Where each story was left ----------

type Start = { chapter: number; time: number };
const spotKey = (lessonId: string) => `pliny-spot-${lessonId}`;
async function loadSpot(lessonId: string): Promise<Start | null> {
  try {
    const raw = await AsyncStorage.getItem(spotKey(lessonId));
    const spot = raw ? JSON.parse(raw) : null;
    return spot && Number.isFinite(spot.chapter) && Number.isFinite(spot.time) ? { chapter: spot.chapter, time: spot.time } : null;
  } catch {
    return null;
  }
}

// The spot is kept on the phone every few seconds while a story plays, and forgotten once it ends.
let lastSaved = 0;
usePlayer.subscribe((now, before) => {
  if (MOCK || !now.lesson || now.interlude) return;
  if (now.phase === 'finished' && before.phase !== 'finished') {
    AsyncStorage.removeItem(spotKey(now.lesson.id)).catch(() => {});
    return;
  }
  if (now.phase !== 'playing') return;
  const paused = before.playing && !now.playing;
  if (!paused && now.index === before.index && Math.abs(now.time - lastSaved) < 5) return;
  lastSaved = now.time;
  AsyncStorage.setItem(spotKey(now.lesson.id), JSON.stringify({ chapter: now.index, time: Math.max(0, now.time - 3) })).catch(() => {});
});

// History shows whether a story was finished, or about how much is left. So each time the listener
// moves to a new chapter, and when they reach the end, the server is told.
usePlayer.subscribe((now, before) => {
  if (MOCK || !now.lesson) return;
  const moved = now.lesson.id !== before.lesson?.id || now.index !== before.index;
  const ended = now.phase === 'finished' && before.phase !== 'finished';
  // Sound has begun: only now does the story leave the Listen page and count as heard.
  const began = now.phase === 'playing' && before.phase !== 'playing';
  if (began && now.topic) useTopics.setState({ topics: useTopics.getState().topics.filter((t) => t.id !== now.topic!.id), rest: useTopics.getState().rest.filter((t) => t.id !== now.topic!.id) });
  if (ended) reportHeard(now.lesson.id, now.lesson.segments.length, true);
  else if ((moved || began) && now.phase === 'playing') reportHeard(now.lesson.id, now.index + 1, false);
});
