// The college Manage screen, mounted over the built dashboard.
// Courses / Staff / Terms tabs. Every read and write goes to the preview schema
// through the same RPCs and the same session token the app itself uses.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './manage.css'

window.__edinManage = { loaded: 0, syncs: 0, acts: 0, last: '' }
window.__edinManage.loaded++

const SB = 'https://egsagalwjmhiijuulamg.supabase.co'
const KEY = 'sb_publishable_eeHUrDEll0s_NJ4JN3sapw_ijqm0Ce-'

const sessionToken = () => {
  try { return JSON.parse(sessionStorage.getItem('edin-session-v1') || '{}').token || '' } catch { return '' }
}

async function rpc(name, args) {
  const t = sessionToken()
  const res = await fetch(`${SB}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: {
      apikey: KEY,
      Authorization: `Bearer ${KEY}`,
      'Content-Type': 'application/json',
      'Accept-Profile': 'preview',
      'Content-Profile': 'preview',
      ...(t ? { 'x-preview-token': t } : {})
    },
    body: JSON.stringify(args || {})
  })
  const text = await res.text()
  if (!res.ok) {
    let msg = text
    try { const j = JSON.parse(text); msg = j.message || j.hint || text } catch { /* keep text */ }
    throw new Error(msg || `Request failed (${res.status})`)
  }
  return text ? JSON.parse(text) : null
}

// ---------------------------------------------------------------- small pieces

const MAJOR_CODES = ['ENGN', 'BA', 'CS', 'BUS', 'VG']
const RANKS = ['TA', 'Assistant Lecturer', 'Lecturer', 'Assistant Professor', 'Associate Professor', 'Professor']
const RANK_GROUP = r => (r === 'TA' || r === 'Assistant Lecturer') ? 'assistant' : (r ? 'doctor' : null)
const isDoctor = s => RANK_GROUP(s.academic_rank) === 'doctor' || (!s.academic_rank && s.role === 'instructor')
const isAssistant = s => RANK_GROUP(s.academic_rank) === 'assistant' || (!s.academic_rank && s.role === 'ta')

const norm = v => (v == null ? '' : String(v)).toLowerCase()

function MultiPick({ label, options, value, onChange, disabled }) {
  const [open, setOpen] = useState(false)
  const box = useRef(null)
  useEffect(() => {
    if (!open) return
    const away = e => { if (box.current && !box.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', away)
    return () => document.removeEventListener('mousedown', away)
  }, [open])
  const picked = options.filter(o => value.includes(o.id))
  return (
    <div className="mp" ref={box}>
      <button type="button" className="mpbtn" disabled={disabled} onClick={() => setOpen(o => !o)}>
        {picked.length === 0
          ? <span className="mpnone">{label}</span>
          : picked.map(o => <span className="lb" key={o.id}>{o.name}</span>)}
        <span className="mpcaret" aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className="mpmenu" role="listbox" aria-multiselectable="true">
          {options.length === 0 && <p className="muted" style={{ margin: 8 }}>Nothing to pick yet.</p>}
          {options.map(o => (
            <label key={o.id} className="mpopt">
              <input
                type="checkbox"
                checked={value.includes(o.id)}
                onChange={e => onChange(e.target.checked ? [...value, o.id] : value.filter(x => x !== o.id))}
              />
              <span>{o.name}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  )
}

function Field({ children, wide }) {
  return <td className={wide ? 'fwide' : undefined}>{children}</td>
}

// A single filter input per column: text, number or a fixed list.
function FilterCell({ col, value, onChange }) {
  if (!col.filter) return <th />
  if (col.filter === 'list') {
    const opts = typeof col.options === 'function' ? col.options() : col.options
    return (
      <th>
        <select value={value || ''} onChange={e => onChange(e.target.value)}>
          <option value="">All</option>
          {opts.map(o => <option key={o.id ?? o} value={o.id ?? o}>{o.name ?? o}</option>)}
        </select>
      </th>
    )
  }
  return (
    <th>
      <input
        value={value || ''}
        placeholder={col.filter === 'number' ? '=' : 'filter'}
        inputMode={col.filter === 'number' ? 'numeric' : undefined}
        onChange={e => onChange(e.target.value)}
      />
    </th>
  )
}

const matches = (row, col, needle) => {
  if (!needle) return true
  const v = col.raw ? col.raw(row) : row[col.key]
  if (Array.isArray(v)) return v.some(x => norm(x).includes(norm(needle)))
  if (col.filter === 'number') return norm(v) === norm(needle) || norm(v).includes(norm(needle))
  return norm(v).includes(norm(needle))
}

// ---------------------------------------------------------------- courses

const emptyCourse = () => ({
  id: null, code: '', name: '', credit_hours: '', contact_hours: '', lectures: '',
  tutorial: false, has_ta: false, pass_rate: 50, course_type: 'Core',
  term_ids: [], majors: [], teach_ids: [], ta_ids: []
})

function CoursesTab({ data, reload, notify }) {
  const [rows, setRows] = useState([])
  const [dirty, setDirty] = useState({})
  const [busy, setBusy] = useState(null)
  const [filters, setFilters] = useState({})

  useEffect(() => { setRows(data.courses.map(c => ({ ...c }))); setDirty({}) }, [data.courses])

  const terms = data.terms.map(t => ({ id: t.id, name: t.label }))
  const majors = data.majors.filter(m => MAJOR_CODES.includes(String(m.code || '').toUpperCase())).map(m => ({ id: m.id, name: String(m.code).toUpperCase() }))
  const doctors = data.staff.filter(isDoctor).map(s => ({ id: s.id, name: s.full_name }))
  const assistants = data.staff.filter(isAssistant).map(s => ({ id: s.id, name: s.full_name }))

  const set = (row, patch) => {
    setRows(rs => rs.map(r => (r === row ? { ...r, ...patch } : r)))
    setDirty(d => ({ ...d, [row.id ?? 'new']: true }))
  }

  const cols = useMemo(() => ([
    { key: 'code', head: 'Course code', filter: 'text' },
    { key: 'name', head: 'Course name', filter: 'text', wide: true },
    { key: 'credit_hours', head: 'C.H', filter: 'number' },
    { key: 'contact_hours', head: 'Contact hours', filter: 'number' },
    { key: 'term_ids', head: 'Terms', filter: 'text', raw: r => (r.term_ids || []).map(id => terms.find(t => t.id === id)?.name || '') },
    { key: 'lectures', head: 'Lectures', filter: 'number' },
    { key: 'tutorial', head: 'Tutorial', filter: 'list', options: ['Yes', 'No'], raw: r => (r.tutorial ? 'Yes' : 'No') },
    { key: 'has_ta', head: 'Has TA', filter: 'list', options: ['Yes', 'No'], raw: r => (r.has_ta ? 'Yes' : 'No') },
    { key: 'teach_ids', head: 'Who can teach', filter: 'text', raw: r => (r.teach_ids || []).map(id => doctors.find(d => d.id === id)?.name || '') },
    { key: 'ta_ids', head: 'Who can TA', filter: 'text', raw: r => (r.ta_ids || []).map(id => assistants.find(d => d.id === id)?.name || '') },
    { key: 'pass_rate', head: 'Pass rate', filter: 'number' },
    { key: 'majors', head: 'Major', filter: 'text', raw: r => (r.majors || []).map(id => majors.find(m => m.id === id)?.name || '') },
    { key: 'course_type', head: 'Type', filter: 'list', options: ['Core', 'Elective'] }
  ]), [terms, doctors, assistants, majors])

  const visible = rows.filter(r => cols.every(c => matches(r, c, filters[c.key])))

  const save = async row => {
    setBusy(row.id ?? 'new')
    try {
      if (row.has_ta && !row.tutorial) throw new Error('Has TA can only be on when the course has a tutorial.')
      await rpc('college_course_save', {
        p_course: {
          id: row.id ?? undefined, code: row.code, name: row.name,
          credit_hours: row.credit_hours === '' ? null : row.credit_hours,
          contact_hours: row.contact_hours === '' ? null : row.contact_hours,
          lectures: row.lectures === '' ? null : row.lectures,
          tutorial: !!row.tutorial, has_ta: !!row.has_ta,
          pass_rate: row.pass_rate === '' ? 50 : row.pass_rate,
          course_type: row.course_type || null,
          term_ids: row.term_ids, majors: row.majors, teach_ids: row.teach_ids, ta_ids: row.ta_ids
        }
      })
      notify('Saved.')
      await reload()
    } catch (e) { notify(e.message, 'err') } finally { setBusy(null) }
  }

  const remove = async row => {
    if (!row.id) { setRows(rs => rs.filter(r => r !== row)); return }
    if (!window.confirm(`Archive ${row.code}? It leaves the catalogue and stays in the data.`)) return
    setBusy(row.id)
    try { await rpc('college_course_archive', { p_id: row.id }); notify('Course archived.'); await reload() }
    catch (e) { notify(e.message, 'err') } finally { setBusy(null) }
  }

  const add = () => {
    const draft = emptyCourse()
    draft.pass_rate = 50
    setRows(rs => [draft, ...rs])
  }

  return (
    <>
      <p className="muted">The college catalogue. A change here is written to the college database.</p>
      <div className="manageacts">
        <button type="button" onClick={add}>Add course</button>
        <button type="button" onClick={() => setRows(rs => rs.filter(r => r.id))}>Drop unsaved row</button>
      </div>
      <div className="ftable-wrap">
        <table className="ftable manage">
          <thead>
            <tr>{cols.map(c => <th key={c.key}>{c.head}</th>)}<th /></tr>
            <tr className="frow">
              {cols.map(c => (
                <FilterCell key={c.key} col={c} value={filters[c.key]}
                  onChange={v => setFilters(f => ({ ...f, [c.key]: v }))} />
              ))}
              <th />
            </tr>
          </thead>
          <tbody>
            {visible.map(row => {
              const key = row.id ?? 'new'
              const isDirty = !!dirty[key]
              return (
                <tr key={key}>
                  <Field><input className="cin" value={row.code} onChange={e => set(row, { code: e.target.value.toUpperCase() })} /></Field>
                  <Field wide><input className="cin" value={row.name} onChange={e => set(row, { name: e.target.value })} /></Field>
                  <Field><input className="cin num" value={row.credit_hours ?? ''} inputMode="decimal" onChange={e => set(row, { credit_hours: e.target.value })} /></Field>
                  <Field><input className="cin num" value={row.contact_hours ?? ''} inputMode="decimal" onChange={e => set(row, { contact_hours: e.target.value })} /></Field>
                  <Field><MultiPick label="pick terms" options={terms} value={row.term_ids || []} onChange={v => set(row, { term_ids: v })} /></Field>
                  <Field><input className="cin num" value={row.lectures ?? ''} inputMode="numeric" onChange={e => set(row, { lectures: e.target.value })} /></Field>
                  <Field>
                    <select className="cin" value={row.tutorial ? 'Yes' : 'No'}
                      onChange={e => { const tut = e.target.value === 'Yes'; set(row, tut ? { tutorial: true } : { tutorial: false, has_ta: false }) }}>
                      <option>Yes</option><option>No</option>
                    </select>
                  </Field>
                  <Field>
                    <select className="cin" value={row.has_ta ? 'Yes' : 'No'} disabled={!row.tutorial}
                      onChange={e => set(row, { has_ta: e.target.value === 'Yes' })}>
                      <option>Yes</option><option>No</option>
                    </select>
                  </Field>
                  <Field><MultiPick label="pick doctors" options={doctors} value={row.teach_ids || []} onChange={v => set(row, { teach_ids: v })} /></Field>
                  <Field><MultiPick label="pick assistants" options={assistants} value={row.ta_ids || []} onChange={v => set(row, { ta_ids: v })} /></Field>
                  <Field><input className="cin num" value={row.pass_rate ?? 50} inputMode="numeric" onChange={e => set(row, { pass_rate: e.target.value })} /></Field>
                  <Field><MultiPick label="pick majors" options={majors} value={row.majors || []} onChange={v => set(row, { majors: v })} /></Field>
                  <Field>
                    <select className="cin" value={row.course_type || ''} onChange={e => set(row, { course_type: e.target.value })}>
                      <option value="">-</option><option>Core</option><option>Elective</option>
                    </select>
                  </Field>
                  <Field>
                    <div className="rowacts">
                      {isDirty && <button type="button" className="ca-add" disabled={busy === key} onClick={() => save(row)}>Save</button>}
                      <button type="button" className="ca-remove" disabled={busy === key} onClick={() => remove(row)}>Archive</button>
                    </div>
                  </Field>
                </tr>
              )
            })}
            {visible.length === 0 && <tr><td colSpan={cols.length + 1} className="muted">No course matches these filters.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  )
}

// ---------------------------------------------------------------- staff

function StaffTab({ data, reload, notify }) {
  const [rows, setRows] = useState([])
  const [dirty, setDirty] = useState({})
  const [busy, setBusy] = useState(null)
  const [filters, setFilters] = useState({})

  useEffect(() => { setRows(data.staff.map(s => ({ ...s }))); setDirty({}) }, [data.staff])

  const majors = data.majors.filter(m => MAJOR_CODES.includes(String(m.code || '').toUpperCase())).map(m => ({ id: m.id, name: String(m.code).toUpperCase() }))
  const set = (row, patch) => {
    setRows(rs => rs.map(r => (r === row ? { ...r, ...patch } : r)))
    setDirty(d => ({ ...d, [row.id ?? 'new']: true }))
  }

  const cols = useMemo(() => ([
    { key: 'full_name', head: 'Name', filter: 'text' },
    { key: 'email', head: 'Email', filter: 'text' },
    { key: 'academic_rank', head: 'Academic rank', filter: 'list', options: RANKS },
    { key: 'employment', head: 'Employment', filter: 'list', options: ['Full-time', 'Part-time'] },
    { key: 'major_id', head: 'Major / Department', filter: 'text', raw: r => majors.find(m => m.id === r.major_id)?.name || '' },
    { key: 'status', head: 'Status', filter: 'list', options: ['Active', 'Inactive'] },
    { key: 'max_load_courses', head: 'Max load (courses)', filter: 'number' },
    { key: 'max_load_hours', head: 'Max load (hours)', filter: 'number' },
    { key: 'current_load', head: 'Current load', filter: 'number', raw: r => Math.round((Number(r.current_load) || 0) * 10) / 10 },
    { key: 'notes', head: 'Notes', filter: 'text' }
  ]), [majors])

  const visible = rows.filter(r => cols.every(c => matches(r, c, filters[c.key])))

  const save = async row => {
    setBusy(row.id ?? 'new')
    try {
      await rpc('college_staff_save', {
        p_staff: {
          id: row.id ?? undefined, full_name: row.full_name, email: row.email || '',
          academic_rank: row.academic_rank, employment: row.employment || null,
          status: row.status || 'Active', major_id: row.major_id || null,
          max_load_courses: row.max_load_courses === '' ? null : row.max_load_courses,
          max_load_hours: row.max_load_hours === '' ? null : row.max_load_hours,
          notes: row.notes || ''
        }
      })
      notify('Saved.')
      await reload()
    } catch (e) { notify(e.message, 'err') } finally { setBusy(null) }
  }

  const remove = async row => {
    if (!row.id) { setRows(rs => rs.filter(r => r !== row)); return }
    if (!window.confirm(`Archive ${row.full_name}? They leave the staff table and stay in the data.`)) return
    setBusy(row.id)
    try { await rpc('college_staff_remove', { p_id: row.id }); notify('Archived.'); await reload() }
    catch (e) { notify(e.message, 'err') } finally { setBusy(null) }
  }

  const add = () => setRows(rs => [{
    id: null, full_name: '', email: '', academic_rank: 'Lecturer', employment: 'Full-time',
    status: 'Active', major_id: null, max_load_courses: '', max_load_hours: '', current_load: 0, notes: ''
  }, ...rs])

  return (
    <>
      <p className="muted">Everyone the college can put on a course: doctors and assistants.</p>
      <div className="manageacts"><button type="button" onClick={add}>Add staff</button></div>
      <div className="ftable-wrap">
        <table className="ftable manage">
          <thead>
            <tr>{cols.map(c => <th key={c.key}>{c.head}</th>)}<th /></tr>
            <tr className="frow">
              {cols.map(c => (
                <FilterCell key={c.key} col={c} value={filters[c.key]}
                  onChange={v => setFilters(f => ({ ...f, [c.key]: v }))} />
              ))}
              <th />
            </tr>
          </thead>
          <tbody>
            {visible.map(row => {
              const key = row.id ?? 'new'
              const isDirty = !!dirty[key]
              return (
                <tr key={key}>
                  <Field><input className="cin" value={row.full_name} onChange={e => set(row, { full_name: e.target.value })} /></Field>
                  <Field><input className="cin email" value={row.email || ''} onChange={e => set(row, { email: e.target.value })} /></Field>
                  <Field>
                    <select className="cin rank" value={row.academic_rank || ''} onChange={e => set(row, { academic_rank: e.target.value })}>
                      <option value="">-</option>{RANKS.map(r => <option key={r}>{r}</option>)}
                    </select>
                  </Field>
                  <Field>
                    <select className="cin" value={row.employment || ''} onChange={e => set(row, { employment: e.target.value })}>
                      <option value="">-</option><option>Full-time</option><option>Part-time</option>
                    </select>
                  </Field>
                  <Field>
                    <select className="cin" value={row.major_id || ''} onChange={e => set(row, { major_id: e.target.value ? Number(e.target.value) : null })}>
                      <option value="">-</option>{majors.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                    </select>
                  </Field>
                  <Field>
                    <select className="cin" value={row.status || 'Active'} onChange={e => set(row, { status: e.target.value })}>
                      <option>Active</option><option>Inactive</option>
                    </select>
                  </Field>
                  <Field><input className="cin num" value={row.max_load_courses ?? ''} inputMode="numeric" onChange={e => set(row, { max_load_courses: e.target.value })} /></Field>
                  <Field><input className="cin num" value={row.max_load_hours ?? ''} inputMode="decimal" onChange={e => set(row, { max_load_hours: e.target.value })} /></Field>
                  <Field><span>{Math.round((Number(row.current_load) || 0) * 10) / 10}</span></Field>
                  <Field><input className="cin" value={row.notes || ''} onChange={e => set(row, { notes: e.target.value })} /></Field>
                  <Field>
                    <div className="rowacts">
                      {isDirty && <button type="button" className="ca-add" disabled={busy === key} onClick={() => save(row)}>Save</button>}
                      <button type="button" className="ca-remove" disabled={busy === key} onClick={() => remove(row)}>Archive</button>
                    </div>
                  </Field>
                </tr>
              )
            })}
            {visible.length === 0 && <tr><td colSpan={cols.length + 1} className="muted">No one matches these filters.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  )
}

// ---------------------------------------------------------------- terms

function TermsTab({ data, reload, notify }) {
  const [rows, setRows] = useState([])
  const [draft, setDraft] = useState({ season: 'Fall', year: new Date().getFullYear() })
  const [busy, setBusy] = useState(null)

  useEffect(() => {
    const order = { Fall: 0, Winter: 1, 'Summer 1': 2, 'Summer 2': 3 }
    const parse = l => { const m = /^(Fall|Winter|Summer 1|Summer 2)\s+(\d{4})$/.exec(l || ''); return m ? [Number(m[2]), order[m[1]]] : [0, 0] }
    const sorted = [...data.terms].sort((a, b) => { const cur = Number(b.is_current) - Number(a.is_current); if (cur) return cur; const A = parse(a.label), B = parse(b.label); return B[0] - A[0] || A[1] - B[1] })
    setRows(sorted.map(t => ({ ...t })))
  }, [data.terms])

  const seasons = data.seasons

  const save = async row => {
    setBusy(row.id ?? 'new')
    try {
      await rpc('college_term_save', { p_term: { id: row.id ?? undefined, season: row.season, year: row.year, is_current: !!row.is_current } })
      notify('Saved.'); await reload()
    } catch (e) { notify(e.message, 'err') } finally { setBusy(null) }
  }

  const setCurrent = async row => {
    setBusy(row.id)
    try { await rpc('college_term_save', { p_term: { id: row.id, season: row.season, year: row.year, is_current: true } }); notify(`${row.label} is the current term.`); await reload() }
    catch (e) { notify(e.message, 'err') } finally { setBusy(null) }
  }

  const remove = async row => {
    if (!window.confirm(`Delete ${row.label}?`)) return
    setBusy(row.id)
    try { await rpc('college_term_delete', { p_id: row.id }); notify('Term deleted.'); await reload() }
    catch (e) { notify(e.message, 'err') } finally { setBusy(null) }
  }

  const add = async () => {
    setBusy('new')
    try {
      await rpc('college_term_save', { p_term: { season: draft.season, year: Number(draft.year) } })
      notify('Term added.'); await reload()
    } catch (e) { notify(e.message, 'err') } finally { setBusy(null) }
  }

  return (
    <>
      <p className="muted">The terms the college runs. One of them is the current term; the courses pick from this list.</p>
      <div className="manageacts">
        <select className="cin" value={draft.season} onChange={e => setDraft(d => ({ ...d, season: e.target.value }))}>
          {seasons.map(s => <option key={s}>{s}</option>)}
        </select>
        <input className="cin num" value={draft.year} inputMode="numeric" onChange={e => setDraft(d => ({ ...d, year: e.target.value }))} />
        <button type="button" onClick={add} disabled={busy === 'new'}>Add term</button>
      </div>
      <div className="ftable-wrap">
        <table className="ftable manage">
          <thead><tr><th>Term</th><th>Courses</th><th>Offerings</th><th>Current</th><th /></tr></thead>
          <tbody>
            {rows.map(row => (
              <tr key={row.id} className={row.is_current ? 'curterm' : undefined}>
                <Field><b>{row.label}</b>{row.is_current && <span className="lb ok" style={{ marginLeft: 8 }}>Current</span>}</Field>
                <Field>{row.courses}</Field>
                <Field>{row.offerings}</Field>
                <Field>{row.is_current ? <span className="lb ok">Current</span> : <button type="button" className="ca-remove" onClick={() => setCurrent(row)} disabled={busy === row.id}>Make current</button>}</Field>
                <Field><button type="button" className="ca-remove" onClick={() => remove(row)} disabled={busy === row.id}>Delete</button></Field>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

// ---------------------------------------------------------------- shell

function Shell({ onFatal }) {
  const [tab, setTab] = useState('courses')
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [note, setNote] = useState(null)

  const notify = (message, tone) => {
    setNote({ message, tone })
    window.setTimeout(() => setNote(null), 4000)
  }

  const reload = useCallback(async () => {
    try {
      const [courses, staff, terms, majors] = await Promise.all([
        rpc('college_catalog'), rpc('college_staff_rows'), rpc('college_term_list'), rpc('college_major_list')
      ])
      setData({
        courses: Array.isArray(courses) ? courses : [],
        staff: Array.isArray(staff) ? staff : [],
        terms: terms?.terms || [],
        seasons: terms?.seasons || ['Fall', 'Winter', 'Summer 1', 'Summer 2'],
        majors: Array.isArray(majors) ? majors : []
      })
      setError('')
    } catch (e) {
      setError(e.message)
      if (/not allowed|does not exist|could not find/i.test(e.message)) onFatal && onFatal()
    }
  }, [])

  useEffect(() => { reload() }, [reload])

  const tabs = [['courses', 'Courses'], ['staff', 'Staff'], ['terms', 'Terms']]

  return (
    <>
      <section className="summary">
        <h2>Manage</h2>
        <p className="muted" style={{ margin: 0 }}>The college catalogue: courses, the people who teach them, and the terms they run in.</p>
        <div className="tabrow">
          <div className="ovtabs manage-tabs" role="tablist">
            {tabs.map(([id, label]) => (
              <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{label}</button>
            ))}
          </div>
        </div>
      </section>
      <section className="panel">
        <h3>{tabs.find(t => t[0] === tab)[1]}</h3>
        {note && <p className={note.tone === 'err' ? 'err' : 'ok'} role="status">{note.message}</p>}
        {error && <p className="err" role="status">{error}</p>}
        {!data && !error && <p className="muted">Loading…</p>}
        {data && tab === 'courses' && <CoursesTab data={data} reload={reload} notify={notify} />}
        {data && tab === 'staff' && <StaffTab data={data} reload={reload} notify={notify} />}
        {data && tab === 'terms' && <TermsTab data={data} reload={reload} notify={notify} />}
      </section>
    </>
  )
}

// ---------------------------------------------------------------- mounting

const MANAGE_HASH = /^#\/dean\/6\/?$/

function isManageScreen() {
  if (MANAGE_HASH.test(location.hash)) return true
  // the tab index can move; fall back to the active tab's label
  const tabs = document.querySelector('main.wide.faculty.dean > div.ovtabs')
  const on = tabs && tabs.querySelector('button[aria-selected="true"]')
  return !!on && on.textContent.trim() === 'Manage'
}

let root = null
let host = null

function teardown() {
  document.querySelectorAll('main.wide.faculty.dean').forEach(m => m.classList.remove('manage-open'))
  if (host) { host.remove(); host = null }
  if (root) { try { root.unmount() } catch { /* gone */ } root = null }
}

function activate() {
  const main = document.querySelector('main.wide.faculty.dean')
  try { window.__edinManage.acts++ } catch (e) {}
  if (!main) return
  main.classList.add('manage-open')
  const anchor = main.querySelector(':scope > div.ovtabs')
  if (!anchor) return
  if (!host) {
    host = document.createElement('div')
    host.className = 'manage-host'
    root = createRoot(host)
    root.render(<Shell onFatal={() => teardown()} />)
  }
  // The app re-renders its children now and then; put the same host back rather than
  // building a new root, so the tables keep their state and do not refetch.
  if (!host.isConnected) anchor.after(host)
}

function sync() {
  const main = document.querySelector('main.wide.faculty.dean')
  try { window.__edinManage.syncs++; window.__edinManage.last = location.hash + '|' + (main ? 'main' : 'nomain') } catch (e) {}
  if (!main) return
  if (isManageScreen()) activate()
  else if (host || main.classList.contains('manage-open')) teardown()
}

function start() {
  sync()
  // The app renders and routes after this script loads; a steady tick costs nothing
  // and catches the screens the observer can miss while the tree is being replaced.
  window.setInterval(sync, 400)
  window.addEventListener('hashchange', () => window.setTimeout(sync, 30))
  const obs = new MutationObserver(() => {
    const main = document.querySelector('main.wide.faculty.dean')
    if (!main) return
    const on = isManageScreen()
    if (on && (!host || !host.isConnected)) window.setTimeout(sync, 0)
    else if (!on && (host || main.classList.contains('manage-open'))) window.setTimeout(sync, 0)
  })
  obs.observe(document.body, { childList: true, subtree: true })
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start)
else start()
