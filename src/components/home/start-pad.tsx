"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState, useTransition } from "react";
import { ROOM_CODE_PATTERN } from "@/lib/pad-doc";
import { createPad } from "@/lib/pad-server";

export function StartPad() {
  const router = useRouter();
  const [joinCode, setJoinCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [creating, startCreating] = useTransition();

  const create = () => {
    setError(null);
    startCreating(async () => {
      try {
        const code = await createPad();
        router.push(`/${code}`);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not create a pad");
      }
    });
  };

  const join = (event: FormEvent) => {
    event.preventDefault();
    const code = joinCode.trim().toUpperCase();
    if (!ROOM_CODE_PATTERN.test(code)) {
      setError("Pad codes are 6 letters and numbers, like K7P2QX.");
      return;
    }
    router.push(`/${code}`);
  };

  return (
    <div className="flex flex-col gap-5">
      <button
        type="button"
        onClick={create}
        disabled={creating}
        className="h-12 rounded-lg bg-ocean px-6 text-[15px] font-medium text-foam shadow-[0_1px_0_rgb(255_255_255/0.15)_inset,0_8px_24px_-12px_rgb(46_58_70/0.6)] transition hover:bg-deep active:translate-y-px disabled:opacity-70"
      >
        {creating ? "Creating pad…" : "Create a pad"}
      </button>

      <div className="flex items-center gap-3 text-xs uppercase tracking-[0.14em] text-wave">
        <span className="h-px flex-1 bg-line" />
        or join one
        <span className="h-px flex-1 bg-line" />
      </div>

      <form onSubmit={join} className="flex gap-2">
        <label htmlFor="join-code" className="sr-only">
          Pad code
        </label>
        <input
          id="join-code"
          value={joinCode}
          onChange={(e) =>
            setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))
          }
          maxLength={6}
          placeholder="K7P2QX"
          autoComplete="off"
          spellCheck={false}
          className="h-12 min-w-0 flex-1 rounded-lg border border-ciel bg-white px-4 font-mono text-lg tracking-[0.3em] text-ink placeholder:text-ciel focus:border-ocean focus:outline-none focus:ring-2 focus:ring-ciel"
        />
        <button
          type="submit"
          className="h-12 rounded-lg border border-ciel bg-mist px-5 font-medium text-ocean transition hover:border-wave hover:bg-white"
        >
          Join
        </button>
      </form>

      <p role="alert" className="min-h-5 text-sm text-coral">
        {error}
      </p>
    </div>
  );
}
