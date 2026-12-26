import { useState, useEffect, useCallback } from 'react'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts'
import { SignIn, getToken, signOut } from './auth'
import ResumeView from './ResumeView'
import ApplicationsPage from './ApplicationsPage'

// Set VITE_API_BASE_URL=http://127.0.0.1:8000 in frontend/.env.local to test against a local backend.
const API_BASE = import.meta.env.VITE_API_BASE_URL || 'https://career-copilot-api-cg9h.onrender.com'

// Calls the backend and returns parsed JSON. On failure, throws an Error carrying the
// backend's own message (FastAPI's `detail`) so users see "No matching jobs found..."
// instead of a bare status code.
async function apiFetch(path, options = {}) {
  const token = getToken()
  const headers = { ...options.headers }
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers })
  if (res.status === 401 && token) signOut() // expired token: back to the sign-in screen
  if (!res.ok) {
    let message = `Request failed: ${res.status}`
    try {
      const body = await res.json()
      if (typeof body.detail === 'string') message = body.detail
    } catch {
      // The error response had no JSON body, so keep the generic message.
    }
    throw new Error(message)
  }
  return res.json()
}

function postJson(path, payload) {
  return apiFetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
}

// Adzuna and JSearch match on the words in the query, so every extra word narrows the results.
// Location and experience level go to the backend as their own fields, not as extra query words.
function buildSearchQuery({ query, workMode }) {
  const parts = [query.trim()]
  if (workMode === 'remote') parts.push('remote')
  if (workMode === 'onsite') parts.push('onsite')
  return parts.join(' ')
}

