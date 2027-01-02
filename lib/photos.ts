/**
 * Every photo on the marketing pages, in one place.
 *
 * To swap a photo: drop the file in /public/photos and change `src` here.
 * Ed's own photos don't need a credit. Photos from Wikimedia Commons are
 * under Creative Commons licenses that require a visible credit and a link
 * to the license, which <SitePhoto> prints under the image.
 *
 * A slot set to null shows its placeholder instead.
 */
export type SitePhotoInfo = {
  src: string;
  alt: string;
  width: number;
  height: number;
  /** CSS object-position, for steering the crop. */
  focus?: string;
  credit?: {
    author: string;
    /** The photo's page on Wikimedia Commons (or wherever it came from). */
    sourceUrl: string;
    license: string;
    licenseUrl: string;
  };
};

/** Ed's headshot: homepage "Hi, I'm Ed Legg" slide, About teaser, About page. Square crop works best. */
export const PORTRAIT: SitePhotoInfo | null = null;

/** Wide regional photo behind the "Based in Roanoke" band on the homepage. */
export const REGION_BAND: SitePhotoInfo | null = {
  src: "/photos/roanoke-from-mill-mountain-dusk.jpg",
  alt: "Roanoke at dusk from Mill Mountain, with the city lights and the Blue Ridge behind",
  width: 1920,
  height: 1301,
  focus: "50% 35%",
  credit: {
    author: "Joe Ravi",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Roanoke_City_(Virginia)_from_Mill_Mountain_Star_at_Dusk.jpg",
    license: "CC BY-SA 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
  },
};

/**
 * About page, next to "Background". Placeholder until Ed has a photo of
 * himself at work or doing something outside math.
 */
export const ABOUT_BACKGROUND: SitePhotoInfo | null = {
  src: "/photos/downtown-roanoke.jpg",
  alt: "Downtown Roanoke with the Hotel Roanoke, Wells Fargo Tower and the mountains behind",
  width: 1920,
  height: 1280,
  focus: "60% 50%",
  credit: {
    author: "Farragutful",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Downtown_Roanoke,_Virginia_01.jpg",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
  },
};
