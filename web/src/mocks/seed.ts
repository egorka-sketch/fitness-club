import type { BookingStatus, ClassType, Tariff } from '@/api/types'
import {
  addDaysKey,
  addMinutes,
  clubDateTime,
  dateKeyOf,
  diffDays,
  toClubISO,
  weekStartKey,
} from '@/lib/dates'
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from './demo'
import type { Database, DbBooking, DbMembership, DbSession, DbTrainerProfile, DbUser } from './db'

/*
 * Демо-данные для моков (docs/frontend-plan.md, раздел 9).
 *
 * Расписание строится относительно сегодняшнего дня: от прошлой недели до конца
 * недели через одну. Случайности «прибиты» к постоянному числу (SEED), поэтому
 * люди и абонементы каждый раз получаются одни и те же.
 */

const SEED = 20261113
const CLIENTS_COUNT = 40

// ---------- Генератор псевдослучайных чисел ----------
// Math.random() каждый раз даёт разное. Нам нужна повторяемость, поэтому берём маленький
// генератор mulberry32: при одном и том же seed он выдаёт одну и ту же последовательность.

function createRandom(seed: number) {
  let state = seed
  const next = (): number => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return {
    /** целое от min до max включительно */
    int: (min: number, max: number) => min + Math.floor(next() * (max - min + 1)),
    /** true с вероятностью probability */
    chance: (probability: number) => next() < probability,
    pick: <T>(list: readonly T[]): T => list[Math.floor(next() * list.length)],
    /** перемешанная копия списка (алгоритм Фишера — Йетса) */
    shuffle: <T>(list: readonly T[]): T[] => {
      const copy = [...list]
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1))
        ;[copy[i], copy[j]] = [copy[j], copy[i]]
      }
      return copy
    },
  }
}

// ---------- Справочники ----------

// id видов занятий
const FT = 1
const BOX = 2
const CYCLE = 3
const PILATES = 4
const YOGA = 5
const STRETCH = 6

const CLASS_TYPES: ClassType[] = [
  {
    id: FT,
    name: 'Функциональный тренинг',
    description: 'Круговая тренировка на всё тело с собственным весом и свободными весами.',
    duration_min: 60,
    intensity: 'high',
    color: 'lime',
  },
  {
    id: BOX,
    name: 'Бокс',
    description: 'Техника ударов, работа на мешках и в парах. Перчатки и бинты выдаём в зале.',
    duration_min: 60,
    intensity: 'high',
    color: 'orange',
  },
  {
    id: CYCLE,
    name: 'Сайкл',
    description:
      'Интервальная велотренировка под музыку: держит пульс высоко и тренирует выносливость.',
    duration_min: 45,
    intensity: 'high',
    color: 'amber',
  },
  {
    id: PILATES,
    name: 'Пилатес',
    description:
      'Плавные упражнения на мышцы кора и осанку. Подходит после перерыва в тренировках.',
    duration_min: 55,
    intensity: 'medium',
    color: 'pink',
  },
  {
    id: YOGA,
    name: 'Йога',
    description: 'Хатха-йога в спокойном темпе: дыхание, баланс и гибкость.',
    duration_min: 75,
    intensity: 'low',
    color: 'violet',
  },
  {
    id: STRETCH,
    name: 'Стретчинг',
    description: 'Растяжка всех групп мышц. Снимает зажимы после силовых и сидячей работы.',
    duration_min: 50,
    intensity: 'low',
    color: 'cyan',
  },
]

/** В каком зале и на сколько человек проходит каждый вид занятий */
const ROOM_OF: Record<number, { room: string; capacity: number }> = {
  [FT]: { room: 'Зал 1', capacity: 18 },
  [BOX]: { room: 'Зал 1', capacity: 12 },
  [CYCLE]: { room: 'Зал 2', capacity: 15 },
  [PILATES]: { room: 'Студия', capacity: 12 },
  [YOGA]: { room: 'Студия', capacity: 14 },
  [STRETCH]: { room: 'Студия', capacity: 10 },
}

