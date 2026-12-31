# Pari 0.18  /  Epistemic foundations

Open **Pari-0.22.html** offline. The first workspace is Foundations. The other 25 workspaces remain available. See **Pari-0.18-Guide.pdf** for an illustrated tour, **CHANGELOG.md** for version history and **START-HERE.txt** for a short walkthrough.

## The claim this version can justify

A commitment may be needed to win a particular evaluation, to derive a particular answer, or to distinguish one explanation from another. Those are three different tests of necessity. Pari gives each a separate calculation. For example, a register can justify the policy “a missing entry means false” in one population, while a later change to the way entries are collected invalidates it. A deductive proof of a tautology can survive the failure of a particular prediction method.

The search is bounded. The designer supplies the language, two reference tasks, a class of standards, an acceptance policy, finite positive rules and a model of measurement. Within these limits Pari selects candidates, finds counterexamples, discovers which assumptions all minimal proofs use, proves some procedures observationally equivalent and designs tests. No part of this establishes the truth of an input label, the completeness of a world list or the ultimate authority of the evaluator. The software also relies on the host implementation, classical reasoning about finite sets, and the identification of a symbol across its occurrences.

The claims about the reports, the lamp and the hidden signal are **separate experiments**. The Warrant panel is derived from the current case table. Justification is an editable proof laboratory. Limits has its own editable response table. Transfer from Warrant or Knowledge replaces the current Limits experiment. Changing the proposition afterwards leaves that transferred snapshot in place. Use the transfer again to refresh it.

## Reproduce the central results

From the folder containing engine and foundations, run `node engine/test.js` with a recent release of Node.js. The engine and tests need no installed packages. Run the following block in the same directory with Node.js, for example by saving it as demo.js there and running `node demo.js`.

```js
const assert = require('node:assert/strict')
const {Foundation18: F, Distinguish18: D, Boundary18: B,
       Grounds18: G, Arena18: A, Seal18: S} = require('./engine/pari.js')
const input = F.sample()
const report = F.run(input)
const truth = F.run({...input, lens:'fact'})
assert.equal(report.x.answer,'N')
assert.equal(truth.x.answer,'T')
assert.equal(truth.free.yes,8)
assert.equal(A.compare(report.x,'L03','L11').relation,'incomparable')
assert.deepEqual(S.readGeometry(report.forms.svg), F.read(report.forms.text))
assert.deepEqual(D.all().map(x=>[x.distinct,x.equivalent]),[[152,1],[144,9]])
assert.equal(D.pair('L11','L12','record').witness.P,'N')
assert.equal(D.pair('L11','L12','fact').status,'equivalent')
assert.deepEqual(F.append(F.freeze(input),F.later(input.csv)),report)
const tied = F.freeze(F.sample('clean'))
assert.equal(tied.x.plan.probe.best.separated,80)
const next = F.challenge(tied,'New1,choose,Panel1,P&Q,N,B,N,000,F')
assert.equal(next.x.plan.best.length,8)
assert.deepEqual(F.replay(JSON.stringify(next)),next)
const changed = F.run(F.sample('reverse'))
assert(changed.x.aggregatePassed && !changed.x.passed)
assert.equal(changed.x.assumptions.violations.length,82)
assert.deepEqual(G.demo('routes').necessary,['SameLamp'])
assert.deepEqual(G.demo('alternative').necessary,[])
assert.equal(G.demo('regress').status,'regress')
const blocked = B.demo('sealed')
assert.deepEqual(blocked.witness,{yes:'W010',no:'W000',signature:'0'})
const plan = B.extend(blocked,['Left','Right'])
assert.deepEqual([plan.depth,plan.fixedDepth],[2,3])
assert.equal(B.observe(B.observe(plan,0),1).answer,1)
console.log('Foundation examples reproduced.')
```

## 1. What the language says

An atom P, Q or R receives two support bits. The bits can coexist. A support bit records a sign, without a numerical confidence. The binary state of the apparatus is a separate value.

