// scripts/ui-screens/seed.mjs
//
// EMULATOR ONLY. Synthetic data for the admin panel screenshot harness.
//
// Everything here is invented: Angolan-sounding names, phones in the reserved
// +244 900 000 0xx block, emails on the `.test` TLD, `demo: true` on every
// document. Nothing is read from production and nothing comes from a backup.
//
// Usage (the stack script does this for you):
//   FIRESTORE_EMULATOR_HOST=localhost:8080 FIREBASE_AUTH_EMULATOR_HOST=localhost:9099 \
//     node scripts/ui-screens/seed.mjs [--project=kandengue-atrevido-5740d]
//
// It writes `scripts/ui-screens/ids.json` with the ids the capture manifest
// needs (a driver, a passenger, a ride, ...). `firebase-admin` is resolved from
// the API repo, which already depends on it; the panel does not.

import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

import {
  buildPricingSnapshot,
  buildSearchFields,
  computeFare,
  normalizeSearchName,
  pricingProfileId,
  validatePricingProfile,
  validatePricingRule
} from '@rafaelpilartes/kandengue-shared/functions'

const here = path.dirname(fileURLToPath(import.meta.url))
const API_REPO = path.resolve(here, '../../../node-fastify-kandengue_atrevido-ts')
const requireFromApi = createRequire(path.join(API_REPO, 'package.json'))
const { initializeApp } = requireFromApi('firebase-admin/app')
const { getFirestore } = requireFromApi('firebase-admin/firestore')
const { getAuth } = requireFromApi('firebase-admin/auth')

// ── Guards: this script has no production path on purpose ──────────────────
if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
  console.error(
    'Emulator only: set FIRESTORE_EMULATOR_HOST (e.g. localhost:8080) and ' +
      'FIREBASE_AUTH_EMULATOR_HOST (e.g. localhost:9099).'
  )
  process.exit(1)
}
const projectArg = process.argv.find(a => a.startsWith('--project='))
const PROJECT = projectArg ? projectArg.slice(10) : 'kandengue-atrevido-5740d'

initializeApp({ projectId: PROJECT })
const db = getFirestore()
db.settings({ ignoreUndefinedProperties: true })
const auth = getAuth()

// ── Deterministic pseudo-random, so two runs look the same ─────────────────
function mulberry32(seed) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rnd = mulberry32(20261128)
const pick = arr => arr[Math.floor(rnd() * arr.length)]
const between = (min, max) => min + rnd() * (max - min)
const int = (min, max) => Math.floor(between(min, max + 1))
const pad = (n, w = 2) => String(n).padStart(w, '0')

const NOW = new Date()
const ago = (days, hours = 0, minutes = 0) =>
  new Date(NOW.getTime() - ((days * 24 + hours) * 60 + minutes) * 60000)
const ahead = (days, hours = 0) => ago(-days, -hours)

// ── Buffered writes ────────────────────────────────────────────────────────
const writer = db.bulkWriter()
writer.onWriteError(err => {
  console.error('write failed:', err.documentRef.path, err.message)
  return false
})
let written = 0
const put = (collectionPath, id, data) => {
  written++
  return writer.set(db.collection(collectionPath).doc(id), { ...data, demo: true })
}
const putAt = (docPath, data) => {
  written++
  return writer.set(db.doc(docPath), { ...data, demo: true })
}

// ── Synthetic people ───────────────────────────────────────────────────────
const DRIVER_NAMES = [
  'Domingos Capita', 'Esperança Mbala', 'Tchiloia Neto', 'Joaquim Kiala',
  'Luzia Panzo', 'Nelson Bunga', 'Ermelinda Sebastião', 'Fidel Quissanga',
  'Matilde Lukoki', 'Adilson Cabuço', 'Gaspar Tchimuco', 'Isaura Mawete',
  'Bento Chilunda', 'Carlota Ngola', 'Wilson Pombo'
]
const PASSENGER_NAMES = [
  'Ana Kiluange', 'Hélder Samba', 'Ivone Calunga', 'Jordão Mpanzu',
  'Kátia Dembo', 'Lourenço Bumba', 'Mirian Tchissola', 'Noémia Kasoma',
  'Osvaldo Zau', 'Paulina Quimbamba', 'Quintino Luvualu', 'Rosália Nzinga',
  'Sandro Kambwa', 'Telma Cassule', 'Ulisses Ndombele'
]
const ADMIN_NAMES = [
  ['Demo Direcção', 'demo-admin@kandengue.test', 'general_management'],
  ['Cristina Matoso', 'cristina.matoso@kandengue.test', 'operations_quality'],
  ['Daniel Quiambata', 'daniel.quiambata@kandengue.test', 'operations_quality'],
  ['Elisa Tchiyo', 'elisa.tchiyo@kandengue.test', 'finance_administration'],
  ['Frederico Pinda', 'frederico.pinda@kandengue.test', 'technology_innovation'],
  ['Graça Mufuma', 'graca.mufuma@kandengue.test', 'technology_innovation'],
  ['Hermínio Luemba', 'herminio.luemba@kandengue.test', 'operational_safety_quality'],
  ['Inês Kalunga', 'ines.kalunga@kandengue.test', 'business_institutional_image'],
  ['Jacinto Bwila', 'jacinto.bwila@kandengue.test', 'human_capital'],
  ['Lídia Mavungo', 'lidia.mavungo@kandengue.test', 'finance_accounting']
]
const slug = s =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.|\.$/g, '')
const phoneOf = n => `+244 900 000 ${pad(n, 3)}`

/** A grey placeholder image as a data URI, so no screenshot depends on a host. */
const placeholder = (label, w = 640, h = 400, hue = 210) =>
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">` +
      `<rect width="100%" height="100%" fill="hsl(${hue},25%,88%)"/>` +
      `<rect x="24" y="24" width="${w - 48}" height="${h - 48}" rx="14" fill="none" stroke="hsl(${hue},25%,62%)" stroke-width="3" stroke-dasharray="10 8"/>` +
      `<text x="50%" y="50%" text-anchor="middle" dominant-baseline="middle" font-family="sans-serif" font-size="26" fill="hsl(${hue},25%,35%)">${label}</text>` +
      `</svg>`
  )

const search = ({ name, phone, email }) => buildSearchFields({ name, phone, email })

// ── Departments and profiles (same ids and permissions as the API backfill) ─
const DEPARTMENTS = {
  general_management: { name: 'Direcção Geral', permissions: [] },
  operations_quality: {
    name: 'Departamento de Operações e Qualidade',
    permissions: [
      'view_dashboard', 'manage_drivers', 'manage_applications', 'view_rides',
      'view_realtime_map', 'manage_missions', 'view_metrics', 'manage_vehicles',
      'review_fares', 'manage_rides', 'manage_passengers', 'manage_department_work'
    ]
  },
  finance_administration: {
    name: 'Departamento de Administração e Finanças',
    permissions: [
      'view_dashboard', 'manage_wallet', 'manage_topup_requests', 'manage_missions',
      'view_metrics', 'manage_settings', 'view_finance_reports', 'manage_pricing',
      'manage_department_work'
    ]
  },
  technology_innovation: {
    name: 'Departamento de Tecnologia e Inovação',
    permissions: [
      'view_dashboard', 'manage_admins', 'manage_notifications', 'view_metrics',
      'manage_settings', 'view_audit_logs', 'manage_department_work'
    ]
  },
  operational_safety_quality: {
    name: 'Departamento de Segurança e Qualidade Operacional',
    permissions: [
      'view_dashboard', 'manage_drivers', 'manage_applications', 'view_rides',
      'view_realtime_map', 'manage_vehicles'
    ]
  },
  business_institutional_image: {
    name: 'Departamento de Negócios e Imagem Institucional',
    permissions: [
      'view_dashboard', 'manage_notifications', 'view_metrics', 'manage_settings',
      'manage_promotions', 'manage_referrals'
    ]
  },
  human_capital: {
    name: 'Departamento de Capital Humano',
    permissions: ['view_dashboard', 'manage_admins', 'manage_department_team']
  },
  finance_accounting: {
    name: 'Departamento de Contabilidade e Finanças',
    permissions: [
      'view_dashboard', 'manage_wallet', 'manage_topup_requests', 'view_metrics',
      'view_finance_reports'
    ]
  },
  technology_innovation_technical: {
    name: 'Departamento de Tecnologia e Inovação (Técnico)',
    permissions: ['view_dashboard', 'manage_notifications', 'manage_settings']
  }
}

