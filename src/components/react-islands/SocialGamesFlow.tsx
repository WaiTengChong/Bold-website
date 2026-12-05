import Hls from "hls.js";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { MessageKey } from "@/lib/i18n";
import { Check, MapPin, Volume2, VolumeX } from "lucide-react";
import { PHOTOS, VIDEOS } from "@/lib/photos";
import { socialGamesAmountMop, SOCIAL_GAMES_RATE_MOP } from "@/lib/social-games-pricing";
import { useLocale } from "@/lib/use-locale";

type View = "landing" | "form" | "payment" | "success";

const PLACEHOLDER_VENUE_KEY = "socialGames.placeholder.venue" as const;
const PLACEHOLDER_LOCATION_KEY = "socialGames.placeholder.location" as const;
const PLACEHOLDER_SLOT_KEY = "socialGames.placeholder.slot" as const;

type LandingVideoQuality = "1080" | "720";
/** null = HLS adaptive bitrate (ABR); otherwise lock to that variant playlist. */
type LandingForceQuality = LandingVideoQuality | null;

const LANDING_HLS_BY_QUALITY: Record<LandingVideoQuality, { playlist: string; label: string }> = {
  "1080": { playlist: VIDEOS.socialGamesLandingHls1080, label: "1080p" },
  "720": { playlist: VIDEOS.socialGamesLandingHls720, label: "720p" },
};

const SG_HLS_LEVEL: Record<LandingVideoQuality, number> = { "1080": 0, "720": 1 };

function sgVideoHeightToQuality(height: number): LandingVideoQuality {
  return height >= 1000 ? "1080" : "720";
}

function nativeHlsSupported(video: HTMLVideoElement): boolean {
  return video.canPlayType("application/vnd.apple.mpegurl") !== "" || video.canPlayType("application/x-mpegURL") !== "";
}

/** Form: full width + padding on mobile; ~50% centered on md+. */
const SG_FORM_SHELL =
  "mx-auto flex w-full min-w-0 flex-col px-margin-mobile pb-stack-xl pt-stack-md md:min-h-dvh md:w-1/2 md:max-w-[50vw] md:justify-center md:px-margin-desktop md:py-stack-lg";

/** Payment/success: same horizontal width as form so the flow does not jump. */
const SG_FLOW_SHELL_NARROW =
  "mx-auto w-full min-w-0 px-margin-mobile pb-stack-xl pt-stack-md md:w-1/2 md:max-w-[50vw] md:px-margin-desktop md:pt-stack-lg";

const SG_CTA =
  "sg-cta bg-primary px-6 py-4 font-display text-headline-sm uppercase tracking-widest text-on-primary";

const SG_BODY = "sg-font-body font-sans text-body-md font-light";
const SG_LABEL = "sg-font-body font-sans text-label-sm uppercase tracking-wide text-on-surface-variant";

function stripPhone(value: string): string {
  return value.replace(/\s/g, "");
}

function formComplete(people: string, phone: string, date: string, time: string): boolean {
  const count = Number.parseInt(people, 10);
  const digits = stripPhone(phone);
  return Number.isFinite(count) && count >= 1 && /^\d{6,15}$/.test(digits) && date.length > 0 && time.length > 0;
}

function applyVideoMuted(el: HTMLVideoElement, muted: boolean): void {
  el.muted = muted;
  el.defaultMuted = muted;
  if (muted) el.setAttribute("muted", "");
  else el.removeAttribute("muted");
}

/** Progressive MP4 when native HLS never paints (iOS); one file only — never both on initial load. */
function landingMp4ForQuality(forceQuality: LandingForceQuality): string {
  return forceQuality === "720" ? VIDEOS.socialGamesLanding720 : VIDEOS.socialGamesLanding;
}

