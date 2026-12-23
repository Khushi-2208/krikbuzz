"use client";
import { useState } from "react";
import { ShieldCheck } from "lucide-react";
export function AdminControls({
  online,
  send,
}: {
  online: boolean;
  send: () => Promise<number>;
}) {
  const [pending, setPending] = useState(false),
    [status, setStatus] = useState("");
  async function simulate() {
    setPending(true);
    try {
      setStatus("Delivery #" + (await send()) + " recorded");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Delivery failed");
    } finally {
      setPending(false);
    }
  }
  return (
    <section aria-label="Admin controls">
      <h2>
        <ShieldCheck />
        Admin controls
      </h2>
      <div className="body">
        <button
          className="selected"
          disabled={!online || pending}
          onClick={simulate}
        >
          {pending ? "Sending…" : "Simulate next ball"}
        </button>
        <p role="status">
          {!online
            ? "Waiting for the live connection"
            : status || "Adds one delivery to the running demo for all fans."}
        </p>
      </div>
    </section>
  );
}
