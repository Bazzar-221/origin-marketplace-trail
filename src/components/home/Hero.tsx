import { useCallback, useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { toast } from "sonner";

import heroImg from "@/assets/hero.jpg.asset.json";
import coffeeImg from "@/assets/maker-coffee.jpg.asset.json";
import leatherImg from "@/assets/maker-leather.jpg.asset.json";
import weaverImg from "@/assets/maker-weaver.jpg.asset.json";
import {
  ShoppingActionContent,
  shoppingActionClass,
} from "@/components/shop/ShoppingActionContent";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  type CarouselApi,
} from "@/components/ui/carousel";
import { buttonVariants } from "@/components/ui/button";
import { currencies, currencySymbols, type Currency } from "@/lib/currency";
import { useShop, type Language } from "@/lib/shop-context";
import { cn } from "@/lib/utils";

const heroSlides = [
  {
    image: heroImg.url,
    alt: "Ethiopian artisan sharing a traditional handwoven basket",
    position: "object-[70%_center]",
  },
  {
    image: weaverImg.url,
    alt: "Ethiopian artisan weaving traditional textiles",
    position: "object-center",
  },
  {
    image: coffeeImg.url,
    alt: "Ethiopian coffee maker and coffee harvest",
    position: "object-center",
  },
  {
    image: leatherImg.url,
    alt: "Ethiopian leather craft being made by hand",
    position: "object-center",
  },
];

const languages: { id: Language; label: string }[] = [
  { id: "EN", label: "English" },
  { id: "AM", label: "አማርኛ" },
  { id: "FR", label: "Français" },
];