function bindVideoFramePainted(el: HTMLVideoElement, onPainted: () => void): () => void {
  let disposed = false;
  let painted = false;

  const finish = () => {
    if (disposed || painted) return;
    painted = true;
    onPainted();
  };

  const check = () => {
    if (disposed || painted) return;
    if (el.videoWidth <= 0 || el.videoHeight <= 0) return;
    if (el.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
    if (typeof el.requestVideoFrameCallback === "function") {
      el.requestVideoFrameCallback(() => finish());
    } else if (el.currentTime > 0 || el.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) {
      finish();
    }
  };

  const events = ["loadeddata", "canplay", "playing", "timeupdate", "resize", "seeked"] as const;
  for (const name of events) el.addEventListener(name, check);
  check();

  return () => {
    disposed = true;
    for (const name of events) el.removeEventListener(name, check);
  };
}

function bindLandingVideoAutoplay(el: HTMLVideoElement, muted: boolean): () => void {
  applyVideoMuted(el, muted);
  el.setAttribute("playsinline", "");
  el.setAttribute("webkit-playsinline", "true");

  let disposed = false;
  const tryPlay = () => {
    if (disposed) return;
    // play() can set paused=false before data is ready; keep retrying until frames advance.
    if (!el.paused && el.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && el.currentTime > 0) return;
    void el.play().catch(() => undefined);
  };

  const events = ["loadedmetadata", "loadeddata", "canplay", "canplaythrough"] as const;
  for (const name of events) el.addEventListener(name, tryPlay);

  tryPlay();
  const retryTimers = [0, 50, 150, 400, 900, 1800].map((ms) =>
    window.setTimeout(tryPlay, ms),
  );
  const onVisibility = () => {
    if (document.visibilityState === "visible") tryPlay();
  };
  document.addEventListener("visibilitychange", onVisibility);

  return () => {
    disposed = true;
    for (const name of events) el.removeEventListener(name, tryPlay);
    for (const id of retryTimers) window.clearTimeout(id);
    document.removeEventListener("visibilitychange", onVisibility);
  };
}

function LandingBackgroundVideo({
  forceQuality,
  muted,
  onPlaybackQuality,
}: {
  forceQuality: LandingForceQuality;
  muted: boolean;
  onPlaybackQuality: (q: LandingVideoQuality) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const mutedRef = useRef(muted);
  const [framePainted, setFramePainted] = useState(false);
  const framePaintedRef = useRef(false);
  framePaintedRef.current = framePainted;
  mutedRef.current = muted;

  useEffect(() => {
    setFramePainted(false);
    const el = videoRef.current;
    if (!el) return;
    return bindVideoFramePainted(el, () => setFramePainted(true));
  }, [forceQuality]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    const cleanupAutoplay = bindLandingVideoAutoplay(el, mutedRef.current);

    const syncQualityFromVideo = () => {
      const h = el.videoHeight;
      if (h > 0) onPlaybackQuality(sgVideoHeightToQuality(h));
    };
    if (Hls.isSupported()) {
      const hls = new Hls({
        startLevel: -1,
        capLevelToPlayerSize: true,
        maxMaxBufferLength: 30,
      });
      hlsRef.current = hls;
      hls.loadSource(VIDEOS.socialGamesLandingHlsMaster);
      hls.attachMedia(el);
      hls.on(Hls.Events.LEVEL_SWITCHED, (_, data) => {
        const h = hls.levels[data.level]?.height;
        if (h) onPlaybackQuality(sgVideoHeightToQuality(h));
      });
      hls.on(Hls.Events.MANIFEST_PARSED, syncQualityFromVideo);

      return () => {
        hls.destroy();
        hlsRef.current = null;
        cleanupAutoplay();
      };
    }

    if (nativeHlsSupported(el)) {
      el.src = VIDEOS.socialGamesLandingHlsMaster;
      el.addEventListener("resize", syncQualityFromVideo);
      el.addEventListener("loadedmetadata", syncQualityFromVideo);
      return () => {
        el.removeEventListener("resize", syncQualityFromVideo);
        el.removeEventListener("loadedmetadata", syncQualityFromVideo);
        el.removeAttribute("src");
        el.load();
        cleanupAutoplay();
      };
    }

    el.src = VIDEOS.socialGamesLanding;
    return cleanupAutoplay;
  }, [onPlaybackQuality]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || Hls.isSupported() || !nativeHlsSupported(el)) return;

    const mp4Url = landingMp4ForQuality(forceQuality);
    let cancelled = false;

    const timer = window.setTimeout(() => {
      if (cancelled || framePaintedRef.current) return;
      if (el.videoWidth > 0 && el.videoHeight > 0 && el.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) return;
      if (el.currentSrc.includes(mp4Url)) return;

      setFramePainted(false);
      const resumeAt = el.currentTime;
      el.src = mp4Url;
      const onMeta = () => {
        if (resumeAt > 0 && Number.isFinite(resumeAt)) el.currentTime = resumeAt;
        el.removeEventListener("loadedmetadata", onMeta);
        void el.play().catch(() => undefined);
      };
      el.addEventListener("loadedmetadata", onMeta);
    }, 4000);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [forceQuality]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    const hls = hlsRef.current;
    const resumeAt = el.currentTime;

    if (hls) {
      if (forceQuality === null) {
        hls.currentLevel = -1;
        hls.nextLevel = -1;
      } else {
        const level = SG_HLS_LEVEL[forceQuality];
        hls.loadLevel = level;
        hls.nextLevel = level;
      }
      return;
    }

    if (!nativeHlsSupported(el)) return;

    const url =
      forceQuality === null
        ? VIDEOS.socialGamesLandingHlsMaster
        : LANDING_HLS_BY_QUALITY[forceQuality].playlist;
    const applyNativeSrc = () => {
      if (el.currentSrc.includes(url)) return;
      setFramePainted(false);
      el.src = url;
      const onMeta = () => {
        if (resumeAt > 0 && Number.isFinite(resumeAt)) el.currentTime = resumeAt;
        el.removeEventListener("loadedmetadata", onMeta);
        void el.play().catch(() => undefined);
      };
      el.addEventListener("loadedmetadata", onMeta);
    };
    applyNativeSrc();
  }, [forceQuality]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    applyVideoMuted(el, muted);
    if (!muted) void el.play().catch(() => undefined);
  }, [muted]);

  const revealVideo = framePainted;

  return (
    <div className="pointer-events-none absolute inset-0 h-full w-full select-none" aria-hidden>
      <img
        src={VIDEOS.socialGamesLandingPoster}
        alt=""
        decoding="async"
        fetchPriority="high"
        className={`sg-landing-video absolute inset-0 h-full w-full transition-opacity duration-200 ${revealVideo ? "opacity-0" : "opacity-100"}`}
      />
      <video
        ref={videoRef}
        poster={VIDEOS.socialGamesLandingPoster}
        autoPlay
        loop
        muted={muted}
        playsInline
        preload="metadata"
        disablePictureInPicture
        disableRemotePlayback
        controlsList="nodownload nofullscreen noremoteplayback"
        tabIndex={-1}
        className={`sg-landing-video absolute inset-0 h-full w-full transition-opacity duration-200 ${revealVideo ? "opacity-100" : "opacity-0"}`}
        onContextMenu={(e) => e.preventDefault()}
      />
    </div>
  );
}

