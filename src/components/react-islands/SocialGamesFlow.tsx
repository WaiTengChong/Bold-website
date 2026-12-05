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

const LANDING_VIDEO_BY_QUALITY: Record<LandingVideoQuality, { src: string; label: string; size: string }> = {
  "1080": { src: VIDEOS.socialGamesLanding, label: "1080p", size: "7.4 MB" },
  "720": { src: VIDEOS.socialGamesLanding720, label: "720p", size: "2.0 MB" },
};

/** Form: full width + padding on mobile; ~50% centered on md+. */
const SG_FORM_SHELL =
  "mx-auto flex w-full min-w-0 flex-col px-margin-mobile pb-stack-xl pt-stack-md md:min-h-dvh md:w-1/2 md:max-w-[50vw] md:justify-center md:px-margin-desktop md:py-stack-lg";

/** Payment/success: same horizontal width as form so the flow does not jump. */
const SG_FLOW_SHELL_NARROW =
  "mx-auto w-full min-w-0 px-margin-mobile pb-stack-xl pt-stack-md md:w-1/2 md:max-w-[50vw] md:px-margin-desktop md:pt-stack-lg";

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

function LandingBackgroundVideo({ src, muted }: { src: string; muted: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.load();
    return bindLandingVideoAutoplay(el, mutedRef.current);
  }, [src]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    applyVideoMuted(el, muted);
    if (!muted) void el.play().catch(() => undefined);
  }, [muted]);

  return (
    <video
      ref={videoRef}
      src={src}
      autoPlay
      loop
      muted={muted}
      playsInline
      preload="auto"
      disablePictureInPicture
      disableRemotePlayback
      controlsList="nodownload nofullscreen noremoteplayback"
      tabIndex={-1}
      className="sg-landing-video pointer-events-none absolute inset-0 h-full w-full select-none"
      aria-hidden
      onContextMenu={(e) => e.preventDefault()}
    />
  );
}

function LandingView({ onBook }: { onBook: () => void }) {
  const [quality, setQuality] = useState<LandingVideoQuality>("1080");
  const [soundMuted, setSoundMuted] = useState(true);
  const current = LANDING_VIDEO_BY_QUALITY[quality];
  const alternate = LANDING_VIDEO_BY_QUALITY[quality === "1080" ? "720" : "1080"];

  return (
    <section
      className="relative flex min-h-dvh w-full flex-col items-center justify-end overflow-hidden px-5 pb-[11vh] text-center md:px-margin-mobile md:pb-[9vh]"
      aria-label="Social games"
    >
      <LandingBackgroundVideo src={current.src} muted={soundMuted} />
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
        onClick={() => setQuality((q) => (q === "1080" ? "720" : "1080"))}
        className="absolute left-3 top-[max(0.75rem,env(safe-area-inset-top))] z-20 max-w-[min(calc(100%-4rem),20rem)] rounded-md border border-white/30 bg-black/55 px-3 py-2 font-sans text-left text-[11px] leading-snug text-white backdrop-blur-sm transition-colors hover:bg-black/70 md:left-4 md:top-4 md:max-w-[20rem] md:text-xs"
        aria-label={`Background video test: playing ${current.label} (${current.size}). Switch to ${alternate.label} (${alternate.size}).`}
      >
        <span className="block font-semibold uppercase tracking-wide text-white/90">Test · BG video</span>
        <span className="mt-0.5 block">
          Playing <span className="font-semibold">{current.label}</span> ({current.size}) — tap for{" "}
          <span className="font-semibold">{alternate.label}</span> ({alternate.size})
        </span>
      </button>
      <div className="relative z-10 flex w-full max-w-full flex-col items-center">
        <h1 className="mb-5 w-full max-w-full font-sans text-[48px] font-bold leading-none tracking-tight text-white md:mb-7 md:text-[72px]">
          COMING SOON
        </h1>
        <button
          type="button"
          onClick={onBook}
          className="sg-landing-cta inline-flex max-w-full shrink-0 items-center justify-center bg-primary px-8 py-3.5 text-center font-sans text-[26px] font-semibold leading-none text-on-primary whitespace-nowrap transition-opacity hover:opacity-90 md:px-14 md:py-4 md:text-[32px]"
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

  const inputClass =
    "w-full min-w-0 border border-outline-variant/60 bg-surface px-4 py-3 font-sans text-body-md outline-none focus:border-primary";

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
          <dl className="space-y-3 font-sans text-body-md">
            <Row label={t("socialGames.field.people")} value={String(safeHeadcount)} />
            <Row label={t("socialGames.payment.rate")} value={t("socialGames.payment.rateValue")} />
            <Row label={t("socialGames.payment.total")} value={amountLabel} emphasize />
          </dl>
          <p className="font-sans text-body-md text-on-surface-variant">{t("socialGames.payment.noCharge")}</p>
          <button
            type="button"
            onClick={() => setView("success")}
            className="mt-stack-md w-full min-w-0 bg-primary px-6 py-4 font-display text-headline-sm uppercase tracking-widest text-on-primary transition-opacity hover:opacity-90"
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

        <div className="mt-4 space-y-2 font-sans text-body-md text-on-surface">
          <p className="flex items-start gap-2">
            <MapPin className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            <span>
              <span className="block font-sans text-label-sm uppercase tracking-wide text-on-surface-variant">
                {t("socialGames.placeholder.venueLabel")}
              </span>
              {t(PLACEHOLDER_VENUE_KEY)}
            </span>
          </p>
          <p>
            <span className="block font-sans text-label-sm uppercase tracking-wide text-on-surface-variant">
              {t("socialGames.placeholder.locationLabel")}
            </span>
            {t(PLACEHOLDER_LOCATION_KEY)}
          </p>
          <p>
            <span className="block font-sans text-label-sm uppercase tracking-wide text-on-surface-variant">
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

          <p className="font-sans text-body-md text-on-surface-variant">
            {t("socialGames.form.ratePreview", { rate: SOCIAL_GAMES_RATE_MOP })}
          </p>

          <button
            type="submit"
            disabled={!canConfirm}
            className="w-full min-w-0 bg-primary px-6 py-4 font-display text-headline-sm uppercase tracking-widest text-on-primary transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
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
      <span className="mb-2 block font-sans text-label-sm uppercase tracking-wide text-on-surface-variant">{label}</span>
      {children}
    </label>
  );
}

function Row({ label, value, emphasize }: { label: string; value: string; emphasize?: boolean }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-outline-variant/30 pb-3">
      <dt className="text-on-surface-variant">{label}</dt>
      <dd className={emphasize ? "font-display text-headline-sm uppercase text-primary" : "font-medium text-on-surface"}>{value}</dd>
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
      <h2 className="font-display text-headline-lg uppercase text-primary">{t("socialGames.success.title")}</h2>
      <p className="mt-3 font-sans text-body-md text-on-surface-variant">{t("socialGames.success.message")}</p>
      <dl className="mx-auto mt-stack-md max-w-md space-y-2 text-left font-sans text-body-md">
        <Row label={t("socialGames.field.people")} value={String(headcount)} />
        <Row label={t("socialGames.field.date")} value={date} />
        <Row label={t("socialGames.field.time")} value={time} />
        <Row label={t("socialGames.payment.total")} value={amountLabel} emphasize />
      </dl>
      <button
        type="button"
        onClick={onDone}
        className="mt-stack-lg w-full min-w-0 bg-primary px-6 py-4 font-display text-headline-sm uppercase tracking-widest text-on-primary transition-opacity hover:opacity-90 md:w-auto md:px-10"
      >
        {t("socialGames.success.done")}
      </button>
    </div>
  );
}