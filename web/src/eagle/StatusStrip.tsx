import type { PublicStatus } from '@/api/status'
import { INVENTORY_PATH } from '@/content/inventory'
import { usePublicStatus } from '@/hooks/usePublicStatus'
import { isSnapshot, snapshotDate } from '@/snapshot'

/** The three numbers the strip can show, all counted from the application list the public status feed already sends. */
export interface StatusFigures {
  platform: 'healthy' | 'degraded'
  total: number
  synced: number
  healthy: number
}

/**
 * What the strip may say from what the feed said, or null when there is nothing live to say. A feed that is
 * unavailable, out of date, or has no applications in it shows no numbers at all: a count taken from old or missing data
 * would read as a measurement that nobody made.
 */
export function figures(feed: Pick<PublicStatus, 'status' | 'applications'> & { stale: boolean }): StatusFigures | null {
  const applications = feed.applications
  if (feed.status === 'unavailable' || feed.stale || !applications || applications.length === 0) return null
  return {
    platform: feed.status,
    total: applications.length,
    synced: applications.filter((app) => app.sync === 'Synced').length,
    healthy: applications.filter((app) => app.health === 'Healthy').length,
  }
}

function Cell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="eh-status-cell">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}

/**
 * Live proof under the headline: is the platform up, and how many of its applications are in step with Git. It is a link
 * to the page that lists every application, so each number is one click from the list it was counted from. It asks the
 * same feed as the other pages (/api/public/status), and shows nothing it did not get from it.
 */
export function StatusStrip() {
  const feed = usePublicStatus(true)
  return <StatusStripView feed={feed} />
}

/** The strip for a feed the page already holds: a page that asks the status feed for other reasons passes its answer here rather than asking twice. */
export function StatusStripView({ feed }: { feed: ReturnType<typeof usePublicStatus> }) {
  const live = figures(feed)
  // In a saved copy (snapshot.ts) the strip says so and gives the date, rather than calling saved numbers live.
  const saved = isSnapshot()
  const date = saved ? snapshotDate(feed.checked_at) : null

  // Until the first answer, keep the strip's height so the headline does not jump when it arrives.
  if (feed.loading) return <div className="eh-status" aria-hidden="true" />

  if (!live) {
    return (
      <p className="eh-status eh-status--off">
        <span className="eh-dot" data-state="off" aria-hidden="true" />
        {saved
          ? 'No saved status in this copy'
          : feed.stale && feed.status !== 'unavailable'
            ? 'Live status is out of date'
            : 'Live status unavailable right now'}
      </p>
    )
  }

  return (
    <a className="eh-status" href={INVENTORY_PATH}>
      <dl className="eh-status-list">
        <Cell label={saved && date ? `On ${date}` : 'Platform'}>
          <span className="eh-dot" data-state={live.platform} aria-hidden="true" />
          {live.platform === 'healthy' ? 'Healthy' : 'Degraded'}
        </Cell>
        <Cell label="Apps synced to Git">
          {live.synced} of {live.total}
        </Cell>
        <Cell label="Apps healthy">
          {live.healthy} of {live.total}
        </Cell>
      </dl>
      <span className="eh-sr">
        {saved ? `A saved copy${date ? ` from ${date}` : ''}. See every application.` : 'Live from the cluster. See every application.'}
      </span>
    </a>
  )
}
