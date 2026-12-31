# Pari 0.14 • Testing the adequacy of a language

A review asks which assumption to reconsider when a bounded observer cannot explain its evidence. The hypotheses are computed from the supplied readings. Every decision records its counterexamples or remaining obligations. Review a failed proposal as carefully as an accepted one.

## Reproduce a review

Open Pari-0.22.html locally. Select Language review. The simulated tasks begin with the study. Next panel collects the check panel, then the repeat panel. Run full review collects both. The two cases with unresolved readings have dedicated follow-up buttons. Save audit keeps the complete decision. Verify and replay reconstructs it.

For the engine, use a current release of Node.js in the extracted directory. No external packages are needed. Run `node engine/test.js` for the complete suite. See audit/software-checks-0.14.txt for the packaged output. The same computation lives in the offline page and engine/pari.js.

```js
const assert = require('node:assert/strict')
const fs = require('node:fs')
const {Review14:R, Cases14:C, Policy14:P, Ontology12:O, Sign14:S} =
  require('./engine/pari.js')
const read = name => fs.readFileSync('review/' + name,'utf8')
const start = R.fromGround(read('earlier.grounding.json'))
assert.equal(start.prior.failures.length,7)
assert.equal(start.verdict.state,'provisional')
assert.throws(() => R.publish(start))
const check = R.append(start,read('later-check.rows.csv'))
const done = R.append(check,read('later-repeat.rows.csv'))
assert.deepEqual(start.discovery,done.discovery)
assert.deepEqual(done,R.replay(read('odd.review.json')))
assert(R.verify(done))
const publication = R.publish(done)
const doc = O.read(publication.proof.dict.text)
assert.equal(doc.text,read('odd.ontology.txt'))
assert.deepEqual(S.readText(read('odd.extension.txt')),S.readSVG(read('odd.extension.svg')))
const other = R.compare(done,read('other-table.extension.txt'))
assert(other.equivalent && !other.operation)
assert.equal(C.run('move').verdict.state,'quarantine')
assert.equal(C.run('copy').verdict.state,'withheld')
assert.equal(C.run('split').discovery.previous.id,'E9')
console.log(done.discovery.proposal.formula,done.verdict.state,P.develop().rule)
```

## What may be imported

Use Open evidence for a .review.json, .grounding.json, .relay.json, a review CSV or a Grounding CSV. Grounding imports select the final batch by default. Use Grounding in the workbench takes the selected accepted batch in that workspace, including a batch whose proposal failed. An audit imported through R.fromGround is first replayed. All rows, including the previous tests, are then historical study data. A record that was used to choose a new expression can never be independent validation for that expression. Later observations must come from new panels. The audit contains the earlier snapshot. Exporting the CSV alone drops this link.

Use one plain CSV header with no quoting, missing readings or internal blank lines. Column order is fixed.

```csv
id,phase,source,field.Power,outcome
A1,study,First,0,0
A2,study,First,1,1
B1,check,Second,0,0
B2,check,Second,1,1
C1,repeat,Third,0,0
C2,repeat,Third,1,1
```

* Use 1 to 512 observations and at most 180,000 characters. Row IDs must be unique. IDs, source labels and field names start with an ASCII letter followed by at most 23 letters, digits or underscores. Internal names beginning Pari, built-in object property names and reserved language tokens cannot be fields. Use simple names like Pump and Heat.
* Begin with a nonempty study. Use check and then repeat in that order. Source identifies an observation stream. Do not reuse a source label across phases. Repeated rows inside a phase do not count as additional settings. Source labels are declarations. They cannot verify the actual independence or authenticity of incoming data.
* Declare 1 to 5 binary field.Name columns. Optional raw.Name columns give integer values behind existing categories. Use up to 32 distinct study values for each, from -999999 through 999999. Up to four optional extra.Name columns are separately named binary measurements available before the outcome. A proposed addition can bring the working total to six. End with the binary outcome column.
* Append accepts later rows without a header. It replays the earlier record and requires exactly the same study, proposal and policy. A missing study setting requires a new review. Replacing a CSV creates a distinct analysis. Preserve previous audits before editing.
* An operator text or SVG file belongs in Two forms, Compare a form. A comparison does not replace the study or change its verdict. The separate ordinary dictionary text and diagram belong in Ontology.

## How the diagnosis works

**Observation limits.** Two identical visible settings with opposite outcomes exclude every deterministic function of those settings. This conclusion holds even if the expression budget is enlarged. Features14 displays witness IDs and constructs two possible binary hidden histories. One codes H from the outcome. A second reverses that coding according to a visible field. Both are post hoc constructions. They illustrate underdetermination. Neither earns the status of a measured primitive. Noise, coding mistakes and a changing mechanism could also produce the same evidence.

**Testing new distinctions.** When collisions occur, try one additional measured bit at a time and each eligible cut within one existing numeric category. Measurements are supplied by the user or simulator. For a cut, recode the old bit as 1 exactly when the raw reading reaches the cut. Score the first observed value of each possible higher group. All cuts above the preceding level through that value represent the same division on these observations. Trial records retain the interval, witness rows, changed rows, nearest errors and surviving functions. Only a unique fitted function under a single surviving change may advance. With competing measurements Pari searches for a setting giving different predictions. Its feasibility in an external environment remains a question for the experimenter. The simulator executes this step for Wind and Load. No trial is selected on later outcomes.