// ── Admins ─────────────────────────────────────────────────────────────────
const ADMIN_PASSWORD = 'demo1234'
const adminIds = []

async function seedAccess() {
  for (const [deptId, dept] of Object.entries(DEPARTMENTS)) {
    put('departments', deptId, {
      name: dept.name,
      permissions: dept.permissions,
      active: true,
      created_at: ago(120),
      updated_at: ago(30)
    })
    putAt(`departments/${deptId}/profiles/chief`, {
      name: 'Chefe de departamento',
      permissions: dept.permissions,
      active: true,
      created_at: ago(120),
      updated_at: ago(30)
    })
    putAt(`departments/${deptId}/profiles/member`, {
      name: 'Colaborador',
      permissions: dept.permissions.filter(p => p.startsWith('view_')),
      active: true,
      created_at: ago(120),
      updated_at: ago(30)
    })
  }

  const seenDepartment = new Set()
  for (let i = 0; i < ADMIN_NAMES.length; i++) {
    const [name, email, deptId] = ADMIN_NAMES[i]
    const id = `adm-demo-${pad(i + 1)}`
    const isDemoAdmin = i === 0
    const isChief = !seenDepartment.has(deptId)
    seenDepartment.add(deptId)
    let uid = null
    if (isDemoAdmin) {
      // The only account that signs in: known password, claims set the way the
      // API's `syncClaims` would, so the panel login finds a role in the token.
      const user = await auth
        .createUser({ email, password: ADMIN_PASSWORD, displayName: name, emailVerified: true })
        .catch(async err => {
          if (err.code !== 'auth/email-already-exists') throw err
          return auth.getUserByEmail(email)
        })
      uid = user.uid
      await auth.setCustomUserClaims(uid, { role: 'admin', app_id: id })
    } else {
      const user = await auth
        .createUser({ email, password: ADMIN_PASSWORD, displayName: name })
        .catch(async err => {
          if (err.code !== 'auth/email-already-exists') throw err
          return auth.getUserByEmail(email)
        })
      uid = user.uid
      await auth.setCustomUserClaims(uid, { role: 'admin', app_id: id })
    }
    adminIds.push(id)
    put('admins', id, {
      name,
      email,
      phone: phoneOf(i + 1),
      status: 'active',
      availability: 'available',
      role: deptId,
      permissions: [],
      department_id: deptId,
      profile_id: isChief ? 'chief' : 'member',
      is_direction: isDemoAdmin,
      access_level: isDemoAdmin ? 'direction' : isChief ? 'manager' : 'member',
      gender: i % 2 === 0 ? 'male' : 'female',
      firebase_uid: uid,
      email_verified: true,
      created_at: ago(200 - i * 5),
      updated_at: ago(3),
      last_login: ago(0, i),
      search: search({ name, phone: phoneOf(i + 1), email })
    })
  }
}

// ── Pricing: regions, profiles, rules, weather ─────────────────────────────
const PROVINCES = [
  ['AO-BGO', 'Bengo'], ['AO-BGU', 'Benguela'], ['AO-BIE', 'Bié'], ['AO-CAB', 'Cabinda'],
  ['AO-CND', 'Cuando'], ['AO-CNO', 'Cuanza Norte'], ['AO-CUS', 'Cuanza Sul'],
  ['AO-CCU', 'Cubango'], ['AO-CNN', 'Cunene'], ['AO-HUA', 'Huambo'], ['AO-HUI', 'Huíla'],
  ['AO-ICB', 'Icolo e Bengo'], ['AO-LUA', 'Luanda'], ['AO-LNO', 'Lunda Norte'],
  ['AO-LSU', 'Lunda Sul'], ['AO-MAL', 'Malanje'], ['AO-MOX', 'Moxico'],
  ['AO-MXL', 'Moxico Leste'], ['AO-NAM', 'Namibe'], ['AO-UIG', 'Uíge'], ['AO-ZAI', 'Zaire']
]
const SERVICES = [
  { ride_type: 'moto_taxi', vehicle_type: 'motorcycle', active: true, base: 400, km: 140, min: 600 },
  { ride_type: 'delivery', vehicle_type: 'motorcycle', active: true, base: 500, km: 160, min: 800 },
  { ride_type: 'delivery', vehicle_type: 'car', active: true, base: 900, km: 220, min: 1500 },
  { ride_type: 'car', vehicle_type: 'car', active: false, base: 1200, km: 260, min: 2000 }
]

function profileFor(region, service, extra = {}) {
  return {
    id: pricingProfileId(region, service.ride_type, service.vehicle_type),
    region,
    ride_type: service.ride_type,
    vehicle_type: service.vehicle_type,
    rate_bands: [
      { name: 'Hora de ponta', start_time: '06:00', end_time: '20:00', base_fare: service.base, price_per_km: service.km, price_per_minute: 15, wait_time_free_minutes: 5 },
      { start_time: '20:00', end_time: '06:00', base_fare: Math.round(service.base * 1.25), price_per_km: Math.round(service.km * 1.2), price_per_minute: 20, wait_time_free_minutes: 3 }
    ],
    min_fare: service.min,
    insurance_percent: 5,
    payouts: { driver_percent: 75, company_percent: 20, pension_fund_percent: 5 },
    max_surcharge_percent: 40,
    min_final_fare_percent: 80,
    discount_driver_share_percent: 50,
    utc_offset_minutes: 60,
    active: service.active,
    version: 3,
    updated_by: adminIds[0],
    created_at: ago(90),
    updated_at: ago(12),
    ...extra
  }
}

const RULES = [
  {
    id: 'rule-demo-peak',
    name: 'Hora de ponta',
    description: 'Acréscimo nos dias úteis, de manhã e ao fim da tarde.',
    scope: { regions: ['AO-LUA'] },
    conditions: {
      days_of_week: [1, 2, 3, 4, 5],
      time_windows: [
        { start_time: '07:00', end_time: '09:00' },
        { start_time: '17:00', end_time: '19:30' }
      ]
    },
    effect: { kind: 'percent', value: 15 },
    surcharge_driver_share: null,
    stack_group: 'time',
    priority: 10,
    active: true,
    version: 2
  },
  {
    id: 'rule-demo-rain-light',
    name: 'Chuva fraca',
    description: 'Pequeno acréscimo quando chove pouco.',
    scope: { regions: ['AO-LUA'] },
    conditions: { weather: ['rain_light'] },
    effect: { kind: 'percent', value: 10 },
    surcharge_driver_share: 50,
    stack_group: 'weather',
    priority: 20,
    active: true,
    version: 1
  },
  {
    id: 'rule-demo-rain-heavy',
    name: 'Chuva forte',
    description: 'Acréscimo fixo quando a chuva é forte.',
    scope: { regions: ['AO-LUA'], vehicle_types: ['motorcycle'] },
    conditions: { weather: ['rain_heavy'] },
    effect: { kind: 'fixed', value: 300 },
    surcharge_driver_share: 100,
    stack_group: 'weather',
    priority: 30,
    active: true,
    version: 1
  },
  {
    id: 'rule-demo-weekend-night',
    name: 'Noite de fim de semana',
    scope: {},
    conditions: {
      days_of_week: [5, 6],
      time_windows: [{ start_time: '22:00', end_time: '04:00' }]
    },
    effect: { kind: 'percent', value: 20 },
    surcharge_driver_share: null,
    stack_group: 'time',
    priority: 15,
    active: false,
    version: 1
  }
]

const profilesById = new Map()
let weatherNow = { condition: 'clear', source: 'auto' }

