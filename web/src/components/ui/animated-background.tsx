// Adapted from Motion Primitives by ibelick (MIT), discovered via 21st.dev.
// Source and license: docs/ui-component-attribution.md.
import { Children, cloneElement, useId, useState, type HTMLAttributes, type ReactElement } from "react";
import { LazyMotion } from "motion/react";
import * as m from "motion/react-m";
import { cn } from "@/lib/utils";

type ItemProps = HTMLAttributes<HTMLElement> & { "data-id": string; disabled?: boolean };

interface AnimatedBackgroundProps {
  children: ReactElement<ItemProps>[];
  value?: string | null;
  enableHover?: boolean;
  reducedMotion?: boolean;
  className?: string;
}

const loadFeatures = () => import("./motion-features").then((module) => module.default);

/** A controlled selection or pointer-hover highlight; native child events always keep working. */
export function AnimatedBackground({ children, value = null, enableHover = false, reducedMotion = false, className }: AnimatedBackgroundProps) {
  const id = useId();
  const [hovered, setHovered] = useState<string | null>(null);
  const [keyboard, setKeyboard] = useState(false);
  const active = enableHover ? hovered ?? value : value;

  return <LazyMotion features={loadFeatures} strict>{Children.map(children, (child) => {
    const item = child.props["data-id"];
    return cloneElement(child, {
      className: cn("animated-background-item", child.props.className),
      onPointerEnter(event) {
        child.props.onPointerEnter?.(event);
        if (event.pointerType === "mouse" && !child.props.disabled) {
          setKeyboard(false);
          if (enableHover) setHovered(item);
        }
      },
      onPointerLeave(event) {
        child.props.onPointerLeave?.(event);
        if (enableHover) setHovered(null);
      },
      onPointerDown(event) {
        setKeyboard(false);
        child.props.onPointerDown?.(event);
      },
      onKeyDown(event) {
        setKeyboard(true);
        child.props.onKeyDown?.(event);
      },
      onFocus(event) {
        if (event.currentTarget.matches(":focus-visible")) setKeyboard(true);
        child.props.onFocus?.(event);
      },
    }, <>
      {active === item && <m.span
        aria-hidden="true"
        className={cn("animated-background-fill", className)}
        layoutId={reducedMotion || keyboard ? undefined : `highlight-${id}`}
        initial={false}
        transition={{ duration: reducedMotion || keyboard ? 0 : 0.2, ease: [0.23, 1, 0.32, 1] }}
      />}
      <span className="animated-background-content">{child.props.children}</span>
    </>);
  })}</LazyMotion>;
}
