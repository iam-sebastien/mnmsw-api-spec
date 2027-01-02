import { useEffect, useMemo, useState } from "react";
import { AccountNote } from "@/components/account/AccountNote";
import { PageHead } from "@/components/page/parts";
import { useAccountsEnabled } from "@/account/enabled";
import { requestSync, startAccountSync, SYNCED_EVENT } from "@/account/runner";
import { getStorage } from "@/lib/storage";
import { STUDY_PATH, bookPath } from "@/study/books";
import { browserFileStore, type FileDetails, type FileStore } from "@/study/files";
import { PATHS, SKILLS } from "@/study/paths";
import { doneCount, loadProgress, nextUp, progressStats, recentActivity, saveProgress, toggle, type Tick } from "@/study/progress";
import "@/styles/pages.css";
import "@/styles/study.css";

const when = (time: number) => new Date(time).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/**
 * Your progress (/progress): the sixteen learning paths with four boxes each, what to look at next, and what you added. Every
 * figure is read from this browser, from what you ticked and the files in the study library;
 * a new visitor sees zeros and an empty page, and nothing is sent anywhere unless they have signed in to an account (components/account). The private operations dashboard is a different page (/dashboard).
 */
export function ProgressPage({ store: given }: { store?: FileStore | null }) {
  const [progress, setProgress] = useState(() => loadProgress(getStorage()));
  const [kept, setKept] = useState(true);
  const [files, setFiles] = useState<FileDetails[]>([]);
  const accounts = useAccountsEnabled();

  // A signed-in visitor's ticks are saved to their account too, and what another device saved arrives here.
  useEffect(() => {
    const reread = () => setProgress(loadProgress(getStorage()));
    window.addEventListener(SYNCED_EVENT, reread);
    void startAccountSync();
    return () => window.removeEventListener(SYNCED_EVENT, reread);
  }, []);

  useEffect(() => {
    let current = true;
    const store = given === undefined ? browserFileStore() : given;
    store?.list().then(
      (all) => current && setFiles(all.sort((a, b) => b.added - a.added)),
      () => undefined,
    );
    return () => {
      current = false;
    };
  }, [given]);

  const tick = (id: string, key: Tick) => {
    const next = toggle(progress, id, key, Date.now());
    setProgress(next);
    setKept(saveProgress(getStorage(), next));
    requestSync();
  };

  const stats = useMemo(() => progressStats(progress), [progress]);
  const next = useMemo(() => nextUp(progress), [progress]);
  const activity = useMemo(() => recentActivity(progress, files), [progress, files]);
  const cards: [string, string | number][] = [
    ["Paths started", `${stats.started} of ${PATHS.length}`],
    ["Paths fully ticked", stats.complete],
    ["Marked for revision", stats.revise],
    ["Study files", files.length],
  ];

  return (
    <main className="pf shell">
      <PageHead title="Your" em="progress." note={accounts ? "Kept in this browser, and in your account when you are signed in. Signed out, nothing is uploaded, and clearing this site's data clears it." : "Kept in this browser, on this device. Nothing is uploaded, and clearing this site's data clears it."} />
      <AccountNote what="progress" />

      <ul className="prog-stats" aria-label="Totals">
        {cards.map(([label, value]) => <li key={label}><span>{label}</span><b>{value}</b></li>)}
      </ul>

      <div className="prog-cols">
        <section className="prog-block" aria-labelledby="prog-next">
          <h2 id="prog-next">What to study next</h2>
          <ul className="prog-list">
            {next.map(({ path, why }) => (
              <li key={path.id}>
                <a href={path.book ? bookPath(path.book) : "#paths"}>{path.title}</a>
                <span>{why}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="prog-block" aria-labelledby="prog-activity">
          <h2 id="prog-activity">Recent activity</h2>
          {activity.length === 0 ? <p>Nothing yet. Tick a box below or add a study file and it shows up here.</p> : (
            <ul className="prog-list">
              {activity.map((one) => <li key={`${one.at}-${one.text}`}><a href={one.href}>{one.text}</a><span>{when(one.at)}</span></li>)}
            </ul>
          )}
        </section>
      </div>

      <section id="paths" className="prog-paths" aria-labelledby="prog-paths">
        <h2 id="prog-paths">Learning paths</h2>
        <p>Tick a box only when it is true. Opening a book does not count; being able to do it does.</p>
        {kept ? null : <p role="alert">This browser would not keep your ticks, so they will be gone when you leave this page.</p>}
        <ul>
          {PATHS.map((path) => {
            const one = progress[path.id] ?? {};
            return (
              <li key={path.id} className="prog-path">
                <span className="prog-path__name">
                  {path.book ? <a href={bookPath(path.book)}>{path.title}</a> : <span>{path.title}</span>}
                  <i className="prog-path__bar" style={{ "--w": `${doneCount(progress, path.id) * 25}%` } as React.CSSProperties} role="img" aria-label={`${doneCount(progress, path.id)} of ${SKILLS.length} skills ticked`} />
                </span>
                {SKILLS.map((skill) => (
                  <label key={skill.key}>
                    <input type="checkbox" aria-label={`${skill.label}: ${path.title}`} checked={!!one[skill.key]} onChange={() => tick(path.id, skill.key)} />
                    <span>{skill.label}</span>
                  </label>
                ))}
                <label>
                  <input type="checkbox" aria-label={`Revise: ${path.title}`} checked={!!one.revise} onChange={() => tick(path.id, "revise")} />
                  <span>Revise</span>
                </label>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="prog-cols">
        <section className="prog-block" aria-labelledby="prog-files">
          <h2 id="prog-files">Study files</h2>
          {files.length === 0 ? <p>No files added yet.</p> : (
            <ul className="prog-list">
              {files.slice(0, 4).map((file) => <li key={file.id}><a href={`${STUDY_PATH}#study-files`}>{file.name}</a><span>{when(file.added)}</span></li>)}
            </ul>
          )}
          <p><a className="prog-more" href={`${STUDY_PATH}#study-files`}>Open the study files →</a></p>
        </section>
      </div>
    </main>
  );
}

