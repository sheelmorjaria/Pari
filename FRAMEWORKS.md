# Pari 0.15 • Alternative representational frameworks

Open Pari-0.22.html in a modern desktop browser. Select Frameworks for a simulated beacon. Choose Run all panels to see the result. The eight-page guide explains the experiment and the controls. Previous workspaces remain available.

## Reproduce the experiment

Use a recent Node.js release in the extracted directory. No external packages or network access are required. Run `node engine/test.js` for every suite. The transcript is audit/software-checks-0.15.txt. The browser and engine/pari.js include the same computational modules.

```js
const fs = require('node:fs')
const assert = require('node:assert/strict')
const {Cases15:C, Frame15:F, Search15:H, Grammar15:G,
       Contrast15:X, Bridge15:B} = require('./engine/pari.js')
const read = file => fs.readFileSync('frameworks/' + file,'utf8')
let d = F.replay(read('beacon-study.framework.json'))
for (const phase of ['choose','check','repeat']) {
  d = F.append(d,read(phase + '.rows.csv'))
}
assert.deepEqual(d,C.run('beacon'))
assert(F.verify(d))
const accepted = F.publish(d)
const frame = G.read(accepted.forms.text)
assert.deepEqual(G.fromSVG(accepted.forms.tree.svg).frame,frame)
assert.deepEqual(G.fromSVG(accepted.forms.matrix.svg).frame,frame)
assert.equal(H.prediction(d.winning,{v:{Lamp:1},pairs:{East:[7,11]}}).value,'1/4')
assert.equal(B.project(frame.model,d.old.frame.model.axes,'binary').report.mse,'5/32')
assert.equal(X.compare(d.old.frame,frame).same,2)
assert.throws(() => F.publish(C.run('shift')))
assert.deepEqual(F.reopen(C.run('shift')),C.recovery(0))
assert.equal(C.recovery().manifest.generation,2)
console.log(d.winning.id,d.verdict.state,d.translations.validity.valid.formula)
```

## Observation contract

Open evidence accepts a framework CSV, a .framework.json audit, an accepted record or a .review.json audit from Language review. Use a single plain header and no quotes or blank records. The final column declares what was measured. Example for an intensity measurement follows.

```csv
id,phase,source,base.Lamp,degree
S1,study,A,0,1/4
S2,study,A,1,3/4
S3,choose,B,0,1/4
S4,choose,B,1,3/4
S5,check,C,0,1/4
S6,check,C,1,3/4
S7,repeat,D,0,1/4
S8,repeat,D,1,3/4
```

* Use 1–512 observations and at most 170,000 characters. IDs are unique and source labels may recur only in the same phase. Both start with an ASCII letter followed by up to 23 letters, digits or underscores. Input names and context tags have the same form with at most 20 total characters. Use distinct input names. Internal property names, given, always and never are reserved.
* Declare at least one base.Name input with value 0 or 1. Optional paired inputs follow in adjacent columns, such as space.East.a and space.East.b, time.Pulse.a and time.Pulse.b, or context.Team.a and context.Team.b. There may be up to three pairs and at most five base fields and paired channels combined. Positions and times are signed integers from -99999 to 99999. Put both readings in the same units, coordinate system and time frame. Context readings are case-sensitive tags.
* event records one yes or no observation as a bit. Use degree for a measured level from 0 to 1, representable in thousandths. Supply a fraction or decimal with up to three places. Binary choices are available in both tasks. Numerical answers for events are observed frequencies. Numerical answers for degrees are measured means. A prediction of 1/4 for each type has different semantics. The type is declared by the data provider. It cannot be inferred from the digits alone.
* The contiguous phases are study, choose, check and repeat. Stop after any phase to inspect a prefix. Each source label must be exclusive to one phase for acceptance. Source tags alone cannot prove independence. Every base setting must appear in the study. When appending, finish the choice phase separately before adding the checks. Check and repeat observations cannot change the candidate pool or the choice. Starting a new CSV review is a separate analysis.