function seedPricing() {
  for (const [code, name] of PROVINCES) {
    put('regions', code, {
      code,
      name,
      admin1: [name],
      admin2: [],
      group: code === 'AO-LUA' || code === 'AO-ICB' ? 'grande-luanda' : null,
      provisional: ['AO-CND', 'AO-ICB', 'AO-MXL'].includes(code),
      source: 'demo seed'
    })
  }
  putAt('app_config/regions', {
    enforcement_enabled: true,
    updated_by: adminIds[0],
    updated_at: ago(20)
  })

  for (const service of SERVICES) {
    const profile = profileFor('AO-LUA', service)
    const problems = validatePricingProfile(profile)
    if (problems.length) console.warn('profile', profile.id, 'invalid:', problems.join('; '))
    profilesById.set(`${service.ride_type}_${service.vehicle_type}`, profile)
    const { id, ...rest } = profile
    put('pricingProfiles', id, rest)
  }
  // Other provinces: copies, inactive and marked "prices need review".
  for (const [code] of PROVINCES.filter(([c]) => ['AO-BGU', 'AO-HUA', 'AO-HUI', 'AO-ICB'].includes(c))) {
    for (const service of SERVICES) {
      const profile = profileFor(code, service, {
        active: code === 'AO-ICB' && service.active,
        version: 1,
        prices_need_review: true
      })
      const { id, ...rest } = profile
      put('pricingProfiles', id, rest)
    }
  }
  for (const rule of RULES) {
    const problems = validatePricingRule({ ...rule, scope: rule.scope })
    if (problems.length) console.warn('rule', rule.id, 'invalid:', problems.join('; '))
    const { id, ...rest } = rule
    put('pricingRules', id, { ...rest, updated_by: adminIds[0], created_at: ago(60), updated_at: ago(8) })
  }
  put('weatherStates', 'AO-LUA', {
    auto: { condition: 'clear', precipitation_mm_h: 0, source: 'demo', observed_at: ago(0, 0, 20) },
    manual_override: null,
    updated_at: ago(0, 0, 20)
  })
  for (let i = 0; i < 6; i++) {
    put('pricingAuditLogs', `pal-demo-${pad(i + 1)}`, {
      target: i % 3 === 0 ? 'rule' : 'profile',
      target_id: i % 3 === 0 ? RULES[i % RULES.length].id : `AO-LUA_moto_taxi_motorcycle`,
      action: ['update', 'create', 'activate', 'update', 'deactivate', 'update'][i],
      before: { active: false },
      after: { active: true },
      admin_id: adminIds[3],
      note: 'Ajuste demonstrativo',
      created_at: ago(i * 4 + 1)
    })
  }
}

// ── App config documents ───────────────────────────────────────────────────
function seedAppConfig() {
  putAt('app_config/app_versions', {
    nota: 'Documento de demonstração. Não subir o mínimo antes da loja aprovar a versão.',
    min_version_driver_android: '1.4.0',
    min_version_driver_ios: '1.4.0',
    latest_version_driver_android: '1.5.0',
    latest_version_driver_ios: '1.5.0',
    min_version_passenger_android: '1.3.0',
    min_version_passenger_ios: '1.4.0',
    latest_version_passenger_android: '1.6.1',
    latest_version_passenger_ios: '1.6.1',
    store_url_driver_ios: 'https://example.test/driver-ios',
    store_url_driver_android: 'https://example.test/driver-android',
    store_url_passenger_ios: 'https://example.test/passenger-ios',
    store_url_passenger_android: 'https://example.test/passenger-android',
    updated_at: ago(10),
    updated_by: adminIds[0]
  })
  putAt('app_config/wallet_topup', {
    iban: 'AO06 0000 0000 0000 0000 0000 0',
    account_holder: 'Empresa Demonstrativa, Lda',
    holder_note: 'Conta fictícia para demonstração.',
    transfer_reference_hint: 'Escreva o seu número de telefone na descrição.',
    min_amount: 500,
    updated_at: ago(15),
    updated_by: adminIds[0]
  })
  putAt('app_config/referral_settings', {
    minimum_withdrawal_amount: 2000,
    updated_by: adminIds[0],
    updated_at: ago(25)
  })
}

// ── Places ─────────────────────────────────────────────────────────────────
const PLACES = [
  ['Talatona, Luanda', -8.9167, 13.1833],
  ['Maianga, Luanda', -8.83, 13.23],
  ['Kilamba, Luanda', -8.993, 13.274],
  ['Viana, Luanda', -8.9033, 13.3706],
  ['Cazenga, Luanda', -8.8333, 13.2833],
  ['Ilha de Luanda', -8.789, 13.233],
  ['Aeroporto 4 de Fevereiro, Luanda', -8.8584, 13.2312],
  ['Alvalade, Luanda', -8.824, 13.24],
  ['Benfica, Luanda', -8.962, 13.173],
  ['Cacuaco, Luanda', -8.779, 13.372],
  ['Miramar, Luanda', -8.8035, 13.2262],
  ['Samba, Luanda', -8.886, 13.23],
  ['Rangel, Luanda', -8.815, 13.265],
  ['Morro Bento, Luanda', -8.9, 13.2]
]
const geo = (i, tag) => ({
  description: PLACES[i][0],
  place_id: `demo-place-${tag}-${i}`,
  name: PLACES[i][0].split(',')[0],
  latitude: PLACES[i][1],
  longitude: PLACES[i][2]
})
const dist = (a, b) => {
  const R = 6371
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180
  const dLng = ((b.longitude - a.longitude) * Math.PI) / 180
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.latitude * Math.PI) / 180) * Math.cos((b.latitude * Math.PI) / 180) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(x))
}

// ── Drivers, vehicles, documents, wallets ──────────────────────────────────
const BRANDS = {
  motorcycle: [['Honda', 'CG 125'], ['Yamaha', 'YBR 125'], ['Suzuki', 'GN 125'], ['TVS', 'Apache 160']],
  car: [['Toyota', 'Corolla'], ['Hyundai', 'i10'], ['Suzuki', 'Swift'], ['Kia', 'Picanto']]
}
const COLORS = ['Preto', 'Branco', 'Vermelho', 'Azul', 'Prata']
const DRIVER_STATUSES = [
  'active', 'active', 'active', 'active', 'active', 'active', 'active', 'active', 'active',
  'pending', 'pending', 'inactive', 'banned', 'active', 'active'
]
const drivers = []

function seedDrivers() {
  DRIVER_NAMES.forEach((name, i) => {
    const n = i + 1
    const id = `dri-demo-${pad(n)}`
    const status = DRIVER_STATUSES[i]
    const online = status === 'active' && i % 2 === 0
    const hasCar = i % 4 === 3
    const vehicleType = hasCar ? 'car' : 'motorcycle'
    const [brand, model] = pick(BRANDS[vehicleType])
    const vehicleId = `veh-demo-${pad(n)}a`
    const plate = `LD-${pad(int(10, 99))}-${pad(int(10, 99))}-${String.fromCharCode(65 + (i % 26))}${String.fromCharCode(65 + ((i * 3) % 26))}`
    const vehicleStatus = i === 9 || i === 10 ? 'under_analysis' : i === 12 ? 'rejected' : 'validated'
    const vehicle = {
      id: vehicleId,
      user_id: id,
      type: vehicleType,
      brand,
      model,
      color: pick(COLORS),
      plate,
      status: vehicleStatus,
      isDefault: true
    }
    const place = PLACES[i % PLACES.length]
    const email = `${slug(name)}@kandengue.test`
    const services = hasCar ? ['car', 'delivery'] : i % 3 === 0 ? ['moto_taxi', 'delivery'] : ['moto_taxi']
    const driver = {
      name,
      email,
      phone: phoneOf(100 + n),
      status,
      availability: 'available',
      is_online: online,
      services: status === 'active' ? services : [],
      rating: Math.round(between(4.2, 5) * 10) / 10,
      vehicle,
      current_location: { latitude: place[1] + between(-0.01, 0.01), longitude: place[2] + between(-0.01, 0.01), heading: int(0, 359), speed: online ? int(0, 40) : 0, updated_at: ago(0, 0, int(1, 30)) },
      last_seen: ago(0, 0, online ? 2 : int(60, 3000)),
      completed_rides: int(8, 420),
      app_version: '1.5.0',
      app_platform: i % 2 ? 'ios' : 'android',
      email_verified: true,
      phone_verified: true,
      created_at: ago(int(40, 300)),
      updated_at: ago(0, int(0, 20)),
      last_login: ago(int(0, 5)),
      firebase_uid: `demo-uid-${id}`,
      search: search({ name, phone: phoneOf(100 + n), email })
    }
    drivers.push({ id, ...driver })
    put('drivers', id, driver)

    // Vehicles collection: the default one, and a second for some drivers.
    put('vehicles', vehicleId, { ...vehicle, image: placeholder(`${brand} ${model}`, 640, 400, 30), created_at: ago(int(30, 200)), updated_at: ago(5) })
    if (i % 4 === 1) {
      const [b2, m2] = pick(BRANDS.motorcycle)
      put('vehicles', `veh-demo-${pad(n)}b`, {
        id: `veh-demo-${pad(n)}b`,
        user_id: id,
        type: 'motorcycle',
        brand: b2,
        model: m2,
        color: pick(COLORS),
        plate: `LD-${pad(int(10, 99))}-${pad(int(10, 99))}-ZZ`,
        status: 'under_analysis',
        isDefault: false,
        image: placeholder(`${b2} ${m2}`, 640, 400, 30),
        created_at: ago(2),
        updated_at: ago(2)
      })
    }

    // Documents: licence + identity for all, vehicle papers for most.
    const userRef = { id, name, email, phone: driver.phone, status, availability: 'available' }
    const docStatus = status === 'pending' ? 'pending' : i === 12 ? 'rejected' : 'approved'
    const docs = [
      ['driver_license', 'Carta de condução', docStatus, 200],
      ['id_front', 'Bilhete de identidade (frente)', docStatus, 160],
      ['id_back', 'Bilhete de identidade (verso)', docStatus, 160]
    ]
    if (i % 5 !== 4) docs.push(['vehicle_ownership', 'Título de propriedade', 'approved', 20])
    if (i % 3 === 0) docs.push(['insurance', 'Seguro', i === 6 ? 'pending' : 'approved', 120])
    docs.forEach(([type, label, st, hue], k) => {
      put('documents', `doc-demo-${pad(n)}-${k + 1}`, {
        user: userRef,
        type,
        label,
        url: placeholder(label, 640, 420, hue),
        status: st,
        vehicle_id: type === 'vehicle_ownership' || type === 'insurance' ? vehicleId : undefined,
        feedback: st === 'rejected' ? 'A imagem está desfocada. Envie outra fotografia.' : undefined,
        expires_at: type === 'insurance' || type === 'driver_license' ? ahead(int(20, 600)) : undefined,
        created_at: ago(int(10, 100)),
        updated_at: ago(int(1, 9))
      })
    })

    // Wallet
    const balance = [12400, 800, 25650, 3000, 150, 9800, 47250, 0, 6200, 1900, 300, 15500, 0, 8800, 21000][i]
    put('wallets', `wal-demo-${pad(n)}`, {
      user: userRef,
      balance,
      status: i === 12 ? 'blocked' : 'active',
      currency: 'AOA',
      created_at: ago(int(40, 300)),
      updated_at: ago(int(0, 6))
    })
  })
}