| Code | Positive | Negative | Evidence task | Binary task |
|---|---|---|---|---|
| T | 1 | 0 | Positive only | True |
| F | 0 | 1 | Negative only | False |
| B | 1 | 1 | Both signs | Defer |
| N | 0 | 0 | Neither sign | Defer |
| ? | — | — | Withhold | Defer |

The operator **!** exchanges the support bits. For **&**, positive support requires both positive inputs, negative support requires either negative input. For **|**, positive support requires either positive input, negative support requires both negative inputs. Negation binds most tightly, then conjunction, then disjunction. Parentheses override precedence. Spaces are ignored. Each expression has at most 288 input characters and 96 atom and operator occurrences. The syntax does not include a conditional operator. An expression such as `!P|Q` has only the stated operations.

An evidence report is evaluated by a procedure with three choices. The Cartesian product gives 18 procedures. IDs follow the order below with output changing fastest.

| Choice | Options in order | Operation |
|---|---|---|
| Missing N | gap, split, false | Retain N, branch between T and F, or supply F |
| Conflict B | stop, both, split | Immediately withhold, retain B, or branch between T and F |
| Output | record, decide | Report any resulting sign pattern, or report T and F only |

Only atoms mentioned in the expression can trigger a stop or a split. Every occurrence of the same atom shares one value in a branch. Evaluate the **whole** expression separately in each branch. Retain a positive sign exactly when all branches have it, and likewise for a negative sign. An immediate stop returns ? without a branch result. Apply the output policy and then the task projection. An expression with three split inputs needs at most eight branches.

For P with no reports, L03 keeps the gap, and `P|!P` has neither sign. L11 splits P into two alternatives. Each alternative supports the disjunction, so the shared result is T. This does not show which state of P is actual. The binary evaluator separately enumerates the eight worlds for P, Q and R. The first table in Warrant uses all of them. The second retains only worlds agreeing with the one-sided reports for the referenced atoms. Silence or contradiction leave those bits unconstrained.

**Reversibility.** Save sign and Save text encode a reasoning policy. Circles carry positive signs and squares carry negative ones. An outline means absence, a fork creates alternatives and a terminal bar prevents an output. Seal18.readGeometry strips the text and reads branch paths, the negative slot and stop bars. It compares the resulting geometry against a regenerated canonical drawing. Seal18.readSVG also checks every printed label. The text reader parses the four canonical lines. Both readers must regenerate exactly the same procedure. Arbitrary drawings, SVG transformations and reordered attributes are outside this reader. The policy sign alone cannot recover the question, task, permission to apply the policy or its history. Save audit keeps those.

## 2. Comparing standards without awarding a universal victory

Each simulated panel contains 80 resolved cases. There are four panels and one unlabelled query. A hand-specified circuit gives the report reference for each simulated formula. It implements the two support channels above. A separate binary evaluator reads PQR world bits and interprets the formula classically. These are declared operational criteria. In particular the report criterion was designed around retaining both channels, so a win by L03 recovers that convention. The data cannot establish the philosophical superiority of a logic.

**Compare logics** evaluates both procedures against both objectives. For a candidate take the vector of wrong and deferred record answers and wrong and deferred fact answers on the choice cases. A candidate dominates another exactly when each count is no larger and some count is smaller. The comparison can return equality or incomparability. Swapping the IDs reverses only the direction of dominance. The common language of cases, reference labels, projections and preference for smaller counts remain choices.

On the archive, L03 has vector (0, 0, 3, 39). L11 has (32, 0, 0, 32). These vectors are incomparable. Exactly 170 of the 320 resolved propositions have different record and fact labels. A difference can simply be an informative B or N versus a verified T or F.

**Operational choice.** For a specified task the loss is the error price times wrong answers plus deferrals. The integer price can be 2 through 12. The default is 4. Minimise choice loss and break remaining ties by study loss. IDs order the display. All tied leaders remain responsible for the decision. The sensitivity table reruns the ranking for every permitted price. Per-axis alternatives change a chosen setting and may change others. The displayed penalty uses choice loss alone. A setting shared by all leaders is necessary only for winning that ranking in this family.