**Short expressions.** Induction13 represents Boolean functions using AND, OR and up to four signed input occurrences. The limit counts repetitions. Logic14 considers an extension only after full, deterministic study coverage and failure of this ordinary grammar. It searches all eight remaining two-input truth tables depending on both inputs. Each trial permits one extra operation, including nested uses. It retains a shortest representative by truth signature. It ranks fits by input occurrences, new-operation uses, negations, table order and a stable expression code. Names such as Xor are familiar labels for discovered tables. No universal necessity or uniquely natural name follows. A constant outcome alone is insufficient to form a concept.

**A bounded result.** For four fields the ordinary search covers 1,254 truth functions. Adding XOR brings that number to 3,000. The earlier seven training rows led to a false unique prediction that failed seven of nine reserved rows. Refit the old grammar on all 16 and its minimum error is six. In the new search two equally short operators can describe the target. Xor( Pump, Xor(Heat, Drain) ) agrees with its Xnor counterpart here, even though the two binary operations disagree on each of their four inputs. The chosen expression expands to ten input occurrences in ordinary syntax. The ten is the size of this expansion, with no minimality claim. The new connective is a task-local abbreviation. It leaves the underlying Boolean algebra intact.

**Redundancy.** Validation compares the frozen function on pairs of settings differing in a single input. If all these predictions agree the field is redundant for that function. The input stays in the evidence record. A function that fails external checks cannot justify removing measurements. No general causal irrelevance follows.

## Validation, revision and the limits of self-checking

The baseline accepts a fully covered study and zero observed prediction errors. It can pass a defective mechanism if important later settings were omitted or copied. Policy14 creates complete reference histories, hides or substitutes readings in the evaluator's copy, and scores policies against the known simulated behaviour.

The six candidate safeguards require complete check coverage, complete repeat coverage, separate source labels, sufficient total row count, both later outcomes or unique settings within each later panel. The latter three act as competing proposals. Fit evaluates all 64 subsets. A qualifying refinement must catch every simulated error without increasing false rejections. The minimum number of checks must be unique. Transfer to a three-input task must catch all faults, retain valid histories and improve on the baseline. The workbench replays this fixed design and does not modify arbitrary engine code.

| History group | Instances | Valid | Baseline missed faults | Refined missed faults |
| --- | ---: | ---: | ---: | ---: |
| Two-input conjunction, for selection | 20 | 2 | 16 | 0 |
| Three-input odd count, for transfer | 36 | 2 | 32 | 0 |

Each group contains one clean and one harmless duplicate case, two observed faults, and one missing or copied observation scenario for each affected setting in each later phase. Copying substitutes the whole panel. One simulated setting has a true fault. The referee alone sees every actual outcome. Transfer changes the input count and mechanism while reusing the designed fault types. Results cannot establish universal validation. This experiment tests a baseline for candidate extensions. It neither rewrites past verdicts nor claims the 0.13 engine would accept these histories.

The selected checks require every setting under the proposed representation in both later panels, with no source labels reused across phases. The complete study and error-free predictions remain mandatory. A separate fixed requirement for a recoded category tests the cut and the immediately preceding integer in every context in both panels. A complete binary table does not imply that those numerical neighbours were actually measured. In a changing environment, even this level of coverage cannot establish future stationarity.

| Verdict | Effect |
| --- | --- |
| provisional | Fitting expression found. Coverage or boundary evidence remains incomplete. |
| withheld | Inadequate or ambiguous evidence, no rule within the search, or source reuse. |
| quarantine | At least one recorded outcome contradicts the frozen rule. |
| adopt | Accept a local extension in this review. |
| retain | Existing representation passes without an extension. |

## Geometric contract and preservation

The operator declaration gives ordered inputs and a truth grid with the first argument selecting the row and the second selecting the column. Filled dots denote 1. Read the expression tree in left to right operand order. Sign14 recovers the visible table, labels, connectives, polarities and wiring from the emitted SVG. Bound14 reads an inclusive integer endpoint and adjacent excluded value. Both readers accept a strict canonical drawing profile. Arbitrary sketches, screenshots or SVG editor reformatting need not parse. Text and geometric readings must agree before the proposal goes forward.

The ordinary definition is recovered through Ontology12. A Lab query checks the number of positive settings with uniform input weights. These weights are enumeration devices. The validator additionally checks the finite expression independently. In Two forms, extension downloads are candidate declarations. Only a verified adoption or retention can enter Ontology or export its ordinary dictionary. An ordinary dictionary operates on Boolean fields. Keep the recoding key for any measured threshold, and the audit to recover the experimental meaning of each field. Importing into Ontology does not globally change the syntax in earlier workspaces.

The audit keeps row IDs, candidate histories, rejected alternatives, measured changes, truth tables, original failures, geometry, policy cases, decisions and obligations. Recalculation catches inconsistent edits. A coordinated substitution of all supplied inputs and conclusions is outside this consistency guarantee.

## Files and empirical evaluation

See review/decisions.csv for the eleven scenarios. The changes column counts trial measurements, cuts or operator tables searched. A blank error count means no frozen candidate. Each CSV has a review audit. The accepted examples also have ordinary text and SVG dictionaries. The earlier grounding audit, study checkpoint, later panels, other-table extension and guard histories support the guide's exercises.

Use study/Review-exercise.md for the volunteer protocol. Give each reader only study/Review-study.html and the assigned schedule. A blank CSV header is included. The automated tests simulate all 16 schedules. No volunteer responses or live browser measurements are included. Human comprehension, ease of use and generalisation to external sensors remain empirical questions.
