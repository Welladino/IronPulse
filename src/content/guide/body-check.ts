/* Guide article. Shape: GuideArticle in src/lib/guideArticles.ts. Add a new article as a new file here; it is picked up automatically. */
import type { GuideArticle } from "../../lib/guideArticles";

const article: GuideArticle = {
  id: "body-check",
  order: 125,
  category: "planning",
  title: "Body check and test days",
  excerpt:
    "A tape measure, scales and a short test day at the start of each phase show what's changing, beyond the numbers on the bar.",
  keyFacts: ["Waist ÷ height under 0.5", "Test at the start of each phase", "Same tests, same way, each time"],
  sections: [
    {
      paragraphs: [
        "Your body check is optional. It takes about five minutes with a tape measure and scales, and it gives the AI a better picture of you: how your limbs are built, how your appetite behaves, and which joints are stiff.",
      ],
    },
    {
      heading: "Waist to height",
      paragraphs: [
        "Divide your waist by your height. Under 0.5 is the usual healthy range, whatever your height. It tracks the fat around your middle better than body weight or BMI, and it needs nothing but a tape measure.",
      ],
    },
    {
      heading: "Body fat estimate",
      paragraphs: [
        "IronPulse uses the US Navy tape formula: height, waist and neck (and hips for women). It's usually within 3–4% of a lab scan. The exact number matters less than the direction it moves over weeks, so measure the same way each time.",
      ],
    },
    {
      heading: "Lean mass and FFMI",
      paragraphs: [
        "Lean mass is your weight minus the estimated fat. FFMI (fat-free mass index) is lean mass divided by height squared, so people of different heights can compare. Most men who train sit around 19–22 and most women around 15–18. Above about 25 is rare without drugs.",
      ],
    },
    {
      heading: "Your build",
      bullets: [
        "Long thighs compared with your torso make you lean forward in a squat. Box squats, high-bar squats or raising your heels help.",
        "Long arms make deadlifts easier and the bench press a longer push. Short arms are the reverse.",
        "None of this is good or bad. It changes which variation of a lift feels right.",
      ],
    },
    {
      heading: "Test days",
      paragraphs: [
        "Test days are optional. Turn them on under Tracks on the Plan page, and pick when: the start of each phase, or every 4 weeks. Each one goes on a day you don't train, so you don't lose a session, and that week your squat, press and hinge lifts do a set less when the test covers them. Test days show in your plan like any other day.",
        "The AI plans each test day around one focus, such as mobility, flexibility, strength or fitness, to suit your goals, gear and injuries. So one test day might check your ankles and hips, and the next your squat and press. Each test comes back on a later test day.",
        "The tests are movement checks, a hard set of 5 on a squat, press and hinge, push-ups, plank, dead hang, a 1 km row and a weigh-in. Each test shows how to do it, and you record one result instead of sets. Skip any test you can't do safely, or pick another version: a trap-bar deadlift instead of a Romanian deadlift, a run instead of a row.",
        "Each test is compared with the last time you did it, or the first, on the Progress page. A result is only compared with the same version.",
        "You can also do all the movement checks any time from the Movement card on your profile. It's worth doing them when you start, and again at the start of each phase.",
      ],
      callout: { tone: "tip", text: "Do the tests the same way each time: same exercise, same time of day, same warm-up. That's what makes the comparison fair." },
    },
    {
      heading: "Estimated 1RM",
      paragraphs: [
        "Your estimated one-rep max comes from a hard set of about 5, using the Epley formula: weight × (1 + reps ÷ 30). It lets you see strength go up without ever lifting a true maximum, which is safer and needs no spotter.",
      ],
    },
  ],
};

export default article;
