import { NextResponse } from "next/server";
import { listFiles, readNote } from "@/lib/vault";
import { PROJECT_DEFINITIONS } from "@/lib/vault-paths";
import { resolveVaultDir } from "@/lib/vault-resolve";

export async function GET() {
  const files = await listFiles();
  const projects = await Promise.all(
    PROJECT_DEFINITIONS.map(async ({ name, dirCandidates }) => {
      const dir = await resolveVaultDir(dirCandidates);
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
