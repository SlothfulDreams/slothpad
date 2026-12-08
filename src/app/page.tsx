import { StartPad } from "@/components/home/start-pad";
import { LANGUAGE_IDS, LANGUAGES } from "@/lib/languages";

const FEATURES = [
  ["Live editor", "Everyone types in the same file, with named cursors."],
  ["Run it", "Code runs in your browser, and everyone sees the output."],
  ["Whiteboard", "An Excalidraw board for diagrams and scribbles."],
  ["No accounts", "Nothing is saved. Idle pads vanish after 30 minutes."],
] as const;

export default function Home() {
  return (
    <main className="relative flex flex-1 flex-col overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_at_top,var(--color-ciel),transparent_70%)] opacity-60"
      />

      <header className="relative mx-auto flex w-full max-w-6xl items-center px-6 py-6">
        <span className="font-mono text-sm font-semibold tracking-tight text-ocean">
          slothpad
        </span>
      </header>

      <section className="relative mx-auto grid w-full max-w-6xl flex-1 items-center gap-14 px-6 pb-16 lg:grid-cols-[minmax(0,420px)_1fr]">
        <div>
          <h1 className="text-[2.6rem] font-semibold leading-[1.05] tracking-[-0.03em] text-ink">
            A scratch pad for pairing on code.
          </h1>
          <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-ocean">
            Start a pad, send the code to whoever you&apos;re working with, then
            write, run and sketch together.
          </p>
          <div className="mt-9">
            <StartPad />
          </div>
        </div>

        <PadPreview />
      </section>

      <section className="relative border-t border-line bg-mist/60">
        <dl className="mx-auto grid max-w-6xl gap-x-8 gap-y-6 px-6 py-10 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(([title, body]) => (
            <div key={title}>
              <dt className="text-sm font-medium text-ink">{title}</dt>
              <dd className="mt-1 text-sm leading-relaxed text-ocean">
                {body}
              </dd>
            </div>
          ))}
        </dl>
        <p className="mx-auto max-w-6xl px-6 pb-10 font-mono text-xs text-wave">
          {LANGUAGE_IDS.map((id) => LANGUAGES[id].label).join(" · ")}
        </p>
      </section>
    </main>
  );
}

/** Static rendering of the pad UI, built from the same palette. */
function PadPreview() {
  return (
    <figure
      aria-label="Preview of a pad"
      className="hidden overflow-hidden rounded-xl border border-ciel bg-white shadow-[0_30px_80px_-40px_rgb(46_58_70/0.55)] lg:block"
    >
      <div className="flex h-11 items-center gap-3 bg-ocean px-4 text-xs text-foam">
        <span className="font-mono font-semibold">slothpad</span>
        <span className="rounded bg-deep/50 px-2 py-0.5 font-mono tracking-[0.2em]">
          K7P2QX
        </span>
        <span className="rounded border border-wave/50 px-2 py-0.5">
          Python 3
        </span>
        <span className="rounded bg-foam px-2.5 py-0.5 font-medium text-ocean">
          ▶ Run
        </span>
        <span className="ml-auto flex -space-x-1.5">
          <Avatar letter="A" color="#d9774b" />
          <Avatar letter="S" color="#3e8e7e" />
        </span>
      </div>
      <div className="grid grid-cols-[1.4fr_1fr] font-mono text-[12.5px] leading-6">
        <pre className="relative bg-foam px-4 py-4 text-ink">
          <Line n={1}>
            <K>def</K> <F>two_sum</F>(nums, target):
          </Line>
          <Line n={2}>
            {"    "}seen = {"{}"}
          </Line>
          <Line n={3}>
            {"    "}
            <K>for</K> i, n <K>in</K> <F>enumerate</F>(nums):
          </Line>
          <Line n={4}>
            {"        "}
            <K>if</K> target - n <K>in</K> seen:
            <span className="relative ml-0.5 inline-block h-4 w-0.5 translate-y-0.5 bg-[#3e8e7e]">
              <span className="absolute -top-4 left-0 rounded-sm bg-[#3e8e7e] px-1 font-sans text-[10px] leading-4 text-white">
                Sam
              </span>
            </span>
          </Line>
          <Line n={5}>
            {"            "}
            <K>return</K> seen[target - n], i
          </Line>
          <Line n={6}>{"        "}seen[n] = i</Line>
          <Line n={7}> </Line>
          <Line n={8}>
            <F>print</F>(two_sum([<N>2</N>, <N>7</N>, <N>11</N>], <N>9</N>))
          </Line>
        </pre>
        <div className="bg-deep px-4 py-4 text-foam/90">
          <p className="text-wave">── Run #2 · Python 3 · Ada</p>
          <p>(0, 1)</p>
          <p className="text-[#9fd3b5]">✓ exited 0 · 31 ms</p>
        </div>
      </div>
    </figure>
  );
}

function Avatar({ letter, color }: { letter: string; color: string }) {
  return (
    <span
      className="grid size-6 place-items-center rounded-full border-2 border-ocean text-[11px] font-semibold text-white"
      style={{ background: color }}
    >
      {letter}
    </span>
  );
}

function Line({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <span className="block">
      <span className="mr-4 inline-block w-4 select-none text-right text-ciel">
        {n}
      </span>
      {children}
    </span>
  );
}

const K = ({ children }: { children: React.ReactNode }) => (
  <span className="text-[#3d5a80]">{children}</span>
);
const F = ({ children }: { children: React.ReactNode }) => (
  <span className="text-[#2f7a8f]">{children}</span>
);
const N = ({ children }: { children: React.ReactNode }) => (
  <span className="text-[#a0643c]">{children}</span>
);
