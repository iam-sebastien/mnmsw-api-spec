import ansible from "./icons/ansible.svg";
import aws from "./icons/aws.svg";
import azure from "./icons/azure.svg";
import behavioral from "./icons/behavioral.svg";
import cicd from "./icons/ci-cd.svg";
import databases from "./icons/databases.svg";
import docker from "./icons/docker.svg";
import gcp from "./icons/gcp.svg";
import git from "./icons/git.svg";
import kubernetes from "./icons/kubernetes.svg";
import linux from "./icons/linux.svg";
import networking from "./icons/networking.svg";
import observability from "./icons/observability-sre.svg";
import scripting from "./icons/scripting.svg";
import security from "./icons/security.svg";
import terraform from "./icons/terraform.svg";

/**
 * The mark each book wears on its cover, by the book's slug: the technology's own logo where there is one (Linux, Git, Docker,
 * Kubernetes, Terraform, Ansible, AWS, Azure, Google Cloud), a plain drawn symbol where there is not. They are bundled, so the shelves make no
 * outside request, and shown as pictures, so nothing in them runs.
 */
export const BOOK_ICONS: Record<string, string> = {
  linux,
  scripting,
  networking,
  git,
  docker,
  kubernetes,
  terraform,
  "ci-cd": cicd,
  "observability-sre": observability,
  security,
  ansible,
  databases,
  aws,
  azure,
  gcp,
  behavioral,
};
