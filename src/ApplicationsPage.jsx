import { useEffect, useState } from 'react'

const LABELS = {
  awaiting_approval: 'Saved',
  submitted: 'Applied',
  interview: 'Interview',
  offer: 'Offer',
  rejected: 'Not interested',
}

export default function ApplicationsPage({ apiFetch }) {
  const [applications, setApplications] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    apiFetch('/applications')
      .then(setApplications)
      .catch((e) => setError(e.message))
  }, [apiFetch])

  async function changeStatus(id, status) {
    setError(null)
    try {
      await apiFetch(`/applications/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      })
      setApplications((list) => list.map((a) => (a.id === id ? { ...a, status } : a)))
    } catch (e) {
      setError(e.message)
    }
  }

  return (
    <div>
      <header className="mb-8">
        <h1 className="font-mono text-2xl text-ink tracking-tight">Applications</h1>
        <p className="text-muted text-sm mt-1">Jobs you saved. Apply on the company's page, then mark it here.</p>
      </header>
      {error && <p className="text-secondary text-sm mb-4">{error}</p>}
      {!applications && !error && <p className="text-muted text-sm">Loading…</p>}
      {applications?.length === 0 && <p className="text-muted text-sm">Nothing yet. Save a job from Job Matches.</p>}
      <div className="flex flex-col gap-3">
        {applications?.map((a) => (
          <div key={a.id} className="bg-surface border border-border rounded-lg p-4 flex items-center justify-between gap-4">
            <div>
              <div className="text-ink text-sm font-medium">{a.title}</div>
              <div className="text-muted text-xs mt-1">{a.company} &middot; job #{a.job_id}</div>
              {a.url && (
                <a href={a.url} target="_blank" rel="noopener noreferrer" className="text-secondary text-xs underline">
                  Open posting →
                </a>
              )}
            </div>
            <select
              value={a.status}
              onChange={(e) => changeStatus(a.id, e.target.value)}
              className="bg-bg border border-border rounded px-2 py-1 text-ink text-xs"
            >
              {Object.entries(LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>
        ))}
      </div>
    </div>
  )
}