## Candidate generation

Axes15 sees only the study inputs. It tests equality, strict order in either direction and a bounded set of inclusive absolute-distance predicates. For a numeric channel sort the n distinct positive gaps. For n up to three, try each except the largest. Otherwise use the two at one-based ranks ceiling(n/3) and ceiling(2n/3) in the full sorted list. Tag pairs supply equality. Constant readings are recorded and skipped. The discovery report retains the observed columns, collision witnesses, skipped cuts and examples that can separate observed aliases.

Search15 retains the base inputs and tries no relation or one nonconstant predicate per raw channel in every combination. It records missing settings and skips any combination without full joint study coverage. For each complete combination it constructs two tables. The numerical table uses the sample mean per cell. The binary table chooses 1 at or above 1/2 and 0 otherwise. F1 is the base-only binary table in this investigation. Table identifiers are local. A position is one supplied coordinate and a time is one supplied reading. These experiments explore candidate relationships, not arbitrary physical dimensions or causes. The search does not invent measurement channels or assume that an observed association is causal.

## Competition and validation

A cell stores one forecast. The score is the mean of squared differences between forecasts and the observed numbers. For binary event observations this is the Brier score. Rates are unsmoothed. Each observation has equal weight. Ranking uses exact rational scores. Explanation is assessed by study fit, the effect of dropping an axis and the supporting observations in each cell. This is a predictive account of recorded differences. It does not identify the mechanism producing them.

Before the choice panel arrives, the ranking is provisional and uses study loss. The choice panel ranks the already fitted tables by its own loss, number of cells, preference for binary output and study loss. Declaration size and enumeration order settle display order. The non-dominated frontier reports study loss, choice loss, cell count, binary simplicity and bytes of the canonical ASCII declaration. A competing framework dominates if it is no worse on all five and strictly better on at least one. The selected candidate minimises prediction error first. Other cost priorities may favour a different frontier member.

If the best candidates tie before declaration size and give different predictions for feasible readings, an explicit disagreement blocks acceptance. Contrast15 compares the possible sign, distance and equality patterns of the actual paired inputs. This excludes impossible combinations such as a position simultaneously less than and greater than the same second position. A proposed probe is a mathematical possibility. Its physical feasibility is for the experimenter to establish. The simulated probe takes place during choice. A later check can veto a choice but cannot break a tie or select a new winner.

Every accepted framework has full study, choice, check and repeat coverage of its settings. Probabilities need at least two events per setting per phase. This minimum is a software guard. Statistical precision remains unmeasured. A deterministic rule must agree with every observation. A change from F1 requires strictly smaller loss than F1 in all four panels. No frozen rival and no constant predictor using the study mean may beat the selected candidate on either later panel. Equal performance against the constant benchmark is allowed. New cases or unmodelled shifts can still defeat an accepted rule.

| Verdict | Effect |
| --- | --- |
| provisional | Some phase or setting needs more observations. |
| ambiguous | Equal-ranking readings disagree in a feasible context. |
| withheld | The evidence reuses source labels or the new model fails the study or choice improvement requirement. |
| quarantine | The frozen rule fails a later benchmark or a binary prediction fails. |
| retain | The current generation’s base-only binary rule passes. |
| generalise | A numerical response on the original base inputs passes. |
| extend | A framework with one or more new axes passes. |

## Translation and scope

The original baseline and the selected description are evaluated on every setting of the larger table. Bridge15 computes separate disjoint covers for equal predictions, changed predictions, equal half-threshold actions and changed actions. Read ! as NOT, & as AND and | as OR. Always and never denote complete and empty sets. A cover is checked by independent enumeration. Agreement of two predictions alone says nothing about their accuracy on future evidence.

