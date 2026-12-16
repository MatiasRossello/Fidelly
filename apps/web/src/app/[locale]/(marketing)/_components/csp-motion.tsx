"use client";

import { motion as baseMotion } from "motion/react";
import { createElement, type ComponentProps, type JSX } from "react";

import { useHydrated } from "@fidelly/ui/hooks/use-hydrated";

/*
 * The strict CSP (CLAUDE.md §6.6) blocks `style` attributes in server-rendered HTML, and Motion
 * writes its initial values (opacity: 0, transforms, motion values) into that attribute. These
 * elements drop `style` from the server HTML and from the hydration render, then hand it to React
 * right after hydration: React applies it through the CSSOM, which the CSP allows. Until then the
 * page loader covers the first screen, so the late styles are never seen.
 *
 * Use `motion` from here instead of "motion/react" in the landing.
 */

function deferStyle<Tag extends keyof JSX.IntrinsicElements>(tag: Tag) {
  function DeferredStyle(props: ComponentProps<Tag>) {
    const hydrated = useHydrated();
    return createElement(tag, { ...props, style: hydrated ? props.style : undefined });
  }
  DeferredStyle.displayName = `DeferredStyle(${tag})`;
  return DeferredStyle;
}

export const motion = {
  div: baseMotion.create(deferStyle("div")) as typeof baseMotion.div,
  span: baseMotion.create(deferStyle("span")) as typeof baseMotion.span,
  p: baseMotion.create(deferStyle("p")) as typeof baseMotion.p,
  h1: baseMotion.create(deferStyle("h1")) as typeof baseMotion.h1,
  ul: baseMotion.create(deferStyle("ul")) as typeof baseMotion.ul,
  ol: baseMotion.create(deferStyle("ol")) as typeof baseMotion.ol,
  li: baseMotion.create(deferStyle("li")) as typeof baseMotion.li,
  svg: baseMotion.create(deferStyle("svg"), { type: "svg" }) as typeof baseMotion.svg,
  path: baseMotion.create(deferStyle("path"), { type: "svg" }) as typeof baseMotion.path,
  circle: baseMotion.create(deferStyle("circle"), { type: "svg" }) as typeof baseMotion.circle,
  rect: baseMotion.create(deferStyle("rect"), { type: "svg" }) as typeof baseMotion.rect,
};