function cycleForceQuality(current: LandingForceQuality): LandingForceQuality {
  if (current === null) return "1080";
  if (current === "1080") return "720";
  return null;
}

function LandingView({ onBook }: { onBook: () => void }) {
  const [forceQuality, setForceQuality] = useState<LandingForceQuality>(null);
  const [playbackQuality, setPlaybackQuality] = useState<LandingVideoQuality | null>(null);
  const [soundMuted, setSoundMuted] = useState(true);

  const playingLabel = playbackQuality ? LANDING_HLS_BY_QUALITY[playbackQuality].label : "…";
  const chipPrimary =
    forceQuality === null
      ? `Auto (HLS ABR) · playing ${playingLabel}`
      : `Forced ${LANDING_HLS_BY_QUALITY[forceQuality].label}`;
  const chipSecondary =
    forceQuality === null
      ? `Tap to lock ${LANDING_HLS_BY_QUALITY["1080"].label}`
      : forceQuality === "1080"
        ? `Tap for forced ${LANDING_HLS_BY_QUALITY["720"].label}, then auto`
        : `Tap for auto (ABR)`;

  return (
    <section
      className="relative flex min-h-dvh w-full flex-col items-center justify-end overflow-hidden px-5 pb-[11vh] text-center md:px-margin-mobile md:pb-[9vh]"
      aria-label="Social games"
    >
      <LandingBackgroundVideo
        forceQuality={forceQuality}
        muted={soundMuted}
        onPlaybackQuality={setPlaybackQuality}
      />
      <button
        type="button"
        onClick={() => setSoundMuted((m) => !m)}
        className="sg-landing-sound-toggle absolute right-3 top-[max(0.75rem,env(safe-area-inset-top))] z-20 flex shrink-0 items-center justify-center border border-white/35 bg-black/55 text-white shadow-sm backdrop-blur-sm transition-colors hover:bg-black/70 md:right-4 md:top-4"
        aria-label={soundMuted ? "Play background music" : "Mute background music"}
        aria-pressed={!soundMuted}
      >
        {soundMuted ? <VolumeX className="size-5" aria-hidden /> : <Volume2 className="size-5" aria-hidden />}
      </button>
      <button
        type="button"
        onClick={() => setForceQuality((q) => cycleForceQuality(q))}
        className="sg-font-body absolute left-3 top-[max(0.75rem,env(safe-area-inset-top))] z-20 max-w-[min(calc(100%-4rem),20rem)] rounded-md border border-white/30 bg-black/55 px-3 py-2 font-sans text-left text-[11px] font-light leading-snug text-white backdrop-blur-sm transition-colors hover:bg-black/70 md:left-4 md:top-4 md:max-w-[20rem] md:text-xs"
        aria-label={`Background video test: ${chipPrimary}. ${chipSecondary}`}
      >
        <span className="block font-semibold uppercase tracking-wide text-white/90">Test · BG video (HLS)</span>
        <span className="mt-0.5 block">
          <span className="font-semibold">{chipPrimary}</span> — {chipSecondary}
        </span>
      </button>
      <div className="relative z-10 flex w-full max-w-full flex-col items-center">
        <h1 className="sg-font-heading mb-5 w-full max-w-full text-[64px] leading-none tracking-tight text-white md:mb-7 md:text-[96px]">
          COMING SOON
        </h1>
        <button
          type="button"
          onClick={onBook}
          className="sg-landing-cta sg-cta sg-font-heading inline-flex max-w-full shrink-0 items-center justify-center px-8 py-3.5 text-center text-[26px] leading-none text-on-primary whitespace-nowrap md:px-14 md:py-4 md:text-[32px]"
        >
          Book Social Games
        </button>
      </div>
    </section>
  );
}

