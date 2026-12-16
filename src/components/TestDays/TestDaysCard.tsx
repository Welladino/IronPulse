/* Progress page: each test day compared with the first one. Styles: ./TestDays.css (card frame from Health.css). */
import { useState } from "react";
import { Trophy } from "lucide-react";
import type { UserProfile } from "../../types";
import { lengthUnit } from "../../lib/body";
import { AREA_LABEL, TESTS, TestArea, areaSummary, compare, formatResult, nextTestWeek, testScore } from "../../lib/testDay";
import { Select, Tag, Term } from "../ui";

const AREAS: TestArea[] = ["strength", "movement", "fitness", "body"];
const day = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" });

export function TestDaysCard({ profile }: { profile: UserProfile }) {
  const records = profile.testDays ?? [];
  const [compareId, setCompareId] = useState<string | null>(null);
  const next = nextTestWeek(profile);
  const u = profile.unit;
  const lu = lengthUnit(u);

  if (!records.length) {
    return (
      <section className="ip-hl" aria-labelledby="ip-td-t">
        <div className="ip-hl-h"><Trophy aria-hidden /><h2 id="ip-td-t">Test days</h2><span>No tests yet</span></div>
        <div className="ip-hl-empty">
          <p>A <Term id="test-day">test day</Term> checks your movement, strength and fitness at the start of each phase. Your first one is your baseline, and each later one is compared with it. Start it from the Workout page once your plan is built.</p>
        </div>
      </section>
    );
  }

  const latest = records[records.length - 1];
  const earlier = records.slice(0, -1);
  // Compare with the first test day unless another is chosen. Only two columns ever show, however many test days there are.
  const base = earlier.find((r) => r.id === compareId) ?? records[0];
  const compared = records.length > 1;
  const label = (r: typeof base) => `Week ${r.week} · ${new Date(`${r.date}T12:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}${r === records[0] ? " (first)" : ""}`;
  // A new best: the latest score beats every earlier test day.
  const bests = compared
    ? TESTS.filter((t) => t.area === "strength" || t.area === "fitness").filter((t) => {
        const now = testScore(t, latest.results[t.id]);
        if (now === null) return false;
        const before = earlier.filter((r) => compare(t, r.results[t.id], latest.results[t.id]).otherVersion !== true).map((r) => testScore(t, r.results[t.id])).filter((s): s is number => s !== null);
        return before.length > 0 && before.every((s) => (t.kind === "time" ? now < s : now > s));
      })
    : [];
  const rows = TESTS.filter((t) => latest.results[t.id] || base.results[t.id]);

  return (
    <section className="ip-hl" aria-labelledby="ip-td-t">
      <div className="ip-hl-h">
        <Trophy aria-hidden />
        <h2 id="ip-td-t">Test days</h2>
        <span>{compared ? `Week ${latest.week} done` : `Baseline saved ${day(base.date)}`}{next ? ` · next week ${next}` : ""}</span>
      </div>

      {compared ? (
        <>
          <div className="ip-td-pick">
            <span>{records.length} test days so far. Comparing your latest with:</span>
            {earlier.length > 1 ? (
              <Select<string> label="Compare with" hideLabel value={base.id} options={[...earlier].reverse().map((r) => ({ value: r.id, label: label(r) }))} onChange={setCompareId} />
            ) : <b>{label(base)}</b>}
          </div>
          <div className="ip-hl-stats">
            {AREAS.map((a) => {
              const s = areaSummary(a, base, latest);
              const total = s.better + s.same + s.worse;
              return (
                <div key={a} className="ip-hl-stat">
                  <span>{AREA_LABEL[a]}</span>
                  <b>{total ? `${s.better} of ${total}` : "–"}</b>
                  <small>{total ? `better · ${s.same} same · ${s.worse} not yet` : "Not tested both times"}</small>
                </div>
              );
            })}
          </div>
          {bests.length > 0 && <div className="ip-td-tags">{bests.map((t) => <Tag key={t.id} tone="volt">New best: {t.name.split(" · ")[0]}</Tag>)}</div>}
        </>
      ) : (
        <p className="ip-hl-fine ip-td-lede">This is your baseline. Your next test day is compared with it.</p>
      )}

      <div className="ip-td-wrap">
        <table className="ip-td-table">
          <thead>
            <tr>
              <th>Test</th>
              <th className={compared ? "is-base" : undefined}>Week {base.week} · {day(base.date)}</th>
              {compared && <th>Week {latest.week} · {day(latest.date)}</th>}
              {compared && <th className="is-chg">Change</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => {
              const cmp = compared ? compare(t, base.results[t.id], latest.results[t.id]) : null;
              const c = cmp?.change ?? null;
              return (
                <tr key={t.id}>
                  <td>{t.name}</td>
                  <td className={compared ? "is-n is-base" : "is-n"}>{formatResult(t, base.results[t.id], u, lu)}</td>
                  {compared && <td className="is-n">{formatResult(t, latest.results[t.id], u, lu)}</td>}
                  {compared && <td className="is-chg">{c === "better" ? <Tag tone="ready">Better</Tag> : c === "same" ? <Tag>Same</Tag> : c === "worse" ? <Tag tone="recover">Not yet</Tag> : cmp?.otherVersion ? <Tag>Other version</Tag> : "–"}</td>}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="ip-hl-fine">Skipped tests, and tests done with a different version, are left out. Body weight is shown but not judged: whether up or down is good depends on your goal.</p>
    </section>
  );
}
