/* Progress page: test results over time. Test days have different tests (the AI gives each one a focus),
 * so each test is compared with its own earlier result: the first time, or the time before. Styles: ./TestDays.css (card frame from Health.css). */
import { useState } from "react";
import { Trophy } from "lucide-react";
import type { UserProfile } from "../../types";
import { lengthUnit } from "../../lib/body";
import { AREA_LABEL, TESTS, TestArea, compare, formatResult, nextTestWeek, testHistory, testScore, testWeeks } from "../../lib/testDay";
import { SegmentedControl, Tag, Term } from "../ui";

const AREAS: TestArea[] = ["movement", "strength", "fitness", "body"];
const day = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" });

export function TestDaysCard({ profile }: { profile: UserProfile }) {
  const records = profile.testDays ?? [];
  const [against, setAgainst] = useState<"first" | "last">("first");
  const next = nextTestWeek(profile);
  const u = profile.unit;
  const lu = lengthUnit(u);

  if (!records.length) {
    return (
      <section className="ip-hl" aria-labelledby="ip-td-t">
        <div className="ip-hl-h"><Trophy aria-hidden /><h2 id="ip-td-t">Test days</h2><span>No tests yet</span></div>
        <div className="ip-hl-empty">
          <p>A <Term id="test-day">test day</Term> is a short day in your plan where you record one result per test. The AI gives each one a focus, such as mobility, strength or fitness, and each test is compared with the last time you did it.</p>
          <p>{profile.quarterPlan.testing?.enabled ? `They're in weeks ${testWeeks(profile.quarterPlan).join(", ")} of your plan.` : "To add them to your plan, turn on Test days under Tracks on the Plan page."}</p>
        </div>
      </section>
    );
  }

  // One row per test done at least once: the latest result against the first or the one before.
  const rows = TESTS.flatMap((t) => {
    const hist = testHistory(records, t.id);
    if (!hist.length) return [];
    const latest = hist[hist.length - 1];
    const base = hist.length > 1 ? (against === "first" ? hist[0] : hist[hist.length - 2]) : null;
    const cmp = base ? compare(t, base.r, latest.r) : null;
    // A new best: the latest beats every earlier result of the same version.
    const scores = hist.slice(0, -1).filter((h) => !compare(t, h.r, latest.r).otherVersion).map((h) => testScore(t, h.r)).filter((s): s is number => s !== null);
    const now = testScore(t, latest.r);
    const best = (t.area === "strength" || t.area === "fitness") && now !== null && scores.length > 0 && scores.every((s) => (t.kind === "time" ? now < s : now > s));
    return [{ t, latest, base, cmp, best }];
  });
  const compared = rows.some((r) => r.base);
  const last = records[records.length - 1];

  return (
    <section className="ip-hl" aria-labelledby="ip-td-t">
      <div className="ip-hl-h">
        <Trophy aria-hidden />
        <h2 id="ip-td-t">Test days</h2>
        <span>{records.length} done · last week {last.week}{next ? ` · next week ${next}` : ""}</span>
      </div>

      {compared ? (
        <>
          <div className="ip-td-pick">
            <span>Compare each test's latest result with:</span>
            <SegmentedControl<"first" | "last"> label="Compare with" value={against} onChange={setAgainst} options={[{ value: "first", label: "The first time" }, { value: "last", label: "The time before" }]} />
          </div>
          <div className="ip-hl-stats">
            {AREAS.map((a) => {
              const list = rows.filter((r) => r.t.area === a && r.cmp?.change);
              const better = list.filter((r) => r.cmp!.change === "better").length;
              const same = list.filter((r) => r.cmp!.change === "same").length;
              return (
                <div key={a} className="ip-hl-stat">
                  <span>{AREA_LABEL[a]}</span>
                  <b>{list.length ? `${better} of ${list.length}` : "–"}</b>
                  <small>{list.length ? `better · ${same} same · ${list.length - better - same} not yet` : "Not tested twice yet"}</small>
                </div>
              );
            })}
          </div>
          {rows.some((r) => r.best) && <div className="ip-td-tags">{rows.filter((r) => r.best).map((r) => <Tag key={r.t.id} tone="volt">New best: {r.t.name.split(" · ")[0]}</Tag>)}</div>}
        </>
      ) : (
        <p className="ip-hl-fine ip-td-lede">These are your first results. Each test is compared with them the next time it comes up.</p>
      )}

      <div className="ip-td-wrap">
        <table className="ip-td-table">
          <thead>
            <tr>
              <th>Test</th>
              {compared && <th className="is-base">{against === "first" ? "First time" : "Time before"}</th>}
              <th>Latest</th>
              {compared && <th className="is-chg">Change</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ t, latest, base, cmp }) => {
              const c = cmp?.change ?? null;
              return (
                <tr key={t.id}>
                  <td>{t.name}</td>
                  {compared && <td className="is-n is-base">{base ? <>{formatResult(t, base.r, u, lu)}<small className="ip-td-when">{day(base.date)}</small></> : "–"}</td>}
                  <td className="is-n">{formatResult(t, latest.r, u, lu)}<small className="ip-td-when">{day(latest.date)}</small></td>
                  {compared && <td className="is-chg">{c === "better" ? <Tag tone="ready">Better</Tag> : c === "same" ? <Tag>Same</Tag> : c === "worse" ? <Tag tone="recover">Not yet</Tag> : cmp?.otherVersion ? <Tag>Other version</Tag> : base ? "–" : <Tag>First time</Tag>}</td>}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="ip-hl-fine">Skipped tests, and tests done with a different version, aren't compared. Body weight is shown but not judged: whether up or down is good depends on your goal.</p>
    </section>
  );
}