Expansion to a finer context repeats the coarser prediction. Coarsening averages the eliminated dimensions with equal weight for every setting. This convention is independent of empirical sampling frequencies. A binary target is then rounded at the inclusive half threshold. Exact squared loss splits into averaging loss plus rounding loss. The round trip restores the axes without restoring erased distinctions. The candidate projected onto F1's axes may differ from the fitted F1 itself. Bridge15 compares formal axes declared as independent. For two measured frameworks use Contrast15.compare or Grammar15.compare instead, which respect the definitions of the raw channels. Event and degree meanings are incompatible unless a separate semantic conversion has been justified.

## Two geometric grammars

The source declaration specifies the task, kind, base inputs, derived axes and an ordered value table. Use most significant bit first, with the base inputs in written order followed by the declared extra axes. A four-entry table follows 00, 01, 10, 11. Use the files under frameworks/ as exact templates.

```text
frame event chance
base Lamp
axis EastNear1 space East near 1
values 0 1/4 1/4 1
```

Both grammars use a square for a base input, diamond for position, triangle for time and hexagon for context. Filled or empty discs encode binary results. A circular gauge displays the chance of a yes event. A length displays a measured degree. Both numerical grammars also show exact fractions. The matrix uses the first ceiling(n/2) displayed bits as the row and the rest as the column. The tree takes the upper branch for 0 and lower for 1. The visible measurement key restores the source axis order and the binding of every new dimension.

Pari enumerates all orders in each of the two designed grammar families. It minimises changes between horizontally and vertically adjacent matrix entries, or between consecutive tree leaves. It breaks ties by total absolute jumps rounded to nine places, then original enumeration order. Scores within one layout do not establish that one visual language is easier to understand. These are bounded grammar constructions. The geometric alphabet and layout families are supplied.

Grammar15.inspect can reconstruct an exported SVG or canonical text and emit the other forms without an audit. Shape positions, wiring, exact visible readings, labels and the key must agree with the supported SVG profile. Arbitrary illustrations, source-code reformatting or raster screenshots need not parse. Semantic and geometric exports require reduced values with denominator at most 1,000,000. Intermediate exact projection means can exceed that display bound and remain available in the report. Only the original finite candidate tables are automatically drawn.

## Revisions and provenance

Use Language review imports an earlier 0.14 audit. All previous observations become study rows. Where there was a certified proposal, the import uses its approved input coding. Otherwise it uses the original inputs. IDs, source labels, prior verdict and audit are preserved. Subsequent results use fresh evidence. An import does not recertify an old rule as a predictor in a different task.

Start next generation takes the preceding repeat panel as a new study. Its observations, earlier predictions and verdict remain linked. Supply fresh row IDs and source labels for the three later phases, distinct from all generations in the chain. The profile allows four linked generations. The Translation tab always compares F1 and the current selection within this generation. Validation compares the preceding selection with the current one. A return to the current F1 after a reversal can therefore be a substantive change. A .framework.json preserves the link. A standalone CSV starts a new history.

Save audit retains the evidence, measurements, eligible and incomplete candidates, loss tables, chosen grammar orders, validity conditions, witnesses and verdict. Verify and replay reconstructs that record from the source. Save accepted record requires a successful replay and passing verdict. Changing an outcome without recomputing the record is detectable. Replacing all inputs and conclusions together is outside the consistency check.

## Examples and readers

The frameworks directory contains 13 experiments plus the linked recovery and an inverted-brightness stress test. decisions.csv summarises the reviews. Each example includes its original CSV, complete audit, semantic table and two drawings. Candidate drawings are available even when the review withholds approval. Use the audit to determine status. The earlier 0.14 review and separate later beacon panels support append and replay experiments.

For reader testing see study/Framework-exercise.md. Give each volunteer only study/Framework-study.html and a schedule number. The supplied blank response schema is study/Framework-responses.csv. The scripted tests exercise 36 schedules and 216 trials. No human responses, browser measurements, causal conclusions or general predictive reliability are established by the simulated evidence.
