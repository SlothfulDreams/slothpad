"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";

const MAX_NAME_LENGTH = 40;

/** Modal that asks for a display name; it opens when mounted. */
type Props = {
  initialName: string;
  /** Shown when joining; renaming can be cancelled. */
  onCancel?: () => void;
  onSubmit: (name: string) => void;
};

export function NameDialog({ initialName, onCancel, onSubmit }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(initialName);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed) onSubmit(trimmed);
  };

  return (
    <dialog
      ref={dialog}
      onCancel={(event) => {
        if (onCancel) onCancel();
        else event.preventDefault();
      }}
      className="m-auto w-[min(92vw,380px)] rounded-xl border border-ciel bg-foam p-0 text-ink shadow-[0_30px_80px_-30px_rgb(36_48_59/0.6)] backdrop:bg-deep/40 backdrop:backdrop-blur-[2px]"
    >
      <form onSubmit={submit} className="flex flex-col gap-4 p-6">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">
            {onCancel ? "Change your name" : "What should we call you?"}
          </h2>
          <p className="mt-1 text-sm text-ocean">
            Shown next to your cursor and in the output when you run code.
          </p>
        </div>
        <label htmlFor="pad-name" className="sr-only">
          Your name
        </label>
        <input
          id="pad-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={MAX_NAME_LENGTH}
          placeholder="Ada Lovelace"
          autoComplete="nickname"
          autoFocus
          className="h-11 rounded-lg border border-ciel bg-white px-3.5 text-[15px] focus:border-ocean focus:outline-none focus:ring-2 focus:ring-ciel"
        />
        <div className="flex justify-end gap-2">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="h-10 rounded-lg px-4 text-sm font-medium text-ocean hover:bg-mist"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={!name.trim()}
            className="h-10 rounded-lg bg-ocean px-5 text-sm font-medium text-foam transition hover:bg-deep disabled:opacity-50"
          >
            {onCancel ? "Save" : "Join pad"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
