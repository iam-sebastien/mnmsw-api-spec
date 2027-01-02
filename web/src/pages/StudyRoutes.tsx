import { bookOfPath } from "@/study/books";
import { PROGRESS_PATH, STUDY_PATH } from "@/study/routes";
import { NotFoundPage } from "./NotFoundPage";
import { ProgressPage } from "./ProgressPage";
import { StudyPage } from "./StudyPage";
import { StudyTopicPage } from "./StudyTopicPage";

/**
 * The study pages, loaded together the first time one is opened so that the rest of the site does not carry them: the study
 * library, the progress page and the book pages. App.tsx decides whether an address is one of these (isStudyRoute).
 */
export default function StudyRoutes({ path }: { path: string }) {
  if (path === STUDY_PATH) return <StudyPage />;
  if (path === PROGRESS_PATH) return <ProgressPage />;
  const book = bookOfPath(path);
  return book ? <StudyTopicPage book={book} /> : <NotFoundPage />;
}
