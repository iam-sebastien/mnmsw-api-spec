import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fakeFileStore, studyFile } from "@/test/fakeFileStore";
import { MAX_FILE_BYTES } from "./files";
import { GROUP_KEY, StudyLibrary } from "./StudyLibrary";

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

const upload = (...files: File[]) => fireEvent.change(screen.getByLabelText("Add study files"), { target: { files } });

describe("the study library", () => {
  it("starts empty, says where files are kept, and promises nothing is uploaded", async () => {
    render(<StudyLibrary store={fakeFileStore()} />);
    expect(await screen.findByText("No files here yet.")).toBeInTheDocument();
    expect(screen.getByText(/are not uploaded anywhere/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Your study files" })).toBeInTheDocument();
  });

  it("adds a file under the chosen book, remembers the choice, and lists it with its size", async () => {
    const store = fakeFileStore();
    render(<StudyLibrary store={store} />);
    fireEvent.change(screen.getByLabelText("Add to"), { target: { value: "kubernetes" } });
    expect(localStorage.getItem(GROUP_KEY)).toBe("kubernetes");

    upload(new File(["# my notes"], "pods.md", { type: "text/markdown" }));

    expect(await screen.findByText("Added 1 file to Kubernetes.")).toBeInTheDocument();
    const row = (await screen.findByRole("button", { name: "Open pods" })).closest("li") as HTMLElement;
    expect(within(row).getByText(/MD · 1 KB · Kubernetes/)).toBeInTheDocument();
    expect([...store.all.values()][0]).toMatchObject({ name: "pods", filename: "pods.md", group: "kubernetes" });
  });

  it("files a drop on the section the same way, and skips what is over the limit", async () => {
    const store = fakeFileStore();
    const { container } = render(<StudyLibrary store={store} />);
    const big = new File(["x"], "huge.bin");
    Object.defineProperty(big, "size", { value: MAX_FILE_BYTES + 1 });

    fireEvent.drop(container.querySelector("section") as HTMLElement, { dataTransfer: { files: [new File(["a"], "a.txt"), big] } });

    expect(await screen.findByText("Added 1 file to Other. 1 skipped: over 100 MB.")).toBeInTheDocument();
    expect([...store.all.values()].map((file) => file.filename)).toEqual(["a.txt"]);
  });

  it("says so when the browser's storage is full, and keeps what was there", async () => {
    const store = fakeFileStore([studyFile({ filename: "kept.txt" })]);
    store.failPut = true;
    render(<StudyLibrary store={store} />);
    await screen.findByRole("button", { name: "Open kept" });

    upload(new File(["a"], "new.txt"));

    expect(await screen.findByText(/storage for the site is full/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open kept" })).toBeInTheDocument();
  });

  it("opens a text file as text, never as markup, and closes on Escape", async () => {
    const data = new TextEncoder().encode("<script>alert(1)</script>\nssh -p 22").buffer as ArrayBuffer;
    render(<StudyLibrary store={fakeFileStore([studyFile({ filename: "ssh.md", data })])} />);

    fireEvent.click(await screen.findByRole("button", { name: "Open ssh" }));

    const viewer = await screen.findByRole("region", { name: "ssh" });
    expect(viewer.querySelector("pre")?.textContent).toContain("<script>alert(1)</script>");
    expect(viewer.querySelector("script")).toBeNull();
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("region", { name: "ssh" })).toBeNull());
  });

  it("offers a PDF as a download with the reason it is not shown in the page, and a picture the browser cannot decode the same", async () => {
    render(<StudyLibrary store={fakeFileStore([studyFile({ filename: "book.pdf" }), studyFile({ filename: "board.png" })])} />);

    fireEvent.click(await screen.findByRole("button", { name: "Open book" }));
    expect(await screen.findByText(/does not show PDFs inside the site/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Download" })).toBeInTheDocument();
    expect(document.querySelector("iframe, embed, object")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Open board" }));
    expect(await screen.findByText(/picture could not be shown here/)).toBeInTheDocument();
  });

  it("downloads the file's own bytes", async () => {
    const created: Blob[] = [];
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: (blob: Blob) => (created.push(blob), "blob:x"), revokeObjectURL: vi.fn() }));
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    render(<StudyLibrary store={fakeFileStore([studyFile({ filename: "a.zip" })])} />);

    fireEvent.click(await screen.findByRole("button", { name: "Open a" }));
    fireEvent.click(await screen.findByRole("button", { name: "Download" }));

    expect(click).toHaveBeenCalledTimes(1);
    expect(created).toHaveLength(1);
    expect(created[0]!.size).toBe(5);
    vi.unstubAllGlobals();
  });

  it("moves a file to another book, and removes one only after asking", async () => {
    const store = fakeFileStore([studyFile({ filename: "a.txt" })]);
    render(<StudyLibrary store={store} />);
    await screen.findByRole("button", { name: "Open a" });

    fireEvent.change(screen.getByLabelText("Book for a"), { target: { value: "docker" } });
    expect(await screen.findByText("Moved “a” to Docker.")).toBeInTheDocument();
    expect(store.all.get("a.txt")?.group).toBe("docker");

    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    fireEvent.click(screen.getByRole("button", { name: "Remove a" }));
    await Promise.resolve();
    expect(store.all.size).toBe(1);
    fireEvent.click(screen.getByRole("button", { name: "Remove a" }));
    expect(await screen.findByText("Removed “a”.")).toBeInTheDocument();
    expect(store.all.size).toBe(0);
    expect(confirm).toHaveBeenCalledTimes(2);
  });

  it("shows one book's files when it is given one, and files new ones under it", async () => {
    const store = fakeFileStore([studyFile({ filename: "k.txt", group: "kubernetes" }), studyFile({ filename: "d.txt", group: "docker" })]);
    render(<StudyLibrary group="docker" store={store} />);

    expect(await screen.findByRole("heading", { level: 2, name: "Your files for Docker" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open d" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Open k" })).toBeNull();
    expect(screen.queryByLabelText("Add to")).toBeNull();

    upload(new File(["a"], "n.txt"));
    expect(await screen.findByText("Added 1 file to Docker.")).toBeInTheDocument();
  });

  it("filters the whole library by book from chips that count their files", async () => {
    render(<StudyLibrary store={fakeFileStore([studyFile({ filename: "k.txt", group: "kubernetes" }), studyFile({ filename: "d.txt", group: "docker" })])} />);
    await screen.findByRole("button", { name: "Open k" });

    fireEvent.click(screen.getByRole("button", { name: /^Docker 1$/ }));
    expect(screen.queryByRole("button", { name: "Open k" })).toBeNull();
    expect(screen.getByRole("button", { name: "Open d" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^All 2$/ }));
    expect(screen.getByRole("button", { name: "Open k" })).toBeInTheDocument();
  });

  it("says plainly when the browser has no storage for files", () => {
    render(<StudyLibrary store={null} />);
    expect(screen.getByText(/no storage the site can use for files/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Add files to/ })).toBeDisabled();
  });
});
