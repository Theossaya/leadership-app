import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { requireAuth, isAdminOrOffice } from '@/lib/auth'
import { getCurrentService, getRecentServices, formatDayLong } from '@/lib/utils'
import { getWeekSummary, statusText } from '@/lib/reports'
import PrintButton from '@/components/admin/PrintButton'

export const metadata = { title: 'Service report — SaltCity Leadership' }

export default async function ExportPage({
  searchParams,
}: {
  searchParams: { service?: string }
}) {
  const { profile } = await requireAuth()
  if (!isAdminOrOffice(profile.role)) redirect('/')

  const supabase = createClient()
  const recent = getRecentServices(6)
  const service = recent.find((s) => s.date === searchParams.service) ?? getCurrentService()
  const summary = await getWeekSummary(supabase, service.date)
  const t = summary.totals
  // Flat call list across every company, sorted so missing numbers sink to the bottom
  const absentees = summary.rows
    .flatMap((r) => r.absentees.map((a) => ({ ...a, company: r.company })))
    .sort((a, b) => (a.phone ? 0 : 1) - (b.phone ? 0 : 1) || a.name.localeCompare(b.name))

  return (
    <main className="max-w-[840px] mx-auto px-6 py-8 print:py-0 text-ink">
      {/* Controls — hidden when printing */}
      <div className="no-print flex items-center justify-between gap-3 mb-6">
        <Link href="/report" className="text-[13px] text-primary font-semibold">
          ← Back to reports
        </Link>
        <div className="flex items-center gap-2">
          <a
            href={`/export/csv?service=${service.date}`}
            className="inline-flex items-center justify-center px-4 py-2 rounded-[10px] bg-transparent
                       text-ink text-[13px] font-medium shadow-[inset_0_0_0_1px_var(--rule-strong)]"
          >
            Download CSV
          </a>
          <PrintButton />
        </div>
      </div>

      {/* Pick which service to export */}
      <div className="no-print flex gap-2 mb-6 flex-wrap">
        {recent.map((s) => (
          <Link
            key={s.date}
            href={`/export?service=${s.date}`}
            className={`px-3 py-1.5 rounded-[9px] text-[12.5px] font-medium
                        ${s.date === service.date ? 'bg-primary text-primary-ink' : 'bg-bg-2 text-ink-2'}`}
          >
            {s.longLabel}
          </Link>
        ))}
      </div>

      {/* Document */}
      <header className="border-b border-[var(--rule-strong)] pb-4 mb-5">
        <h1 className="text-[24px] font-semibold tracking-[-0.02em] m-0">
          SaltCity Leadership — Company Attendance Report
        </h1>
        <p className="text-[13.5px] text-ink-2 mt-1">
          {service.longLabel} ({service.timeLabel}) · generated {formatDayLong()}
        </p>
        <p className="text-[13.5px] text-ink-2 mt-2">
          <b>{t.submitted} of {t.companies}</b> companies submitted · {t.present} present ·{' '}
          {t.absent} absent · {t.openCares} open follow-ups
          {summary.allIn ? ' · all reports in' : ` · ${t.companies - t.submitted} outstanding`}
        </p>
      </header>

      <table className="w-full border-collapse text-[13px]">
        <thead>
          <tr className="text-left text-ink-3 border-b border-[var(--rule-strong)]">
            <th className="py-2 pr-3 font-semibold">Company</th>
            <th className="py-2 pr-3 font-semibold">Leader</th>
            <th className="py-2 pr-3 font-semibold">Status</th>
            <th className="py-2 pr-3 font-semibold text-right">Present</th>
            <th className="py-2 pr-3 font-semibold text-right">Absent</th>
            <th className="py-2 pr-3 font-semibold text-right">Care</th>
          </tr>
        </thead>
        <tbody>
          {summary.rows.map((r) => (
            <tr key={r.companyId} className="border-b border-[var(--rule)] align-top">
              <td className="py-2.5 pr-3 font-medium">{r.company}</td>
              <td className="py-2.5 pr-3">{r.leader}</td>
              <td className="py-2.5 pr-3">{statusText(r.status)}</td>
              <td className="py-2.5 pr-3 text-right tabular-nums">{r.present}</td>
              <td className="py-2.5 pr-3 text-right tabular-nums">{r.absent}</td>
              <td className="py-2.5 pr-3 text-right tabular-nums">{r.openCares}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Call list — every absentee with a number, ready to work through */}
      {absentees.length > 0 && (
        <section className="mt-8">
          <h2 className="text-[15px] font-semibold tracking-[-0.014em] mb-1">
            Absentees to follow up ({absentees.length})
          </h2>
          <p className="text-[12px] text-ink-3 mb-3">
            Phone numbers as recorded by each company leader.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[13px]">
              <thead>
                <tr className="text-left text-ink-3 border-b border-[var(--rule-strong)]">
                  <th className="py-2 pr-3 font-semibold">Member</th>
                  <th className="py-2 pr-3 font-semibold">Phone</th>
                  <th className="py-2 pr-3 font-semibold">Company</th>
                  <th className="py-2 pr-3 font-semibold">Reason given</th>
                </tr>
              </thead>
              <tbody>
                {absentees.map((a, i) => (
                  <tr key={i} className="border-b border-[var(--rule)] align-top">
                    <td className="py-2.5 pr-3 font-medium whitespace-nowrap">{a.name}</td>
                    <td className="py-2.5 pr-3 whitespace-nowrap tabular-nums">
                      {a.phone ? (
                        <a href={`tel:${a.phone}`} className="text-calm font-medium">
                          {a.phone}
                        </a>
                      ) : (
                        <span className="text-ink-4">no phone on file</span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3">{a.company}</td>
                    <td className="py-2.5 pr-3 text-ink-2">{a.reason ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Leaders' notes for the week */}
      {summary.rows.some((r) => r.notes) && (
        <section className="mt-7">
          <h2 className="text-[15px] font-semibold tracking-[-0.014em] mb-3">Notes from leaders</h2>
          <div className="flex flex-col gap-3">
            {summary.rows
              .filter((r) => r.notes)
              .map((r) => (
                <div key={r.companyId} className="text-[13px] leading-[1.5]">
                  <div className="font-semibold">{r.company}</div>
                  <div className="text-ink-2">{r.notes}</div>
                </div>
              ))}
          </div>
        </section>
      )}

      <footer className="mt-8 pt-4 border-t border-[var(--rule)] text-[11.5px] text-ink-3">
        SaltCity Leadership · confidential — for church office and lead pastor
      </footer>
    </main>
  )
}