const TARIFF_TRIAL = 1
const TARIFF_START = 2
const TARIFF_STANDARD = 3
const TARIFF_UNLIMITED = 4

const TARIFFS: Tariff[] = [
  {
    id: TARIFF_TRIAL,
    name: 'Пробный',
    description: 'Одно занятие, чтобы познакомиться с клубом',
    duration_days: 7,
    visits_limit: 1,
    price: 500,
    is_active: true,
  },
  {
    id: TARIFF_START,
    name: 'Старт',
    description: '8 групповых занятий в течение месяца',
    duration_days: 30,
    visits_limit: 8,
    price: 2900,
    is_active: true,
  },
  {
    id: TARIFF_STANDARD,
    name: 'Стандарт',
    description: '12 групповых занятий в течение месяца',
    duration_days: 30,
    visits_limit: 12,
    price: 3500,
    is_active: true,
  },
  {
    id: TARIFF_UNLIMITED,
    name: 'Безлимит',
    description: 'Любые групповые занятия без ограничений',
    duration_days: 30,
    visits_limit: null,
    price: 5900,
    is_active: true,
  },
  {
    id: 5,
    name: 'Утренний',
    description: '8 занятий до 12:00. Тариф закрыт для продажи',
    duration_days: 30,
    visits_limit: 8,
    price: 2400,
    is_active: false,
  },
]

// ---------- Сотрудники и демо-клиент ----------

const ADMIN_ID = 1
const PETR = 2 // trainer@impulse.ru
const MARINA = 3
const RUSLAN = 4
const KATYA = 5
const DMITRY = 6
const IVAN_ID = 7 // client@impulse.ru

interface StaffSeed {
  id: number
  name: string
  email: string
  phone: string
  birth_day: string
  specialization: string
  bio: string
  experience_years: number
}

const TRAINERS: StaffSeed[] = [
  {
    id: PETR,
    name: 'Тренеров Пётр',
    email: 'trainer@impulse.ru',
    phone: '+79272010203',
    birth_day: '1991-06-24',
    specialization: 'Функциональный тренинг, бокс',
    bio: 'Кандидат в мастера спорта по боксу. Ставлю технику и слежу, чтобы нагрузка росла постепенно.',
    experience_years: 8,
  },
  {
    id: MARINA,
    name: 'Соколова Марина',
    email: 'sokolova@impulse.ru',
    phone: '+79171112233',
    birth_day: '1993-02-08',
    specialization: 'Йога, стретчинг',
    bio: 'Преподаю хатха-йогу и мягкую растяжку. Много внимания уделяю дыханию и безопасной технике.',
    experience_years: 6,
  },
  {
    id: RUSLAN,
    name: 'Ахметов Руслан',
    email: 'akhmetov@impulse.ru',
    phone: '+79371234455',
    birth_day: '1995-09-17',
    specialization: 'Сайкл, функциональный тренинг',
    bio: 'В прошлом велогонщик. Собираю интервальные программы для выносливости и сильных ног.',
    experience_years: 5,
  },
  {
    id: KATYA,
    name: 'Белова Екатерина',
    email: 'belova@impulse.ru',
    phone: '+79277654321',
    birth_day: '1989-12-01',
    specialization: 'Пилатес, стретчинг',
    bio: 'Сертифицированный инструктор пилатеса. Помогаю вернуть осанку и укрепить спину.',
    experience_years: 9,
  },
  {
    id: DMITRY,
    name: 'Громов Дмитрий',
    email: 'gromov@impulse.ru',
    phone: '+79879998877',
    birth_day: '1986-04-30',
    specialization: 'Бокс, сайкл',
    bio: 'Мастер спорта по боксу, раньше вёл детскую секцию. Объясняю просто и по шагам.',
    experience_years: 11,
  },
]

// ---------- Недельная сетка занятий ----------
// Для каждого дня недели: [время начала, вид занятий, тренер].
// Каждый день в 07:00, 09:00, 12:00, 18:00, 19:30 и 21:00; в будни в 19:30 идут два занятия
// в разных залах. Сетка составлена так, чтобы тренеры и залы не пересекались.