export default function SocialGamesFlow() {
  const { t, locale } = useLocale();
  const [view, setView] = useState<View>("landing");
  const [people, setPeople] = useState("1");
  const [phone, setPhone] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");

  const headcount = Number.parseInt(people, 10);
  const safeHeadcount = Number.isFinite(headcount) && headcount >= 1 ? headcount : 0;
  const amountMop = socialGamesAmountMop(safeHeadcount);

  const canConfirm = useMemo(() => formComplete(people, phone, date, time), [people, phone, date, time]);

  const amountLabel =
    locale === "zh" ? t("socialGames.payment.amountZh", { amount: amountMop }) : t("socialGames.payment.amountEn", { amount: amountMop });

  const inputClass = `w-full min-w-0 border border-outline-variant/60 bg-surface px-4 py-3 ${SG_BODY} outline-none focus:border-primary`;

  if (view === "landing") {
    return (
      <LandingView onBook={() => setView("form")} />
    );
  }

  if (view === "success") {
    return (
      <div className={SG_FLOW_SHELL_NARROW}>
        <SuccessPanel
          headcount={safeHeadcount}
          amountLabel={amountLabel}
          date={date}
          time={time}
          t={t}
          onDone={() => {
            setPeople("1");
            setPhone("");
            setDate("");
            setTime("");
            setView("landing");
          }}
        />
      </div>
    );
  }

  if (view === "payment") {
    return (
      <div className={SG_FLOW_SHELL_NARROW}>
        <header className="bold-page-header">
          <h1>{t("socialGames.payment.title")}</h1>
          <p>{t("socialGames.payment.subtitle")}</p>
          <p className="bold-demo-badge" role="status">
            {t("socialGames.payment.demoBadge")}
          </p>
        </header>

        <div className="space-y-4 border border-outline-variant/40 bg-surface-container-lowest p-margin-mobile md:p-8">
          <dl className={`space-y-3 ${SG_BODY}`}>
            <Row label={t("socialGames.field.people")} value={String(safeHeadcount)} />
            <Row label={t("socialGames.payment.rate")} value={t("socialGames.payment.rateValue")} />
            <Row label={t("socialGames.payment.total")} value={amountLabel} emphasize />
          </dl>
          <p className={`${SG_BODY} text-on-surface-variant`}>{t("socialGames.payment.noCharge")}</p>
          <button
            type="button"
            onClick={() => setView("success")}
            className={`mt-stack-md w-full min-w-0 ${SG_CTA}`}
          >
            {t("socialGames.payment.complete")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={SG_FORM_SHELL}>
      <header className="bold-page-header">
        <h1>{t("socialGames.form.title")}</h1>
        <p>{t("socialGames.form.subtitle")}</p>
      </header>

      <div className="border border-outline-variant/40 bg-surface-container-lowest p-margin-mobile md:p-8">
        <div className="overflow-hidden border border-outline-variant/40">
          <img
            src={PHOTOS.facilityInterior}
            alt={t("socialGames.imageAlt")}
            className="aspect-[16/10] w-full object-cover"
            loading="lazy"
          />
        </div>

        <div className={`mt-4 space-y-2 ${SG_BODY} text-on-surface`}>
          <p className="flex items-start gap-2">
            <MapPin className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            <span>
              <span className={`block ${SG_LABEL}`}>
                {t("socialGames.placeholder.venueLabel")}
              </span>
              {t(PLACEHOLDER_VENUE_KEY)}
            </span>
          </p>
          <p>
            <span className={`block ${SG_LABEL}`}>
              {t("socialGames.placeholder.locationLabel")}
            </span>
            {t(PLACEHOLDER_LOCATION_KEY)}
          </p>
          <p>
            <span className={`block ${SG_LABEL}`}>
              {t("socialGames.placeholder.slotLabel")}
            </span>
            {t(PLACEHOLDER_SLOT_KEY)}
          </p>
        </div>

        <form
          className="mt-stack-md space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (canConfirm) setView("payment");
          }}
        >
          <Field label={t("socialGames.field.people")} htmlFor="sg-people">
            <input
              id="sg-people"
              type="number"
              min={1}
              max={99}
              inputMode="numeric"
              value={people}
              onChange={(e) => setPeople(e.target.value)}
              className={inputClass}
              required
            />
          </Field>
          <Field label={t("socialGames.field.phone")} htmlFor="sg-phone">
            <input
              id="sg-phone"
              type="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={t("socialGames.field.phonePlaceholder")}
              className={inputClass}
              required
            />
          </Field>
          <Field label={t("socialGames.field.date")} htmlFor="sg-date">
            <input
              id="sg-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={inputClass}
              required
            />
          </Field>
          <Field label={t("socialGames.field.time")} htmlFor="sg-time">
            <input
              id="sg-time"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className={inputClass}
              required
            />
          </Field>

          <p className={`${SG_BODY} text-on-surface-variant`}>
            {t("socialGames.form.ratePreview", { rate: SOCIAL_GAMES_RATE_MOP })}
          </p>

          <button
            type="submit"
            disabled={!canConfirm}
            className={`w-full min-w-0 ${SG_CTA}`}
          >
            {t("socialGames.form.confirm")}
          </button>
        </form>
      </div>
    </div>
  );
}

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className={`mb-2 block ${SG_LABEL}`}>{label}</span>
      {children}
    </label>
  );
}

