"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveSiteName } from "@/lib/actions/settings";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function SiteNameCard({ name }: { name: string }) {
  const [value, setValue] = useState(name);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();

  const save = () =>
    start(async () => {
      const res = await saveSiteName(value);
      if (res.ok) {
        setError(null);
        setSaved(true);
        router.refresh();
      } else {
        setSaved(false);
        setError(res.error ?? "Failed to save.");
      }
    });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Website name</CardTitle>
        <CardDescription>The name shown in the browser tab, sidebar and footer.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <Input
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setSaved(false);
          }}
          maxLength={60}
          placeholder="OutbackServers"
        />
        <div className="flex items-center gap-3">
          <Button onClick={save} disabled={pending || !value.trim()}>
            {pending ? "Saving…" : "Save"}
          </Button>
          {saved && <span className="text-sm text-green-500">Saved</span>}
          {error && <span className="text-sm text-red-500">{error}</span>}
        </div>
      </CardContent>
    </Card>
  );
}
