# Does the rule still work?

**Researcher’s protocol and scoring key for the Pari 0.22 volunteer study**

Give each volunteer only **Purpose-study.html** and an assigned schedule number. Keep this protocol and scoring key separate. **Purpose-responses.csv** is an empty response template with one header row. All software checks use scripted inputs and a simulated clock. No participant results are included.

## Research question

Can readers tell whether a proposal that fits their earlier experience still fits later evidence? Compare symbolic text, a labelled geometric sign, and both forms together. The study measures a reader’s ability to check the stated predictive premise of a proposal. The record alone cannot establish a causal effect, justify a moral commitment or tell a community what to value.

A ferry operator wants the later rider count to reach a stated minimum. The operator is considering a rule based on a morning measurement. Each of 12 logs specifies one candidate rule, three earlier learn records and three later check records. Readers judge the two groups independently, even when the proposed rule fails on earlier records. They have to consider both errors, predicting success when the target is missed and predicting a miss when the target is met.

| Code | What the reader sees |
|---|---|
| T | The symbolic declaration of the evidence |
| G | A labelled geometric sign encoding the same evidence |
| D | The sign followed by its declaration |

All three displays include the proposal in the same wording. The diagram includes printed numbers and labels. A circle marks a learn record and a diamond marks a check record. The floor marker and colour indicate whether the later target was met. Readers must decide whether the earlier measurement predicted that outcome. The geometric conditions include a text alternative for accessibility. Record accommodations separately, including any use of a screen reader. Different screen sizes or scrolling can affect elapsed times.

## Worked practice item

The proposed rule predicts at least four riders when Reserve is at least two. A smaller reserve predicts fewer than four riders.

- **Learn fits.** Reserve on D1 is below two and Riders is below four. On D2 and D3 both measurements reach their respective thresholds.
- **Check fails.** On D4, Reserve is two but only two riders are recorded. A single counterexample defeats the claim of a perfect fit on the check group. Other matching rows cannot rescue it.
- **Scope.** Check failures may suggest revisiting the predictive reason for keeping a reserve. A separate reason for maintaining it could still stand. Passing every row leaves unobserved cases open.

## Running a session

1. Recruit willing adult volunteers. Explain what is collected, who may see it, how it will be used and when the files will be deleted. Participation, saving responses and returning a file are voluntary. No name is requested.
2. Shuffle schedules 1–36 before each block. Assign the next unused number independently of reading ability. Document restarts and withdrawals. A complete block provides balance. Sample size depends on the effect of interest and variation between readers.
3. Use comparable desktop displays and zoom. Have each person inspect the practice item in all formats. Check that the reader understands that equality counts as meeting a threshold and that the two groups are judged separately. Provide no hints or feedback on scored items.
4. The timer runs from revealing the item to submitting both answers and confidence. There is no time limit. Pauses between items are untimed. A flag records any time the page is hidden during a trial. A visible page gives no guarantee of attention.
5. Invite volunteers to save and share completed files. Stopping removes responses from the page. Previously saved files remain on the device. Use a separate anonymous code per file because schedules repeat. Store identifying information separately.

## Answer key

“Fits” requires all three classifications to agree. “Fails” means at least one disagreement. A reading on the threshold counts as reaching it. The reciprocal prediction applies below the threshold. The check verdict only uses the check group.

| Item | Place | Morning rule | Riders floor | Learn | Check | Disagreements |
|---|---|---|---|---|---|---|
| A | Harbour | Reserve ≥ 2 | 4 | Fails | Fails | D1, D6 |
| B | Island | Crew ≥ 3 | 5 | Fails | Fits | D2 |
| C | Marsh | Crew ≥ 2 | 3 | Fits | Fails | D6 |
| D | Bay | Reserve ≥ 3 | 4 | Fits | Fits | None |
| E | Island | Crew ≥ 3 | 5 | Fails | Fails | D2, D4 |
| F | Canal | Reserve ≥ 4 | 3 | Fails | Fits | D3 |
| G | Bay | Reserve ≥ 3 | 4 | Fits | Fails | D5 |
| H | Canal | Reserve ≥ 4 | 3 | Fits | Fits | None |
| I | Dock | Crew ≥ 4 | 5 | Fails | Fails | D2, D4 |
| J | Harbour | Reserve ≥ 2 | 4 | Fails | Fits | D1 |
| K | Dock | Crew ≥ 4 | 5 | Fits | Fails | D4 |
| L | Marsh | Crew ≥ 2 | 3 | Fits | Fits | None |

Each matched pair uses the same proposed rule, location and six morning records. One recorded rider count changes across the threshold. That change flips the check verdict for A/J, E/B, C/L and G/D. It flips the learn verdict for I/K and F/H. Never disclose these patterns or the answer positions before the session.

## Allocation and checks

Index items A through L from 0 to 11. Divide the assigned number minus one by three to obtain quotient n and remainder r. Add n modulo 12 to each entry of 0, 1, 11, 2, 10, 3, 9, 4, 8, 5, 7, 6 for the item sequence. Start the display order with TGDTDGTDGDTG, coded as T = 0, G = 1, D = 2. Negate the codes for odd n, then add r and reduce modulo three. Schedule 1 presents ABLCKDJEIFHG in formats TGDTDGTDGDTG.

Each reader has four items per format, one per combination of correct judgements. Six items use Reserve and six use Crew. Every item occurs once per position and format combination across the 36 schedules. Every ordered pair of distinct items occurs three times as neighbours. Each ordered pair of distinct formats occurs 66 times as neighbours. Successive formats always differ.

## Analysis plan

Check for a single schedule per respondent, 12 unique positions, correct item and format at each position, valid Fits or Fails responses, confidence from 1 to 5, nonnegative elapsed milliseconds and interruption codes of 0 or 1. Preserve the raw files, record exclusions and report incomplete blocks. Do not substitute simulated answers for voluntary responses.

The primary outcome is both answers correct on the same item. Calculate the proportion per person for each format. Compare D minus T and D minus G with paired uncertainty intervals. Resample participants as units to retain within-person dependencies. Count interrupted items in the primary accuracy measure. Report sample size, exclusions, item and order effects.

Secondary measures include separate learn and check accuracy, missed check contradictions when the learn group fits, and the fraction of matched pairs where the reader revises exactly the affected judgement correctly. Include the two cases where the learn verdict changes and the check verdict holds as a separate comparison. Pair members can use different displays. Report high-confidence errors and median uninterrupted response time within person and format, including a sensitivity analysis restricted to correct answers.

Four trials per format provide coarse estimates. Reading a cutoff, comparing values correctly and understanding the broader justification for a goal are different abilities. This exercise presents the candidate rule in advance. Further studies would be needed to measure discovery of a rule, whether readers infer possible alternative purposes, or whether they choose to revise priorities under uncertainty.

## Software test

Run `node engine/test-pilot22.js` in the extracted kit. It reconstructs every stimulus using the declaration and both copies of the diagram, also removing lettering and supplying the ordered name key. It independently recomputes each judgement, verifies the scoring table and six matched pairs, and simulates 432 scored trials across all 36 schedules. It checks invalid answers, timing, page hiding, voluntary export and discard. These are software tests only. No human data were collected.