function Row({ label, value, emphasize }: { label: string; value: string; emphasize?: boolean }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-outline-variant/30 pb-3">
      <dt className={`${SG_BODY} text-on-surface-variant`}>{label}</dt>
      <dd
        className={
          emphasize
            ? "sg-font-heading font-display text-headline-sm uppercase text-primary"
            : `${SG_BODY} font-normal text-on-surface`
        }
      >
        {value}
      </dd>
    </div>
  );
}

function SuccessPanel({
  t,
  headcount,
  amountLabel,
  date,
  time,
  onDone,
}: {
  t: (key: MessageKey, vars?: Record<string, string | number>) => string;
  headcount: number;
  amountLabel: string;
  date: string;
  time: string;
  onDone: () => void;
}) {
  return (
    <div className="border border-outline-variant/40 bg-surface-container-lowest p-margin-mobile text-center md:p-8">
      <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-primary-container text-primary">
        <Check className="size-7" aria-hidden />
      </div>
      <h2 className="sg-font-heading font-display text-headline-lg uppercase text-primary">{t("socialGames.success.title")}</h2>
      <p className={`mt-3 ${SG_BODY} text-on-surface-variant`}>{t("socialGames.success.message")}</p>
      <dl className={`mx-auto mt-stack-md max-w-md space-y-2 text-left ${SG_BODY}`}>
        <Row label={t("socialGames.field.people")} value={String(headcount)} />
        <Row label={t("socialGames.field.date")} value={date} />
        <Row label={t("socialGames.field.time")} value={time} />
        <Row label={t("socialGames.payment.total")} value={amountLabel} emphasize />
      </dl>
      <button
        type="button"
        onClick={onDone}
        className={`mt-stack-lg w-full min-w-0 md:w-auto md:px-10 ${SG_CTA}`}
      >
        {t("socialGames.success.done")}
      </button>
    </div>
  );
}