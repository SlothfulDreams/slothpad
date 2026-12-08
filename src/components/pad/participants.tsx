"use client";

import type { Peer } from "./pad-state";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

type Props = { peers: Peer[]; onRename: () => void };

export function Participants({ peers, onRename }: Props) {
  return (
    <ul
      className="flex items-center -space-x-1.5"
      aria-label="People in this pad"
    >
      {peers.map((peer) => {
        const avatar = (
          <span
            className="grid size-7 place-items-center rounded-full border-2 border-ocean text-[11px] font-semibold text-white"
            style={{ background: peer.color }}
          >
            {initials(peer.name)}
          </span>
        );
        return (
          <li
            key={peer.clientId}
            title={peer.isSelf ? `${peer.name} (you)` : peer.name}
          >
            {peer.isSelf ? (
              <button
                type="button"
                onClick={onRename}
                aria-label={`${peer.name} (you). Change name`}
                className="block rounded-full focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-foam"
              >
                {avatar}
              </button>
            ) : (
              avatar
            )}
          </li>
        );
      })}
    </ul>
  );
}