export function Hero() {
  const [carouselApi, setCarouselApi] = useState<CarouselApi>();
  const [activeSlide, setActiveSlide] = useState(0);
  const setApi = useCallback((api: CarouselApi) => setCarouselApi(api), []);
  const { currency, setCurrency, language, setLanguage } = useShop();

  useEffect(() => {
    if (!carouselApi) return;

    const updateActiveSlide = () => setActiveSlide(carouselApi.selectedScrollSnap());
    updateActiveSlide();
    carouselApi.on("select", updateActiveSlide);
    carouselApi.on("reInit", updateActiveSlide);

    return () => {
      carouselApi.off("select", updateActiveSlide);
      carouselApi.off("reInit", updateActiveSlide);
    };
  }, [carouselApi]);

  useEffect(() => {
    if (!carouselApi || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const intervalId = window.setInterval(() => carouselApi.scrollNext(), 5000);
    return () => window.clearInterval(intervalId);
  }, [carouselApi]);

  function chooseCurrency(value: string) {
    const next = currencies.find((item) => item === value);
    if (next) setCurrency(next);
  }

  function chooseLanguage(value: string) {
    const next = languages.find((item) => item.id === value);
    if (!next) return;
    setLanguage(next.id);
    if (next.id !== "EN") toast.info(`${next.label} is coming soon — showing English for now.`);
  }

  return (
    <section
      aria-labelledby="hero-title"
      className="relative isolate min-h-117.5 w-full overflow-hidden bg-card sm:min-h-87.5 lg:min-h-97.5"
    >
      <Carousel
        aria-label="Ethiopian craftsmanship"
        opts={{ loop: true, duration: 35 }}
        setApi={setApi}
        className="absolute inset-0"
      >
        <CarouselContent className="ml-0 h-full">
          {heroSlides.map((slide) => (
            <CarouselItem
              key={slide.image}
              className="relative min-h-117.5 basis-full pl-0 sm:min-h-87.5 lg:min-h-97.5"
            >
              <img
                src={slide.image}
                alt={slide.alt}
                width={1904}
                height={816}
                fetchPriority={slide === heroSlides[0] ? "high" : undefined}
                loading={slide === heroSlides[0] ? "eager" : "lazy"}
                className={cn("absolute inset-0 size-full object-cover", slide.position)}
              />
            </CarouselItem>
          ))}
        </CarouselContent>
      </Carousel>

      <div className="pointer-events-none absolute inset-0 z-10 bg-linear-to-r from-background/70 via-background/40 to-transparent md:via-background/20" />

      <div className="absolute top-3 right-3 z-30 flex gap-2 sm:top-4 sm:right-5">
        <label className="sr-only" htmlFor="hero-language">
          Language
        </label>
        <select
          id="hero-language"
          value={language}
          onChange={(event) => chooseLanguage(event.currentTarget.value)}
          className="h-8 cursor-pointer rounded-full border border-white/60 bg-white/85 px-3 text-xs font-medium text-foreground shadow-sm backdrop-blur focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
        >
          {languages.map((item) => (
            <option key={item.id} value={item.id}>
              {item.id}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="hero-currency">
          Currency
        </label>
        <select
          id="hero-currency"
          value={currency}
          onChange={(event) => chooseCurrency(event.currentTarget.value)}
          className="h-8 cursor-pointer rounded-full border border-white/60 bg-white/85 px-3 text-xs font-medium text-foreground shadow-sm backdrop-blur focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
        >
          {currencies.map((item: Currency) => (
            <option key={item} value={item}>
              {item} {currencySymbols[item]}
            </option>
          ))}
        </select>
      </div>
      <div className="pointer-events-none absolute inset-0 z-10 flex items-center">
        <div className="pointer-events-auto mx-auto w-full max-w-4xl px-5 py-9 text-center sm:px-8 lg:px-12">
          <p className="mb-3 text-xs font-semibold tracking-[0.2em] text-primary uppercase">
            From Ethiopia, to the world
          </p>
          <h1
            id="hero-title"
            className="mx-auto max-w-4xl text-[32px] leading-[1.08] font-bold tracking-[-0.035em] text-foreground sm:text-[44px] xl:text-[54px]"
            style={{ fontFamily: '"Raleway", sans-serif' }}
          >
            Discover Authentic
            <br />
            Crafts &amp; Products
            <br className="hidden sm:block" /> from{" "}
            <span className="text-primary italic">Ethiopia</span>
          </h1>
          <p className="mx-auto mt-4 max-w-122.5 text-[14px] leading-6 text-foreground/90 sm:text-base">
            Handmade. Sustainable. Globally loved.
          </p>
          <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              to="/marketplace"
              className={cn(buttonVariants({ variant: "default" }), shoppingActionClass)}
            >
              <div className="flex items-center gap-3">
                Explore Marketplace{" "}
                <button>
                  <ArrowRight size={16} />
                </button>
              </div>
            </Link>
            <Link
              to="/maker-stories"
              className={cn(
                buttonVariants({ variant: "outlineGold" }),
                "h-11 rounded-full px-6 text-[15px]",
              )}
            >
              Meet the Makers
            </Link>
          </div>
        </div>
      </div>

      <div className="absolute inset-x-0 bottom-6 z-20 flex items-center justify-between px-3 sm:bottom-auto sm:inset-y-1/2 sm:-translate-y-1/2 sm:px-3">
        <button
          type="button"
          aria-label="Previous hero image"
          onClick={() => carouselApi?.scrollPrev()}
          className="flex size-9 cursor-pointer items-center justify-center rounded-full border border-border bg-background/95 text-foreground shadow-sm transition hover:bg-primary hover:text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Next hero image"
          onClick={() => carouselApi?.scrollNext()}
          className="flex size-9 cursor-pointer items-center justify-center rounded-full border border-border bg-background/95 text-foreground shadow-sm transition hover:bg-primary hover:text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
        >
          <ArrowRight className="size-4" aria-hidden="true" />
        </button>
      </div>

      <div
        role="group"
        aria-label="Choose hero image"
        className="absolute bottom-1 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 sm:bottom-4"
      >
        {heroSlides.map((slide, index) => (
          <button
            key={slide.image}
            type="button"
            aria-label={`Go to hero image ${index + 1}`}
            aria-pressed={activeSlide === index}
            onClick={() => carouselApi?.scrollTo(index)}
            className={cn(
              "size-2.5 cursor-pointer rounded-full border border-background shadow-sm transition-all focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden",
              activeSlide === index ? "w-6 bg-primary" : "bg-background/80 hover:bg-primary/70",
            )}
          />
        ))}
      </div>
    </section>
  );
}