// ── Passengers ─────────────────────────────────────────────────────────────
const passengers = []
function seedPassengers() {
  PASSENGER_NAMES.forEach((name, i) => {
    const n = i + 1
    const id = `us-demo-${pad(n)}`
    const email = `${slug(name)}@kandengue.test`
    const status = i === 13 ? 'banned' : i === 12 ? 'inactive' : i === 14 ? 'pending' : 'active'
    const user = {
      name,
      email,
      phone: phoneOf(200 + n),
      status,
      availability: 'available',
      completed_rides: int(1, 60),
      email_verified: i % 3 !== 0,
      phone_verified: true,
      app_version: '1.6.1',
      app_platform: i % 2 ? 'ios' : 'android',
      created_at: ago(int(5, 260)),
      updated_at: ago(int(0, 5)),
      last_login: ago(int(0, 12)),
      firebase_uid: `demo-uid-${id}`,
      search: search({ name, phone: phoneOf(200 + n), email })
    }
    passengers.push({ id, ...user })
    put('users', id, user)
  })
}

// ── Rides ──────────────────────────────────────────────────────────────────
const RIDE_PLAN = [
  // [status, rideType, daysAgo, hoursAgo, flags]
  ['completed', 'moto_taxi', 0, 2], ['completed', 'moto_taxi', 0, 5], ['completed', 'delivery', 0, 7],
  ['completed', 'moto_taxi', 1, 3], ['completed', 'car', 1, 8], ['completed', 'delivery', 1, 11],
  ['completed', 'moto_taxi', 2, 4], ['completed', 'moto_taxi', 3, 6, ['driver_ended_early']],
  ['completed', 'delivery', 3, 9, ['fare_estimated_fallback']], ['completed', 'moto_taxi', 4, 2, ['arrival_far_from_pickup']],
  ['completed', 'car', 5, 5], ['completed', 'moto_taxi', 6, 7, [], true],
  ['canceled', 'moto_taxi', 0, 4], ['canceled', 'delivery', 1, 6], ['canceled', 'moto_taxi', 2, 9], ['canceled', 'car', 4, 3],
  ['pending', 'moto_taxi', 0, 0], ['pending', 'delivery', 0, 0], ['pending', 'car', 0, 0],
  ['driver_on_the_way', 'moto_taxi', 0, 0], ['driver_on_the_way', 'delivery', 0, 0],
  ['arrived_pickup', 'moto_taxi', 0, 0], ['arrived_pickup', 'delivery', 0, 0],
  ['picked_up', 'moto_taxi', 0, 0], ['picked_up', 'delivery', 0, 0],
  ['arrived_dropoff', 'moto_taxi', 0, 0],
  ['completed', 'moto_taxi', 8, 2], ['completed', 'delivery', 9, 4], ['completed', 'moto_taxi', 11, 6], ['completed', 'car', 14, 3]
]
const rides = []
const ACTIVE = ['driver_on_the_way', 'arrived_pickup', 'picked_up', 'arrived_dropoff']
const ids = {}

function seedRides() {
  const activeDrivers = drivers.filter(d => d.status === 'active')
  RIDE_PLAN.forEach(([status, rideType, d, h, flags = [], withPromo = false], idx) => {
    const n = idx + 1
    const id = `rid-demo-${pad(n)}`
    const vehicleType = rideType === 'car' ? 'car' : rideType === 'delivery' && idx % 3 === 2 ? 'car' : 'motorcycle'
    const compatible = activeDrivers.filter(x => (x.services ?? []).includes(rideType))
    const driver = status === 'pending' ? undefined : compatible[idx % compatible.length]
    const passenger = passengers[idx % 12]
    const fromIdx = idx % PLACES.length
    const toIdx = (idx * 3 + 5) % PLACES.length === fromIdx ? (fromIdx + 4) % PLACES.length : (idx * 3 + 5) % PLACES.length
    const pickup = geo(fromIdx, 'p')
    const dropoff = geo(toIdx, 'd')
    const km = Math.max(1.5, Math.round(dist(pickup, dropoff) * 1.3 * 10) / 10)
    const minutes = Math.round(km * 3.2 + 4)
    const createdAt = ago(d, h)
    const profile = profilesById.get(`${rideType}_${vehicleType}`) ?? profilesById.get('moto_taxi_motorcycle')
    const snapshot = buildPricingSnapshot({ ...profile, active: true }, RULES.filter(r => r.active).map(r => ({ ...r })), {
      now: createdAt,
      weather: weatherNow
    })
    const discount = withPromo ? 500 : 0
    const estimate = computeFare(snapshot, { distance_km: km, wait_minutes: 0, discount })
    const { payouts: _omit, ...estimatedPricing } = snapshot
    const estimated_fare = {
      gross: estimate.breakdown.gross_amount + (estimate.breakdown.discount ?? 0),
      discount: estimate.breakdown.discount ?? 0,
      total: estimate.total,
      breakdown: estimate.breakdown,
      pricing: estimatedPricing
    }
    const ride = {
      user: { id: passenger.id, name: passenger.name },
      pickup,
      dropoff,
      status,
      distance: km,
      duration: minutes,
      type: rideType,
      vehicle_type: vehicleType,
      estimated_fare,
      payment_method: idx % 5 === 0 ? 'card' : 'cash',
      created_via: 'api',
      created_at: createdAt,
      updated_at: ago(d, Math.max(0, h - 1)),
      review_flags: flags.length ? flags : undefined
    }
    if (driver) {
      ride.driver = {
        id: driver.id,
        name: driver.name,
        rating: driver.rating,
        vehicle: { type: driver.vehicle.type, brand: driver.vehicle.brand, model: driver.vehicle.model, color: driver.vehicle.color, plate: driver.vehicle.plate }
      }
      ride.driver_matched_at = ago(d, h, -2)
    }
    if (rideType === 'delivery') {
      ride.details = {
        receiver: { name: 'Destinatário Demo', phone: phoneOf(300 + n) },
        item: { type: 'Encomenda', description: 'Pacote pequeno de demonstração', quantity: 1, size: 'small' },
        pickup_option: 'door',
        driver_instructions: 'Tocar à campainha.'
      }
    }
    if (status === 'completed') {
      const fare = computeFare(snapshot, { distance_km: km, wait_minutes: idx % 4, discount })
      fare.distance = {
        used_km: km,
        source: flags.includes('fare_estimated_fallback') ? 'estimated' : 'tracked',
        estimated_km: km,
        tracked_km: flags.includes('fare_estimated_fallback') ? null : Math.round(km * (idx === 9 ? 1.5 : 1.02) * 10) / 10,
        deviation_percent: idx === 9 ? 50 : 2,
        review_required: idx === 9 || idx === 8
      }
      // One ride carries the band name explicitly, whatever the hour it was seeded at.
      if (idx === 7 && fare.pricing?.rate_band) {
        fare.pricing = { ...fare.pricing, rate_band: { ...fare.pricing.rate_band, name: 'Hora de ponta' } }
      }
      ride.fare = fare
      ride.fare_finalized_at = ago(d, Math.max(0, h - 1))
      ride.completed_at = ago(d, Math.max(0, h - 1))
      ride.completed_location = { latitude: dropoff.latitude, longitude: dropoff.longitude }
      ride.picked_up_at = ago(d, h, -8)
      if (idx === 7) {
        ride.fare_reviewed_by = adminIds[1]
        ride.fare_reviewed_at = ago(1)
      }
      if (withPromo) {
        ride.promotion_id = 'NATAL25'
        ride.promotion_usage_id = 'pu-demo-ride-12'
      }
    }
    if (status === 'canceled') {
      ride.canceled_at = ago(d, h, -3)
      ride.cancelled_by = idx % 2 ? 'driver' : 'user'
      ride.cancel_reason = idx % 2 ? 'O motorista teve um imprevisto.' : 'O passageiro desistiu.'
    }
    if (['arrived_pickup', 'picked_up', 'arrived_dropoff'].includes(status)) ride.arrived_at = ago(0, 0, 9)
    if (['picked_up', 'arrived_dropoff'].includes(status)) ride.picked_up_at = ago(0, 0, 5)
    if (status === 'pending') ride.declined_by = []

    // Derived queue fields, the same rule as the server trigger
    // (functions/src/shared/fare-review-queue.ts, computeFareReview).
    if (status === 'completed') {
      const distanceFlag = !!ride.fare?.distance && ride.fare.distance.review_required === true
      const reservation = flags.includes('promotion_reservation_failed') || (!!ride.promotion_id && !ride.promotion_usage_id)
      const anyFlag = flags.length > 0
      if (distanceFlag || reservation || anyFlag) {
        const reasons = ['any']
        if (distanceFlag) reasons.push('distance')
        if (reservation) reasons.push('reservation')
        if (anyFlag) reasons.push('flags')
        ride.fare_review_reasons = reasons
        ride.fare_review_pending = !ride.fare_reviewed_by
      }
    }

    rides.push({ id, ...ride })
    put('rides', id, ride)
    putAt(`rides/${id}/private/contacts`, {
      passenger_phone: passenger.phone,
      passenger_name: passenger.name,
      driver_phone: driver?.phone,
      receiver_phone: rideType === 'delivery' ? phoneOf(300 + n) : undefined,
      receiver_name: rideType === 'delivery' ? 'Destinatário Demo' : undefined,
      updated_at: createdAt
    })

    if (ACTIVE.includes(status) && driver) {
      const steps = 12
      const path = Array.from({ length: steps }, (_, k) => ({
        latitude: pickup.latitude + ((dropoff.latitude - pickup.latitude) * k) / (steps - 1),
        longitude: pickup.longitude + ((dropoff.longitude - pickup.longitude) * k) / (steps - 1),
        timestamp: ago(0, 0, steps - k)
      }))
      put('rideTrackings', `rtck-demo-${pad(n)}`, { ride_id: id, driver_id: driver.id, path, created_at: createdAt })
    }
  })
  ids.ride = 'rid-demo-01'
  ids.rideActive = 'rid-demo-24'
}

