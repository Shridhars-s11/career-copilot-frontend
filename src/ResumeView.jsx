import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

const CSS = `
.resume-overlay { position: fixed; inset: 0; z-index: 50; overflow: auto; background: rgba(0,0,0,.75); padding: 24px; }
.resume-bar { max-width: 800px; margin: 0 auto 12px; display: flex; gap: 8px; justify-content: flex-end; }
.resume-bar button { background: #D9A441; color: #111; border: 0; border-radius: 4px; padding: 8px 14px; font-size: 13px; cursor: pointer; }
.resume-note { max-width: 800px; margin: 0 auto 12px; color: #E8E6DF; font-size: 13px; }
.resume-sheet { max-width: 800px; margin: 0 auto; background: #fff; color: #111; padding: 40px; font: 11pt/1.35 Georgia, 'Times New Roman', serif; overflow-wrap: anywhere; }
.resume-sheet h1 { font-size: 22pt; font-weight: normal; font-variant: small-caps; text-align: center; margin: 0 0 2px; }
.resume-sheet .resume-contact { text-align: center; font-size: 10pt; }
.resume-sheet h2 { font-size: 11pt; text-transform: uppercase; letter-spacing: .5px; border-bottom: 1px solid #111; margin: 12px 0 6px; break-after: avoid; }
.resume-sheet p { margin: 0 0 2px; }
.resume-sheet ul { margin: 2px 0 0; padding-left: 18px; list-style: disc; }
.resume-item { margin-bottom: 8px; break-inside: avoid; }
.resume-row { display: flex; justify-content: space-between; gap: 12px; }
@media print {
  @page { margin: 12mm; }
  #root, .resume-bar, .resume-note { display: none !important; }
  body { background: #fff !important; }
  .resume-overlay { position: static; overflow: visible; background: #fff; padding: 0; }
  .resume-sheet { padding: 0; max-width: none; }
}
`

const join = (...parts) => parts.filter(Boolean).join(' | ')

// Shows a paragraph as one bullet point per sentence.
function Bullets({ text }) {
  if (!text) return null
  return (
    <ul>
      {text.split(/(?<=[.!?])\s+(?=[A-Z])/).map((line, i) => (
        <li key={i}>{line}</li>
      ))}
    </ul>
  )
}

// Sorts the skills under the headings used in the original resume. Only skills in `skills` are
// shown, in that order, so a tailored copy keeps its own priorities.
function groupSkills(skills, groups) {
  const key = (s) => s.trim().toLowerCase()
  const headingOf = new Map()
  for (const group of groups || []) {
    for (const skill of group.skills || []) headingOf.set(key(skill), group.category)
  }
  const result = new Map()
  for (const skill of skills) {
    const heading = headingOf.get(key(skill)) || (headingOf.size ? 'Other' : '')
    if (!result.has(heading)) result.set(heading, [])
    result.get(heading).push(skill)
  }
  return [...result].sort(([a], [b]) => (a === 'Other') - (b === 'Other'))
}

function Section({ title, items, render }) {
  if (!items?.length) return null
  return (
    <>
      <h2>{title}</h2>
      {items.map((item, i) => (
        <div key={i} className="resume-item">{render(item)}</div>
      ))}
    </>
  )
}

// Full-screen view of one resume. "Download PDF" opens the browser's print dialog.
export default function ResumeView({ id, apiFetch, onClose }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    apiFetch(`/resume/${id}`)
      .then(setData)
      .catch((e) => setError(e.message))
  }, [id, apiFetch])

  function download() {
    const oldTitle = document.title
    document.title = `${data.profile.name || 'My'} Resume` // becomes the PDF's file name
    window.print()
    document.title = oldTitle
  }

  const p = data?.profile
  const c = p?.contact || {}

  return createPortal(
    <div className="resume-overlay">
      <style>{CSS}</style>
      <div className="resume-bar">
        {data && <button onClick={download}>Download PDF</button>}
        <button onClick={onClose}>Close</button>
      </div>
      {error && <p className="resume-note">{error}</p>}
      {!data && !error && <p className="resume-note">Loading…</p>}
      {data?.change_summary && <p className="resume-note">What changed: {data.change_summary}</p>}
      {p && (
        <div className="resume-sheet">
          <h1>{p.name}</h1>
          <p className="resume-contact">{join(c.email, c.phone, c.location, ...(c.links || []))}</p>
          {p.summary && (
            <>
              <h2>Summary</h2>
              <p>{p.summary}</p>
            </>
          )}
          {p.skills?.length > 0 && (
            <>
              <h2>Skills</h2>
              {groupSkills(p.skills, p.skill_groups).map(([heading, skills]) => (
                <p key={heading}>
                  {heading && <strong>{heading}: </strong>}
                  {skills.join(', ')}
                </p>
              ))}
            </>
          )}
          <Section title="Experience" items={p.experience} render={(e) => (
            <>
              <div className="resume-row">
                <strong>{join(e.role, e.company)}</strong>
                <span>{e.duration}</span>
              </div>
              <Bullets text={e.description} />
            </>
          )} />
          <Section title="Projects" items={p.projects} render={(pr) => (
            <>
              <p>
                <strong>{pr.name}</strong>
                {pr.tech_used?.length > 0 && <em> | {pr.tech_used.join(', ')}</em>}
              </p>
              <Bullets text={pr.description} />
            </>
          )} />
          <Section title="Education" items={p.education} render={(ed) => (
            <>
              <div className="resume-row">
                <strong>{ed.institution}</strong>
                <span>{ed.year}</span>
              </div>
              <p>{join(ed.degree, ed.score)}</p>
            </>
          )} />
          <Section title="Certifications" items={p.certifications} render={(cert) => <p>{cert}</p>} />
        </div>
      )}
    </div>,
    document.body,
  )
}