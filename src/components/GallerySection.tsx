import { useCallback, useEffect, useRef, useState } from "react";
import modelOne from "../assets/images/model1.png";
import modelTwo from "../assets/images/model2.png";
import modelThree from "../assets/images/model3.png";
import galleryOne from "../assets/images/gallery1.png";
import galleryTwo from "../assets/images/gallery2.png";
import galleryThree from "../assets/images/gallery3.png";
import galleryFour from "../assets/images/gallery4.png";
import galleryFive from "../assets/images/gallery5.png";
import gallerySix from "../assets/images/gallery6.png";
import gallerySeven from "../assets/images/gallery7.png";
import galleryEight from "../assets/images/gallery8.png";
import galleryNine from "../assets/images/gallery9.png";

type GalleryImage = {
  src: string;
  alt: string;
};

const galleryImages: GalleryImage[] = [
  { src: modelOne, alt: "Model wearing a black Police Zebra t-shirt" },
  { src: modelTwo, alt: "Model wearing a taupe Police Zebra t-shirt" },
  { src: modelThree, alt: "Model wearing a black Police Zebra t-shirt with striped sleeves" },
  { src: galleryOne, alt: "Model wearing a colourful Police Zebra cardigan and socks" },
  { src: galleryTwo, alt: "Model wearing a red Police Zebra graphic t-shirt" },
  { src: galleryThree, alt: "Model wearing a burgundy Police Zebra tank top" },
  { src: galleryFour, alt: "Model wearing purple Police Zebra socks" },
  { src: galleryFive, alt: "Model wearing a green Police Zebra t-shirt" },
  { src: gallerySix, alt: "Model seated with a Police Zebra tote bag" },
  { src: gallerySeven, alt: "Model wearing a black Police Zebra t-shirt" },
  { src: galleryEight, alt: "Model wearing a navy Police Zebra t-shirt" },
  { src: galleryNine, alt: "Model wearing a green Police Zebra t-shirt and cap" },
];

type GallerySectionProps = {
  title?: string;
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

  const prev = useCallback(() => {
    if (total > 0) setIndex((current) => (current - 1 + total) % total);
  }, [total]);
  const next = useCallback(() => {
    if (total > 0) setIndex((current) => (current + 1) % total);
  }, [total]);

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
  if (!image) return null;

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
          className="flex size-10 cursor-pointer items-center justify-center rounded-none text-[22px]"
        >
          <i className="ri-close-line" aria-hidden="true" />
        </button>
      </div>

      {/* Image */}
      <div
        className="relative flex min-h-0 flex-1 items-center justify-center px-4 md:px-20"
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
              className="absolute left-3 top-1/2 hidden size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/30 bg-black/40 text-[24px] text-white transition-colors hover:bg-white/15 md:flex md:left-6"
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
              className="absolute right-3 top-1/2 hidden size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/30 bg-black/40 text-[24px] text-white transition-colors hover:bg-white/15 md:flex md:right-6"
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

    if (images.length < 2) return;

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (reduceMotion) return;

    const SPEED = 35; // pixels per second
    const getLoopWidth = () => {
      const firstRepeatedImage = track.children.item(images.length);
      if (!(firstRepeatedImage instanceof HTMLElement)) return 0;

      return (
        firstRepeatedImage.getBoundingClientRect().left -
        track.getBoundingClientRect().left +
        track.scrollLeft
      );
    };
    let position = track.scrollLeft;
    let last = performance.now();
    let frame = 0;

    const tick = (now: number) => {
      const delta = (now - last) / 1000;
      last = now;

      if (!pausedRef.current) {
        const loopWidth = getLoopWidth();
        if (loopWidth > 0) {
          position = (position + SPEED * delta) % loopWidth;
          track.scrollLeft = position;
        }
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
  }, [images.length]);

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

    const firstRepeatedImage = track.children.item(images.length);
    if (!(firstRepeatedImage instanceof HTMLElement)) return;

    const loopWidth =
      firstRepeatedImage.getBoundingClientRect().left -
      track.getBoundingClientRect().left +
      track.scrollLeft;
    if (loopWidth <= 0) return;

    if (track.scrollLeft >= loopWidth) track.scrollLeft %= loopWidth;
    else if (track.scrollLeft <= 0) track.scrollLeft += loopWidth;
  };

  const looped = images.length > 1 ? [...images, ...images] : images;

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
            alt=""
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
  title = "Gallery",
  images = galleryImages,
}: GallerySectionProps) => {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const close = useCallback(() => setOpenIndex(null), []);

  if (images.length === 0) return null;

  return (
    <section className="bg-white py-14 sm:py-20" aria-label={title}>
      {/* Heading */}
      <div className="px-5 text-center">
        <h2 className="text-[28px] font-semibold uppercase leading-none tracking-[0.01em] text-(--black) sm:text-[36px]">
          {title}
        </h2>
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
                alt=""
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