// ── Money: transactions, top-up requests, referral, withdrawals ────────────
function seedMoney() {
  let t = 0
  const cats = [
    ['credit', 'wallet_topup', 'Carregamento por Unitel Money'],
    ['debit', 'ride_fee', 'Comissão da corrida'],
    ['credit', 'mission_bonus', 'Bónus de missão diária'],
    ['debit', 'pension', 'Contribuição para o fundo de pensão'],
    ['credit', 'adjustment', 'Acerto manual']
  ]
  drivers.forEach((d, i) => {
    for (let k = 0; k < 6; k++) {
      const [type, category, description] = cats[(i + k) % cats.length]
      t++
      put('transactions', `tra-demo-${pad(t, 3)}`, {
        wallet_id: `wal-demo-${pad(i + 1)}`,
        user_id: d.id,
        type,
        category,
        amount: [500, 1000, 2500, 5000, 800, 1500][(k + i) % 6],
        status: k === 5 && i % 4 === 0 ? 'pending' : 'success',
        description,
        reference_id: k % 2 ? `rid-demo-${pad((i % 12) + 1)}` : undefined,
        provider: category === 'wallet_topup' ? 'UNITEL_MONEY' : undefined,
        created_at: ago(k * 2 + (i % 3), i),
        updated_at: ago(k * 2 + (i % 3), i)
      })
    }
  })

  const STATUSES = ['pending', 'pending', 'processing', 'success', 'success', 'approved', 'rejected', 'failed', 'success', 'pending']
  STATUSES.forEach((st, i) => {
    const d = drivers[i % drivers.length]
    const method = i % 3 === 0 ? 'bank_transfer' : i % 3 === 1 ? 'unitel_money' : 'cash'
    put('topupRequests', `wtopr-demo-${pad(i + 1)}`, {
      wallet_id: `wal-demo-${pad((i % drivers.length) + 1)}`,
      user_id: d.id,
      amount: [2000, 5000, 1000, 10000, 3000, 7500, 2500, 4000, 6000, 1500][i],
      currency: 'AOA',
      method,
      status: st,
      idempotency_key: `demo-idem-${i + 1}`,
      phone_number: method === 'unitel_money' ? d.phone : undefined,
      proof_url: method === 'bank_transfer' ? placeholder('Comprovativo de transferência', 480, 640, 150) : undefined,
      rejected_reason: st === 'rejected' ? 'O comprovativo não corresponde ao valor.' : undefined,
      failure_message: st === 'failed' ? 'Tempo de espera excedido.' : undefined,
      created_at: ago(i, i),
      updated_at: ago(i, i)
    })
  })
}

