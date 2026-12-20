// shadcn/ui Button (https://ui.shadcn.com, MIT), restyled with this site's tokens: square corners, small caps.
import type { ComponentProps } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex min-h-11 items-center justify-between gap-3 rounded-[2px] border px-4 py-2 text-xs tracking-[0.04em] transition-[background-color,border-color,transform] duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-safe:hover:-translate-y-0.5 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "border-primary bg-primary font-bold text-primary-foreground hover:bg-primary-hover",
        outline: "border-border bg-background/30 text-foreground hover:border-primary/60",
        link: "min-h-0 border-transparent px-0 py-0 text-primary hover:text-foreground motion-safe:hover:translate-y-0",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

type ButtonProps = ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean };

export function Button({ className, variant, asChild = false, ...props }: ButtonProps) {
  const Component = asChild ? Slot : "button";
  return <Component data-slot="button" className={cn(buttonVariants({ variant }), className)} {...props} />;
}
