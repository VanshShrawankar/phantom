import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { EASE } from "../lib/motion";
import Button from "./ui/Button";
import Icon from "./ui/Icon";
import Logo from "./ui/Logo";

const KEY = "phantom:authorized-use";

/**
 * First-run gate. PHANTOM can actively scan and exploit, so before anyone can
 * use it they must acknowledge that it is for authorized lab use only. The
 * acknowledgement is remembered on this device.
 */
export default function AuthorizedUseGate() {
  const [accepted, setAccepted] = useState(() => {
    try {
      return localStorage.getItem(KEY) === "yes";
    } catch {
      return false;
    }
  });

  const accept = () => {
    try {
      localStorage.setItem(KEY, "yes");
    } catch {
      /* private mode: the gate just reappears next visit */
    }
    setAccepted(true);
  };

  return (
    <AnimatePresence>
      {!accepted && (
        <motion.div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-canvas/90 p-5 backdrop-blur-md"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="gate-title"
        >
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.4, ease: EASE }}
            className="card max-w-xl p-8 sm:p-10"
          >
            <div className="flex items-center gap-3.5">
              <Logo className="h-10 w-10" />
              <span className="text-[1.5rem] font-semibold tracking-[-0.03em]">Phantom</span>
            </div>
            <h1 id="gate-title" className="mt-7 text-[1.5rem] font-semibold tracking-[-0.03em]">
              Authorized use only
            </h1>
            <p className="mt-4 leading-relaxed text-ink-soft">
              Phantom is an autonomous red-team agent. It can actively scan and exploit
              targets, so it runs those actions <strong className="text-ink">only against the
              isolated practice lab on its allowlist</strong>. Everything else is refused and
              logged.
            </p>
            <ul className="mt-5 space-y-2.5 text-[15px] text-ink-soft">
              {[
                "Only test systems you own or are explicitly authorized to test.",
                "Third-party recon is passive and public-information only.",
                "Unauthorized scanning or exploitation is illegal and against the rules here.",
              ].map((t) => (
                <li key={t} className="flex gap-3">
                  <Icon name="shield" className="mt-0.5 h-4 w-4 shrink-0 text-accent-soft" />
                  {t}
                </li>
              ))}
            </ul>
            <Button variant="primary" onClick={accept} className="mt-8 w-full !py-3">
              I understand — authorized lab use only
            </Button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
