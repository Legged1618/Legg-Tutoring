import Image from "next/image";
import type { SitePhotoInfo } from "@/lib/photos";

export function PhotoCredit({ photo, className = "photo-credit" }: { photo: SitePhotoInfo; className?: string }) {
  if (!photo.credit) return null;
  const c = photo.credit;
  return (
    <small className={className}>
      Photo:{" "}
      <a href={c.sourceUrl} target="_blank" rel="noopener noreferrer">
        {c.author}
      </a>
      ,{" "}
      <a href={c.licenseUrl} target="_blank" rel="noopener noreferrer license">
        {c.license}
      </a>
    </small>
  );
}

/** A framed photo with its credit line underneath (when it needs one). */
export default function SitePhoto({
  photo,
  sizes = "(max-width: 900px) 100vw, 520px",
  className = "site-photo",
}: {
  photo: SitePhotoInfo;
  sizes?: string;
  className?: string;
}) {
  return (
    <figure className={className}>
      <div className="site-photo-frame">
        <Image
          src={photo.src}
          alt={photo.alt}
          fill
          sizes={sizes}
          style={{ objectFit: "cover", objectPosition: photo.focus ?? "50% 50%" }}
        />
      </div>
      {photo.credit && (
        <figcaption>
          <PhotoCredit photo={photo} />
        </figcaption>
      )}
    </figure>
  );
}
