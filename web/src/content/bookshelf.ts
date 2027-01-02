import { BOOKS_PATH } from "./books";

/**
 * The books on the Books page (/books): PDFs and cheatsheet pictures the owner reads from. The files are in app/static/assets and
 * the Python app serves them at /assets/<file> (with byte ranges, so a viewer can ask for a page at a time). They are other
 * people's work, so an entry names its author where its cover does, and the page says whose it is.
 */
export interface ShelfBook {
  id: string;
  title: string;
  /** A PDF, or a picture of a cheatsheet. */
  kind: "pdf" | "image";
  /** Who made it, as its cover says; left out where the file names no one. */
  author?: string;
  /** Where it is served. */
  file: string;
  /** How many pages a PDF has; a picture is one. */
  pages: number;
  bytes: number;
  /** Only the live library says it (content/ has none): a private book is read by its editor alone, and its file needs a token. */
  visibility?: "public" | "private";
}

export interface BookShelf {
  name: string;
  blurb: string;
  books: ShelfBook[];
}

export const BOOK_SHELVES: BookShelf[] = [
  {
    name: "Kubernetes",
    blurb: "Notes and a course handout on Kubernetes, from the first objects to the tools around them.",
    books: [
      {
        id: "complete-notes",
        title: "Kubernetes Complete Notes",
        kind: "pdf",
        author: "Rakesh Kumar",
        file: "/assets/book-kubernetes-complete-notes.pdf",
        pages: 13,
        bytes: 6_302_982,
      },
      {
        id: "complete-notes-cloud-devops",
        title: "Kubernetes Complete Notes: Cloud & DevOps",
        kind: "pdf",
        author: "Anas Kadambalath",
        file: "/assets/book-kubernetes-complete-notes-cloud-devops.pdf",
        pages: 15,
        bytes: 4_368_393,
      },
      {
        id: "container-orchestration",
        title: "Container Orchestration with Kubernetes",
        kind: "pdf",
        author: "TechWorld with Nana",
        file: "/assets/book-container-orchestration-with-kubernetes.pdf",
        pages: 84,
        bytes: 32_222_856,
      },
      {
        id: "kustomize-zero-to-hero",
        title: "Kustomize Zero to Hero",
        kind: "pdf",
        author: "iam-veeramalla (GitHub)",
        file: "/assets/book-kustomize-zero-to-hero.pdf",
        pages: 17,
        bytes: 126_806,
      },
    ],
  },
  {
    name: "Linux",
    blurb: "The command line, the filesystem and running a server, from notes and a course handout.",
    books: [
      {
        id: "linux-complete-notes",
        title: "Linux Complete Notes",
        kind: "pdf",
        author: "Anas Kadambalath",
        file: "/assets/book-linux-complete-notes.pdf",
        pages: 29,
        bytes: 6_279_084,
      },
      {
        id: "linux-server-administration",
        title: "Linux Server Administration: Complete Study Notes",
        kind: "pdf",
        file: "/assets/book-linux-server-administration.pdf",
        pages: 21,
        bytes: 5_727_310,
      },
      {
        id: "linux-handout",
        title: "Linux Handout",
        kind: "pdf",
        author: "TechWorld with Nana",
        file: "/assets/book-linux-handout.pdf",
        pages: 109,
        bytes: 45_248_459,
      },
    ],
  },
  {
    name: "Git",
    blurb: "Version control, from the first commit to working with a team.",
    books: [
      {
        id: "git-complete-notes",
        title: "Git Complete Notes",
        kind: "pdf",
        author: "Rakesh Kumar",
        file: "/assets/book-git-complete-notes.pdf",
        pages: 19,
        bytes: 7_165_757,
      },
      {
        id: "git-handout",
        title: "Git Handout",
        kind: "pdf",
        author: "TechWorld with Nana",
        file: "/assets/book-git-handout.pdf",
        pages: 20,
        bytes: 7_265_855,
      },
    ],
  },
  {
    name: "Docker",
    blurb: "Containers and images, volumes, networks and Compose.",
    books: [
      {
        id: "docker-study-notes",
        title: "Docker & Containerization: Complete Study Notes",
        kind: "pdf",
        file: "/assets/book-docker-study-notes.pdf",
        pages: 21,
        bytes: 2_593_096,
      },
      {
        id: "docker-notes",
        title: "Docker Notes",
        kind: "pdf",
        file: "/assets/book-docker-notes.pdf",
        pages: 8,
        bytes: 1_303_027,
      },
      {
        id: "docker-handout",
        title: "Docker Handout",
        kind: "pdf",
        author: "TechWorld with Nana",
        file: "/assets/book-docker-handout.pdf",
        pages: 33,
        bytes: 11_518_793,
      },
    ],
  },
  {
    name: "CI/CD & Builds",
    blurb: "Pipelines, build tools and the artifact repository behind them.",
    books: [
      {
        id: "jenkins-complete-notes",
        title: "Jenkins Complete Notes",
        kind: "pdf",
        author: "Rakesh Kumar",
        file: "/assets/book-jenkins-complete-notes.pdf",
        pages: 13,
        bytes: 6_223_773,
      },
      {
        id: "jenkins-handout",
        title: "Jenkins Handout",
        kind: "pdf",
        author: "TechWorld with Nana",
        file: "/assets/book-jenkins-handout.pdf",
        pages: 43,
        bytes: 12_893_247,
      },
      {
        id: "build-tools-handout",
        title: "Build Tools Handout",
        kind: "pdf",
        author: "TechWorld with Nana",
        file: "/assets/book-build-tools-handout.pdf",
        pages: 31,
        bytes: 8_019_592,
      },
      {
        id: "nexus-handout",
        title: "Nexus Handout",
        kind: "pdf",
        author: "TechWorld with Nana",
        file: "/assets/book-nexus-handout.pdf",
        pages: 20,
        bytes: 7_649_691,
      },
    ],
  },
  {
    name: "Cloud & IaC",
    blurb: "Cloud basics, AWS and Terraform, as courses to work through.",
    books: [
      {
        id: "aws-devops-zero-to-hero",
        title: "AWS DevOps Zero to Hero",
        kind: "pdf",
        author: "iam-veeramalla (GitHub)",
        file: "/assets/book-aws-devops-zero-to-hero.pdf",
        pages: 136,
        bytes: 727_486,
      },
      {
        id: "terraform-zero-to-hero",
        title: "Terraform Zero to Hero",
        kind: "pdf",
        author: "iam-veeramalla (GitHub)",
        file: "/assets/book-terraform-zero-to-hero.pdf",
        pages: 46,
        bytes: 271_940,
      },
      {
        id: "cloud-iaas-handout",
        title: "Cloud Basics & IaaS Handout",
        kind: "pdf",
        author: "TechWorld with Nana",
        file: "/assets/book-cloud-iaas-handout.pdf",
        pages: 14,
        bytes: 4_627_540,
      },
    ],
  },
  {
    name: "Python & Automation",
    blurb: "Programming with Python, and using it to automate infrastructure tasks on AWS.",
    books: [
      {
        id: "python-programming-handout",
        title: "Programming with Python Handout",
        kind: "pdf",
        author: "TechWorld with Nana",
        file: "/assets/book-python-programming-handout.pdf",
        pages: 20,
        bytes: 6_702_695,
      },
      {
        id: "python-automation-handout",
        title: "Automation with Python Handout",
        kind: "pdf",
        author: "TechWorld with Nana",
        file: "/assets/book-python-automation-handout.pdf",
        pages: 11,
        bytes: 6_892_185,
      },
    ],
  },
  {
    name: "DevOps Basics",
    blurb: "What DevOps is, how services are split, how they are secured and where their data lives.",
    books: [
      {
        id: "intro-devops-handout",
        title: "Intro to DevOps Handout",
        kind: "pdf",
        author: "TechWorld with Nana",
        file: "/assets/book-intro-devops-handout.pdf",
        pages: 11,
        bytes: 692_532,
      },
      {
        id: "microservices-handbook",
        title: "Microservices Complete Handbook",
        kind: "pdf",
        author: "Rakesh Kumar",
        file: "/assets/book-microservices-handbook.pdf",
        pages: 18,
        bytes: 1_844_420,
      },
      {
        id: "devsecops-zero-to-hero",
        title: "DevSecOps Zero to Hero",
        kind: "pdf",
        author: "iam-veeramalla (GitHub)",
        file: "/assets/book-devsecops-zero-to-hero.pdf",
        pages: 40,
        bytes: 295_472,
      },
      {
        id: "databases-handout",
        title: "Databases Handout",
        kind: "pdf",
        author: "TechWorld with Nana",
        file: "/assets/book-databases-handout.pdf",
        pages: 20,
        bytes: 4_690_903,
      },
    ],
  },
  {
    name: "Cheatsheets",
    blurb: "Short references to keep open while working.",
    books: [
      {
        id: "production-troubleshooting",
        title: "Kubernetes Production Troubleshooting",
        kind: "image",
        file: "/assets/book-kubernetes-production-troubleshooting.jpg",
        pages: 1,
        bytes: 220_926,
      },
      {
        id: "argo-cd-pipeline",
        title: "CI/CD with Argo CD",
        kind: "image",
        author: "IT Engineer",
        file: "/assets/book-cicd-with-argo-cd.jpg",
        pages: 1,
        bytes: 507_491,
      },
      {
        id: "kubernetes-autoscaling",
        title: "Kubernetes Autoscaling",
        kind: "image",
        author: "IT Engineer",
        file: "/assets/book-kubernetes-autoscaling.jpg",
        pages: 1,
        bytes: 473_383,
      },
      {
        id: "devops-commands-cheat-sheet",
        title: "DevOps Commands Cheat Sheet",
        kind: "pdf",
        file: "/assets/book-devops-commands-cheat-sheet.pdf",
        pages: 21,
        bytes: 193_113,
      },
    ],
  },
  {
    name: "Interview Prep",
    blurb: "Questions and short answers to revise from, and a scenario sheet.",
    books: [
      {
        id: "devops-interview-cheat-sheet",
        title: "DevOps Interview Preparation Cheat Sheet",
        kind: "pdf",
        file: "/assets/book-devops-interview-cheat-sheet.pdf",
        pages: 12,
        bytes: 84_535,
      },
      {
        id: "devops-100-questions",
        title: "100 DevOps Engineer Interview Questions and Answers",
        kind: "pdf",
        author: "Jyothi Mulkuntla",
        file: "/assets/book-devops-100-questions.pdf",
        pages: 10,
        bytes: 24_012_615,
      },
      {
        id: "terraform-interview-questions",
        title: "Terraform Interview Questions & Short Answers",
        kind: "pdf",
        author: "Vyomanant Academy",
        file: "/assets/book-terraform-interview-questions.pdf",
        pages: 10,
        bytes: 21_155_708,
      },
      {
        id: "devops-scenario-questions",
        title: "DevOps Scenario Based Interview Questions",
        kind: "image",
        file: "/assets/book-devops-scenario-questions.jpg",
        pages: 1,
        bytes: 410_387,
      },
    ],
  },
];