**Test of symmetry.** Reverse T and F, retain N and B, exchange AND with OR in the parsed formula and retain negation. Compare the new raw output with the reversal of the original output on every early case. An asymmetry may express a deliberate convention. For example, L17 in the register breaks symmetry on 36 early cases. The law tables separately compare exact formula support across all assignments, before output filtering. A stopped evaluation is counted separately. A failure of exact equality is specific to these operations and this test.

## 3. Can two different rules ever be told apart?

Choose L11 and L12 in Compare logics. Each splits both missing and conflicting evidence. They differ only in whether the final answer can include N or B. The binary task maps both of those codes to deferral anyway. More examples drawn from that task can never reveal their difference. Change the reference task to reporting evidence and try P with no reports. L11 reports N, while L12 withholds.

Distinguish18 compares inputs and projected outputs, independently of whether either rule is a good predictor. It tries either of two certificates.

1. For two rules with identical policies for all atom states, the branches and stops agree. Start with the signs reachable at an individual atom inside a branch. Close that set under negation, conjunction and disjunction. By induction on the syntax tree every branch result lies inside this set. If either policy splits, close the set under intersection of signs to bound the joint result. Check that the two output functions agree after the task projection throughout the bound. Common stops yield the same refusal. An overestimate of reachable signs is safe for this equality check.
2. Search the small family P, P or its negation, and P and Q, with all four input states for referenced atoms. A case where outputs differ refutes equality. The witness is a constructed comparison with no asserted correct answer. A failed witness search by itself gives **unresolved**.

| Task | Unordered pairs | Distinguishing inputs | Equivalence proofs | Unresolved |
|---|---:|---:|---:|---:|
| Report | 153 | 152 | 1 | 0 |
| Binary | 153 | 144 | 9 | 0 |

The single report-equivalent pair is L13 and L14. Missing inputs become F and any referenced conflict stops both procedures. Every continuing branch has exactly one sign at each input. The connectives preserve that property, so the last filter can make no difference. The equivalences concern task outputs only. The signs, declarations and internal traces may differ.

The full set of comparisons is in **foundations/comparisons.json**. The current audit stores comparisons among the leaders. The independent test checks the base cases, closure, output equations and individual distinguishing inputs with a separate truth-table interpreter.

## 4. Separating a tie and testing a frozen choice

**Validation** searches for a case absent from study and choice. It examines assignments on the atoms of 12 expression templates, ignores unreferenced atoms, and excludes an earlier matching syntax tree even with redundant parentheses. Other logically equivalent formulas can count as different questions. It chooses the first case maximising the number of pairs of tied leaders whose projected answers disagree. For group sizes nᵢ and total n this number is (n² − sum of nᵢ²) / 2. This criterion values disagreements equally. A zero score here is weaker than an equivalence proof.

In the clean example 18 standards tie. The proposed P&Q with N for P and B for Q separates 80 of 153 pairs. The simulated independent reference in **challenge.case.csv** is world 000 and report F. In the report circuit Q contributes negative support to the conjunction. The binary answer is also F. Adding this as a choice case leaves eight leaders. A different task or outcome can change the ranking. The user supplies the verified bits and label, including for an answer Pari would prefer to withhold.

Freeze plan removes both later panels. A frozen plan can take up to eight challenges in sequence. The formula and three report fields must match the active proposal and the ID and source must be fresh. Each answer joins choice and triggers a new early ranking. The audit keeps the earlier proposal, received reference and the leaders before and after. Changing task or price is disabled during this history in the workbench. A fresh CSV review starts a new history. Saving an audit preserves the order of the challenges. Saving CSV flattens the challenge rows into the dataset.

Before testing, retain the frozen audit outside Pari. Acquire genuinely fresh check and repeat panels. Append and test requires both and checks that appending them reproduces the early plan exactly. Each tied leader must have loss strictly below the cost of always deferring on each later panel and answer at least a third of its cases. Those are explicit design choices. Finally, the leaders must agree on a non-deferred answer. An unlabelled query does not enter selection. Looking at a later panel, editing a plan and reusing the panel gives an exploratory result. The built-in Test plan button is a reproducible demonstration of scoring. It cannot make previously inspected data fresh.

