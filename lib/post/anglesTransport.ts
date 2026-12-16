import type { AnglesPlaybackTrack } from "@/lib/api/scrolls";

export type PlaybackState = "paused" | "buffering" | "playing" | "ended" | "failed";
type Update = (state: PlaybackState, elapsed: number) => void;

// All public times are seconds on the shared, trimmed clip. Camera offsets and
// clock correction rates apply only when crossing the media-element boundary.
export class AnglesTransport {
  private timer?: number;
  private generation = 0;
  private elapsed = 0;
  private state: PlaybackState = "paused";
  private waitingSince = 0;
  private audio: number;
  private correctionAt = 0;
  private frame?: number;
  private silent = false;

  constructor(
    private videos: HTMLVideoElement[],
    private tracks: AnglesPlaybackTrack[],
    private duration: number,
    private update: Update,
  ) {
    this.audio = Math.max(
      0,
      tracks.findIndex((t) => t.hasAudio !== false),
    );
    this.applySound();
  }

  private assetTime(i: number) {
    const t = this.tracks[i];
    return t.offsetMS / 1000 + this.elapsed * t.rate;
  }

  private sample(started = false) {
    const v = this.videos[this.audio],
      t = this.tracks[this.audio];
    if (v && v.readyState && !v.seeking && (started || this.state === "playing")) {
      this.elapsed = Math.max(0, Math.min(this.duration, (v.currentTime - t.offsetMS / 1000) / t.rate));
    }
  }

  private applySound() {
    if (this.frame !== undefined) cancelAnimationFrame(this.frame);
    this.videos.forEach((v, i) => {
      v.muted = this.silent || i !== this.audio || this.tracks[i].hasAudio === false;
      v.volume = 1;
    });
  }

  sound(index: number, muted: boolean) {
    const previous = this.audio;
    const fade = !muted && !this.silent && previous !== index && this.running && !this.videos[previous].muted;
    this.audio = index;
    this.silent = muted;
    this.applySound();
    if (!fade) return;
    const old = this.videos[previous],
      next = this.videos[index];
    next.volume = 0;
    // Some mobile browsers only permit hardware volume changes.
    if (next.volume !== 0) return;
    old.muted = false;
    const start = performance.now();
    const step = (now: number) => {
      const f = Math.max(0, Math.min(1, (now - start) / 160));
      old.volume = 1 - f;
      next.volume = f;
      if (f < 1) this.frame = requestAnimationFrame(step);
      else this.applySound();
    };
    this.frame = requestAnimationFrame(step);
  }

  get running() {
    return this.timer !== undefined;
  }

  private publish(state: PlaybackState) {
    this.state = state;
    this.update(state, this.elapsed);
  }

  private stop() {
    this.generation++;
    clearInterval(this.timer);
    this.timer = undefined;
    this.videos.forEach((v) => v.pause());
    this.applySound();
  }

  pause() {
    if (!this.running) return;
    this.sample();
    this.stop();
    this.publish("paused");
  }

  fail() {
    this.stop();
    this.publish("failed");
  }

  dispose() {
    this.stop();
    this.videos = [];
  }

  loaded(i: number) {
    const v = this.videos[i];
    if (!v || !v.readyState) return;
    v.playbackRate = this.tracks[i].rate;
    v.currentTime = this.assetTime(i);
  }

  seek(seconds: number) {
    this.elapsed = Math.max(0, Math.min(seconds, this.duration));
    if (this.running) {
      this.waitingSince = performance.now();
      this.publish("buffering");
    }
    this.videos.forEach((v, i) => {
      if (!v.readyState && v.preload === "none") v.preload = "auto";
      this.loaded(i);
    });
    if (!this.running) this.publish("paused");
  }

  private resume(v: HTMLVideoElement) {
    const generation = this.generation;
    void v.play().catch((error) => {
      if (this.generation !== generation || error.name === "AbortError") return;
      if (error.name === "NotAllowedError") this.pause();
      else this.fail();
    });
  }

  play() {
    if (this.running) return;
    if (this.elapsed >= this.duration - 0.035) this.elapsed = 0;
    this.waitingSince = performance.now();
    this.publish("buffering");
    // Invoke both plays during the same user gesture for mobile Safari.
    this.videos.forEach((v, i) => {
      this.loaded(i);
      this.resume(v);
    });
    this.timer = window.setInterval(() => this.monitor(), 80);
  }

  ended() {
    if (!this.running) return;
    this.stop();
    this.elapsed = this.duration;
    this.publish("ended");
  }

  private monitor() {
    const now = performance.now();
    this.sample();
    if (this.elapsed >= this.duration - 0.035 || this.videos.some((v) => v.ended)) return this.ended();
    const waiting = this.videos.some((v) => v.readyState < 3 || v.seeking);
    if (waiting) {
      if (this.state !== "buffering") {
        this.waitingSince = now;
        this.publish("buffering");
      }
      if (now - this.waitingSince > 12000) return this.fail();
      // Keep the faster camera from running away during a slow initial load,
      // a scrub, or a network stall. Both cameras resume at the same clip time.
      for (const v of this.videos) if (!v.paused && v.readyState >= 3 && !v.seeking) v.pause();
      return;
    }
    if (this.state === "buffering") {
      // If both cameras already advanced, keep their progress on the first tick.
      if (this.videos.every((v) => !v.paused)) this.sample(true);
      this.videos.forEach((v, i) => {
        if (Math.abs(v.currentTime - this.assetTime(i)) > 0.05) v.currentTime = this.assetTime(i);
        if (v.paused) this.resume(v);
      });
      this.publish("playing");
      return;
    }
    if (this.videos.some((v) => v.paused)) return this.pause();
    this.videos.forEach((v, i) => {
      if (i === this.audio || now < this.correctionAt) return;
      const delta = this.assetTime(i) - v.currentTime;
      if (Math.abs(delta) > 0.05) {
        this.correctionAt = now + 300;
        v.currentTime = this.assetTime(i);
      }
    });
    this.publish("playing");
  }
}