export const bookCount = (): number => BOOK_SHELVES.reduce((sum, shelf) => sum + shelf.books.length, 0);

/** A book and the shelf it stands on, by its id. */
export function bookById(id: string): { book: ShelfBook; shelf: BookShelf } | undefined {
  for (const shelf of BOOK_SHELVES) {
    const book = shelf.books.find((one) => one.id === id);
    if (book) return { book, shelf };
  }
  return undefined;
}

/** Where a book is read, such as /books/complete-notes: a page of its own, in the reader the interview books use. */
export const bookReadPath = (id: string) => `${BOOKS_PATH}/${id}`;

/** The book an address names as its reader, or nothing (/books/notebook is the notebook, not a book). Only for the seed list. */
export function bookOfReadPath(path: string) {
  const match = /^\/books\/([a-z0-9-]+)$/.exec(path);
  return match ? bookById(match[1] as string) : undefined;
}

/**
 * The id an address names as a book's reader, whether or not the seed list knows it: a book added from the site has an address the
 * moment it is added, and the library (content of the reader page) says whether it exists and whether this visitor may read it.
 */
export function bookIdOfReadPath(path: string): string | undefined {
  const match = /^\/books\/([a-z0-9][a-z0-9-]{0,63})$/.exec(path);
  return match && match[1] !== "notebook" ? match[1] : undefined;
}
