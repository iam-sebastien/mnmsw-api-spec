import { describe, expect, it } from "vitest";
import { sectionOf } from "./access";

describe("which part of the site an address belongs to", () => {
  it("puts the Books shelves, each book and its reader under books", () => {
    for (const path of ["/books", "/books/linux-complete-notes", "/books/some-new-book-1"]) expect(sectionOf(path), path).toBe("books");
  });

  it("puts the interview questions, each book of them and its reader under study", () => {
    for (const path of ["/study", "/study/terraform", "/study/git/book"]) expect(sectionOf(path), path).toBe("study");
  });

  it("puts Explore environment under environment", () => {
    expect(sectionOf("/environment")).toBe("environment");
  });

  it("leaves every other page open, the visitor's own notebook and progress included", () => {
    for (const path of ["/", "/skills", "/about", "/interview", "/progress", "/books/notebook", "/signin", "/signup", "/study/not-a-book", "/nope"]) {
      expect(sectionOf(path), path).toBeUndefined();
    }
  });
});
