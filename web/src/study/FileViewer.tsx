import { useEffect, useRef, useState } from "react";
import { kindOf, type StudyFile } from "./files";

/** How much of a text file is shown; the rest is there to download. */
const TEXT_LIMIT = 2 * 1024 * 1024;

/** The widest picture drawn, in pixels: a larger one is scaled down so a photo of a whiteboard does not take a gigabyte. */
const MAX_SIDE = 2400;

type Shown = { state: "working" } | { state: "text"; text: string } | { state: "image" } | { state: "none"; why: string };

const WHY: Record<string, string> = {
  pdf: "This page does not show PDFs inside the site, because its security policy does not allow embedded files. Download it to read it in your PDF viewer.",
  other: "This kind of file cannot be shown in the browser. Download it to open it on your computer.",
  image: "This picture could not be shown here. Download it to open it on your computer.",
};

/**
 * One study file, opened in place: text as text, a picture drawn on a canvas, anything else offered as a download. The page's
 * security policy lets nothing be embedded from a file's address, so there is no frame and no <img src>: a picture is decoded in
 * the browser and drawn, and text is only ever shown as text, never as markup.
 */
export function FileViewer({ file, onClose }: { file: StudyFile; onClose: () => void }) {
  const kind = kindOf(file.filename);
  const canvas = useRef<HTMLCanvasElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [shown, setShown] = useState<Shown>(() =>
    kind === "text" ? { state: "text", text: new TextDecoder().decode(file.data.slice(0, TEXT_LIMIT)) } : kind === "image" ? { state: "working" } : { state: "none", why: WHY[kind] ?? "" },
  );

  useEffect(() => {
    heading.current?.focus();
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);

  // The download: the file's own bytes, as an address made for the click and let go of a moment later.
  const download = () => {
    const url = URL.createObjectURL(new Blob([file.data], { type: "application/octet-stream" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = file.filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  useEffect(() => {
    if (kind !== "image") return;
    let cancelled = false;
    const give = (next: Shown) => {
      if (!cancelled) setShown(next);
    };
    (async () => {
      try {
        if (typeof createImageBitmap !== "function") throw new Error("no decoder");
        const bitmap = await createImageBitmap(new Blob([file.data]));
        const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
        const target = canvas.current;
        const context = target?.getContext("2d");
        if (cancelled) return bitmap.close();
        if (!target || !context) throw new Error("no canvas");
        target.width = Math.round(bitmap.width * scale);
        target.height = Math.round(bitmap.height * scale);
        context.drawImage(bitmap, 0, 0, target.width, target.height);
        bitmap.close();
        give({ state: "image" });
      } catch {
        give({ state: "none", why: WHY.image as string });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [file, kind]);

  return (
    <section className="study-viewer" aria-labelledby="study-viewer-title">
      <div className="study-viewer__bar">
        <h3 id="study-viewer-title" ref={heading} tabIndex={-1}>{file.name}</h3>
        <button type="button" className="study-button" onClick={download}>Download</button>
        <button type="button" className="study-button" onClick={onClose}>Close</button>
      </div>
      {kind === "image" ? <canvas ref={canvas} className="study-viewer__image" role="img" aria-label={file.name} hidden={shown.state !== "image"} /> : null}
      {shown.state === "working" ? <p role="status" className="study-viewer__note">Opening the picture…</p> : null}
      {shown.state === "text" ? <pre translate="no" className="study-viewer__text">{shown.text}</pre> : null}
      {shown.state === "none" ? <p className="study-viewer__note">{shown.why}</p> : null}
    </section>
  );
}