function seedPromotions() {
  const base = {
    used_count_approx: 0,
    reserved_count_approx: 0,
    created_by: adminIds[7],
    created_at: ago(40)
  }
  const promos = [
    { code: 'NATAL25', type: 'percentage', value: 25, max_discount: 1500, min_ride_value: 1000, usage_limit_total: 500, usage_limit_per_user: 2, used: 143, reserved: 6, active: true, from: ago(10), until: ahead(30), rules: { new_users_only: false, ride_types: ['moto_taxi', 'delivery'], payment_methods: ['cash'] } },
    { code: 'BEMVINDO', type: 'fixed', value: 500, usage_limit_per_user: 1, used: 312, reserved: 4, active: true, from: ago(90), until: ahead(90), rules: { new_users_only: true } },
    { code: 'VIAGEMGRATIS', type: 'free_ride', value: 0, max_discount: 3000, usage_limit_total: 50, usage_limit_per_user: 1, used: 50, reserved: 0, active: false, from: ago(60), until: ago(5), rules: { has_specific_users: true } },
    { code: 'AMIGO10', type: 'percentage', value: 10, usage_limit_per_user: 5, used: 27, reserved: 1, active: true, from: ago(30), until: ahead(180), rules: {}, referral: { enabled: true, owner_user_id: passengers[0].id, reward_type: 'fixed', reward_value: 300 } },
    { code: 'LUANDA15', type: 'percentage', value: 15, max_discount: 1000, usage_limit_total: 200, used: 0, reserved: 0, active: true, from: ahead(7), until: ahead(60), rules: { allowed_cities: { origin: ['Luanda'], destination: ['Luanda'], match: 'both' } } }
  ]
  promos.forEach(p => {
    const { code, used, reserved, from, until, ...rest } = p
    put('promotions', code, {
      ...base,
      ...rest,
      id: code,
      code,
      used_count_approx: used,
      reserved_count_approx: reserved,
      valid_from: from,
      valid_until: until
    })
    putAt(`promotions/${code}/counters/shard_0`, { used_count: used, reserved_count: reserved })
    if (rest.rules?.has_specific_users) {
      passengers.slice(0, 3).forEach(u => putAt(`promotions/${code}/allowed_users/${u.id}`, { user_id: u.id, added_at: ago(30), added_by: adminIds[7] }))
    }
    // A few usages per promo
    for (let k = 0; k < Math.min(6, Math.max(2, Math.round(used / 30))); k++) {
      put('promotion_usages', `pu-demo-${code}-${k + 1}`, {
        promotion_id: code,
        user_id: passengers[k % passengers.length].id,
        ride_id: `rid-demo-${pad(k + 1)}`,
        status: ['used', 'used', 'reserved', 'cancelled', 'used', 'expired'][k % 6],
        discount_applied: [500, 750, 500, 0, 1200, 0][k % 6],
        device_id: `demo-device-${k + 1}`,
        grace_cancel_count: 0,
        driver_cancel_counts: {},
        cancellation_history: [],
        expires_at: ahead(1),
        created_at: ago(k + 1),
        updated_at: ago(k)
      })
    }
  })
  put('promotion_usages', 'pu-demo-ride-12', {
    promotion_id: 'NATAL25', user_id: passengers[11].id, ride_id: 'rid-demo-12', status: 'used',
    discount_applied: 500, device_id: 'demo-device-x', grace_cancel_count: 0, driver_cancel_counts: {},
    cancellation_history: [], expires_at: null, created_at: ago(6), updated_at: ago(6)
  })

  // Referral earnings + withdrawals
  const earnings = []
  for (let k = 0; k < 9; k++) {
    const id = `ref-demo-${pad(k + 1)}`
    earnings.push(id)
    put('referral_earnings', id, {
      referrer_user_id: passengers[0].id,
      referred_user_id: passengers[(k % 8) + 3].id,
      promotion_id: 'AMIGO10',
      ride_id: `rid-demo-${pad(k + 1)}`,
      reward_type: 'fixed',
      reward_value: 300,
      reward_amount: 300,
      status: ['pending', 'requested', 'paid', 'pending', 'requested', 'paid', 'cancelled', 'pending', 'requested'][k],
      requested_at: k % 3 === 1 ? ago(3) : undefined,
      paid_at: k % 3 === 2 ? ago(1) : undefined,
      created_at: ago(k * 2 + 1)
    })
  }
  const W = [
    ['pending', ['ref-demo-02', 'ref-demo-05', 'ref-demo-09'], 900, 'Banco de Fomento Angola'],
    ['approved', ['ref-demo-01'], 300, 'Banco Económico'],
    ['paid', ['ref-demo-03', 'ref-demo-06'], 600, 'Banco BIC'],
    ['rejected', ['ref-demo-04'], 300, 'Banco Millennium Atlântico']
  ]
  W.forEach(([status, earningIds, total, bank], k) => {
    put('withdrawal_requests', `wdr-demo-${pad(k + 1)}`, {
      user_id: passengers[k % 3].id,
      earning_ids: earningIds,
      total_amount: total,
      status,
      payment_details: { bank_name: bank, account_number: `AO06 0000 0000 0000 00${pad(k + 10)} 0`, account_holder: passengers[k % 3].name },
      admin_notes: status === 'rejected' ? 'Dados bancários incompletos.' : undefined,
      reviewed_by: status === 'pending' ? undefined : adminIds[3],
      reviewed_at: status === 'pending' ? undefined : ago(2),
      paid_at: status === 'paid' ? ago(1) : undefined,
      created_at: ago(k * 2 + 1)
    })
  })
}

// ── Missions, notifications, applications, audit, complaints ───────────────
function seedMisc() {
  const missions = [
    ['mis-demo-1', 'daily', 5, 1500, true, ['moto_taxi']],
    ['mis-demo-2', 'daily', 8, 2800, true, undefined],
    ['mis-demo-3', 'weekly', 30, 12000, true, ['moto_taxi', 'delivery']],
    ['mis-demo-4', 'weekly', 20, 9000, false, ['car']],
    ['mis-demo-5', 'monthly', 120, 60000, true, undefined]
  ]
  missions.forEach(([id, type, target, reward, active, rideTypes], k) =>
    put('missions', id, { type, target, reward, is_active: active, ride_types: rideTypes, created_at: ago(40 - k), updated_at: ago(5) })
  )
  drivers.slice(0, 9).forEach((d, i) => {
    const m = missions[i % 4]
    const count = Math.min(m[2], int(1, m[2]))
    put('missionProgress', `mprog-demo-${pad(i + 1)}`, {
      driver_id: d.id,
      mission_id: m[0],
      current_count: count,
      completed_ride_ids: [],
      is_completed: count >= m[2],
      is_paid: count >= m[2] && i % 2 === 0,
      type_paid: count >= m[2] && i % 2 === 0 ? 'wallet' : undefined,
      completed_at: count >= m[2] ? ago(1) : undefined,
      last_updated: ago(0, i),
      reward_snapshot: m[3]
    })
  })

  const notes = [
    ['Novo bónus de missões', 'As missões semanais foram renovadas. Veja os alvos na app.', 'system', 'driver'],
    ['Código NATAL25 disponível', 'Use o código NATAL25 e ganhe 25 % de desconto.', 'system', 'passenger'],
    ['Documento aprovado', 'A sua carta de condução foi aprovada.', 'document', 'driver'],
    ['Carregamento confirmado', 'O seu carregamento de 5 000 Kz foi creditado.', 'wallet', 'driver'],
    ['Manutenção programada', 'O sistema estará em manutenção no domingo, das 02:00 às 03:00.', 'system', 'all'],
    ['A sua corrida foi concluída', 'Obrigado por viajar connosco.', 'ride', 'passenger']
  ]
  notes.forEach(([title, message, type, category], k) =>
    put('notifications', `nft-demo-${pad(k + 1)}`, {
      title, message, type, category,
      specific_user: k === 2 || k === 3,
      user: k === 2 || k === 3 ? { id: drivers[k].id, name: drivers[k].name, email: drivers[k].email, phone: drivers[k].phone } : undefined,
      user_id: k === 2 || k === 3 ? drivers[k].id : undefined,
      user_role: k === 2 || k === 3 ? 'driver' : undefined,
      is_read: k % 2 === 0,
      sent: true,
      sent_at: ago(k),
      created_at: ago(k)
    })
  )

  const APPS = [
    ['Abel', 'Tchombe', 'Luanda', 'male', 'pending', 'Condutor de moto-táxi'],
    ['Branca', 'Quitumba', 'Luanda', 'female', 'pending', 'Estafeta'],
    ['Cláudio', 'Mbumba', 'Benguela', 'male', 'approved', 'Condutor de carro'],
    ['Dalila', 'Sungo', 'Huambo', 'female', 'rejected', 'Estafeta'],
    ['Edmilson', 'Vita', 'Luanda', 'male', 'pending', 'Condutor de moto-táxi'],
    ['Filomena', 'Cuíca', 'Luanda', 'female', 'approved', 'Condutor de carro'],
    ['Geraldo', 'Chivela', 'Huíla', 'male', 'pending', 'Estafeta'],
    ['Helena', 'Quissanga', 'Luanda', 'female', 'pending', 'Condutor de moto-táxi']
  ]
  APPS.forEach(([first, last, province, gender, status, areas], k) => {
    const name = `${first} ${last}`
    const email = `${slug(name)}@kandengue.test`
    put('applications', `appl-demo-${pad(k + 1)}`, {
      first_name: first,
      last_name: last,
      email,
      phone: phoneOf(400 + k),
      province,
      gender,
      // The website writes these two values (becomeDriver.tsx, workWithUs.tsx).
      type_candidacy: k % 4 === 3 ? 'Serviços Geral' : 'Motorista',
      identity_card: placeholder('Bilhete de identidade', 640, 420, 200),
      identities_card: [placeholder('Bilhete (frente)', 640, 420, 200), placeholder('Bilhete (verso)', 640, 420, 200)],
      curriculum: placeholder('Currículo', 480, 640, 280),
      vehicle_Doc: placeholder('Documento da viatura', 640, 420, 30),
      vehicle_docs: [placeholder('Livrete', 640, 420, 30)],
      vehicle_photo: placeholder('Fotografia da viatura', 640, 420, 100),
      vehicle_photos: [placeholder('Viatura (frente)', 640, 420, 100), placeholder('Viatura (lado)', 640, 420, 100)],
      application_areas: areas,
      status,
      created_at: ago(k * 2 + 1),
      updated_at: ago(k),
      search: search({ name, phone: phoneOf(400 + k), email })
    })
  })

  const AUDIT = [
    ['login', 'auth', 'Início de sessão', 'info'],
    ['update', 'drivers', 'Motorista actualizado', 'info'],
    ['update', 'drivers', 'Serviço aprovado para um motorista', 'warning'],
    ['create', 'promotions', 'Promoção criada: NATAL25', 'info'],
    ['update', 'withdrawals', 'Saque aprovado', 'warning'],
    ['update', 'pricing', 'Perfil de preço actualizado', 'warning'],
    ['delete', 'documents', 'Documento removido', 'critical'],
    ['update', 'wallet', 'Saldo ajustado manualmente', 'critical'],
    ['create', 'notifications', 'Notificação enviada a todos os motoristas', 'info'],
    ['update', 'applications', 'Candidatura aprovada', 'info'],
    ['update', 'vehicles', 'Viatura validada', 'info'],
    ['login', 'auth', 'Tentativa de início de sessão falhada', 'warning']
  ]
  for (let k = 0; k < 28; k++) {
    const [action, module, description, severity] = AUDIT[k % AUDIT.length]
    const adminIdx = k % adminIds.length
    put('auditLogs', `log-demo-${pad(k + 1, 3)}`, {
      admin_id: adminIds[adminIdx],
      admin_name: ADMIN_NAMES[adminIdx][0],
      admin_email: ADMIN_NAMES[adminIdx][1],
      admin_role: ADMIN_NAMES[adminIdx][2],
      action,
      module,
      description,
      severity,
      target_id: module === 'drivers' ? drivers[k % drivers.length].id : module === 'promotions' ? 'NATAL25' : undefined,
      target_type: module === 'drivers' ? 'driver' : undefined,
      target_label: module === 'drivers' ? drivers[k % drivers.length].name : undefined,
      previous_data: action === 'update' ? { status: 'pending' } : undefined,
      new_data: action === 'update' ? { status: 'active' } : undefined,
      changed_fields: action === 'update' ? ['status'] : undefined,
      ip_address: '10.0.0.' + (k + 1),
      user_agent: 'Mozilla/5.0 (demo)',
      session_id: `demo-session-${(k % 4) + 1}`,
      success: !(description.includes('falhada')),
      error_message: description.includes('falhada') ? 'Palavra-passe incorrecta' : undefined,
      created_at: ago(Math.floor(k / 4), k % 24)
    })
  }

  const COMPLAINTS = [
    ['driver_behavior', 'Motorista pouco educado', 'high', 'open'],
    ['payment_issue', 'Cobrança acima do estimado', 'medium', 'in_progress'],
    ['lost_item', 'Esqueci o telemóvel na viatura', 'urgent', 'resolved'],
    ['app_technical', 'A app fecha ao pedir uma corrida', 'low', 'closed']
  ]
  COMPLAINTS.forEach(([type, subject, priority, status], k) =>
    put('complaints', `cmp-demo-${k + 1}`, {
      user_id: passengers[k].id,
      driver_id: drivers[k].id,
      ride_id: `rid-demo-${pad(k + 1)}`,
      type, subject,
      description: 'Descrição demonstrativa da queixa.',
      status, priority,
      contact_preference: 'phone',
      created_at: ago(k + 1),
      updated_at: ago(k)
    })
  )
}