**Input checks.** In fact mode each referenced one-sided report on every resolved panel is expected to be accurate. If any leader treats missing as false, each referenced N must correspond to a zero world bit. A violation vetoes empirical approval, including when the leaders disagree on the need for a default. This is a strict policy for these examples. A noise-tolerant application would need a separately justified test. A mistaken report about the world does not automatically invalidate a correct description of what that report says.

## 5. What can justify a particular proposal?

Warrant builds a fresh justification graph from the plan, the observations about performance, the proposed answer and the compatible binary worlds. The proposal is pending unless all early leaders give the same non-deferred task answer. A proposal may be present even when the empirical answer is withheld.

| Route | Observed antecedents | Assumptions |
|---|---|---|
| Audit | Both panels cleared, input checks intact, stable proposal | FaithfulFormula, ReferenceTrusted, TransferAccepted and applicable fact commitments |
| Deduction | A stable proposed fact equals the answer in every compatible world | FaithfulFormula and Bivalence, plus QueryReportsTrusted if the unrestricted worlds do not force it |
| Self-approval | Warrant follows from self-approval, which follows from warrant | None. These two rules in isolation have no starting point |

FaithfulFormula says that the encoding is faithful to the intended question. ReferenceTrusted accepts the labels, and TransferAccepted accepts the experimental design, loss policy and transfer to this query. A fact task also accepts Bivalence, which requires each atom to have a binary truth value. The empirical route additionally requires QueryReportsTrusted for referenced one-sided reports and AbsenceMeansFalse when a leader uses that default on a missing query atom. The local assumption concerns the current query. A one-sided failure in a different case discredits general reliability and blocks empirical approval, even if a conditional proof can still be made under local trust.

The Empirical, Deductive and SelfOnly rows are **sets of accepted assumptions**. A set can admit several proof routes. Inspect the final step of a proof to see whether Audit or Deduction established it. SelfOnly cannot use a self-endorsement cycle as an initial reason. Deduction is implemented only for stable binary proposals. The compatible-worlds table can still show a forced answer when the leaders have made no proposal. A deduction never changes a test score.

### Worked cases

| Files in foundations | Question and result |
|---|---|
| archive, truth | Same reports and formula. L03 reports N. L11 and L12 both predict T. All eight binary worlds agree. |
| conflict, conflict-truth | P has both signs. B describes the record. No binary prediction is issued. |
| register, reverse | Both select L17 and L18. In reverse the later losses are 79 and 66 against a deferral cost of 80, but 40 and 42 referenced missing entries are actually true. The fact answer is withheld. |
| conditional | One resolved one-sided report is wrong. The empirical procedure fails. A proof about P requires trusting the new one-sided reading. |
| silence | Later coverage is too low. The binary disjunction remains provable under the declared semantics. |
| clean | All 18 standards fit the early examples. Later cases expose the ambiguity. |
| tied, narrowed | Two frozen states on either side of the supplied discriminating case. |

## 6. Which grounds are essential?

Open Justification to edit an independent proof system. A rule with several premises requires all of them. Different rules with the same head are alternatives. Rules are positive. A proof begins with a declared observation or assumption. To establish a finite proof the engine starts with the enabled leaves and adds conclusions of applicable rules until no new conclusion appears. It retains a derivation for each minimal supporting set of leaves. Multiple derivation trees using the same leaves can share a single entry.

An inclusion-minimal support has no proper subset that proves the goal. It may contain more leaves than another support. If some support exists, intersect the assumption sets to find assumptions unavoidable under this graph. Intersect the observation sets separately. If there is no proof, the engine draws no necessity claim. It also finds each inclusion-minimal removal that intersects every support, so that removing those leaves defeats the goal.

