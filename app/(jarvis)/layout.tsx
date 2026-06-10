"use client";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import Sidebar from "@/components/layout/Sidebar";
import StatusBar from "@/components/layout/StatusBar";

export default function JarvisLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <AnimatePresence mode="wait">
          <motion.main
            key={pathname}
            initial={{ opacity: 0, x: 24, filter: "brightness(2)" }}
            animate={{ opacity: 1, x: 0, filter: "brightness(1)" }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="relative min-h-0 flex-1 overflow-y-auto p-6"
          >
            {/* linha de scan na troca de página */}
            <motion.div
              initial={{ left: "-10%" }}
              animate={{ left: "110%" }}
              transition={{ duration: 0.5, ease: "easeInOut" }}
              className="pointer-events-none absolute top-0 h-full w-1 bg-neon/40 shadow-[0_0_24px_rgba(0,255,65,0.7)]"
            />
            {children}
          </motion.main>
        </AnimatePresence>
        <StatusBar />
      </div>
    </div>
  );
}
