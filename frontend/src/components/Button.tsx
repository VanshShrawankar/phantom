import { motion } from "framer-motion";
import { pressable } from "../lib/motion";

type Variant = "primary" | "go" | "ghost";

export default function Button({
  variant = "ghost",
  className = "",
  children,
  ...props
}: {
  variant?: Variant;
  className?: string;
  children: React.ReactNode;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const cls =
    variant === "primary" ? "btn btn-primary" : variant === "go" ? "btn btn-go" : "btn";
  return (
    <motion.button
      {...pressable}
      className={`${cls} ${className}`}
      // Spread native button props (onClick, disabled, type…) last.
      {...(props as React.ComponentProps<typeof motion.button>)}
    >
      {children}
    </motion.button>
  );
}
