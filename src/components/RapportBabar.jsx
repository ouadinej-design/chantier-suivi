import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../supabaseClient'
import { isBabar, buildReport } from '../lib/rapport.js'

const TYPES = { depense: 'Dépenses', retrait: 'Retraits', recette: 'Recettes', tous: 'Tout' }
const PALETTE = ['#E0621B', '#2F4B6E', '#3A6B4A', '#B8860B', '#7A4E8C', '#2E8B8B', '#A33B3B', '#6B7A3A']

function da(n) {
  return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(n) + ' DA'
}
function short(n) {
  if (n >= 1e6) return (n / 1e6).toFixed(1).replace('.0', '') + ' M'
  if (n >= 1e3) return Math.round(n / 1e3) + ' k'
  return String(Math.round(n))
}

function MonthlyBars({ months, onPick, active }) {
  const W = 340, H = 190, padL = 34, padB = 28, padT = 10
  const max = Math.max(1, ...months.map((m) => m.total))
  const bw = Math.min(34, (W - padL) / months.length - 6)
  const step = (W - padL) / months.length
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%' }} role="img" aria-label="Dépenses par mois">
      {[0, 0.5, 1].map((t) => {
        const y = padT + (H - padT - padB) * (1 - t)
        return (
          <g key={t}>
            <line x1={padL} x2={W} y1={y} y2={y} stroke="#E0D9CE" />
            <text x={padL - 4} y={y + 3} fontSize="8" textAnchor="end" fill="#8A9490">{short(max * t)}</text>
          </g>
        )
      })}
      {months.map((m, i) => {
        const h = ((H - padT - padB) * m.total) / max
        const x = padL + i * step + (step - bw) / 2
        return (
          <g key={m.key} onClick={() => onPick(m.key)} style={{ cursor: 'pointer' }}>
            <rect x={x} y={H - padB - h} width={bw} height={Math.max(h, m.total ? 1 : 0)} rx="3"
              fill={active === m.key ? '#1F2A24' : '#E0621B'} />
            <text x={x + bw / 2} y={H - padB - h - 3} fontSize="8" textAnchor="middle" fill="#1F2A24">{m.total ? short(m.total) : ''}</text>
            <text x={x + bw / 2} y={H - 14} fontSize="8" textAnchor="middle" fill="#8A9490">{m.label.split(' ')[0]}</text>
            <text x={x + bw / 2} y={H - 5} fontSize="7" textAnchor="middle" fill="#8A9490">{m.label.split(' ')[1]}</text>
          </g>
        )
      })}
    </svg>
  )
}