A named system admits every proof whose assumptions it accepts. All observations are available to all systems. If no proof is admitted, Pari lists minimal additions to its accepted assumptions where possible. The intersection over admitted proofs can be larger than the intersection over all proofs. An excluded route is then a witness against apparent necessity. In the lamp example the Instrument and Visual systems share SameLamp. Adding direct sight and a trusted witness makes a third route available, outside both systems. The third route presupposes direct identification of the relevant lamp. The new result depends on that stipulated rule.

### Failure modes

- **Circular.** A claim can be sustained by endorsing its own antecedents but cannot be reached from the declared leaves. The diagnostic starts from all candidate rule heads and removes those with no supported body. This greatest fixed point can diagnose a loop. Only the original forward derivation can certify a proof.
- **Open.** An undeclared premise has neither a rule nor a declared basis. The absence of a premise is different from an explicit denial.
- **Regress.** A declared chain requires Audit(n+1) for every Audit(n) with no terminal premise. Each finite prefix has an unpaid obligation. An alternative with a finite base and an enabled anchor gives a finite justification, even at depth 250,000. This test concerns the supplied successor schema only. It makes no inference of infinity from a long run or a timeout.
- **Blocked.** A combination of obstacle types or alternative diagnostic relaxations is present. A relaxed diagnostic is never used in a proof. A cycle can also coexist with a sound external route. The engine reports relevant components and a cycle witness in each.

A graph requires goal, observations, assumptions, rules, systems and chains. A rule has id, if (one to six distinct premises) and then. A system has name and accept. A chain has claim, base and anchor. Two null values for base and anchor specify unbounded regress. A finite base is an integer from zero through one billion with a declared leaf as anchor. Leaf and chain names cannot be rule heads. Use at most ten leaves in total, 32 rules, eight systems, six chains and 48 claim names. See **alternative.grounds.json**, **cycle.grounds.json** and **finite.grounds.json**. The outer files have the same name stem as the example. Use the relevant editor for a component JSON file and Open audit for a complete .foundations.json file.

## 7. What can be learned by experiment?

Limits uses a finite list of possible worlds. Each world specifies a target bit and the response to every deterministic test. Measurements cost one, are repeatable and leave the world unchanged. The target is available for planning and inspection across the whole table. The program has no information about which row is actual. There are no probabilities or noise in this experiment.

Group worlds by the vector of answers to every permitted test. If two rows in the same group have opposite targets, no adaptive strategy restricted to those tests can guarantee a correct answer. The first reading is the same in both worlds, so the next chosen test is also the same. Induction on the length of the history proves that the entire transcript remains the same. This gives a direct witness to a limit of knowledge within the model. It does not imply that every row is ambiguous.

| Status | Interpretation |
|---|---|
| conflict | No possible world remains. The engine refuses a conclusion. |
| settled | At least one world remains and all survivors agree on the target. |
| barrier | An opposed pair agrees on all currently permitted readings. |
| budget | A guaranteed decision tree exists but its worst depth exceeds the remaining budget. |
| discoverable | A decision tree can settle the target for all survivors within budget. |

For a nonempty set S of worlds with a single target value, the required depth is zero. Otherwise, try every allowed test that splits S. For each test take one plus the larger of the depths of its two children. The minimum of these costs is the adaptive worst-case depth. Every split strictly reduces the set. Repeated subsets are cached. For a fixed plan, enumerate the inclusion-minimal test sets that separate every pair with opposite targets. Their smallest size is the fixed depth. Pari also enumerates inclusion-minimal additions to the allowed tests. If opposed worlds agree even on the dormant tests it returns that pair as a stronger limit.

The hidden signal uses three bits, Route, Left and Right. Route 0 selects Left, Route 1 selects Right. Mismatch is the exclusive OR of the two line bits. With Route alone, W010 and W000 both give 0 but the correct answers differ. Admitting Left and Right permits a plan of depth two. A fixed plan needs three. Recorded observations reduce the possible worlds. Voluntary readings may spend budget without guaranteeing a solution. In the blind-spot example W011 and W000 give 00 on Route and Mismatch, the only declared tests. A new instrument would require changing the model.

