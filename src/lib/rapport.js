// Logique pure du rapport BABAR 50 (aucune dépendance React)

export function norm(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

// Une écriture est "BABAR 50" si "babar" ou "babel" apparaît dans un champ texte
export function isBabar(e) {
  const txt = norm([e.designation, e.commentaire, e.categorie, e.beneficiaire, e.numero_facture].join(' '))
  return /bab(ar|el)/.test(txt)
}

export const MOIS = ['Janv', 'Févr', 'Mars', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sept', 'Oct', 'Nov', 'Déc']

export function monthKey(date) {
  return String(date || '').slice(0, 7) // YYYY-MM
}

export function monthLabel(key) {
  const [y, m] = key.split('-')
  return `${MOIS[Number(m) - 1] || m} ${y}`
}

// Liste continue de mois entre le premier et le dernier (mois vides inclus)
export function monthRange(keys) {
  if (!keys.length) return []
  const sorted = [...keys].sort()
  let [y, m] = sorted[0].split('-').map(Number)
  const [ey, em] = sorted[sorted.length - 1].split('-').map(Number)
  const out = []
  while (y < ey || (y === ey && m <= em)) {
    out.push(`${y}-${String(m).padStart(2, '0')}`)
    m++
    if (m > 12) { m = 1; y++ }
  }
  return out
}

export function categoryOf(e) {
  return e.categorie || e.designation || 'Sans catégorie'
}

export function buildReport(entries) {
  const valid = entries.filter((e) => e.date && !isNaN(Number(e.montant)))
  const keys = monthRange([...new Set(valid.map((e) => monthKey(e.date)))])
  const months = keys.map((key) => ({ key, label: monthLabel(key), total: 0, count: 0, cats: {}, auteurs: {}, items: [] }))
  const byKey = Object.fromEntries(months.map((m) => [m.key, m]))
  const cats = {}
  const auteurs = {}
  let total = 0
  for (const e of valid) {
    const mt = Number(e.montant)
    const m = byKey[monthKey(e.date)]
    const c = categoryOf(e)
    m.total += mt; m.count++
    m.cats[c] = (m.cats[c] || 0) + mt
    m.auteurs[e.auteur || '—'] = (m.auteurs[e.auteur || '—'] || 0) + mt
    m.items.push(e)
    cats[c] = (cats[c] || 0) + mt
    auteurs[e.auteur || '—'] = (auteurs[e.auteur || '—'] || 0) + mt
    total += mt
  }
  months.forEach((m) => m.items.sort((a, b) => (a.date < b.date ? 1 : -1)))
  const catList = Object.entries(cats).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)
  const autList = Object.entries(auteurs).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)
  return { months, catList, autList, total, count: valid.length }
}
