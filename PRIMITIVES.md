# Pari 0.16 • Primitives and priorities

Open Pari-0.22.html offline. The Primitives tab starts on the simulated dial, with all four phases visible. The eight-page guide walks through the decisions. Each other tab retains its original type of evidence. Open earlier framework records in Frameworks. No event probability is silently converted to a measured signal.

This is bounded discovery. An author supplies coordinates, an observation scale, a grammar of operations, questions for the agents and criteria for accepting a proposal. Pari fits the equations, creates candidate signs, infers a ranking rule from decisions, checks both against later observations and can withhold either one. It cannot infer moral obligations or validate the choice of its own final acceptance standard from these data.

## Reproduce one decision

Run `node engine/test.js` from the extracted directory with recent Node.js. The recorded run used Node.js 24 and no third-party dependencies. See audit/software-checks-0.16.txt. The workbench embeds the same engine as engine/pari.js. The following example runs from the extracted kit.

```js
const fs = require('node:fs')
const assert = require('node:assert/strict')
const {Frame16:F, Cases16:C, Glyph16:G, Coin16:N, Aim16:A, Roles16:R} = require('./engine/pari.js')
const read = name => fs.readFileSync('primitives/' + name,'utf8')
const frozen = F.replay(read('frozen.primitives.json'))
const d = F.extend(frozen,read('later.measurements.csv'),read('later.preferences.csv'))
assert.deepEqual(d,C.run())
assert.deepEqual(frozen.pre,d.pre)
assert.deepEqual(G.readSVG(d.forms.svg),F.read(d.forms.text))
assert.deepEqual(N.readSVG(d.coin.svg),N.readWord(d.coin.word))
assert.equal(d.pre.selected,'M15')
assert.equal(d.scope[0].description,0.84)
assert.equal(d.aim.winner.feature.formula,'max(shortfall(r))')
assert.deepEqual(d.aim.panels.slice(-2).map(x=>[x.hit,x.base]),[[32,17],[32,16]])
const t = C.run('circle','Floor').aim
assert(!t.passed)
assert.notEqual(A.decision(t.ranked[0],t.probe),A.decision(t.ranked[1],t.probe))
const refusal = C.run('circle','Archive')
assert(refusal.aim.passed && refusal.validity.passed && !refusal.use.passed)
const use = C.run('cylinder','Relay','aligned')
assert.equal(use.usage.saving,7)
assert.deepEqual(F.read(use.usage.send),G.readSVG(use.forms.svg))
assert(use.pre.selected !== use.pre.preferred && use.use.passed)
assert(R.verify(use.roles))
console.log('Frozen plan, observations, priorities, translation and refusal reproduced.')
```

## How to read an audit

The primitives directory has 19 complete worked investigations. decisions.csv indexes them. A .primitives.json file includes the original data, fitted alternatives, early decisions, late scores, forms and the receipt experiment. Save audit recreates this structure. Open audit reruns each computation before accepting it. Changing a conclusion alone breaks replay. An internally consistent replacement of the entire history can still pass. Keep the original plan, raw files and their provenance independently.

| Record | What to inspect |
| --- | --- |
| input | Original measurement and preference CSVs and receipt JSON |
| pre | Frozen candidates, training splits, choice scores, missing programs, ties, probes and priorities |
| validity | Later scores and decision for the descriptive geometry |
| aim | The priority search, every paired decision, held-out totals and any proposed question |
| use | Contextual forecast under the proposed priorities, including reasons to withhold it |
| forms, coin, usage | Full formula, distance-only symbol and proposed abbreviation in the formula |
| roles | Evidence, field subsets considered by each agent, packets, translations, lost fields and query tests |
| scope | Each measured value alongside the descriptive forecast, contextual proposal and open x model if available |

Freeze plan extracts the study and choice inputs of the two linked searches. The receipt experiment is separate and always complete. With a supplied two-phase plan, append later rows under Evidence. With a built-in example, Run checks supplies the later panels. Reviewing a replacement input creates a new investigation. Undo and Redo preserve up to 12 previous workbench states in memory. Save copies before closing the page. Opening a saved plan requires supplying the later rows explicitly.