type Slot = [time: string, classTypeId: number, trainerId: number]

const WEEK_TEMPLATE: Slot[][] = [
  // понедельник
  [
    ['07:00', CYCLE, RUSLAN],
    ['09:00', PILATES, KATYA],
    ['12:00', FT, PETR],
    ['18:00', YOGA, MARINA],
    ['19:30', FT, PETR],
    ['19:30', STRETCH, KATYA],
    ['21:00', BOX, DMITRY],
  ],
  // вторник
  [
    ['07:00', FT, RUSLAN],
    ['09:00', YOGA, MARINA],
    ['12:00', CYCLE, DMITRY],
    ['18:00', BOX, PETR],
    ['19:30', CYCLE, RUSLAN],
    ['19:30', PILATES, KATYA],
    ['21:00', STRETCH, MARINA],
  ],
  // среда
  [
    ['07:00', CYCLE, DMITRY],
    ['09:00', STRETCH, KATYA],
    ['12:00', BOX, PETR],
    ['18:00', PILATES, KATYA],
    ['19:30', FT, PETR],
    ['19:30', YOGA, MARINA],
    ['21:00', CYCLE, RUSLAN],
  ],
  // четверг
  [
    ['07:00', FT, PETR],
    ['09:00', PILATES, KATYA],
    ['12:00', YOGA, MARINA],
    ['18:00', CYCLE, RUSLAN],
    ['19:30', BOX, DMITRY],
    ['19:30', STRETCH, MARINA],
    ['21:00', FT, RUSLAN],
  ],
  // пятница
  [
    ['07:00', CYCLE, RUSLAN],
    ['09:00', YOGA, MARINA],
    ['12:00', FT, RUSLAN],
    ['18:00', BOX, DMITRY],
    ['19:30', FT, PETR],
    ['19:30', PILATES, KATYA],
    ['21:00', STRETCH, KATYA],
  ],
  // суббота
  [
    ['07:00', YOGA, MARINA],
    ['09:00', FT, PETR],
    ['12:00', BOX, DMITRY],
    ['18:00', STRETCH, KATYA],
    ['19:30', CYCLE, DMITRY],
    ['21:00', PILATES, KATYA],
  ],
  // воскресенье
  [
    ['07:00', STRETCH, MARINA],
    ['09:00', CYCLE, RUSLAN],
    ['12:00', PILATES, KATYA],
    ['18:00', FT, RUSLAN],
    ['19:30', YOGA, MARINA],
    ['21:00', BOX, PETR],
  ],
]

/** Какая доля мест обычно занята в это время: вечером людей больше, чем днём */
const FILL_BY_TIME: Record<string, [min: number, max: number]> = {
  '07:00': [0.2, 0.5],
  '09:00': [0.2, 0.55],
  '12:00': [0.15, 0.45],
  '18:00': [0.6, 1],
  '19:30': [0.65, 1],
  '21:00': [0.3, 0.7],
}

// ---------- Имена клиентов ----------

// prettier-ignore
const SURNAMES = [
  'Смирнов', 'Кузнецов', 'Попов', 'Васильев', 'Соколов', 'Михайлов', 'Новиков', 'Фёдоров',
  'Морозов', 'Волков', 'Алексеев', 'Лебедев', 'Семёнов', 'Егоров', 'Павлов', 'Козлов',
  'Степанов', 'Николаев', 'Орлов', 'Андреев', 'Макаров', 'Никитин', 'Захаров', 'Зайцев',
  'Соловьёв', 'Борисов', 'Яковлев', 'Григорьев', 'Романов', 'Воробьёв',
]
// prettier-ignore
const MALE_NAMES = [
  'Александр', 'Дмитрий', 'Максим', 'Сергей', 'Андрей', 'Алексей', 'Артём', 'Илья',
  'Кирилл', 'Михаил', 'Никита', 'Матвей', 'Роман', 'Егор', 'Денис', 'Тимофей',
]
// prettier-ignore
const FEMALE_NAMES = [
  'Анна', 'Мария', 'Елена', 'Дарья', 'Алина', 'Ирина', 'Арина', 'Полина',
  'Ольга', 'Юлия', 'Татьяна', 'Наталья', 'Виктория', 'Елизавета', 'Ксения', 'Вероника',
]
// prettier-ignore
const PATRONYMIC_ROOTS = [
  'Александров', 'Дмитриев', 'Сергеев', 'Андреев', 'Алексеев',
  'Михайлов', 'Иванов', 'Николаев', 'Владимиров', 'Олегов',
]
const PHONE_CODES = ['917', '927', '937', '987', '996']
const MAIL_DOMAINS = ['mail.ru', 'yandex.ru', 'gmail.com']

