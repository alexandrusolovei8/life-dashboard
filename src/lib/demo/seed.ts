/**
 * Sample data for the demo: an international student in Shanghai who spends
 * in CNY, EUR, USD and HKD. Everything is dated relative to `today` and
 * fully deterministic, so the same day always shows the same data.
 */
import { FALLBACK_EUR_RATES, roundMoney } from "../currency";
import { addDays, startOfWeek, type ISODay } from "../dates";
import type { Budgets } from "../budgets";
import type { ApiToken, CalendarEvent, Expense, Goal, Habit, HabitLog, Milestone, Profile, Task } from "../supabase/database.types";
import { DEMO_TIMEZONE, DEMO_USER_ID } from "./constants";

export type DemoData = {
  profiles: (Profile & { budgets: Budgets | null })[];
  tasks: Task[];
  expenses: Expense[];
  habits: Habit[];
  habit_logs: HabitLog[];
  goals: Goal[];
  milestones: Milestone[];
  events: CalendarEvent[];
  api_tokens: ApiToken[];
};

type Locale = "es" | "en";

/** A stable pseudo-random number in [0, 1) for a piece of text. */
function noise(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  h ^= h >>> 15;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

const at = (day: ISODay, time = "09:00") => `${day}T${time}:00.000Z`;
const EXPENSE_DAYS = 200;

export function demoData(today: ISODay, locale: Locale): DemoData {
  const t = (en: string, es: string) => (locale === "es" ? es : en);
  const ago = (n: number) => addDays(today, -n);
  const user_id = DEMO_USER_ID;

  // ---- Expenses -----------------------------------------------------------
  const expenses: Expense[] = [];
  const spend = (
    daysAgo: number,
    slug: string,
    description: string,
    category: string,
    amount: number,
    currency = "CNY",
    source: string | null = null,
  ) => {
    const spent_on = ago(daysAgo);
    const rate = 1 / FALLBACK_EUR_RATES[currency];
    expenses.push({
      id: `demo-exp-${spent_on}-${slug}`,
      user_id,
      description,
      category,
      amount: roundMoney(amount),
      currency,
      base_currency: "EUR",
      rate_to_base: rate,
      amount_base: roundMoney(amount * rate),
      spent_on,
      source,
      external_id: null,
      created_at: at(spent_on, "12:00"),
    });
  };

  for (let i = EXPENSE_DAYS; i >= 0; i--) {
    const day = ago(i);
    const dom = Number(day.slice(8));
    const month = Number(day.slice(5, 7));
    const weekday = new Date(`${day}T00:00:00Z`).getUTCDay(); // 0 = Sunday
    const r = (salt: string) => noise(`${day}:${salt}`);

    if (r("lunch") > 0.18) spend(i, "lunch", t("Canteen lunch", "Comida en el comedor"), "food", 13 + r("lunch$") * 14, "CNY", "alipay");
    if (i === 0 || r("coffee") > 0.62) spend(i, "coffee", t("Luckin coffee", "Café en Luckin"), "food", 9.9 + Math.round(r("coffee$") * 8), "CNY", "wechat");
    if (weekday !== 0 && weekday !== 6 && r("metro") > 0.45) spend(i, "metro", t("Shanghai Metro", "Metro de Shanghái"), "transport", 3 + Math.round(r("metro$") * 4), "CNY", "alipay");
    if ((weekday === 5 || weekday === 6) && r("dinner") > 0.55) {
      const places = [t("Hotpot with friends", "Hot pot con amigos"), t("Lanzhou noodles", "Fideos de Lanzhou"), t("Dumplings near campus", "Dumplings junto al campus"), t("Sichuan dinner", "Cena sichuanesa")];
      spend(i, "dinner", places[Math.floor(r("place") * places.length)], "food", 38 + r("dinner$") * 110, "CNY", "wechat");
    }
    if (weekday === 0) spend(i, "groceries", t("Groceries at Hema", "Compra en Hema"), "food", 35 + r("groceries$") * 60, "CNY", "alipay");
    if (dom === 1) {
      spend(i, "rent", t("Dorm rent", "Alquiler de la residencia"), "housing", 2200);
      spend(i, "phone", t("Phone plan", "Tarifa del móvil"), "housing", 59, "CNY", "alipay");
    }
    if (dom === 5) spend(i, "vpn", "VPN", "other", 6.99, "USD");
    if (dom === 8) spend(i, "music", "Spotify", "leisure", 5.99, "EUR");
    if (dom === 12) spend(i, "cloud", "iCloud+", "other", 2.99, "USD");
    if (dom === 15 && month % 2 === 0) spend(i, "books", t("Chinese textbooks", "Libros de chino"), "education", 86, "CNY", "wechat");
    if (dom === 20) spend(i, "insurance", t("Health insurance", "Seguro médico"), "health", 32, "EUR");
    if (weekday === 6 && r("fun") > 0.7) spend(i, "fun", r("fun2") > 0.5 ? t("KTV night", "Noche de KTV") : t("Cinema", "Cine"), "leisure", 45 + r("fun$") * 70, "CNY", "wechat");
    if (weekday === 3 && r("didi") > 0.7) spend(i, "didi", "DiDi", "transport", 18 + r("didi$") * 30, "CNY", "alipay");
  }

  // One-off moments: a Hong Kong weekend, the flight home, presents
  spend(48, "hk-train", t("Train to Hong Kong", "Tren a Hong Kong"), "travel", 468, "CNY", "alipay");
  spend(47, "hk-hostel", t("Hostel in Kowloon", "Hostal en Kowloon"), "travel", 520, "HKD");
  spend(47, "hk-dimsum", t("Dim sum in Central", "Dim sum en Central"), "food", 148, "HKD");
  spend(46, "hk-ferry", "Star Ferry & MTR", "transport", 64, "HKD");
  spend(33, "jacket", t("Winter jacket", "Abrigo de invierno"), "shopping", 399, "CNY", "alipay");
  spend(25, "pharmacy", t("Pharmacy", "Farmacia"), "health", 46);
  spend(12, "flight", t("Flight home, PVG → MAD", "Vuelo a casa, PVG → MAD"), "travel", 612, "EUR");
  spend(6, "exam-fee", t("HSK 4 exam fee", "Tasas del examen HSK 4"), "education", 450, "CNY", "wechat");
  spend(3, "gifts", t("Presents for the family", "Regalos para la familia"), "shopping", 268, "CNY", "alipay");
  spend(1, "usd-book", t("E-book on algorithms", "E-book de algoritmos"), "education", 24, "USD");

  // ---- Habits -------------------------------------------------------------
  const created = at(ago(365));
  const habit = (n: number, name: string, weekly_target: number, archived = false): Habit => ({
    id: `demo-habit-${n}`,
    user_id,
    name,
    weekly_target,
    archived,
    created_at: at(ago(365), `0${n}:00`),
  });
  const habits = [
    habit(1, t("Study Chinese for 30 minutes", "Estudiar chino 30 minutos"), 7),
    habit(2, t("Read 20 pages", "Leer 20 páginas"), 7),
    habit(3, t("Run 5 km", "Correr 5 km"), 3),
    habit(4, t("Phone off by midnight", "Móvil apagado a medianoche"), 5),
    habit(5, "Duolingo", 7, true),
  ];

  const habit_logs: HabitLog[] = [];
  const log = (n: number, daysAgo: number) => habit_logs.push({ habit_id: `demo-habit-${n}`, user_id, day: ago(daysAgo) });
  const monday = startOfWeek(today);
  for (let i = 0; i <= 364; i++) {
    const day = ago(i);
    const r = (salt: string) => noise(`${day}:${salt}`);
    // Chinese: a 23-day streak waiting for today's stamp, and a 142-day best run
    const chinese = i === 0 ? false : i <= 23 ? true : i === 24 || i === 39 || i === 182 ? false : i >= 40 && i <= 181 ? true : r("zh") > 0.3;
    if (chinese) log(1, i);
    if (i <= 6 || (i > 7 && r("read") > 0.28)) log(2, i);
    if (i < 300 && r("run") > 0.6 && !(day >= monday && i === 0)) log(3, i);
    if (i < 150 && i > 0 && r("phone") > 0.35) log(4, i);
    if (i >= 190 && i <= 290 && r("duo") > 0.15) log(5, i);
  }

  // ---- Tasks ----------------------------------------------------------------
  const task = (n: number, title: string, due: number | null, priority = 2, doneDaysAgo?: number): Task => ({
    id: `demo-task-${n}`,
    user_id,
    title,
    due_date: due === null ? null : addDays(today, due),
    priority,
    done: doneDaysAgo !== undefined,
    completed_at: doneDaysAgo === undefined ? null : at(ago(doneDaysAgo), "15:00"),
    created_at: at(ago(10), `10:${String(n).padStart(2, "0")}`),
  });
  const tasks = [
    task(1, t("Hand in the visa extension documents", "Entregar los papeles de la prórroga del visado"), 0, 1),
    task(2, t("Send the thesis outline to my supervisor", "Enviar el esquema del TFM al tutor"), -1, 1),
    task(3, t("Top up the campus card", "Recargar la tarjeta del campus"), 0, 3),
    task(4, t("Revise the HSK 4 vocabulary list", "Repasar el vocabulario del HSK 4"), 1),
    task(5, t("Book the dorm for spring semester", "Reservar residencia para el segundo semestre"), 6),
    task(6, t("Video call with grandma", "Videollamada con la abuela"), null),
    task(7, t("Register for the Matrix Theory exam", "Inscribirme al examen de Matrix Theory"), -4, 2, 4),
    task(8, t("Pay the dorm deposit", "Pagar la fianza de la residencia"), -2, 2, 2),
    task(9, t("Print boarding pass copies", "Imprimir copias del billete"), null, 3, 1),
  ];

  // ---- Calendar -------------------------------------------------------------
  const event = (n: number, title: string, kind: string, inDays: number, start_time: string | null, notes: string | null = null): CalendarEvent => ({
    id: `demo-event-${n}`,
    user_id,
    title,
    kind,
    date: addDays(today, inDays),
    start_time,
    notes,
    created_at: created,
  });
  const events = [
    event(1, t("Study group at the library", "Grupo de estudio en la biblioteca"), "event", 2, "19:00:00"),
    event(2, t("Matrix Theory final", "Final de Matrix Theory"), "exam", 5, "09:00:00", t("Room 3-201. Bring the student card.", "Aula 3-201. Llevar el carné.")),
    event(3, t("New Year dinner with classmates", "Cena de Nochevieja con la clase"), "event", 7, "20:00:00"),
    event(4, t("Visa extension appointment", "Cita para la prórroga del visado"), "other", 9, "10:30:00", t("Passport, photo and JW202 form", "Pasaporte, foto y formulario JW202")),
    event(5, t("HSK 4 exam", "Examen HSK 4"), "exam", 16, "13:30:00"),
    event(6, t("Flight home, PVG → MAD", "Vuelo a casa, PVG → MAD"), "other", 21, "23:40:00"),
    event(7, t("Chinese speaking test", "Prueba oral de chino"), "exam", -6, "14:00:00"),
  ];

  // ---- Goals ----------------------------------------------------------------
  const goals: Goal[] = [
    { id: "demo-goal-1", user_id, title: t("Pass HSK 4", "Aprobar el HSK 4"), target_date: addDays(today, 16), created_at: created },
    { id: "demo-goal-2", user_id, title: t("Finish the thesis draft", "Terminar el borrador del TFM"), target_date: addDays(today, 120), created_at: created },
    { id: "demo-goal-3", user_id, title: t("Save for a summer trip through Yunnan", "Ahorrar para un verano en Yunnan"), target_date: addDays(today, 180), created_at: created },
  ];
  let m = 0;
  const milestone = (goal: number, title: string, done: boolean): Milestone => ({
    id: `demo-milestone-${++m}`,
    goal_id: `demo-goal-${goal}`,
    user_id,
    title,
    done,
    created_at: at(ago(90), `10:${String(m).padStart(2, "0")}`),
  });
  const milestones = [
    milestone(1, t("Learn the 1,200 words", "Aprender las 1.200 palabras"), true),
    milestone(1, t("Do five mock exams", "Hacer cinco simulacros"), true),
    milestone(1, t("Register and pay the fee", "Inscribirme y pagar las tasas"), true),
    milestone(1, t("Practise timed listening", "Practicar comprensión oral con tiempo"), false),
    milestone(2, t("Literature review", "Revisión bibliográfica"), true),
    milestone(2, t("Run the experiments", "Ejecutar los experimentos"), false),
    milestone(2, t("Write the results chapter", "Escribir el capítulo de resultados"), false),
    milestone(3, t("Set the budget", "Fijar el presupuesto"), true),
    milestone(3, t("Save €600", "Ahorrar 600 €"), false),
  ];

  return {
    profiles: [
      {
        id: user_id,
        base_currency: "EUR",
        timezone: DEMO_TIMEZONE,
        created_at: created,
        budgets: { currency: "EUR", limits: { food: 220, transport: 30, housing: 320, leisure: 40, shopping: 60, education: 80 } },
      },
    ],
    tasks,
    expenses,
    habits,
    habit_logs,
    goals,
    milestones,
    events,
    api_tokens: [],
  };
}
