import type { Variants, Transition } from "framer-motion";

export const easing = {
  outQuart: [0.25, 1, 0.5, 1] as const,
  inQuart: [0.5, 0, 0.75, 0] as const,
  inOutQuart: [0.76, 0, 0.24, 1] as const,
  outExpo: [0.16, 1, 0.3, 1] as const,
  inExpo: [0.7, 0, 0.84, 0] as const,
  inOutExpo: [0.87, 0, 0.13, 1] as const,
  apple: [0.4, 0, 0.2, 1] as const,
  spring: [0.34, 1.56, 0.64, 1] as const,
};

export const duration = {
  fast: 0.15,
  base: 0.25,
  slow: 0.4,
  slower: 0.6,
  slowest: 0.8,
} as const;

export const springConfigs = {
  gentle: { type: "spring" as const, stiffness: 120, damping: 14 },
  smooth: { type: "spring" as const, stiffness: 200, damping: 25 },
  snappy: { type: "spring" as const, stiffness: 300, damping: 30 },
  bouncy: { type: "spring" as const, stiffness: 400, damping: 20 },
} as const;

export const baseTransition: Transition = {
  duration: duration.base,
  ease: easing.outQuart,
};

export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: duration.base, ease: easing.outQuart },
  },
  exit: {
    opacity: 0,
    transition: { duration: duration.fast, ease: easing.inQuart },
  },
};

export const slideUp: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: duration.slow, ease: easing.outQuart },
  },
  exit: {
    opacity: 0,
    y: 8,
    transition: { duration: duration.fast, ease: easing.inQuart },
  },
};

export const slideDown: Variants = {
  hidden: { opacity: 0, y: -12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: duration.slow, ease: easing.outQuart },
  },
  exit: {
    opacity: 0,
    y: -8,
    transition: { duration: duration.fast, ease: easing.inQuart },
  },
};

export const slideInLeft: Variants = {
  hidden: { opacity: 0, x: -16 },
  visible: {
    opacity: 1,
    x: 0,
    transition: { duration: duration.slow, ease: easing.outQuart },
  },
  exit: {
    opacity: 0,
    x: -16,
    transition: { duration: duration.fast, ease: easing.inQuart },
  },
};

export const slideInRight: Variants = {
  hidden: { opacity: 0, x: 16 },
  visible: {
    opacity: 1,
    x: 0,
    transition: { duration: duration.slow, ease: easing.outQuart },
  },
  exit: {
    opacity: 0,
    x: 16,
    transition: { duration: duration.fast, ease: easing.inQuart },
  },
};

export const scaleIn: Variants = {
  hidden: { opacity: 0, scale: 0.96 },
  visible: {
    opacity: 1,
    scale: 1,
    transition: springConfigs.snappy,
  },
  exit: {
    opacity: 0,
    scale: 0.98,
    transition: { duration: duration.fast, ease: easing.inQuart },
  },
};

export const popIn: Variants = {
  hidden: { opacity: 0, scale: 0.9 },
  visible: {
    opacity: 1,
    scale: 1,
    transition: springConfigs.bouncy,
  },
  exit: {
    opacity: 0,
    scale: 0.95,
    transition: { duration: duration.fast, ease: easing.inQuart },
  },
};

export const staggerContainer = (
  staggerChildren: number = 0.06,
  delayChildren: number = 0.1
): Variants => ({
  hidden: {},
  visible: {
    transition: {
      staggerChildren,
      delayChildren,
    },
  },
});

export const staggerItem: Variants = {
  hidden: { opacity: 0, y: 8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: duration.slow, ease: easing.outQuart },
  },
};

export const cardHover: Transition = {
  type: "spring",
  stiffness: 400,
  damping: 30,
  mass: 0.5,
};

export const pressDown: Transition = {
  type: "spring",
  stiffness: 600,
  damping: 30,
};

export const modalOverlay: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.2 } },
  exit: { opacity: 0, transition: { duration: 0.15 } },
};

export const modalContent: Variants = {
  hidden: { opacity: 0, scale: 0.96, y: 8 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: springConfigs.snappy,
  },
  exit: {
    opacity: 0,
    scale: 0.98,
    y: 4,
    transition: { duration: duration.fast, ease: easing.inQuart },
  },
};

export const drawerLeft: Variants = {
  hidden: { x: "-100%" },
  visible: { x: 0, transition: springConfigs.smooth },
  exit: { x: "-100%", transition: { duration: duration.slow, ease: easing.inQuart } },
};

export const drawerRight: Variants = {
  hidden: { x: "100%" },
  visible: { x: 0, transition: springConfigs.smooth },
  exit: { x: "100%", transition: { duration: duration.slow, ease: easing.inQuart } },
};

export const drawerBottom: Variants = {
  hidden: { y: "100%" },
  visible: { y: 0, transition: springConfigs.smooth },
  exit: { y: "100%", transition: { duration: duration.slow, ease: easing.inQuart } },
};

export const reducedMotionVariants: Variants = {
  hidden: { opacity: 1 },
  visible: { opacity: 1 },
  exit: { opacity: 1 },
};

export function getMotionVariants(
  variants: Variants,
  reducedMotion: boolean
): Variants {
  if (reducedMotion) return reducedMotionVariants;
  return variants;
}