function ProgressPage() {
  const [trends, setTrends] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    apiFetch('/performance/trends')
      .then(setTrends)
      .catch((e) => setError(e.message))
  }, [])

  if (error) {
    return <p className="text-secondary text-sm">{error}</p>
  }
  if (!trends) {
    return <p className="text-muted text-sm">Loading…</p>
  }

  const categories = Object.keys(trends)
  if (categories.length === 0) {
    return (
      <p className="text-muted text-sm">
        No interview sessions yet — practice a mock interview to start seeing your trend here.
      </p>
    )
  }

  // merge all categories into one array of points, keyed by index (session order)
  const maxLen = Math.max(...categories.map((c) => trends[c].length))
  const chartData = Array.from({ length: maxLen }, (_, i) => {
    const point = { session: i + 1 }
    categories.forEach((cat) => {
      if (trends[cat][i]) point[cat] = trends[cat][i].score
    })
    return point
  })

  const colors = { technical: '#D9A441', communication: '#4FA3A3' }

  return (
    <div>
      <header className="mb-8">
        <h1 className="font-mono text-2xl text-ink tracking-tight">Progress</h1>
        <p className="text-muted text-sm mt-1">Your interview scores over time, by category.</p>
      </header>
      <section className="bg-surface border border-border rounded-lg p-5">
        <ResponsiveContainer width="100%" height={320}>
          <LineChart data={chartData}>
            <CartesianGrid stroke="#2A3350" strokeDasharray="3 3" />
            <XAxis dataKey="session" stroke="#8B92A8" fontSize={12} label={{ value: 'Session #', position: 'insideBottom', offset: -5, fill: '#8B92A8', fontSize: 11 }} />
            <YAxis stroke="#8B92A8" fontSize={12} domain={[0, 100]} />
            <Tooltip contentStyle={{ background: '#171E2E', border: '1px solid #2A3350', borderRadius: 6 }} labelStyle={{ color: '#E8E6DF' }} />
            <Legend />
            {categories.map((cat) => (
              <Line
                key={cat}
                type="monotone"
                dataKey={cat}
                stroke={colors[cat] || '#8B92A8'}
                strokeWidth={2}
                dot={{ r: 4 }}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </section>
    </div>
  )
}

function MatchRing({ score }) {
  const pct = score != null ? Math.round(score * 100) : null
  const radius = 26
  const circumference = 2 * Math.PI * radius
  const offset = pct != null ? circumference * (1 - pct / 100) : circumference

  return (
    <div className="relative w-16 h-16 flex items-center justify-center shrink-0">
      <svg width="64" height="64" className="-rotate-90">
        <circle cx="32" cy="32" r={radius} fill="none" stroke="#2A3350" strokeWidth="5" />
        {pct != null && (
          <circle
            cx="32" cy="32" r={radius} fill="none"
            stroke="#D9A441" strokeWidth="5" strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            style={{ transition: 'stroke-dashoffset 0.6s ease' }}
          />
        )}
      </svg>
      <span className="absolute font-mono text-sm text-ink">
        {pct != null ? `${pct}%` : '—'}
      </span>
    </div>
  )
}

function Sidebar({ page, onNavigate }) {
  const items = [
    { label: 'Job Matches', key: 'jobs', enabled: true },
    { label: 'Applications', key: 'applications', enabled: true },
    { label: 'Resumes', key: 'resumes', enabled: true },
    { label: 'Interview Practice', key: 'interview', enabled: true },
    { label: 'Progress', key: 'progress', enabled: true },
  ]
  return (
    <aside className="w-56 shrink-0 border-r border-border px-5 py-6 hidden md:block">
      <div className="font-mono text-accent text-sm tracking-wide mb-8">CAREER COPILOT</div>
      <nav className="flex flex-col gap-1">
        {items.map((item) => (
          <div
            key={item.key}
            onClick={() => item.enabled && onNavigate(item.key)}
            className={`px-3 py-2 rounded text-sm font-sans ${
              page === item.key ? 'bg-surface text-ink' : 'text-muted'
            } ${item.enabled ? 'cursor-pointer hover:text-ink' : 'cursor-not-allowed opacity-50'}`}
          >
            {item.label}
          </div>
        ))}
      </nav>
        <button onClick={signOut} className="mt-8 px-3 text-sm text-muted hover:text-ink">
          Sign out
        </button>
    </aside>
  )
}

function ResumeUpload({ onUploaded }) {
  const [file, setFile] = useState(null)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)

  async function upload() {
    if (!file) return
    setLoading(true)
    setError(null)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const data = await apiFetch('/resume/upload', { method: 'POST', body: formData })
      setResult(data)
      onUploaded(data)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="bg-surface border border-border rounded-lg p-5 mb-6">
      <h2 className="font-mono text-sm text-ink mb-3">Upload your resume</h2>
      <div className="flex items-center gap-3">
        <input
          type="file"
          accept=".pdf,.docx"
          onChange={(e) => setFile(e.target.files[0])}
          className="text-sm text-muted file:mr-3 file:py-2 file:px-3 file:rounded file:border-0 file:bg-bg file:text-ink file:text-sm"
        />
        <button
          onClick={upload}
          disabled={loading || !file}
          className="bg-accent text-bg font-mono text-xs px-4 py-2 rounded hover:opacity-90 disabled:opacity-50"
        >
          {loading ? 'Uploading…' : 'Upload'}
        </button>
      </div>
      {result && (
        <p className="text-secondary text-sm mt-3">
          Saved as resume id <strong>{result.resume_id}</strong> — it's been filled into the search form below.
        </p>
      )}
      {error && <p className="text-secondary text-sm mt-3">{error}</p>}
    </section>
  )
}

function ResumesPage() {
  const [resumes, setResumes] = useState(null)
  const [viewing, setViewing] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    apiFetch('/resumes')
      .then(setResumes)
      .catch((e) => setError(e.message))
  }, [])

  if (error) return <p className="text-secondary text-sm">{error}</p>
  if (!resumes) return <p className="text-muted text-sm">Loading…</p>

  return (
    <div>
      <header className="mb-8">
        <h1 className="font-mono text-2xl text-ink tracking-tight">Resumes</h1>
        <p className="text-muted text-sm mt-1">Every resume version saved so far — your master, plus one tailored copy per job.</p>
      </header>
      {resumes.length === 0 ? (
        <p className="text-muted text-sm">No resumes yet — upload one from Job Matches.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {resumes.map((r) => (
            <div key={r.id} className="bg-surface border border-border rounded-lg p-4 flex items-center justify-between">
              <div>
                <div className="text-ink text-sm font-medium">{r.version_label}</div>
                <div className="text-muted text-xs font-mono mt-1">id {r.id} &middot; {new Date(r.created_at).toLocaleString()}</div>
              </div>
              <div className="flex items-center gap-3">
                {r.is_master && (
                  <span className="text-xs font-mono text-accent border border-accent/40 rounded px-2 py-1">MASTER</span>
                )}
                <button
                  onClick={() => setViewing(r.id)}
                  className="border border-border text-ink font-mono text-xs px-3 py-1 rounded hover:border-accent"
                >
                  View
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      {viewing && <ResumeView id={viewing} apiFetch={apiFetch} onClose={() => setViewing(null)} />}
    </div>
  )
}

function InterviewPracticeStandalone() {
  const [jobId, setJobId] = useState('')
  const [started, setStarted] = useState(false)

  return (
    <div>
      <header className="mb-8">
        <h1 className="font-mono text-2xl text-ink tracking-tight">Interview Practice</h1>
        <p className="text-muted text-sm mt-1">Practice for any job id from your Job Matches history.</p>
      </header>

      {!started ? (
        <section className="bg-surface border border-border rounded-lg p-5">
          <label className="flex flex-col gap-1 text-sm text-muted mb-4">
            Job id
            <input
              className="bg-bg border border-border rounded px-3 py-2 text-ink font-sans focus:outline-none focus:ring-1 focus:ring-accent max-w-xs"
              value={jobId}
              onChange={(e) => setJobId(e.target.value)}
              placeholder="e.g. 62"
            />
          </label>
          <button
            onClick={() => jobId && setStarted(true)}
            disabled={!jobId}
            className="bg-accent text-bg font-mono text-sm px-4 py-2 rounded hover:opacity-90 disabled:opacity-50"
          >
            Start practice
          </button>
        </section>
      ) : (
        <InterviewPractice jobId={Number(jobId)} />
      )}
    </div>
  )
}

export default function App() {
  const [page, setPage] = useState('jobs')
  const [form, setForm] = useState({
    profile_text: 'Fresher aspiring AI/ML engineer skilled in Python, PyTorch, LangChain, FastAPI, Docker, MySQL',
    skills: 'Python, PyTorch, LangChain, FastAPI, Docker, MySQL',
    query: 'python developer',
    resume_id: '',
    location: '',
    workMode: 'any',
    experienceLevel: 'fresher',
  })
  const [loading, setLoading] = useState(false)
  const [match, setMatch] = useState(null) // { thread_id, job_id, job_title, company, apply_url, message }
  const [tailorResult, setTailorResult] = useState(null)
  const [showTailored, setShowTailored] = useState(false)
  const [decisionResult, setDecisionResult] = useState(null)
  const [error, setError] = useState(null)
  const [signedIn, setSignedIn] = useState(() => Boolean(getToken()))
  const handleSignedIn = useCallback(() => setSignedIn(true), [])

  async function runSearch() {
    setLoading(true)
    setError(null)
    setMatch(null)
    setTailorResult(null)
    setShowTailored(false)
    setDecisionResult(null)

    try {
      setMatch(
        await postJson('/run-job-search', {
          profile_text: form.profile_text,
          skills: form.skills.split(',').map((s) => s.trim()).filter(Boolean),
          query: buildSearchQuery(form),
          resume_id: Number(form.resume_id),
          location: form.location.trim(),
          experience_level: form.experienceLevel,
        }),
      )
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  async function tailorResume() {
    if (!match) return
    setLoading(true)
    setError(null)
    try {
      setTailorResult(
        await postJson('/resume/tailor', { resume_id: Number(form.resume_id), job_id: match.job_id }),
      )
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  async function decide(decision) {
    if (!match) return
    setLoading(true)
    setError(null)
    try {
      const data = await postJson('/application/approve', { thread_id: match.thread_id, decision })
      setDecisionResult({ ...data, decision })
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  if (!signedIn) return <SignIn apiBase={API_BASE} onSignedIn={handleSignedIn} />

  return (
    <div className="min-h-screen flex font-sans">
      <Sidebar page={page} onNavigate={setPage} />

      <main className="flex-1 px-6 md:px-10 py-8 max-w-3xl">
        {page === 'progress' ? (
          <ProgressPage />
        ) : page === 'applications' ? (
          <ApplicationsPage apiFetch={apiFetch} />
        ) : page === 'resumes' ? (
          <ResumesPage />
        ) : page === 'interview' ? (
          <InterviewPracticeStandalone />
        ) : (
          <>
        <header className="mb-8">
          <h1 className="font-mono text-2xl text-ink tracking-tight">Job Matches</h1>
          <p className="text-muted text-sm mt-1">
            Find the best-fit role for your profile, tailor your resume if you want to, decide.
          </p>
          <a href="https://himalayas.app" target="_blank" rel="noopener noreferrer" className="text-muted text-xs underline">
            Source: Himalayas
          </a>
        </header>

        <ResumeUpload
          onUploaded={(data) =>
            setForm((f) => ({
              ...f,
              resume_id: data.resume_id,
              skills: data.profile.skills.join(', '),
              profile_text: data.profile.summary,
            }))
          }
        />

        <section className="bg-surface border border-border rounded-lg p-5 mb-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1 text-sm text-muted">
              Search query
              <input
                className="bg-bg border border-border rounded px-3 py-2 text-ink font-sans focus:outline-none focus:ring-1 focus:ring-accent"
                value={form.query}
                onChange={(e) => setForm({ ...form, query: e.target.value })}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm text-muted">
              Resume id
              <input
                className="bg-bg border border-border rounded px-3 py-2 text-ink font-sans focus:outline-none focus:ring-1 focus:ring-accent"
                value={form.resume_id}
                onChange={(e) => setForm({ ...form, resume_id: e.target.value })}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm text-muted">
              Location (city, state — optional)
              <input
                placeholder="e.g. Bangalore, Karnataka"
                className="bg-bg border border-border rounded px-3 py-2 text-ink font-sans focus:outline-none focus:ring-1 focus:ring-accent"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm text-muted">
              Work mode
              <select
                className="bg-bg border border-border rounded px-3 py-2 text-ink font-sans focus:outline-none focus:ring-1 focus:ring-accent"
                value={form.workMode}
                onChange={(e) => setForm({ ...form, workMode: e.target.value })}
              >
                <option value="any">Any</option>
                <option value="remote">Remote / work from home</option>
                <option value="onsite">Onsite / in office</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm text-muted">
              Experience level
              <select
                className="bg-bg border border-border rounded px-3 py-2 text-ink font-sans focus:outline-none focus:ring-1 focus:ring-accent"
                value={form.experienceLevel}
                onChange={(e) => setForm({ ...form, experienceLevel: e.target.value })}
              >
                <option value="any">Any</option>
                <option value="fresher">Fresher / 0 years experience</option>
                <option value="experienced">Experienced</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm text-muted sm:col-span-2">
              Skills (comma separated)
              <input
                className="bg-bg border border-border rounded px-3 py-2 text-ink font-sans focus:outline-none focus:ring-1 focus:ring-accent"
                value={form.skills}
                onChange={(e) => setForm({ ...form, skills: e.target.value })}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm text-muted sm:col-span-2">
              Profile summary
              <textarea
                rows={2}
                className="bg-bg border border-border rounded px-3 py-2 text-ink font-sans focus:outline-none focus:ring-1 focus:ring-accent resize-none"
                value={form.profile_text}
                onChange={(e) => setForm({ ...form, profile_text: e.target.value })}
              />
            </label>
          </div>
          <button
            onClick={runSearch}
            disabled={loading || !form.resume_id}
            className="mt-4 bg-accent text-bg font-mono text-sm px-4 py-2 rounded hover:opacity-90 disabled:opacity-50"
          >
            {loading ? 'Searching…' : 'Find best match'}
          </button>
        </section>

        {error && (
          <div className="border border-secondary/40 bg-secondary/10 text-secondary text-sm rounded-lg px-4 py-3 mb-6">
            {error}
          </div>
        )}

        {match && !decisionResult && (
          <section className="bg-surface border border-border rounded-lg p-5 mb-6">
            <div className="text-xs font-mono text-muted mb-1">JOB #{match.job_id}</div>
            <h3 className="text-ink text-base font-medium mb-1">{match.job_title}</h3>
            <p className="text-muted text-sm mb-3">{match.company}</p>
            {match.apply_url && (
              <a
                href={match.apply_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-secondary text-sm underline hover:text-ink inline-block mb-4"
              >
                View original posting →
              </a>
            )}

            {!tailorResult && (
              <div className="mb-4">
                <button
                  onClick={tailorResume}
                  disabled={loading}
                  className="border border-border text-ink font-mono text-xs px-4 py-2 rounded hover:border-accent disabled:opacity-50"
                >
                  {loading ? 'Tailoring…' : 'Tailor my resume for this job'}
                </button>
              </div>
            )}

            {tailorResult && (
              <div className="bg-bg border border-border rounded p-4 mb-4">
                <div className="text-xs font-mono text-muted mb-1">
                  TAILORED RESUME — id {tailorResult.new_resume_id}
                </div>
                {tailorResult.tailored_profile.changes_made === false && (
                  <p className="text-secondary text-sm mb-2">Your resume already fits this job, so nothing was changed.</p>
                )}
                <p className="text-ink text-sm leading-relaxed">{tailorResult.tailored_profile.summary}</p>
                <button
                  onClick={() => setShowTailored(true)}
                  className="mt-3 border border-border text-ink font-mono text-xs px-3 py-1 rounded hover:border-accent"
                >
                  View and download
                </button>
                {showTailored && (
                  <ResumeView id={tailorResult.new_resume_id} apiFetch={apiFetch} onClose={() => setShowTailored(false)} />
                )}
              </div>
            )}

            <div className="flex gap-3">
              <button
                onClick={() => decide('approve')}
                disabled={loading}
                className="bg-accent text-bg font-mono text-xs px-4 py-2 rounded hover:opacity-90 disabled:opacity-50"
              >
                Save job
              </button>
              <button
                onClick={() => decide('reject')}
                disabled={loading}
                className="border border-border text-muted font-mono text-xs px-4 py-2 rounded hover:text-ink hover:border-secondary disabled:opacity-50"
              >
                Not interested
              </button>
            </div>
          </section>
        )}

        {decisionResult && (
          <>
            <section className="bg-surface border border-border rounded-lg p-5 mb-6">
              <div className="font-mono text-sm text-accent mb-1">
                {decisionResult.decision === 'approve' ? 'Saved' : 'Not interested'}
              </div>
              <p className="text-muted text-sm">
                {decisionResult.decision === 'approve'
                  ? 'Find it under Applications. Apply on the company page, then mark it as applied.'
                  : `Job #${match.job_id} is marked as not interested.`}
              </p>
            </section>

            {decisionResult.decision === 'approve' && <InterviewPractice jobId={match.job_id} />}
          </>
        )}
        </>
      )}
      </main>
    </div>
  )
}

function InterviewPractice({ jobId }) {
  const [question, setQuestion] = useState(null)
  const [answer, setAnswer] = useState('')
  const [feedback, setFeedback] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  async function getQuestion() {
    setLoading(true)
    setError(null)
    setFeedback(null)
    setAnswer('')
    try {
      setQuestion(await postJson('/interview/question', { job_id: jobId }))
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  async function submitAnswer() {
    if (!question || !answer.trim()) return
    setLoading(true)
    setError(null)
    try {
      setFeedback(
        await postJson('/interview/answer', {
          job_id: jobId,
          question: question.question,
          user_answer: answer,
        }),
      )
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="bg-surface border border-border rounded-lg p-5">
      <h2 className="font-mono text-sm text-ink mb-3">Interview Practice</h2>

      {!question && (
        <button
          onClick={getQuestion}
          disabled={loading}
          className="bg-accent text-bg font-mono text-xs px-4 py-2 rounded hover:opacity-90 disabled:opacity-50"
        >
          {loading ? 'Generating…' : 'Get a question for this role'}
        </button>
      )}

      {question && !feedback && (
        <div>
          <p className="text-ink text-sm leading-relaxed mb-3">{question.question}</p>
          <textarea
            rows={4}
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder="Type your answer…"
            className="w-full bg-bg border border-border rounded px-3 py-2 text-ink font-sans text-sm focus:outline-none focus:ring-1 focus:ring-accent resize-none mb-3"
          />
          <button
            onClick={submitAnswer}
            disabled={loading || !answer.trim()}
            className="bg-accent text-bg font-mono text-xs px-4 py-2 rounded hover:opacity-90 disabled:opacity-50"
          >
            {loading ? 'Scoring…' : 'Submit answer'}
          </button>
        </div>
      )}

      {feedback && (
        <div>
          <div className="flex gap-6 mb-4">
            <div className="flex flex-col items-center gap-1">
              <MatchRing score={feedback.technical_score / 100} />
              <span className="text-xs text-muted font-mono">Technical</span>
            </div>
            <div className="flex flex-col items-center gap-1">
              <MatchRing score={feedback.communication_score / 100} />
              <span className="text-xs text-muted font-mono">Communication</span>
            </div>
          </div>
          <p className="text-ink text-sm leading-relaxed whitespace-pre-line">{feedback.feedback}</p>
        </div>
      )}

      {error && <p className="text-secondary text-sm mt-3">{error}</p>}
    </section>
  )
}