"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { claimVehicleByVin } from "@/app/actions/claim";
import { getNavigationSessionSnapshot } from "@/components/site/navigation-session-cache";
import { useNavigationSession } from "@/components/site/use-navigation-session";

type ClaimVinButtonProps = {
  label?: string;
  className?: string;
  isSignedIn?: boolean;
  onOpen?: () => void;
  variant?: "hero" | "menu" | "empty";
};

export function ClaimVinButton(props: ClaimVinButtonProps) {
  const session = useNavigationSession();
  const userId = session?.isSignedIn ? session.userId : null;
  return <ClaimVinWorkflow key={userId ?? "public"} {...props} userId={userId} />;
}

function ClaimVinWorkflow({
  label = "Claim Your Car",
  className,
  userId,
  onOpen,
  variant = "hero",
}: ClaimVinButtonProps & { userId: string | null }) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [vin, setVin] = useState("");
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  function openWorkflow() {
    if (!userId) {
      router.push("/login");
      return;
    }
    setError("");
    onOpen?.();
    setIsOpen(true);
  }

  function submitVin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    startTransition(async () => {
      const result = await claimVehicleByVin(vin);
      if (getNavigationSessionSnapshot()?.userId !== userId) return;
      if (!result.ok) {
        if (result.reason === "unauthenticated") {
          router.push("/login");
          return;
        }
        setError(result.message || "Unable to claim this VIN.");
        return;
      }
      setIsOpen(false);
      router.push(result.href || "/garage");
      router.refresh();
    });
  }

  const modal = isOpen ? (
    <div className="claim-vin-modal" role="dialog" aria-modal="true" aria-labelledby="claim-vin-title">
      <button type="button" className="claim-vin-backdrop" aria-label="Close claim VIN dialog" onClick={() => setIsOpen(false)} />
      <form className="claim-vin-card" onSubmit={submitVin}>
        <div>
          <span>SUPERCAR DASH</span>
          <h2 id="claim-vin-title">Claim your car</h2>
          <p>Enter the VIN and we will match it to the catalog before adding it to your garage.</p>
        </div>
        <label>
          <span>Vehicle VIN</span>
          <input
            value={vin}
            onChange={(event) => setVin(event.target.value.toUpperCase().replace(/\s/g, ""))}
            placeholder="17-character VIN"
            maxLength={17}
            autoComplete="off"
            required
          />
        </label>
        {error ? <p className="claim-vin-error">{error}</p> : null}
        <div className="claim-vin-actions">
          <button type="button" onClick={() => setIsOpen(false)}>
            Cancel
          </button>
          <button type="submit" disabled={isPending || vin.length !== 17}>
            {isPending ? "Checking..." : "Claim Vehicle"}
          </button>
        </div>
      </form>
    </div>
  ) : null;

  return (
    <>
      <button
        type="button"
        className={[className, variant === "menu" ? "site-account-button" : "supercar-logo-cta"].filter(Boolean).join(" ")}
        onClick={openWorkflow}
      >
        {label}
        {variant === "hero" ? <span aria-hidden="true">&gt;</span> : null}
      </button>

      {modal && typeof document !== "undefined" ? createPortal(modal, document.body) : null}
    </>
  );
}
