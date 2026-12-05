import { withBase } from "@/lib/utils";

/** Brand photography from UI/Photo — served from /public/photos */
export const PHOTOS = {
  brandLogo: withBase("/photos/brand-logo.webp"),
  facilityInterior: withBase("/photos/facility-interior.webp"),
  facilityCollage: withBase("/photos/facility-collage.webp"),
} as const;

/** Placeholder gallery for Social Games booking (in-repo BOLD facility photos only). */
export const SOCIAL_GAMES_GALLERY: GalleryImage[] = [
  {
    src: PHOTOS.facilityInterior,
    alt: "Indoor pickleball facility interior",
  },
  {
    src: PHOTOS.facilityCollage,
    alt: "Championship court at BOLD",
    objectPosition: "100% 0%",
  },
  {
    src: PHOTOS.facilityCollage,
    alt: "Reception lounge seating",
    objectPosition: "0% 0%",
  },
  {
    src: PHOTOS.facilityCollage,
    alt: "Social lounge and café area",
    objectPosition: "0% 100%",
  },
];

export const VIDEOS = {
  socialGamesLanding: withBase("/videos/social-games-landing.mp4"),
  socialGamesLandingPoster: withBase("/videos/social-games-landing-poster.jpg"),
} as const;

export type GalleryImage = {
  src: string;
  alt: string;
  objectPosition?: string;
};

/** Six crops from the facility collage for the Bold Life grid */
export const HOMEPAGE_GALLERY: GalleryImage[] = [
  {
    src: PHOTOS.facilityCollage,
    alt: "BOLD reception lounge with branded seating and pillar signage",
    objectPosition: "0% 0%",
  },
  {
    src: PHOTOS.facilityCollage,
    alt: "Indoor championship pickleball court with BOLD branding",
    objectPosition: "100% 0%",
  },
  {
    src: PHOTOS.facilityCollage,
    alt: "Premium locker room with wood bench and branded apparel",
    objectPosition: "100% 35%",
  },
  {
    src: PHOTOS.facilityCollage,
    alt: "Pro shop pegboard with BOLD paddles and merchandise",
    objectPosition: "50% 35%",
  },
  {
    src: PHOTOS.facilityCollage,
    alt: "Café and social lounge with communal seating",
    objectPosition: "0% 100%",
  },
  {
    src: PHOTOS.facilityCollage,
    alt: "Play Hard Stay Humble motivational wall at BOLD",
    objectPosition: "50% 65%",
  },
];
