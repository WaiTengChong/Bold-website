import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { MessageKey } from "@/lib/i18n";
import { Check, ChevronLeft, ChevronRight, MapPin, Minus, Plus, Users, Volume2, VolumeX } from "lucide-react";
import { SOCIAL_GAMES_DEFAULT_DIAL_CODE, SOCIAL_GAMES_PHONE_DIAL_CODES } from "@/lib/phone-codes";
import { SOCIAL_GAMES_GALLERY, SOCIAL_GAMES_LANDING_VIDEO_OPTIONS, VIDEOS } from "@/lib/photos";
import { apiBaseUrl, apiEnabled } from "@/lib/api-client";
import { socialGamesAmountMop, SOCIAL_GAMES_RATE_MOP } from "@/lib/social-games-pricing";
import {
  findDemoSlot,
  SOCIAL_GAMES_DEMO_BOOKED_SEATS,
  SOCIAL_GAMES_DEMO_SLOTS,
  SOCIAL_GAMES_SESSION_CAPACITY,
  socialGamesRemainingSeats,
  type SocialGamesDemoSlot,
} from "@/lib/social-games-demo-slots";
import { useLocale } from "@/lib/use-locale";

type View = "landing" | "form" | "payment" | "success";
type FormStep = 1 | 2;

const PLACEHOLDER_VENUE_KEY = "socialGames.placeholder.venue" as const;
const PLACEHOLDER_LOCATION_KEY = "socialGames.placeholder.location" as const;

const REMAINING_OPEN = socialGamesRemainingSeats();

/** Form: full width + padding on mobile; ~70% centered on md+. */
const SG_FORM_SHELL =
  "mx-auto flex w-full min-w-0 flex-col px-margin-mobile pb-stack-xl pt-stack-md md:min-h-dvh md:w-[70%] md:max-w-[70vw] md:justify-center md:px-margin-desktop md:py-stack-lg";

/** Payment/success: same horizontal width as form so the flow does not jump. */
const SG_FLOW_SHELL_NARROW =
  "mx-auto w-full min-w-0 px-margin-mobile pb-stack-xl pt-stack-md md:w-[70%] md:max-w-[70vw] md:px-margin-desktop md:pt-stack-lg";

const SG_CTA =
  "sg-cta bg-primary px-6 py-4 font-display text-headline-sm uppercase tracking-widest text-on-primary";

const SG_BODY = "sg-font-body font-sans text-body-md font-light";
const SG_LABEL = "sg-font-body font-sans text-label-sm uppercase tracking-wide text-on-surface-variant";

function stripPhone(value: string): string {
  return value.replace(/\s/g, "");
}

function step2Complete(headcount: number, phone: string, remaining: number): boolean {
  const digits = stripPhone(phone);
  return headcount >= 1 && headcount <= remaining && /^\d{6,15}$/.test(digits);
}

const SG_SEAT_SELECTED =
  "border-[#8B1538]/50 bg-[#8B1538] text-white";

function formatSlotDate(slot: SocialGamesDemoSlot, locale: "en" | "zh"): string {
  const tag = locale === "zh" ? "zh-Hant" : "en";
  return new Intl.DateTimeFormat(tag, { weekday: "short", month: "short", day: "numeric", year: "numeric" }).format(
    new Date(`${slot.dateIso}T12:00:00`),
  );
}

function formatSlotTime(time24: string, locale: "en" | "zh"): string {
  const [h, m] = time24.split(":").map((x) => Number.parseInt(x, 10));
  const d = new Date();
  d.setHours(h, m, 0, 0);
  const tag = locale === "zh" ? "zh-Hant" : "en";
  return new Intl.DateTimeFormat(tag, { hour: "numeric", minute: "2-digit" }).format(d);
}

/** Locked display format per Cut 2026-12-08 — spaces inside parentheses. */
function formatSlotOccupancy(booked: number, capacity: number): string {
  return `( ${booked}/${capacity} )`;
}

function applyVideoMuted(el: HTMLVideoElement, muted: boolean): void {
  el.muted = muted;
  el.defaultMuted = muted;
  if (muted) el.setAttribute("muted", "");
  else el.removeAttribute("muted");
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
    if (!el.paused && el.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && el.currentTime > 0) return;
    void el.play().catch(() => undefined);
  };

  const events = ["loadedmetadata", "loadeddata", "canplay", "canplaythrough", "playing"] as const;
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

