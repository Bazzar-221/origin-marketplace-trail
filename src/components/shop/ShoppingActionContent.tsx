import type { ReactNode } from "react";
import { ShoppingCart } from "lucide-react";

export const shoppingActionClass =
  "relative text-sm font-medium rounded-full h-12 p-1 ps-6 pe-14 group transition-all duration-500 hover:ps-14 hover:pe-6 w-fit overflow-hidden cursor-pointer bg-black text-white hover:bg-black active:bg-black";

export function ShoppingActionContent({ children }: { children: ReactNode }) {
  return (
    <>
      <span className="relative z-10 transition-all duration-500">{children}</span>
      <div className="absolute right-1 flex h-10 w-10 items-center justify-center rounded-full bg-background text-foreground transition-all duration-500 group-hover:right-[calc(100%-44px)] group-hover:rotate-45">
        <ShoppingCart size={16} aria-hidden="true" />
      </div>
    </>
  );
}
