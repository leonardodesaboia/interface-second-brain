"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import BootScreen from "@/components/boot/BootScreen";
import { useJarvisStore } from "@/store";

export default function Home() {
  const router = useRouter();
  const booted = useJarvisStore((s) => s.booted);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => setHydrated(true), []);

  useEffect(() => {
    if (hydrated && booted) router.replace("/dashboard");
  }, [hydrated, booted, router]);

  if (!hydrated || booted) return <div className="fixed inset-0 bg-black" />;
  return <BootScreen />;
}