For a prospective experiment, issue the study and choice files first, archive the saved plan, then obtain independently collected check and repeat records. Do not repeatedly tune on exposed panels. Reserve new sources after revising a proposal. Demo data are deterministic and visible in the source code. Freezing a demonstration after viewing the results demonstrates the procedure only.

## 1. Discovering a distance

Measurements use this literal header and plain comma-separated records.

```text
id,phase,source,ax,ay,bx,by,strength
R01,study,PairR01,0.5,0,11.5,0,0.84
```

The phases are study, choose, check and repeat. Supply the first two together, or all four. Each needs 4 to 512 rows. IDs are unique. Sources may repeat inside a phase only. The identifiers start with an ASCII letter, followed by up to 39 letters, digits, underscores or hyphens. CSVs use unquoted values, no blank records and no exponent or fraction notation. Coordinates are within ±1000. Strength is a measured degree in [0,1]. Numbers have at most eight decimal places. Measurement CSVs are limited to 500,000 characters.

The pair A, B belongs to the same reference frame. Coordinates must already be commensurate when combining axes. A closed x coordinate uses the same units as its period. The response is the value of a + b × distance clipped to [0,1]. Set u = |Ax − Bx| and v = |Ay − By|. For period P let r be the remainder of u divided by P and let t = min(r,P − r).

| Program | Distance | Units |
| --- | --- | ---: |
| M1 | Zero, with a fitted constant response | 1 |
| M2 | 1 if u exceeds the learned split, otherwise 0 | 3 |
| M3, M4 | u or v | 2 |
| M5 | Square root of u² + v² | 4 |
| M6 | u + v | 4 |
| M7 through M27 | Shorter arc t, P = program number − 3 | 5 |
| M28 through M48 | Square root of t² + v², P = program number − 24 | 7 |

Pari constructs distance trees from gaps, a conditional split, a loop and two norms. The family has 48 positions before data-dependent exclusions. Only x may wrap. Periods are integers from 4 to 24. Continuous positions and responses can be interpolated within the declared numeric limits. Topology matters when going around a circle. The cylinder is locally flat. These tests do not infer arbitrary manifolds, curvature, new physical dimensions or causal laws.

Metric16.fit uses study rows alone. The intercept for M1 is the study mean. For M2 it tries representable splits between adjacent distinct horizontal gaps, fits the two group means, then retains minimum study mean squared error (MSE), favouring the earliest split on an exact tie. Other candidates use centred least squares before clipping, with coefficients rounded to eight decimals. Their absolute magnitudes cannot exceed 99999. Insufficient distance variation and unstable coefficients are recorded as skips. Scoring uses floating point on the clipped responses.

Choice MSE determines the descriptive proposal. It is rounded to ten decimal places for ranking. Ties go first to fewer units, then lower program number. For ties the engine tests the first model against each other equal scorer on 120 proposed inputs with A at the origin. A difference above 0.0000001 on this grid blocks identification. The grid is finite and can miss differences elsewhere. The two-axes control separates horizontal and vertical gaps after the study phase. The separate contrast probe compares the proposal with a rival even when identification succeeds.

The simulated apparatus generates 16 measurements in each phase. Check and repeat reassign vertical gaps to different horizontal gaps. A dial-only vertical proxy can look useful early and fail late. The reversal case inverts the measured response on repeat. In the constant example all 48 fitted responses agree on probes. M1 describes those observations without establishing which geometry exists.

## 2. Creating an expression and a sign

A full declaration names the distance and supplies the response. In the drawing the axis tracks, gate, steps, ring ticks and rise encode the operator. The dots on each scale give five whole-number digits and eight decimal digits, from left to right. The triangle gives the sign. A gate adds a strip for the split. See the illustrated examples in the guide.

Glyph16.readGeometry decodes coordinates and paths even after removing the printed labels. Glyph16.readSVG additionally requires the regenerated canonical SVG to match. Frame16.read accepts a full SVG, ordinary declaration or two-line declaration with a newly coined distance word. Read a form can also expand just the word or its joined symbol. Files are parsed as data and the displayed drawing is regenerated. Keep the original SVG for interchange. A raster photo, hand drawing or arbitrary SVG saved by a design editor lies outside this grammar.

Coin16 walks the distance tree in prefix order. The word and sign record the same operator, axis, numeric literals and check syllable. Neither has information about a slope, offset or degree of confidence.

