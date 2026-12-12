import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import galleryOne from "../assets/images/apron.png";
import galleryTwo from "../assets/images/apron.png";
import galleryThree from "../assets/images/apron.png";

type GalleryImage = {
  src: string;
  alt: string;
};

const galleryImages: GalleryImage[] = [
  { src: galleryOne, alt: "Police Zebra navy hoodie" },
  { src: galleryTwo, alt: "Navy graphic t-shirt" },
  { src: galleryThree, alt: "Police Zebra striped socks" },
];

type GallerySectionProps = {
  title?: string;
  linkLabel?: string;
  linkTo?: string;
  images?: GalleryImage[];
};

/* ------------------------------------------------------------------ */
/* Lightbox                                                            */
/* ------------------------------------------------------------------ */

const Lightbox = ({
  images,
  startIndex,
  onClose,
}: {
  images: GalleryImage[];
  startIndex: number;
  onClose: () => void;
}) => {
  const [index, setIndex] = useState(startIndex);
  const touchStartX = useRef<number | null>(null);
  const total = images.length;

  const prev = useCallback(
    () => setIndex((current) => (current - 1 + total) % total),
    [total]
  );
  const next = useCallback(
    () => setIndex((current) => (current + 1) % total),
    [total]
  );

  // Lock the page behind the lightbox (works on iOS Safari too)
  useEffect(() => {
    const scrollY = window.scrollY;
    const { style } = document.body;
    const previous = {
      overflow: style.overflow,
      position: style.position,
      top: style.top,
      width: style.width,
    };

    style.overflow = "hidden";
    style.position = "fixed";
    style.top = `-${scrollY}px`;
    style.width = "100%";

    return () => {
      style.overflow = previous.overflow;
      style.position = previous.position;
      style.top = previous.top;
      style.width = previous.width;
      window.scrollTo(0, scrollY);
    };
  }, []);

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowLeft") prev();
      if (event.key === "ArrowRight") next();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, prev, next]);

  const image = images[index];

  return (
    <div
      className="fixed inset-0 z-110 flex touch-none flex-col bg-black/90 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-label="Image gallery"
      onClick={onClose}
    >
      {/* Top bar */}
      <div className="flex items-center justify-between px-5 py-4 text-white">
        <span className="text-[12px] font-semibold uppercase tracking-[0.14em]">
          {index + 1} / {total}
        </span>

        <button
          type="button"
          autoFocus
          onClick={(event) => {
            event.stopPropagation();
            onClose();
          }}
          aria-label="Close gallery"
          className="flex size-10 cursor-pointer items-center justify-center rounded-full border border-white/30 text-[22px] transition-colors hover:bg-white/10"
        >
          <i className="ri-close-line" aria-hidden="true" />
        </button>
      </div>

      {/* Image */}
      <div
        className="relative flex min-h-0 flex-1 items-center justify-center px-4 sm:px-20"
        onTouchStart={(event) => {
          touchStartX.current = event.touches[0].clientX;
        }}
        onTouchEnd={(event) => {
          if (touchStartX.current === null) return;
          const distance =
            event.changedTouches[0].clientX - touchStartX.current;
          touchStartX.current = null;

          if (Math.abs(distance) > 50) {
            if (distance > 0) prev();
            else next();
          }
        }}
      >
        <img
          key={image.src}
          src={image.src}
          alt={image.alt}
          draggable={false}
          onClick={(event) => event.stopPropagation()}
          className="max-h-full max-w-full select-none rounded-lg object-contain"
        />

        {total > 1 && (
          <>
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                prev();
              }}
              aria-label="Previous image"
              className="absolute left-3 top-1/2 flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/30 bg-black/40 text-[24px] text-white transition-colors hover:bg-white/15 sm:left-6"
            >
              <i className="ri-arrow-left-s-line" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                next();
              }}
              aria-label="Next image"
              className="absolute right-3 top-1/2 flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/30 bg-black/40 text-[24px] text-white transition-colors hover:bg-white/15 sm:right-6"
            >
              <i className="ri-arrow-right-s-line" aria-hidden="true" />
            </button>
          </>
        )}
      </div>

      {/* Thumbnails */}
      {total > 1 && (
        <div
          className="flex justify-center gap-2 px-4 py-4"
          onClick={(event) => event.stopPropagation()}
        >
          {images.map((item, thumbIndex) => (
            <button
              key={`${item.src}-${thumbIndex}`}
              type="button"
              onClick={() => setIndex(thumbIndex)}
              aria-label={`View image ${thumbIndex + 1}`}
              aria-current={thumbIndex === index}
              className={`size-12 shrink-0 cursor-pointer overflow-hidden rounded-md border-2 transition-opacity sm:size-14 ${
                thumbIndex === index
                  ? "border-white opacity-100"
                  : "border-transparent opacity-50 hover:opacity-100"
              }`}
            >
              <img
                src={item.src}
                alt=""
                className="size-full object-cover"
                draggable={false}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Mobile auto-scrolling strip                                         */
/* ------------------------------------------------------------------ */

const AutoScrollStrip = ({
  images,
  onOpen,
}: {
  images: GalleryImage[];
  onOpen: (index: number) => void;
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(false);
  const resumeTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (reduceMotion) return;

    const SPEED = 35; // pixels per second
    let position = track.scrollLeft;
    let last = performance.now();
    let frame = 0;

    const tick = (now: number) => {
      const delta = (now - last) / 1000;
      last = now;

      if (!pausedRef.current) {
        const loopWidth = track.scrollWidth / 2;
        position += SPEED * delta;
        if (position >= loopWidth) position -= loopWidth;
        track.scrollLeft = position;
      } else {
        position = track.scrollLeft;
      }

      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(resumeTimer.current);
    };
  }, []);

  // Pause while the visitor is touching or swiping, resume shortly after
  const pause = () => {
    pausedRef.current = true;
    window.clearTimeout(resumeTimer.current);
  };

  const resume = () => {
    window.clearTimeout(resumeTimer.current);
    resumeTimer.current = window.setTimeout(() => {
      pausedRef.current = false;
    }, 2000);
  };

  // Keep the loop seamless when swiping manually
  const handleScroll = () => {
    const track = trackRef.current;
    if (!track) return;

    const loopWidth = track.scrollWidth / 2;
    if (track.scrollLeft >= loopWidth) track.scrollLeft -= loopWidth;
    else if (track.scrollLeft <= 0) track.scrollLeft += loopWidth;
  };

  const looped = [...images, ...images];

  return (
    <div
      ref={trackRef}
      onTouchStart={pause}
      onTouchEnd={resume}
      onTouchCancel={resume}
      onScroll={handleScroll}
      className="flex gap-3 overflow-x-auto overscroll-x-contain [-ms-overflow-style:none] scrollbar-none md:hidden [&::-webkit-scrollbar]:hidden"
    >
      {looped.map((image, index) => (
        <button
          key={`${image.src}-${index}`}
          type="button"
          onClick={() => onOpen(index % images.length)}
          aria-label={`Open image ${(index % images.length) + 1}: ${image.alt}`}
          aria-hidden={index >= images.length}
          tabIndex={index >= images.length ? -1 : 0}
          className="aspect-3/4 w-[68vw] max-w-72 shrink-0 cursor-pointer overflow-hidden rounded-lg bg-white"
        >
          <img
            src={image.src}
            alt={image.alt}
            loading="lazy"
            draggable={false}
            className="size-full select-none object-cover"
          />
        </button>
      ))}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Section                                                             */
/* ------------------------------------------------------------------ */

const GallerySection = ({
  title = "Popular right now",
  linkLabel = "Shop latest",
  linkTo = "/shop",
  images = galleryImages,
}: GallerySectionProps) => {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const close = useCallback(() => setOpenIndex(null), []);

  return (
    <section className="bg-white py-14 sm:py-20" aria-label={title}>
      {/* Heading */}
      <div className="px-5 text-center">
        <h2 className="text-[28px] font-semibold uppercase leading-none tracking-[0.01em] text-(--black) sm:text-[36px]">
          {title}
        </h2>

        <Link
          to={linkTo}
          className="mt-4 inline-block border-b-2 border-(--navy) pb-1 text-[13px] font-semibold uppercase tracking-[0.12em] text-(--black) transition-colors hover:text-(--navy)"
        >
          {linkLabel}
        </Link>
      </div>

      <div className="mt-10 sm:mt-12">
        {/* Mobile: horizontal auto-scrolling strip */}
        <div className="pl-5 md:hidden">
          <AutoScrollStrip images={images} onOpen={setOpenIndex} />
        </div>

        {/* Desktop: three-column grid */}
        <div className="mx-auto hidden max-w-[1800px] grid-cols-3 gap-5 px-[5.5vw] md:grid">
          {images.map((image, index) => (
            <button
              key={`${image.src}-${index}`}
              type="button"
              onClick={() => setOpenIndex(index)}
              aria-label={`Open image ${index + 1}: ${image.alt}`}
              className="group aspect-3/4 cursor-zoom-in overflow-hidden rounded-lg bg-white"
            >
              <img
                src={image.src}
                alt={image.alt}
                loading="lazy"
                draggable={false}
                className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
              />
            </button>
          ))}
        </div>
      </div>

      {openIndex !== null && (
        <Lightbox images={images} startIndex={openIndex} onClose={close} />
      )}
    </section>
  );
};

export default GallerySection;