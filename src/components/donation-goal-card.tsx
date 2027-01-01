"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { resetDonationProgress, saveDonationGoal } from "@/lib/actions/settings";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function DonationGoalCard({ goal }: { goal: { title: string; targetAudCents: number } | null }) {
  const [title, setTitle] = useState(goal?.title ?? "");
  const [target, setTarget] = useState(goal ? String(goal.targetAudCents / 100) : "");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();

  const save = (clear = false) =>
    start(async () => {
      const res = await saveDonationGoal(clear ? "" : title, clear ? 0 : Number(target));
      if (res.ok) {
        setError(null);
        setSaved(true);
        router.refresh();
      } else {
        setSaved(false);
        setError(res.error ?? "Failed to save.");
      }
    });

  const reset = () =>
    start(async () => {
      const res = await resetDonationProgress();
      if (res.ok) {
        setError(null);
        setSaved(true);
        router.refresh();
      } else {
        setSaved(false);
        setError("Failed to reset.");
      }
    });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Donation goal</CardTitle>
        <CardDescription>
          Show a progress bar on the donate page. Leave the target at 0 or clear the title to remove the goal.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="space-y-1.5">
          <label className="text-sm font-medium" htmlFor="goal-title">Goal title</label>
          <Input
            id="goal-title"
            value={title}
            onChange={(e) => { setTitle(e.target.value); setSaved(false); }}
            maxLength={120}
            placeholder="New games node in Asia"
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium" htmlFor="goal-target">Target (AUD)</label>
          <Input
            id="goal-target"
            type="number"
            min={0}
            step="0.01"
            value={target}
            onChange={(e) => { setTarget(e.target.value); setSaved(false); }}
            placeholder="500"
          />
        </div>
        <div className="flex items-center gap-3">
          <Button onClick={() => save()} disabled={pending}>
            {pending ? "Saving…" : "Save goal"}
          </Button>
          {goal && (
            <Button variant="outline" onClick={() => save(true)} disabled={pending}>
              Remove
            </Button>
          )}
          <Button variant="outline" onClick={reset} disabled={pending}>
            Reset progress
          </Button>
          {saved && <span className="text-sm text-green-500">Saved</span>}
          {error && <span className="text-sm text-red-500">{error}</span>}
        </div>
      </CardContent>
    </Card>
  );
}