| Syllables | Meaning |
| --- | --- |
| no, ta, ki | Zero, x gap, y gap |
| ru, ga | Loop, threshold |
| lo, ma | Straight combination, grid combination |
| ra | Decimal point |
| da, de, di, do, du | Digits 0 to 4, peaks above the line |
| va, ve, vi, vo, vu | Digits 5 to 9, peaks below the line |
| su | Available in the final check position only |

Index the syllables in the order above from 0 to 18. Multiply each by its position counting from 1, add, and take the remainder modulo 19. This gives the final check syllable. It detects single-syllable substitutions in the supported length range. It does not authenticate a sender. For example, lo ru ta de di ki vu expands to L2(loop(x,12),gap(y)).

The adoption test is local to wording. A word must expand exactly, its descriptive prediction must pass, and the new declaration must use fewer ASCII bytes under an already shared grammar. Pari keeps the expanded wording if lengths tie. This decision is separate from choosing a contextual forecast. An abbreviation can be useful for a descriptive model even if a recipient ranks another model first. Byte counts exclude learning the sign system, rendering it, transmitting a dictionary and measuring human effort.

## 3. Discovering a criterion

The preference stream records choices between pairs of candidate descriptions, separately from observed strengths. The context is an opaque identifier. The learner never uses a context name to select a utility function. Supply the first two phases or all four, matching the measurement stream. Use at least eight comparisons per phase, at most 512 total and at most 600,000 characters. IDs, decimal rules and source separation follow the measurement convention. One file describes one context. Reversed duplicates, including permutations of the same residual lists, are refused.

```text
id,phase,source,context,left_explain,left_size,left_bytes_cost,left_residuals,right_explain,right_size,right_bytes_cost,right_residuals,prefer
D1,study,RaterD1,Watch,32,8,49,84|-13|0|-12|5,32,8,49,-84|13|0|12|-5,R
```

End the comparison with L or R. The two offers must have equally many errors, from 1 to 512. Each signed error r is 100 × (observation − prediction), in [−100,100]. The other three offered costs lie in [0,100]. The mean absolute error is calculated from the sequence. When the engine evaluates an actual measurement model it constructs the four original costs as follows.

| Cost | Operational measurement |
| --- | --- |
| Contrast error | Percentage of unordered study pairs whose predicted and observed orders differ. A magnitude below 0.025 counts as a tie on either scale. |
| Mean error | Average absolute signed error in choice, in percentage points |
| Description size | 100 × units / 7 |
| Message cost | Bytes in the full canonical declaration, capped at 100, before abbreviations |

For each new feature, apply absolute value, positive part (shortfall) or negative part (excess), remove a floor of 0, 20 or 40 points, truncate at zero, then take the mean or maximum. Exclude the existing mean absolute error. This creates 17 extra criteria. A proposal can add at most one. The weights are nonnegative multiples of one quarter summing to one. There are 35 four-cost rules plus 35 with positive extra weight for each additional feature, giving 630.

Pari minimizes weighted cost, rounding each offer's cost to eight decimals. A correct strict preference earns one point. Ties earn zero. Rank first by study hits, then by choice hits. Fewer nonzero terms, plus one unit for using an extra feature and one for a nonzero floor, break remaining ties. A stable identifier determines display order. If multiple equally simple best rules remain, adoption is withheld. Where possible, Pari generates a new comparison on which the first two rules make opposite predictions. The search uses 54 synthetic offers and maximises the smaller absolute cost difference. A probe has no recorded response and contributes no points.

The winner and the best original four-cost rule are fixed before check and repeat. A winner needs agreement of at least 80% on each panel and no unresolved early tie. An extension also needs at least two additional correct decisions over the best four-cost rule in each later panel. These are design thresholds, not significance tests. The proposed comparison, thresholds, grammar and reference family are open to independent criticism.

The simulated preferences use 80 study, 48 choice, 32 check and 32 repeat decisions. The simulator generates costs, signed errors and labels using separate formulas. Survey favours typical accuracy and contrast, Relay prioritises shorter messages, Archive prioritises simpler models and Watch cares about the largest missed peak. Reversal changes that last preference on repeat. Floor contains insufficient early information to distinguish two penalty thresholds. The tasks have designed answers. Offered costs are abstract profiles, so some need not correspond to any one available geometric program. Transfer from the profiles to actual model recommendations is an additional hypothesis.

