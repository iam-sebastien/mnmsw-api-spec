import { cleanData, type AccountData } from "./data";

/** A call to the account service that did not go through. `status` 0 is no answer at all; `version` is what is saved now, with a 412. */
export class AccountError extends Error {
  constructor(public status: number, message: string, public version?: number) {
    super(message);
  }
}

export interface Remote {
  version: number;
  data: AccountData | null;
}

const URL = "/api/account/data";

async function ask(token: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(URL, { ...init, cache: "no-store", headers: { Accept: "application/json", Authorization: `Bearer ${token}`, ...init.headers } });
  } catch {
    throw new AccountError(0, "The account service could not be reached.");
  }
}

async function json(response: Response): Promise<Record<string, unknown>> {
  try {
    const value: unknown = await response.json();
    return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

const versionOf = (value: unknown) => (typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : undefined);

async function failure(response: Response): Promise<AccountError> {
  const body = await json(response);
  return new AccountError(response.status, typeof body.error === "string" ? body.error : `The account service answered ${response.status}.`, versionOf(body.version));
}

/** What is saved for the signed-in account (version 0 and no data where nothing is). */
export async function getAccount(token: string): Promise<Remote> {
  const response = await ask(token, { method: "GET" });
  if (!response.ok) throw await failure(response);
  const body = await json(response);
  const version = versionOf(body.version);
  if (version === undefined) throw new AccountError(502, "The account service sent an answer this page cannot read.");
  return { version, data: body.data === null ? null : cleanData(body.data) };
}

/** Replaces what is saved, if it is still the version that was read; the new version. A 412 carries the version that is there now. */
export async function putAccount(token: string, version: number, data: AccountData): Promise<number> {
  const response = await ask(token, { method: "PUT", headers: { "Content-Type": "application/json", "If-Match": String(version) }, body: JSON.stringify({ data }) });
  if (!response.ok) throw await failure(response);
  const next = versionOf((await json(response)).version);
  if (next === undefined) throw new AccountError(502, "The account service sent an answer this page cannot read.");
  return next;
}

export async function deleteAccount(token: string): Promise<void> {
  const response = await ask(token, { method: "DELETE" });
  if (!response.ok) throw await failure(response);
}
