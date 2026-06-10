import { NextResponse } from "next/server";
import { listFiles, readNote } from "@/lib/vault";

const PROJECT_DIRS: Record<string, string> = {
  AllSet: "03 Projects/AllSet",
  Eleva: "03 Projects/Eleva - freelancer",
  "Conteúdo Pessoal": "03 Projects/Conteúdo Pessoal",
  "Plataforma 3D": "03 Projects/Plataforma 3D",
};

export async function GET() {
  const files = await listFiles();
  const projects = await Promise.all(
    Object.entries(PROJECT_DIRS).map(async ([name, dir]) => {
      const claude = await readNote(`${dir}/CLAUDE.md`).catch(() => null);
      const recent = files
        .filter((f) => f.path.startsWith(dir + "/"))
        .slice(0, 5)
        .map((f) => ({ path: f.path, title: f.title, modified: f.modified }));
      return {
        name,
        dir,
        claudeMd: claude?.content?.slice(0, 8000) ?? null,
        recentNotes: recent,
        noteCount: files.filter((f) => f.path.startsWith(dir + "/")).length,
      };
    })
  );
  return NextResponse.json({ projects });
}