## 4. Applying a preference without surrendering validation

The cheapest proposal by learned weights is recorded as unconstrained. To be eligible, a nonconstant model must beat the fitted study mean on choice by an MSE difference greater than 0.0000000001. Among eligible models minimise the learned cost, with units and numerical ID breaking ties. Use M1 as a fallback if none qualify.

A nonconstant proposal must also beat the mean by this margin on both later panels. M1 is accepted as a constant response only if its MSE is at most 0.0000000001 on both. A failed descriptive test, an unresolved descriptive tie, a withheld priority or a failed contextual forecast blocks combined use. No replacement is selected on late results. A pass can still represent a poor absolute forecast. Inspect maximum errors and data coverage before acting.

In the cylinder with Relay the score of M4 is 56.99123 against 57.00000 for M36. The three-byte difference in the expanded message barely offsets the loss in prediction. The outcome is sensitive to coding and weighting conventions. The result shows how an agent might rationally communicate a less accurate approximation. It does not demonstrate that a person finds that approximation easier.

## 5. Revising categories and exchanging messages

The independent receipt study has between 4 and 512 total rows and four nonempty windows. Edit the JSON under Evidence. Each receipt has exactly id, phase, source, target, time and level. Here source is a sender station, which may reappear. Receipt IDs are globally unique. Station names and IDs use 1 to 32 ASCII alphanumeric characters, underscores or hyphens. Time is a nonnegative safe integer. Level is in [0,1]. Goals is a two-element list with one query name per agent.

| Query | Requested answer |
| --- | --- |
| stations | Distinct senders |
| strength | Distinct sender and strength pairs |
| link | Distinct sender, receiver and strength triples |
| timeline | Distinct sender, receiver, time and level records in time order |
| count | Number of receipts on each directed link |
| activity | Number of receipts per sender |

Each agent tests all 31 nonempty field subsets. Sending a set removes duplicate entries and conceals row order. The smallest subset that permits the query and reproduces both early answers wins. Ties use the smallest bit mask, with source 1, target 2, level 4, time 8 and id 16. A time or receipt ID makes an event. Otherwise two endpoints make a relation. A level then indicates a property. Remaining descriptions count as objects. The learned field selection is empirical. These category labels and the set of possible distinctions are supplied.

Agents use different names and orders with an explicit alignment. Direct exchange is exact if both schemas cover the same fields. A projection loses sender-only fields but permits recovery of the recipient's entire message. A missing field forces abstention. An observed collision or constructed pair of possible records explains the loss. Constructed alternatives are labelled and never count as observations.

The union of both schemas is the least common set of fields that supports both direct projections under these restrictions. The sender must still have access to the raw evidence. A correct translation can reproduce a locally wrong answer. Both agents must answer correctly on both later windows for the shared scheme to pass. The controls hold the activity question fixed while repeat patterns change. The system does not invent arbitrary categories or learn the vocabulary alignment in this experiment.

## 6. Independent checking

- test-metric16.js recomputes distances and predictions across all 48 generating positions. test-selection16.js reconstructs 66 frozen plans across 11 measurement cases and six preference contexts, independently checking the 3,168 candidate offers and decisions.
- test-objective16.js enumerates and reranks the objective family independently, including threshold boundaries, close decimals, reversed alternatives and failed transfer.
- test-glyph16.js and test-coin16.js recover visible geometry, verify numerical positions and reject damaged forms. test-bundle16.js replays all 19 audits and checks altered history, exact wording and appending observations.
- test-roles16.js checks every ordered pair of the 31 field subsets, as well as the later answers. test-workbench.js exercises the controls in a simulated document across all 24 tabs.
- test-pilot16.js uses scripted answers and a simulated clock. For a volunteer exercise read study/exercise16.md, then distribute study/Receipt-study.html with assigned schedules. The pilot measures comprehension of receipt distinctions. It does not test familiarity with newly invented distance words. There are no human results or live layout measurements.

A successful check is conditional on the source data, grammar, cost scales and tests. Replaying a record checks internal consistency. Independent reimplementation checks the software against those conventions. Only new observations and independently obtained judgments can test whether those conventions serve a real context.
