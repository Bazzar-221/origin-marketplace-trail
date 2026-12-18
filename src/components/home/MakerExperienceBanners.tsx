import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Leaf, Play } from "lucide-react";

import leatherMakerImg from "@/assets/maker-leather.jpg.asset.json";
import weaverImg from "@/assets/maker-weaver.jpg.asset.json";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type BannerVariant = "meet" | "support";

export function MakerExperienceBanners({ variant }: { variant: BannerVariant }) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const isMeet = variant === "meet";
  const image = isMeet ? weaverImg.url : leatherMakerImg.url;

  return (
    <>
      <section
        id={isMeet ? undefined : "support-local-artisans"}
        aria-labelledby={isMeet ? "meet-makers-title" : "support-artisans-title"}
        className={cn(
          "group relative isolate grid min-h-56 overflow-hidden rounded-2xl shadow-card md:min-h-64 md:grid-cols-[0.85fr_1.15fr]",
          isMeet ? "bg-[#171717] text-[#F8F5EF]" : "bg-forest-deep text-primary-foreground",
        )}
      >
        <img
          src={image}
          alt={isMeet ? "A weaver working at a traditional loom" : "A leather artisan at work"}
          width={1200}
          height={700}
          loading="lazy"
          className="absolute inset-0 -z-20 size-full object-cover transition-transform duration-700 group-hover:scale-[1.02] md:left-[34%] md:w-[66%]"
        />
        <div
          className={cn(
            "absolute inset-0 -z-10 bg-linear-to-r",
            isMeet
              ? "from-[#171717] via-[#171717]/90 to-[#171717]/20 md:via-[#171717]/85 md:to-[#171717]/10"
              : "from-forest-deep via-forest-deep/90 to-forest-deep/25 md:via-forest-deep/85",
          )}
        />
        <Leaf
          className="absolute -top-8 left-[30%] -z-10 size-64 rotate-12 text-white/10"
          strokeWidth={0.65}
          aria-hidden="true"
        />

        <div className="relative z-10 flex min-h-56 flex-col items-start justify-center p-6 sm:p-8 md:min-h-64 md:p-10">
          <p
            className={cn(
              "text-[11px] font-semibold tracking-[0.2em] uppercase",
              isMeet ? "text-[#C99A3B]" : "text-gold",
            )}
          >
            {isMeet ? "Crafted by hand, carried forward" : "A marketplace with purpose"}
          </p>
          <h2
            id={isMeet ? "meet-makers-title" : "support-artisans-title"}
            className={cn(
              "mt-2 max-w-lg font-display text-3xl leading-tight font-semibold sm:text-4xl",
              isMeet && "text-[#F8F5EF]",
            )}
          >
            {isMeet ? "Meet the Makers" : "Support Local Artisans"}
          </h2>
          <p
            className={cn(
              "mt-2 max-w-md text-sm leading-6 sm:text-base",
              isMeet ? "text-[#D6D2CA]" : "text-primary-foreground/85",
            )}
          >
            {isMeet
              ? "Discover the people, places and traditions behind independent Ethiopian crafts."
              : "Explore the hands and heritage behind each piece, and discover makers on their own terms."}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Link
              to="/maker-stories"
              className={cn(
                buttonVariants({ variant: "gold" }),
                "h-10 rounded-full px-5 text-sm",
                isMeet && "bg-[#D4A548] text-[#171717] hover:bg-[#C99A3B] hover:text-[#171717]",
              )}
            >
              {isMeet ? "Explore Stories" : "Meet the Artisans"}
              <ArrowRight aria-hidden="true" />
            </Link>
            {isMeet && (
              <button
                type="button"
                onClick={() => setPreviewOpen(true)}
                aria-label="Open maker story preview"
                className="flex size-11 cursor-pointer items-center justify-center rounded-full border border-[#C99A3B]/70 bg-[#171717]/35 text-[#D4A548] backdrop-blur transition hover:scale-105 hover:border-[#D4A548] hover:bg-[#252321]/80 focus-visible:ring-2 focus-visible:ring-[#D4A548] focus-visible:outline-hidden"
              >
                <Play className="ml-0.5 size-4 fill-current" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </section>

      {isMeet && (
        <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
          <DialogContent className="max-h-[90vh] w-[min(94vw,760px)] overflow-y-auto p-5 sm:p-7">
            <DialogHeader className="pr-8 text-left">
              <DialogTitle className="font-display text-2xl">
                A glimpse into the workshop
              </DialogTitle>
              <DialogDescription>
                Meet the people and traditions behind Ethiopian craft.
              </DialogDescription>
            </DialogHeader>
            <img
              src={weaverImg.url}
              alt="A weaver working at a traditional loom"
              width={1200}
              height={700}
              className="aspect-video w-full rounded-xl object-cover"
            />
            <p className="text-sm leading-6 text-muted-foreground">
              Video stories are not available in this preview yet. Explore the maker profiles for
              written stories about their work and craft.
            </p>
            <Link
              to="/maker-stories"
              onClick={() => setPreviewOpen(false)}
              className={cn(buttonVariants({ variant: "default" }), "h-10 w-fit rounded-full px-5")}
            >
              Read Maker Stories
              <ArrowRight aria-hidden="true" />
            </Link>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