function LandingBackgroundVideo({ muted, src }: { muted: boolean; src: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const mutedRef = useRef(muted);
  const [framePainted, setFramePainted] = useState(false);
  mutedRef.current = muted;

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    setFramePainted(false);
    el.load();
    const cleanupPainted = bindVideoFramePainted(el, () => setFramePainted(true));
    const cleanupAutoplay = bindLandingVideoAutoplay(el, mutedRef.current);
    return () => {
      cleanupPainted();
      cleanupAutoplay();
    };
  }, [src]);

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
        src={src}
        poster={VIDEOS.socialGamesLandingPoster}
        autoPlay
        loop
        muted={muted}
        playsInline
        preload="auto"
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

function LandingView({ onBook }: { onBook: () => void }) {
  const [soundMuted, setSoundMuted] = useState(true);
  const [landingVideoSrc, setLandingVideoSrc] = useState<string>(VIDEOS.socialGamesLanding);

  return (
    <section
      className="relative flex min-h-dvh w-full flex-col items-center justify-end overflow-hidden px-5 pb-[11vh] text-center md:px-margin-mobile md:pb-[9vh]"
      aria-label="Social games"
    >
      <LandingBackgroundVideo muted={soundMuted} src={landingVideoSrc} />
      <label className="absolute left-3 top-[max(0.75rem,env(safe-area-inset-top))] z-20 hidden max-w-[min(22rem,calc(100vw-6rem))] flex-col gap-1 md:left-4 md:top-4 md:flex">
        <span className="sg-font-body text-left text-[10px] font-light uppercase tracking-wide text-white/80">
          Landing video (desktop review)
        </span>
        <select
          value={landingVideoSrc}
          onChange={(e) => setLandingVideoSrc(e.target.value)}
          className="sg-font-body w-full cursor-pointer rounded-md border border-white/35 bg-black/55 px-2 py-1.5 text-left text-xs font-light text-white shadow-sm backdrop-blur-sm transition-colors hover:bg-black/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
          aria-label="Compare Social Games landing background videos"
        >
          {SOCIAL_GAMES_LANDING_VIDEO_OPTIONS.map((opt) => (
            <option key={opt.src} value={opt.src} className="bg-[#0d2b20] text-white">
              {opt.label}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        onClick={() => setSoundMuted((m) => !m)}
        className="sg-landing-sound-toggle absolute right-3 top-[max(0.75rem,env(safe-area-inset-top))] z-20 flex shrink-0 items-center justify-center border border-white/35 bg-black/55 text-white shadow-sm backdrop-blur-sm transition-colors hover:bg-black/70 md:right-4 md:top-4"
        aria-label={soundMuted ? "Play background music" : "Mute background music"}
        aria-pressed={!soundMuted}
      >
        {soundMuted ? <VolumeX className="size-5" aria-hidden /> : <Volume2 className="size-5" aria-hidden />}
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
          <span>Book Social Games</span>
          <span className="ml-2 inline-block font-bold text-[30px] leading-none md:text-[36px]">→</span>
        </button>
      </div>
    </section>
  );
}

function SocialGamesGallery({
  t,
}: {
  t: (key: MessageKey, vars?: Record<string, string | number>) => string;
}) {
  const [index, setIndex] = useState(0);
  const count = SOCIAL_GAMES_GALLERY.length;
  const current = SOCIAL_GAMES_GALLERY[index]!;

  const go = (delta: number) => {
    setIndex((i) => (i + delta + count) % count);
  };

  return (
    <div className="min-w-0">
      <div className="relative overflow-hidden rounded-2xl border border-outline-variant/40">
        <img
          src={current.src}
          alt={current.alt}
          className="aspect-[16/10] w-full object-cover"
          style={current.objectPosition ? { objectPosition: current.objectPosition } : undefined}
          loading="eager"
        />
        {count > 1 ? (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              className="absolute left-2 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full border border-outline-variant/50 bg-surface/90 text-on-surface shadow-sm backdrop-blur-sm transition-colors hover:bg-surface md:left-3 md:size-11"
              aria-label={t("socialGames.gallery.prev")}
            >
              <ChevronLeft className="size-5" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              className="absolute right-2 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full border border-outline-variant/50 bg-surface/90 text-on-surface shadow-sm backdrop-blur-sm transition-colors hover:bg-surface md:right-3 md:size-11"
              aria-label={t("socialGames.gallery.next")}
            >
              <ChevronRight className="size-5" aria-hidden />
            </button>
          </>
        ) : null}
      </div>
      {count > 1 ? (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {SOCIAL_GAMES_GALLERY.map((img, i) => (
            <button
              key={`${img.src}-${i}`}
              type="button"
              onClick={() => setIndex(i)}
              className={`shrink-0 overflow-hidden rounded-xl border-2 transition-colors ${i === index ? "border-primary" : "border-transparent opacity-70 hover:opacity-100"}`}
              aria-label={img.alt}
              aria-current={i === index ? "true" : undefined}
            >
              <img
                src={img.src}
                alt=""
                className="size-14 object-cover md:size-16"
                style={img.objectPosition ? { objectPosition: img.objectPosition } : undefined}
                loading="lazy"
              />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function VenueBlock({
  t,
}: {
  t: (key: MessageKey, vars?: Record<string, string | number>) => string;
}) {
  return (
    <div className={`mt-4 space-y-2 ${SG_BODY} text-on-surface`}>
      <p className="flex items-start gap-2">
        <MapPin className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
        <span>
          <span className={`block ${SG_LABEL}`}>{t("socialGames.placeholder.venueLabel")}</span>
          {t(PLACEHOLDER_VENUE_KEY)}
        </span>
      </p>
      <p>
        <span className={`block ${SG_LABEL}`}>{t("socialGames.placeholder.locationLabel")}</span>
        {t(PLACEHOLDER_LOCATION_KEY)}
      </p>
    </div>
  );
}

function SeatMap({
  bookedCount,
  selectedOpenCount,
  t,
}: {
  bookedCount: number;
  selectedOpenCount: number;
  t: (key: MessageKey, vars?: Record<string, string | number>) => string;
}) {
  const seats = useMemo(() => {
    const list: ("booked" | "open" | "selected")[] = [];
    let openIndex = 0;
    for (let i = 0; i < SOCIAL_GAMES_SESSION_CAPACITY; i++) {
      if (i < bookedCount) {
        list.push("booked");
      } else if (openIndex < selectedOpenCount) {
        list.push("selected");
        openIndex++;
      } else {
        list.push("open");
        openIndex++;
      }
    }
    return list;
  }, [bookedCount, selectedOpenCount]);

  return (
    <div className="min-w-0">
      <p className={`mb-3 ${SG_LABEL}`}>{t("socialGames.seats.title")}</p>
      <div className="grid grid-cols-4 gap-2 sm:gap-3" role="list" aria-label={t("socialGames.seats.title")}>
        {seats.map((state, i) => (
          <div
            key={i}
            role="listitem"
            className={`flex aspect-square min-w-0 items-center justify-center rounded-lg border text-label-sm font-medium ${
              state === "booked"
                ? "border-outline-variant/40 bg-outline-variant/25 text-on-surface-variant"
                : state === "selected"
                  ? SG_SEAT_SELECTED
                  : "border-primary/35 bg-primary-container/40 text-primary"
            }`}
            aria-label={
              state === "booked"
                ? t("socialGames.seats.booked")
                : state === "selected"
                  ? t("socialGames.seats.open")
                  : t("socialGames.seats.open")
            }
          >
            <span className="sr-only">
              {state === "booked" ? t("socialGames.seats.booked") : t("socialGames.seats.open")}
            </span>
            {i + 1}
          </div>
        ))}
      </div>
      <p className={`mt-3 ${SG_BODY} text-on-surface-variant`}>
        {t("socialGames.form.headcountMax", { max: REMAINING_OPEN })}
      </p>
    </div>
  );
}

export default function SocialGamesFlow() {
  const { t, locale } = useLocale();
  const [view, setView] = useState<View>("landing");
  const [formStep, setFormStep] = useState<FormStep>(1);
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [headcount, setHeadcount] = useState(1);
  const [dialCode, setDialCode] = useState(SOCIAL_GAMES_DEFAULT_DIAL_CODE);
  const [phone, setPhone] = useState("");

  const selectedSlot = findDemoSlot(selectedSlotId);
  const date = selectedSlot?.dateIso ?? "";
  const time = selectedSlot?.time24 ?? "";

  const safeHeadcount = headcount >= 1 ? headcount : 0;
  const amountMop = socialGamesAmountMop(safeHeadcount);
  const headcountAtMin = headcount <= 1;
  const headcountAtMax = headcount >= REMAINING_OPEN;

  const canConfirmStep2 = useMemo(
    () => step2Complete(headcount, phone, REMAINING_OPEN),
    [headcount, phone],
  );

  const amountLabel =
    locale === "zh" ? t("socialGames.payment.amountZh", { amount: amountMop }) : t("socialGames.payment.amountEn", { amount: amountMop });

  const inputClass = `w-full min-w-0 border border-outline-variant/60 bg-surface px-4 py-3 ${SG_BODY} outline-none focus:border-primary`;

  const resetBooking = () => {
    setHeadcount(1);
    setDialCode(SOCIAL_GAMES_DEFAULT_DIAL_CODE);
    setPhone("");
    setSelectedSlotId(null);
    setFormStep(1);
  };

  if (view === "landing") {
    return <LandingView onBook={() => setView("form")} />;
  }

  if (view === "success") {
    const sessionDate = selectedSlot ? formatSlotDate(selectedSlot, locale) : date;
    const sessionTime = selectedSlot ? formatSlotTime(selectedSlot.time24, locale) : time;
    return (
      <div className={SG_FLOW_SHELL_NARROW}>
        <SuccessPanel
          headcount={safeHeadcount}
          amountLabel={amountLabel}
          date={sessionDate}
          time={sessionTime}
          t={t}
          onDone={() => {
            resetBooking();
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
            onClick={() => {
              void (async () => {
                if (apiEnabled() && selectedSlot && phone.trim()) {
                  await fetch(`${apiBaseUrl()}/social-games/bookings`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      sessionId: selectedSlot.id,
                      guestName: `Guest ${phone.trim()}`,
                      dialCode,
                      phone: phone.replace(/\s/g, ""),
                      partySize: safeHeadcount,
                    }),
                  });
                }
                setView("success");
              })();
            }}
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
        <SocialGamesGallery t={t} />
        <VenueBlock t={t} />

        {formStep === 1 ? (
          <div className="mt-stack-md min-w-0">
            <p className={`mb-4 ${SG_LABEL}`}>{t("socialGames.form.step1Hint")}</p>
            <div className="space-y-2" role="radiogroup" aria-label={t("socialGames.form.step1Hint")}>
              {SOCIAL_GAMES_DEMO_SLOTS.map((slot) => {
                const selected = selectedSlotId === slot.id;
                const dateLabel = formatSlotDate(slot, locale);
                const timeLabel = formatSlotTime(slot.time24, locale);
                const slotBooked = SOCIAL_GAMES_DEMO_BOOKED_SEATS;
                const slotCapacity = SOCIAL_GAMES_SESSION_CAPACITY;
                const occupancyVisible = formatSlotOccupancy(slotBooked, slotCapacity);
                return (
                  <label
                    key={slot.id}
                    className={`flex cursor-pointer flex-wrap items-center justify-between gap-2 border px-4 py-3 transition-colors ${selected ? "border-primary bg-primary-container/30" : "border-outline-variant/50 bg-surface hover:border-outline-variant"}`}
                  >
                    <span className={`min-w-0 ${SG_BODY}`}>
                      <span className="block font-normal text-on-surface">{dateLabel}</span>
                      <span className="flex flex-wrap items-center gap-1.5 text-on-surface-variant">
                        <span>{timeLabel}</span>
                        <span
                          className="inline-flex items-center gap-1"
                          aria-label={t("socialGames.form.slotOccupancy", {
                            booked: slotBooked,
                            capacity: slotCapacity,
                          })}
                        >
                          <Users className="size-4 shrink-0 text-on-surface-variant" aria-hidden />
                          <span>{occupancyVisible}</span>
                        </span>
                      </span>
                    </span>
                    <input
                      type="radio"
                      name="sg-demo-slot"
                      className="size-4 shrink-0 accent-primary"
                      checked={selected}
                      onChange={() => setSelectedSlotId(slot.id)}
                    />
                  </label>
                );
              })}
            </div>
            <button
              type="button"
              disabled={!selectedSlotId}
              onClick={() => setFormStep(2)}
              className={`mt-stack-md w-full min-w-0 disabled:cursor-not-allowed disabled:opacity-45 ${SG_CTA}`}
            >
              {t("socialGames.form.next")}
            </button>
          </div>
        ) : (
          <form
            className="mt-stack-md min-w-0 space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              if (canConfirmStep2) setView("payment");
            }}
          >
            <p className={SG_LABEL}>{t("socialGames.form.step2Hint")}</p>
            {selectedSlot ? (
              <div className={`border border-outline-variant/40 bg-surface px-4 py-3 ${SG_BODY}`}>
                <span className={`block ${SG_LABEL}`}>{t("socialGames.form.selectedSession")}</span>
                <span className="text-on-surface">
                  {formatSlotDate(selectedSlot, locale)} · {formatSlotTime(selectedSlot.time24, locale)}
                </span>
              </div>
            ) : null}

            <SeatMap
              bookedCount={SOCIAL_GAMES_DEMO_BOOKED_SEATS}
              selectedOpenCount={headcount}
              t={t}
            />

            <Field label={t("socialGames.field.people")} htmlFor="sg-people-count">
              <div
                id="sg-people-count"
                className="flex min-w-0 items-stretch border border-outline-variant/60 bg-surface"
                role="group"
                aria-label={t("socialGames.field.people")}
              >
                <button
                  type="button"
                  disabled={headcountAtMin}
                  onClick={() => setHeadcount((n) => Math.max(1, n - 1))}
                  className="flex w-14 shrink-0 items-center justify-center border-r border-outline-variant/60 text-on-surface transition-opacity disabled:cursor-not-allowed disabled:opacity-35"
                  aria-label="-"
                >
                  <Minus className="size-5" aria-hidden />
                </button>
                <div
                  className={`flex min-w-0 flex-1 items-center justify-center py-3 ${SG_BODY} font-normal text-on-surface`}
                  aria-live="polite"
                  aria-atomic="true"
                >
                  {headcount}
                </div>
                <button
                  type="button"
                  disabled={headcountAtMax}
                  onClick={() => setHeadcount((n) => Math.min(REMAINING_OPEN, n + 1))}
                  className="flex w-14 shrink-0 items-center justify-center border-l border-outline-variant/60 text-on-surface transition-opacity disabled:cursor-not-allowed disabled:opacity-35"
                  aria-label="+"
                >
                  <Plus className="size-5" aria-hidden />
                </button>
              </div>
            </Field>
            <Field label={t("socialGames.field.phone")} htmlFor="sg-phone">
              <div className="flex min-w-0 gap-0">
                <select
                  id="sg-dial-code"
                  className={`w-[5.5rem] shrink-0 border border-outline-variant/60 border-r-0 bg-surface px-2 py-3 ${SG_BODY} outline-none focus:border-primary`}
                  value={dialCode}
                  onChange={(e) => setDialCode(e.target.value)}
                  autoComplete="tel-country-code"
                  aria-label={t("socialGames.field.phone")}
                >
                  {SOCIAL_GAMES_PHONE_DIAL_CODES.map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </select>
                <input
                  id="sg-phone"
                  type="tel"
                  autoComplete="tel-national"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={t("socialGames.field.phonePlaceholder")}
                  className={`min-w-0 flex-1 ${inputClass}`}
                  required
                />
              </div>
            </Field>

            <p className={`${SG_BODY} text-on-surface-variant`}>
              {t("socialGames.form.ratePreview", { rate: SOCIAL_GAMES_RATE_MOP })}
            </p>

            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => setFormStep(1)}
                className={`w-full min-w-0 border border-outline-variant/60 bg-surface px-6 py-4 font-display text-headline-sm uppercase tracking-widest text-on-surface sm:flex-1`}
              >
                {t("socialGames.form.back")}
              </button>
              <button
                type="submit"
                disabled={!canConfirmStep2}
                className={`w-full min-w-0 disabled:cursor-not-allowed disabled:opacity-45 sm:flex-1 ${SG_CTA}`}
              >
                {t("socialGames.form.confirm")}
              </button>
            </div>
          </form>
        )}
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