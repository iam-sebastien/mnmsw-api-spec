import type { Row } from "@/study/books";

/** One question as the reader sets it: the row from the book's list, with its answer beside it. */
export interface ReaderItem extends Row {
  html: string;
  mmd?: string;
}
