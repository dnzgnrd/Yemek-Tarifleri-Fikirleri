/**
 * Tablo testleri — çalıştır:
 *   npx --yes tsx src/lib/scaleIngredientAmount.test.ts
 * (frontend/ kökünden)
 */
import {
  scaleAmountString,
  scaleIngredientAmount,
} from './scaleIngredientAmount.ts'

interface Case {
  label: string
  input: string
  factor: number
  expected: string
  /** amount boşken name üzerinden */
  viaName?: boolean
}

const cases: Case[] = [
  {
    label: '2 su bardağı ×0.5',
    input: '2 su bardağı',
    factor: 0.5,
    expected: '1 su bardağı',
  },
  {
    label: '1 su bardağı ×0.5',
    input: '1 su bardağı',
    factor: 0.5,
    expected: '½ su bardağı',
  },
  {
    label: '1/2 çay kaşığı ×0.5',
    input: '1/2 çay kaşığı',
    factor: 0.5,
    expected: '¼ çay kaşığı',
  },
  {
    label: '1 1/2 su bardağı ×0.5',
    input: '1 1/2 su bardağı',
    factor: 0.5,
    expected: '¾ su bardağı',
  },
  {
    label: '1,5 kg ×0.5',
    input: '1,5 kg',
    factor: 0.5,
    expected: '¾ kg',
  },
  {
    label: '2-3 diş ×0.5',
    input: '2-3 diş',
    factor: 0.5,
    expected: '1-1½ diş',
  },
  {
    label: 'tuz (ölçeklenmez)',
    input: 'tuz',
    factor: 0.5,
    expected: 'tuz',
  },
  {
    label: 'bir tutam (ölçeklenmez)',
    input: 'bir tutam',
    factor: 0.5,
    expected: 'bir tutam',
  },
  {
    label: '500 g ×0.5',
    input: '500 g',
    factor: 0.5,
    expected: '250 g',
  },
  {
    label: '3 yumurta ×0.5',
    input: '3 yumurta',
    factor: 0.5,
    expected: '1½ yumurta',
  },
  {
    label: 'boş amount + name "1 soğan" ×0.5',
    input: '1 soğan',
    factor: 0.5,
    expected: '½ soğan',
    viaName: true,
  },
]

let pass = 0
let fail = 0
const rows: { label: string; expected: string; got: string; ok: boolean }[] = []

for (const c of cases) {
  let got: string
  if (c.viaName) {
    const r = scaleIngredientAmount(null, c.input, c.factor)
    got = r.name
  } else if (c.input === '' || c.label.startsWith('boş amount') && !c.viaName) {
    const r = scaleIngredientAmount('', 'tuz', c.factor)
    got = `${r.amount ?? ''}|${r.name}`
  } else {
    got = scaleAmountString(c.input, c.factor)
  }

  const ok = got === c.expected
  if (ok) pass++
  else fail++
  rows.push({ label: c.label, expected: c.expected, got, ok })
}

// Boş amount + sayı içermeyen name
{
  const r = scaleIngredientAmount('', 'tuz', 0.5)
  const ok = r.amount === '' && r.name === 'tuz'
  const label = 'boş amount + tuz'
  if (ok) pass++
  else fail++
  rows.push({
    label,
    expected: 'amount="" name="tuz"',
    got: `amount="${r.amount}" name="${r.name}"`,
    ok,
  })
}

// null amount + tuz
{
  const r = scaleIngredientAmount(null, 'tuz', 2)
  const ok = r.amount === null && r.name === 'tuz'
  if (ok) pass++
  else fail++
  rows.push({
    label: 'null amount + tuz ×2',
    expected: 'amount=null name="tuz"',
    got: `amount=${String(r.amount)} name="${r.name}"`,
    ok,
  })
}

console.log('| Girdi | Beklenen | Sonuç |')
console.log('|--------|----------|-------|')
for (const r of rows) {
  const mark = r.ok ? 'PASS' : 'FAIL'
  console.log(`| ${r.label} | ${r.expected} | ${mark}: ${r.got} |`)
}
console.log(`\nÖzet: ${pass} geçti / ${fail} kaldı`)
process.exit(fail > 0 ? 1 : 0)
