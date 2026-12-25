import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef } from "react";
import { Link } from "react-router-dom";
import type { MediaSummary } from "../lib/types";
import { MediaCard } from "./MediaCard";

interface MediaRowProps {
  title: string;
  subtitle?: string;
  items: MediaSummary[];
  seeAllTo?: string;
}

export function MediaRow({ title, subtitle, items, seeAllTo }: MediaRowProps) {
  const scroller = useRef<HTMLDivElement>(null);

  if (!items.length) return null;

  function slide(dir: -1 | 1) {
    scroller.current?.scrollBy({ left: dir * 640, behavior: "smooth" });
  }

  return (
    <section className="group/row relative space-y-4">
      <div className="flex items-end justify-between gap-4 px-4 sm:px-8">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">{title}</h2>
          {subtitle ? <p className="mt-0.5 text-xs text-ink-muted sm:text-sm">{subtitle}</p> : null}
        </div>
        {seeAllTo ? (
          <Link to={seeAllTo} className="text-sm font-medium text-apple-blue transition hover:underline">
            See All
          </Link>
        ) : null}
      </div>

      <div className="relative">
        <button
          type="button"
          onClick={() => slide(-1)}
          aria-label="Scroll left"
          className="absolute left-2 top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/75 text-ink opacity-0 backdrop-blur-xl transition hover:bg-black group-hover/row:opacity-100 md:flex"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <div
          ref={scroller}
          className="no-scrollbar flex gap-4 overflow-x-auto px-4 pb-2 sm:px-8"
        >
          {items.map((item) => (
            <div key={`${item.kind}-${item.id}`} className="w-[164px] shrink-0 sm:w-[196px]">
              <MediaCard item={item} />
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => slide(1)}
          aria-label="Scroll right"
          className="absolute right-2 top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/75 text-ink opacity-0 backdrop-blur-xl transition hover:bg-black group-hover/row:opacity-100 md:flex"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
    </section>
  );
}
