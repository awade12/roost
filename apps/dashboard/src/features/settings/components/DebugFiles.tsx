import { Button, ErrorNote, SettingRow, SettingsGroup } from "../../../components/ui/index.ts";
import { formatAgo, formatBytes } from "../../../lib/format.ts";
import { useDebugFiles, useDeleteDebugFile, type DebugFile } from "../api/use-debug-files.ts";

const HOW_TO = `# Native (Rust): one .sym per binary, per build
dump_syms target/release/my-game > my-game.sym          # Linux; Windows: my-game.pdb
dump_syms my-game.dSYM/Contents/Resources/DWARF/my-game > my-game.sym   # macOS
pnpm upload:debug-files --endpoint <url> --key <rk_server_…> my-game.sym

# JS (Expo, web): the bundle's .map files, for the build you shipped
pnpm upload:debug-files --endpoint <url> --key <rk_server_…> --build 1.4.2 dist/*.map`;

function Row({ file, canEdit, onDelete }: { file: DebugFile; canEdit: boolean; onDelete: () => void }) {
  const about = file.kind === "breakpad" ? `Symbols ${file.debugId.slice(0, 12)}` : `Source map for version ${file.build}`;
  return (
    <SettingRow label={file.name} description={<span title={file.debugId || file.build}>{`${about}, ${formatBytes(file.size)}, uploaded ${formatAgo(file.uploadedAt)}`}</span>}>
      {canEdit && (
        <Button variant="quietDanger" size="sm" className="-mr-2" onClick={onDelete}>
          Delete
        </Button>
      )}
    </SettingRow>
  );
}

/** What turns raw crash stacks into real function names and lines for this game. */
export function DebugFiles({ gameId, canEdit }: { gameId: string; canEdit: boolean }) {
  const files = useDebugFiles(gameId);
  const remove = useDeleteDebugFile(gameId);
  return (
    <SettingsGroup title="Debug files" description="They turn raw crash addresses and minified names into real functions and lines. Upload them when you build, with a server key.">
      {files.isPending && <p className="px-4 py-3 text-muted">Loading…</p>}
      {files.isError && <ErrorNote error={files.error} onRetry={() => void files.refetch()} className="px-4 py-3" />}
      {files.data?.map((f) => (
        <Row key={f.id} file={f} canEdit={canEdit} onDelete={() => remove.mutate(f.id)} />
      ))}
      {remove.error && <ErrorNote error={remove.error} className="px-4 py-3" />}
      {files.data?.length === 0 && (
        <div className="flex flex-col gap-3 p-4">
          <p className="text-muted">Nothing uploaded yet. Crashes still come in, just harder to read.</p>
          <pre className="overflow-x-auto rounded-lg border border-border bg-bg px-4 py-3 font-mono text-xs leading-5 text-soft">{HOW_TO}</pre>
        </div>
      )}
    </SettingsGroup>
  );
}