// ── Ads (Publicidade) ──────────────────────────────────────────────────────
// The images are real small PNGs uploaded to the Storage EMULATOR, so the smoke
// test does not hit a failed image request. Each file carries a download token,
// the way a client `getDownloadURL` does: a plain GET of the emulator URL would
// be refused by the storage rules otherwise.
import { deflateSync } from 'node:zlib'
import { randomUUID } from 'node:crypto'
import { readFileSync, existsSync } from 'node:fs'

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc32 = buf => {
  let c = 0xffffffff
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const pngChunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data])
  const out = Buffer.alloc(body.length + 8)
  out.writeUInt32BE(data.length, 0)
  body.copy(out, 4)
  out.writeUInt32BE(crc32(body), body.length + 4)
  return out
}
/** A w×h RGB PNG: a diagonal gradient between two colours plus a soft circle. */
function gradientPng(w, h, [r1, g1, b1], [r2, g2, b2]) {
  const raw = Buffer.alloc((w * 3 + 1) * h)
  const cx = w * 0.78
  const cy = h * 0.35
  const rad = Math.min(w, h) * 0.22
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0
    for (let x = 0; x < w; x++) {
      const t = (x / w + y / h) / 2
      const inCircle = (x - cx) ** 2 + (y - cy) ** 2 < rad ** 2
      const mix = (a, b) => Math.round(a + (b - a) * t) + (inCircle ? 40 : 0)
      const o = y * (w * 3 + 1) + 1 + x * 3
      raw[o] = Math.min(255, mix(r1, r2))
      raw[o + 1] = Math.min(255, mix(g1, g2))
      raw[o + 2] = Math.min(255, mix(b1, b2))
    }
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(w, 0)
  head.writeUInt32BE(h, 4)
  head[8] = 8
  head[9] = 2
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', head),
    pngChunk('IDAT', deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0))
  ])
}