function HBars({ data, total }) {
  const max = Math.max(1, ...data.map((d) => d.value))
  return (
    <div>
      {data.map((d, i) => (
        <div key={d.name} style={{ marginBottom: 9 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', gap: 8 }}>
            <span style={{ fontWeight: 600 }}>{d.name}</span>
            <span>{da(d.value)} <span style={{ color: '#8A9490' }}>· {total ? Math.round((d.value / total) * 100) : 0}%</span></span>
          </div>
          <div style={{ height: 8, background: '#E8E3DA', borderRadius: 999, marginTop: 3 }}>
            <div style={{ width: `${(d.value / max) * 100}%`, height: '100%', borderRadius: 999, background: PALETTE[i % PALETTE.length] }} />
          </div>
        </div>
      ))}
    </div>
  )
}

function StackedMonths({ months, catList }) {
  const top = catList.slice(0, 6).map((c) => c.name)
  const colorOf = (c) => (top.includes(c) ? PALETTE[top.indexOf(c)] : '#B9B2A6')
  const max = Math.max(1, ...months.map((m) => m.total))
  return (
    <div>
      {months.filter((m) => m.total > 0).map((m) => (
        <div key={m.key} style={{ marginBottom: 8 }}>
          <div style={{ fontSize: '0.72rem', display: 'flex', justifyContent: 'space-between' }}>
            <strong>{m.label}</strong><span>{da(m.total)}</span>
          </div>
          <div style={{ display: 'flex', height: 12, width: `${(m.total / max) * 100}%`, minWidth: 6, borderRadius: 4, overflow: 'hidden' }}>
            {Object.entries(m.cats).sort((a, b) => b[1] - a[1]).map(([c, v]) => (
              <div key={c} title={`${c} : ${da(v)}`} style={{ width: `${(v / m.total) * 100}%`, background: colorOf(c) }} />
            ))}
          </div>
        </div>
      ))}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 10px', marginTop: 8 }}>
        {top.map((c) => (
          <span key={c} style={{ fontSize: '0.68rem', display: 'flex', alignItems: 'center', gap: 4 }}>
            <i style={{ width: 9, height: 9, borderRadius: 2, background: colorOf(c), display: 'inline-block' }} />{c}
          </span>
        ))}
        <span style={{ fontSize: '0.68rem', display: 'flex', alignItems: 'center', gap: 4 }}>
          <i style={{ width: 9, height: 9, borderRadius: 2, background: '#B9B2A6', display: 'inline-block' }} />Autres
        </span>
      </div>
    </div>
  )
}

const card = { background: 'var(--card, #fff)', border: '1.5px solid #E0D9CE', borderRadius: 14, padding: 14, marginBottom: 14 }
const h3 = { fontSize: '0.8rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#8A9490', marginBottom: 10 }

export default function RapportBabar() {
  const [entries, setEntries] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [type, setType] = useState('depense')
  const [onlyBabar, setOnlyBabar] = useState(true)
  const [openMonth, setOpenMonth] = useState(null)
  const [showExcluded, setShowExcluded] = useState(false)

  useEffect(() => {
    (async () => {
      const { data, error: err } = await supabase.from('entries').select('*').order('date', { ascending: true })
      if (err) setError(err.message || 'Erreur de chargement')
      else setEntries(data || [])
      setLoading(false)
    })()
  }, [])

  const byType = useMemo(() => entries.filter((e) => type === 'tous' || e.type === type), [entries, type])
  const matched = useMemo(() => byType.filter(isBabar), [byType])
  const excluded = useMemo(() => byType.filter((e) => !isBabar(e)), [byType])
  const used = onlyBabar ? matched : byType
  const report = useMemo(() => buildReport(used), [used])
  const activeMonth = report.months.find((m) => m.key === openMonth)

  function exportCSV() {
    const header = ['Mois', 'Date', 'Type', 'Catégorie', 'Désignation', 'Montant (DA)', 'Auteur', 'Bénéficiaire', 'Commentaire']
    const rows = report.months.flatMap((m) => [...m.items].reverse().map((e) => [
      m.label, e.date, e.type, e.categorie || '', e.designation || '', e.montant, e.auteur || '', e.beneficiaire || '', e.commentaire || '',
    ]))
    const csv = [header, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, "'")}"`).join(';')).join('\n')
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `rapport-babar50-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  if (loading) return <div className="empty-state">Analyse des saisies…</div>
  if (error) return <div className="empty-state">Erreur : {error}</div>

  const chip = (active) => ({
    padding: '7px 13px', borderRadius: 999, border: 'none', fontWeight: 700, fontSize: '0.75rem',
    background: active ? 'var(--ink, #1F2A24)' : '#E8E3DA', color: active ? '#fff' : '#6b746f', cursor: 'pointer',
  })
  const avg = report.months.filter((m) => m.total > 0).length
    ? report.total / report.months.filter((m) => m.total > 0).length : 0

  return (
    <div>
      <h2 style={{ fontSize: '1.05rem', fontWeight: 800, marginBottom: 2 }}>🏗️ Rapport BABAR 50</h2>
      <p style={{ fontSize: '0.74rem', color: '#8A9490', marginBottom: 12 }}>
        Toutes les saisies de tous les utilisateurs, depuis le début, mois par mois.
      </p>

      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
        {Object.entries(TYPES).map(([k, v]) => (
          <button key={k} style={chip(type === k)} onClick={() => setType(k)}>{v}</button>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
        <button style={chip(onlyBabar)} onClick={() => setOnlyBabar(true)}>Mentionnent « Babar/Babel 50 »</button>
        <button style={chip(!onlyBabar)} onClick={() => setOnlyBabar(false)}>Toutes les écritures</button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
        <div style={{ ...card, marginBottom: 0 }}>
          <div style={h3}>Total</div>
          <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--depense, #B3402A)' }}>{da(report.total)}</div>
          <div style={{ fontSize: '0.7rem', color: '#8A9490' }}>{report.count} écriture(s)</div>
        </div>
        <div style={{ ...card, marginBottom: 0 }}>
          <div style={h3}>Moyenne / mois</div>
          <div style={{ fontSize: '1.15rem', fontWeight: 800 }}>{da(avg)}</div>
          <div style={{ fontSize: '0.7rem', color: '#8A9490' }}>{report.months.length} mois couverts</div>
        </div>
      </div>

      {report.count === 0 ? (
        <div className="empty-state">
          Aucune écriture ne mentionne « Babar » ou « Babel ».<br />
          Choisissez « Toutes les écritures » pour tout voir.
        </div>
      ) : (
        <>
          <div style={card}>
            <div style={h3}>Consommation mois par mois</div>
            <MonthlyBars months={report.months} active={openMonth} onPick={(k) => setOpenMonth(k === openMonth ? null : k)} />
            <div style={{ fontSize: '0.68rem', color: '#8A9490', textAlign: 'center' }}>Touchez un mois pour voir le détail</div>
          </div>

          {activeMonth && (
            <div style={{ ...card, borderColor: '#E0621B' }}>
              <div style={h3}>{activeMonth.label} — {da(activeMonth.total)}</div>
              {activeMonth.items.length === 0 && <div style={{ fontSize: '0.8rem' }}>Aucune écriture.</div>}
              {activeMonth.items.map((e) => (
                <div key={e.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '7px 0', borderBottom: '1px solid #EEE9DF', fontSize: '0.78rem' }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{e.designation || e.categorie || '—'}</div>
                    <div style={{ color: '#8A9490', fontSize: '0.68rem' }}>
                      {new Date(e.date).toLocaleDateString('fr-FR')} · {e.auteur}{e.categorie ? ` · ${e.categorie}` : ''}{e.beneficiaire ? ` → ${e.beneficiaire}` : ''}
                    </div>
                  </div>
                  <strong style={{ whiteSpace: 'nowrap' }}>{da(e.montant)}</strong>
                </div>
              ))}
            </div>
          )}

          <div style={card}>
            <div style={h3}>Répartition par catégorie, par mois</div>
            <StackedMonths months={report.months} catList={report.catList} />
          </div>

          <div style={card}>
            <div style={h3}>Total par catégorie</div>
            <HBars data={report.catList} total={report.total} />
          </div>

          <div style={card}>
            <div style={h3}>Par utilisateur</div>
            <HBars data={report.autList} total={report.total} />
          </div>

          <div style={card}>
            <div style={h3}>Tableau mensuel</div>
            <table style={{ width: '100%', fontSize: '0.76rem', borderCollapse: 'collapse' }}>
              <tbody>
                {report.months.map((m) => (
                  <tr key={m.key} onClick={() => setOpenMonth(m.key)} style={{ borderBottom: '1px solid #EEE9DF', cursor: 'pointer' }}>
                    <td style={{ padding: '6px 0' }}>{m.label}</td>
                    <td style={{ textAlign: 'right', color: '#8A9490' }}>{m.count}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>{da(m.total)}</td>
                  </tr>
                ))}
                <tr><td style={{ paddingTop: 8, fontWeight: 800 }}>Total</td><td /><td style={{ textAlign: 'right', fontWeight: 800 }}>{da(report.total)}</td></tr>
              </tbody>
            </table>
          </div>
        </>
      )}

      <button className="submit-btn" onClick={exportCSV} disabled={!report.count} style={{ marginBottom: 14 }}>⬇ Exporter le rapport (CSV)</button>

      {onlyBabar && (
        <div style={card}>
          <div style={h3}>Vérification</div>
          <div style={{ fontSize: '0.78rem', marginBottom: 8 }}>
            {excluded.length} écriture(s) ne mentionnent pas « Babar/Babel » et sont exclues
            ({da(excluded.reduce((s, e) => s + Number(e.montant || 0), 0))}).
          </div>
          <button style={chip(false)} onClick={() => setShowExcluded(!showExcluded)}>{showExcluded ? 'Masquer' : 'Voir la liste'}</button>
          {showExcluded && excluded.slice().reverse().map((e) => (
            <div key={e.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '6px 0', borderBottom: '1px solid #EEE9DF', fontSize: '0.74rem' }}>
              <span>{new Date(e.date).toLocaleDateString('fr-FR')} · {e.designation || e.categorie || '—'} <span style={{ color: '#8A9490' }}>({e.auteur})</span></span>
              <strong style={{ whiteSpace: 'nowrap' }}>{da(e.montant)}</strong>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
