import { motion, type HTMLMotionProps } from "framer-motion";
import { press } from "../../lib/motion";

// Written out in full so Tailwind can see the class names.
const VARIANT = { primary: "btn-primary", secondary: "btn-secondary" };

export default function Button({
  variant = "secondary",
  className = "",
  ...props
}: { variant?: keyof typeof VARIANT } & HTMLMotionProps<"button">) {
  return <motion.button type="button" {...press} className={`btn ${VARIANT[variant]} ${className}`} {...props} />;
}