/** The bucket the panel uses (a name, not a secret), or the project default. */
function storageBucket() {
  const arg = process.argv.find(a => a.startsWith('--bucket='))
  if (arg) return arg.slice(9)
  const envFile = path.resolve(here, '../../.env')
  if (existsSync(envFile)) {
    const m = /^VITE_FIREBASE_STORAGE_BUCKET=(.+)$/m.exec(readFileSync(envFile, 'utf8'))
    if (m) return m[1].trim().replace(/^["']|["']$/g, '')
  }
  return `${PROJECT}.appspot.com`
}

async function seedAds() {
  const emulator = process.env.STORAGE_EMULATOR_HOST || process.env.FIREBASE_STORAGE_EMULATOR_HOST || 'localhost:9199'
  const host = emulator.replace(/^https?:\/\//, '')
  process.env.STORAGE_EMULATOR_HOST = `http://${host}`
  const bucketName = storageBucket()
  const { getStorage } = requireFromApi('firebase-admin/storage')
  const bucket = getStorage().bucket(bucketName)

  let n = 0
  async function upload(kind, [w, h], from, to) {
    const file = `ads/seed/${kind}_${++n}.png`
    const token = randomUUID()
    await bucket.file(file).save(gradientPng(w, h, from, to), {
      contentType: 'image/png',
      metadata: { metadata: { firebaseStorageDownloadTokens: token } }
    })
    const url = `http://${host}/v0/b/${bucketName}/o/${encodeURIComponent(file)}?alt=media&token=${token}`
    return { url, path: file, width: w, height: h }
  }
  const card = (a, b) => upload('card', [600, 300], a, b)
  const slide = (a, b) => upload('slide', [270, 480], a, b)
  const logo = (a, b) => upload('logo', [128, 128], a, b)

  const BLUE = [29, 78, 216], VIOLET = [124, 58, 237], GREEN = [6, 95, 70], CYAN = [14, 116, 144]
  const AMBER = [253, 230, 138], ORANGE = [251, 146, 60], INK = [17, 24, 39], RED = [224, 33, 45]
  const SKY = [14, 165, 233], NAVY = [30, 58, 138], ROSE = [244, 63, 94], BROWN = [124, 45, 18]

  const base = {
    text_tone: 'light',
    priority: 50,
    audience: {},
    created_by: adminIds[7],
    stats_total: { views: 0, clicks: 0, cta_clicks: 0, story_completions: 0 }
  }
  const ad = (id, over) =>
    put('ads', id, { ...base, id, name_search: normalizeSearchName(over.internal_name), ...over })

  const natalCard = await card(BLUE, VIOLET)
  const moto = await card(INK, RED)
  const banco = await card(GREEN, CYAN)
  const bancoLogo = await logo([255, 255, 255], [220, 220, 220])
  const verao = await card(AMBER, ORANGE)
  const slides = [await slide(SKY, NAVY), await slide(ROSE, BROWN), await slide(GREEN, INK)]

  // Daily counters for the two ads the smoke opens: the last 30 Luanda days,
  // a quiet day now and then so the "zero" rows are on screen too.
  const stats = {}
  const dailyFor = (adId, scale, story) => {
    const total = { views: 0, clicks: 0, cta_clicks: 0, story_completions: 0 }
    for (let k = 29; k >= 0; k--) {
      if (k % 6 === 3) continue
      const views = Math.round(scale * (0.6 + rnd()) * (30 - k) / 6 + 20)
      const clicks = Math.round(views * (0.04 + rnd() * 0.05))
      const cta = Math.round(clicks * (0.3 + rnd() * 0.3))
      const done = story ? Math.round(views * (0.2 + rnd() * 0.3)) : 0
      const day = luandaDay(ago(k))
      putAt(`ad_stats_daily/${adId}_${day}`, { ad_id: adId, day, views, clicks, cta_clicks: cta, story_completions: done, updated_at: ago(k) })
      total.views += views
      total.clicks += clicks
      total.cta_clicks += cta
      total.story_completions += done
    }
    stats[adId] = total
  }
  dailyFor('ad-demo-01', 30, false)
  dailyFor('ad-demo-04', 12, true)

  ad('ad-demo-01', {
    type: 'promo_code', status: 'active', internal_name: 'Natal 2026 – 20 % de desconto',
    title: 'Viaje com 25 % de desconto', subtitle: 'Só até ao fim do mês',
    body: 'Use o código NATAL25 na sua próxima corrida de moto-táxi ou entrega e poupe até 1 500 Kz.',
    cta_label: 'Usar agora', card_image: natalCard, promo_code: 'NATAL25', priority: 80,
    audience: { region_codes: ['AO-LUA'], user_age: 'new', new_user_days: 30, rides: 'any' },
    start_at: ago(10), end_at: ahead(20), created_at: ago(12), stats_total: stats['ad-demo-01']
  })
  ad('ad-demo-02', {
    type: 'app_screen', status: 'active', internal_name: 'Peça uma moto',
    title: 'Peça já a sua moto-táxi', subtitle: 'Chega em minutos', cta_label: 'Pedir moto',
    card_image: moto, target: 'ride_moto', priority: 60, bg_color: '#111827',
    start_at: ago(20), end_at: ahead(40), created_at: ago(22), stats_total: { views: 4210, clicks: 380, cta_clicks: 0, story_completions: 0 }
  })
  ad('ad-demo-03', {
    type: 'partner', status: 'active', internal_name: 'Banco Atlântico – conta jovem',
    title: 'Abra a sua conta jovem', subtitle: 'Sem comissões no primeiro ano', body: 'O Banco Atlântico oferece a primeira conta aos passageiros Kandengue.',
    cta_label: 'Saber mais', card_image: banco, priority: 70,
    sponsor: { name: 'Banco Atlântico', logo: bancoLogo, website: 'https://example.test/banco', whatsapp: '+244900000001', phone: '+244900000002' },
    start_at: ago(5), end_at: ahead(25), created_at: ago(6), stats_total: { views: 1890, clicks: 205, cta_clicks: 88, story_completions: 0 }
  })
  ad('ad-demo-04', {
    type: 'story', status: 'active', internal_name: 'História de verão', text_tone: 'dark',
    title: 'O verão chegou', subtitle: 'Veja a história', cta_label: 'Ver história', card_image: verao, promo_code: 'AMIGO10', priority: 65,
    slides: slides.map((image, i) => ({ image, duration_ms: 4000 + i * 1500 })),
    end_cta: { kind: 'apply_promo' },
    start_at: ago(8), end_at: ahead(10), created_at: ago(9), stats_total: stats['ad-demo-04']
  })
  ad('ad-demo-05', {
    type: 'promo_code', status: 'draft', internal_name: 'Carnaval – rascunho', title: 'Carnaval com 15 %', cta_label: 'Usar agora',
    card_image: natalCard, promo_code: 'LUANDA15', priority: 40, start_at: ahead(60), end_at: ahead(70), created_at: ago(2)
  })
  ad('ad-demo-06', {
    type: 'app_screen', status: 'paused', internal_name: 'Ganhos de referência', title: 'Convide e ganhe', cta_label: 'Ver ganhos',
    card_image: moto, target: 'referral_earnings', priority: 30, start_at: ago(30), end_at: ahead(30), created_at: ago(31),
    stats_total: { views: 760, clicks: 41, cta_clicks: 0, story_completions: 0 }
  })
  ad('ad-demo-07', {
    type: 'partner', status: 'archived', internal_name: 'Parceiro antigo', title: 'Oferta terminada', cta_label: 'Ver',
    card_image: banco, sponsor: { name: 'Loja Central', website: 'https://example.test/loja' }, priority: 10,
    start_at: ago(120), end_at: ago(60), created_at: ago(125), stats_total: { views: 5200, clicks: 310, cta_clicks: 120, story_completions: 0 }
  })

  ids.ad = 'ad-demo-01'
  ids.adStory = 'ad-demo-04'
}

// ── metrics_daily: the last 30 Luanda days ─────────────────────────────────
function luandaDay(date) {
  const d = new Date(date.getTime() + 60 * 60000)
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
}
function seedMetrics() {
  for (let k = 29; k >= 0; k--) {
    const day = luandaDay(ago(k))
    const weekend = [0, 6].includes(new Date(ago(k).getTime() + 3600000).getUTCDay())
    const completed = Math.round((weekend ? 38 : 52) * between(0.8, 1.25))
    const canceled = Math.round(completed * between(0.08, 0.16))
    const created = completed + canceled + int(1, 5)
    const moto = Math.round(completed * 0.62)
    const car = Math.round(completed * 0.12)
    const delivery = completed - moto - car
    const avg = between(2400, 3600)
    const fare = Math.round(completed * avg)
    const byVehicleMoto = Math.round(fare * 0.7)
    put('metrics_daily', day, {
      day,
      tz: 'Africa/Luanda',
      computed_at: ago(k - 1),
      schema_version: 2,
      stale: false,
      final: k > 0,
      rides_created: created,
      rides_completed: completed,
      rides_canceled: canceled,
      fare_total: fare,
      gross_amount_total: Math.round(fare * 1.04),
      company_earnings: Math.round(fare * 0.2),
      driver_earnings: Math.round(fare * 0.75),
      pension_fund: Math.round(fare * 0.05),
      insurance_fee: Math.round(fare * 0.04),
      discount_total: Math.round(fare * 0.03),
      distance_km_total: Math.round(completed * between(5, 9)),
      base_fare_total: Math.round(fare * 0.18),
      distance_cost_total: Math.round(fare * 0.7),
      wait_cost_total: Math.round(fare * 0.05),
      commission_debited: Math.round(fare * 0.2),
      commission_credited: Math.round(fare * 0.02),
      refunds_count: int(0, 2),
      refunds_total: int(0, 2) * 1500,
      topups_count: int(8, 20),
      topups_total: int(40, 120) * 1000,
      users_new: int(3, 14),
      drivers_new: int(0, 3),
      rides_created_by_status: { idle: 0, pending: int(0, 3), driver_on_the_way: 0, arrived_pickup: 0, picked_up: 0, arrived_dropoff: 0, completed, canceled },
      rides_completed_by_vehicle: { motorcycle: moto + delivery, car },
      fare_total_by_vehicle: { motorcycle: byVehicleMoto, car: fare - byVehicleMoto },
      rides_completed_by_type: { delivery, moto_taxi: moto, car },
      fare_total_by_type: { delivery: Math.round(fare * 0.2), moto_taxi: Math.round(fare * 0.65), car: Math.round(fare * 0.15) },
      top_drivers: drivers.slice(0, 5).map((d, i) => ({
        driver_id: d.id,
        completed: Math.max(1, Math.round(completed / (i + 3))),
        fare_total: Math.round(fare / (i + 3)),
        company_earnings: Math.round(fare / (i + 3) * 0.2),
        driver_earnings: Math.round(fare / (i + 3) * 0.75)
      }))
    })
  }
}

// ── Run ────────────────────────────────────────────────────────────────────
// Start from an empty emulator so a second run never duplicates anything.
await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' })
await fetch(`http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/emulator/v1/projects/${PROJECT}/accounts`, { method: 'DELETE' })
await seedAccess()
seedPricing()
seedAppConfig()
seedDrivers()
seedPassengers()
seedRides()
seedMoney()
seedPromotions()
await seedAds()
seedMisc()
seedMetrics()
await writer.close()

Object.assign(ids, {
  driver: 'dri-demo-01',
  driverPending: 'dri-demo-10',
  passenger: 'us-demo-01',
  admin: adminIds[1],
  application: 'appl-demo-01',
  promotion: 'NATAL25',
  withdrawal: 'wdr-demo-01',
  profileEdit: pricingProfileId('AO-LUA', 'moto_taxi', 'motorcycle'),
  ruleEdit: 'rule-demo-peak',
  notification: 'nft-demo-01',
  ad: 'ad-demo-01',
  adStory: 'ad-demo-04',
  workProject: null,
  adminEmail: 'demo-admin@kandengue.test',
  adminPassword: ADMIN_PASSWORD
})
writeFileSync(path.join(here, 'ids.json'), JSON.stringify(ids, null, 2) + '\n')
console.log(`seed done: ${written} documents, ${ADMIN_NAMES.length} auth users. ids -> scripts/ui-screens/ids.json`)
void normalizeSearchName
process.exit(0)
