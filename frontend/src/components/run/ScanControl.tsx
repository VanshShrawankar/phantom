import { useRun } from "../../state/RunProvider";
import { MODES } from "../../lib/targets";
import Button from "../ui/Button";
import Icon from "../ui/Icon";
import Segmented from "../ui/Segmented";

/** Mode picker plus the main Start / Pause / Resume button. */
export default function ScanControl() {
  const { live, paused, pausing, mode, setMode, start, pause, resume, health } = useRun();
  const hint = live
    ? paused
      ? "Phantom has stopped and won't touch the target until you resume. Closing this page ends the run."
      : pausing
        ? "Finishing the current step first."
        : "You can pause at any time."
    : MODES.find((m) => m.id === mode)?.blurb;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <Segmented options={MODES} value={mode} onChange={setMode} label="Scan type" disabled={live} />
        {live ? (
          <Button variant={paused ? "primary" : "secondary"} onClick={paused ? resume : pause} disabled={pausing} className="min-w-[156px] !py-3">
            <Icon name={paused ? "play" : "pause"} />
            {paused ? "Resume" : pausing ? "Pausing…" : "Pause"}
          </Button>
        ) : (
          <Button variant="primary" onClick={() => start()} disabled={!health} className="min-w-[156px] !py-3">
            <Icon name="play" />
            Start {MODES.find((m) => m.id === mode)?.label.toLowerCase()}
          </Button>
        )}
      </div>
      <p className="mt-3 min-h-[1.5em] text-[15px] text-ink-soft">{hint}</p>
    </div>
  );
}
