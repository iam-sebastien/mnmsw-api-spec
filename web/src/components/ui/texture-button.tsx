// Adapted from Cult UI's MIT TextureButton, discovered via 21st.dev.
// Retains its layered surface; uses local tokens and preserves anchors with Radix Slot.
import { cloneElement, forwardRef, isValidElement, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const textureVariants = cva("texture-button", {
  variants: { variant: { primary: "texture-button--primary", secondary: "texture-button--secondary" } },
  defaultVariants: { variant: "primary" },
});

type TextureButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof textureVariants> & { asChild?: boolean };

export const TextureButton = forwardRef<HTMLButtonElement, TextureButtonProps>(function TextureButton(
  { asChild = false, children, className, variant, ...props }, ref,
) {
  const Component = asChild ? Slot : "button";
  const content = asChild && isValidElement<{ children: ReactNode }>(children)
    ? cloneElement(children, { children: <span className="texture-button__inner">{children.props.children}</span> })
    : <span className="texture-button__inner">{children}</span>;
  return <Component ref={ref} className={cn(textureVariants({ variant }), className)} {...props}>{content}</Component>;
});
