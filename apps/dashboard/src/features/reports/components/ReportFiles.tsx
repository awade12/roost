import { useState } from "react";
import { Block } from "../../../components/page/Block.tsx";
import { Files } from "../../../components/page/Facts.tsx";
import { formatBytes } from "../../../lib/format.ts";
import { useImageAttachment, type ReportDetail } from "../api/use-reports.ts";

type File = ReportDetail["attachments"][number];
const IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);

function Screenshot({ file }: { file: File }) {
  const image = useImageAttachment(file.id, file.contentType);
  // The upload finished, but what the game sent isn't a picture the browser can read.
  const [broken, setBroken] = useState(false);
  if (image.isError || broken) {
    return (
      <>
        <p className="text-danger">Couldn't show {file.name}</p>
        <Files files={[file]} />
      </>
    );
  }
  if (!image.url) return <div className="h-48 rounded-[10px] bg-raised" />;
  return (
    <figure className="flex max-w-full flex-col items-start gap-2">
      <a href={image.url} target="_blank" rel="noreferrer" className="block max-w-full overflow-hidden rounded-[10px] border border-border outline-none focus-visible:ring-2 focus-visible:ring-muted/60">
        <img src={image.url} alt={file.name} onError={() => setBroken(true)} className="max-h-[480px] max-w-full bg-bg object-contain" />
      </a>
      <figcaption className="flex max-w-full gap-3 text-dim">
        <span className="truncate" title={file.name}>
          {file.name}, {formatBytes(file.size)}
        </span>
        <a className="shrink-0 font-medium text-muted hover:text-fg" href={`/admin/attachments/${file.id}`} download={file.name}>
          Download
        </a>
      </figcaption>
    </figure>
  );
}

/** Pictures shown inline (as images only), other files as a list. Everything is also a download. */
export function ReportFiles({ files }: { files: File[] }) {
  if (files.length === 0) return null;
  const pictures = files.filter((f) => IMAGE_TYPES.has(f.contentType));
  const rest = files.filter((f) => !IMAGE_TYPES.has(f.contentType));
  return (
    <Block title="What they sent along">
      {pictures.map((f) => (
        <Screenshot key={f.id} file={f} />
      ))}
      {rest.length > 0 && <Files files={rest} />}
    </Block>
  );
}
