import type { Db } from "./db";
import { TRACKS } from "./content/tracks";
import { MUHAWIR_UNITS } from "./content/units-muhawir";
import { FASEEH_UNITS } from "./content/units-faseeh";
import { BALIGH_UNITS } from "./content/units-baligh";
import { SEED_PROGRAMS, SEED_RESOURCES, SEED_TASKS } from "./content/catalog";
import { KB } from "./content/kb";
import { DEFAULT_WEIGHTS } from "./scoring";

export const SEED_UNITS = [...MUHAWIR_UNITS, ...FASEEH_UNITS, ...BALIGH_UNITS];

/**
 * بذر المحتوى التأسيسي. آمن للتكرار: لا يستبدل ما عدّله المدير أو المحكّم في الوحدات والموارد.
 * لا يُنشئ مستخدمين أو نتائج أو أنشطة وهمية.
 */
export async function seed(db: Db) {
  for (const t of TRACKS) {
    await db.query(
      `insert into tracks(id,name,subtitle,description,status,sort) values ($1,$2,$3,$4,$5,$6)
       on conflict (id) do nothing`,
      [t.id, t.name, t.subtitle, t.description, t.status, t.sort],
    );
  }
  for (const u of SEED_UNITS) {
    await db.query(
      `insert into units(id,track_id,sort,title,objective,minutes,content,status) values ($1,$2,$3,$4,$5,$6,$7,'pilot')
       on conflict (id) do nothing`,
      [u.id, u.track, u.sort, u.title, u.objective, u.minutes, JSON.stringify(u.content)],
    );
  }
  for (const p of SEED_PROGRAMS) {
    await db.query(
      `insert into programs(id,name,summary,practice,output,phase,sort) values ($1,$2,$3,$4,$5,$6,$7) on conflict (id) do nothing`,
      [p.id, p.name, p.summary, p.practice, p.output, p.phase, p.sort],
    );
  }
  for (const t of SEED_TASKS) {
    await db.query(
      `insert into field_tasks(id,week,program_id,title,description,evidence,criteria) values ($1,$2,$3,$4,$5,$6,$7) on conflict (id) do nothing`,
      [t.id, t.week, t.program_id, t.title, t.description, t.evidence, t.criteria],
    );
  }
  for (const k of KB) {
    await db.query(
      `insert into kb_entries(id,title,topic,body,example,source,status) values ($1,$2,$3,$4,$5,'فريق محتوى مُبين — مدخل تجريبي','pilot') on conflict (id) do nothing`,
      [k.id, k.title, k.topic, k.body, k.example],
    );
  }
  const [{ n }] = await db.query<{ n: number }>(`select count(*)::int as n from resources`);
  if (n === 0) {
    for (const r of SEED_RESOURCES) {
      await db.query(
        `insert into resources(name,owner,url,category,content_type,skills,level,audience,purpose,description)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [r.name, r.owner, r.url, r.category, r.content_type, r.skills, r.level, r.audience, r.purpose, r.description],
      );
    }
  }
  await db.query(`insert into settings(key,value) values ('index_weights',$1) on conflict (key) do nothing`, [JSON.stringify(DEFAULT_WEIGHTS)]);
  await db.query(`insert into settings(key,value) values ('mastery_threshold',$1) on conflict (key) do nothing`, [JSON.stringify(80)]);
}
