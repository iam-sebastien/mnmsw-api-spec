import type { FileDetails, FileStore, StudyFile } from "@/study/files";

/** A file store in memory, for tests: jsdom has no IndexedDB. `failPut` makes the next add fail, as a full browser store does. */
export function fakeFileStore(initial: StudyFile[] = []): FileStore & { all: Map<string, StudyFile>; failPut: boolean } {
  const all = new Map(initial.map((file) => [file.id, file]));
  const store = {
    all,
    failPut: false,
    async list(): Promise<FileDetails[]> {
      return [...all.values()].map(({ data: _data, ...details }) => details);
    },
    async get(id: string) {
      return all.get(id) ?? null;
    },
    async put(file: StudyFile) {
      if (store.failPut) throw new Error("full");
      all.set(file.id, file);
    },
    async remove(id: string) {
      all.delete(id);
    },
    async regroup(id: string, group: string) {
      const file = all.get(id);
      if (file) all.set(id, { ...file, group });
    },
  };
  return store;
}

export function studyFile(overrides: Partial<StudyFile> & { filename: string }): StudyFile {
  const { filename } = overrides;
  return { id: filename, name: filename.replace(/\.[^.]+$/, ""), mime: "", group: "other", bytes: 5, added: 1_000, data: new TextEncoder().encode("hello").buffer as ArrayBuffer, ...overrides };
}
