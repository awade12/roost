import { useState } from "react";
import { Loading, NoGame } from "../../components/page/Page.tsx";
import { PageBar } from "../../components/page/PageBar.tsx";
import { Button, EmptyState, ErrorNote, Input, Select } from "../../components/ui/index.ts";
import { useCurrentOrg, useEnvironment } from "../studio/index.ts";
import { NO_FILTERS, useDownloadSignups, useSignups, type PhoneFilter, type SignupFilters, type SignupState } from "./api/use-signups.ts";
import { PickedActions } from "./components/PickedActions.tsx";
import { SignupList } from "./components/SignupList.tsx";

const STATES: { value: SignupState; label: string }[] = [
  { value: "all", label: "Everyone" },
  { value: "confirmed", label: "Confirmed" },
  { value: "unconfirmed", label: "Not confirmed" },
  { value: "ready", label: "Ready to invite" },
  { value: "invited", label: "Invited" },
];
const PHONES: { value: PhoneFilter; label: string }[] = [
  { value: "all", label: "Any phone" },
  { value: "iphone", label: "iPhone" },
  { value: "android", label: "Android" },
  { value: "none", label: "No phone given" },
];

function Filters({ filters, onChange }: { filters: SignupFilters; onChange: (f: SignupFilters) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2 px-5 pt-1 pb-4 sm:flex sm:items-center">
      <Input size="sm" className="col-span-2 sm:w-64" placeholder="Email, or part of one" aria-label="Search sign-ups" value={filters.q} onChange={(e) => onChange({ ...filters, q: e.target.value })} />
      <Select aria-label="Status" size="sm" className="sm:w-36" value={filters.state} options={STATES} onChange={(state) => onChange({ ...filters, state })} />
      <Select aria-label="Phone" size="sm" className="sm:w-36" value={filters.phone} options={PHONES} onChange={(phone) => onChange({ ...filters, phone })} />
    </div>
  );
}

function Empty({ filtered }: { filtered: boolean }) {
  if (filtered) return <EmptyState title="No one matches">Try another search or fewer filters.</EmptyState>;
  return (
    <EmptyState title="No sign-ups yet">
      People who ask to join the test on your game's website show up here. Point its form at <code className="font-mono text-xs">/v1/signups</code> with a client key.
    </EmptyState>
  );
}

type Props = { environmentId: string; fileName: string };

function Signups({ environmentId, fileName }: Props) {
  const [filters, setFilters] = useState(NO_FILTERS);
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const list = useSignups(environmentId, filters);
  const download = useDownloadSignups(environmentId, fileName);
  const canEdit = (useCurrentOrg()?.role ?? "viewer") !== "viewer";
  const people = list.data?.pages.flatMap((p) => p.signups) ?? [];
  const total = list.data?.pages[0]?.total ?? 0;
  const clear = () => setPicked(new Set());
  const chosen = people.filter((p) => picked.has(p.id));
  return (
    <div className="flex flex-col pb-6">
      {canEdit && (
        <PageBar
          actions={
            <Button size="bar" disabled={total === 0 || download.isPending} onClick={() => download.mutate(filters)}>
              {download.isPending ? "Downloading…" : "Download CSV"}
            </Button>
          }
        />
      )}
      <Filters
        filters={filters}
        onChange={(next) => {
          clear();
          setFilters(next);
        }}
      />
      {download.isError && <ErrorNote error={download.error} className="px-5 pb-3" />}
      {list.isPending && <p className="px-5 py-3 text-muted">Loading…</p>}
      {list.isError && <ErrorNote error={list.error} onRetry={() => void list.refetch()} className="px-5 py-3" />}
      {list.data && people.length === 0 && <Empty filtered={JSON.stringify({ ...filters, q: filters.q.trim() }) !== JSON.stringify(NO_FILTERS)} />}
      {people.length > 0 && (
        <SignupList
          signups={people}
          total={total}
          picked={new Set(chosen.map((p) => p.id))}
          onPick={canEdit ? setPicked : undefined}
          actions={<PickedActions environmentId={environmentId} people={chosen} onDone={clear} />}
        />
      )}
      {list.hasNextPage && (
        <div className="px-3 pt-3">
          <Button variant="ghost" className="font-medium" disabled={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
            {list.isFetchingNextPage ? "Loading…" : "Show older sign-ups"}
          </Button>
        </div>
      )}
    </div>
  );
}

/** Who asked on the game's website to join its test, for the selected environment. */
export function SignupsPage() {
  const { selected, games } = useEnvironment();
  if (games.isPending) return <Loading />;
  if (!selected) return <NoGame>People who ask to join your game's test show up here.</NoGame>;
  return <Signups key={selected.env.id} environmentId={selected.env.id} fileName={`${selected.game.slug}-${selected.env.name}-sign-ups.csv`} />;
}