// prettier-ignore
const TRANSLIT: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y',
  к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f',
  х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
}

/** «Соловьёва» → «soloveva» — для правдоподобных email */
function translit(word: string): string {
  return [...word.toLowerCase()].map((letter) => TRANSLIT[letter] ?? letter).join('')
}

// ---------- Сборка базы ----------

export function createSeed(now: Date = new Date()): Database {
  const random = createRandom(SEED)
  const today = dateKeyOf(now)
  const monday = weekStartKey(today)
  const nowMs = now.getTime()

  /** момент времени: N дней назад в указанное время */
  const daysAgoAt = (days: number, time: string) => clubDateTime(addDaysKey(today, -days), time)

  // --- Пользователи ---

  const users: DbUser[] = [
    {
      id: ADMIN_ID,
      name: 'Админова Анна Викторовна',
      email: DEMO_ACCOUNTS.admin,
      phone: '+79270000001',
      birth_day: '1988-04-12',
      role: 'admin',
      created_at: daysAgoAt(400, '10:00'),
      password: DEMO_PASSWORD,
    },
    ...TRAINERS.map((t, i): DbUser => ({
      id: t.id,
      name: t.name,
      email: t.email,
      phone: t.phone,
      birth_day: t.birth_day,
      role: 'trainer',
      created_at: daysAgoAt(380 - i * 30, '11:00'),
      password: DEMO_PASSWORD,
    })),
    {
      id: IVAN_ID,
      name: 'Клиентов Иван Сергеевич',
      email: DEMO_ACCOUNTS.client,
      phone: '+79171234567',
      birth_day: '2001-03-15',
      role: 'client',
      created_at: daysAgoAt(60, '18:40'),
      password: DEMO_PASSWORD,
    },
  ]

  const trainer_profiles: DbTrainerProfile[] = TRAINERS.map((t) => ({
    user_id: t.id,
    specialization: t.specialization,
    bio: t.bio,
    experience_years: t.experience_years,
    photo_url: null,
  }))

  const currentYear = Number(today.slice(0, 4))
  const usedNames = new Set<string>()
  const clientIds: number[] = []

  for (let i = 0; i < CLIENTS_COUNT; i++) {
    const female = random.chance(0.55)
    let surname: string
    let name: string
    // Подбираем сочетание фамилии и имени, которого ещё не было
    do {
      surname = random.pick(SURNAMES)
      name = random.pick(female ? FEMALE_NAMES : MALE_NAMES)
    } while (usedNames.has(surname + name))
    usedNames.add(surname + name)

    const root = random.pick(PATRONYMIC_ROOTS)
    const fullName = female ? `${surname}а ${name} ${root}на` : `${surname} ${name} ${root}ич`
    const id = IVAN_ID + 1 + i
    const age = random.int(16, 62)
    const two = (n: number) => String(n).padStart(2, '0')

    users.push({
      id,
      name: fullName,
      email: `${translit(surname)}${female ? 'a' : ''}.${translit(name)}@${random.pick(MAIL_DOMAINS)}`,
      // у части клиентов телефон не указан: в API это поле может быть null
      phone: random.chance(0.12)
        ? null
        : `+7${random.pick(PHONE_CODES)}${String(random.int(0, 9_999_999)).padStart(7, '0')}`,
      birth_day: `${currentYear - age}-${two(random.int(1, 12))}-${two(random.int(1, 28))}`,
      role: 'client',
      created_at: daysAgoAt(
        random.int(3, 240),
        `${two(random.int(9, 21))}:${two(random.int(0, 59))}`,
      ),
      password: DEMO_PASSWORD,
    })
    clientIds.push(id)
  }

  // --- Абонементы ---

  const memberships: DbMembership[] = []

  /** startOffset — на сколько дней раньше (минус) или позже (плюс) сегодня начинается абонемент */
  function addMembership(userId: number, tariffId: number, startOffset: number): DbMembership {
    const tariff = TARIFFS.find((t) => t.id === tariffId)!
    const start = addDaysKey(today, startOffset)
    const membership: DbMembership = {
      id: memberships.length + 1,
      user_id: userId,
      tariff_id: tariffId,
      start_date: start,
      // правило 6: end_date = start_date + duration_days - 1
      end_date: addDaysKey(start, tariff.duration_days - 1),
      visits_left: tariff.visits_limit,
      price: tariff.price,
      // будущие абонементы оформлены вчера, остальные — в день начала
      created_at: clubDateTime(startOffset > 0 ? addDaysKey(today, -1) : start, '12:30'),
    }
    memberships.push(membership)
    return membership
  }

  // Иван: прошлый «Старт» уже истёк, текущий «Стандарт» начался 3 дня назад
  addMembership(IVAN_ID, TARIFF_START, -45)
  addMembership(IVAN_ID, TARIFF_STANDARD, -3)

  const usedUpClients: number[] = []
  clientIds.forEach((userId, i) => {
    if (i < 28) {
      // Действующие. Большинство — безлимит: именно эти люди заполняют расписание
      const tariffId = i % 7 === 6 ? random.pick([TARIFF_START, TARIFF_STANDARD]) : TARIFF_UNLIMITED
      const startOffset = -random.int(1, 19)
      // Трое из четырёх — постоянные клиенты: прошлый 30-дневный абонемент закончился
      // накануне начала текущего. Поэтому и на прошлой неделе в залах были люди.
      if (i % 4 !== 0) addMembership(userId, tariffId, startOffset - 30)
      addMembership(userId, tariffId, startOffset)
    } else if (i < 32) {
      // Исчерпанные: срок ещё идёт, а посещения закончились
      addMembership(userId, random.pick([TARIFF_START, TARIFF_STANDARD]), -random.int(12, 22))
      usedUpClients.push(userId)
    } else if (i < 37) {
      // Истёкшие
      addMembership(userId, random.pick([TARIFF_START, TARIFF_STANDARD]), -random.int(32, 44))
    } else if (i < 39) {
      // Будущие: оформлены заранее, начнут действовать через несколько дней
      addMembership(userId, random.pick([TARIFF_STANDARD, TARIFF_UNLIMITED]), random.int(2, 5))
    }
    // последний клиент — совсем без абонемента
  })

  const membershipOn = (userId: number, date: string) =>
    memberships.find((m) => m.user_id === userId && m.start_date <= date && date <= m.end_date)

  // --- Занятия: от понедельника прошлой недели до воскресенья недели через одну ---

  const sessions: DbSession[] = []
  for (let offset = -7; offset <= 20; offset++) {
    const date = addDaysKey(monday, offset)
    const weekday = (offset + 7) % 7 // 0 — понедельник
    for (const [time, classTypeId, trainerId] of WEEK_TEMPLATE[weekday]) {
      const { room, capacity } = ROOM_OF[classTypeId]
      sessions.push({
        id: sessions.length + 1,
        class_type_id: classTypeId,
        trainer_id: trainerId,
        starts_at: clubDateTime(date, time),
        room,
        // вечерний функциональный тренинг — самое популярное занятие, зал открывают целиком
        capacity: classTypeId === FT && time === '19:30' ? 20 : capacity,
        status: 'scheduled',
      })
    }
  }

  const durationOf = (s: DbSession) =>
    CLASS_TYPES.find((c) => c.id === s.class_type_id)!.duration_min
  const startMs = (s: DbSession) => new Date(s.starts_at).getTime()
  const endMs = (s: DbSession) => startMs(s) + durationOf(s) * 60_000
  const timeOf = (s: DbSession) => s.starts_at.slice(11, 16)

  /** Первое занятие, которое подходит под условие и начнётся не раньше чем через 3 часа */
  const nextSession = (match: (s: DbSession) => boolean, after = nowMs + 3 * 3_600_000) =>
    sessions.find((s) => startMs(s) > after && match(s))

  // Особые занятия, чтобы в демо были видны все состояния карточки:
  const fullSession = nextSession((s) => s.class_type_id === BOX) // мест нет
  const almostFullSession = nextSession((s) => s.class_type_id === CYCLE) // осталось 2 места
  // одно отменённое — послезавтра в полдень
  const cancelledSession = sessions.find(
    (s) => s.starts_at === clubDateTime(addDaysKey(today, 2), '12:00'),
  )
  if (cancelledSession) cancelledSession.status = 'cancelled'

  // --- Записи ---

  const bookings: DbBooking[] = []
  /** кто на какие занятия записан в этот день — чтобы человек не оказался в двух залах сразу */
  const busy = new Map<number, DbSession[]>()

  function isFree(userId: number, session: DbSession): boolean {
    return (busy.get(userId) ?? []).every(
      (other) => endMs(other) <= startMs(session) || endMs(session) <= startMs(other),
    )
  }

  /** Статус записи зависит от того, прошло ли занятие */
  function statusFor(session: DbSession): BookingStatus {
    if (endMs(session) > nowMs) return 'booked' // будущее или идёт прямо сейчас
    return 'booked'
  }

  function addBooking(userId: number, session: DbSession, status: BookingStatus): boolean {
    const membership = membershipOn(userId, dateKeyOf(session.starts_at))
    if (!membership || !isFree(userId, session)) return false

    const takesVisit = status !== 'cancelled'
    if (takesVisit && membership.visits_left !== null) {
      if (membership.visits_left <= 0) return false
      membership.visits_left -= 1 // правило 1: посещение списывается сразу при записи
    }

    // Записались за несколько часов или дней до занятия, но не «в будущем»
    const createdMs = Math.min(startMs(session), nowMs) - random.int(2 * 60, 72 * 60) * 60_000
    const created_at = toClubISO(new Date(createdMs))
    bookings.push({
      id: bookings.length + 1,
      session_id: session.id,
      user_id: userId,
      membership_id: membership.id,
      status,
      created_at,
      cancelled_at: takesVisit ? null : addMinutes(created_at, random.int(10, 110)),
    })
    if (takesVisit) busy.set(userId, [...(busy.get(userId) ?? []), session])
    return true
  }

  // Иван: одно посещённое занятие и две предстоящие записи → в абонементе 9 посещений из 12
  const ivanStart = memberships.find(
    (m) => m.user_id === IVAN_ID && m.tariff_id === TARIFF_STANDARD,
  )!
  const ivanPast = [...sessions]
    .reverse()
    .find(
      (s) =>
        endMs(s) < nowMs &&
        dateKeyOf(s.starts_at) >= ivanStart.start_date &&
        s !== cancelledSession,
    )
  const ivanNext = nextSession((s) => s.class_type_id === FT && s.trainer_id === PETR)
  const ivanLater = nextSession(
    (s) => s.class_type_id === YOGA && s !== cancelledSession,
    ivanNext ? endMs(ivanNext) : undefined,
  )
  if (ivanPast) addBooking(IVAN_ID, ivanPast, 'booked')
  if (ivanNext) addBooking(IVAN_ID, ivanNext, 'booked')
  if (ivanLater) addBooking(IVAN_ID, ivanLater, 'booked')

  // Остальные клиенты. Идём по дням: на каждый день у человека есть «запас сил» —
  // на сколько занятий он готов прийти. Чем дальше день в будущем, тем меньше записей:
  // люди записываются за день-два, а не за две недели.
  const dates = [...new Set(sessions.map((s) => dateKeyOf(s.starts_at)))]
  for (const date of dates) {
    const daysAhead = diffDays(today, date)
    const interest =
      daysAhead <= 1
        ? 1
        : daysAhead === 2
          ? 0.7
          : daysAhead <= 4
            ? 0.45
            : daysAhead <= 7
              ? 0.25
              : 0.08

    const energy = new Map<number, number>()
    for (const userId of clientIds) {
      const membership = membershipOn(userId, date)
      if (!membership) continue
      if (membership.visits_left === null) {
        // безлимит: ходят почти каждый день, часто на два-три занятия
        if (random.chance(0.9 * interest)) energy.set(userId, random.pick([1, 2, 2, 2, 3, 3]))
      } else if (random.chance(0.4 * interest)) {
        energy.set(userId, 1)
      }
    }

    const daySessions = sessions.filter((s) => dateKeyOf(s.starts_at) === date)

    // План на день: сколько человек хотим видеть на каждом занятии и в каком порядке
    // предлагать его клиентам
    const plan = daySessions
      .filter((session) => session !== cancelledSession)
      .map((session) => {
        const [minFill, maxFill] = FILL_BY_TIME[timeOf(session)]
        const target =
          session === fullSession
            ? session.capacity
            : session === almostFullSession
              ? session.capacity - 2
              : Math.round((session.capacity * random.int(minFill * 100, maxFill * 100)) / 100)
        return {
          session,
          target,
          // уже записанные (Иван) тоже занимают места
          taken: bookings.filter((b) => b.session_id === session.id && b.status !== 'cancelled')
            .length,
          queue: random.shuffle(clientIds),
          // на особые занятия записываем и тех, у кого «сил» на сегодня уже нет
          special: session === fullSession || session === almostFullSession,
        }
      })

    // Раздаём места по одному. Каждый раз записываем человека на то занятие, которое
    // сейчас дальше всех от своего плана. Если желающих меньше, чем мест в плане, нехватка
    // делится между занятиями пропорционально: вечерние всё равно полнее утренних,
    // но и совсем пустых занятий не остаётся.
    for (;;) {
      const open = plan.filter((item) => item.taken < item.target && item.queue.length > 0)
      if (open.length === 0) break
      const item = open.reduce((a, b) => (a.taken / a.target <= b.taken / b.target ? a : b))

      // берём из очереди этого занятия первого, кого получилось записать
      while (item.queue.length > 0) {
        const userId = item.queue.shift()!
        const left = energy.get(userId) ?? 0
        if (!item.special && left <= 0) continue
        if (addBooking(userId, item.session, statusFor(item.session))) {
          item.taken++
          energy.set(userId, left - 1)
          break
        }
      }
    }

    for (const session of daySessions) {
      if (session === cancelledSession) {
        // на отменённом занятии остались только отменённые записи
        for (const userId of random.shuffle(clientIds).slice(0, 4)) {
          addBooking(userId, session, 'cancelled')
        }
      } else if (random.chance(0.15)) {
        // изредка кто-то записывается и потом отменяет
        addBooking(random.pick(clientIds), session, 'cancelled')
      }
    }
  }

  // У «исчерпанных» клиентов посещения закончились (часть потрачена ещё до прошлой недели)
  for (const membership of memberships) {
    if (usedUpClients.includes(membership.user_id)) membership.visits_left = 0
  }

  // Для демонстрации отметки посещений: на последнем прошедшем занятии Петра
  // трое записавшихся остаются неотмеченными
  const petrLast = [...sessions]
    .reverse()
    .find(
      (s) =>
        s.trainer_id === PETR &&
        endMs(s) < nowMs &&
        bookings.filter((b) => b.session_id === s.id && b.status !== 'cancelled').length >= 4,
    )
  if (petrLast) {
    bookings
      .filter(
        (b) => b.session_id === petrLast.id && b.status !== 'cancelled' && b.user_id !== IVAN_ID,
      )
      .slice(0, 3)
      .forEach((b) => (b.status = 'booked'))
  }

  return {
    seeded_week: monday,
    users,
    trainer_profiles,
    class_types: CLASS_TYPES.map((c) => ({ ...c })),
    tariffs: TARIFFS.map((t) => ({ ...t })),
    memberships,
    sessions,
    bookings,
  }
}