**Input.** Supply question (at most 180 characters), operators (ordered test names), allowed (a subset), worlds, budget and optionally steps. A world has a distinct id, a binary target and a string bits with one digit for each test in operator order. Use at most eight tests, 64 worlds, eight funded readings and 24 recorded steps. Each step has op. An observe or read step includes test and value, an extend step includes add and a fund step includes extra. The engine verifies a planned step against the current proposal, an extension against minimal additions, and extra funds against the binding budget. A read can use any currently variable permitted test within budget.

**Link to 0.17.** Use Knowledge imports the current switch experiment. Open audit also accepts a complete .knowledge.json document. Each compatible switch response table is a world, its causal goal is the target, natural measurements are initially available and potential responses become candidate additional tests. The original switch input and assumptions are retained. Change assumptions starts the Limits analysis again with the optional switch assumptions removed or restored. Earlier evidence is preserved. The default switch has four surviving worlds. W05 and W07 agree on the natural signature 0011 while disagreeing on the goal. Aon and Boff together permit a guaranteed decision. This is a simulation of potential responses in the declared switch model.

## 8. Data, replay and validation

Use exactly this comma-separated header, without quotes or blank rows.

```text
id,phase,source,formula,P,Q,R,world,record
D001,study,StationD001,P|!P,N,T,N,010,N
Open,query,NewStation,P|!P,N,B,T,???,?
```

These are illustrative rows. A runnable file needs 8 to 256 cases in each of study and choose, and either no later panel or 8 to 256 cases in each of check and repeat. Supply exactly one query with hidden world and record. Resolved world bits follow PQR order. Record is a single sign pattern for the whole expression. Within the input, IDs are unique. Identifiers and source labels start with a letter followed by up to 31 letters, digits, underscores or hyphens. Sources may repeat within one phase only. A different label cannot establish genuine independence. The raw case file permits at most 350,000 characters. See **archive.cases.csv** for a complete example.

**Use independent references.** Establish the report coding instructions and physical reference procedure before comparing the candidates. Keep the reference collectors separate from the rule predictions. Preserve source records. A human decision to treat two conflicting reports as one kind of record is itself a convention. Rerun with a second defensible coding scheme and retain both outcomes. Examine which conclusions depend on this choice and which survive. Do not reuse later responses to choose the winning policy and still report the evaluation as a fresh test.

**Files.** Each of the 23 full examples has an audit, the case table, a text and SVG standard, and two component JSON files. The index is **foundations/decisions.csv**. The last two columns refer to the separate justification and limits examples. The three additional frozen audits are frozen, tied and narrowed. Paste **later.cases.csv** into the lower box of Records after opening **frozen.foundations.json**. Use **challenge.case.csv** in Validation with **tied.foundations.json**. Keyboard edits are drafts until applied. Undo and Redo retain up to 12 local workbench states. Save snapshots before replacing a graph or closing the page.

**Replay.** The audit includes six input fields, csv, lens, price, grounds, boundary and questions. The engine recomputes the rankings, tied challenges, pair certificates, geometric reading, alternative worlds, proof results, experimental paths and recorded outcome. It compares the complete serialised structure. Keep the original file. Reordering keys may fail this strict check. Replay establishes consistency with supplied inputs. Anyone able to replace the inputs and recompute a matching document can produce a different valid audit. Preserve original evidence and frozen plans independently. A proof relative to an axiom does not justify the axiom itself.

**Software checks.** The kit includes separate interpreters for formulas and policy scores, backward search for finite proofs, truth-table generation for experiment depth, geometric sign decoding and simulated workbench and study controls. See **audit/software-checks-0.18.txt**. The prepared volunteer study in **study/Foundation-study.html** has 12 scored items per person and 36 schedules. See **study/exercise18.md** for allocation, consent reminders, scoring and planned analysis. The supplied response file has only a header. Scripted responses test the software. Human comprehension, real-world prediction and live browser layout remain unmeasured.
