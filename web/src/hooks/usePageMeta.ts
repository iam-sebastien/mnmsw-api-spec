import { useEffect } from "react";
import { pageMeta } from "@/content/pageMeta";

/** Gives the tab its page's own title, and the description its page's own sentence, whichever page is showing. */
export function usePageMeta(path: string): void {
  useEffect(() => {
    const { title, description } = pageMeta(path);
    document.title = title;
    let tag = document.head.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!tag) {
      tag = document.createElement("meta");
      tag.name = "description";
      document.head.append(tag);
    }
    tag.content = description;
  }, [path]);
}
