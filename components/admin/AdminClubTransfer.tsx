"use client";

import { useState } from "react";
import { adminTransferClubAction } from "@/app/actions/admin-clubs";

type TransferMember = {
  userId: string;
  user: { name: string | null; username: string | null; email: string | null };
};

export function AdminClubTransfer({ clubId, memberCount }: { clubId: string; memberCount: number }) {
  const [members, setMembers] = useState<TransferMember[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadMembers() {
    if (members || loading) return;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/account/admin-club-members?${new URLSearchParams({ clubId })}`, {
        credentials: "same-origin",
        cache: "no-store",
      });
      if (!response.ok) throw new Error("Could not load active members.");
      const payload = await response.json() as { members?: TransferMember[] };
      setMembers(payload.members ?? []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load active members.");
    } finally {
      setLoading(false);
    }
  }

  if (!members) {
    return (
      <div className="admin-club-transfer">
        <button type="button" onClick={loadMembers} disabled={loading || memberCount < 2}>
          {loading ? "Loading members..." : memberCount < 2 ? "No transfer candidates" : "Transfer ownership"}
        </button>
        {error ? <small role="alert">{error}</small> : null}
      </div>
    );
  }

  return (
    <form action={adminTransferClubAction} className="admin-club-transfer">
      <input type="hidden" name="clubId" value={clubId} />
      <label>
        <span>Transfer Owner</span>
        <select name="userId" defaultValue="" required>
          <option value="">Choose active member</option>
          {members.map((member) => (
            <option key={member.userId} value={member.userId}>
              {member.user.name || member.user.username || member.user.email || "Member"}
            </option>
          ))}
        </select>
      </label>
      <button type="submit" disabled={members.length === 0}>Transfer</button>
      {members.length === 0 ? <small>No eligible active members.</small> : null}
    </form>
  );
}
