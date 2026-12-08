"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { ROOM_CODE_PATTERN } from "@/lib/pad-doc";
import { NameDialog } from "./name-dialog";
import { usePadConnection } from "./use-pad-connection";
import { Workspace } from "./workspace";

const NAME_KEY = "slothpad:name";

export default function PadRoom() {
  const { code: rawCode } = useParams<{ code: string }>();
  const code = rawCode.toUpperCase();
  if (!ROOM_CODE_PATTERN.test(code)) return <PadMissing code={rawCode} />;
  return <PadSessionView code={code} />;
}

function PadSessionView({ code }: { code: string }) {
  const { session, status } = usePadConnection(code);
  const [name, setName] = useState(() => localStorage.getItem(NAME_KEY) ?? "");
  const [renaming, setRenaming] = useState(false);

  const saveName = (next: string) => {
    localStorage.setItem(NAME_KEY, next);
    setName(next);
    setRenaming(false);
  };

  if (status === "missing") return <PadMissing code={code} />;

  return (
    <>
      {session && name ? (
        <Workspace
          code={code}
          session={session}
          status={status}
          name={name}
          onRename={() => setRenaming(true)}
        />
      ) : (
        <PadMessage title="Joining pad…" />
      )}
      {(!name || renaming) && (
        <NameDialog
          initialName={name}
          onSubmit={saveName}
          onCancel={name ? () => setRenaming(false) : undefined}
        />
      )}
    </>
  );
}

function PadMissing({ code }: { code: string }) {
  return (
    <PadMessage title={`There's no pad called ${code}`}>
      <p className="max-w-sm text-center text-sm text-ocean">
        Pads disappear 30 minutes after everyone leaves. Check the code, or
        start a new one.
      </p>
      <Link
        href="/"
        className="mt-2 rounded-lg bg-ocean px-5 py-2.5 text-sm font-medium text-foam hover:bg-deep"
      >
        Back to start
      </Link>
    </PadMessage>
  );
}

function PadMessage({
  title,
  children,
}: {
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6">
      <h1 className="text-xl font-semibold tracking-tight text-ink">{title}</h1>
      {children}
    </div>
  );
}
